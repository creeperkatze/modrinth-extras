<template>
	<div
		class="wrapped-fade-edge wrapped-waffle-frame absolute inset-0 overflow-hidden md:left-[40%]"
		aria-hidden="true"
	>
		<div
			class="wrapped-waffle absolute grid gap-2"
			:style="{
				gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))`,
				gridTemplateRows: `repeat(${ROWS}, minmax(0, 1fr))`,
			}"
		>
			<div
				v-for="tile in tiles"
				:key="tile.id"
				class="wrapped-waffle-tile overflow-hidden rounded-xl"
				:class="tile.lit ? 'wrapped-waffle-lit' : 'bg-surface-4'"
				:style="tile.lit ? { animationDelay: `${tile.delay}s` } : undefined"
			>
				<template v-if="tile.lit">
					<div
						v-if="tile.group"
						class="wrapped-waffle-group flex size-full items-center justify-center"
						:style="{ '--wrapped-tile': tile.group.color }"
					>
						<component :is="tile.group.icon" style="width: 65%; height: 65%" />
					</div>
					<img
						v-else-if="tile.image"
						:src="tile.image"
						alt=""
						class="block size-full object-cover"
						decoding="async"
					/>
					<component :is="icon" v-else class="size-full p-2 text-brand" />
				</template>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { PackageIcon } from '@modrinth/assets'
import { type Component, computed } from 'vue'

import { seededRandom as random } from '../../../utils/random'

interface WaffleGroup {
	icon: Component
	color: string
	// Share of the lit tiles, relative to the other groups
	weight: number
}

const props = withDefaults(
	defineProps<{
		// Part of the tiles to light up, from 0 to 1
		share?: number
		images?: string[]
		// Splits the lit tiles between several icons instead
		groups?: WaffleGroup[]
		icon?: Component
	}>(),
	{ share: 1, images: () => [], groups: () => [], icon: () => PackageIcon },
)

const COLUMNS = 10
const ROWS = 10
const TOTAL = COLUMNS * ROWS

// One group per lit tile, each getting tiles for its weight, rounded so they add up
function groupTiles(groups: WaffleGroup[], count: number): WaffleGroup[] {
	const sum = groups.reduce((total, { weight }) => total + weight, 0)
	if (!sum) return []
	const exact = groups.map(({ weight }) => (weight / sum) * count)
	const counts = exact.map(Math.floor)
	const byRemainder = exact
		.map((value, index) => ({ index, remainder: value - Math.floor(value) }))
		.sort((a, b) => b.remainder - a.remainder)
	let left = count - counts.reduce((total, value) => total + value, 0)
	for (const { index } of byRemainder) {
		if (left-- <= 0) break
		counts[index]!++
	}
	return counts.flatMap((value, index) => Array.from({ length: value }, () => groups[index]!))
}

const tiles = computed(() => {
	const litCount = Math.max(1, Math.round(Math.min(1, props.share) * TOTAL))
	// Spread out so some lit tiles always show around the card
	const order = Array.from({ length: TOTAL }, (_, id) => id).sort(
		(a, b) => random(a + 700) - random(b + 700),
	)
	const rank = new Map(order.map((id, position) => [id, position]))
	// Lit tiles are spread out at random, so groups in order still end up mixed
	const groups = groupTiles(props.groups, litCount)
	const step = Math.min(0.04, 2.4 / litCount)
	return Array.from({ length: TOTAL }, (_, id) => {
		const position = rank.get(id)!
		const lit = position < litCount
		return {
			id,
			lit,
			group: groups[position],
			image: props.images.length ? props.images[position % props.images.length] : undefined,
			delay: 0.4 + position * step,
		}
	})
})
</script>

<style>
/* Sized from the frame's longer side, so the tiles stay square in any shape */
.wrapped-waffle-frame {
	container-type: size;
}

/* Oversized and tilted like the ticker rows, so no edge shows */
.wrapped-waffle {
	left: 50%;
	top: 50%;
	width: 136cqmax;
	height: 136cqmax;
	translate: -50% -50%;
	transform: rotate(-6deg);
	contain: layout paint;
	/* The grey tiles fade in as one, so only the lit ones animate on their own */
	animation: wrapped-waffle-in 0.5s ease-out both;
}

/* The same outline Modrinth draws around project icons */
.wrapped-waffle-tile {
	opacity: 0.3;
	outline: 1px solid var(--color-avatar-outline);
	outline-offset: -1px;
}

.wrapped-waffle-lit {
	opacity: 0.45;
	animation: wrapped-waffle-flip 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.wrapped-waffle-group {
	color: var(--wrapped-tile);
	background-color: color-mix(in srgb, var(--wrapped-tile) 18%, transparent);
}

@keyframes wrapped-waffle-in {
	from {
		opacity: 0;
	}
}

/* Squeezed flat instead of turned in 3D, which looks the same and draws much faster */
@keyframes wrapped-waffle-flip {
	from {
		opacity: 0.3;
		transform: scaleX(0);
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-waffle,
	.wrapped-waffle-lit {
		animation: none;
	}
}
</style>
