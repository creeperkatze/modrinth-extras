<template>
	<StatSlide
		:eyebrow="formatMessage(messages.eyebrow, { year: stats.year })"
		:value="stats.downloads"
		:format="(value) => formatNumber(Math.round(value))"
		:caption="
			formatMessage(messages.caption, {
				views: stats.views,
				count: stats.projectCount,
			})
		"
	>
		<MonthBars :months="stats.monthlyDownloads" :labels="barLabels" />
	</StatSlide>
</template>

<script setup lang="ts">
import { defineMessages, useFormatNumber, useVIntl } from '@modrinth/ui'
import { computed } from 'vue'

import { i18n } from '../../../core/i18n/i18n'
import { monthLabels } from '../../../features/wrapped/format'
import type { WrappedStats } from '../../../features/wrapped/stats'
import MonthBars from '../MonthBars.vue'
import StatSlide from './StatSlide.vue'

const props = defineProps<{ stats: WrappedStats }>()

const { formatMessage } = useVIntl()
const formatNumber = useFormatNumber()

const messages = defineMessages({
	eyebrow: {
		id: 'wrapped.downloads.eyebrow',
		defaultMessage: 'In {year}, your projects were downloaded',
	},
	caption: {
		id: 'wrapped.downloads.caption',
		defaultMessage:
			'times across {count, plural, one {# project} other {# projects}}, and viewed {views, plural, one {# time} other {# times}}.',
	},
	monthTooltip: {
		id: 'wrapped.downloads.monthTooltip',
		defaultMessage: '{month}: {downloads, plural, one {# download} other {# downloads}}',
	},
})

const barLabels = computed(() => {
	const locale = i18n.global.locale.value
	const longMonth = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' })
	return {
		months: monthLabels(locale, props.stats.year),
		tooltips: props.stats.monthlyDownloads.map((downloads, month) =>
			formatMessage(messages.monthTooltip, {
				month: longMonth.format(Date.UTC(props.stats.year, month, 1)),
				downloads,
			}),
		),
	}
})
</script>
