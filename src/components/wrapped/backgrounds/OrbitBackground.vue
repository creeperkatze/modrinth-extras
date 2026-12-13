<template>
	<div class="wrapped-fade-left absolute inset-0 overflow-hidden" aria-hidden="true">
		<div class="wrapped-orbit-center absolute">
			<div
				v-for="ring in rings"
				:key="ring.id"
				class="wrapped-orbit-ring absolute rounded-full"
				:class="[ring.reverse ? 'wrapped-orbit-reverse' : '', ring.own ? 'wrapped-orbit-own' : '']"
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

import { orbitRings } from '../../../features/wrapped/motif'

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

// Radius and icon size in rem, per ring from the middle out
const RINGS = [
	{ radius: 5.25, size: 2.25 },
	{ radius: 10, size: 3.25 },
	{ radius: 15, size: 3 },
	{ radius: 20.5, size: 2.5 },
	{ radius: 26, size: 2.5 },
]

const rings = computed(() =>
	orbitRings(props.images, props.projects, props.count).map(({ own, items }, ring) => ({
		id: ring,
		own,
		radius: RINGS[ring]!.radius,
		reverse: ring % 2 === 1,
		duration: 40 + ring * 20,
		items: items.map((item, id) => ({
			id,
			angle: item.angle,
			image: item.image,
			size: item.dot ? 0.5 : RINGS[ring]!.size,
		})),
	})),
)
</script>

<style>
/* Sits behind the right column, where the card is */
.wrapped-orbit-center {
	left: 72%;
	top: 50%;
}

.wrapped-orbit-ring {
	translate: -50% -50%;
	border: 1.5px dashed color-mix(in srgb, var(--color-brand) 28%, transparent);
	animation: wrapped-orbit-spin linear infinite;
}

.wrapped-orbit-item {
	translate: -50% -50%;
	opacity: 0.55;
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
	opacity: 0.6;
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
