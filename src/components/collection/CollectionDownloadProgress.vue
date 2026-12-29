<template>
	<div class="flex flex-col gap-2.5">
		<div class="flex items-center gap-2">
			<Avatar
				v-if="iconUrl"
				:src="iconUrl"
				size="36px"
				no-shadow
				class="!rounded-xl border border-solid border-surface-5"
			/>
			<div class="flex min-w-0 flex-1 flex-col gap-1">
				<span class="truncate text-base font-semibold leading-5 text-contrast">{{ name }}</span>
				<span class="truncate text-xs font-medium leading-4 text-primary">
					{{ formatMessage(messages['collectionDownload.downloadingFiles'], { done, count }) }}
				</span>
			</div>
		</div>
		<div class="flex flex-col gap-2">
			<ProgressBar
				:progress="fraction"
				:waiting="loadedBytes === 0"
				full-width
				class="collection-download-progress"
			/>
			<div
				class="flex items-center justify-between gap-2 text-xs font-medium leading-4 tabular-nums text-primary"
			>
				<span>{{ sizeLabel }}</span>
				<span v-if="timeLabel">{{ timeLabel }}</span>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { Avatar, defineMessages, ProgressBar, useVIntl } from '@modrinth/ui'
import { computed, ref, watch } from 'vue'

import { formatBytes } from '../../utils/bytes'

const props = defineProps<{
	name: string
	iconUrl: string | null
	done: number
	count: number
	loadedBytes: number
	totalBytes: number
}>()

const { formatMessage, locale } = useVIntl()

const messages = defineMessages({
	'collectionDownload.downloadingFiles': {
		id: 'collectionDownload.downloadingFiles',
		defaultMessage: '{done, number} of {count, plural, one {# file} other {# files}} downloaded',
	},
	'collectionDownload.size': {
		id: 'collectionDownload.size',
		defaultMessage: '{loaded} of {total}',
	},
	'collectionDownload.sizeWithSpeed': {
		id: 'collectionDownload.sizeWithSpeed',
		defaultMessage: '{loaded} of {total} · {speed}/s',
	},
	'collectionDownload.timeLeft': {
		id: 'collectionDownload.timeLeft',
		defaultMessage: '{time} left',
	},
})

const fraction = computed(() =>
	props.totalBytes > 0 ? Math.min(1, props.loadedBytes / props.totalBytes) : 0,
)

// Smoothed like in the Modrinth App, so the numbers don't jump around
const SAMPLE_MS = 500
const bytesPerSecond = ref<number | null>(null)
let sample = { bytes: props.loadedBytes, at: performance.now() }

watch(
	() => props.loadedBytes,
	(bytes) => {
		const now = performance.now()
		// A failed file starts over, which takes its bytes away again
		if (bytes < sample.bytes) sample = { bytes, at: now }
		const elapsed = now - sample.at
		if (elapsed < SAMPLE_MS) return
		const current = ((bytes - sample.bytes) * 1000) / elapsed
		bytesPerSecond.value =
			bytesPerSecond.value === null ? current : bytesPerSecond.value * 0.6 + current * 0.4
		sample = { bytes, at: now }
	},
)

const sizeLabel = computed(() => {
	const loaded = formatBytes(props.loadedBytes, locale.value)
	const total = formatBytes(props.totalBytes, locale.value)
	if (!bytesPerSecond.value) {
		return formatMessage(messages['collectionDownload.size'], { loaded, total })
	}
	const speed = formatBytes(bytesPerSecond.value, locale.value)
	return formatMessage(messages['collectionDownload.sizeWithSpeed'], { loaded, total, speed })
})

const timeLabel = computed(() => {
	const remaining = props.totalBytes - props.loadedBytes
	if (!bytesPerSecond.value || remaining <= 0) return ''
	const seconds = remaining / bytesPerSecond.value
	const [value, unit] = seconds < 60 ? [seconds, 'second'] : [seconds / 60, 'minute']
	const time = new Intl.NumberFormat(locale.value, {
		style: 'unit',
		unit,
		unitDisplay: 'short',
	}).format(Math.ceil(value))
	return formatMessage(messages['collectionDownload.timeLeft'], { time })
})
</script>

<style scoped>
/* The same bar as in the Modrinth App's download manager */
.collection-download-progress :deep([role='progressbar']) {
	background: var(--surface-2);
}

.collection-download-progress :deep(.progress-bar) {
	border-top-right-radius: 0;
	border-bottom-right-radius: 0;
}
</style>
