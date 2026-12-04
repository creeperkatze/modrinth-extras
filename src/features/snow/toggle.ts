import { getSettings, saveSettings } from '../../core/settings'

export const TOGGLE_SNOW_EVENT = 'modrinth-extras:toggle-snow'

// The site-wide snow component owns the toast, so other triggers only ask it to toggle
export function requestSnowToggle() {
	window.dispatchEvent(new Event(TOGGLE_SNOW_EVENT))
}

export async function toggleSnow(): Promise<boolean> {
	const settings = await getSettings()
	const enabled = !settings.snow.enabled
	await saveSettings({ ...settings, snow: { ...settings.snow, enabled, seasonal: false } })
	return enabled
}

// The holiday season runs from December 1st to January 6th, named after its December
export function currentSeason(date = new Date()): number | null {
	if (date.getMonth() === 11) return date.getFullYear()
	if (date.getMonth() === 0 && date.getDate() <= 6) return date.getFullYear() - 1
	return null
}

// Starts the snow once per season, and stops snow that started on its own once the season ends
export async function updateSeasonalSnow(): Promise<'started' | null> {
	const settings = await getSettings()
	const season = currentSeason()
	const { snow } = settings
	if (season === null) {
		if (snow.enabled && snow.seasonal) {
			await saveSettings({ ...settings, snow: { ...snow, enabled: false, seasonal: false } })
		}
		return null
	}
	if (!settings.seasonalSnow.enabled || snow.season === season) return null
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null
	if (snow.enabled) {
		await saveSettings({ ...settings, snow: { ...snow, season } })
		return null
	}
	await saveSettings({ ...settings, snow: { enabled: true, season, seasonal: true } })
	return 'started'
}

// Turning seasonal snow off in the settings also stops snow that started on its own
export async function stopSeasonalSnow() {
	const settings = await getSettings()
	if (!settings.snow.enabled || !settings.snow.seasonal) return
	await saveSettings({ ...settings, snow: { ...settings.snow, enabled: false, seasonal: false } })
}
