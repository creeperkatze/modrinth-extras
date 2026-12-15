<template>
	<StatSlide
		v-if="stats.modpackDownloads > 0"
		:eyebrow="formatMessage(messages.eyebrow)"
		:value="stats.modpackDownloads"
		:format="(value) => formatNumber(Math.round(value))"
		:caption="caption"
	>
		<template v-if="entries.length" #default>
			<RankList :entries="entries" />
		</template>
	</StatSlide>
	<StatSlide
		v-else
		:eyebrow="formatMessage(messages.includedEyebrow)"
		:value="stats.modpackCount"
		:format="(value) => formatNumber(Math.round(value))"
		:caption="formatMessage(messages.includedCaption, { count: stats.modpackCount })"
	>
		<RankList :entries="entries" />
	</StatSlide>
</template>

<script setup lang="ts">
import { defineMessages, useCompactNumber, useFormatNumber, useVIntl } from '@modrinth/ui'
import { computed } from 'vue'

import type { WrappedStats } from '../../../features/wrapped/stats'
import RankList from '../RankList.vue'
import StatSlide from './StatSlide.vue'

const props = defineProps<{ stats: WrappedStats }>()

const { formatMessage } = useVIntl()
const formatNumber = useFormatNumber()
const { formatCompactNumber } = useCompactNumber()

const messages = defineMessages({
	eyebrow: { id: 'wrapped.modpacks.eyebrow', defaultMessage: 'Modpacks brought you' },
	caption: {
		id: 'wrapped.modpacks.caption',
		defaultMessage: 'downloads from players installing a modpack with your work in it.',
	},
	captionWithList: {
		id: 'wrapped.modpacks.captionWithList',
		defaultMessage:
			'downloads from modpacks. Your work is in {count, plural, one {# public modpack} other {# public modpacks}}, like these:',
	},
	includedEyebrow: { id: 'wrapped.modpacks.includedEyebrow', defaultMessage: 'Your work is in' },
	includedCaption: {
		id: 'wrapped.modpacks.includedCaption',
		defaultMessage:
			'{count, plural, one {public modpack. Here it is:} other {public modpacks. These are the biggest:}}',
	},
})

const caption = computed(() =>
	props.stats.modpackCount > 0
		? formatMessage(messages.captionWithList, { count: props.stats.modpackCount })
		: formatMessage(messages.caption),
)

const entries = computed(() => {
	const top = props.stats.topModpacks[0]?.downloads ?? 1
	return props.stats.topModpacks.slice(0, 3).map(({ project, downloads }) => ({
		key: project.id,
		label: project.name,
		value: formatCompactNumber(downloads),
		share: downloads / Math.max(1, top),
		iconUrl: project.iconUrl,
		href: `https://modrinth.com/modpack/${project.slug}`,
	}))
})
</script>
