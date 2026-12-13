<template>
	<div class="absolute inset-0 overflow-hidden" aria-hidden="true">
		<div
			class="wrapped-download-rows absolute flex flex-col justify-around"
			style="left: 55%; right: 8%; top: 14%; bottom: 14%"
		>
			<div
				v-for="row in ROWS"
				:key="row.id"
				class="wrapped-download-track flex h-3 overflow-hidden rounded-full"
				:style="{ width: `${row.width}%`, marginLeft: `${row.offset}%` }"
			>
				<div
					class="wrapped-download-fill rounded-full"
					:style="{
						'--wrapped-progress': `${row.progress}%`,
						animationDuration: `${row.duration}s`,
						animationDelay: `${-row.delay}s`,
					}"
				/>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { seededRandom as random } from '../../../utils/random'

// Started at different points, so the bars never fill in step
const ROWS = Array.from({ length: 9 }, (_, id) => {
	const duration = 4 + random(id + 300) * 5
	const width = 45 + random(id + 310) * 35
	return {
		id,
		width,
		offset: random(id + 340) * (100 - width),
		duration,
		delay: random(id + 320) * duration,
		progress: 20 + random(id + 330) * 70,
	}
})
</script>

<style>
.wrapped-download-rows {
	opacity: 0.7;
}

/* The same look as the progress bar from @modrinth/ui */
.wrapped-download-track {
	background-color: var(--color-brand-highlight);
}

.wrapped-download-fill {
	position: relative;
	background-color: var(--color-brand);
	animation: wrapped-download-fill cubic-bezier(0.3, 0.6, 0.4, 1) infinite;
}

.wrapped-download-fill::after {
	content: '';
	position: absolute;
	inset: 0;
	padding: 2px;
	border-radius: inherit;
	background: linear-gradient(to bottom, rgba(255, 255, 255, 0.3), transparent);
	mask:
		linear-gradient(#fff 0 0) content-box,
		linear-gradient(#fff 0 0);
	mask-composite: exclude;
	pointer-events: none;
}

/* Fills up, holds for a moment, then fades out and starts over */
@keyframes wrapped-download-fill {
	0% {
		width: 0;
		opacity: 1;
	}
	75%,
	90% {
		width: 100%;
		opacity: 1;
	}
	100% {
		width: 100%;
		opacity: 0;
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-download-fill {
		animation: none;
		width: var(--wrapped-progress);
	}
}
</style>
