import avatarFallback from '../../assets/icons/avatar-fallback.svg?raw'
import builder from '../../assets/illustrations/wrapped/archetype/builder.svg?raw'
import explorer from '../../assets/illustrations/wrapped/archetype/explorer.svg?raw'
import loyalist from '../../assets/illustrations/wrapped/archetype/loyalist.svg?raw'
import modpack from '../../assets/illustrations/wrapped/archetype/modpack.svg?raw'
import rising from '../../assets/illustrations/wrapped/archetype/rising.svg?raw'
import specialist from '../../assets/illustrations/wrapped/archetype/specialist.svg?raw'
import viral from '../../assets/illustrations/wrapped/archetype/viral.svg?raw'
import workshop from '../../assets/illustrations/wrapped/archetype/workshop.svg?raw'
import logo from '../../public/logo.svg?raw'
import { svgDataUrl, withSvgAttributes } from '../../utils/svg'
import type { ArchetypeId } from './archetype'

const ILLUSTRATIONS: Record<ArchetypeId, string> = {
	builder,
	explorer,
	loyalist,
	modpack,
	rising,
	specialist,
	viral,
	workshop,
}

// Sized up so the badge stays sharp on the canvas
export function illustrationUrl(id: ArchetypeId): string {
	return svgDataUrl(withSvgAttributes(ILLUSTRATIONS[id], { width: '600', height: '600' }))
}

// The cube Modrinth shows for a user or project without an image
export function avatarFallbackUrl(): string {
	return svgDataUrl(withSvgAttributes(avatarFallback, { width: '256', height: '256' }))
}

// The mark and the wordmark both use currentColor, so each gets its own colour here
export function logoUrl(markColor: string, textColor: string): string {
	return svgDataUrl(
		logo
			.replace('fill:currentColor', `fill:${markColor}`)
			.replace('fill="currentColor"', `fill="${textColor}"`),
	)
}
