import { boundFetch, USER_AGENT } from '../../../api/client'
import {
	type MatchableProject,
	matchProject,
	nameMatch,
	namesMatch,
	type PlatformMatch,
} from '../../../features/platforms/matching'
import { backgroundQueries } from '../../query'

const API_URL = 'https://api.smithed.dev/v2'
const SEARCH_LIMIT = 25
const SEARCH_SCOPES = [
	'data.id',
	'data.display.name',
	'data.display.icon',
	'data.display.hidden',
	'meta.owner',
	'meta.contributors',
	'meta.stats.downloads.total',
]

interface SmithedPack {
	id: string
	data: { id: string; display: { name: string; icon?: string; hidden?: boolean } }
	meta: { owner: string; contributors?: string[]; stats: { downloads: { total: number } } }
}

interface SmithedPackMeta {
	owner: string
	contributors?: string[]
}

interface SmithedUser {
	uid: string
	displayName: string
	cleanName: string
	pfp?: unknown
}

// Answers null for a 404, which Smithed sends for unknown packs and users
async function get<T>(path: string, params?: URLSearchParams): Promise<T | null> {
	const query = params ? `?${params}` : ''
	const response = await boundFetch(`${API_URL}${path}${query}`, {
		headers: { 'User-Agent': USER_AGENT },
	})
	if (response.status === 404) return null
	if (!response.ok) throw new Error(`Smithed responded with ${response.status}`)
	return (await response.json()) as T
}

function packUrl(pack: SmithedPack): string {
	return `https://smithed.net/packs/${encodeURIComponent(pack.data.id)}`
}

function userUrl(user: SmithedUser): string {
	return `https://smithed.net/${encodeURIComponent(user.cleanName)}`
}

function avatarUrl(user: SmithedUser): string | null {
	return user.pfp ? `${API_URL}/users/${user.uid}/pfp` : null
}

function getUser(id: string): Promise<SmithedUser | null> {
	return backgroundQueries.fetchQuery({
		queryKey: ['smithed-user', id],
		queryFn: () => get<SmithedUser>(`/users/${encodeURIComponent(id)}`),
	})
}

// Packs only list user ids, so the names are looked up separately
async function authorNames(meta: SmithedPackMeta): Promise<string[]> {
	const ids = new Set([meta.owner, ...(meta.contributors ?? [])])
	const users = await Promise.all([...ids].map(getUser))
	return users.flatMap((user) => (user ? [user.displayName, user.cleanName] : []))
}

async function searchPack(project: MatchableProject): Promise<SmithedPack | null> {
	const params = new URLSearchParams({
		search: project.name,
		limit: String(SEARCH_LIMIT),
		sort: 'downloads',
	})
	for (const scope of SEARCH_SCOPES) params.append('scope', scope)
	const packs = (await get<SmithedPack[]>('/packs', params)) ?? []

	const candidates = await Promise.all(
		packs
			.filter((pack) => !pack.data.display.hidden)
			.map((pack) => ({ pack, name: pack.data.display.name, slug: pack.data.id.trim() }))
			// Authors cost a request each, so only packs with a fitting name get them
			.filter((candidate) => nameMatch(project, candidate))
			.map(async ({ pack, name, slug }) => ({
				item: pack,
				name,
				slug,
				authors: await authorNames(pack.meta),
			})),
	)
	return matchProject(project, candidates)
}

export async function findSmithedProject(project: MatchableProject): Promise<PlatformMatch | null> {
	const pack = await backgroundQueries.fetchQuery({
		queryKey: ['smithed-pack', project.slug],
		queryFn: () => searchPack(project),
	})
	if (!pack) return null
	return {
		platform: 'smithed',
		name: pack.data.display.name,
		url: packUrl(pack),
		iconUrl: pack.data.display.icon || null,
		downloads: pack.meta.stats.downloads.total,
	}
}

export async function getSmithedSource(id: string): Promise<MatchableProject | null> {
	const path = `/packs/${encodeURIComponent(id)}`
	const [pack, meta] = await Promise.all([
		get<Pick<SmithedPack['data'], 'id' | 'display'>>(path),
		get<SmithedPackMeta>(`${path}/meta`),
	])
	if (!pack || !meta) return null
	return { name: pack.display.name, slug: pack.id.trim(), authors: await authorNames(meta) }
}

// Users can be looked up by their clean name, which is the one in their profile URL
export async function findSmithedUser(username: string): Promise<PlatformMatch | null> {
	const user = await getUser(username)
	if (!user || ![user.displayName, user.cleanName].some((name) => namesMatch(name, username))) {
		return null
	}
	return {
		platform: 'smithed',
		name: user.displayName,
		url: userUrl(user),
		iconUrl: avatarUrl(user),
	}
}
