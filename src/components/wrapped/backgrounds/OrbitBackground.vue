<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<div class="wrapped-orbit-center absolute max-md:scale-[0.65]">
			<div
				v-for="ring in rings"
				:key="`line-${ring.id}`"
				class="wrapped-orbit-ring wrapped-orbit-line absolute rounded-full"
				:style="{ width: `${ring.radius * 2}rem`, height: `${ring.radius * 2}rem` }"
			/>
			<!-- A second set of rings turning in step, so every icon sits above every line -->
			<div
				v-for="ring in rings"
				:key="ring.id"
				class="wrapped-orbit-ring absolute rounded-full"
				:class="{ 'wrapped-orbit-reverse': ring.reverse }"
				:style="{
					width: `${ring.radius * 2}rem`,
					height: `${ring.radius * 2}rem`,
					animationDuration: `${ring.duration}s`,
				}"
			>
				<div
					v-for="item in ring.items"
					:key="item.id"
					class="absolute left-1/2 top-1/2"
					:style="{
						transform: `rotate(${item.angle}deg) translateX(${ring.radius}rem) rotate(${-item.angle}deg)`,
					}"
				>
					<div
						class="wrapped-orbit-item"
						:class="ring.reverse ? '' : 'wrapped-orbit-reverse'"
						:style="{ animationDuration: `${ring.duration}s` }"
					>
						<img
							v-if="item.image"
							:src="item.image"
							alt=""
							class="block rounded-[22%] object-cover"
							:style="{ width: `${item.size}rem`, height: `${item.size}rem` }"
						/>
						<component
							:is="icon"
							v-else-if="item.size > 1"
							class="block text-brand"
							:style="{ width: `${item.size}rem`, height: `${item.size}rem` }"
						/>
						<div v-else class="size-2 rounded-full bg-brand" />
					</div>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { PackageIcon } from '@modrinth/assets'
import { type Component, computed } from 'vue'

import { seededRandom as random } from '../../../utils/random'

const props = withDefaults(
	defineProps<{
		// Modpack icons, biggest first, they orbit closest to the middle
		images: string[]
		// Packs without an icon slot become small dots
		count?: number
		icon?: Component
	}>(),
	{ count: 0, icon: () => PackageIcon },
)

// Sizes in rem from the middle out
const RINGS = [
	{ radius: 12, size: 3.25, packs: [0, 1] },
	{ radius: 20, size: 3, packs: [2, 3] },
	{ radius: 28, size: 2.5, packs: [4] },
]
const MAX_DOTS = 24

const rings = computed(() => {
	// Without any modpack icons, empty slots still show the fallback icon
	const packs: (string | undefined)[] = props.images.length
		? props.images
		: [undefined, undefined, undefined]
	const dots = Math.min(MAX_DOTS, Math.max(0, props.count - packs.length))
	return RINGS.map(({ radius, size, packs: indexes }, ring) => {
		const icons = indexes.filter((index) => index < packs.length).map((index) => packs[index])
		// The two outer rings share the dots
		const ringDots = ring === 1 ? Math.floor(dots / 2) : ring === 2 ? Math.ceil(dots / 2) : 0
		const slots = icons.length + ringDots
		const offset = random(ring + 50) * 360
		return {
			id: ring,
			radius,
			reverse: ring % 2 === 1,
			duration: 40 + ring * 20,
			items: Array.from({ length: slots }, (_, slot) => ({
				id: slot,
				angle: offset + (slot / slots) * 360,
				image: icons[slot],
				size: slot < icons.length ? size : 0.5,
			})),
		}
	})
})
</script>

<style>
/* In the middle of the right side, like the other backgrounds */
.wrapped-orbit-center {
	left: 50%;
	top: 50%;
}

@media (min-width: 768px) {
	.wrapped-orbit-center {
		left: 72%;
	}
}

.wrapped-orbit-ring {
	translate: -50% -50%;
	animation: wrapped-orbit-spin linear infinite;
}

/* The lines stand still, only the icons travel along them */
.wrapped-orbit-line {
	border: 2px solid color-mix(in srgb, var(--color-text-secondary) 30%, transparent);
	animation: none;
}

.wrapped-orbit-item {
	translate: -50% -50%;
	animation: wrapped-orbit-spin linear infinite;
}

.wrapped-orbit-reverse {
	animation-direction: reverse;
}

@keyframes wrapped-orbit-spin {
	to {
		rotate: 360deg;
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-orbit-ring,
	.wrapped-orbit-item {
		animation: none;
	}
}
</style>
