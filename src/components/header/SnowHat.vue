<template>
	<Transition name="snow-hat">
		<button
			v-if="settings.snow.enabled"
			type="button"
			class="snow-hat pointer-events-auto m-0 block cursor-pointer appearance-none border-none bg-transparent p-0"
			:style="buttonStyle"
			:aria-label="formatMessage(messages.label)"
			@click="requestSnowToggle"
		>
			<svg
				viewBox="0 0 32 28"
				class="block"
				:style="{ width: `${size}px`, height: `${(size * 28) / 32}px`, overflow: 'visible' }"
				aria-hidden="true"
			>
				<path d="M6 21C7 12 12 5 20 4.5c5-.3 8.5 3 9.5 8.5L26 21Z" fill="#d6293b" />
				<path
					d="M20 4.5c5-.3 8.5 3 9.5 8.5L26 21h-5c2-6 2.5-12-1-16.5Z"
					fill="#a51c2b"
					opacity="0.6"
				/>
				<circle cx="29.2" cy="14" r="3.3" fill="#ffffff" />
				<circle cx="30" cy="15" r="1.8" fill="#e3eaf2" />
				<rect x="3" y="19.5" width="26" height="7" rx="3.5" fill="#ffffff" />
				<path d="M3 23h26a3.5 3.5 0 0 1-3.5 3.5h-19A3.5 3.5 0 0 1 3 23Z" fill="#dbe4ee" />
			</svg>
		</button>
	</Transition>
</template>

<script setup lang="ts">
import { defineMessages, useVIntl } from '@modrinth/ui'
import { computed } from 'vue'

import { useSettings } from '../../core/settings-store'
import { requestSnowToggle } from '../../features/snow/toggle'

const { size = 24, offset } = defineProps<{
	size?: number
	offset?: { left: number; top: number }
}>()

const { formatMessage } = useVIntl()
const settings = useSettings()

const buttonStyle = computed(() => ({
	'--hat-size': `${size}px`,
	...(offset && {
		position: 'absolute' as const,
		left: `${offset.left}px`,
		top: `${offset.top}px`,
	}),
}))

const messages = defineMessages({
	label: {
		id: 'snow.hat.label',
		defaultMessage: 'Let it snow',
	},
})
</script>

<style scoped>
.snow-hat {
	transform: rotate(-14deg);
	transform-origin: 50% 80%;
	filter: drop-shadow(0 calc(var(--hat-size) / 32) calc(var(--hat-size) / 32) rgb(0 0 0 / 0.3));
}

.snow-hat:active {
	transform: rotate(-14deg) scale(0.92);
}

.snow-hat-enter-active {
	animation: snow-hat-drop 0.5s cubic-bezier(0.3, 1.5, 0.6, 1);
}

.snow-hat-leave-active {
	pointer-events: none;
	animation: snow-hat-leave 0.4s cubic-bezier(0.5, 0, 0.75, 0) forwards;
}

@keyframes snow-hat-drop {
	from {
		opacity: 0;
		transform: translateY(-50%) rotate(-30deg);
	}
	to {
		opacity: 1;
		transform: rotate(-14deg);
	}
}

@keyframes snow-hat-leave {
	from {
		opacity: 1;
		transform: rotate(-14deg);
	}
	to {
		opacity: 0;
		transform: translate(-30%, -85%) rotate(-40deg);
	}
}

@media (prefers-reduced-motion: reduce) {
	.snow-hat-enter-active,
	.snow-hat-leave-active {
		animation: none;
	}
}
</style>
