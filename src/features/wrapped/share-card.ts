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
	heroLabel: string
	heroValue: string
	months: number[]
	tiles: ShareCardTile[]
	logoUrl: string
	website: string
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

function drawBars(
	ctx: CanvasRenderingContext2D,
	months: number[],
	accent: string,
	area: { x: number; y: number; w: number; h: number },
) {
	const gap = 10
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
	const [avatar, illustration, logo] = await Promise.all([
		content.avatarUrl ? loadImage(content.avatarUrl) : null,
		loadImage(content.illustrationUrl),
		loadImage(content.logoUrl),
	])

	ctx.fillStyle = BACKGROUND
	ctx.fillRect(0, 0, WIDTH, HEIGHT)
	ctx.textBaseline = 'alphabetic'

	// Header with the year on the left and the creator on the right
	const avatarSize = 76
	const headerMiddle = PADDING + avatarSize / 2
	ctx.font = `800 60px ${font}`
	ctx.fillStyle = content.accent
	const title = `${content.title} ${content.year}`
	const titleWidth = ctx.measureText(title).width
	ctx.fillText(title, PADDING, headerMiddle + 21)

	let nameRight = WIDTH - PADDING
	if (avatar) {
		const left = WIDTH - PADDING - avatarSize
		ctx.save()
		ctx.beginPath()
		ctx.arc(left + avatarSize / 2, headerMiddle, avatarSize / 2, 0, Math.PI * 2)
		ctx.clip()
		ctx.drawImage(avatar, left, PADDING, avatarSize, avatarSize)
		ctx.restore()
		nameRight = left - 24
	}
	ctx.textAlign = 'right'
	ctx.fillStyle = SECONDARY
	ctx.font = `700 36px ${font}`
	ctx.fillText(
		fitText(ctx, content.username, nameRight - PADDING - titleWidth - GAP),
		nameRight,
		headerMiddle + 13,
	)
	ctx.textAlign = 'left'

	// The archetype is the headline of the card
	const hero = { x: PADDING, y: 172, w: INNER, h: 640 }
	card(ctx, hero.x, hero.y, hero.w, hero.h, 48)
	const illustrationSize = 340
	const illustrationTop = hero.y + 36
	drawRays(ctx, hero, WIDTH / 2, illustrationTop + illustrationSize / 2, content.accent)
	drawScrim(ctx, hero, hero.y + 340)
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
	ctx.fillText(content.archetypeEyebrow, WIDTH / 2, hero.y + 430)
	ctx.fillStyle = TEXT
	fitFont(ctx, content.archetypeTitle, hero.w - 96, 800, 80, 48)
	ctx.fillText(content.archetypeTitle, WIDTH / 2, hero.y + 514)
	ctx.fillStyle = SECONDARY
	ctx.font = `500 30px ${font}`
	wrapText(ctx, content.archetypeDescription, hero.w - 140, 2).forEach((line, index) => {
		ctx.fillText(line, WIDTH / 2, hero.y + 572 + index * 40)
	})
	ctx.textAlign = 'left'

	// Downloads with the shape of the year next to it
	const downloads = { x: PADDING, y: hero.y + hero.h + GAP, w: INNER, h: 196 }
	card(ctx, downloads.x, downloads.y, downloads.w, downloads.h, 40)
	ctx.fillStyle = SECONDARY
	ctx.font = `600 28px ${font}`
	ctx.fillText(content.heroLabel, downloads.x + 40, downloads.y + 64)
	ctx.fillStyle = TEXT
	fitFont(ctx, content.heroValue, 440, 800, 88, 56)
	ctx.fillText(content.heroValue, downloads.x + 40, downloads.y + 156)
	drawBars(ctx, content.months, content.accent, {
		x: downloads.x + 500,
		y: downloads.y + 40,
		w: downloads.w - 540,
		h: downloads.h - 80,
	})

	// A row of smaller stats
	const tiles = content.tiles.slice(0, 3)
	const tileY = downloads.y + downloads.h + GAP
	const tileWidth = (INNER - GAP * (tiles.length - 1)) / Math.max(1, tiles.length)
	tiles.forEach((tile, index) => {
		const x = PADDING + index * (tileWidth + GAP)
		card(ctx, x, tileY, tileWidth, 132, 32)
		ctx.fillStyle = SECONDARY
		ctx.font = `600 24px ${font}`
		ctx.fillText(fitText(ctx, tile.label, tileWidth - 64), x + 32, tileY + 50)
		ctx.fillStyle = TEXT
		fitFont(ctx, tile.value, tileWidth - 64, 800, 40, 28)
		ctx.fillText(fitText(ctx, tile.value, tileWidth - 64), x + 32, tileY + 104)
	})

	// Logo on the left and the website on the right, both sitting on the bottom edge
	const footerHeight = 76
	const footerTop = HEIGHT - PADDING - footerHeight + 16
	if (logo) {
		const width = footerHeight * (logo.width / logo.height)
		ctx.drawImage(logo, PADDING, footerTop, width, footerHeight)
	}
	ctx.textAlign = 'right'
	ctx.fillStyle = SECONDARY
	ctx.font = `600 28px ${font}`
	ctx.fillText(content.website, WIDTH - PADDING, footerTop + footerHeight - 6)
	ctx.textAlign = 'left'

	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new Error('Export failed'))),
			'image/png',
		),
	)
}
