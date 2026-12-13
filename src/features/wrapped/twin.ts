import type { Labrinth } from '@modrinth/api-client'
import { getLoaderMessage } from '@modrinth/ui'
import { browser } from 'wxt/browser'

import { modrinthClient } from '../../api/client'
import { rarityWeights, textVector } from '../../utils/similarity'
import type { WrappedProject } from './stats'
import {
	compactName,
	isCopyOf,
	type TwinProfile,
	twinScore,
	twinScores,
	twinWords,
} from './twin-score'

export interface CreatorTwin {
	id: string
	username: string
	avatarUrl: string | null
	// Their project closest to one of yours
	project: WrappedProject
	ownProject: WrappedProject
	// Categories first, then loaders
	shared: string[]
	// They got you as their twin too
	mutual: boolean
}

type OwnedProject = Labrinth.Projects.v3.Project
type TheirProject = Labrinth.Projects.v2.Project
type SearchHit = Labrinth.Search.v2.ResultSearchProject

const SEEDS = 3
const HITS_PER_SEARCH = 100
// Projects from a tenth to ten times your downloads, so smaller creators find peers too
const SIZE_BAND = 10
// The search rejects numbers past about two billion
const MAX_DOWNLOADS_FILTER = 2_000_000_000
// Keeps the band open for projects with barely any downloads
const MIN_UPPER_DOWNLOADS = 1000
const SEARCH_CATEGORIES = 3
const MAX_SHARED = 4

interface Seed {
	project: OwnedProject
	profile: TwinProfile
}

interface Candidate {
	similarity: number
	hit: SearchHit
	seed: Seed
	matches: number
}

interface Pairing {
	id: string
	ownProjectId: string
	projectId: string
	mutual: boolean
}

const isLoader = (tag: string) => getLoaderMessage(tag) !== undefined

function toWrappedProject(project: OwnedProject): WrappedProject {
	return {
		id: project.id,
		name: project.name,
		slug: project.slug ?? project.id,
		iconUrl: project.icon_url ?? null,
	}
}

function sharedTags(own: OwnedProject, theirs: Set<string>): string[] {
	const categories = [...own.categories, ...own.additional_categories].filter(
		(tag) => !isLoader(tag),
	)
	return [...new Set([...categories, ...own.loaders])]
		.filter((tag) => theirs.has(tag))
		.slice(0, MAX_SHARED)
}

async function fetchUser(id: string): Promise<{ username: string; avatarUrl: string | null }> {
	const user = await modrinthClient.request<Labrinth.Users.v2.User>(`/user/${id}`, {
		api: 'labrinth',
		version: 2,
	})
	return { username: user.username, avatarUrl: user.avatar_url ?? null }
}

let pairings: Promise<string> | null = null

// Built for every creator by scripts/build-twins.ts, so both creators of a pair see each other
function loadPairings(): Promise<string> {
	pairings ??= fetch(browser.runtime.getURL('/data/twins.txt')).then((response) => {
		if (!response.ok) throw new Error(`HTTP ${response.status}`)
		return response.text()
	})
	return pairings
}

function findPairing(list: string, userId: string): Pairing | null {
	for (const line of list.split('\n')) {
		const [a, b, projectA, projectB, oneWay] = line.split(' ')
		if (!a || !b || !projectA || !projectB) continue
		if (a === userId) return { id: b, ownProjectId: projectA, projectId: projectB, mutual: !oneWay }
		if (b === userId && !oneWay) {
			return { id: a, ownProjectId: projectB, projectId: projectA, mutual: true }
		}
	}
	return null
}

async function pairedTwin(userId: string, owned: OwnedProject[]): Promise<CreatorTwin | null> {
	const pairing = findPairing(await loadPairings(), userId)
	if (!pairing) return null
	const ownProject = owned.find((project) => project.id === pairing.ownProjectId)
	if (!ownProject) return null
	const [user, project] = await Promise.all([
		fetchUser(pairing.id),
		modrinthClient.request<TheirProject>(`/project/${pairing.projectId}`, {
			api: 'labrinth',
			version: 2,
		}),
	])
	return {
		id: pairing.id,
		...user,
		project: {
			id: project.id,
			name: project.title,
			slug: project.slug,
			iconUrl: project.icon_url || null,
		},
		ownProject: toWrappedProject(ownProject),
		shared: sharedTags(
			ownProject,
			new Set([...project.categories, ...project.additional_categories, ...project.loaders]),
		),
		mutual: pairing.mutual,
	}
}

function search(params: Labrinth.Projects.v2.ProjectSearchParams): Promise<SearchHit[]> {
	return (
		modrinthClient.labrinth.projects_v2
			.search({ ...params, index: 'downloads', limit: HITS_PER_SEARCH })
			// The client still types the older hit shape, which has no author_id
			.then((result) => result.hits as unknown as SearchHit[])
	)
}

// The biggest similar projects, plus the biggest ones around your own size
async function searchSimilar(project: OwnedProject, withCategories = true): Promise<SearchHit[]> {
	const type = project.project_types[0] ?? 'mod'
	const categories = withCategories
		? (project.categories.length ? project.categories : project.loaders).slice(0, SEARCH_CATEGORIES)
		: []
	const facets = [[`project_type:${type}`]]
	const filters = [`project_types = \`${type}\``]
	if (categories.length) {
		facets.push(categories.map((tag) => `categories:${tag}`))
		filters.push(`categories IN [${categories.map((tag) => `\`${tag}\``).join(', ')}]`)
	}
	filters.push(
		`downloads >= ${Math.floor(project.downloads / SIZE_BAND)}`,
		`downloads <= ${Math.min(MAX_DOWNLOADS_FILTER, Math.max(MIN_UPPER_DOWNLOADS, Math.ceil(project.downloads * SIZE_BAND)))}`,
	)
	const [top, peers] = await Promise.all([
		search({ facets }),
		search({ new_filters: filters.join(' AND ') }),
	])
	const seen = new Set(peers.map((hit) => hit.project_id))
	return [...peers, ...top.filter((hit) => !seen.has(hit.project_id))]
}

function collect(candidates: Map<string, Candidate>, seed: Seed, hit: SearchHit, score: number) {
	if (score <= 0) return
	const current = candidates.get(hit.author_id!)
	if (!current) {
		candidates.set(hit.author_id!, { similarity: score, hit, seed, matches: 1 })
		return
	}
	current.matches++
	if (score > current.similarity) Object.assign(current, { similarity: score, hit, seed })
}

function pickBest(candidates: Map<string, Candidate>): Candidate | null {
	let best: { candidate: Candidate; score: number } | null = null
	for (const candidate of candidates.values()) {
		const score = twinScore(
			candidate.similarity,
			candidate.matches,
			candidate.hit.downloads,
			candidate.seed.project.downloads,
		)
		if (!best || score > best.score) best = { candidate, score }
	}
	return best?.candidate ?? null
}

// For creators newer than the pairings, so the match only goes one way
async function searchedTwin(
	userId: string,
	owned: OwnedProject[],
	seedProjects: OwnedProject[],
	gameVersions: string[],
): Promise<CreatorTwin | null> {
	const ownIds = new Set(owned.map((project) => project.id))
	const ownNames = owned.map((project) => compactName(project.name))
	const eligible = (hit: SearchHit) =>
		!!hit.author_id &&
		hit.author_id !== userId &&
		!ownIds.has(hit.project_id) &&
		!ownNames.some((name) => isCopyOf(name, hit.title, hit.description))
	let results = (await Promise.all(seedProjects.map((project) => searchSimilar(project)))).map(
		(hits) => hits.filter(eligible),
	)
	// Nothing in your categories, so anyone making the same kind of project at your size
	if (!results.some((hits) => hits.length)) {
		results = [(await searchSimilar(seedProjects[0]!, false)).filter(eligible)]
	}
	const hitWords = results.map((hits) =>
		hits.map((hit) => twinWords(`${hit.title} ${hit.description}`)),
	)
	const ownWords = seedProjects.map((project) => twinWords(`${project.name} ${project.summary}`))
	const rarity = rarityWeights([...hitWords.flat(), ...ownWords])
	const versions = new Set(gameVersions)
	const seeds: Seed[] = seedProjects.map((project, index) => ({
		project,
		profile: {
			categories: new Set(
				[...project.categories, ...project.additional_categories].filter((tag) => !isLoader(tag)),
			),
			loaders: new Set(project.loaders),
			versions,
			text: textVector(ownWords[index]!, rarity),
		},
	}))

	const close = new Map<string, Candidate>()
	const loose = new Map<string, Candidate>()
	results.forEach((hits, index) => {
		const seed = seeds[index]!
		hits.forEach((hit, hitIndex) => {
			const scores = twinScores(seed.profile, {
				categories: new Set(hit.categories.filter((tag) => !isLoader(tag))),
				loaders: new Set(hit.categories.filter(isLoader)),
				versions: new Set(hit.versions),
				text: textVector(hitWords[index]![hitIndex]!, rarity),
			})
			collect(close, seed, hit, scores.close)
			// Never zero, so even a creator with nothing in common gets someone
			collect(loose, seed, hit, scores.loose + 0.01)
		})
	})

	const best = pickBest(close) ?? pickBest(loose)
	if (!best) return null

	const { hit, seed } = best
	const user = await fetchUser(hit.author_id!).catch(() => ({
		username: hit.author,
		avatarUrl: null,
	}))
	return {
		id: hit.author_id!,
		...user,
		project: {
			id: hit.project_id,
			name: hit.title,
			slug: hit.slug ?? hit.project_id,
			iconUrl: hit.icon_url || null,
		},
		ownProject: toWrappedProject(seed.project),
		shared: sharedTags(seed.project, new Set(hit.categories)),
		mutual: false,
	}
}

export async function findCreatorTwin(
	userId: string,
	owned: OwnedProject[],
	topProjectIds: string[],
	gameVersions: string[],
): Promise<CreatorTwin | null> {
	const byId = new Map(owned.map((project) => [project.id, project]))
	const ranked = [
		...topProjectIds.flatMap((id) => byId.get(id) ?? []),
		...[...owned].sort((a, b) => b.downloads - a.downloads),
	]
	const seedProjects = [...new Set(ranked)].slice(0, SEEDS)
	if (!seedProjects.length) return null

	const paired = await pairedTwin(userId, owned).catch((err) => {
		console.error('[Modrinth Extras] Failed to load the creator twin pairings:', err)
		return null
	})
	return paired ?? searchedTwin(userId, owned, seedProjects, gameVersions)
}
