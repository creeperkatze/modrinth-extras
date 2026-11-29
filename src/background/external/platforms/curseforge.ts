import CurseForgeClient, {
	GameId,
	type Mod,
	ModsSearchSortField,
	resolveAvatarUrl,
} from 'curseforge-js'

import { boundFetch, USER_AGENT } from '../../../api/client'
import {
	type MatchableProject,
	matchProject,
	namesMatch,
	type PlatformMatch,
} from '../../../features/platforms/matching'
import { backgroundQueries } from '../../query'

// Keyless mirror of the CurseForge API. An API key can't ship in an extension.
const client = new CurseForgeClient({
	baseUrl: 'https://api.curse.tools',
	userAgent: USER_AGENT,
	fetch: boundFetch,
})

const PROJECT_SEARCH_SIZE = 25
const USER_SEARCH_SIZE = 50

export interface CurseForgeComment {
	key: string
	authorName: string
	authorUrl: string
	authorAvatarUrl: string | null
	isProjectAuthor: boolean
	html: string
	createdAt: string
	edited: boolean
	pinned: boolean
	replies: CurseForgeComment[]
}

export interface CurseForgeCommentsPage {
	comments: CurseForgeComment[]
	projectUrl: string
	commentCount: number
	pageSize: number
	page: number
	lastPage: number
}

export type CurseForgeCommentsResult =
	| { ok: true; data: CurseForgeCommentsPage }
	| { ok: false; error: 'not-found' | 'failed' }

// Missing from the curseforge-js types
type ModWithComments = Mod & { hasCommentsEnabled?: boolean }

async function searchBySlug(slug: string): Promise<ModWithComments[]> {
	const response = await client.mods.search({ gameId: GameId.Minecraft, slug })
	return response.data ?? []
}

async function searchByName(name: string, pageSize: number): Promise<ModWithComments[]> {
	const response = await client.mods.search({
		gameId: GameId.Minecraft,
		searchFilter: name,
		pageSize,
		sortField: ModsSearchSortField.Popularity,
		sortOrder: 'desc',
	})
	return response.data ?? []
}

async function searchProject(project: MatchableProject): Promise<ModWithComments | null> {
	// The slug only matches when both platforms share it. The name search covers the rest.
	const [bySlug, byName] = await Promise.allSettled([
		searchBySlug(project.slug),
		searchByName(project.name, PROJECT_SEARCH_SIZE),
	])
	// Either search is enough to match on
	if (bySlug.status === 'rejected' && byName.status === 'rejected') throw byName.reason

	const mods = [bySlug, byName].flatMap((result) =>
		result.status === 'fulfilled' ? result.value : [],
	)
	return matchProject(
		project,
		mods.map((mod) => ({
			item: mod,
			name: mod.name,
			slug: mod.slug,
			authors: mod.authors.map((author) => author.name),
		})),
	)
}

function findProject(project: MatchableProject): Promise<ModWithComments | null> {
	return backgroundQueries.fetchQuery({
		queryKey: ['curseforge-mod', project.slug],
		queryFn: () => searchProject(project),
	})
}

export async function findCurseForgeProject(
	project: MatchableProject,
): Promise<PlatformMatch | null> {
	const mod = await findProject(project)
	if (!mod) return null
	return {
		platform: 'curseforge',
		name: mod.name,
		url: mod.links.websiteUrl,
		iconUrl: mod.logo?.thumbnailUrl ?? mod.logo?.url ?? null,
		downloads: mod.downloadCount,
	}
}

export async function findCurseForgeUser(username: string): Promise<PlatformMatch | null> {
	// CurseForge has no author search, so search mods and check who made them
	for (const mod of await searchByName(username, USER_SEARCH_SIZE)) {
		const author = mod.authors?.find((candidate) => namesMatch(candidate.name, username))
		if (author) return { platform: 'curseforge', name: author.name, url: author.url, iconUrl: null }
	}
	return null
}

// Slugs are only unique within a category, so the project URL has to match too
export async function getCurseForgeSource(
	category: string,
	slug: string,
): Promise<MatchableProject | null> {
	const path = `/minecraft/${category}/${slug}`
	const mod = (await searchBySlug(slug)).find(
		(candidate) => candidate.slug === slug && candidate.links?.websiteUrl?.endsWith(path),
	)
	if (!mod) return null
	return { name: mod.name, slug: mod.slug, authors: mod.authors.map((author) => author.name) }
}

// Comments come from the website's own API. The official API has none.
interface RawComment {
	id: number
	renderedHtml: string
	author: { id: number; username: string; displayName?: string; twitchAvatarUrl?: string | null }
	datePosted: number
	dateEdited?: number
	isPinned?: boolean
	replies?: RawComment[]
}

interface RawCommentsResponse {
	data: RawComment[]
	pagination: { index: number; totalCount: number; pageSize: number }
}

// A User-Agent header would need a CORS preflight. That fails without host access.
async function getCommentsPage(modId: number, page: number): Promise<RawCommentsResponse> {
	const response = await boundFetch(
		`https://www.curseforge.com/api/v1/mods/${modId}/comments?page=${page - 1}`,
		{ credentials: 'omit' },
	)
	if (!response.ok) throw new Error(`CurseForge comments responded with ${response.status}`)
	return (await response.json()) as RawCommentsResponse
}

function toComment(comment: RawComment, authorIds: Set<number>): CurseForgeComment {
	return {
		key: String(comment.id),
		authorName: comment.author.displayName || comment.author.username,
		authorUrl: `https://www.curseforge.com/members/${encodeURIComponent(comment.author.username)}`,
		authorAvatarUrl: comment.author.twitchAvatarUrl
			? resolveAvatarUrl(comment.author.twitchAvatarUrl, '150x150')
			: null,
		isProjectAuthor: authorIds.has(comment.author.id),
		html: comment.renderedHtml,
		createdAt: new Date(comment.datePosted).toISOString(),
		edited: comment.dateEdited != null,
		pinned: comment.isPinned ?? false,
		// Replies arrive newest first but read best oldest first
		replies: (comment.replies ?? [])
			.toSorted((a, b) => a.datePosted - b.datePosted)
			.map((reply) => toComment(reply, authorIds)),
	}
}

export async function hasCurseForgeComments(project: MatchableProject): Promise<boolean> {
	const mod = await findProject(project)
	return mod?.hasCommentsEnabled ?? false
}

export async function fetchCurseForgeComments(
	project: MatchableProject,
	page: number,
): Promise<CurseForgeCommentsResult> {
	const mod = await findProject(project)
	if (!mod) return { ok: false, error: 'not-found' }

	const { data, pagination } = await getCommentsPage(mod.id, page)
	const authorIds = new Set(mod.authors.map((author) => author.id))
	return {
		ok: true,
		data: {
			comments: data.map((comment) => toComment(comment, authorIds)),
			projectUrl: mod.links.websiteUrl,
			commentCount: pagination.totalCount,
			pageSize: pagination.pageSize,
			page,
			lastPage: Math.max(1, Math.ceil(pagination.totalCount / pagination.pageSize)),
		},
	}
}
