<template>
	<RankingSlide :eyebrow="formatMessage(messages.eyebrow)" :caption="caption" :entries="entries" />
</template>

<script setup lang="ts">
import { defineMessages, useCompactNumber, useVIntl } from '@modrinth/ui'
import { computed } from 'vue'

import type { WrappedStats } from '../../../features/wrapped/stats'
import RankingSlide from './RankingSlide.vue'

const props = defineProps<{ stats: WrappedStats }>()

const { formatMessage } = useVIntl()
const { formatCompactNumber } = useCompactNumber()

const messages = defineMessages({
	eyebrow: { id: 'wrapped.topProjects.eyebrow', defaultMessage: 'Your most downloaded project' },
	caption: {
		id: 'wrapped.topProjects.caption',
		defaultMessage: 'It brought in {percent}% of all your downloads this year.',
	},
	only: {
		id: 'wrapped.topProjects.only',
		defaultMessage:
			'Downloaded {count, plural, one {{downloads} time} other {{downloads} times}} this year.',
	},
})

const top = computed(() => props.stats.topProjects[0]!)

const caption = computed(() => {
	if (props.stats.topProjects.length < 2) {
		return formatMessage(messages.only, {
			count: top.value.downloads,
			downloads: formatCompactNumber(top.value.downloads),
		})
	}
	const percent = Math.round((top.value.downloads / Math.max(1, props.stats.downloads)) * 100)
	return formatMessage(messages.caption, { percent })
})

const entries = computed(() =>
	props.stats.topProjects.map(({ project, downloads }) => ({
		key: project.id,
		label: project.name,
		value: formatCompactNumber(downloads),
		share: downloads / Math.max(1, top.value.downloads),
		iconUrl: project.iconUrl,
		href: `https://modrinth.com/project/${project.slug}`,
	})),
)
</script>
