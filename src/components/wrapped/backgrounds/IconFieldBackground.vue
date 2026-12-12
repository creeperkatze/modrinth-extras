<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<div
			v-for="item in items"
			:key="item.id"
			class="wrapped-drift absolute top-0 h-full"
			:class="`wrapped-drift-${motion}`"
			:style="{
				left: `${item.left}%`,
				animationDuration: `${item.duration}s`,
				animationDelay: `-${item.delay}s`,
				'--wrapped-rest': `${item.top}%`,
			}"
		>
			<div
				class="wrapped-drift-item absolute bottom-full"
				:style="{
					width: `${item.size}rem`,
					height: `${item.size}rem`,
					opacity: item.opacity,
					animationDuration: `${item.duration / 3}s`,
					'--wrapped-tilt': `${item.tilt}deg`,
				}"
			>
				<img
					v-if="item.image"
					:src="item.image"
					alt=""
					class="size-full rounded-[22%] object-cover"
				/>
				<component
					:is="icon"
					v-else-if="icon"
					class="size-full"
					:style="{ color: color ?? 'var(--color-brand)' }"
				/>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import type { Component } from 'vue'

import { seededRandom as random } from '../../../utils/random'

const props = withDefaults(
	defineProps<{
		icon?: Component
		// Project icons to use instead of a single icon
		images?: string[]
		color?: string
		motion?: 'down' | 'up'
		count?: number
	}>(),
	{ icon: undefined, images: () => [], color: undefined, motion: 'down', count: 22 },
)

const usesImages = props.images.length > 0
const count = usesImages ? Math.min(props.count, 16) : props.count

const items = Array.from({ length: count }, (_, id) => ({
	id,
	image: usesImages ? props.images[id % props.images.length] : undefined,
	left: (id / count) * 100 + random(id) * (100 / count) - 2,
	top: 10 + random(id + 100) * 90,
	size: usesImages ? 2.5 + random(id + 200) * 2 : 1.5 + random(id + 200) * 3,
	opacity: usesImages ? 0.18 + random(id + 300) * 0.2 : 0.08 + random(id + 300) * 0.17,
	tilt: -18 + random(id + 400) * 36,
	duration: 12 + random(id + 500) * 12,
	delay: random(id + 600) * 24,
}))
</script>

<style>
.wrapped-drift {
	animation-timing-function: linear;
	animation-iteration-count: infinite;
}

.wrapped-drift-down {
	animation-name: wrapped-drift-down;
}

.wrapped-drift-up {
	animation-name: wrapped-drift-up;
}

.wrapped-drift-item {
	animation: wrapped-sway ease-in-out infinite alternate;
}

@keyframes wrapped-drift-down {
	from {
		transform: translateY(0);
	}
	to {
		transform: translateY(calc(100% + 6rem));
	}
}

@keyframes wrapped-drift-up {
	from {
		transform: translateY(calc(100% + 6rem));
	}
	to {
		transform: translateY(0);
	}
}

@keyframes wrapped-sway {
	from {
		transform: translateX(-0.75rem) rotate(calc(var(--wrapped-tilt) * -1));
	}
	to {
		transform: translateX(0.75rem) rotate(var(--wrapped-tilt));
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-drift,
	.wrapped-drift-item {
		animation: none;
	}

	.wrapped-drift {
		transform: translateY(var(--wrapped-rest));
	}
}
</style>
