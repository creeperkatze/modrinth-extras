<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<svg
			class="absolute inset-0 h-full w-full"
			viewBox="0 0 160 100"
			preserveAspectRatio="xMidYMax slice"
		>
			<defs>
				<linearGradient :id="`${skyId}-day`" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stop-color="var(--color-brand)" stop-opacity="0" />
					<stop offset="1" stop-color="var(--color-brand)" stop-opacity="0.16" />
				</linearGradient>
			</defs>

			<rect width="160" height="100" :fill="`url(#${skyId}-day)`" :opacity="daylight" />
			<rect width="160" height="100" fill="black" :opacity="(1 - daylight) * 0.3" />

			<g :opacity="1 - daylight">
				<circle
					v-for="star in STARS"
					:key="star.id"
					class="wrapped-star"
					:cx="star.x"
					:cy="star.y"
					:r="star.size"
					:style="{ animationDelay: `${star.delay}s`, animationDuration: `${star.duration}s` }"
				/>
			</g>

			<g :opacity="daylight * 0.5">
				<g
					v-for="cloud in CLOUDS"
					:key="cloud.id"
					class="wrapped-cloud"
					:style="{ animationDuration: `${cloud.duration}s`, animationDelay: `-${cloud.delay}s` }"
				>
					<g :transform="`translate(0 ${cloud.y}) scale(${cloud.scale})`">
						<rect x="0" y="2" width="16" height="4" rx="2" />
						<rect x="3" y="0" width="8" height="4" rx="2" />
					</g>
				</g>
			</g>

			<g :transform="`translate(${sun.x} ${sun.y})`" class="wrapped-sun">
				<circle r="4.5" />
				<line v-for="ray in 8" :key="ray" y1="-6.5" y2="-9" :transform="`rotate(${ray * 45})`" />
			</g>
			<path
				:transform="`translate(${moon.x} ${moon.y})`"
				d="M 0 -6 A 6 6 0 0 0 0 6 A 3 6 0 0 1 0 -6 Z"
				class="wrapped-moon"
			/>
		</svg>
	</div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useId } from 'vue'

import { prefersReducedMotion } from '../../../utils/dom'
import { seededRandom as random } from '../../../utils/random'

const skyId = `wrapped-sky-${useId()}`

const CENTER_X = 112
// Below the bottom edge, so the sun and moon set out of sight
const CENTER_Y = 112
const RADIUS = 82
// Just before sunrise, so the slide opens with the sun coming up
const START_ANGLE = -12
// Where the sun sits with reduced motion, high in the sky
const STILL_ANGLE = 115
const DAY_MS = 12_000

const STARS = Array.from({ length: 40 }, (_, id) => ({
	id,
	x: random(id + 10) * 160,
	y: random(id + 20) * 75,
	size: 0.25 + random(id + 30) * 0.45,
	delay: random(id + 40) * 4,
	duration: 2.5 + random(id + 50) * 3,
}))

const CLOUDS = Array.from({ length: 4 }, (_, id) => ({
	id,
	y: 8 + random(id + 60) * 40,
	scale: 0.8 + random(id + 70) * 0.9,
	duration: 70 + random(id + 80) * 50,
	delay: random(id + 90) * 120,
}))

const angle = ref(START_ANGLE)
let frame = 0

const radians = computed(() => (angle.value * Math.PI) / 180)

// The sun and moon sit on opposite sides of the same arc and stay upright
const sun = computed(() => ({
	x: CENTER_X - Math.cos(radians.value) * RADIUS,
	y: CENTER_Y - Math.sin(radians.value) * RADIUS,
}))
const moon = computed(() => ({
	x: CENTER_X + Math.cos(radians.value) * RADIUS,
	y: CENTER_Y + Math.sin(radians.value) * RADIUS,
}))

// Sun high means 1, sun below the horizon means 0
const daylight = computed(() => Math.min(1, Math.max(0, Math.sin(radians.value) * 2 + 0.2)))

onMounted(() => {
	if (prefersReducedMotion()) {
		angle.value = STILL_ANGLE
		return
	}
	const start = performance.now()
	const tick = (now: number) => {
		angle.value = START_ANGLE + ((now - start) / DAY_MS) * 360
		frame = requestAnimationFrame(tick)
	}
	frame = requestAnimationFrame(tick)
})

onUnmounted(() => cancelAnimationFrame(frame))
</script>

<style>
.wrapped-sun {
	fill: var(--color-yellow);
	stroke: var(--color-yellow);
	stroke-width: 1.3;
	stroke-linecap: round;
}

.wrapped-moon {
	fill: var(--color-text-secondary);
}

.wrapped-star {
	fill: var(--color-text-primary);
	animation: wrapped-twinkle ease-in-out infinite alternate;
}

.wrapped-cloud {
	fill: var(--color-text-tertiary);
	animation: wrapped-cloud-drift linear infinite;
}

@keyframes wrapped-twinkle {
	from {
		opacity: 0.15;
	}
	to {
		opacity: 0.7;
	}
}

/* From past the right edge to past the left one, in viewBox units */
@keyframes wrapped-cloud-drift {
	from {
		transform: translateX(165px);
	}
	to {
		transform: translateX(-35px);
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-star,
	.wrapped-cloud {
		animation: none;
	}

	.wrapped-cloud {
		transform: translateX(80px);
	}
}
</style>
