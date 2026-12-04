<template>
	<button
		type="button"
		class="snow-hat pointer-events-auto m-0 block cursor-pointer appearance-none border-none bg-transparent p-0"
		:aria-label="formatMessage(messages.label)"
		@click="requestSnowToggle"
	>
		<svg viewBox="0 0 32 28" class="block h-auto w-[26px]" aria-hidden="true">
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
</template>

<script setup lang="ts">
import { defineMessages, useVIntl } from '@modrinth/ui'

import { requestSnowToggle } from '../../features/snow/toggle'

const { formatMessage } = useVIntl()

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
	filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.3));
	animation: snow-hat-drop 0.5s cubic-bezier(0.3, 1.5, 0.6, 1);
}

.snow-hat:hover,
.snow-hat:focus-visible {
	animation: snow-hat-wiggle 0.6s ease-in-out;
}

.snow-hat:active {
	transform: rotate(-14deg) scale(0.92);
}

@keyframes snow-hat-drop {
	from {
		opacity: 0;
		transform: translateY(-14px) rotate(-30deg);
	}
	to {
		opacity: 1;
		transform: rotate(-14deg);
	}
}

@keyframes snow-hat-wiggle {
	0%,
	100% {
		transform: rotate(-14deg);
	}
	25% {
		transform: rotate(-24deg);
	}
	50% {
		transform: rotate(-6deg);
	}
	75% {
		transform: rotate(-18deg);
	}
}

@media (prefers-reduced-motion: reduce) {
	.snow-hat,
	.snow-hat:hover,
	.snow-hat:focus-visible {
		animation: none;
	}
}
</style>
