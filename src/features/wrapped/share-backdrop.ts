import worldMap from '../../assets/world-map.json'
import { rgba } from '../../utils/color'
import { loadImage } from '../../utils/image'
import {
	type ArchetypeMotif,
	orbitRings,
	PILE_COLUMNS,
	pileBlocks,
	quiltPatches,
	waffleOrder,
} from './motif'

export interface Area {
	x: number
	y: number
	w: number
	h: number
}

interface Point {
	x: number
	y: number
}

type Images = Map<string, HTMLImageElement | null>

const MOTIF_ALPHA = 0.65
const TILT = (-6 * Math.PI) / 180
const MUTED = '#a3a8b1'

async function loadAll(urls: string[]): Promise<Images> {
	const unique = [...new Set(urls)]
	const loaded = await Promise.all(unique.map(loadImage))
	return new Map(unique.map((url, index) => [url, loaded[index] ?? null]))
}

function motifUrls(motif: ArchetypeMotif): string[] {
	if (motif.kind === 'orbit') return [...motif.images, ...motif.projects]
	if (motif.kind === 'waffle') return motif.images
	return []
}

function drawIcon(
	ctx: CanvasRenderingContext2D,
	image: HTMLImageElement | null | undefined,
	center: Point,
	size: number,
	accent: string,
) {
	const x = center.x - size / 2
	const y = center.y - size / 2
	ctx.save()
	ctx.beginPath()
	ctx.roundRect(x, y, size, size, size * 0.22)
	if (image) {
		ctx.clip()
		ctx.drawImage(image, x, y, size, size)
	} else {
		ctx.fillStyle = rgba(accent, 0.5)
		ctx.fill()
	}
	ctx.restore()
}

function drawRays(ctx: CanvasRenderingContext2D, area: Area, focus: Point, accent: string) {
	const radius = Math.hypot(area.w, area.h)
	const glow = ctx.createRadialGradient(focus.x, focus.y, 0, focus.x, focus.y, radius * 0.6)
	glow.addColorStop(0, rgba(accent, 0.2))
	glow.addColorStop(1, rgba(accent, 0))
	ctx.fillStyle = glow
	ctx.beginPath()
	for (let angle = 0; angle < 360; angle += 20) {
		ctx.moveTo(focus.x, focus.y)
		ctx.arc(focus.x, focus.y, radius, (angle * Math.PI) / 180, ((angle + 7) * Math.PI) / 180)
		ctx.closePath()
	}
	ctx.fill()
}

// Rings start just outside the illustration, which stands in for the creator
const ORBIT_RINGS = [
	{ radius: 205, size: 44 },
	{ radius: 285, size: 64 },
	{ radius: 370, size: 58 },
	{ radius: 455, size: 50 },
	{ radius: 540, size: 50 },
]

function drawOrbit(
	ctx: CanvasRenderingContext2D,
	motif: Extract<ArchetypeMotif, { kind: 'orbit' }>,
	focus: Point,
	accent: string,
	images: Images,
) {
	orbitRings(motif.images, motif.projects, motif.count).forEach(({ own, items }, ring) => {
		const { radius, size } = ORBIT_RINGS[ring]!
		ctx.beginPath()
		ctx.arc(focus.x, focus.y, radius, 0, Math.PI * 2)
		ctx.setLineDash(own ? [] : [12, 10])
		ctx.lineWidth = 2
		ctx.strokeStyle = rgba(accent, 0.3)
		ctx.stroke()
		ctx.setLineDash([])
		for (const item of items) {
			const angle = (item.angle * Math.PI) / 180
			const point = {
				x: focus.x + Math.cos(angle) * radius,
				y: focus.y + Math.sin(angle) * radius,
			}
			if (item.dot) {
				ctx.beginPath()
				ctx.arc(point.x, point.y, 5, 0, Math.PI * 2)
				ctx.fillStyle = accent
				ctx.fill()
			} else {
				drawIcon(ctx, item.image ? images.get(item.image) : null, point, size, accent)
			}
		}
	})
}

function drawSearchlights(ctx: CanvasRenderingContext2D, area: Area, accent: string) {
	const beams = [
		{ x: area.x + area.w * 0.18, tilt: 16 },
		{ x: area.x + area.w * 0.82, tilt: -16 },
	]
	const length = area.h * 1.4
	const bottom = area.y + area.h
	ctx.save()
	ctx.filter = 'blur(6px)'
	for (const beam of beams) {
		ctx.save()
		ctx.translate(beam.x, bottom)
		ctx.rotate((beam.tilt * Math.PI) / 180)
		const light = ctx.createLinearGradient(0, 0, 0, -length)
		light.addColorStop(0, rgba(accent, 0.35))
		light.addColorStop(0.85, rgba(accent, 0))
		ctx.beginPath()
		ctx.moveTo(-10, 0)
		ctx.lineTo(10, 0)
		ctx.lineTo(128, -length)
		ctx.lineTo(-128, -length)
		ctx.closePath()
		ctx.fillStyle = light
		ctx.fill()
		ctx.restore()
	}
	ctx.restore()
}

// Runs the drawing on a grid that is bigger than the area and tilted like the slide
function tiltedGrid(
	ctx: CanvasRenderingContext2D,
	area: Area,
	columns: number,
	rows: number,
	oversize: number,
	draw: (index: number, x: number, y: number, cell: number) => void,
) {
	const cell = (area.w * oversize) / columns
	ctx.save()
	ctx.translate(area.x + area.w / 2, area.y + area.h / 2)
	ctx.rotate(TILT)
	for (let index = 0; index < columns * rows; index++) {
		const x = ((index % columns) - columns / 2) * cell
		const y = (Math.floor(index / columns) - rows / 2) * cell
		draw(index, x, y, cell)
	}
	ctx.restore()
}

function drawWaffle(
	ctx: CanvasRenderingContext2D,
	motif: Extract<ArchetypeMotif, { kind: 'waffle' }>,
	area: Area,
	accent: string,
	images: Images,
) {
	const columns = 16
	const rows = 11
	const total = columns * rows
	const litCount = Math.max(1, Math.round(Math.min(1, motif.share) * total))
	const rank = new Map(waffleOrder(total).map((id, position) => [id, position]))
	tiltedGrid(ctx, area, columns, rows, 1.3, (index, x, y, cell) => {
		const position = rank.get(index)!
		const size = cell - 8
		const center = { x: x + cell / 2, y: y + cell / 2 }
		if (position >= litCount) {
			ctx.beginPath()
			ctx.roundRect(center.x - size / 2, center.y - size / 2, size, size, 12)
			ctx.fillStyle = rgba(MUTED, 0.08)
			ctx.fill()
			return
		}
		const url = motif.images.length ? motif.images[position % motif.images.length] : undefined
		ctx.globalAlpha = MOTIF_ALPHA * 0.7
		drawIcon(ctx, url ? images.get(url) : null, center, size, accent)
		ctx.globalAlpha = MOTIF_ALPHA
	})
}

function drawMap(
	ctx: CanvasRenderingContext2D,
	motif: Extract<ArchetypeMotif, { kind: 'map' }>,
	area: Area,
	accent: string,
) {
	const map = worldMap as { width: number; height: number; countries: [string, string][] }
	const top = motif.countries[0]?.downloads ?? 1
	const shares = new Map(motif.countries.map(({ key, downloads }) => [key, downloads / top]))
	// Covers the area like the slide does, cropping the edges
	const scale = Math.max(area.w / map.width, area.h / map.height)
	ctx.save()
	ctx.translate(
		area.x + (area.w - map.width * scale) / 2,
		area.y + (area.h - map.height * scale) / 2,
	)
	ctx.scale(scale, scale)
	ctx.lineWidth = 1.2 / scale
	ctx.lineJoin = 'round'
	for (const [code, d] of map.countries) {
		const path = new Path2D(d)
		const share = shares.get(code)
		if (share === undefined) {
			ctx.strokeStyle = rgba(MUTED, 0.16)
			ctx.stroke(path)
			continue
		}
		ctx.fillStyle = rgba(accent, 0.1 + share * 0.3)
		ctx.fill(path)
		ctx.strokeStyle = rgba(accent, 0.45)
		ctx.stroke(path)
	}
	ctx.restore()
}

function platformColor(key: string, fallback: string): string {
	return (
		getComputedStyle(document.body).getPropertyValue(`--color-platform-${key}`).trim() || fallback
	)
}

function drawQuilt(
	ctx: CanvasRenderingContext2D,
	motif: Extract<ArchetypeMotif, { kind: 'quilt' }>,
	area: Area,
	accent: string,
) {
	const columns = 15
	const rows = 11
	const patches = quiltPatches(motif.loaders, columns * rows)
	const colors = new Map<string, string>()
	ctx.setLineDash([8, 6])
	ctx.lineWidth = 2.5
	tiltedGrid(ctx, area, columns, rows, 1.2, (index, x, y, cell) => {
		const key = patches[index]!
		if (!colors.has(key)) colors.set(key, platformColor(key, accent))
		const color = colors.get(key)!
		ctx.beginPath()
		ctx.roundRect(x + 4, y + 4, cell - 8, cell - 8, 10)
		ctx.fillStyle = rgba(color, 0.1)
		ctx.fill()
		ctx.strokeStyle = rgba(color, 0.45)
		ctx.stroke()
	})
	ctx.setLineDash([])
}

function drawBlocks(
	ctx: CanvasRenderingContext2D,
	motif: Extract<ArchetypeMotif, { kind: 'blocks' }>,
	area: Area,
	accent: string,
) {
	const size = area.w / PILE_COLUMNS
	const gap = size * 0.14
	for (const block of pileBlocks(motif.daily)) {
		ctx.beginPath()
		ctx.roundRect(
			area.x + block.column * size + gap / 2,
			area.y + area.h - (block.level + 1) * size + gap / 2,
			size - gap,
			size - gap,
			2,
		)
		ctx.fillStyle = rgba(accent, block.top ? 0.5 : 0.1 + block.shade * 0.14)
		ctx.fill()
	}
}

// The archetype slide background, standing still
export async function drawArchetypeBackdrop(
	ctx: CanvasRenderingContext2D,
	area: Area,
	// Where the rays come from, the middle of the illustration
	focus: Point,
	motif: ArchetypeMotif | null,
	accent: string,
) {
	const images = await loadAll(motif ? motifUrls(motif) : [])
	ctx.save()
	ctx.beginPath()
	ctx.roundRect(area.x, area.y, area.w, area.h, 48)
	ctx.clip()
	drawRays(ctx, area, focus, accent)
	ctx.globalAlpha = MOTIF_ALPHA
	switch (motif?.kind) {
		case 'orbit':
			drawOrbit(ctx, motif, focus, accent, images)
			break
		case 'searchlight':
			drawSearchlights(ctx, area, accent)
			break
		case 'waffle':
			drawWaffle(ctx, motif, area, accent, images)
			break
		case 'map':
			drawMap(ctx, motif, area, accent)
			break
		case 'quilt':
			drawQuilt(ctx, motif, area, accent)
			break
		case 'blocks':
			drawBlocks(ctx, motif, area, accent)
			break
	}
	ctx.restore()
}
