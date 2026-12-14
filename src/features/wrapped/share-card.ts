import { queryBackground } from '../../core/query'
import { rgba } from '../../utils/color'
import { loadImage } from '../../utils/image'

// Firefox content scripts can't read images from other origins, so the background fetches them
async function loadRemoteImage(url: string): Promise<HTMLImageElement | null> {
	try {
		const { dataUrl } = await queryBackground<{ dataUrl: string }>({ type: 'image-data-url', url })
		return await loadImage(dataUrl)
	} catch (err) {
		console.error('[Modrinth Extras] Failed to load a Wrapped card image:', err)
		return null
	}
}

interface Area {
	x: number
	y: number
	w: number
	h: number
}

export interface ShareCardTile {
	label: string
	value: string
	iconUrl?: string | null
}

export interface ShareCardTwin {
	label: string
	username: string
	avatarUrl: string | null
	projectName: string
	projectIconUrl: string | null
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
	// Takes the place of the second chart
	twin: ShareCardTwin | null
	tiles: ShareCardTile[]
	logoUrl: string
	accent: string
}

const WIDTH = 1080
const HEIGHT = 1350
const PADDING = 64
const INNER = WIDTH - PADDING * 2
const GAP = 24
// The same inset on every side of every card below the hero
const CARD_PADDING = 40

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
	const [avatar, twinAvatar, twinIcon, illustration, logo, icons] = await Promise.all([
		content.avatarUrl ? loadRemoteImage(content.avatarUrl) : null,
		content.twin?.avatarUrl ? loadRemoteImage(content.twin.avatarUrl) : null,
		content.twin?.projectIconUrl ? loadRemoteImage(content.twin.projectIconUrl) : null,
		loadImage(content.illustrationUrl),
		loadImage(content.logoUrl),
		Promise.all(content.tiles.map((tile) => (tile.iconUrl ? loadRemoteImage(tile.iconUrl) : null))),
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
	const hero = { x: PADDING, y: PADDING + headerHeight + 32, w: INNER, h: 512 }
	card(ctx, hero.x, hero.y, hero.w, hero.h, 48)
	const illustrationSize = 214
	const illustrationTop = hero.y + 28
	drawRays(ctx, hero, WIDTH / 2, illustrationTop + illustrationSize / 2, content.accent)
	drawScrim(ctx, hero, hero.y + 226)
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
	ctx.fillText(content.archetypeEyebrow, WIDTH / 2, hero.y + 304)
	ctx.fillStyle = TEXT
	fitFont(ctx, content.archetypeTitle, hero.w - 96, 800, 80, 48)
	ctx.fillText(content.archetypeTitle, WIDTH / 2, hero.y + 378)
	ctx.fillStyle = SECONDARY
	ctx.font = `500 30px ${font}`
	wrapText(ctx, content.archetypeDescription, hero.w - 140, 2).forEach((line, index) => {
		ctx.fillText(line, WIDTH / 2, hero.y + 430 + index * 40)
	})
	ctx.textAlign = 'left'

	// Totals side by side, each with the shape of its year under it
	const charts = content.charts.slice(0, content.twin ? 1 : 2)
	const panels = charts.length + (content.twin ? 1 : 0)
	const chartY = hero.y + hero.h + GAP
	const chartHeight = 280
	const chartWidth = (INNER - GAP * (panels - 1)) / Math.max(1, panels)
	charts.forEach((chart, index) => {
		const x = PADDING + index * (chartWidth + GAP)
		card(ctx, x, chartY, chartWidth, chartHeight, 40)
		ctx.fillStyle = SECONDARY
		ctx.font = `600 28px ${font}`
		ctx.fillText(
			fitText(ctx, chart.label, chartWidth - CARD_PADDING * 2),
			x + CARD_PADDING,
			chartY + 60,
		)
		ctx.fillStyle = TEXT
		fitFont(ctx, chart.value, chartWidth - CARD_PADDING * 2, 800, 72, 44)
		ctx.fillText(chart.value, x + CARD_PADDING, chartY + 136)
		drawBars(ctx, chart.months, content.accent, {
			x: x + CARD_PADDING,
			y: chartY + chartHeight - CARD_PADDING - 60,
			w: chartWidth - CARD_PADDING * 2,
			h: 60,
		})
	})

	// The creator twin, drawn like the creator pill but bigger
	if (content.twin) {
		const x = PADDING + charts.length * (chartWidth + GAP)
		card(ctx, x, chartY, chartWidth, chartHeight, 40)
		ctx.fillStyle = SECONDARY
		ctx.font = `600 28px ${font}`
		ctx.fillText(
			fitText(ctx, content.twin.label, chartWidth - CARD_PADDING * 2),
			x + CARD_PADDING,
			chartY + 60,
		)
		const size = 128
		const avatarTop = chartY + chartHeight - CARD_PADDING - size
		ctx.save()
		ctx.beginPath()
		ctx.arc(x + CARD_PADDING + size / 2, avatarTop + size / 2, size / 2, 0, Math.PI * 2)
		ctx.fillStyle = BORDER
		ctx.fill()
		if (twinAvatar) {
			ctx.clip()
			ctx.drawImage(twinAvatar, x + CARD_PADDING, avatarTop, size, size)
		}
		ctx.restore()
		const textLeft = x + CARD_PADDING + size + 28
		const textWidth = x + chartWidth - CARD_PADDING - textLeft
		// The name at the top of the avatar, their project with its icon at the bottom
		ctx.fillStyle = TEXT
		fitFont(ctx, content.twin.username, textWidth, 800, 52, 32)
		ctx.fillText(fitText(ctx, content.twin.username, textWidth), textLeft, avatarTop + 44)
		const iconSize = 48
		const iconTop = avatarTop + size - iconSize
		drawIcon(ctx, twinIcon, textLeft, iconTop, iconSize)
		const projectLeft = textLeft + iconSize + 16
		ctx.fillStyle = SECONDARY
		ctx.font = `600 28px ${font}`
		ctx.fillText(
			fitText(ctx, content.twin.projectName, x + chartWidth - CARD_PADDING - projectLeft),
			projectLeft,
			iconTop + iconSize / 2 + 10,
		)
	}

	// Up to three smaller stats in a row, where a tile with an icon gets a bit more room
	const tiles = content.tiles.slice(0, 3)
	const tileY = chartY + chartHeight + GAP
	const tileHeight = 160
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
		let textLeft = x + CARD_PADDING
		if (tile.iconUrl !== undefined) {
			const iconTop = tileY + (tileHeight - iconSize) / 2
			drawIcon(ctx, icons[index] ?? null, x + CARD_PADDING, iconTop, iconSize)
			textLeft = x + CARD_PADDING + iconSize + 20
		}
		const textWidth = x + tileWidth - CARD_PADDING - textLeft
		ctx.fillStyle = SECONDARY
		fitFont(ctx, tile.label, textWidth, 600, 24, 18)
		ctx.fillText(fitText(ctx, tile.label, textWidth), textLeft, tileY + 62)
		ctx.fillStyle = TEXT
		fitFont(ctx, tile.value, textWidth, 800, 44, 28)
		ctx.fillText(fitText(ctx, tile.value, textWidth), textLeft, tileY + 114)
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
