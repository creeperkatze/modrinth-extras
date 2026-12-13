<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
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
				:style="{ animationDelay: `${tile.delay}s` }"
			>
				<template v-if="tile.lit">
					<img
						v-if="tile.image"
						:src="tile.image"
						alt=""
						class="block size-full object-cover"
						loading="lazy"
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

import { waffleOrder } from '../../../features/wrapped/motif'
import { seededRandom as random } from '../../../utils/random'

const props = withDefaults(
	defineProps<{
		// Part of the tiles to light up, from 0 to 1
		share: number
		images?: string[]
		icon?: Component
	}>(),
	{ images: () => [], icon: () => PackageIcon },
)

const COLUMNS = 16
const ROWS = 10
const TOTAL = COLUMNS * ROWS

const tiles = computed(() => {
	const litCount = Math.max(1, Math.round(Math.min(1, props.share) * TOTAL))
	// Spread out so some lit tiles always show around the card
	const order = waffleOrder(TOTAL)
	const rank = new Map(order.map((id, position) => [id, position]))
	const step = Math.min(0.04, 2.4 / litCount)
	return Array.from({ length: TOTAL }, (_, id) => {
		const position = rank.get(id)!
		const lit = position < litCount
		return {
			id,
			lit,
			image: props.images.length ? props.images[position % props.images.length] : undefined,
			delay: lit ? 0.4 + position * step : random(id + 900) * 0.4,
		}
	})
})
</script>

<style>
/* Oversized and tilted like the ticker rows, so no edge shows */
.wrapped-waffle {
	inset: -18%;
	transform: rotate(-6deg);
}

.wrapped-waffle-tile {
	opacity: 0.3;
	animation: wrapped-waffle-in 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.wrapped-waffle-lit {
	opacity: 0.45;
	animation-name: wrapped-waffle-flip;
}

@keyframes wrapped-waffle-in {
	from {
		opacity: 0;
		transform: scale(0.6);
	}
}

@keyframes wrapped-waffle-flip {
	from {
		opacity: 0.3;
		transform: perspective(400px) rotateY(90deg);
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-waffle-tile {
		animation: none;
	}
}
</style>
