import { ModrinthApiError } from '@modrinth/api-client'

import { modrinthClient } from '../../../api/client'
import {
	getMatchableProject,
	type MatchableProject,
	matchProject,
	type PlatformMatch,
} from '../../../features/platforms/matching'
import type { ModrinthMatch, PlatformPage } from '../../../features/platforms/pages'
import { backgroundQueries } from '../../query'
import { findCurseForgeProject, findCurseForgeUser, getCurseForgeSource } from './curseforge'
import { findHangarProject, findHangarUser, getHangarSource } from './hangar'
import { findSmithedProject, findSmithedUser, getSmithedSource } from './smithed'
import { findSpigotProject, findSpigotUser, getSpigotSource } from './spigot'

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

function getSource(page: PlatformPage): Promise<MatchableProject | null> {
	switch (page.platform) {
		case 'curseforge':
			return getCurseForgeSource(page.category, page.slug)
		case 'hangar':
			return getHangarSource(page.owner, page.slug)
		case 'spigot':
			return getSpigotSource(page.id)
		case 'smithed':
			return getSmithedSource(page.id)
	}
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

async function findModrinthProject(page: PlatformPage): Promise<ModrinthMatch | null> {
	const source = await getSource(page)
	if (!source) return null
	return (await findBySlug(source)) ?? (await findBySearch(source))
}

export function findModrinthMatch(page: PlatformPage): Promise<ModrinthMatch | null> {
	return backgroundQueries.fetchQuery({
		queryKey: ['modrinth-match', page],
		queryFn: () => findModrinthProject(page),
	})
}
