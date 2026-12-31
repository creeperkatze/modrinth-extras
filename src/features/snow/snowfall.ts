import { colord } from 'colord'

import { prefersReducedMotion } from '../../utils/dom'

// Width in pixels of one column of settled snow
const COLUMN = 3
// Only the nearer flakes settle, the rest drift past
const SETTLE_DEPTH = 0.45
const SURFACE_SELECTOR = [
	'.card',
	'.card-surface',
	'.universal-card',
	'.btn',
	'button',
	'a',
	'.bg-bg-raised',
	'.bg-raised',
	'.bg-button-bg',
	'.bg-surface-2',
	'.bg-surface-3',
	'.bg-surface-4',
	'.bg-surface-5',
	'footer',
].join(',')
const BUTTON_SELECTOR = 'a, button, .btn'
// Navbar buttons only paint on hover but always get snow, apart from the logo
const NAVBAR_ITEM_SELECTOR = '.layout > header :is(button, a[href]:not([href="/"]))'
// Menus and dialogs that stay inside the page, teleported ones are found as body children
const FLOATING_SELECTOR = [
	'[role="menu"]',
	'[role="listbox"]',
	'[role="dialog"]',
	'[role="alertdialog"]',
	'[role="tooltip"]',
].join(',')
// Above everything on the page itself, below Modrinth's menus, notifications and dialogs
const SNOW_LEVEL = 90
const MAX_SURFACES = 200
const DISCOVER_INTERVAL = 700
const QUICK_DISCOVER_INTERVAL = 100
// Screens above and below the view whose elements get piles ahead of time
const LOOKAHEAD = 2
// Pixels between the points checked for what covers an element's top edge
const MASK_STEP = 24
// Hit testing is the costliest part, so it gets a few milliseconds a frame
const MASK_BUDGET = 3
// Covers that appear without anything moving are still noticed after this many milliseconds
const MASK_REFRESH = 3000
// Edges hidden behind something in front of the snow are checked again this often
const MASK_RETRY = 250
// Round buttons have no flat top for snow to settle on
const MIN_FLAT_TOP = 12
const MIN_SURFACE_WIDTH = 24
// Seconds an empty pile takes to fill up on its own
const FILL_SECONDS = 90
const STARTING_FILL = 0.35
const GROWTH_STEP = 0.25
const FOOTER_HEIGHT = 18
const BRUSH_RADIUS = 14
const MAX_PUFFS = 400
const FADE_SECONDS = 2.5
const DEPOSIT_KERNEL = [0.05, 0.12, 0.2, 0.26, 0.2, 0.12, 0.05]
const MAX_SLOPE = 1.2
// Thinner snow isn't drawn, so cleared spots leave nothing behind
const MIN_VISIBLE_DEPTH = 0.35

// Top left and top right corner radius
type Radii = [number, number]

interface Flake {
	x: number
	y: number
	depth: number
	size: number
	speed: number
	phase: number
	sway: number
}

interface Puff {
	x: number
	y: number
	vx: number
	vy: number
	size: number
	life: number
}

interface Pile {
	heights: Float32Array
	ceiling: Float32Array
	width: number
	// Room the pile's canvas leaves above the element
	peak: number
	// Kept so the lumps stay put when the element resizes
	waves: [number, number]
}

interface Surface {
	el: HTMLElement
	pile: Pile
	// Columns of the top edge that nothing else on the page covers
	mask: Uint8Array
	// Whether something in front of the snow hid part of the edge from the last check
	uncertain: boolean
	// When and where on the page the mask was last checked, 0 when it needs a check
	maskedAt: number
	maskedX: number
	maskedY: number
	left: number
	top: number
	height: number
	radii: Radii
	exposed: boolean
	canvas: HTMLCanvasElement
	placed: string
	dirty: boolean
	// Where things in front were cut out of the last paint
	cutouts: string
}

interface Cover {
	el: HTMLElement
	radius: number
}

interface Floating {
	el: Element
	rect: DOMRect
	radius: number
}

interface Palette {
	flake: string
	snow: string
	shade: string
	outline: string | null
}

const DARK: Palette = {
	flake: '255, 255, 255',
	snow: 'rgba(246, 250, 255, 0.97)',
	shade: 'rgba(165, 195, 230, 0.6)',
	outline: null,
}

const LIGHT: Palette = {
	flake: '150, 178, 210',
	snow: '#ffffff',
	shade: 'rgba(125, 155, 195, 0.5)',
	outline: 'rgba(130, 160, 200, 0.6)',
}

// Holds the piles, whose canvases come and go all the time
export const SNOW_LAYER_CLASS = 'modrinth-extras-snow-layer'

export interface Snowfall {
	stop: () => Promise<void>
	destroy: () => void
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value))
}

// How far a rounded corner dips below the top edge at this x
function cornerDrop(x: number, width: number, [left, right]: Radii): number {
	const radius = x < width / 2 ? left : right
	const edge = Math.min(x, width - x)
	if (edge >= radius) return 0
	const c = radius - edge
	return radius - Math.sqrt(radius * radius - c * c)
}

function createPile(
	width: number,
	maxHeight: number,
	radii: Radii,
	fill: number,
	waves: [number, number] = [Math.random() * Math.PI * 2, Math.random() * Math.PI * 2],
): Pile {
	const count = Math.max(2, Math.ceil(width / COLUMN))
	const heights = new Float32Array(count)
	const ceiling = new Float32Array(count)
	for (let i = 0; i < count; i++) {
		const x = (i + 0.5) * COLUMN
		// The middle of the last column can be past the edge
		const taper = clamp(Math.min(x / (radii[0] + 6), (width - x) / (radii[1] + 6)), 0, 1) ** 0.7
		const lumps = 0.8 + 0.12 * Math.sin(x / 23 + waves[0]) + 0.08 * Math.sin(x / 9 + waves[1])
		ceiling[i] = maxHeight * taper * lumps
		heights[i] = ceiling[i]! * fill
	}
	const peak = Math.ceil(Math.max(...ceiling)) + 3
	return { heights, ceiling, width, peak, waves }
}

function resizePile(pile: Pile, width: number, maxHeight: number, radii: Radii): Pile {
	const next = createPile(width, maxHeight, radii, 0, pile.waves)
	const ratio = pile.heights.length / next.heights.length
	for (let i = 0; i < next.heights.length; i++) {
		const source = Math.min(pile.heights.length - 1, Math.floor(i * ratio))
		next.heights[i] = Math.min(next.ceiling[i]!, pile.heights[source]!)
	}
	return next
}

function maxHeightFor(el: HTMLElement, rect: DOMRect): number {
	if (el.tagName === 'FOOTER') return FOOTER_HEIGHT
	return clamp(Math.min(rect.width * 0.06, rect.height * 0.4), 3, 14)
}

function paintsBackground(style: CSSStyleDeclaration, minAlpha: number): boolean {
	return style.backgroundImage !== 'none' || colord(style.backgroundColor).alpha() > minAlpha
}

function paintsBox(style: CSSStyleDeclaration, minAlpha: number): boolean {
	if (paintsBackground(style, minAlpha)) return true
	return (
		parseFloat(style.borderTopWidth) > 0 &&
		style.borderTopStyle !== 'none' &&
		colord(style.borderTopColor).alpha() > minAlpha
	)
}

// The z-index of the stacking context an element creates, null when it doesn't create one
function contextLevel(el: Element): number | null {
	const style = getComputedStyle(el)
	if (style.zIndex !== 'auto') {
		const applies =
			style.position !== 'static' ||
			(!!el.parentElement && /flex|grid/.test(getComputedStyle(el.parentElement).display))
		if (applies) return Number(style.zIndex) || 0
	}
	const createsContext =
		style.position === 'fixed' ||
		style.position === 'sticky' ||
		style.isolation === 'isolate' ||
		style.transform !== 'none' ||
		style.filter !== 'none' ||
		Number(style.opacity) < 1
	return createsContext ? 0 : null
}

function createAncestorFinder(position: 'fixed' | 'sticky') {
	const cache = new Map<Element, HTMLElement | null>()
	return function find(node: Element | null): HTMLElement | null {
		if (!node || node === document.body) return null
		let found = cache.get(node)
		if (found !== undefined) return found
		const matches = node instanceof HTMLElement && getComputedStyle(node).position === position
		found = matches ? node : find(node.parentElement)
		cache.set(node, found)
		return found
	}
}

// Clipped sideways so piles on full width elements can't make the page wider
function createLayer(): HTMLElement {
	const layer = document.createElement('div')
	layer.className = SNOW_LAYER_CLASS
	layer.setAttribute('aria-hidden', 'true')
	layer.style.cssText =
		'position:absolute;top:0;left:0;width:100%;height:0;overflow-x:clip;pointer-events:none'
	return layer
}

function isLayer(node: Node): boolean {
	return node instanceof Element && node.classList.contains(SNOW_LAYER_CLASS)
}

function isLightPage(): boolean {
	for (const el of [document.body, document.documentElement]) {
		const color = colord(getComputedStyle(el).backgroundColor)
		if (color.alpha() > 0.5) return color.brightness() > 0.6
	}
	return document.documentElement.classList.contains('light-mode')
}

function createSprite(rgb: string): HTMLCanvasElement {
	const sprite = document.createElement('canvas')
	sprite.width = sprite.height = 32
	const ctx = sprite.getContext('2d')!
	const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
	gradient.addColorStop(0, `rgba(${rgb}, 1)`)
	gradient.addColorStop(0.45, `rgba(${rgb}, 0.8)`)
	gradient.addColorStop(1, `rgba(${rgb}, 0)`)
	ctx.fillStyle = gradient
	ctx.fillRect(0, 0, 32, 32)
	return sprite
}

export function startSnowfall(canvas: HTMLCanvasElement): Snowfall {
	const ctx = canvas.getContext('2d')!
	const reducedMotion = prefersReducedMotion()
	const speedScale = reducedMotion ? 0.6 : 1
	const startedAt = performance.now()

	let width = window.innerWidth
	let height = window.innerHeight
	let ratio = window.devicePixelRatio || 1
	let palette = isLightPage() ? LIGHT : DARK
	let sprite = createSprite(palette.flake)

	// Piles live on canvases in a layer that scrolls with the page, so they never trail behind
	const layer = createLayer()
	// Shares its level with the falling flakes, which come after it and so end up on top
	canvas.before(layer)
	// Sticky elements don't scroll with the page, so their piles go in a layer inside of them
	const stickyLayers = new Map<HTMLElement, HTMLElement>()

	const piles = new WeakMap<HTMLElement, Pile>()
	let surfaces: Surface[] = []
	// Fixed bars of the page itself, like the mobile navbar, which cover the page like menus do
	let pinned: HTMLElement[] = []
	// Things snow doesn't settle on that falling flakes still stay behind, like the footer and images
	let covers: Cover[] = []
	// Whether an element is a box that hides the background, checked again on each discover
	const boxes = new Map<Element, boolean>()
	// The stacking level each element is drawn at, checked again on each discover
	const levels = new Map<Element, number | null>()
	let level = SNOW_LEVEL
	// Things the snow can't be layered behind, so they are cut out of it
	let floating: Floating[] = []
	// Sticky headers, which cover the piles that scroll under them but not the ones on their own buttons
	let stickyBars: HTMLElement[] = []
	let bars: Floating[] = []
	const flakes: Flake[] = []
	const puffs: Puff[] = []
	let pointer: { x: number; y: number; vx: number; time: number } | null = null
	let discoverSoon = false
	let pageChanged = false
	let lastDiscover = 0
	let growthTime = 0
	let fade = 1
	let stopping = false
	let finish: (() => void) | null = null
	let frame = 0
	let lastTime = performance.now()

	function resize() {
		width = window.innerWidth
		height = window.innerHeight
		ratio = window.devicePixelRatio || 1
		canvas.width = Math.round(width * ratio)
		canvas.height = Math.round(height * ratio)
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
		for (const surface of surfaces) {
			surface.maskedAt = 0
			surface.dirty = true
		}
		const target = Math.round(clamp((width * height) / 9000, 60, 220) * (reducedMotion ? 0.4 : 1))
		while (flakes.length < target) flakes.push(spawnFlake(true))
		flakes.length = target
	}

	function spawnFlake(initial: boolean): Flake {
		const depth = Math.random() ** 1.4
		return {
			x: Math.random() * width,
			y: initial ? -Math.random() * height : -10 - Math.random() * 40,
			depth,
			size: 1 + depth * 3.2,
			speed: 18 + depth * 52 + Math.random() * 10,
			phase: Math.random() * Math.PI * 2,
			sway: 0.6 + Math.random() * 1.2,
		}
	}

	function spawnPuff(x: number, y: number, push: number) {
		if (puffs.length >= MAX_PUFFS) return
		puffs.push({
			x,
			y,
			vx: push * 0.3 + (Math.random() - 0.5) * 70,
			vy: -25 - Math.random() * 70,
			size: 0.8 + Math.random() * 1.8,
			life: 1,
		})
	}

	// Only the outermost stacking context decides how an element is layered against the snow
	function outerLevel(el: Element | null): number | null {
		if (!el || el === document.body) return null
		let found = levels.get(el)
		if (found !== undefined) return found
		found = outerLevel(el.parentElement) ?? contextLevel(el)
		levels.set(el, found)
		return found
	}

	function stackLevel(el: Element): number {
		return outerLevel(el) ?? 0
	}

	function layerFor(sticky: HTMLElement | null): HTMLElement {
		if (!sticky) return layer
		let stickyLayer = stickyLayers.get(sticky)
		if (!stickyLayer) {
			stickyLayer = createLayer()
			stickyLayer.style.zIndex = '1'
			stickyLayers.set(sticky, stickyLayer)
		}
		if (stickyLayer.parentElement !== sticky) sticky.append(stickyLayer)
		return stickyLayer
	}

	function updateLevel() {
		// Bars fixed to the page itself, like the mobile navbar, can sit lower than the usual level
		const low = pinned.map(stackLevel).filter((value) => value > 1 && value <= SNOW_LEVEL)
		level = low.length ? Math.min(...low) - 1 : SNOW_LEVEL
		canvas.style.zIndex = layer.style.zIndex = String(level)
	}

	// Background layers also have boxes, but only something the cursor can reach is in front
	function isInFront(el: Element, rect: DOMRect): boolean {
		// Tooltips let the cursor through, so hit testing never finds them
		if (getComputedStyle(el).pointerEvents === 'none') return stackLevel(el) > 0
		const x = clamp(rect.left + rect.width / 2, 0, width - 1)
		const y = clamp(rect.top + rect.height / 2, 0, height - 1)
		const hit = document.elementFromPoint(x, y)
		return !!hit && el.contains(hit)
	}

	// Wrappers without a box, like a toast stack, are searched for the boxes inside
	function collectFloating(el: Element, depth: number, found: Floating[]) {
		if (el.id === '__nuxt' || el === layer) return
		if (found.some((f) => f.el.contains(el))) return
		// Already drawn over the snow by the browser
		if (stackLevel(el) > level) return
		const style = getComputedStyle(el)
		if (style.display === 'none' || style.visibility === 'hidden') return
		if (Number(style.opacity) < 0.1) return
		const rect = el.getBoundingClientRect()
		// A full screen backdrop would hide all snow
		const fullScreen = rect.width >= width * 0.95 && rect.height >= height * 0.95
		if (!fullScreen && rect.width > 1 && rect.height > 1 && paintsBox(style, 0.1)) {
			const onScreen = rect.bottom > 0 && rect.top < height
			// Closing menus stop taking clicks before they finish fading, so they stay cut out
			if (onScreen && (floating.some((f) => f.el === el) || isInFront(el, rect))) {
				found.push({ el, rect, radius: parseFloat(style.borderTopLeftRadius) || 0 })
			}
			return
		}
		if (depth >= 3) return
		for (const child of el.children) collectFloating(child, depth + 1, found)
	}

	function findFloating() {
		const found: Floating[] = []
		for (const child of document.body.children) collectFloating(child, 0, found)
		for (const el of document.querySelectorAll(FLOATING_SELECTOR)) collectFloating(el, 0, found)
		for (const el of pinned) {
			if (el.isConnected) collectFloating(el, 0, found)
		}
		floating = found
		bars = stickyBars
			.filter((el) => el.isConnected)
			.map((el) => ({ el, rect: el.getBoundingClientRect(), radius: 0 }))
	}

	// Everything drawn into a pile's canvas that has to be cut out of it again
	function cutoutsFor({ el, left, top, pile, radii }: Surface): Floating[] {
		const bottom = top + Math.max(...radii) + 3
		return [...floating, ...bars.filter((bar) => !bar.el.contains(el))].filter(
			({ rect }) =>
				rect.left < left + pile.width + 1 &&
				rect.right > left - 1 &&
				rect.top < bottom &&
				rect.bottom > top - pile.peak,
		)
	}

	// Whether an element is part of something in front of a surface's snow
	function isInFrontOf(surface: Surface, el: Element): boolean {
		if (stackLevel(el) > level || floating.some((f) => f.el.contains(el))) return true
		return bars.some((bar) => bar.el.contains(el) && !bar.el.contains(surface.el))
	}

	function isUnderBar(surface: Surface, x: number, y: number): boolean {
		return bars.some(
			({ el, rect }) =>
				x >= rect.left &&
				x <= rect.right &&
				y >= rect.top &&
				y <= rect.bottom &&
				!el.contains(surface.el),
		)
	}

	// Menus and overlays never get snow, even while they animate open or closed
	function isFloatingUi(el: HTMLElement): boolean {
		if (el.closest(FLOATING_SELECTOR)) return true
		const app = document.getElementById('__nuxt')
		return !!app && !app.contains(el)
	}

	function isOwnHit(el: HTMLElement, hit: Element): boolean {
		if (el.contains(hit)) return true
		// Project cards are covered by their own link
		return !!hit.closest('.smart-clickable')?.contains(el)
	}

	// Full width sections, like the homepage hero, are background, everything else is a box
	function isBox(node: HTMLElement): boolean {
		let box = boxes.get(node)
		if (box !== undefined) return box
		if (node.tagName === 'FOOTER') box = true
		else if (!paintsBox(getComputedStyle(node), 0.25)) box = false
		else box = node.matches(SURFACE_SELECTOR) || node.getBoundingClientRect().width < width * 0.9
		boxes.set(node, box)
		return box
	}

	// Snow only settles where the spot just above an edge is background, so stacked rows get none
	function isOpenAbove(el: HTMLElement, hit: Element): boolean {
		// Square children can poke out of a rounded corner, but they don't cover their own parent
		if (el.contains(hit)) return true
		for (
			let node: Element | null = hit;
			node && node !== document.body;
			node = node.parentElement
		) {
			if (node instanceof HTMLElement && isBox(node)) return false
		}
		return true
	}

	// Null when the spot is off screen or behind something in front of the snow
	function isEdgeVisible(surface: Surface, x: number, y: number): boolean | null {
		const hit = document.elementFromPoint(x, y)
		if (!hit || isInFrontOf(surface, hit)) return null
		if (!isOwnHit(surface.el, hit)) return false
		const above = document.elementFromPoint(x, y - 5)
		if (!above) return true
		if (isInFrontOf(surface, above)) return null
		return isOpenAbove(surface.el, above)
	}

	// Scrolling alone doesn't change what covers page content, so only moved, new or hidden edges need a check
	function needsMask(surface: Surface, now: number): boolean {
		if (surface.top + 2 < 0 || surface.top + 2 > height) return false
		const sinceCheck = now - surface.maskedAt
		if (sinceCheck > (surface.uncertain ? MASK_RETRY : MASK_REFRESH)) return true
		return (
			Math.abs(surface.left + window.scrollX - surface.maskedX) > 1 ||
			Math.abs(surface.top + window.scrollY - surface.maskedY) > 1
		)
	}

	function updateMask(surface: Surface, rect: DOMRect, now: number) {
		const { mask } = surface
		surface.maskedAt = now
		surface.maskedX = rect.left + window.scrollX
		surface.maskedY = rect.top + window.scrollY
		const span = Math.max(1, rect.width - 6)
		const check = (count: number) =>
			Array.from({ length: count }, (_, s) => {
				const x = 3 + (span * s) / (count - 1)
				// Follows the corner curve, since hit testing skips the cut off corners
				const y = rect.top + cornerDrop(x, rect.width, surface.radii) + 2
				return isEdgeVisible(surface, rect.left + x, y)
			})
		// Most edges are open or covered all along, so only edges the ends and middle disagree on get the full check
		let samples = 3
		let visible = check(samples)
		if (visible.some((shown) => shown !== visible[0])) {
			samples = Math.max(2, Math.ceil(rect.width / MASK_STEP) + 1)
			visible = check(samples)
		}
		surface.uncertain = visible.includes(null)
		let any = false
		for (let i = 0; i < mask.length; i++) {
			const s = Math.round((((i + 0.5) * COLUMN - 3) / span) * (samples - 1))
			// Hidden spots keep their last state, so snow doesn't flicker as something passes over it
			const shown = Number(visible[clamp(s, 0, samples - 1)] ?? mask[i])
			if (mask[i] !== shown) surface.dirty = true
			mask[i] = shown
			any ||= !!shown
		}
		if (surface.exposed !== any) surface.dirty = true
		surface.exposed = any
	}

	function createSurface(el: HTMLElement, rect: DOMRect, radii: Radii, pile: Pile): Surface {
		const pileCanvas = document.createElement('canvas')
		pileCanvas.style.cssText = 'position:absolute;top:0;left:0;display:none'
		return {
			el,
			pile,
			// Assumed uncovered until checked, so new piles don't flicker on
			mask: new Uint8Array(pile.heights.length).fill(1),
			uncertain: false,
			maskedAt: 0,
			maskedX: 0,
			maskedY: 0,
			left: rect.left,
			top: rect.top,
			height: rect.height,
			radii,
			exposed: true,
			canvas: pileCanvas,
			placed: '',
			dirty: true,
			cutouts: '',
		}
	}

	function discover() {
		lastDiscover = performance.now()
		discoverSoon = false
		pageChanged = false
		const nextPalette = isLightPage() ? LIGHT : DARK
		if (nextPalette !== palette) {
			palette = nextPalette
			sprite = createSprite(palette.flake)
		}

		const fixedAncestor = createAncestorFinder('fixed')
		const stickyAncestor = createAncestorFinder('sticky')
		const nextPinned = new Set<HTMLElement>()
		const nextStickyBars = new Set<HTMLElement>()
		const nextCovers: Cover[] = []
		boxes.clear()
		levels.clear()

		// Snow on something inside a box, like a table row in a card, would sit in front of the box
		const insideBox = (el: HTMLElement, rect: DOMRect): boolean => {
			for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
				// A box sharing the top edge still leaves room above it for the snow
				if (isBox(node) && node.getBoundingClientRect().top < rect.top - 1) return true
			}
			return false
		}

		const candidates: { el: HTMLElement; rect: DOMRect; distance: number }[] = []
		for (const el of document.querySelectorAll<HTMLElement>(SURFACE_SELECTOR)) {
			const rect = el.getBoundingClientRect()
			if (rect.top < -height * LOOKAHEAD || rect.top > height * (LOOKAHEAD + 1)) continue
			if (rect.width < MIN_SURFACE_WIDTH || rect.height < 16) continue
			if (isFloatingUi(el)) continue
			if (el.tagName === 'FOOTER') nextCovers.push({ el, radius: 0 })
			// Page-sized containers aren't ledges
			const pageSized = rect.width > width * 0.9 && rect.height > height * 0.5
			if (pageSized && el.tagName !== 'FOOTER') {
				const style = getComputedStyle(el)
				if (paintsBackground(style, 0.25)) {
					nextCovers.push({ el, radius: parseFloat(style.borderTopLeftRadius) || 0 })
				}
				continue
			}
			// Fixed parts don't scroll with the layer, and hidden ones can sit past the end of the page
			const bar = fixedAncestor(el)
			if (bar) {
				nextPinned.add(bar)
				continue
			}
			const stickyBar = stickyAncestor(el)
			if (stickyBar && paintsBackground(getComputedStyle(stickyBar), 0.5)) {
				nextStickyBars.add(stickyBar)
			}
			const distance = rect.top < 0 ? -rect.top : Math.max(0, rect.top - height)
			candidates.push({ el, rect, distance })
		}
		// Closest first, and the stable sort keeps wrappers before their children
		candidates.sort((a, b) => a.distance - b.distance)

		for (const el of document.querySelectorAll<HTMLElement>('img, video')) {
			const rect = el.getBoundingClientRect()
			if (rect.width < 8 || rect.height < 8) continue
			if (rect.bottom < -height * LOOKAHEAD || rect.top > height * (LOOKAHEAD + 1)) continue
			// Pictures filling the page are its background
			if (rect.width > width * 0.9 && rect.height > height * 0.9) continue
			if (isFloatingUi(el) || fixedAncestor(el)) continue
			// Pictures in a box are already covered by the box
			if (insideBox(el, rect)) continue
			const style = getComputedStyle(el)
			// Faded decorations are part of the background too
			if (style.visibility === 'hidden' || Number(style.opacity) < 0.75) continue
			nextCovers.push({ el, radius: parseFloat(style.borderTopLeftRadius) || 0 })
		}

		const known = new Map(surfaces.map((surface) => [surface.el, surface]))
		const elapsed = (lastDiscover - startedAt) / 1000
		const found: Surface[] = []
		for (const { el, rect } of candidates) {
			if (found.length >= MAX_SURFACES) break
			// Wrappers and their button often share a top edge
			if (found.some((s) => s.el.contains(el) && Math.abs(s.top - rect.top) < 4)) continue
			const previous = known.get(el)
			const navbarItem = el.matches(NAVBAR_ITEM_SELECTOR)
			const button = !navbarItem && el.matches(BUTTON_SELECTOR)
			// Hover and press styles come and go, so buttons are only judged at rest
			if (button && el.matches(':hover, :active, :focus-visible')) {
				if (previous) found.push(previous)
				continue
			}
			if (previous && !button) {
				found.push(previous)
				continue
			}
			const style = getComputedStyle(el)
			if (style.visibility === 'hidden' || Number(style.opacity) < 0.5) continue
			if (!navbarItem && !paintsBox(style, 0.25)) continue
			if (previous) {
				found.push(previous)
				continue
			}
			if (insideBox(el, rect)) continue
			const limit = Math.min(rect.height, rect.width) / 2
			const radii: Radii = [
				Math.min(parseFloat(style.borderTopLeftRadius) || 0, limit),
				Math.min(parseFloat(style.borderTopRightRadius) || 0, limit),
			]
			if (rect.width - radii[0] - radii[1] < MIN_FLAT_TOP) continue

			let pile = piles.get(el)
			if (!pile) {
				const fill =
					Math.min(0.9, STARTING_FILL + elapsed / FILL_SECONDS) * (0.6 + Math.random() * 0.4)
				pile = createPile(rect.width, maxHeightFor(el, rect), radii, fill)
				piles.set(el, pile)
			}
			found.push(createSurface(el, rect, radii, pile))
		}
		for (const surface of surfaces) {
			if (!found.includes(surface)) surface.canvas.remove()
		}
		for (const surface of found) {
			const target = layerFor(stickyAncestor(surface.el))
			if (surface.canvas.parentElement !== target) target.append(surface.canvas)
		}
		for (const [sticky, stickyLayer] of stickyLayers) {
			if (stickyLayer.childElementCount > 0) continue
			stickyLayer.remove()
			stickyLayers.delete(sticky)
		}
		surfaces = found
		pinned = [...nextPinned]
		stickyBars = [...nextStickyBars]
		covers = nextCovers
		updateLevel()
	}

	// Returns the element's box when it's still on the page
	function track(surface: Surface): DOMRect | null {
		const { el } = surface
		const rect = el.getBoundingClientRect()
		// Removed and hidden elements have no size left to hold snow
		if (rect.width < MIN_SURFACE_WIDTH) {
			if (surface.exposed) surface.dirty = true
			surface.exposed = false
			surface.height = 0
			surface.maskedAt = 0
			return null
		}
		surface.left = rect.left
		surface.top = rect.top
		surface.height = rect.height
		if (Math.abs(rect.width - surface.pile.width) > 1) {
			surface.pile = resizePile(surface.pile, rect.width, maxHeightFor(el, rect), surface.radii)
			surface.mask = new Uint8Array(surface.pile.heights.length).fill(1)
			surface.maskedAt = 0
			piles.set(el, surface.pile)
			surface.dirty = true
		}
		return rect
	}

	function trackAll(now: number) {
		const due: { surface: Surface; rect: DOMRect }[] = []
		for (const surface of surfaces) {
			const rect = track(surface)
			if (rect && needsMask(surface, now)) due.push({ surface, rect })
		}
		// Longest unchecked first, so a busy frame picks up where the last one stopped
		due.sort((a, b) => a.surface.maskedAt - b.surface.maskedAt)
		const start = performance.now()
		for (const { surface, rect } of due) {
			updateMask(surface, rect, now)
			if (performance.now() - start > MASK_BUDGET) break
		}
	}

	// Steep spots slide into their neighbours so piles stay rounded
	function settle(pile: Pile, center: number) {
		const { heights, ceiling } = pile
		const from = Math.max(1, center - 5)
		const to = Math.min(heights.length - 2, center + 5)
		for (let pass = 0; pass < 2; pass++) {
			for (let i = from; i <= to; i++) {
				for (const j of [i - 1, i + 1]) {
					const excess = heights[i]! - heights[j]! - MAX_SLOPE
					if (excess <= 0) continue
					const move = Math.min(excess / 2, ceiling[j]! - heights[j]!)
					if (move <= 0) continue
					heights[i]! -= move
					heights[j]! += move
				}
			}
		}
	}

	function trySettle(flake: Flake, previousY: number): boolean {
		for (const surface of surfaces) {
			if (!surface.exposed) continue
			const { heights, ceiling, width: pileWidth } = surface.pile
			const x = flake.x - surface.left
			if (x < 0 || x >= pileWidth) continue
			const index = Math.min(heights.length - 1, Math.floor(x / COLUMN))
			if (!surface.mask[index]) continue
			const top = surface.top + cornerDrop(x, pileWidth, surface.radii) - heights[index]!
			if (previousY >= top || flake.y < top) continue
			if (isUnderBar(surface, flake.x, top)) continue

			const offset = Math.floor(DEPOSIT_KERNEL.length / 2)
			for (let k = 0; k < DEPOSIT_KERNEL.length; k++) {
				const i = index + k - offset
				if (i < 0 || i >= heights.length) continue
				heights[i] = Math.min(ceiling[i]!, heights[i]! + flake.size * 1.4 * DEPOSIT_KERNEL[k]!)
			}
			settle(surface.pile, index)
			surface.dirty = true
			return true
		}
		return false
	}

	function brush(x: number, y: number, push: number, target: Element) {
		for (const surface of surfaces) {
			if (!surface.exposed) continue
			if (y < surface.top - 22 || y > surface.top + 6) continue
			if (isInFrontOf(surface, target)) continue
			const relative = x - surface.left
			const { heights, width: pileWidth } = surface.pile
			if (relative < -BRUSH_RADIUS || relative > pileWidth + BRUSH_RADIUS) continue
			const from = Math.max(0, Math.floor((relative - BRUSH_RADIUS) / COLUMN))
			const to = Math.min(heights.length - 1, Math.ceil((relative + BRUSH_RADIUS) / COLUMN))
			for (let i = from; i <= to; i++) {
				if (!surface.mask[i]) continue
				const distance = Math.abs((i + 0.5) * COLUMN - relative) / BRUSH_RADIUS
				if (distance > 1) continue
				const removed = heights[i]! * (1 - distance * distance)
				if (removed < 0.05) continue
				heights[i]! -= removed
				surface.dirty = true
				if (Math.random() < removed * 0.5) {
					spawnPuff(
						surface.left + (i + 0.5) * COLUMN,
						surface.top - heights[i]! - removed / 2,
						push,
					)
				}
			}
		}
	}

	// A click shakes all the snow off the smallest thing under the cursor
	function shake(x: number, y: number, clicked: Element) {
		let target: Surface | null = null
		for (const surface of surfaces) {
			if (!surface.exposed) continue
			const rect = surface.el.getBoundingClientRect()
			if (x < rect.left || x > rect.right || y < rect.top - 16 || y > rect.bottom) continue
			if (isInFrontOf(surface, clicked)) continue
			if (!target || rect.width < target.pile.width) target = surface
		}
		if (!target) return
		const { heights } = target.pile
		for (let i = 0; i < heights.length; i++) {
			if (heights[i]! > MIN_VISIBLE_DEPTH && target.mask[i] && i % 2 === 0) {
				spawnPuff(target.left + (i + 0.5) * COLUMN, target.top - heights[i]! / 2, 0)
			}
			heights[i] = 0
		}
		target.dirty = true
	}

	function onPointerMove(event: PointerEvent) {
		const now = performance.now()
		const vx = pointer ? ((event.clientX - pointer.x) / Math.max(1, now - pointer.time)) * 1000 : 0
		pointer = { x: event.clientX, y: event.clientY, vx, time: now }
		if (!stopping && event.target instanceof Element) {
			brush(event.clientX, event.clientY, vx, event.target)
		}
	}

	function onPointerDown(event: PointerEvent) {
		if (!stopping && event.target instanceof Element) {
			shake(event.clientX, event.clientY, event.target)
		}
	}

	function onPointerLeave() {
		pointer = null
	}

	function onScroll() {
		discoverSoon = true
	}

	function update(dt: number, time: number) {
		const wind = reducedMotion ? 4 : Math.sin(time * 0.11) * 14 + Math.sin(time * 0.37 + 1) * 6
		for (let i = flakes.length - 1; i >= 0; i--) {
			const flake = flakes[i]!
			const previousY = flake.y
			flake.y += flake.speed * speedScale * dt
			flake.x +=
				(wind * (0.4 + flake.depth) +
					Math.sin(time * flake.sway + flake.phase) * 14 * (0.5 + flake.depth)) *
				speedScale *
				dt
			if (pointer) {
				const dx = flake.x - pointer.x
				const dy = flake.y - pointer.y
				const distanceSquared = dx * dx + dy * dy
				if (distanceSquared < 4900 && distanceSquared > 1) {
					const distance = Math.sqrt(distanceSquared)
					const push = ((70 - distance) / 70) * 60 * flake.depth * dt
					flake.x += (dx / distance) * push
					flake.y += (dy / distance) * push * 0.5
				}
			}
			if (flake.x < -10) flake.x += width + 20
			else if (flake.x > width + 10) flake.x -= width + 20

			const settled = flake.depth >= SETTLE_DEPTH && !stopping && trySettle(flake, previousY)
			if (settled || flake.y > height + 10) flakes[i] = spawnFlake(false)
		}

		for (let i = puffs.length - 1; i >= 0; i--) {
			const puff = puffs[i]!
			puff.vy += 260 * dt
			puff.vx *= 0.98
			puff.x += puff.vx * dt
			puff.y += puff.vy * dt
			puff.life -= dt * 0.8
			if (puff.life <= 0 || puff.y > height + 10) puffs.splice(i, 1)
		}

		if (stopping) return
		// Snow too fine to see still builds up, in steps so piles don't repaint every frame
		growthTime += dt
		if (growthTime < GROWTH_STEP) return
		const growth = growthTime / FILL_SECONDS
		growthTime = 0
		for (const surface of surfaces) {
			if (!surface.exposed) continue
			const { heights, ceiling } = surface.pile
			for (let i = 0; i < heights.length; i++) {
				if (heights[i]! >= ceiling[i]!) continue
				heights[i] = Math.min(ceiling[i]!, heights[i]! + ceiling[i]! * growth)
				surface.dirty = true
			}
		}
	}

	// Each stretch of visible snow is its own shape, so bare spots stay bare
	function paintPile(target: CanvasRenderingContext2D, surface: Surface, originY: number) {
		const fill = new Path2D()
		const edge = new Path2D()
		const contour = new Path2D()
		const { heights, width: pileWidth } = surface.pile
		const count = heights.length
		const base = (x: number) => originY + cornerDrop(x, pileWidth, surface.radii) + 1
		const columnX = (i: number) => 1 + Math.min(pileWidth, (i + 0.5) * COLUMN)
		const depthAt = (i: number) =>
			((heights[Math.max(0, i - 1)]! + heights[i]! * 2 + heights[Math.min(count - 1, i + 1)]!) /
				4) *
			fade
		const shown = (i: number) => !!surface.mask[i] && depthAt(i) > MIN_VISIBLE_DEPTH

		let i = 0
		while (i < count) {
			if (!shown(i)) {
				i++
				continue
			}
			const start = i
			while (i < count && shown(i)) i++
			const end = i - 1
			const left = 1 + start * COLUMN
			const right = 1 + Math.min(pileWidth, (end + 1) * COLUMN)

			fill.moveTo(left, base(left - 1))
			contour.moveTo(left, base(left - 1))
			for (let j = start; j <= end; j++) {
				const x = columnX(j)
				const y = base(x - 1) - depthAt(j)
				fill.lineTo(x, y)
				contour.lineTo(x, y)
			}
			fill.lineTo(right, base(right - 1))
			contour.lineTo(right, base(right - 1))
			edge.moveTo(right, base(right - 1) + 0.5)
			for (let j = end; j >= start; j--) {
				const x = columnX(j)
				fill.lineTo(x, base(x - 1) + 0.5)
				edge.lineTo(x, base(x - 1) + 0.5)
			}
			fill.lineTo(left, base(left - 1) + 0.5)
			edge.lineTo(left, base(left - 1) + 0.5)
			fill.closePath()
		}

		target.globalAlpha = fade
		target.fillStyle = palette.snow
		target.fill(fill)
		target.lineWidth = 1.5
		target.strokeStyle = palette.shade
		target.stroke(edge)
		if (palette.outline) {
			target.lineWidth = 1
			target.strokeStyle = palette.outline
			target.stroke(contour)
		}
		target.globalAlpha = 1
	}

	function cutOut(
		target: CanvasRenderingContext2D,
		cutouts: Floating[],
		offsetX: number,
		offsetY: number,
	) {
		if (cutouts.length === 0) return
		const cutout = new Path2D()
		for (const { rect, radius } of cutouts) {
			cutout.roundRect(rect.left - offsetX, rect.top - offsetY, rect.width, rect.height, radius)
		}
		target.globalCompositeOperation = 'destination-out'
		target.fill(cutout)
		target.globalCompositeOperation = 'source-over'
	}

	// Falling snow stays in the background, so it never covers the boxes it settles on
	function cutOutContent() {
		const cutout = new Path2D()
		for (const { el, left, top, height: boxHeight, pile, radii } of surfaces) {
			if (!el.isConnected || top > height || top + boxHeight < 0) continue
			cutout.roundRect(left, top, pile.width, boxHeight, [radii[0], radii[1], radii[1], radii[0]])
		}
		for (const { el, radius } of covers) {
			const rect = el.getBoundingClientRect()
			if (rect.top > height || rect.bottom < 0) continue
			cutout.roundRect(rect.left, rect.top, rect.width, rect.height, radius)
		}
		ctx.globalCompositeOperation = 'destination-out'
		ctx.fill(cutout)
		ctx.globalCompositeOperation = 'source-over'
	}

	// Only moves the canvas when its element moves on the page, never for a plain scroll
	function placePile(surface: Surface, layerRect: DOMRect) {
		const { canvas: pileCanvas, pile } = surface
		if (!surface.exposed) {
			pileCanvas.style.display = 'none'
			return
		}
		const x = Math.round((surface.left - layerRect.left - 1) * ratio) / ratio
		const y = Math.round((surface.top - layerRect.top - pile.peak) * ratio) / ratio
		const placed = `translate(${x}px, ${y}px)`
		if (placed !== surface.placed) {
			pileCanvas.style.transform = placed
			surface.placed = placed
		}
		pileCanvas.style.display = ''
		const cutouts = cutoutsFor(surface)
		// Relative to the pile, so they're redone when either of the two moves
		const cutoutKey = cutouts
			.map(({ rect }) =>
				[rect.left - surface.left, rect.top - surface.top, rect.width, rect.height]
					.map((value) => value.toFixed(1))
					.join(),
			)
			.join('|')
		if (!surface.dirty && cutoutKey === surface.cutouts) return
		surface.dirty = false
		surface.cutouts = cutoutKey

		const canvasWidth = Math.ceil(pile.width) + 2
		const canvasHeight = pile.peak + Math.ceil(Math.max(...surface.radii)) + 3
		if (pileCanvas.width !== Math.round(canvasWidth * ratio)) {
			pileCanvas.width = Math.round(canvasWidth * ratio)
			pileCanvas.style.width = `${canvasWidth}px`
		}
		if (pileCanvas.height !== Math.round(canvasHeight * ratio)) {
			pileCanvas.height = Math.round(canvasHeight * ratio)
			pileCanvas.style.height = `${canvasHeight}px`
		}
		const pileCtx = pileCanvas.getContext('2d')!
		pileCtx.setTransform(ratio, 0, 0, ratio, 0, 0)
		pileCtx.clearRect(0, 0, canvasWidth, canvasHeight)
		paintPile(pileCtx, surface, pile.peak)
		cutOut(pileCtx, cutouts, surface.left - 1, surface.top - pile.peak)
	}

	function draw() {
		ctx.clearRect(0, 0, width, height)
		for (const flake of flakes) {
			const size = flake.size * 2.6
			ctx.globalAlpha = (0.35 + flake.depth * 0.6) * fade
			ctx.drawImage(sprite, flake.x - size / 2, flake.y - size / 2, size, size)
		}
		for (const puff of puffs) {
			const size = puff.size * 2.6
			ctx.globalAlpha = puff.life * fade
			ctx.drawImage(sprite, puff.x - size / 2, puff.y - size / 2, size, size)
		}
		ctx.globalAlpha = 1
		cutOutContent()
		cutOut(ctx, floating, 0, 0)

		const layerRects = new Map<Element | null, DOMRect>()
		for (const el of [layer, ...stickyLayers.values()]) {
			layerRects.set(el, el.getBoundingClientRect())
		}
		for (const surface of surfaces) {
			if (stopping) surface.dirty = true
			placePile(surface, layerRects.get(surface.canvas.parentElement)!)
		}
	}

	function tick(now: number) {
		// Capped so a tab coming back from the background doesn't jump
		const dt = Math.min(0.05, (now - lastTime) / 1000)
		lastTime = now
		// New page content is picked up in the frame before it's painted, so snow shows with it
		const interval = discoverSoon ? QUICK_DISCOVER_INTERVAL : DISCOVER_INTERVAL
		if (pageChanged || now - lastDiscover >= interval) discover()
		findFloating()
		trackAll(now)
		update(dt, now / 1000)
		if (stopping) {
			fade = Math.max(0, fade - dt / FADE_SECONDS)
			if (fade === 0) {
				destroy()
				return
			}
		}
		draw()
		frame = requestAnimationFrame(tick)
	}

	const pageObserver = new MutationObserver((records) => {
		if (records.some((record) => !isLayer(record.target))) pageChanged = true
	})
	pageObserver.observe(document.body, { childList: true, subtree: true })
	window.addEventListener('resize', resize)
	window.addEventListener('scroll', onScroll, { capture: true, passive: true })
	window.addEventListener('pointermove', onPointerMove, { passive: true })
	window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true })
	document.documentElement.addEventListener('pointerleave', onPointerLeave)

	resize()
	discover()
	frame = requestAnimationFrame(tick)
	console.log('[Modrinth Extras] Started snowfall')

	function destroy() {
		cancelAnimationFrame(frame)
		pageObserver.disconnect()
		window.removeEventListener('resize', resize)
		window.removeEventListener('scroll', onScroll, { capture: true })
		window.removeEventListener('pointermove', onPointerMove)
		window.removeEventListener('pointerdown', onPointerDown, { capture: true })
		document.documentElement.removeEventListener('pointerleave', onPointerLeave)
		ctx.clearRect(0, 0, width, height)
		layer.remove()
		for (const stickyLayer of stickyLayers.values()) stickyLayer.remove()
		finish?.()
		finish = null
	}

	function stop(): Promise<void> {
		stopping = true
		return new Promise((resolve) => {
			finish = resolve
		})
	}

	return { stop, destroy }
}
