import type { Labrinth } from '@modrinth/api-client'

import { modrinthClient } from '../../api/client'

// Your own projects, plus every project of the organizations you own
export async function fetchWrappedProjects(
	userId: string,
): Promise<Labrinth.Projects.v3.Project[]> {
	const [direct, all] = await Promise.all([
		modrinthClient.labrinth.users_v3.getProjects(userId),
		modrinthClient.labrinth.users_v3.getAllProjects(userId),
	])
	const directIds = new Set(direct.map((project) => project.id))
	const ownedOrganizations = new Set(
		Object.values(all.organizations)
			.filter(({ members }) => members.some(({ is_owner, user }) => is_owner && user.id === userId))
			.map(({ id }) => id),
	)
	return all.projects.filter(
		({ id, organization }) =>
			directIds.has(id) || (!!organization && ownedOrganizations.has(organization)),
	)
}
