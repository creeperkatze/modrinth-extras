import { getFlag, setFlag } from '../../core/flags'
import { getSettings, saveSettings } from '../../core/settings'

export const releaseUrl = (version: string) =>
	`https://github.com/creeperkatze/modrinth-extras/releases/tag/v${version}`

const minorVersion = (version: string) => version.split('.').slice(0, 2).join('.')

// Patch releases only hold fixes, so the notice is for the release that started the minor version
export const noticeVersion = (version: string) => `${minorVersion(version)}.0`

export const isSameNotice = (a: string, b: string) => minorVersion(a) === minorVersion(b)

export function isNoticeworthyUpdate(previousVersion: string | undefined, version: string) {
	return !previousVersion || !isSameNotice(previousVersion, version)
}

// Another browser may already have saved this notice
export async function saveExtensionUpdate(version: string) {
	const waiting = await getFlag('updateNoticeVersion')
	if (waiting && isSameNotice(waiting, version)) return
	await setFlag('updateNoticeVersion', noticeVersion(version))
}

export async function dismissUpdateNotice(version: string) {
	await setFlag('dismissedUpdateNotice', version)
}

// Also dismissed, so turning notices back on doesn't bring this one back
export async function turnOffUpdateNotices(version: string) {
	await dismissUpdateNotice(version)
	const settings = await getSettings()
	await saveSettings({ ...settings, updateNotice: { enabled: false } })
}
