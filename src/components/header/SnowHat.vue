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
				stroke="var(--color-red-900, #841738)"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path
					d="M6.5 20.5C6.5 11 10.5 3.5 17.5 3C23 2.6 27.5 6.5 28.8 14.5C26.8 15 24.4 16.8 23.6 20.5Z"
					fill="var(--color-red, #cb2245)"
				/>
				<path d="M18.5 6Q24.6 9.4 26.4 15.4" fill="none" />
				<path
					d="M5.2 19.6A3.2 3.2 0 0 1 10.4 19.6A3.2 3.2 0 0 1 15.6 19.6A3.2 3.2 0 0 1 20.8 19.6A3.2 3.2 0 0 1 26 19.6A3.2 3.2 0 0 1 26 26A3.2 3.2 0 0 1 20.8 26A3.2 3.2 0 0 1 15.6 26A3.2 3.2 0 0 1 10.4 26A3.2 3.2 0 0 1 5.2 26A3.2 3.2 0 0 1 5.2 19.6Z"
					fill="#ffffff"
				/>
				<circle cx="28.6" cy="16.2" r="3.4" fill="#ffffff" />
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
}

.snow-hat svg * {
	vector-effect: non-scaling-stroke;
	stroke-width: max(1px, calc(var(--hat-size) / 40));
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
