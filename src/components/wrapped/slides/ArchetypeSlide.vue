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
			<div class="relative">
				<div class="wrapped-rays absolute" aria-hidden="true" />
				<div class="wrapped-pop relative mx-auto size-52 md:size-80">
					<component
						:is="ARCHETYPE_ILLUSTRATIONS[archetype.id]"
						class="block"
						style="width: 100%; height: 100%"
						aria-hidden="true"
					/>
				</div>
			</div>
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
	explorer: { id: 'wrapped.archetype.explorer.title', defaultMessage: 'The Explorer' },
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
		defaultMessage: '{times, number}x the usual downloads on {date}',
	},
	rising: {
		id: 'wrapped.archetype.rising.fact',
		defaultMessage: '{times, number}x the monthly downloads since July',
	},
	specialist: {
		id: 'wrapped.archetype.specialist.fact',
		defaultMessage: '{project} brought in {percent}% of downloads',
	},
	workshop: {
		id: 'wrapped.archetype.workshop.fact',
		defaultMessage: 'Downloads spread across {count, plural, one {# project} other {# projects}}',
	},
	explorer: {
		id: 'wrapped.archetype.explorer.fact',
		defaultMessage: 'Downloads from all over the world',
	},
	loyalist: {
		id: 'wrapped.archetype.loyalist.fact',
		defaultMessage: '{percent}% of downloads for {loader}',
	},
	builder: {
		id: 'wrapped.archetype.builder.fact',
		defaultMessage: '{downloads, plural, one {# download} other {# downloads}} this year',
	},
} satisfies Record<ArchetypeId, unknown>)

// Turns the raw numbers into the text the messages show
export function archetypeValues({ values }: Archetype): Record<string, string | number> {
	const formatted: Record<string, string | number> = { ...values }
	if (typeof values.date === 'string') {
		formatted.date = formatDay(values.date, i18n.global.locale.value)
	}
	if (typeof values.loader === 'string') formatted.loader = loaderName(values.loader)
	return formatted
}
</script>

<script setup lang="ts">
import { useVIntl } from '@modrinth/ui'
import { type Component, computed } from 'vue'

import BuilderIllustration from '../../../assets/illustrations/wrapped/archetype/builder.svg?component'
import ExplorerIllustration from '../../../assets/illustrations/wrapped/archetype/explorer.svg?component'
import LoyalistIllustration from '../../../assets/illustrations/wrapped/archetype/loyalist.svg?component'
import ModpackIllustration from '../../../assets/illustrations/wrapped/archetype/modpack.svg?component'
import RisingIllustration from '../../../assets/illustrations/wrapped/archetype/rising.svg?component'
import SpecialistIllustration from '../../../assets/illustrations/wrapped/archetype/specialist.svg?component'
import ViralIllustration from '../../../assets/illustrations/wrapped/archetype/viral.svg?component'
import WorkshopIllustration from '../../../assets/illustrations/wrapped/archetype/workshop.svg?component'
import { pickArchetype } from '../../../features/wrapped/archetype'
import type { WrappedStats } from '../../../features/wrapped/stats'
import SlideLayout from './SlideLayout.vue'

const props = defineProps<{ stats: WrappedStats }>()

const { formatMessage } = useVIntl()

const ARCHETYPE_ILLUSTRATIONS: Record<ArchetypeId, Component> = {
	modpack: ModpackIllustration,
	viral: ViralIllustration,
	rising: RisingIllustration,
	specialist: SpecialistIllustration,
	workshop: WorkshopIllustration,
	explorer: ExplorerIllustration,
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
			'On {date} you got {times, number}x your usual daily downloads. Someone, somewhere, shared a link.',
	},
	rising: {
		id: 'wrapped.archetype.rising.description',
		defaultMessage:
			'From July on you got {times, number}x the monthly downloads of the first half. Whatever you did over the summer, it worked.',
	},
	specialist: {
		id: 'wrapped.archetype.specialist.description',
		defaultMessage:
			'{project} brought in {percent}% of your downloads. It is what most people know you for.',
	},
	workshop: {
		id: 'wrapped.archetype.workshop.description',
		defaultMessage:
			'Your downloads were spread across {count, plural, one {# project} other {# projects}}, with no single one carrying the rest.',
	},
	explorer: {
		id: 'wrapped.archetype.explorer.description',
		defaultMessage:
			'Even your top country was only {percent}% of your downloads. The rest came from just about everywhere.',
	},
	loyalist: {
		id: 'wrapped.archetype.loyalist.description',
		defaultMessage: '{percent}% of your downloads were for {loader}. You clearly have a favorite.',
	},
	builder: {
		id: 'wrapped.archetype.builder.description',
		defaultMessage:
			'{downloads, plural, one {# download} other {# downloads}} this year. Not bad at all.',
	},
})

const archetype = computed(() => pickArchetype(props.stats))

const description = computed(() =>
	formatMessage(messages[archetype.value.id], archetypeValues(archetype.value)),
)
</script>

<style>
/* Drawn with the illustration, so it stays centred on it in either layout */
.wrapped-rays {
	left: 50%;
	top: 50%;
	width: 1800px;
	height: 1800px;
	translate: -50% -50%;
	background: repeating-conic-gradient(
		color-mix(in srgb, var(--color-brand) 14%, transparent) 0deg 7deg,
		transparent 7deg 20deg
	);
	-webkit-mask-image: radial-gradient(circle, black, transparent 45%);
	mask-image: radial-gradient(circle, black, transparent 45%);
	animation: wrapped-rays-spin 90s linear infinite;
}

@keyframes wrapped-rays-spin {
	to {
		rotate: 360deg;
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-rays {
		animation: none;
	}
}
</style>
