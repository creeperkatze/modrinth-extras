<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<!-- Sized inline, since the site's own svg rule beats our layered styles -->
		<svg
			class="absolute"
			viewBox="0 0 200 200"
			style="right: 4%; top: 50%; height: 92%; width: auto; aspect-ratio: 1; translate: 0 -50%"
		>
			<line
				v-for="edge in EDGES"
				:key="edge.id"
				:x1="edge.from.x"
				:y1="edge.from.y"
				:x2="edge.to.x"
				:y2="edge.to.y"
				class="wrapped-network-edge"
				:style="{ animationDelay: `${edge.delay}s` }"
			/>
			<circle
				v-for="node in NODES"
				:key="node.id"
				:cx="node.x"
				:cy="node.y"
				:r="node.size"
				class="wrapped-network-node"
			/>

			<line :x1="YOU.x" :y1="YOU.y" :x2="TWIN.x" :y2="TWIN.y" class="wrapped-network-link" />
			<!-- One signal each way, since the match goes both ways -->
			<circle
				v-for="signal in SIGNALS"
				:key="signal.id"
				:cx="signal.from.x"
				:cy="signal.from.y"
				r="2.5"
				class="wrapped-network-signal"
				:style="{
					'--dx': `${signal.to.x - signal.from.x}px`,
					'--dy': `${signal.to.y - signal.from.y}px`,
					animationDuration: `${SIGNAL_TRAVEL}s`,
					animationDelay: `${signal.delay}s`,
				}"
			/>
			<template v-for="node in [YOU, TWIN]" :key="node.id">
				<circle :cx="node.x" :cy="node.y" r="6" class="wrapped-network-ripple" />
				<circle :cx="node.x" :cy="node.y" r="6" class="wrapped-network-twin" />
			</template>
		</svg>
	</div>
</template>

<script setup lang="ts">
interface Point {
	id: number
	x: number
	y: number
	size: number
}

const GRID = 6
const CELL = 200 / GRID
const NEIGHBORS = 2
// Seconds for the signal to cross the link
const SIGNAL_TRAVEL = 2.4
// Grey nodes keep this far from the twins, so the green pair stands out
const TWIN_SPACE = 22

// Seeded, so the network looks the same every time
function random(seed: number): () => number {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

const next = random(7)
const YOU: Point = { id: -1, x: 76, y: 92, size: 6 }
const TWIN: Point = { id: -2, x: 128, y: 112, size: 6 }

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// One node per grid cell, nudged around so the grid doesn't show
const NODES: Point[] = Array.from({ length: GRID * GRID }, (_, id) => ({
	id,
	x: ((id % GRID) + 0.2 + next() * 0.6) * CELL,
	y: (Math.floor(id / GRID) + 0.2 + next() * 0.6) * CELL,
	size: 1.6 + next() * 1.4,
})).filter((node) => distance(node, YOU) > TWIN_SPACE && distance(node, TWIN) > TWIN_SPACE)

const EDGES = (() => {
	const all = [...NODES, YOU, TWIN]
	const seen = new Set<string>()
	const edges: { id: string; from: Point; to: Point; delay: number }[] = []
	for (const node of all) {
		const nearest = all
			.filter((other) => other !== node)
			.sort((a, b) => distance(node, a) - distance(node, b))
			.slice(0, NEIGHBORS)
		for (const other of nearest) {
			const id = [node.id, other.id].sort().join('-')
			if (seen.has(id) || (node.id < 0 && other.id < 0)) continue
			seen.add(id)
			edges.push({ id, from: node, to: other, delay: next() * 6 })
		}
	}
	return edges
})()

const SIGNALS = [
	{ id: 'out', from: YOU, to: TWIN, delay: 0 },
	{ id: 'back', from: TWIN, to: YOU, delay: SIGNAL_TRAVEL / 2 },
]
</script>

<style>
.wrapped-network-edge {
	stroke: color-mix(in srgb, var(--color-text-secondary) 18%, transparent);
	stroke-width: 1;
	animation: wrapped-network-scan 6s ease-in-out infinite;
}

.wrapped-network-node {
	fill: color-mix(in srgb, var(--color-text-secondary) 45%, transparent);
}

.wrapped-network-link {
	stroke: color-mix(in srgb, var(--color-brand) 70%, transparent);
	stroke-width: 2.5;
	stroke-linecap: round;
}

.wrapped-network-twin {
	fill: var(--color-brand);
}

.wrapped-network-ripple {
	fill: none;
	stroke: var(--color-brand);
	stroke-width: 1.5;
	transform-box: fill-box;
	transform-origin: center;
	animation: wrapped-network-ripple 2.4s ease-out infinite;
}

.wrapped-network-signal {
	fill: var(--color-brand);
	opacity: 0;
	animation: wrapped-network-signal ease-in-out infinite;
}

/* Edges light up now and then, like the search going through everyone */
@keyframes wrapped-network-scan {
	0%,
	12%,
	100% {
		stroke: color-mix(in srgb, var(--color-text-secondary) 18%, transparent);
	}
	6% {
		stroke: color-mix(in srgb, var(--color-text-secondary) 55%, transparent);
	}
}

@keyframes wrapped-network-ripple {
	from {
		transform: scale(1);
		opacity: 0.8;
	}
	to {
		transform: scale(2.6);
		opacity: 0;
	}
}

@keyframes wrapped-network-signal {
	0% {
		transform: translate(0, 0);
		opacity: 0;
	}
	15% {
		opacity: 1;
	}
	85% {
		opacity: 1;
	}
	100% {
		transform: translate(var(--dx), var(--dy));
		opacity: 0;
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-network-edge,
	.wrapped-network-ripple,
	.wrapped-network-signal {
		animation: none;
	}
}
</style>
