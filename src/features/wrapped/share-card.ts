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
const IMAGE_TIMEOUT_MS = 5000

function loadImage(url: string): Promise<HTMLImageElement | null> {
	return new Promise((resolve) => {
		const image = new Image()
		// Without CORS the canvas couldn't be exported anymore
		image.crossOrigin = 'anonymous'
		const timer = setTimeout(() => resolve(null), IMAGE_TIMEOUT_MS)
		image.onload = () => {
			clearTimeout(timer)
			resolve(image)
		}
		image.onerror = () => {
			clearTimeout(timer)
			resolve(null)
		}
		image.src = url
	})
}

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

// Rows of outlined text, like the archetype slide background
function drawOutlinedRows(
	ctx: CanvasRenderingContext2D,
	text: string,
	accent: string,
	area: { x: number; y: number; w: number; h: number },
) {
	ctx.save()
	ctx.beginPath()
	ctx.roundRect(area.x, area.y, area.w, area.h, 48)
	ctx.clip()
	ctx.translate(area.x + area.w / 2, area.y + area.h / 2)
	ctx.rotate((-6 * Math.PI) / 180)
	ctx.font = `900 120px ${fontFamily()}`
	ctx.strokeStyle = accent
	ctx.globalAlpha = 0.08
	ctx.lineWidth = 2
	const unit = ctx.measureText(`${text}   `).width
	for (let row = -3; row <= 3; row++) {
		const start = -area.w - (row % 2 === 0 ? 0 : unit / 2)
		for (let x = start; x < area.w; x += unit) {
			ctx.strokeText(text, x, row * 150 + 40)
		}
	}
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
	drawOutlinedRows(ctx, content.archetypeTitle, content.accent, hero)
	if (illustration) {
		const size = 340
		ctx.drawImage(illustration, (WIDTH - size) / 2, hero.y + 36, size, size)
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
