<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<div
			class="wrapped-tilt flex h-full justify-around"
			:class="vertical ? 'flex-row' : 'flex-col'"
		>
			<div
				v-for="row in rows"
				:key="row.id"
				class="wrapped-ticker"
				:data-strong="strong || undefined"
				:class="[
					vertical ? 'wrapped-ticker-vertical h-max flex-col items-center' : 'w-max',
					row.reverse ? 'wrapped-ticker-reverse' : '',
					!vertical && row.id >= 4 ? 'max-md:flex md:hidden' : 'flex',
				]"
				:style="{ animationDuration: `${row.duration}s` }"
			>
				<span
					v-for="(item, index) in row.items"
					:key="index"
					class="wrapped-ticker-item font-black leading-none max-md:text-6xl md:text-8xl"
					:class="[vertical ? 'py-1' : 'px-6', { 'wrapped-ticker-highlight': item === highlight }]"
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
	// Columns scrolling up and down instead of rows scrolling sideways
	vertical?: boolean
}>()

const rows = computed(() => {
	// Enough items to cover the slide, then doubled so the loop is seamless
	const base = [...props.items]
	// A column stacks whole items, a row lines up their letters
	const length = () =>
		props.vertical ? base.length * 4 : base.reduce((sum, item) => sum + item.length + 2, 0)
	while (length() < 60) base.push(...props.items)
	// Timed by length, so long words scroll as slowly as short ones
	const seconds = length() * 0.85
	return Array.from({ length: 8 }, (_, id) => {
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

.wrapped-ticker-vertical {
	animation-name: wrapped-ticker-vertical;
}

@keyframes wrapped-ticker-vertical {
	to {
		transform: translateY(-50%);
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-ticker {
		animation: none;
	}
}
</style>
