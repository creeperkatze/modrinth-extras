import { capitalizeString } from '@modrinth/utils'

const LOADER_NAMES: Record<string, string> = {
	neoforge: 'NeoForge',
	liteloader: 'LiteLoader',
	bungeecord: 'BungeeCord',
	datapack: 'Data Pack',
	optifine: 'OptiFine',
	minecraft: 'Vanilla',
	modloader: 'ModLoader',
	babric: 'Babric',
	bta_babric: 'BTA (Babric)',
	java_agent: 'Java Agent',
	legacy_fabric: 'Legacy Fabric',
	nilloader: 'NilLoader',
}

export function loaderName(loader: string): string {
	return LOADER_NAMES[loader] ?? capitalizeString(loader)
}

export function countryName(code: string, locale: string): string {
	try {
		return new Intl.DisplayNames([locale], { type: 'region' }).of(code.toUpperCase()) ?? code
	} catch {
		return code
	}
}

// Dates from the stats are whole UTC days
export function formatDay(date: string, locale: string): string {
	return new Intl.DateTimeFormat(locale, {
		month: 'long',
		day: 'numeric',
		timeZone: 'UTC',
	}).format(new Date(`${date}T00:00:00Z`))
}

export function monthLabels(locale: string, year: number): string[] {
	const formatter = new Intl.DateTimeFormat(locale, { month: 'narrow', timeZone: 'UTC' })
	return Array.from({ length: 12 }, (_, month) => formatter.format(Date.UTC(year, month, 1)))
}

// The same flags as the website's language picker
export function flagUrl(code: string): string {
	return `https://flagcdn.com/${code.toLowerCase()}.svg`
}

// Rankings only keep the top entries, so the share is of every download
export function topShare(ranked: { downloads: number }[], total: number): number {
	return Math.round(((ranked[0]?.downloads ?? 0) / Math.max(1, total)) * 100)
}

// The maze cube from the Modrinth App page, which has one for each theme
export function mazeCubeUrl(): string {
	const light = document.documentElement.classList.contains('light-mode')
	return `https://cdn.modrinth.com/app-landing/cube-${light ? 'light' : 'black'}.png`
}
