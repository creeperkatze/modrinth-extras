<template>
	<div class="absolute inset-0 overflow-hidden" aria-hidden="true">
		<div class="wrapped-fade-left absolute inset-0">
			<div class="wrapped-rays absolute" />
		</div>
		<div v-if="layer" class="wrapped-archetype-layer absolute inset-0">
			<component :is="layer.component" v-bind="layer.props" />
		</div>
	</div>
</template>

<script setup lang="ts">
import { type Component, computed, markRaw } from 'vue'

import { type ArchetypeMotif, archetypeMotif } from '../../../features/wrapped/motif'
import type { WrappedStats } from '../../../features/wrapped/stats'
import BlockPileBackground from './BlockPileBackground.vue'
import OrbitBackground from './OrbitBackground.vue'
import QuiltBackground from './QuiltBackground.vue'
import SearchlightBackground from './SearchlightBackground.vue'
import WaffleBackground from './WaffleBackground.vue'
import WorldMapBackground from './WorldMapBackground.vue'

const props = defineProps<{ stats: WrappedStats; avatarUrl: string | null }>()

const MOTIF_COMPONENTS: Record<ArchetypeMotif['kind'], Component> = {
	orbit: markRaw(OrbitBackground),
	searchlight: markRaw(SearchlightBackground),
	waffle: markRaw(WaffleBackground),
	map: markRaw(WorldMapBackground),
	quilt: markRaw(QuiltBackground),
	blocks: markRaw(BlockPileBackground),
}

// Each archetype gets the picture that explains it, under the rays
const layer = computed(() => {
	const motif = archetypeMotif(props.stats, props.avatarUrl)
	if (!motif) return null
	const { kind, ...motifProps } = motif
	return { component: MOTIF_COMPONENTS[kind], props: motifProps }
})
</script>

<style>
/* Centred behind the illustration */
.wrapped-rays {
	left: 72%;
	top: 50%;
	width: 1800px;
	height: 1800px;
	translate: -50% -50%;
	background: repeating-conic-gradient(
		color-mix(in srgb, var(--color-brand) 14%, transparent) 0deg 7deg,
		transparent 7deg 20deg
	);
	-webkit-mask-image: radial-gradient(circle, black, transparent 45%);
	mask-image: radial-gradient(circle, black, transparent 45%);
	animation: wrapped-rays-spin 90s linear infinite;
}

.wrapped-archetype-layer {
	opacity: 0.65;
}

@keyframes wrapped-rays-spin {
	to {
		rotate: 360deg;
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-rays {
		animation: none;
	}
}
</style>
