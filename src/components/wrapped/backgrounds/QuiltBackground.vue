<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<div
			class="wrapped-quilt absolute grid gap-1.5"
			:style="{ gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` }"
		>
			<div
				v-for="patch in patches"
				:key="patch.id"
				class="wrapped-quilt-patch flex aspect-square items-center justify-center rounded-lg"
				:style="{ '--wrapped-patch': patch.color, animationDelay: `${patch.delay}s` }"
			>
				<component :is="patch.icon" class="size-1/2" />
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { GameIcon, getLoaderIcon } from '@modrinth/assets'
import { computed, markRaw } from 'vue'

import { quiltPatches } from '../../../features/wrapped/motif'
import type { RankedEntry } from '../../../features/wrapped/stats'
import { seededRandom as random } from '../../../utils/random'

const props = defineProps<{ loaders: RankedEntry[] }>()

const COLUMNS = 15
const ROWS = 10

const patches = computed(() =>
	quiltPatches(props.loaders, COLUMNS * ROWS).map((key, id) => ({
		id,
		icon: markRaw(getLoaderIcon(key) ?? GameIcon),
		color: `var(--color-platform-${key}, var(--color-brand))`,
		// Sewn on row by row, with a little wobble
		delay: Math.floor(id / COLUMNS) * 0.12 + random(id + 500) * 0.3,
	})),
)
</script>

<style>
/* Oversized and tilted like the ticker rows, so no edge shows */
.wrapped-quilt {
	inset: -20% -10%;
	transform: rotate(-6deg);
}

.wrapped-quilt-patch {
	color: color-mix(in srgb, var(--wrapped-patch) 55%, transparent);
	background-color: color-mix(in srgb, var(--wrapped-patch) 10%, transparent);
	border: 2px dashed color-mix(in srgb, var(--wrapped-patch) 45%, transparent);
	opacity: 0.7;
	animation: wrapped-quilt-in 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

@keyframes wrapped-quilt-in {
	from {
		opacity: 0;
		transform: scale(0.7) rotate(-8deg);
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-quilt-patch {
		animation: none;
	}
}
</style>
