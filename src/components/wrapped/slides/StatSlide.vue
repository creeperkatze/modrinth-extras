<template>
	<SlideLayout>
		<span class="wrapped-rise text-lg font-semibold text-brand md:text-xl">{{ eyebrow }}</span>
		<span
			class="wrapped-rise break-words text-5xl font-extrabold leading-none text-contrast md:text-7xl"
			style="animation-delay: 150ms"
		>
			<CountUp v-if="value !== undefined && format" :value="value" :format="format" />
			<slot v-else name="value" />
		</span>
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
import CountUp from '../CountUp.vue'
import SlideLayout from './SlideLayout.vue'

defineProps<{
	eyebrow: string
	value?: number
	format?: (value: number) => string
	caption?: string
}>()
</script>
