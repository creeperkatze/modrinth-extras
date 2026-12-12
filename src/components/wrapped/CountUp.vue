<template>
	<span class="tabular-nums">{{ format(current) }}</span>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

import { prefersReducedMotion } from '../../utils/dom'

const props = withDefaults(
	defineProps<{
		value: number
		format: (value: number) => string
		duration?: number
	}>(),
	{ duration: 1400 },
)

const reducedMotion = prefersReducedMotion()
const current = ref(reducedMotion ? props.value : 0)
let frame = 0

onMounted(() => {
	if (reducedMotion) return
	const start = performance.now()
	const step = (now: number) => {
		const progress = Math.min(1, (now - start) / props.duration)
		const eased = 1 - (1 - progress) ** 3
		current.value = progress === 1 ? props.value : props.value * eased
		if (progress < 1) frame = requestAnimationFrame(step)
	}
	frame = requestAnimationFrame(step)
})

onUnmounted(() => cancelAnimationFrame(frame))
</script>
