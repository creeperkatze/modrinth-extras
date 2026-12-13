<template>
	<div class="wrapped-fade-left absolute inset-0 p-6" aria-hidden="true">
		<div
			class="grid h-full w-full gap-1"
			:style="{
				gridTemplateColumns: `repeat(${HALF_WEEKS}, minmax(0, 1fr))`,
				gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
			}"
		>
			<div
				v-for="cell in cells"
				:key="cell.day"
				class="rounded-[3px]"
				:class="{ 'wrapped-best-day': cell.best }"
				:style="cell.style"
			/>
		</div>
	</div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { DAY_MS } from '../../../utils/time'

const props = defineProps<{ daily: number[]; year: number; bestDate: string | null }>()

// The year is split into two stacked halves, so the grid fills the slide
const HALF_WEEKS = 27

const cells = computed(() => {
	const start = Date.UTC(props.year, 0, 1)
	const offset = new Date(start).getUTCDay()
	const max = Math.max(1, ...props.daily)
	const bestDay = props.bestDate
		? Math.round((Date.parse(`${props.bestDate}T00:00:00Z`) - start) / DAY_MS)
		: -1
	return Array.from({ length: 365 }, (_, day) => {
		const week = Math.floor((day + offset) / 7)
		const weekday = (day + offset) % 7
		const secondHalf = week >= HALF_WEEKS
		const value = props.daily[day]
		// A square root keeps quiet days visible next to a big spike
		const level = value ? Math.sqrt(value / max) : 0
		return {
			day,
			best: day === bestDay,
			style: {
				gridColumn: (secondHalf ? week - HALF_WEEKS : week) + 1,
				gridRow: (secondHalf ? weekday + 8 : weekday) + 1,
				backgroundColor: level > 0 ? 'var(--color-brand)' : 'var(--surface-4)',
				opacity: value === undefined ? 0.1 : level > 0 ? 0.1 + level * 0.4 : 0.25,
			},
		}
	})
})
</script>

<style>
.wrapped-best-day {
	opacity: 1 !important;
	animation: wrapped-pulse 2s ease-out infinite;
}

@keyframes wrapped-pulse {
	from {
		box-shadow: 0 0 0 0 color-mix(in srgb, var(--color-brand) 60%, transparent);
	}
	to {
		box-shadow: 0 0 0 8px color-mix(in srgb, var(--color-brand) 0%, transparent);
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-best-day {
		animation: none;
	}
}
</style>
