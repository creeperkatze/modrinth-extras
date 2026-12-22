import { DEFAULTS, type ExtensionSettings, withoutSecrets } from '../../core/settings'
import type { SyncedListState } from '../../core/synced-list'
import { MAX_QUICK_ACTION_PROFILES, type QuickActionProfile } from '../quick-actions/profiles'
import { MAX_CUSTOM_THEMES, type NamedTheme } from '../themes/library'
import { importThemeFile, THEME_FILE_VERSION } from '../themes/themes'

// Raised when the file layout changes, so older files can be recognised and converted
const BACKUP_VERSION = 1

export interface Backup {
	settings: ExtensionSettings
	themes: SyncedListState<NamedTheme>
	profiles: SyncedListState<QuickActionProfile>
}

export type BackupImportResult = { backup: Backup } | { error: 'invalid' | 'newer' }

export function exportBackup({ settings, themes, profiles }: Backup): string {
	return JSON.stringify(
		{ version: BACKUP_VERSION, settings: withoutSecrets(settings), themes, profiles },
		null,
		'\t',
	)
}

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasSameType(value: unknown, fallback: unknown): boolean {
	if (Array.isArray(fallback)) {
		return Array.isArray(value) && value.every((item) => typeof item === 'string')
	}
	return typeof value === typeof fallback
}

// Anything missing or of the wrong type keeps its default. Secrets are never taken from a file.
function readSettings(value: Record<string, unknown>, current: ExtensionSettings) {
	const result = structuredClone(DEFAULTS) as unknown as Record<string, Record<string, unknown>>
	const safe = withoutSecrets(current)
	for (const [key, group] of Object.entries(result)) {
		const imported = value[key]
		const own = (current as unknown as Record<string, Record<string, unknown>>)[key]!
		for (const [subKey, fallback] of Object.entries(group)) {
			if (!(subKey in safe[key]!)) group[subKey] = own[subKey]
			else if (isObject(imported) && hasSameType(imported[subKey], fallback)) {
				group[subKey] = imported[subKey]
			}
		}
	}
	const settings = result as unknown as ExtensionSettings
	// A file can turn telemetry off, but never back on
	settings.telemetry.enabled &&= current.telemetry.enabled
	return settings
}

function readList<T extends { id: string }>(
	value: unknown,
	max: number,
	readItem: (item: Record<string, unknown>) => T | null,
): SyncedListState<T> {
	if (!isObject(value) || !Array.isArray(value.items)) return { selected: '', items: [] }
	const items = new Map<string, T>()
	for (const raw of value.items.slice(0, max)) {
		const item = isObject(raw) ? readItem(raw) : null
		if (item) items.set(item.id, item)
	}
	const selected = typeof value.selected === 'string' ? value.selected : ''
	return { selected, items: [...items.values()] }
}

function readTheme(item: Record<string, unknown>): NamedTheme | null {
	const file = JSON.stringify({ ...item, version: THEME_FILE_VERSION })
	const result = importThemeFile(file, 'Theme')
	if (!('theme' in result)) return null
	// The id is kept, so the selected theme still matches
	const { id } = item
	const keepId = typeof id === 'string' && /^custom-[\w-]+$/.test(id)
	return keepId ? { ...result.theme, id } : result.theme
}

function readProfile(item: Record<string, unknown>): QuickActionProfile | null {
	const { id, name, modLoader, pluginLoader, shaderLoader, gameVersion } = item
	const { downloadDependencies } = item
	if (typeof id !== 'string' || !/^profile-[\w-]+$/.test(id)) return null
	if (
		typeof name !== 'string' ||
		typeof modLoader !== 'string' ||
		typeof pluginLoader !== 'string' ||
		typeof shaderLoader !== 'string' ||
		typeof gameVersion !== 'string' ||
		typeof downloadDependencies !== 'boolean'
	) {
		return null
	}
	return { id, name, modLoader, pluginLoader, shaderLoader, gameVersion, downloadDependencies }
}

export function importBackup(contents: string, current: ExtensionSettings): BackupImportResult {
	let value: unknown
	try {
		value = JSON.parse(contents)
	} catch {
		return { error: 'invalid' }
	}
	if (!isObject(value) || !Number.isInteger(value.version) || !isObject(value.settings)) {
		return { error: 'invalid' }
	}
	if ((value.version as number) > BACKUP_VERSION) return { error: 'newer' }

	return {
		backup: {
			settings: readSettings(value.settings, current),
			themes: readList(value.themes, MAX_CUSTOM_THEMES, readTheme),
			profiles: readList(value.profiles, MAX_QUICK_ACTION_PROFILES, readProfile),
		},
	}
}
