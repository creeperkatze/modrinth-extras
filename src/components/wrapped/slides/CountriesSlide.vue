<template>
	<RankingSlide
		:eyebrow="formatMessage(messages.eyebrow)"
		:caption="
			formatMessage(messages.caption, { percent: topShare(stats.countries, stats.downloads) })
		"
		:entries="entries"
	/>
</template>

<script setup lang="ts">
import { defineMessages, useCompactNumber, useVIntl } from '@modrinth/ui'
import { computed } from 'vue'

import { i18n } from '../../../core/i18n/i18n'
import { countryName, flagUrl, topShare } from '../../../features/wrapped/format'
import type { WrappedStats } from '../../../features/wrapped/stats'
import RankingSlide from './RankingSlide.vue'

const props = defineProps<{ stats: WrappedStats }>()

const { formatMessage } = useVIntl()
const { formatCompactNumber } = useCompactNumber()

const messages = defineMessages({
	eyebrow: { id: 'wrapped.countries.eyebrow', defaultMessage: 'Most of your downloads came from' },
	caption: {
		id: 'wrapped.countries.caption',
		defaultMessage: '{percent}% of your downloads. Your projects traveled the world:',
	},
})

const entries = computed(() => {
	const top = props.stats.countries[0]?.downloads ?? 1
	return props.stats.countries.map(({ key, downloads }) => ({
		key,
		label: countryName(key, i18n.global.locale.value),
		value: formatCompactNumber(downloads),
		share: downloads / Math.max(1, top),
		flagUrl: flagUrl(key),
	}))
})
</script>
