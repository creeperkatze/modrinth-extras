<template>
	<Admonition
		v-if="year && variant === 'page'"
		type="info"
		:header="formatMessage(messages.title, { year })"
		show-actions-underneath
	>
		<template #icon="{ iconClass }">
			<GiftIcon :class="iconClass" aria-hidden="true" />
		</template>
		{{ formatMessage(messages.pageDescription) }}
		<template #actions>
			<Button type="colored" color="blue" class="w-fit" @click="emit('open')">
				<PlayIcon aria-hidden="true" />
				{{ formatMessage(messages.open) }}
			</Button>
		</template>
	</Admonition>
	<div
		v-else-if="popupVisible"
		class="wrapped-promo-card relative flex gap-3 rounded-2xl border border-solid p-3 pr-10"
	>
		<GiftIcon class="!size-6 shrink-0 text-brand" aria-hidden="true" />
		<div class="min-w-0 flex-1">
			<span class="block text-sm font-semibold text-contrast">
				{{ formatMessage(messages.title, { year }) }}
			</span>
			<span class="mt-1 block text-xs leading-normal text-secondary">
				{{ formatMessage(messages.description) }}
			</span>
			<Button type="colored" color="brand" size="sm" class="mt-3 w-fit" @click="emit('open')">
				<PlayIcon aria-hidden="true" />
				{{ formatMessage(messages.open) }}
			</Button>
		</div>
		<div class="absolute right-2 top-2">
			<IconButton
				v-tooltip="formatMessage(commonMessages.closeButton)"
				type="quiet"
				size="sm"
				:label="formatMessage(commonMessages.closeButton)"
				@click="dismiss"
			>
				<XIcon aria-hidden="true" />
			</IconButton>
		</div>
	</div>
</template>

<script setup lang="ts">
import { GiftIcon, PlayIcon, XIcon } from '@modrinth/assets'
import {
	Admonition,
	Button,
	commonMessages,
	defineMessages,
	IconButton,
	useVIntl,
} from '@modrinth/ui'
import { computed, ref } from 'vue'

import { useFlag } from '../../core/flags'
import { dismissWrappedPopupCard, wrappedYear } from '../../features/wrapped/state'

// The popup is smaller than the site, so the page gets a full size admonition
const { variant = 'popup' } = defineProps<{ variant?: 'popup' | 'page' }>()
const emit = defineEmits<{ open: [] }>()

const { formatMessage } = useVIntl()

const messages = defineMessages({
	title: { id: 'wrapped.promo.title', defaultMessage: 'Your Wrapped {year} is here' },
	description: {
		id: 'wrapped.promo.description',
		defaultMessage:
			'Look back on your year as a creator: downloads, your top projects, where your players come from and more.',
	},
	pageDescription: {
		id: 'wrapped.promo.pageDescription',
		defaultMessage:
			'Modrinth Extras looked back on your year as a creator: downloads, your top projects, where your players come from and more.',
	},
	open: { id: 'wrapped.promo.open', defaultMessage: 'Open my Wrapped' },
})

const year = wrappedYear()
const dismissed = useFlag('dismissedWrappedPopupCard')
const closed = ref(false)
// Only the popup card closes, the one on the dashboard stays for the whole season
const popupVisible = computed(
	() => !!year && !closed.value && dismissed.value !== undefined && dismissed.value !== year,
)

function dismiss() {
	closed.value = true
	if (!year) return
	dismissWrappedPopupCard(year).catch((err) =>
		console.error('[Modrinth Extras] Failed to dismiss the Wrapped card:', err),
	)
}
</script>

<style scoped>
.wrapped-promo-card {
	border-color: color-mix(in srgb, var(--color-brand) 30%, transparent);
	background-color: color-mix(in srgb, var(--color-brand) 10%, transparent);
}
</style>
