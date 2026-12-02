import { parseUrl } from '../../utils/url'

// Slugs are only unique within a class, like mc-mods or modpacks
export type CurseForgePage = { category: string; slug: string }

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

export function parseCurseForgePage(url: string): CurseForgePage | null {
	const parsed = parseUrl(url)
	if (parsed?.hostname !== 'www.curseforge.com' && parsed?.hostname !== 'legacy.curseforge.com') {
		return null
	}
	const [, category, slug] = parsed.pathname.match(CURSEFORGE_PATTERN) ?? []
	return category && slug ? { category, slug } : null
}
