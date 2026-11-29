import { browser } from 'wxt/browser'

import { getSettings, watchSettings } from '../core/settings'
import { CURSEFORGE_ORIGIN, CURSEFORGE_ORIGINS } from '../features/curseforge-integration/origins'

const SCRIPT_ID = 'curseforge'
const BRIDGE_ID = 'curseforge-bridge'

type ContentScript = Parameters<typeof browser.scripting.registerContentScripts>[0][number]

async function grantedOrigins(): Promise<string[]> {
	const granted = await Promise.all(
		CURSEFORGE_ORIGINS.map((origin) => browser.permissions.contains({ origins: [origin] })),
	)
	return CURSEFORGE_ORIGINS.filter((_, i) => granted[i])
}

async function wantedScripts(): Promise<ContentScript[]> {
	const settings = await getSettings()
	if (!settings.curseforgeIntegration.enabled) return []
	const origins = await grantedOrigins()
	if (!origins.length) return []

	const scripts: ContentScript[] = [
		{
			id: SCRIPT_ID,
			matches: origins,
			js: ['content-scripts/curseforge.js'],
			runAt: 'document_idle',
		},
	]
	// Only www navigates client-side and needs the bridge
	if (origins.includes(CURSEFORGE_ORIGIN)) {
		scripts.push({
			id: BRIDGE_ID,
			matches: [CURSEFORGE_ORIGIN],
			js: ['content-scripts/curseforge-bridge.js'],
			runAt: 'document_start',
			world: 'MAIN',
		})
	}
	return scripts
}

function scriptsKey(scripts: Pick<ContentScript, 'id' | 'matches'>[]): string {
	return JSON.stringify(scripts.map((script) => [script.id, script.matches?.toSorted()]).toSorted())
}

async function syncScripts(): Promise<void> {
	const [wanted, registered] = await Promise.all([
		wantedScripts(),
		browser.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID, BRIDGE_ID] }),
	])
	if (scriptsKey(wanted) === scriptsKey(registered)) return

	if (registered.length) {
		await browser.scripting.unregisterContentScripts({ ids: registered.map((script) => script.id) })
	}
	if (wanted.length) await browser.scripting.registerContentScripts(wanted)
	console.log(
		`[Modrinth Extras] CurseForge integration: Registered content scripts for ${wanted[0]?.matches?.join(', ') || 'no sites'}`,
	)
}

let queue = Promise.resolve()

// Overlapping syncs would register the same script ID twice
function scheduleSync() {
	queue = queue
		.then(syncScripts)
		.catch((err) =>
			console.error('[Modrinth Extras] Failed to register CurseForge content scripts:', err),
		)
}

export function initCurseForgeScripts() {
	scheduleSync()
	watchSettings(scheduleSync)
	browser.permissions.onAdded.addListener(scheduleSync)
	browser.permissions.onRemoved.addListener(scheduleSync)
}
