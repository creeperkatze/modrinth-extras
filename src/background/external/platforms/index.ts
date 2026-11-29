import type { MatchableProject, PlatformMatch } from '../../../features/platforms/matching'
import { findCurseForgeProject, findCurseForgeUser } from './curseforge'
import { findHangarProject, findHangarUser } from './hangar'
import { findSmithedProject, findSmithedUser } from './smithed'
import { findSpigotProject, findSpigotUser } from './spigot'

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
