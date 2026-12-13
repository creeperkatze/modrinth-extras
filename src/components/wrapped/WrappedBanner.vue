<template>
	<PagewideBanner v-if="visible" variant="info">
		<template #title>
			<span class="text-contrast">{{ formatMessage(messages.title, { year }) }}</span>
		</template>
		<template #description>
			<p class="m-0">{{ formatMessage(messages.description) }}</p>
		</template>
		<template #actions>
			<div class="mt-2 flex w-fit gap-2">
				<Button type="colored" color="brand" @click="open">
					<PlayIcon aria-hidden="true" />
					{{ formatMessage(messages.open) }}
				</Button>
			</div>
		</template>
		<template #actions_top_right>
			<IconButton
				v-tooltip="formatMessage(commonMessages.closeButton)"
				type="quiet"
				:label="formatMessage(commonMessages.closeButton)"
				@click="dismiss"
			>
				<XIcon aria-hidden="true" />
			</IconButton>
		</template>
	</PagewideBanner>
</template>

<script setup lang="ts">
import { PlayIcon, XIcon } from '@modrinth/assets'
import {
	Button,
	commonMessages,
	defineMessages,
	IconButton,
	PagewideBanner,
	useVIntl,
} from '@modrinth/ui'
import { computed, ref, watch } from 'vue'

import { useFlag } from '../../core/flags'
import {
	dismissWrappedBanner,
	isWrappedCreator,
	openWrapped,
	wrappedYear,
} from '../../features/wrapped/state'

const { formatMessage } = useVIntl()

const messages = defineMessages({
	title: { id: 'wrapped.banner.title', defaultMessage: 'Your Wrapped {year} is here' },
	description: {
		id: 'wrapped.banner.description',
		defaultMessage:
			'Modrinth Extras looked back on your year as a creator: downloads, your top projects, where your players come from and more.',
	},
	open: { id: 'wrapped.banner.open', defaultMessage: 'Open my Wrapped' },
})

const year = wrappedYear()
const bannerDismissed = useFlag('dismissedWrappedBanner')
// Closing the popup card means no banner either
const popupCardDismissed = useFlag('dismissedWrappedPopupCard')
const closed = ref(false)
const shown = computed(
	() =>
		!!year &&
		!closed.value &&
		bannerDismissed.value !== undefined &&
		bannerDismissed.value !== year &&
		popupCardDismissed.value !== undefined &&
		popupCardDismissed.value !== year,
)
const isCreator = ref(false)
const visible = computed(() => shown.value && isCreator.value)

// Only asked once the flags allow the banner, since it costs a request
const stopCheck = watch(shown, async (value) => {
	if (!value) return
	stopCheck()
	isCreator.value = await isWrappedCreator()
})

function dismiss() {
	closed.value = true
	if (!year) return
	dismissWrappedBanner(year).catch((err) =>
		console.error('[Modrinth Extras] Failed to dismiss the Wrapped banner:', err),
	)
}

// Seen once, so it makes way
function open() {
	openWrapped('banner')
	dismiss()
}
</script>
