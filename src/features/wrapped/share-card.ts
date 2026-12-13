import { rgba } from '../../utils/color'
import { loadImage } from '../../utils/image'

interface Area {
	x: number
	y: number
	w: number
	h: number
}

export interface ShareCardTile {
	label: string
	value: string
	// Null still reserves the spot and draws an empty icon
	iconUrl?: string | null
}

export interface ShareCardChart {
	label: string
	value: string
	months: number[]
}

export interface ShareCardContent {
	title: string
	year: number
	username: string
	avatarUrl: string | null
	archetypeEyebrow: string
	archetypeTitle: string
	archetypeDescription: string
	illustrationUrl: string
	charts: ShareCardChart[]
	tiles: ShareCardTile[]
	logoUrl: string
	accent: string
}

const WIDTH = 1080
const HEIGHT = 1350
const PADDING = 64
const INNER = WIDTH - PADDING * 2
const GAP = 24
// Modrinth's dark theme, so the card looks the same for everyone
const BACKGROUND = '#16181c'
const CARD = '#27292e'
const BORDER = '#34363c'
const TEXT = '#f2f4f7'
const SECONDARY = '#a3a8b1'

function fontFamily(): string {
	return getComputedStyle(document.body).fontFamily || 'sans-serif'
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
	if (ctx.measureText(text).width <= maxWidth) return text
	let fitted = text
	while (fitted.length > 1 && ctx.measureText(`${fitted}…`).width > maxWidth) {
		fitted = fitted.slice(0, -1)
	}
	return `${fitted.trimEnd()}…`
}

// Shrinks the font until the text fits on one line
function fitFont(
	ctx: CanvasRenderingContext2D,
	text: string,
	maxWidth: number,
	weight: number,
	size: number,
	min: number,
) {
	const font = fontFamily()
	let current = size
	ctx.font = `${weight} ${current}px ${font}`
	while (current > min && ctx.measureText(text).width > maxWidth) {
		current -= 2
		ctx.font = `${weight} ${current}px ${font}`
	}
}

function wrapText(
	ctx: CanvasRenderingContext2D,
	text: string,
	maxWidth: number,
	maxLines: number,
): string[] {
	const words = text.split(' ')
	const lines: string[] = []
	let line = ''
	let index = 0
	for (; index < words.length; index++) {
		const next = line ? `${line} ${words[index]}` : words[index]!
		if (ctx.measureText(next).width <= maxWidth || !line) {
			line = next
			continue
		}
		lines.push(line)
		line = words[index]!
		if (lines.length === maxLines) break
	}
	if (lines.length < maxLines) {
		lines.push(line)
		return lines
	}
	lines[maxLines - 1] = fitText(ctx, `${lines[maxLines - 1]}…`, maxWidth)
	return lines
}

function card(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	r: number,
) {
	ctx.beginPath()
	ctx.roundRect(x, y, w, h, r)
	ctx.fillStyle = CARD
	ctx.fill()
	ctx.lineWidth = 2
	ctx.strokeStyle = BORDER
	ctx.stroke()
}

// Rays from behind the illustration, like the archetype slide background
function drawRays(ctx: CanvasRenderingContext2D, area: Area, x: number, y: number, accent: string) {
	const radius = Math.hypot(area.w, area.h)
	const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 0.6)
	glow.addColorStop(0, rgba(accent, 0.2))
	glow.addColorStop(1, rgba(accent, 0))
	ctx.save()
	ctx.beginPath()
	ctx.roundRect(area.x, area.y, area.w, area.h, 48)
	ctx.clip()
	ctx.fillStyle = glow
	ctx.beginPath()
	for (let angle = 0; angle < 360; angle += 20) {
		ctx.moveTo(x, y)
		ctx.arc(x, y, radius, (angle * Math.PI) / 180, ((angle + 7) * Math.PI) / 180)
		ctx.closePath()
	}
	ctx.fill()
	ctx.restore()
}

// Fades the background out behind the text, so it stays readable
function drawScrim(ctx: CanvasRenderingContext2D, area: Area, from: number) {
	const scrim = ctx.createLinearGradient(0, from, 0, from + 90)
	scrim.addColorStop(0, rgba(CARD, 0))
	scrim.addColorStop(1, rgba(CARD, 0.85))
	ctx.save()
	ctx.beginPath()
	ctx.roundRect(area.x, area.y, area.w, area.h, 48)
	ctx.clip()
	ctx.fillStyle = scrim
	ctx.fillRect(area.x, from, area.w, area.y + area.h - from)
	ctx.restore()
}

function drawIcon(
	ctx: CanvasRenderingContext2D,
	image: HTMLImageElement | null,
	x: number,
	y: number,
	size: number,
) {
	ctx.save()
	ctx.beginPath()
	ctx.roundRect(x, y, size, size, size * 0.25)
	ctx.fillStyle = BORDER
	ctx.fill()
	if (image) {
		ctx.clip()
		ctx.drawImage(image, x, y, size, size)
	}
	ctx.restore()
}

function drawBars(
	ctx: CanvasRenderingContext2D,
	months: number[],
	accent: string,
	area: { x: number; y: number; w: number; h: number },
) {
	const gap = 8
	const width = (area.w - gap * (months.length - 1)) / months.length
	const max = Math.max(1, ...months)
	const best = months.indexOf(Math.max(...months))
	months.forEach((value, index) => {
		const height = Math.max(8, (value / max) * area.h)
		ctx.globalAlpha = index === best ? 1 : 0.35
		ctx.fillStyle = accent
		ctx.beginPath()
		ctx.roundRect(area.x + index * (width + gap), area.y + area.h - height, width, height, 6)
		ctx.fill()
	})
	ctx.globalAlpha = 1
}

export async function renderShareCard(content: ShareCardContent): Promise<Blob> {
	await document.fonts.ready
	const canvas = document.createElement('canvas')
	canvas.width = WIDTH
	canvas.height = HEIGHT
	const ctx = canvas.getContext('2d')
	if (!ctx) throw new Error('Canvas is not supported')
	const font = fontFamily()
	const [avatar, illustration, logo, icons] = await Promise.all([
		content.avatarUrl ? loadImage(content.avatarUrl) : null,
		loadImage(content.illustrationUrl),
		loadImage(content.logoUrl),
		Promise.all(content.tiles.map((tile) => (tile.iconUrl ? loadImage(tile.iconUrl) : null))),
	])

	ctx.fillStyle = BACKGROUND
	ctx.fillRect(0, 0, WIDTH, HEIGHT)
	ctx.textBaseline = 'alphabetic'

	// The title on the left and the creator on the right
	const headerHeight = 80
	const headerMiddle = PADDING + headerHeight / 2
	const title = `${content.title} ${content.year}`
	ctx.fillStyle = TEXT
	ctx.font = `800 52px ${font}`
	ctx.fillText(title, PADDING, headerMiddle + 18)
	const titleWidth = ctx.measureText(title).width

	// The creator sits in a pill, so it reads as a profile and not as a second title
	const avatarSize = 64
	const inset = (headerHeight - avatarSize) / 2
	const nameLeftGap = avatar ? inset + avatarSize + 18 : 32
	ctx.font = `600 38px ${font}`
	const maxName = INNER - titleWidth - GAP * 2 - nameLeftGap - 32
	const name = fitText(ctx, content.username, maxName)
	const pillWidth = nameLeftGap + ctx.measureText(name).width + 32
	const pillLeft = WIDTH - PADDING - pillWidth
	ctx.beginPath()
	ctx.roundRect(pillLeft, PADDING, pillWidth, headerHeight, headerHeight / 2)
	ctx.fillStyle = CARD
	ctx.fill()
	ctx.lineWidth = 2
	ctx.strokeStyle = BORDER
	ctx.stroke()
	if (avatar) {
		ctx.save()
		ctx.beginPath()
		ctx.arc(pillLeft + inset + avatarSize / 2, headerMiddle, avatarSize / 2, 0, Math.PI * 2)
		ctx.clip()
		ctx.drawImage(avatar, pillLeft + inset, headerMiddle - avatarSize / 2, avatarSize, avatarSize)
		ctx.restore()
	}
	ctx.fillStyle = TEXT
	ctx.fillText(name, pillLeft + nameLeftGap, headerMiddle + 13)

	// The archetype is the headline of the card
	const hero = { x: PADDING, y: PADDING + headerHeight + 32, w: INNER, h: 548 }
	card(ctx, hero.x, hero.y, hero.w, hero.h, 48)
	const illustrationSize = 250
	const illustrationTop = hero.y + 28
	drawRays(ctx, hero, WIDTH / 2, illustrationTop + illustrationSize / 2, content.accent)
	drawScrim(ctx, hero, hero.y + 260)
	if (illustration) {
		ctx.drawImage(
			illustration,
			(WIDTH - illustrationSize) / 2,
			illustrationTop,
			illustrationSize,
			illustrationSize,
		)
	}
	ctx.textAlign = 'center'
	ctx.fillStyle = content.accent
	ctx.font = `700 32px ${font}`
	ctx.fillText(content.archetypeEyebrow, WIDTH / 2, hero.y + 340)
	ctx.fillStyle = TEXT
	fitFont(ctx, content.archetypeTitle, hero.w - 96, 800, 80, 48)
	ctx.fillText(content.archetypeTitle, WIDTH / 2, hero.y + 414)
	ctx.fillStyle = SECONDARY
	ctx.font = `500 30px ${font}`
	wrapText(ctx, content.archetypeDescription, hero.w - 140, 2).forEach((line, index) => {
		ctx.fillText(line, WIDTH / 2, hero.y + 466 + index * 40)
	})
	ctx.textAlign = 'left'

	// Totals side by side, each with the shape of its year under it
	const charts = content.charts.slice(0, 2)
	const chartY = hero.y + hero.h + GAP
	const chartHeight = 252
	const chartWidth = (INNER - GAP * (charts.length - 1)) / Math.max(1, charts.length)
	charts.forEach((chart, index) => {
		const x = PADDING + index * (chartWidth + GAP)
		card(ctx, x, chartY, chartWidth, chartHeight, 40)
		ctx.fillStyle = SECONDARY
		ctx.font = `600 28px ${font}`
		ctx.fillText(fitText(ctx, chart.label, chartWidth - 80), x + 40, chartY + 58)
		ctx.fillStyle = TEXT
		fitFont(ctx, chart.value, chartWidth - 80, 800, 72, 44)
		ctx.fillText(chart.value, x + 40, chartY + 132)
		drawBars(ctx, chart.months, content.accent, {
			x: x + 40,
			y: chartY + 160,
			w: chartWidth - 80,
			h: 60,
		})
	})

	// Up to three smaller stats in a row, where a tile with an icon gets a bit more room
	const tiles = content.tiles.slice(0, 3)
	const tileY = chartY + chartHeight + GAP
	const tileHeight = 144
	const iconSize = tiles.length > 2 ? 72 : 88
	const weights = tiles.map((tile) => (tile.iconUrl !== undefined && tiles.length > 2 ? 1.3 : 1))
	const unit =
		(INNER - GAP * (tiles.length - 1)) /
		Math.max(
			1,
			weights.reduce((sum, w) => sum + w, 0),
		)
	let x = PADDING
	tiles.forEach((tile, index) => {
		const tileWidth = weights[index]! * unit
		card(ctx, x, tileY, tileWidth, tileHeight, 32)
		let textLeft = x + 32
		if (tile.iconUrl !== undefined) {
			const iconTop = tileY + (tileHeight - iconSize) / 2
			drawIcon(ctx, icons[index] ?? null, x + 28, iconTop, iconSize)
			textLeft = x + 28 + iconSize + 20
		}
		const textWidth = x + tileWidth - 28 - textLeft
		ctx.fillStyle = SECONDARY
		fitFont(ctx, tile.label, textWidth, 600, 24, 18)
		ctx.fillText(fitText(ctx, tile.label, textWidth), textLeft, tileY + 58)
		ctx.fillStyle = TEXT
		fitFont(ctx, tile.value, textWidth, 800, 44, 28)
		ctx.fillText(fitText(ctx, tile.value, textWidth), textLeft, tileY + 108)
		x += tileWidth + GAP
	})

	// The logo in the bottom left corner
	if (logo) {
		const logoHeight = 72
		const width = logoHeight * (logo.width / logo.height)
		ctx.drawImage(logo, PADDING, HEIGHT - PADDING - logoHeight, width, logoHeight)
	}

	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new Error('Export failed'))),
			'image/png',
		),
	)
}
