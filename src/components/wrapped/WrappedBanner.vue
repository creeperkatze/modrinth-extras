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
import { computed, onMounted, onUnmounted, ref } from 'vue'

import {
	dismissWrappedBanner,
	isPromoDismissed,
	isWrappedCreator,
	openWrapped,
	wrappedBannerItem,
	wrappedPromoItem,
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
const isCreator = ref(false)
const bannerDismissed = ref(true)
// Closing the promo cards means no banner either
const promoDismissed = ref(true)
const visible = computed(
	() => !!year && isCreator.value && !bannerDismissed.value && !promoDismissed.value,
)

const unwatchers: (() => void)[] = []

onMounted(async () => {
	if (!year) return
	unwatchers.push(
		wrappedBannerItem.watch((state) => (bannerDismissed.value = isPromoDismissed(state, year))),
		wrappedPromoItem.watch((state) => (promoDismissed.value = isPromoDismissed(state, year))),
	)
	const [banner, promo] = await Promise.all([
		wrappedBannerItem.getValue(),
		wrappedPromoItem.getValue(),
	])
	bannerDismissed.value = isPromoDismissed(banner, year)
	promoDismissed.value = isPromoDismissed(promo, year)
	if (!bannerDismissed.value && !promoDismissed.value) isCreator.value = await isWrappedCreator()
})

onUnmounted(() => unwatchers.forEach((unwatch) => unwatch()))

function dismiss() {
	bannerDismissed.value = true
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
