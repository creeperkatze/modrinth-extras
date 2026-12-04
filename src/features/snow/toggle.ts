import { getSettings, saveSettings } from '../../core/settings'

export const TOGGLE_SNOW_EVENT = 'modrinth-extras:toggle-snow'

// The site-wide snow component owns the toast, so other triggers only ask it to toggle
export function requestSnowToggle() {
	window.dispatchEvent(new Event(TOGGLE_SNOW_EVENT))
}

export async function toggleSnow(): Promise<boolean> {
	const settings = await getSettings()
	const enabled = !settings.snow.enabled
	await saveSettings({ ...settings, snow: { enabled } })
	return enabled
}
