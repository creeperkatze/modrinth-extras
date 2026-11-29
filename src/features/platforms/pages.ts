import { parseUrl } from '../../utils/url'

// Slugs are only unique within a class, like mc-mods or modpacks
export type CurseForgePage = { platform: 'curseforge'; category: string; slug: string }

export type PlatformPage =
	| CurseForgePage
	| { platform: 'hangar'; owner: string; slug: string }
	| { platform: 'spigot'; id: number }
	| { platform: 'smithed'; id: string }

export interface ModrinthMatch {
	slug: string
	name: string
	iconUrl: string | null
	summary: string
	author?: string
	downloads: number
	categories: string[]
	projectType: string
}

const CURSEFORGE_PATTERN =
	/^\/minecraft\/(mc-mods|modpacks|shaders|bukkit-plugins|texture-packs|data-packs)\/([^/?#]+)/
// Resource URLs look like /resources/luckperms.28140/ or just /resources/28140/
const SPIGOT_PATTERN = /^\/resources\/(?:[^/]*\.)?(\d+)(?:\/|$)/
const SMITHED_PATTERN = /^\/packs\/([^/?#]+)/
const HANGAR_PATTERN = /^\/([^/?#]+)\/([^/?#]+)/
// Top level pages that would otherwise look like an owner and project
const HANGAR_RESERVED = new Set([
	'api',
	'auth',
	'admin',
	'tools',
	'staff',
	'notifications',
	'linkout',
])

export function parsePlatformPage(url: string): PlatformPage | null {
	const parsed = parseUrl(url)
	if (!parsed) return null

	if (parsed.hostname === 'www.curseforge.com' || parsed.hostname === 'legacy.curseforge.com') {
		const [, category, slug] = parsed.pathname.match(CURSEFORGE_PATTERN) ?? []
		return category && slug ? { platform: 'curseforge', category, slug } : null
	}
	if (parsed.hostname === 'www.spigotmc.org') {
		const id = parsed.pathname.match(SPIGOT_PATTERN)?.[1]
		return id ? { platform: 'spigot', id: Number(id) } : null
	}
	if (parsed.hostname === 'smithed.net') {
		const id = parsed.pathname.match(SMITHED_PATTERN)?.[1]
		return id ? { platform: 'smithed', id: decodeURIComponent(id) } : null
	}
	if (parsed.hostname === 'hangar.papermc.io') {
		const [, owner, slug] = parsed.pathname.match(HANGAR_PATTERN) ?? []
		if (!owner || !slug || HANGAR_RESERVED.has(owner.toLowerCase())) return null
		return { platform: 'hangar', owner, slug }
	}
	return null
}
