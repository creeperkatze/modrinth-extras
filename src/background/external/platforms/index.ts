import { ModrinthApiError } from '@modrinth/api-client'

import { modrinthClient } from '../../../api/client'
import {
	getMatchableProject,
	type MatchableProject,
	matchProject,
	type PlatformMatch,
} from '../../../features/platforms/matching'
import type { CurseForgePage, ModrinthMatch } from '../../../features/platforms/pages'
import { backgroundQueries } from '../../query'
import { findCurseForgeProject, findCurseForgeUser, getCurseForgeSource } from './curseforge'
import { findHangarProject, findHangarUser } from './hangar'
import { findSmithedProject, findSmithedUser } from './smithed'
import { findSpigotProject, findSpigotUser } from './spigot'

const MODRINTH_SEARCH_LIMIT = 10

// One platform being down or rate limited must not hide the others.
async function collect(
	lookups: Array<Promise<PlatformMatch | null>>,
	subject: string,
): Promise<PlatformMatch[]> {
	const results = await Promise.allSettled(lookups)

	return results.flatMap((result) => {
		if (result.status === 'rejected') {
			console.error(`[Modrinth Extras] Failed to look up ${subject} on a platform:`, result.reason)
			return []
		}
		return result.value ? [result.value] : []
	})
}

export function findPlatformProjects(project: MatchableProject): Promise<PlatformMatch[]> {
	return collect(
		[
			findCurseForgeProject(project),
			findHangarProject(project),
			findSpigotProject(project),
			findSmithedProject(project),
		],
		`project "${project.name}"`,
	)
}

export function findPlatformUsers(username: string): Promise<PlatformMatch[]> {
	return collect(
		[
			findCurseForgeUser(username),
			findHangarUser(username),
			findSpigotUser(username),
			findSmithedUser(username),
		],
		`user "${username}"`,
	)
}

// Checked in the same direction as the Other platforms card, with Modrinth as the reference
function sameProject(project: MatchableProject, source: MatchableProject): boolean {
	return matchProject(project, [{ item: true, ...source }]) !== null
}

async function findBySlug(source: MatchableProject): Promise<ModrinthMatch | null> {
	try {
		const project = await modrinthClient.labrinth.projects_v3.get(source.slug)
		if (!project.slug || !sameProject(await getMatchableProject(project), source)) return null
		return {
			slug: project.slug,
			name: project.name,
			iconUrl: project.icon_url ?? null,
			summary: project.summary,
			downloads: project.downloads,
			categories: [...project.categories, ...project.loaders],
			projectType: project.project_types[0] ?? 'mod',
		}
	} catch (err) {
		if (err instanceof ModrinthApiError && err.statusCode === 404) return null
		throw err
	}
}

async function findBySearch(source: MatchableProject): Promise<ModrinthMatch | null> {
	const results = await modrinthClient.labrinth.projects_v3.search({
		query: source.name,
		limit: MODRINTH_SEARCH_LIMIT,
	})
	for (const hit of results.hits) {
		if (!hit.slug) continue
		const authors = [hit.author, hit.organization].filter((name): name is string => !!name)
		if (!sameProject({ name: hit.name, slug: hit.slug, authors }, source)) continue
		return {
			slug: hit.slug,
			name: hit.name,
			iconUrl: hit.icon_url,
			summary: hit.summary,
			author: hit.author,
			downloads: hit.downloads,
			categories: [...hit.display_categories, ...hit.loaders],
			projectType: hit.project_types[0] ?? 'mod',
		}
	}
	return null
}

async function findModrinthProject(page: CurseForgePage): Promise<ModrinthMatch | null> {
	const source = await getCurseForgeSource(page.category, page.slug)
	if (!source) return null
	return (await findBySlug(source)) ?? (await findBySearch(source))
}

export function findModrinthMatch(page: CurseForgePage): Promise<ModrinthMatch | null> {
	return backgroundQueries.fetchQuery({
		queryKey: ['modrinth-match', page],
		queryFn: () => findModrinthProject(page),
	})
}
