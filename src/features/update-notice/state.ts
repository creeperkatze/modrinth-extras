import { storage } from '@wxt-dev/storage'

import { getSettings, saveSettings } from '../../core/settings'

interface UpdateNoticeState {
	version: string
	dismissed: boolean
}

export const updateNoticeItem = storage.defineItem<UpdateNoticeState>('sync:updateNotice')

export const releaseUrl = (version: string) =>
	`https://github.com/creeperkatze/modrinth-extras/releases/tag/v${version}`

const minorVersion = (version: string) => version.split('.').slice(0, 2).join('.')

// Patch releases only hold fixes, so the notice is for the release that started the minor version
export const noticeVersion = (version: string) => `${minorVersion(version)}.0`

export const isSameNotice = (a: string, b: string) => minorVersion(a) === minorVersion(b)

export function isNoticeworthyUpdate(previousVersion: string | undefined, version: string) {
	return !previousVersion || !isSameNotice(previousVersion, version)
}

// Another browser may already have dismissed this notice
export async function saveExtensionUpdate(version: string) {
	const state = await updateNoticeItem.getValue()
	if (state && isSameNotice(state.version, version)) return
	await updateNoticeItem.setValue({ version: noticeVersion(version), dismissed: false })
}

export async function dismissUpdateNotice(version: string) {
	await updateNoticeItem.setValue({ version, dismissed: true })
}

// Also dismissed, so turning notices back on doesn't bring this one back
export async function turnOffUpdateNotices(version: string) {
	await dismissUpdateNotice(version)
	const settings = await getSettings()
	await saveSettings({ ...settings, updateNotice: { enabled: false } })
}
