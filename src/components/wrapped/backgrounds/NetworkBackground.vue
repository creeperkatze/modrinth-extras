<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<!-- Sized inline, since the site's own svg rule beats our layered styles -->
		<svg
			class="absolute inset-0"
			:viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
			preserveAspectRatio="xMidYMid slice"
			style="width: 100%; height: 100%"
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

const COLUMNS = 10
const ROWS = 6
const CELL = 32
const WIDTH = COLUMNS * CELL
const HEIGHT = ROWS * CELL
const NEIGHBORS = 2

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

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// One node per grid cell, nudged around so the grid doesn't show
const NODES: Point[] = Array.from({ length: COLUMNS * ROWS }, (_, id) => ({
	id,
	x: ((id % COLUMNS) + 0.2 + next() * 0.6) * CELL,
	y: (Math.floor(id / COLUMNS) + 0.2 + next() * 0.6) * CELL,
	size: 1.6 + next() * 1.4,
}))

const EDGES = (() => {
	const seen = new Set<string>()
	const edges: { id: string; from: Point; to: Point; delay: number }[] = []
	for (const node of NODES) {
		const nearest = NODES.filter((other) => other !== node)
			.sort((a, b) => distance(node, a) - distance(node, b))
			.slice(0, NEIGHBORS)
		for (const other of nearest) {
			const id = [node.id, other.id].sort().join('-')
			if (seen.has(id)) continue
			seen.add(id)
			edges.push({ id, from: node, to: other, delay: next() * 6 })
		}
	}
	return edges
})()
</script>

<style>
.wrapped-network-edge {
	stroke: color-mix(in srgb, var(--color-text-secondary) 18%, transparent);
	stroke-width: 1;
	animation: wrapped-network-scan 6s ease-in-out infinite;
}

.wrapped-network-node {
	fill: color-mix(in srgb, var(--color-text-secondary) 45%, var(--surface-3));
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

@media (prefers-reduced-motion: reduce) {
	.wrapped-network-edge {
		animation: none;
	}
}
</style>
