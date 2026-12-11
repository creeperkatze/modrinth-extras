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

// Patch releases are only fixes, so they get no notice
export function isNoticeworthyUpdate(previousVersion: string | undefined, version: string) {
	return !previousVersion || minorVersion(previousVersion) !== minorVersion(version)
}

// Another browser may already have dismissed this version
export async function saveExtensionUpdate(version: string) {
	const state = await updateNoticeItem.getValue()
	if (state?.version !== version) await updateNoticeItem.setValue({ version, dismissed: false })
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
