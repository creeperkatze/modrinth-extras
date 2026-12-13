<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<!-- Sized inline, since the site's own svg rule beats our layered styles -->
		<svg
			class="absolute"
			viewBox="0 0 200 200"
			style="right: 6%; top: 50%; height: 88%; width: auto; aspect-ratio: 1; translate: 0 -50%"
		>
			<circle cx="100" cy="100" r="94" class="wrapped-clock-face" />
			<line
				v-for="tick in TICKS"
				:key="tick.id"
				x1="100"
				:y1="tick.hour ? 14 : 12"
				x2="100"
				:y2="tick.hour ? 28 : 18"
				:transform="`rotate(${tick.id * 6} 100 100)`"
				:class="tick.hour ? 'wrapped-clock-hour-tick' : 'wrapped-clock-minute-tick'"
			/>
			<line
				x1="100"
				y1="112"
				x2="100"
				y2="56"
				class="wrapped-clock-hand wrapped-clock-hour"
				:style="hand(HOUR_START, HOUR_TURN)"
			/>
			<line
				x1="100"
				y1="116"
				x2="100"
				y2="30"
				class="wrapped-clock-hand wrapped-clock-minute"
				:style="hand(MINUTE_START, MINUTE_TURN)"
			/>
			<circle cx="100" cy="100" r="6" class="wrapped-clock-cap" />
		</svg>
	</div>
</template>

<script setup lang="ts">
// Seconds for one full turn, so an hour goes by in a few seconds
const MINUTE_TURN = 3
const HOUR_TURN = MINUTE_TURN * 12
// Ten past ten, the classic clock face pose
const HOUR_START = 305
const MINUTE_START = 60

const TICKS = Array.from({ length: 60 }, (_, id) => ({ id, hour: id % 5 === 0 }))

// A negative delay starts the turn part of the way in, so the hands open at the start angle
function hand(start: number, turn: number) {
	return { animationDuration: `${turn}s`, animationDelay: `${-(start / 360) * turn}s` }
}
</script>

<style>
.wrapped-clock-face {
	fill: color-mix(in srgb, var(--color-text-secondary) 4%, transparent);
	stroke: color-mix(in srgb, var(--color-text-secondary) 30%, transparent);
	stroke-width: 2;
}

.wrapped-clock-minute-tick {
	stroke: color-mix(in srgb, var(--color-text-secondary) 25%, transparent);
	stroke-width: 1;
	stroke-linecap: round;
}

.wrapped-clock-hour-tick {
	stroke: color-mix(in srgb, var(--color-text-secondary) 50%, transparent);
	stroke-width: 3;
	stroke-linecap: round;
}

.wrapped-clock-hand {
	stroke-linecap: round;
	transform-origin: 100px 100px;
	animation: wrapped-clock-turn linear infinite;
}

.wrapped-clock-hour {
	stroke: color-mix(in srgb, var(--color-brand) 60%, transparent);
	stroke-width: 6;
}

.wrapped-clock-minute {
	stroke: color-mix(in srgb, var(--color-brand) 80%, transparent);
	stroke-width: 3.5;
}

.wrapped-clock-cap {
	fill: var(--color-brand);
}

@keyframes wrapped-clock-turn {
	to {
		transform: rotate(360deg);
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-clock-hand {
		animation-play-state: paused;
	}
}
</style>
