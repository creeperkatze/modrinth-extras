<template>
	<svg
		class="wrapped-fade-left absolute top-0 h-full max-md:-left-1/2 max-md:w-[200%] md:left-0 md:w-full"
		:viewBox="`0 0 ${map.width} ${map.height}`"
		preserveAspectRatio="xMidYMid meet"
		aria-hidden="true"
	>
		<path
			v-for="([code, d], index) in map.countries"
			:key="index"
			:d="d"
			class="wrapped-country"
			:style="countryStyle(code)"
		/>
	</svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import worldMap from '../../../assets/data/world.json'
import type { RankedEntry } from '../../../features/wrapped/stats'

const props = defineProps<{ countries: RankedEntry[] }>()

const map = worldMap as { width: number; height: number; countries: [string, string][] }

// Top countries light up, brighter for more downloads
const shares = computed(() => {
	const top = props.countries[0]?.downloads ?? 1
	return new Map(props.countries.map(({ key, downloads }) => [key, downloads / top]))
})

function countryStyle(code: string) {
	const share = shares.value.get(code)
	if (share === undefined) return undefined
	return {
		fill: 'var(--color-brand)',
		fillOpacity: 0.1 + share * 0.3,
		stroke: 'var(--color-brand)',
		strokeOpacity: 0.45,
	}
}
</script>

<style>
.wrapped-country {
	fill: transparent;
	stroke: var(--color-text-tertiary);
	stroke-opacity: 0.16;
	stroke-width: 1.8;
	stroke-linejoin: round;
	vector-effect: non-scaling-stroke;
}
</style>
