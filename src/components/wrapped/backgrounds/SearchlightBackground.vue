<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<div
			v-for="beam in BEAMS"
			:key="beam.left"
			class="wrapped-beam absolute bottom-0"
			:style="{
				left: `${beam.left}%`,
				animationDuration: `${beam.duration}s`,
				animationDelay: `-${beam.delay}s`,
			}"
		/>
	</div>
</template>

<script setup lang="ts">
const BEAMS = [
	{ left: 48, duration: 9, delay: 0 },
	{ left: 88, duration: 11, delay: 4 },
]
</script>

<style>
.wrapped-beam {
	width: 16rem;
	height: 140%;
	translate: -50% 0;
	transform-origin: 50% 100%;
	clip-path: polygon(46% 100%, 54% 100%, 100% 0, 0 0);
	background: linear-gradient(
		to top,
		color-mix(in srgb, var(--color-brand) 35%, transparent),
		transparent 85%
	);
	filter: blur(6px);
	animation: wrapped-beam-sweep ease-in-out infinite alternate;
}

@keyframes wrapped-beam-sweep {
	from {
		rotate: -24deg;
	}
	to {
		rotate: 24deg;
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-beam {
		animation: none;
	}
}
</style>
