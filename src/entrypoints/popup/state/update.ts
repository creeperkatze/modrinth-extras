import { storage } from '@wxt-dev/storage'
import { ref } from 'vue'
import { browser } from 'wxt/browser'

export type UpdateState =
	| { status: 'checking' }
	| { status: 'latest' }
	| { status: 'available'; latest: string }
	| { status: 'unknown' }

export const update = ref<UpdateState>({ status: 'checking' })

const UPDATE_CHECK_TTL = 10 * 60 * 1000

const updateCheckCacheItem = storage.defineItem<{ tag: string; ts: number }>(
	'local:updateCheckCache',
)

async function latestReleaseTag(): Promise<string> {
	const entry = await updateCheckCacheItem.getValue()
	if (entry && Date.now() - entry.ts < UPDATE_CHECK_TTL) return entry.tag

	const res = await fetch(
		`https://api.github.com/repos/creeperkatze/modrinth-extras/releases/latest`,
	)
	if (!res.ok) throw new Error(`HTTP ${res.status}`)
	const data = await res.json()
	const tag: string = data.tag_name?.replace(/^v/, '') ?? ''
	await updateCheckCacheItem.setValue({ tag, ts: Date.now() })
	return tag
}

let started = false

// Runs once per popup so the header badge and the about page share the result
export async function checkForUpdate() {
	if (started) return
	started = true
	try {
		const version = browser.runtime.getManifest().version
		const tag = await latestReleaseTag()
		if (!tag) update.value = { status: 'unknown' }
		else if (tag === version) update.value = { status: 'latest' }
		else update.value = { status: 'available', latest: tag }
	} catch (err) {
		update.value = { status: 'unknown' }
		console.error('[Modrinth Extras] Failed to check for updates:', err)
	}
}
