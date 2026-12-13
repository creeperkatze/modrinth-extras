<template>
	<PagewideBanner v-if="visible" variant="info">
		<template #title>
			<span class="text-contrast">
				{{ formatMessage(messages['updateNotice.title'], { version }) }}
			</span>
		</template>
		<template #description>
			<p class="m-0">{{ formatMessage(messages['updateNotice.description']) }}</p>
		</template>
		<template #actions>
			<div class="mt-2 flex w-fit gap-2">
				<ButtonLink
					:href="releaseUrl(version)"
					target="_blank"
					type="colored"
					color="brand"
					class="no-underline"
					@click="dismiss"
				>
					<NewspaperIcon aria-hidden="true" />
					{{ formatMessage(messages['updateNotice.whatsNew']) }}
					<ArrowUpRightIcon aria-hidden="true" />
				</ButtonLink>
				<Button type="quiet" @click="turnOff">
					<EyeOffIcon aria-hidden="true" />
					{{ formatMessage(messages['updateNotice.turnOff']) }}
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
import { ArrowUpRightIcon, EyeOffIcon, NewspaperIcon, XIcon } from '@modrinth/assets'
import {
	Button,
	ButtonLink,
	commonMessages,
	defineMessages,
	IconButton,
	PagewideBanner,
	useVIntl,
} from '@modrinth/ui'
import { computed, ref } from 'vue'

import { useFlag } from '../../core/flags'
import {
	dismissUpdateNotice,
	isSameNotice,
	noticeVersion,
	releaseUrl,
	turnOffUpdateNotices,
} from '../../features/update-notice/state'

const { formatMessage } = useVIntl()

const messages = defineMessages({
	'updateNotice.title': {
		id: 'updateNotice.title',
		defaultMessage: 'Modrinth Extras was updated to v{version}',
	},
	'updateNotice.description': {
		id: 'updateNotice.description',
		defaultMessage: 'See what changed in this version.',
	},
	'updateNotice.whatsNew': {
		id: 'updateNotice.whatsNew',
		defaultMessage: "What's new",
	},
	'updateNotice.turnOff': {
		id: 'updateNotice.turnOff',
		defaultMessage: "Don't show update notices",
	},
})

const installed = browser.runtime.getManifest().version
const version = noticeVersion(installed)
const waiting = useFlag('updateNoticeVersion')
const dismissedVersion = useFlag('dismissedUpdateNotice')
const closed = ref(false)

// Only the version this browser runs, since another one may have saved a newer update
const visible = computed(
	() =>
		!closed.value &&
		!!waiting.value &&
		isSameNotice(waiting.value, installed) &&
		dismissedVersion.value !== undefined &&
		!(dismissedVersion.value && isSameNotice(dismissedVersion.value, installed)),
)

function dismiss() {
	closed.value = true
	dismissUpdateNotice(version).catch((err) =>
		console.error('[Modrinth Extras] Failed to dismiss the update notice:', err),
	)
}

function turnOff() {
	closed.value = true
	turnOffUpdateNotices(version).catch((err) =>
		console.error('[Modrinth Extras] Failed to turn off update notices:', err),
	)
}
</script>
