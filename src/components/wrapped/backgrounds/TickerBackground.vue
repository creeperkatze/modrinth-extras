<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<div class="wrapped-tilt flex h-full flex-col justify-around">
			<div
				v-for="row in rows"
				:key="row.id"
				class="wrapped-ticker flex w-max"
				:data-strong="strong || undefined"
				:class="row.reverse ? 'wrapped-ticker-reverse' : ''"
				:style="{ animationDuration: `${row.duration}s` }"
			>
				<span
					v-for="(item, index) in row.items"
					:key="index"
					class="wrapped-ticker-item px-6 text-7xl font-black leading-none md:text-8xl"
					:class="{ 'wrapped-ticker-highlight': item === highlight }"
				>
					{{ item }}
				</span>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
	items: string[]
	highlight?: string
	// Stands out more, for slides where the text is the whole point
	strong?: boolean
}>()

const ROWS = 4

const rows = computed(() => {
	// Enough items to cover the slide, then doubled so the loop is seamless
	const base = [...props.items]
	const length = () => base.reduce((sum, item) => sum + item.length + 2, 0)
	while (length() < 60) base.push(...props.items)
	// Timed by length, so long words scroll as slowly as short ones
	const seconds = length() * 0.85
	return Array.from({ length: ROWS }, (_, id) => {
		const shift = (id * 3) % base.length
		const row = [...base.slice(shift), ...base.slice(0, shift)]
		return {
			id,
			reverse: id % 2 === 1,
			duration: Math.round(seconds * (1 + id * 0.25)),
			items: [...row, ...row],
		}
	})
})
</script>

<style>
/* Tilted like the rows on the share card */
.wrapped-tilt {
	transform: rotate(-6deg) scale(1.25);
}

.wrapped-ticker {
	animation: wrapped-ticker linear infinite;
}

.wrapped-ticker-reverse {
	animation-direction: reverse;
}

.wrapped-ticker-item {
	color: transparent;
	-webkit-text-stroke: 1.5px color-mix(in srgb, var(--color-brand) 35%, transparent);
}

[data-strong] .wrapped-ticker-item {
	color: color-mix(in srgb, var(--color-brand) 5%, transparent);
	-webkit-text-stroke-color: color-mix(in srgb, var(--color-brand) 60%, transparent);
}

.wrapped-ticker-highlight {
	color: color-mix(in srgb, var(--color-brand) 14%, transparent);
	-webkit-text-stroke-color: color-mix(in srgb, var(--color-brand) 55%, transparent);
}

@keyframes wrapped-ticker {
	to {
		transform: translateX(-50%);
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-ticker {
		animation: none;
	}
}
</style>
