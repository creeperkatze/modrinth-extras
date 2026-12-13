<template>
	<svg
		class="wrapped-fade-left absolute inset-0 h-full w-full"
		:viewBox="`0 0 ${PILE_COLUMNS} ${HEIGHT}`"
		preserveAspectRatio="xMidYMax slice"
		aria-hidden="true"
	>
		<rect
			v-for="block in blocks"
			:key="block.id"
			class="wrapped-block"
			:x="block.column + GAP / 2"
			:y="HEIGHT - block.level - 1 + GAP / 2"
			:width="1 - GAP"
			:height="1 - GAP"
			rx="0.12"
			:style="{
				fill: 'var(--color-brand)',
				fillOpacity: block.top ? 0.5 : 0.1 + block.shade * 0.14,
				animationDelay: `${block.delay}s`,
			}"
		/>
	</svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { PILE_COLUMNS, pileBlocks } from '../../../features/wrapped/motif'

const props = defineProps<{ daily: number[] }>()

const HEIGHT = 32
const GAP = 0.14

const blocks = computed(() => pileBlocks(props.daily))
</script>

<style>
.wrapped-block {
	animation: wrapped-block-fall 0.55s cubic-bezier(0.5, 0, 0.75, 0) both;
}

@keyframes wrapped-block-fall {
	from {
		transform: translateY(-34px);
		opacity: 0;
	}
	20% {
		opacity: 1;
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-block {
		animation: none;
	}
}
</style>
