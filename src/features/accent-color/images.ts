import { type Colord, colord } from 'colord'

type Rect = [number, number, number, number]

interface BrandImage {
	match: string
	exclude?: Rect
	hue?: { center: number; range: number }
	format?: string
}

const BRAND_IMAGES: BrandImage[] = [
	{ match: '/hosting-landing/hosting-panel.', exclude: [0, 0, 0.12, 0.16] },
	{ match: '/hosting-landing/hosting-content.', exclude: [0.08, 0.05, 0.14, 0.13] },
	{ match: '/servers/bigrinth.' },
	{ match: '/app-landing/home-2026.' },
	{ match: '/app-landing/instance-2026.' },
	{ match: '/app-landing/mr-app-icon.', hue: { center: 150, range: 30 } },
]

// Covers both the dark and the darker light theme green
const FAVICON: BrandImage = {
	match: '/favicon',
	hue: { center: 150, range: 30 },
	format: 'image/png',
}

const SELECTOR = [
	...BRAND_IMAGES.map((image) => `img[src*="${image.match}"]`),
	`link[rel="icon"][href*="${FAVICON.match}"]`,
	'img[data-modrinth-extras-src]',
	'link[data-modrinth-extras-src]',
].join(', ')

type Recolorable = HTMLImageElement | HTMLLinkElement

// Centered between the real brand green and the slightly shifted one in the screenshots
const GREEN_HUE = 138
const FULL_HUE_RANGE = 12
const FADE_HUE_RANGE = 12
const BRAND = colord('#1bd96a').toHsv()

let accent: string | null = null
let pendingAccent: ReturnType<typeof setTimeout> | undefined
const sources = new Map<string, Promise<ImageData>>()
const results = new Map<string, { color: string; url: Promise<string> }>()
const pending = new WeakMap<Recolorable, string>()

function loadSource(src: string) {
	let source = sources.get(src)
	if (!source) {
		source = new Promise<ImageData>((resolve, reject) => {
			const img = new Image()
			img.crossOrigin = 'anonymous'
			img.onload = () => {
				const canvas = document.createElement('canvas')
				canvas.width = img.naturalWidth
				canvas.height = img.naturalHeight
				const ctx = canvas.getContext('2d')!
				ctx.drawImage(img, 0, 0)
				resolve(ctx.getImageData(0, 0, canvas.width, canvas.height))
			}
			img.onerror = reject
			img.src = src
		})
		source.catch(() => sources.delete(src))
		sources.set(src, source)
	}
	return source
}

function recolor(source: ImageData, color: Colord, image: BrandImage) {
	const exclude = image.exclude ?? [0, 0, 0, 0]
	const { center, range } = image.hue ?? { center: GREEN_HUE, range: FULL_HUE_RANGE }
	const { width, height } = source
	const data = new Uint8ClampedArray(source.data)
	const target = color.toHsv()
	const sScale = target.s / BRAND.s
	const vScale = target.v / BRAND.v
	const [exLeft, exTop, exRight, exBottom] = [
		exclude[0] * width,
		exclude[1] * height,
		exclude[2] * width,
		exclude[3] * height,
	]

	for (let i = 0; i < data.length; i += 4) {
		const r = data[i]!
		const g = data[i + 1]!
		const b = data[i + 2]!
		if (g <= r || g <= b) continue

		const { h, s, v } = colord({ r, g, b }).toHsv()
		const hueWeight = (range + FADE_HUE_RANGE - Math.abs(h - center)) / FADE_HUE_RANGE
		const weight = Math.min(1, hueWeight) * Math.min(1, (s - 10) / 15)
		if (weight <= 0) continue

		const x = (i / 4) % width
		const y = Math.floor(i / 4 / width)
		if (x >= exLeft && x < exRight && y >= exTop && y < exBottom) continue

		const next = colord({
			h: target.h,
			s: Math.min(100, s * sScale),
			v: Math.min(100, v * vScale),
		}).toRgb()
		data[i] = r + (next.r - r) * weight
		data[i + 1] = g + (next.g - g) * weight
		data[i + 2] = b + (next.b - b) * weight
	}

	const canvas = document.createElement('canvas')
	canvas.width = width
	canvas.height = height
	canvas.getContext('2d')!.putImageData(new ImageData(data, width, height), 0, 0)
	return canvas.toDataURL(image.format ?? 'image/webp', 0.92)
}

function recoloredUrl(src: string, image: BrandImage, color: string) {
	const cached = results.get(src)
	if (cached?.color === color) return cached.url
	const url = loadSource(src).then((source) => recolor(source, colord(color), image))
	results.set(src, { color, url })
	return url
}

function urlOf(el: Recolorable) {
	return el instanceof HTMLLinkElement ? el.href : el.src
}

function setUrl(el: Recolorable, url: string) {
	if (el instanceof HTMLLinkElement) el.href = url
	else el.src = url
}

function brandImageFor(el: Recolorable, src: string) {
	if (el instanceof HTMLLinkElement) return src.includes(FAVICON.match) ? FAVICON : undefined
	return BRAND_IMAGES.find((candidate) => src.includes(candidate.match))
}

function forget(el: Recolorable) {
	pending.delete(el)
	delete el.dataset.modrinthExtrasSrc
	delete el.dataset.modrinthExtrasAccent
}

export function recolorBrandImages() {
	for (const el of document.querySelectorAll<Recolorable>(SELECTOR)) {
		const current = urlOf(el)
		const recolored = current.startsWith('data:') && !!el.dataset.modrinthExtrasSrc
		// The page may have set its own URL again since, like Modrinth does with the favicon
		const original = recolored ? el.dataset.modrinthExtrasSrc! : current
		const image = brandImageFor(el, original)

		if (!image || !accent) {
			if (recolored) setUrl(el, original)
			forget(el)
			continue
		}

		const color = accent
		if (recolored && el.dataset.modrinthExtrasAccent === color) continue
		const key = `${color} ${original}`
		if (pending.get(el) === key) continue
		pending.set(el, key)
		recoloredUrl(original, image, color)
			.then((url) => {
				if (pending.get(el) !== key) return
				pending.delete(el)
				el.dataset.modrinthExtrasSrc = original
				el.dataset.modrinthExtrasAccent = color
				setUrl(el, url)
			})
			.catch((err) => console.error('[Modrinth Extras] Failed to recolor image:', err))
	}
}

// Recoloring is slow, so wait until the color stops changing, like while dragging the picker
export function setImageAccent(color: string | null) {
	clearTimeout(pendingAccent)
	pendingAccent = setTimeout(() => {
		accent = color
		recolorBrandImages()
	}, 250)
}
