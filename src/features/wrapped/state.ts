import { storage } from '@wxt-dev/storage'
import { ref } from 'vue'
import { browser } from 'wxt/browser'

export type WrappedSource = 'dashboard' | 'popup'

// Opened with this hash, so the popup can open it through a normal link
export const WRAPPED_HASH = '#modrinth-extras-wrapped'

// Shared by the dashboard card and the overlay, which are separate apps in the same content script
export const wrappedOpen = ref(false)

// Wrapped is out from December 1 until the end of January
export function wrappedYear(now = new Date()): number | null {
	const month = now.getMonth()
	if (month === 11) return now.getFullYear()
	if (month === 0) return now.getFullYear() - 1
	return null
}

interface WrappedPromoState {
	year: number
	dismissed: boolean
}

// The promo cards in the popup and on the dashboard, closed once per year
export const wrappedPromoItem = storage.defineItem<WrappedPromoState | null>('sync:wrappedPromo', {
	defaultValue: null,
})

// Muting the music sticks for every later visit
export const wrappedMutedItem = storage.defineItem<boolean>('local:wrappedMuted', {
	defaultValue: false,
})

export function isPromoDismissed(state: WrappedPromoState | null, year: number): boolean {
	return state?.year === year && state.dismissed
}

export async function dismissWrappedPromo(year: number): Promise<void> {
	await wrappedPromoItem.setValue({ year, dismissed: true })
}

export function openWrapped(source: WrappedSource): void {
	wrappedOpen.value = true
	trackWrapped('wrapped_opened', { source })
}

// Sent through the background so the current page URL is never attached
export function trackWrapped(event: string, properties?: Record<string, string>): void {
	browser.runtime.sendMessage({ type: 'track-event', event, properties }).catch(() => {})
}
