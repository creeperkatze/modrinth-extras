<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<!-- Sized inline, since the site's own svg rule beats our layered styles -->
		<svg
			class="absolute"
			:viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
			:style="{
				right: '5%',
				top: '50%',
				height: '86%',
				width: 'auto',
				aspectRatio: `${WIDTH} / ${HEIGHT}`,
				translate: '0 -50%',
			}"
		>
			<rect
				v-for="cell in cells"
				:key="cell.day"
				:x="cell.x"
				:y="cell.y"
				:width="CELL"
				:height="CELL"
				rx="2"
				:style="cell.style"
			/>
			<template v-if="best">
				<rect
					:x="best.x"
					:y="best.y"
					:width="CELL"
					:height="CELL"
					rx="2"
					class="wrapped-heatmap-ripple"
				/>
				<rect
					:x="best.x"
					:y="best.y"
					:width="CELL"
					:height="CELL"
					rx="2"
					class="wrapped-heatmap-best"
				/>
			</template>
		</svg>
	</div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { DAY_MS } from '../../../utils/time'

const props = defineProps<{ daily: number[]; year: number; bestDate: string | null }>()

// Twelve small month calendars, three across and four down
const MONTH_COLUMNS = 3
const CELL = 10
const STEP = 12
const MONTH_WIDTH = 7 * STEP
const MONTH_HEIGHT = 6 * STEP
const MONTH_GAP = 16
const WIDTH = MONTH_COLUMNS * MONTH_WIDTH + (MONTH_COLUMNS - 1) * MONTH_GAP
const HEIGHT = 4 * MONTH_HEIGHT + 3 * MONTH_GAP

const cells = computed(() => {
	const start = Date.UTC(props.year, 0, 1)
	const max = Math.max(1, ...props.daily)
	const days = Math.round((Date.UTC(props.year + 1, 0, 1) - start) / DAY_MS)
	return Array.from({ length: days }, (_, day) => {
		const date = new Date(start + day * DAY_MS)
		const month = date.getUTCMonth()
		const firstWeekday = new Date(Date.UTC(props.year, month, 1)).getUTCDay()
		const slot = date.getUTCDate() - 1 + firstWeekday
		const value = props.daily[day]
		// A square root keeps quiet days visible next to a big spike
		const level = value ? Math.sqrt(value / max) : 0
		return {
			day,
			x: (month % MONTH_COLUMNS) * (MONTH_WIDTH + MONTH_GAP) + (slot % 7) * STEP,
			y:
				Math.floor(month / MONTH_COLUMNS) * (MONTH_HEIGHT + MONTH_GAP) +
				Math.floor(slot / 7) * STEP,
			style: {
				fill: level > 0 ? 'var(--color-brand)' : 'var(--surface-4)',
				// Days still to come are barely there
				opacity: value === undefined ? 0.1 : level > 0 ? 0.15 + level * 0.45 : 0.35,
			},
		}
	})
})

const best = computed(() => {
	if (!props.bestDate) return null
	const day = Math.round(
		(Date.parse(`${props.bestDate}T00:00:00Z`) - Date.UTC(props.year, 0, 1)) / DAY_MS,
	)
	return cells.value[day] ?? null
})
</script>

<style>
.wrapped-heatmap-best {
	fill: var(--color-brand);
}

.wrapped-heatmap-ripple {
	fill: none;
	stroke: var(--color-brand);
	stroke-width: 1.5;
	transform-box: fill-box;
	transform-origin: center;
	animation: wrapped-heatmap-ripple 2s ease-out infinite;
}

@keyframes wrapped-heatmap-ripple {
	from {
		transform: scale(1);
		opacity: 0.8;
	}
	to {
		transform: scale(2.4);
		opacity: 0;
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-heatmap-ripple {
		animation: none;
		opacity: 0;
	}
}
</style>
