<template>
	<SlideLayout>
		<span class="wrapped-rise text-lg font-semibold text-brand md:text-xl">{{ eyebrow }}</span>
		<div class="wrapped-rise wrapped-stat" style="animation-delay: 150ms">
			<span
				class="wrapped-stat-value block whitespace-nowrap font-extrabold leading-none text-contrast"
				:style="{ '--wrapped-stat-chars': chars }"
			>
				<CountUp v-if="value !== undefined && format" :value="value" :format="format" />
				<slot v-else name="value" />
			</span>
		</div>
		<span
			v-if="caption"
			class="wrapped-rise text-lg leading-snug text-secondary md:text-xl"
			style="animation-delay: 300ms"
		>
			{{ caption }}
		</span>
		<template v-if="$slots.default" #visual>
			<div class="wrapped-rise" style="animation-delay: 450ms">
				<slot />
			</div>
		</template>
	</SlideLayout>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import CountUp from '../CountUp.vue'
import SlideLayout from './SlideLayout.vue'

const props = defineProps<{
	eyebrow: string
	value?: number
	format?: (value: number) => string
	caption?: string
}>()

// The final number is the longest the count up gets, so its length sets the size
const chars = computed(() =>
	props.value !== undefined && props.format ? props.format(props.value).length : 1,
)
</script>

<style>
.wrapped-stat {
	container-type: inline-size;
}

/* Shrinks long numbers to fit the column instead of wrapping them */
.wrapped-stat-value {
	font-size: min(3rem, calc(100cqw / (var(--wrapped-stat-chars) * 0.66)));
}

@media (min-width: 768px) {
	.wrapped-stat-value {
		font-size: min(4.5rem, calc(100cqw / (var(--wrapped-stat-chars) * 0.66)));
	}
}
</style>
