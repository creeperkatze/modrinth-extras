<template>
	<div
		class="wrapped-fade-left absolute inset-0 flex items-center justify-end overflow-hidden pr-6"
		aria-hidden="true"
		style="container-type: inline-size"
	>
		<div class="flex flex-col items-end gap-2">
			<div class="wrapped-stopwatch flex font-black leading-none" :style="{ fontSize }">
				<span
					v-for="(char, index) in chars"
					:key="index"
					class="relative inline-flex justify-center overflow-hidden"
					:class="/\d/.test(char) ? 'w-[0.62em]' : 'w-[0.3em]'"
				>
					<Transition name="wrapped-tick">
						<span :key="char" class="block">{{ char }}</span>
					</Transition>
				</span>
			</div>
			<div class="flex w-full gap-1.5">
				<div
					v-for="tick in 60"
					:key="tick"
					class="wrapped-stopwatch-tick h-3 flex-1 rounded-sm"
					:class="{ 'wrapped-stopwatch-tick-on': tick <= secondHand }"
				/>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

const props = defineProps<{ seconds: number }>()

// Starts at the year's playtime and keeps counting while the slide is open
const elapsed = ref(Math.floor(props.seconds))
let timer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
	timer = setInterval(() => elapsed.value++, 1000)
})

onUnmounted(() => clearInterval(timer))

const secondHand = computed(() => elapsed.value % 60)

const chars = computed(() => {
	const hours = Math.floor(elapsed.value / 3600)
	const minutes = Math.floor(elapsed.value / 60) % 60
	const pad = (value: number) => String(value).padStart(2, '0')
	return [...`${hours}:${pad(minutes)}:${pad(secondHand.value)}`]
})

// Long hour counts shrink so the clock still fits
const fontSize = computed(() => `min(9rem, ${Math.round(90 / chars.value.length)}cqw)`)
</script>

<style>
.wrapped-stopwatch {
	color: transparent;
	-webkit-text-stroke: 1.5px color-mix(in srgb, var(--color-brand) 40%, transparent);
	font-variant-numeric: tabular-nums;
}

.wrapped-stopwatch-tick {
	background-color: var(--surface-4);
	opacity: 0.5;
	transition:
		background-color 0.3s ease,
		opacity 0.3s ease;
}

.wrapped-stopwatch-tick-on {
	background-color: var(--color-brand);
	opacity: 0.35;
}

.wrapped-tick-enter-active,
.wrapped-tick-leave-active {
	transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.wrapped-tick-leave-active {
	position: absolute;
}

.wrapped-tick-enter-from {
	transform: translateY(100%);
}

.wrapped-tick-leave-to {
	transform: translateY(-100%);
}
</style>
