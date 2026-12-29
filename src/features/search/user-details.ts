import type { Labrinth } from '@modrinth/api-client'
import { shallowRef, watch } from 'vue'

import { modrinthClient } from '../../api/client'
import type { FoundUser } from './useUserSearch'

export type UserDetails = Labrinth.Users.v3.User

export interface UserStats {
	projects: number
	downloads: number
}

// The search only returns names and avatars, so the rest is loaded for all results at once
export function useUserDetails(users: () => FoundUser[]) {
	const details = shallowRef(new Map<string, UserDetails>())
	const requested = new Set<string>()

	watch(users, async (list) => {
		const ids = list.map((user) => user.id).filter((id) => !requested.has(id))
		if (!ids.length) return
		for (const id of ids) requested.add(id)
		try {
			const loaded = await modrinthClient.labrinth.users_v3.getMultiple(ids)
			details.value = new Map([...details.value, ...loaded.map((user) => [user.id, user] as const)])
		} catch (err) {
			for (const id of ids) requested.delete(id)
			console.error('[Modrinth Extras] Failed to load user details:', err)
		}
	})

	return details
}

const statsCache = new Map<string, UserStats>()

// No batch route has these, and the project search leaves out projects owned by someone else.
// Only call this for users that are on screen.
export async function fetchUserStats(id: string, signal: AbortSignal): Promise<UserStats> {
	const cached = statsCache.get(id)
	if (cached) return cached
	const projects = await modrinthClient.request<Labrinth.Projects.v3.Project[]>(
		`/user/${id}/projects`,
		{ api: 'labrinth', version: 3, method: 'GET', skipAuth: true, signal },
	)
	const stats = {
		projects: projects.length,
		downloads: projects.reduce((total, project) => total + project.downloads, 0),
	}
	statsCache.set(id, stats)
	return stats
}
