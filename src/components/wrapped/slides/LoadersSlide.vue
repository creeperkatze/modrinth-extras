<template>
	<RankingSlide
		:eyebrow="formatMessage(messages.eyebrow)"
		:caption="
			formatMessage(messages.caption, { percent: topShare(stats.loaders, stats.downloads) })
		"
		:entries="entries"
	/>
</template>

<script setup lang="ts">
import { GameIcon, getLoaderIcon } from '@modrinth/assets'
import { defineMessages, useCompactNumber, useVIntl } from '@modrinth/ui'
import { computed, markRaw } from 'vue'

import { loaderName, topShare } from '../../../features/wrapped/format'
import type { WrappedStats } from '../../../features/wrapped/stats'
import RankingSlide from './RankingSlide.vue'

const props = defineProps<{ stats: WrappedStats }>()

const { formatMessage } = useVIntl()
const { formatCompactNumber } = useCompactNumber()

const messages = defineMessages({
	eyebrow: { id: 'wrapped.loaders.eyebrow', defaultMessage: 'Your players loved' },
	caption: {
		id: 'wrapped.loaders.caption',
		defaultMessage: '{percent}% of your downloads were for this loader.',
	},
})

const entries = computed(() => {
	const top = props.stats.loaders[0]?.downloads ?? 1
	return props.stats.loaders.map(({ key, downloads }) => ({
		key,
		label: loaderName(key),
		value: formatCompactNumber(downloads),
		share: downloads / Math.max(1, top),
		icon: markRaw(getLoaderIcon(key) ?? GameIcon),
		iconColor: `var(--color-platform-${key})`,
	}))
})
</script>
