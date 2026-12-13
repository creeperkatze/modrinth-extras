<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<div class="wrapped-orbit-center absolute">
			<div
				v-for="ring in rings"
				:key="`line-${ring.id}`"
				class="wrapped-orbit-ring wrapped-orbit-line absolute rounded-full"
				:class="{ 'wrapped-orbit-own': ring.own }"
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
			<img
				v-if="centerUrl"
				:src="centerUrl"
				alt=""
				class="wrapped-orbit-core absolute size-16 rounded-full object-cover"
			/>
			<component :is="icon" v-else class="wrapped-orbit-core absolute size-16 text-brand" />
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
		// The creator's own project icons, on the inner ring
		projects?: string[]
		// The creator's avatar in the middle
		centerUrl?: string | null
		// Packs without an icon slot become small dots
		count?: number
		icon?: Component
	}>(),
	{ projects: () => [], centerUrl: null, count: 0, icon: () => PackageIcon },
)

// Sizes in rem from the middle out, the first ring holds the creator's projects
const RINGS = [
	{ radius: 5.25, size: 2.25, packs: [] },
	{ radius: 10, size: 3.25, packs: [0] },
	{ radius: 15, size: 3, packs: [1, 2] },
	{ radius: 20.5, size: 2.5, packs: [3, 4] },
	{ radius: 26, size: 2.5, packs: [] },
]
const MAX_DOTS = 24

const rings = computed(() => {
	// Without any modpack icons, empty slots still show the fallback icon
	const packs: (string | undefined)[] = props.images.length
		? props.images
		: [undefined, undefined, undefined]
	const dots = Math.min(MAX_DOTS, Math.max(0, props.count - packs.length))
	return RINGS.map(({ radius, size, packs: indexes }, ring) => {
		const own = ring === 0
		const icons = own
			? props.projects
			: indexes.filter((index) => index < packs.length).map((index) => packs[index])
		// The two outer rings share the dots
		const ringDots = ring === 3 ? Math.floor(dots / 2) : ring === 4 ? Math.ceil(dots / 2) : 0
		const slots = icons.length + ringDots
		const offset = random(ring + 50) * 360
		return {
			id: ring,
			own,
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
/* Under the right column but below its card, so the middle stays visible */
.wrapped-orbit-center {
	left: 72%;
	bottom: 4rem;
}

.wrapped-orbit-ring {
	translate: -50% -50%;
	animation: wrapped-orbit-spin linear infinite;
}

/* The lines stand still, only the icons travel along them */
.wrapped-orbit-line {
	border: 1.5px dashed color-mix(in srgb, var(--color-brand) 28%, transparent);
	animation: none;
}

.wrapped-orbit-item {
	translate: -50% -50%;
	animation: wrapped-orbit-spin linear infinite;
}

.wrapped-orbit-own {
	border-style: solid;
}

.wrapped-orbit-reverse {
	animation-direction: reverse;
}

.wrapped-orbit-core {
	translate: -50% -50%;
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
