import { browser } from 'wxt/browser'

import { WRAPPED_HASH } from '../../../features/wrapped/state'

export async function getActiveTab() {
	const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
	return tab
}

export function modrinthUrl(path: string): string {
	return path.startsWith('http') ? path : `https://modrinth.com${path}`
}

export async function openUrl(url: string) {
	await browser.tabs.create({ url })
	window.close()
}

// True when an open Modrinth tab handled the message itself
async function messageModrinthTab(message: { type: string; path?: string }): Promise<boolean> {
	const tab = await getActiveTab()
	if (tab?.id === undefined || !tab.url?.startsWith('https://modrinth.com/')) return false
	try {
		const response = await browser.tabs.sendMessage(tab.id, message)
		return !!response?.ok
	} catch {
		// The page has no content script yet, for example right after an update
		return false
	}
}

// An open Modrinth tab navigates in place like a normal link, anything else gets a new tab
export async function openModrinth(path: string) {
	const url = modrinthUrl(path)
	if (await messageModrinthTab({ type: 'navigate', path: url })) window.close()
	else await openUrl(url)
}

// Opens over the page you are on, without leaving it
export async function openWrappedOnModrinth() {
	if (await messageModrinthTab({ type: 'open-wrapped' })) window.close()
	else await openUrl(modrinthUrl(`/${WRAPPED_HASH}`))
}
