import { storage, type StorageItemKey, type WxtStorageItem } from '@wxt-dev/storage'
import { onScopeDispose, type Ref, shallowRef } from 'vue'

// What the extension remembers about the user, like a closed card. A choice in the settings page is a setting
export interface Flags {
	// Starts the wait before the donate and Discord cards
	installedAt: number | null
	dismissedDonatePrompt: boolean
	dismissedDiscordPrompt: boolean
	// Updated from a version before the tour, so it explains what moved
	extensionUpdated: boolean
	seenTourSteps: string[]
	// The feature update whose notice is waiting, and the last one closed
	updateNoticeVersion: string | null
	dismissedUpdateNotice: string | null
	// The year they were closed for, so they come back next December
	dismissedWrappedPopupCard: number | null
	dismissedWrappedBanner: number | null
	wrappedMuted: boolean
}

export type Flag = keyof Flags

const DEFAULT_FLAGS: Flags = {
	installedAt: null,
	dismissedDonatePrompt: false,
	dismissedDiscordPrompt: false,
	extensionUpdated: false,
	seenTourSteps: [],
	updateNoticeVersion: null,
	dismissedUpdateNotice: null,
	dismissedWrappedPopupCard: null,
	dismissedWrappedBanner: null,
	wrappedMuted: false,
}

const items = new Map<Flag, WxtStorageItem<unknown, {}>>()

// One sync item per flag, so two contexts saving different flags never overwrite each other
function flagItem<K extends Flag>(name: K): WxtStorageItem<Flags[K], {}> {
	let item = items.get(name)
	if (!item) {
		item = storage.defineItem<Flags[K]>(`sync:flag:${name}`, { fallback: DEFAULT_FLAGS[name] })
		items.set(name, item)
	}
	return item as WxtStorageItem<Flags[K], {}>
}

export function getFlag<K extends Flag>(name: K): Promise<Flags[K]> {
	return flagItem(name).getValue()
}

export function setFlag<K extends Flag>(name: K, value: Flags[K]): Promise<void> {
	return flagItem(name).setValue(value)
}

// Undefined until loaded, so nothing a flag hides shows up for a moment first
export function useFlag<K extends Flag>(name: K): Readonly<Ref<Flags[K] | undefined>> {
	const value = shallowRef<Flags[K]>()
	const item = flagItem(name)
	onScopeDispose(item.watch((next) => (value.value = next)))
	item
		.getValue()
		.then((stored) => (value.value = stored))
		.catch((err) => console.error(`[Modrinth Extras] Failed to load the ${name} flag:`, err))
	return value
}

interface OldPrompt {
	dismissed: boolean
	installedAt?: number
}

interface OldUpdateNotice {
	version: string
	dismissed: boolean
}

interface OldTour {
	updated: boolean
	seenSteps: string[]
}

const OLD_PROMPTS = {
	donatePrompt: 'dismissedDonatePrompt',
	discordPrompt: 'dismissedDiscordPrompt',
} as const

// Another browser may have moved its own first, so a dismissal or seen step is never undone
export async function moveToFlags(): Promise<void> {
	const moved: StorageItemKey[] = []
	const installDates: number[] = []

	for (const [name, flag] of Object.entries(OLD_PROMPTS)) {
		// Older versions kept the prompts in local storage
		for (const key of [`sync:${name}`, `local:${name}`] as const) {
			const old = await storage.getItem<OldPrompt>(key)
			if (!old) continue
			if (old.dismissed) await setFlag(flag, true)
			if (old.installedAt) installDates.push(old.installedAt)
			moved.push(key)
		}
	}
	if (installDates.length) {
		const installedAt = (await getFlag('installedAt')) ?? Infinity
		await setFlag('installedAt', Math.min(installedAt, ...installDates))
	}

	const notice = await storage.getItem<OldUpdateNotice>('sync:updateNotice')
	if (notice) {
		if (!(await getFlag('updateNoticeVersion'))) {
			await setFlag('updateNoticeVersion', notice.version)
			if (notice.dismissed) await setFlag('dismissedUpdateNotice', notice.version)
		}
		moved.push('sync:updateNotice')
	}

	const tour = await storage.getItem<OldTour>('sync:introductionTour')
	if (tour) {
		if (tour.updated) await setFlag('extensionUpdated', true)
		const seen = await getFlag('seenTourSteps')
		await setFlag('seenTourSteps', [...new Set([...seen, ...tour.seenSteps])])
		moved.push('sync:introductionTour')
	}

	if (moved.length) await storage.removeItems(moved)
}
