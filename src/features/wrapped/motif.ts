import { seededRandom as random } from '../../utils/random'
import { pickArchetype } from './archetype'
import type { RankedEntry, RankedProject, WrappedStats } from './stats'

// The picture behind each archetype, shared by the slide and the share card
export type ArchetypeMotif =
	| { kind: 'orbit'; images: string[]; projects: string[]; centerUrl: string | null; count: number }
	| { kind: 'searchlight' }
	| { kind: 'waffle'; share: number; images: string[] }
	| { kind: 'map'; countries: RankedEntry[] }
	| { kind: 'quilt'; loaders: RankedEntry[] }
	| { kind: 'blocks'; daily: number[] }

export function projectIcons(projects: RankedProject[]): string[] {
	return projects.flatMap(({ project }) => (project.iconUrl ? [project.iconUrl] : []))
}

// Modpacks circling the creator and their own projects
export function orbitProps(stats: WrappedStats, avatarUrl: string | null) {
	return {
		images: projectIcons(stats.topModpacks),
		projects: projectIcons(stats.topProjects),
		centerUrl: avatarUrl,
		count: stats.modpackCount,
	}
}

// Null means the rays stand on their own
export function archetypeMotif(
	stats: WrappedStats,
	avatarUrl: string | null,
): ArchetypeMotif | null {
	switch (pickArchetype(stats).id) {
		case 'modpack':
			return { kind: 'orbit', ...orbitProps(stats, avatarUrl) }
		case 'viral':
		case 'rising':
			return null
		case 'specialist':
			return { kind: 'searchlight' }
		case 'workshop':
			return { kind: 'waffle', share: 0.7, images: projectIcons(stats.topProjects) }
		case 'globetrotter':
			return { kind: 'map', countries: stats.countries }
		case 'loyalist':
			return { kind: 'quilt', loaders: stats.loaders }
		case 'builder':
			return { kind: 'blocks', daily: stats.dailyDownloads }
	}
}

export interface OrbitItem {
	angle: number
	image?: string
	// Packs past the ones with an icon slot are just dots
	dot: boolean
}

// The first ring holds the creator's projects, the rest hold modpacks, biggest closest
const ORBIT_PACKS = [[], [0], [1, 2], [3, 4], []]
const ORBIT_MAX_DOTS = 24

export function orbitRings(images: string[], projects: string[], count: number) {
	// Without any modpack icons, empty slots still show the fallback icon
	const packs: (string | undefined)[] = images.length ? images : [undefined, undefined, undefined]
	const dots = Math.min(ORBIT_MAX_DOTS, Math.max(0, count - packs.length))
	return ORBIT_PACKS.map((indexes, ring) => {
		const own = ring === 0
		const icons = own
			? projects
			: indexes.filter((index) => index < packs.length).map((index) => packs[index])
		// The two outer rings share the dots
		const ringDots = ring === 3 ? Math.floor(dots / 2) : ring === 4 ? Math.ceil(dots / 2) : 0
		const slots = icons.length + ringDots
		const offset = random(ring + 50) * 360
		return {
			own,
			items: Array.from({ length: slots }, (_, slot): OrbitItem => ({
				angle: offset + (slot / slots) * 360,
				image: icons[slot],
				dot: slot >= icons.length,
			})),
		}
	})
}

export interface PileBlock {
	id: number
	column: number
	level: number
	top: boolean
	shade: number
	delay: number
}

export const PILE_COLUMNS = 53
export const PILE_MAX_STACK = 15
const PILE_DURATION_S = 2.6

// One column per week, as tall as the square root of its downloads
export function pileBlocks(daily: number[]): PileBlock[] {
	const weeks = Array.from({ length: PILE_COLUMNS }, (_, week) =>
		daily.slice(week * 7, week * 7 + 7).reduce((sum, value) => sum + value, 0),
	)
	const max = Math.max(1, ...weeks)
	// Starts at the first week with downloads, so a late start doesn't leave a pause
	const first = Math.max(
		0,
		weeks.findIndex((total) => total > 0),
	)
	const step = Math.min(0.05, PILE_DURATION_S / Math.max(1, PILE_COLUMNS - first))
	return weeks.flatMap((total, column) => {
		const stack = total > 0 ? Math.max(1, Math.round(Math.sqrt(total / max) * PILE_MAX_STACK)) : 0
		return Array.from({ length: stack }, (_, level) => ({
			id: column * PILE_MAX_STACK + level,
			column,
			level,
			top: level === stack - 1,
			shade: random(column * 31 + level),
			delay: (column - first) * step + level * 0.07,
		}))
	})
}

// Patches per loader for its share, rounded so they still add up to the total
export function quiltPatches(loaders: RankedEntry[], total: number): string[] {
	const list = loaders.length ? loaders : [{ key: 'unknown', downloads: 1 }]
	const sum = Math.max(
		1,
		list.reduce((acc, { downloads }) => acc + downloads, 0),
	)
	const exact = list.map(({ downloads }) => (downloads / sum) * total)
	const counts = exact.map(Math.floor)
	const byRemainder = exact
		.map((value, index) => ({ index, remainder: value - Math.floor(value) }))
		.sort((a, b) => b.remainder - a.remainder)
	let left = total - counts.reduce((acc, count) => acc + count, 0)
	for (const { index } of byRemainder) {
		if (left-- <= 0) break
		counts[index]!++
	}
	const kinds = counts.flatMap((count, index) =>
		Array.from({ length: count }, () => list[index]!.key),
	)
	// Shuffled so it looks sewn together from scraps
	const order = kinds.map((_, id) => id).sort((a, b) => random(a + 300) - random(b + 300))
	return order.map((index) => kinds[index]!)
}

// Tile ids in the order they light up, spread out over the grid
export function waffleOrder(total: number): number[] {
	return Array.from({ length: total }, (_, id) => id).sort(
		(a, b) => random(a + 700) - random(b + 700),
	)
}
