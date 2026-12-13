<template>
	<StatSlide
		:eyebrow="formatMessage(messages.eyebrow)"
		:value="hours"
		:format="(value) => formatNumber(Math.round(value))"
		:caption="formatMessage(messages.caption, { days: Math.floor(hours / 24) })"
	/>
</template>

<script setup lang="ts">
import { defineMessages, useFormatNumber, useVIntl } from '@modrinth/ui'
import { computed } from 'vue'

import type { WrappedStats } from '../../../features/wrapped/stats'
import StatSlide from './StatSlide.vue'

const props = defineProps<{ stats: WrappedStats }>()

const { formatMessage } = useVIntl()
const formatNumber = useFormatNumber()

const messages = defineMessages({
	eyebrow: { id: 'wrapped.playtime.eyebrow', defaultMessage: 'Players spent' },
	caption: {
		id: 'wrapped.playtime.caption',
		defaultMessage:
			'hours in the Modrinth App with your projects. That is over {days, plural, one {# day} other {# days}}.',
	},
})

const hours = computed(() => props.stats.playtimeSeconds / 3600)
</script>
