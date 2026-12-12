<template>
	<StatSlide
		v-if="stats.bestDay"
		:eyebrow="
			formatMessage(messages.eyebrow, {
				date: formatDay(stats.bestDay.date, i18n.global.locale.value),
			})
		"
		:value="stats.bestDay.downloads"
		:format="(value) => formatNumber(Math.round(value))"
		:caption="formatMessage(messages.caption, { times: timesAverage })"
	/>
</template>

<script setup lang="ts">
import { defineMessages, useFormatNumber, useVIntl } from '@modrinth/ui'
import { computed } from 'vue'

import { i18n } from '../../../core/i18n/i18n'
import { formatDay } from '../../../features/wrapped/format'
import type { WrappedStats } from '../../../features/wrapped/stats'
import { DAY_MS } from '../../../utils/time'
import StatSlide from './StatSlide.vue'

const props = defineProps<{ stats: WrappedStats }>()

const { formatMessage } = useVIntl()
const formatNumber = useFormatNumber()

const messages = defineMessages({
	eyebrow: { id: 'wrapped.bestDay.eyebrow', defaultMessage: 'Your biggest day was {date}' },
	caption: {
		id: 'wrapped.bestDay.caption',
		defaultMessage: 'downloads in a single day. That is {times}× your daily average.',
	},
})

const timesAverage = computed(() => {
	const until = new Date(`${props.stats.until}T00:00:00Z`)
	const start = Date.UTC(props.stats.year, 0, 1)
	const days = Math.max(1, Math.round((until.getTime() - start) / DAY_MS) + 1)
	const average = props.stats.downloads / days
	const times = average > 0 ? (props.stats.bestDay?.downloads ?? 0) / average : 0
	return formatNumber(Math.round(times * 10) / 10)
})
</script>
