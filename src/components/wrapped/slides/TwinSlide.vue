<template>
	<SlideLayout>
		<span class="wrapped-rise text-lg font-semibold text-brand md:text-xl">
			{{ formatMessage(messages.eyebrow) }}
		</span>
		<a
			:href="`https://modrinth.com/user/${twin.username}`"
			target="_blank"
			rel="noopener"
			class="wrapped-rise break-words font-extrabold leading-tight text-contrast no-underline hover:underline max-md:text-4xl md:text-6xl"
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
			v-if="twin.shared.length"
			class="wrapped-rise flex flex-wrap gap-1"
			style="animation-delay: 450ms"
		>
			<TagTagItem v-for="tag in twin.shared" :key="tag" :tag="tag" />
		</div>

		<template #visual>
			<div class="flex flex-col gap-5">
				<div class="flex items-center justify-center gap-4">
					<Avatar
						:src="avatarUrl"
						:alt="username"
						size="clamp(5rem, 24vw, 7rem)"
						circle
						class="shrink-0"
					/>
					<LinkIcon
						aria-hidden="true"
						class="shrink-0 text-brand"
						style="width: 2rem; height: 2rem"
					/>
					<a
						:href="`https://modrinth.com/user/${twin.username}`"
						target="_blank"
						rel="noopener"
						class="shrink-0 rounded-full"
					>
						<Avatar
							:src="twin.avatarUrl"
							:alt="twin.username"
							size="clamp(5rem, 24vw, 7rem)"
							circle
						/>
					</a>
				</div>
				<hr class="m-0 w-full border-0 border-t border-solid border-surface-5" />
				<div class="flex flex-col gap-4">
					<a
						v-for="item in projects"
						:key="item.project.id"
						:href="`https://modrinth.com/project/${item.project.slug}`"
						target="_blank"
						rel="noopener"
						class="group flex min-w-0 items-center gap-3 no-underline"
					>
						<Avatar
							:src="item.project.iconUrl"
							:alt="item.project.name"
							size="3.5rem"
							class="shrink-0"
						/>
						<div class="flex min-w-0 flex-col gap-1">
							<span class="truncate text-lg font-bold text-contrast group-hover:underline">
								{{ item.project.name }}
							</span>
							<span class="flex min-w-0 items-center gap-1.5 text-secondary">
								<Avatar
									:src="item.avatarUrl"
									:alt="item.username"
									size="1.25rem"
									circle
									no-shadow
									class="shrink-0"
								/>
								<span class="truncate">{{ item.username }}</span>
							</span>
						</div>
					</a>
				</div>
			</div>
		</template>
	</SlideLayout>
</template>

<script setup lang="ts">
import { LinkIcon } from '@modrinth/assets'
import { Avatar, defineMessages, TagTagItem, useVIntl } from '@modrinth/ui'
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
})

const projects = computed(() => [
	{ project: props.twin.ownProject, username: props.username, avatarUrl: props.avatarUrl },
	{ project: props.twin.project, username: props.twin.username, avatarUrl: props.twin.avatarUrl },
])
</script>
