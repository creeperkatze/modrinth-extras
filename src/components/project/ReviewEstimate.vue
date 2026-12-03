<template>
	<Admonition v-if="estimate" type="info" class="mb-4" :header="formatMessage(messages.title)">
		<template #icon="{ iconClass }">
			<TimerIcon aria-hidden="true" :class="iconClass" />
		</template>
		<p class="mb-0 mt-0 leading-tight">
			<IntlFormatted
				:message-id="hasRange ? messages.estimate : messages.estimateNoRange"
				:values="{ typical, low, high }"
			>
				<template #emphasis="{ children }">
					<span class="font-semibold"><component :is="() => children" /></span>
				</template>
			</IntlFormatted>
			<template v-if="outlook">
				{{ ' ' }}
				<IntlFormatted :message-id="outlook" :values="{ expected }">
					<template #emphasis="{ children }">
						<span class="font-semibold"><component :is="() => children" /></span>
					</template>
				</IntlFormatted>
			</template>
		</p>
		<p class="mb-0 mt-2 leading-tight">{{ formatMessage(messages.disclaimer) }}</p>
	</Admonition>
</template>

<script setup lang="ts">
import { TimerIcon } from '@modrinth/assets'
import { Admonition, defineMessages, IntlFormatted, useRelativeTime, useVIntl } from '@modrinth/ui'
import { computed, onMounted, ref } from 'vue'

import { modrinthClient } from '../../api/client'
import { fetchReviewEstimate, type ReviewEstimate } from '../../features/review-estimate/estimate'
import { DAY_MS } from '../../utils/time'

const HOUR_MS = 60 * 60_000

const { formatMessage } = useVIntl()
const relativeTime = useRelativeTime()
const messages = defineMessages({
	title: { id: 'reviewEstimate.title', defaultMessage: 'Estimated review time' },
	estimate: {
		id: 'reviewEstimate.estimate',
		defaultMessage:
			'Recently approved projects like yours waited about <emphasis>{typical}</emphasis> for review, most between {low} and {high}.',
	},
	estimateNoRange: {
		id: 'reviewEstimate.estimateNoRange',
		defaultMessage:
			'Recently approved projects like yours waited about <emphasis>{typical}</emphasis> for review.',
	},
	expected: {
		id: 'reviewEstimate.expected',
		defaultMessage: 'At that pace, yours should be reviewed <emphasis>{expected}</emphasis>.',
	},
	soon: {
		id: 'reviewEstimate.soon',
		defaultMessage: 'At that pace, yours should be reviewed <emphasis>soon</emphasis>.',
	},
	overdue: {
		id: 'reviewEstimate.overdue',
		defaultMessage: 'Yours has been waiting longer than most.',
	},
	disclaimer: {
		id: 'reviewEstimate.disclaimer',
		defaultMessage:
			'Keep in mind this is only an estimate. Actual review times vary from project to project and depend on how busy the moderators are.',
	},
	days: {
		id: 'reviewEstimate.days',
		defaultMessage: '{count, plural, one {# day} other {# days}}',
	},
	hours: {
		id: 'reviewEstimate.hours',
		defaultMessage: '{count, plural, one {# hour} other {# hours}}',
	},
})

const props = defineProps<{ projectSlug: string; projectType: string }>()

const estimate = ref<ReviewEstimate | null>(null)
const queued = ref<number | null>(null)

function formatDuration(ms: number): string {
	if (ms < DAY_MS) {
		return formatMessage(messages.hours, { count: Math.max(1, Math.round(ms / HOUR_MS)) })
	}
	return formatMessage(messages.days, { count: Math.round(ms / DAY_MS) })
}

const typical = computed(() => formatDuration(estimate.value?.typicalMs ?? 0))
const low = computed(() => formatDuration(estimate.value?.lowMs ?? 0))
const high = computed(() => formatDuration(estimate.value?.highMs ?? 0))
const hasRange = computed(() => low.value !== high.value)
const expected = computed(() =>
	relativeTime((queued.value ?? 0) + (estimate.value?.typicalMs ?? 0)),
)

const outlook = computed(() => {
	if (!estimate.value || queued.value === null) return null
	const waited = Date.now() - queued.value
	if (waited < estimate.value.typicalMs) return messages.expected
	if (waited < estimate.value.highMs) return messages.soon
	return messages.overdue
})

onMounted(async () => {
	try {
		const project = await modrinthClient.labrinth.projects_v2.get(props.projectSlug)
		if (project.status !== 'processing') return
		const queuedAt = project.queued ? Date.parse(project.queued) : Number.NaN
		queued.value = Number.isNaN(queuedAt) ? null : queuedAt
		estimate.value = await fetchReviewEstimate(props.projectType)
	} catch (err) {
		console.error('[Modrinth Extras] Failed to load review estimate:', err)
	}
})
</script>
