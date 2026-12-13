<template>
	<div class="wrapped-fade-left absolute inset-x-0 bottom-0 h-3/5" aria-hidden="true">
		<svg class="absolute inset-0 h-full w-full" viewBox="0 0 100 50" preserveAspectRatio="none">
			<defs>
				<linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stop-color="var(--color-brand)" stop-opacity="0.22" />
					<stop offset="1" stop-color="var(--color-brand)" stop-opacity="0" />
				</linearGradient>
			</defs>
			<path
				:d="`${line} L 100 50 L 0 50 Z`"
				:fill="`url(#${gradientId})`"
				class="wrapped-sparkline-area"
			/>
			<path :d="line" pathLength="1" class="wrapped-sparkline" />
		</svg>
	</div>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'

const props = defineProps<{ daily: number[] }>()

const gradientId = `wrapped-sparkline-${useId()}`

// Weekly totals, since single days are too jumpy to read as a shape
const weeks = computed(() =>
	Array.from({ length: Math.ceil(props.daily.length / 7) }, (_, week) =>
		props.daily.slice(week * 7, week * 7 + 7).reduce((sum, value) => sum + value, 0),
	),
)

// Curves through the midpoints between weeks
const line = computed(() => {
	const values = weeks.value
	if (values.length < 2) return 'M 0 48 L 100 48'
	const max = Math.max(1, ...values)
	const points = values.map((value, index) => ({
		x: (index / (values.length - 1)) * 100,
		y: 48 - (value / max) * 40,
	}))
	let path = `M ${points[0]!.x} ${points[0]!.y}`
	for (let index = 1; index < points.length; index++) {
		const previous = points[index - 1]!
		const point = points[index]!
		path += ` Q ${previous.x} ${previous.y} ${(previous.x + point.x) / 2} ${(previous.y + point.y) / 2}`
	}
	const end = points.at(-1)!
	return `${path} L ${end.x} ${end.y}`
})
</script>

<style>
.wrapped-sparkline {
	fill: none;
	stroke: var(--color-brand);
	stroke-opacity: 0.6;
	/* In viewBox units, since a non-scaling stroke breaks the dash animation */
	stroke-width: 0.3;
	stroke-linejoin: round;
	stroke-dasharray: 1;
	animation: wrapped-sparkline-draw 2.4s cubic-bezier(0.4, 0, 0.2, 1) 0.3s both;
}

.wrapped-sparkline-area {
	animation: wrapped-sparkline-fade 1s ease 1.8s both;
}

@keyframes wrapped-sparkline-draw {
	from {
		stroke-dashoffset: 1;
	}
}

@keyframes wrapped-sparkline-fade {
	from {
		opacity: 0;
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-sparkline,
	.wrapped-sparkline-area {
		animation: none;
	}
}
</style>
