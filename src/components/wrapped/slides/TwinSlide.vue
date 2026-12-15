<template>
	<SlideLayout>
		<span class="wrapped-rise text-lg font-semibold text-brand md:text-xl">
			{{ formatMessage(messages.eyebrow) }}
		</span>
		<a
			:href="`https://modrinth.com/user/${twin.username}`"
			target="_blank"
			rel="noopener"
			class="wrapped-rise truncate font-extrabold leading-tight text-contrast no-underline hover:underline max-md:text-4xl md:text-6xl"
			style="animation-delay: 150ms"
		>
			{{ twin.username }}
		</a>
		<span
			class="wrapped-rise text-lg leading-snug text-secondary md:text-xl"
			style="animation-delay: 300ms"
		>
			{{
				formatMessage(messages.caption, {
					project: twin.project.name,
					ownProject: twin.ownProject.name,
				})
			}}
		</span>
		<div
			v-if="tags.length"
			class="wrapped-rise flex flex-wrap gap-2"
			style="animation-delay: 450ms"
		>
			<span
				v-for="tag in tags"
				:key="tag"
				class="rounded-full bg-surface-4 px-3 py-1 text-sm font-semibold text-primary"
			>
				{{ tag }}
			</span>
		</div>

		<template #visual>
			<div class="flex flex-col items-center max-md:gap-4 md:gap-6">
				<div class="flex items-center">
					<Avatar
						:src="avatarUrl"
						:alt="username"
						size="clamp(5rem, 24vw, 7rem)"
						circle
						class="shrink-0"
					/>
					<span
						class="wrapped-twin-link z-10 -mx-4 flex size-12 shrink-0 items-center justify-center rounded-full text-brand"
					>
						<LinkIcon aria-hidden="true" style="width: 1.5rem; height: 1.5rem" />
					</span>
					<a
						:href="`https://modrinth.com/user/${twin.username}`"
						target="_blank"
						rel="noopener"
						class="shrink-0"
					>
						<Avatar
							:src="twin.avatarUrl"
							:alt="twin.username"
							size="clamp(5rem, 24vw, 7rem)"
							circle
						/>
					</a>
				</div>
				<div class="grid w-full grid-cols-2 gap-3">
					<a
						v-for="item in projects"
						:key="item.project.id"
						:href="`https://modrinth.com/project/${item.project.slug}`"
						target="_blank"
						rel="noopener"
						class="group flex min-w-0 flex-col items-center gap-2 text-center no-underline"
					>
						<Avatar :src="item.project.iconUrl" :alt="item.project.name" size="3rem" />
						<span class="w-full truncate text-sm font-semibold text-contrast group-hover:underline">
							{{ item.project.name }}
						</span>
						<span class="text-xs text-secondary">{{ item.label }}</span>
					</a>
				</div>
			</div>
		</template>
	</SlideLayout>
</template>

<script setup lang="ts">
import { LinkIcon } from '@modrinth/assets'
import { Avatar, defineMessages, formatTag, useVIntl } from '@modrinth/ui'
import { computed } from 'vue'

import type { CreatorTwin } from '../../../features/wrapped/twin'
import SlideLayout from './SlideLayout.vue'

const props = defineProps<{ twin: CreatorTwin; username: string; avatarUrl: string | null }>()

const { formatMessage } = useVIntl()

const messages = defineMessages({
	eyebrow: { id: 'wrapped.twin.eyebrow', defaultMessage: 'Your creator twin' },
	caption: {
		id: 'wrapped.twin.caption',
		defaultMessage: 'Their {project} is the closest match to your {ownProject}.',
	},
	yours: { id: 'wrapped.twin.yours', defaultMessage: 'Yours' },
	theirs: { id: 'wrapped.twin.theirs', defaultMessage: 'Theirs' },
})

const tags = computed(() => props.twin.shared.map((tag) => formatTag(formatMessage, tag)))

const projects = computed(() => [
	{ project: props.twin.ownProject, label: formatMessage(messages.yours) },
	{ project: props.twin.project, label: formatMessage(messages.theirs) },
])
</script>

<style>
.wrapped-twin-link {
	background:
		linear-gradient(var(--color-brand-highlight), var(--color-brand-highlight)),
		var(--color-raised-bg);
}
</style>
