<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<svg
			class="absolute inset-0 h-full w-full"
			viewBox="0 0 160 100"
			preserveAspectRatio="xMidYMax slice"
		>
			<rect width="160" height="100" fill="var(--color-brand)" :fill-opacity="daylight * 0.07" />
			<rect
				v-for="star in STARS"
				:key="star.id"
				:x="star.x"
				:y="star.y"
				:width="star.size"
				:height="star.size"
				fill="var(--color-text-primary)"
				:fill-opacity="(1 - daylight) * star.opacity"
			/>
			<g :transform="`rotate(${angle} ${CENTER_X} ${CENTER_Y})`">
				<rect
					:x="CENTER_X - RADIUS - 7"
					:y="CENTER_Y - 7"
					width="14"
					height="14"
					rx="1.5"
					class="wrapped-sun"
				/>
				<rect
					:x="CENTER_X + RADIUS - 5"
					:y="CENTER_Y - 5"
					width="10"
					height="10"
					rx="1"
					class="wrapped-moon"
				/>
			</g>
		</svg>
		<div
			v-if="days >= 1"
			class="wrapped-day-counter absolute right-6 top-4 text-5xl font-black leading-none md:text-7xl"
		>
			{{ formatMessage(messages.day, { day: formatNumber(shownDay) }) }}
		</div>
	</div>
</template>

<script setup lang="ts">
import { defineMessages, useFormatNumber, useVIntl } from '@modrinth/ui'
import { computed, onMounted, onUnmounted, ref } from 'vue'

import { prefersReducedMotion } from '../../../utils/dom'
import { seededRandom as random } from '../../../utils/random'

const props = defineProps<{ hours: number }>()

const { formatMessage } = useVIntl()
const formatNumber = useFormatNumber()

const messages = defineMessages({
	day: { id: 'wrapped.playtime.day', defaultMessage: 'Day {day}' },
})

const CENTER_X = 112
// Below the bottom edge, so the sun and moon set out of sight
const CENTER_Y = 108
const RADIUS = 62
// Where the sun rests once the time-lapse is over, high in the sky
const END_ANGLE = 110
const RAMP_MS = 4500
// More spins than this just flicker, the counter still reaches the real number
const MAX_SPINS = 24
const SLOW_DAY_MS = 30_000

const STARS = Array.from({ length: 34 }, (_, id) => ({
	id,
	x: random(id + 10) * 160,
	y: random(id + 20) * 70,
	size: 0.6 + random(id + 30) * 0.8,
	opacity: 0.25 + random(id + 40) * 0.4,
}))

const days = Math.floor(props.hours / 24)
const spins = Math.min(days, MAX_SPINS)

const angle = ref(END_ANGLE - spins * 360)
const shownDay = ref(0)
let frame = 0

// Sun high means 1, sun below the horizon means 0
const daylight = computed(() => {
	const sun = Math.sin((angle.value * Math.PI) / 180)
	return Math.min(1, Math.max(0, sun * 1.6 + 0.3))
})

onMounted(() => {
	if (prefersReducedMotion()) {
		angle.value = END_ANGLE
		shownDay.value = days
		return
	}
	const start = performance.now()
	const tick = (now: number) => {
		const elapsed = now - start
		if (elapsed < RAMP_MS) {
			const eased = 1 - (1 - elapsed / RAMP_MS) ** 3
			angle.value = END_ANGLE - (1 - eased) * spins * 360
			shownDay.value = Math.round(eased * days)
		} else {
			angle.value = END_ANGLE + ((elapsed - RAMP_MS) / SLOW_DAY_MS) * 360
			shownDay.value = days
		}
		frame = requestAnimationFrame(tick)
	}
	frame = requestAnimationFrame(tick)
})

onUnmounted(() => cancelAnimationFrame(frame))
</script>

<style>
.wrapped-sun {
	fill: var(--color-brand);
}

.wrapped-moon {
	fill: var(--color-text-secondary);
}

.wrapped-day-counter {
	color: transparent;
	-webkit-text-stroke: 1.5px color-mix(in srgb, var(--color-brand) 45%, transparent);
	font-variant-numeric: tabular-nums;
}
</style>
