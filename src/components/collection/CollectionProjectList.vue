<template>
	<section
		class="flex flex-col gap-3"
		:class="{ 'rounded-2xl border border-solid border-surface-5 bg-surface-2 p-4': !flat }"
	>
		<span v-if="flat" class="text-sm font-medium leading-5 text-primary">{{ title }}</span>
		<div v-else class="flex flex-col gap-0.5">
			<div class="flex items-center gap-2">
				<span class="font-semibold text-contrast">{{ title }}</span>
				<TagItem v-if="items.length > 0" class="border-surface-3 bg-surface-3">
					{{ items.length }}
				</TagItem>
				<span v-if="aside" class="ml-auto text-sm text-secondary">{{ aside }}</span>
			</div>
			<span v-if="description" class="text-sm text-secondary">{{ description }}</span>
		</div>
		<slot />
		<ul
			v-if="items.length > 0"
			class="m-0 flex list-none flex-col gap-3 p-0"
			:class="{ 'opacity-60': muted }"
		>
			<li v-for="item in items" :key="item.key" class="flex items-center gap-3">
				<Avatar
					:src="item.project.iconUrl"
					:alt="item.project.name"
					:tint-by="item.project.id"
					size="3rem"
					no-shadow
					class="shrink-0 !rounded-[14px]"
				/>
				<div class="flex min-w-0 flex-1 flex-col gap-0.5">
					<div class="flex min-w-0 items-center gap-1">
						<component
							:is="PROJECT_TYPE_ICONS[item.kind]"
							v-if="item.kind"
							v-tooltip="kindLabel(item.kind)"
							class="mx-0.5 size-5 shrink-0 text-icon"
							:aria-label="kindLabel(item.kind)"
						/>
						<a
							:href="`https://modrinth.com/project/${item.project.slug}`"
							target="_blank"
							rel="noopener"
							class="min-w-0 truncate font-semibold leading-6 text-contrast hover:underline"
						>
							{{ item.project.name }}
						</a>
					</div>
					<div v-if="item.tags" class="flex min-w-0 flex-wrap items-center gap-1">
						<TagItem v-if="item.tags.gameVersion" class="border-surface-3 bg-surface-3">
							{{ item.tags.gameVersion }}
						</TagItem>
						<TagItem
							v-for="loader in item.tags.loaders.slice(0, MAX_LOADER_TAGS)"
							:key="loader"
							class="border-surface-3 bg-surface-3"
							:style="`--_color: var(--color-platform-${loader})`"
						>
							<component :is="getLoaderIcon(loader)" v-if="getLoaderIcon(loader)" />
							{{ formatLoader(formatMessage, loader) }}
						</TagItem>
						<TagItem
							v-if="item.tags.loaders.length > MAX_LOADER_TAGS"
							v-tooltip="loaderNames(item.tags.loaders.slice(MAX_LOADER_TAGS))"
							class="border-surface-3 bg-surface-3"
						>
							+{{ item.tags.loaders.length - MAX_LOADER_TAGS }}
						</TagItem>
					</div>
					<span v-else-if="item.versionNumber" class="truncate text-sm leading-5 text-secondary">
						{{ item.versionNumber }}
					</span>
				</div>
				<TagItem v-if="item.badge" class="shrink-0 border-surface-3 bg-surface-3">
					{{ item.badge }}
				</TagItem>
				<SpinnerIcon
					v-if="item.status === 'active'"
					class="size-5 shrink-0 animate-spin text-secondary"
					aria-hidden="true"
				/>
				<CheckIcon
					v-else-if="item.status === 'done'"
					class="size-5 shrink-0 text-brand"
					aria-hidden="true"
				/>
				<XIcon
					v-else-if="item.status === 'failed'"
					class="size-5 shrink-0 text-red"
					aria-hidden="true"
				/>
			</li>
		</ul>
	</section>
</template>

<script setup lang="ts">
import { CheckIcon, getLoaderIcon, SpinnerIcon, XIcon } from '@modrinth/assets'
import {
	Avatar,
	formatLoader,
	getProjectTypeTitleMessage,
	PROJECT_TYPE_ICONS,
	TagItem,
	useVIntl,
} from '@modrinth/ui'

import type { CollectionProject, ContentKind } from '../../features/collection-download/collection'
import type { FileStatus } from '../../features/collection-download/files'

export interface ProjectListItem {
	key: string
	project: CollectionProject
	kind: ContentKind | null
	versionNumber?: string
	// Shown instead of the version number when the files are for different versions and loaders
	tags?: { gameVersion?: string; loaders: string[] }
	badge?: string
	status?: FileStatus
}

defineProps<{
	title: string
	items: ProjectListItem[]
	description?: string
	aside?: string
	muted?: boolean
	// Without the card and its header, like the lists in the Modrinth App's download manager
	flat?: boolean
}>()

// As many as in the versions table on Modrinth
const MAX_LOADER_TAGS = 3

const { formatMessage } = useVIntl()

function kindLabel(kind: ContentKind): string {
	return formatMessage(getProjectTypeTitleMessage(kind), { count: 1 })
}

function loaderNames(loaders: string[]): string {
	return loaders.map((loader) => formatLoader(formatMessage, loader)).join(', ')
}
</script>
