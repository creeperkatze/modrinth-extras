import type { Labrinth } from '@modrinth/api-client'
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'

import { modrinthClient } from '../../api/client'

export type FoundUser = Labrinth.Users.v3.SearchUser

const SEARCH_DELAY_MS = 250

export function userPath(user: FoundUser): string {
	return `/user/${encodeURIComponent(user.username)}`
}

// Finds usernames starting with the query, an exact match first. A null query turns it off.
export function useUserSearch(query: () => string | null) {
	const results = shallowRef<FoundUser[]>([])
	const loading = ref(false)
	const failed = ref(false)

	let timer: ReturnType<typeof setTimeout> | undefined
	let searchId = 0

	// The last results stay while typing, without the ones that no longer match
	const users = computed(() => {
		const start = query()?.toLowerCase()
		if (!start) return []
		return results.value.filter((user) => user.username.toLowerCase().startsWith(start))
	})

	async function search(value: string) {
		const id = ++searchId
		loading.value = true
		failed.value = false
		try {
			const found = await modrinthClient.labrinth.users_v3.search(value)
			if (id === searchId) results.value = found
		} catch (err) {
			if (id !== searchId) return
			results.value = []
			failed.value = true
			console.error('[Modrinth Extras] Failed to search users:', err)
		} finally {
			if (id === searchId) loading.value = false
		}
	}

	function cancel() {
		clearTimeout(timer)
		searchId++
	}

	function retry() {
		const value = query()
		if (value) void search(value)
	}

	watch(
		query,
		(value, previous) => {
			cancel()
			failed.value = false
			loading.value = !!value
			if (!value) {
				results.value = []
				return
			}
			// Only typing waits, turning the search on runs it right away
			timer = setTimeout(() => search(value), previous == null ? 0 : SEARCH_DELAY_MS)
		},
		{ immediate: true },
	)

	onScopeDispose(cancel)

	return { users, loading, failed, retry }
}
