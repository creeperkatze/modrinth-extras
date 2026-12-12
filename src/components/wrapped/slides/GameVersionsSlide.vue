<template>
	<RankingSlide
		:eyebrow="formatMessage(messages.eyebrow)"
		:caption="
			formatMessage(messages.caption, { percent: topShare(stats.gameVersions, stats.downloads) })
		"
		:entries="entries"
	/>
</template>

<script setup lang="ts">
import { GameIcon } from '@modrinth/assets'
import { defineMessages, useCompactNumber, useVIntl } from '@modrinth/ui'
import { computed, markRaw } from 'vue'

import { topShare } from '../../../features/wrapped/format'
import type { WrappedStats } from '../../../features/wrapped/stats'
import RankingSlide from './RankingSlide.vue'

const props = defineProps<{ stats: WrappedStats }>()

const { formatMessage } = useVIntl()
const { formatCompactNumber } = useCompactNumber()

const messages = defineMessages({
	eyebrow: { id: 'wrapped.gameVersions.eyebrow', defaultMessage: 'The version everyone played' },
	caption: {
		id: 'wrapped.gameVersions.caption',
		defaultMessage: '{percent}% of your downloads were for this Minecraft version.',
	},
})

const entries = computed(() => {
	const top = props.stats.gameVersions[0]?.downloads ?? 1
	return props.stats.gameVersions.map(({ key, downloads }) => ({
		key,
		label: key,
		value: formatCompactNumber(downloads),
		share: downloads / Math.max(1, top),
		icon: markRaw(GameIcon),
	}))
})
</script>
