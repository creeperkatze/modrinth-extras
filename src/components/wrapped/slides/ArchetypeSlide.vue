<template>
	<SlideLayout wide bare>
		<span class="wrapped-rise text-lg font-semibold text-brand md:text-xl">
			{{ formatMessage(messages.eyebrow) }}
		</span>
		<span
			class="wrapped-pop break-words text-4xl font-extrabold leading-tight text-contrast md:text-6xl"
		>
			{{ formatMessage(archetypeTitles[archetype.id]) }}
		</span>
		<span
			class="wrapped-rise max-w-lg text-lg leading-snug text-secondary md:text-xl"
			style="animation-delay: 450ms"
		>
			{{ description }}
		</span>
		<template #visual>
			<component
				:is="ARCHETYPE_ILLUSTRATIONS[archetype.id]"
				class="wrapped-pop mx-auto block size-36 md:size-80"
				aria-hidden="true"
			/>
		</template>
	</SlideLayout>
</template>

<script lang="ts">
import { defineMessages } from '@modrinth/ui'

import { i18n } from '../../../core/i18n/i18n'
import type { Archetype, ArchetypeId } from '../../../features/wrapped/archetype'
import { formatDay, loaderName } from '../../../features/wrapped/format'

export const archetypeTitles = defineMessages({
	modpack: { id: 'wrapped.archetype.modpack.title', defaultMessage: 'The Modpack Essential' },
	viral: { id: 'wrapped.archetype.viral.title', defaultMessage: 'The Overnight Hit' },
	rising: { id: 'wrapped.archetype.rising.title', defaultMessage: 'The Rising Star' },
	specialist: { id: 'wrapped.archetype.specialist.title', defaultMessage: 'The Specialist' },
	workshop: { id: 'wrapped.archetype.workshop.title', defaultMessage: 'The Workshop' },
	globetrotter: { id: 'wrapped.archetype.globetrotter.title', defaultMessage: 'The Globetrotter' },
	loyalist: { id: 'wrapped.archetype.loyalist.title', defaultMessage: 'The Loyalist' },
	builder: { id: 'wrapped.archetype.builder.title', defaultMessage: 'The Builder' },
} satisfies Record<ArchetypeId, unknown>)

// Short and neutral, for the card people post
export const archetypeFacts = defineMessages({
	modpack: {
		id: 'wrapped.archetype.modpack.fact',
		defaultMessage: '{percent}% of downloads came from modpacks',
	},
	viral: {
		id: 'wrapped.archetype.viral.fact',
		defaultMessage: '{times}x the usual downloads on {date}',
	},
	rising: {
		id: 'wrapped.archetype.rising.fact',
		defaultMessage: '{times}x the monthly downloads since July',
	},
	specialist: {
		id: 'wrapped.archetype.specialist.fact',
		defaultMessage: '{project} brought in {percent}% of downloads',
	},
	workshop: {
		id: 'wrapped.archetype.workshop.fact',
		defaultMessage: 'Downloads spread across {count} projects',
	},
	globetrotter: {
		id: 'wrapped.archetype.globetrotter.fact',
		defaultMessage: 'Downloads from all over the world',
	},
	loyalist: {
		id: 'wrapped.archetype.loyalist.fact',
		defaultMessage: '{percent}% of downloads for {loader}',
	},
	builder: {
		id: 'wrapped.archetype.builder.fact',
		defaultMessage: '{downloads} downloads this year',
	},
} satisfies Record<ArchetypeId, unknown>)

// Turns the raw numbers into the text the messages show
export function archetypeValues(
	{ values }: Archetype,
	formatNumber: (value: number) => string,
): Record<string, string | number> {
	const formatted: Record<string, string | number> = { ...values }
	if (typeof values.date === 'string') {
		formatted.date = formatDay(values.date, i18n.global.locale.value)
	}
	if (typeof values.loader === 'string') formatted.loader = loaderName(values.loader)
	if (typeof values.downloads === 'number') formatted.downloads = formatNumber(values.downloads)
	if (typeof values.count === 'number') formatted.count = formatNumber(values.count)
	return formatted
}
</script>

<script setup lang="ts">
import { useFormatNumber, useVIntl } from '@modrinth/ui'
import { type Component, computed } from 'vue'

import BuilderIllustration from '../../../assets/illustrations/wrapped/archetype-builder.svg?component'
import GlobetrotterIllustration from '../../../assets/illustrations/wrapped/archetype-globetrotter.svg?component'
import LoyalistIllustration from '../../../assets/illustrations/wrapped/archetype-loyalist.svg?component'
import ModpackIllustration from '../../../assets/illustrations/wrapped/archetype-modpack.svg?component'
import RisingIllustration from '../../../assets/illustrations/wrapped/archetype-rising.svg?component'
import SpecialistIllustration from '../../../assets/illustrations/wrapped/archetype-specialist.svg?component'
import ViralIllustration from '../../../assets/illustrations/wrapped/archetype-viral.svg?component'
import WorkshopIllustration from '../../../assets/illustrations/wrapped/archetype-workshop.svg?component'
import { pickArchetype } from '../../../features/wrapped/archetype'
import type { WrappedStats } from '../../../features/wrapped/stats'
import SlideLayout from './SlideLayout.vue'

const props = defineProps<{ stats: WrappedStats }>()

const { formatMessage } = useVIntl()
const formatNumber = useFormatNumber()

const ARCHETYPE_ILLUSTRATIONS: Record<ArchetypeId, Component> = {
	modpack: ModpackIllustration,
	viral: ViralIllustration,
	rising: RisingIllustration,
	specialist: SpecialistIllustration,
	workshop: WorkshopIllustration,
	globetrotter: GlobetrotterIllustration,
	loyalist: LoyalistIllustration,
	builder: BuilderIllustration,
}

const messages = defineMessages({
	eyebrow: { id: 'wrapped.archetype.eyebrow', defaultMessage: 'This year you were' },
	modpack: {
		id: 'wrapped.archetype.modpack.description',
		defaultMessage:
			'{percent}% of your downloads came from modpacks. Plenty of players have your work installed without knowing it.',
	},
	viral: {
		id: 'wrapped.archetype.viral.description',
		defaultMessage:
			'On {date} you got {times}x your usual daily downloads. Someone, somewhere, shared a link.',
	},
	rising: {
		id: 'wrapped.archetype.rising.description',
		defaultMessage:
			'From July on you got {times}x the monthly downloads of the first half. Whatever you did over the summer, it worked.',
	},
	specialist: {
		id: 'wrapped.archetype.specialist.description',
		defaultMessage:
			'{project} brought in {percent}% of your downloads. It is what most people know you for.',
	},
	workshop: {
		id: 'wrapped.archetype.workshop.description',
		defaultMessage:
			'Your downloads were spread across {count} projects, with no single one carrying the rest.',
	},
	globetrotter: {
		id: 'wrapped.archetype.globetrotter.description',
		defaultMessage:
			'Even your top country was only {percent}% of your downloads. The rest came from just about everywhere.',
	},
	loyalist: {
		id: 'wrapped.archetype.loyalist.description',
		defaultMessage: '{percent}% of your downloads were for {loader}. You clearly have a favorite.',
	},
	builder: {
		id: 'wrapped.archetype.builder.description',
		defaultMessage: '{downloads} downloads this year. Not bad at all.',
	},
})

const archetype = computed(() => pickArchetype(props.stats))

const description = computed(() =>
	formatMessage(messages[archetype.value.id], archetypeValues(archetype.value, formatNumber)),
)
</script>
