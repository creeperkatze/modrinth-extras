<template>
	<div
		v-if="slug"
		class="my-3 flex flex-col gap-3 rounded-2xl border border-solid border-surface-4 bg-surface-3 p-4"
	>
		<h2 class="m-0 text-lg font-semibold text-contrast">
			{{ formatMessage(messages.title) }}
		</h2>
		<div class="flex flex-col gap-1">
			<label class="text-sm font-medium text-secondary">
				Project types
			</label>

			<MultiSelect
				v-model="selectedTypes"
				:options="moderationProjectTypes"
				placeholder="Select project types"
				:max-tag-rows="2"
				:max-height="280"
				searchable
				clearable
			/>
		</div>
		<div class="flex min-w-0 max-w-full flex-col gap-3">
			<div v-if="loading" class="flex w-full min-w-0 max-w-full items-start gap-2 font-normal">
				<LoaderCircleIcon class="mt-0.5 shrink-0 animate-spin" />
				<span class="min-w-0 flex-1 break-words leading-tight"> Loading </span>
			</div>
			<div
				v-else-if="error"
				class="flex w-full min-w-0 max-w-full items-start gap-2 font-normal text-secondary"
			>
				<TriangleAlertIcon aria-hidden="true" class="mt-0.5 shrink-0" />
				<span class="min-w-0 flex-1 break-words leading-tight"> Failed to load dependants </span>
			</div>
			<div
				v-else-if="dependants.length === 0"
				class="flex w-full min-w-0 max-w-full items-start gap-2 font-normal text-secondary"
			>
				<XIcon aria-hidden="true" class="mt-0.5 shrink-0" />
				<span class="min-w-0 flex-1 break-words leading-tight"> No dependants found </span>
			</div>
			<ScrollablePanel v-else class="[&__.scrollable-pane]:max-h-96">
				<ul class="m-0 flex list-none flex-col gap-3 p-0 pr-2">
					<li v-for="dependant in dependants" :key="dependant.project_id">
						<a
							:href="`https://modrinth.com/${dependant.project_type}/${dependant.slug}`"
							target="_blank"
							rel="noopener"
							class="flex w-full min-w-0 max-w-full items-center gap-2 font-normal hover:underline"
						>
							<Avatar :src="dependant.icon_url" alt="" size="1.5em" no-shadow class="shrink-0" />
							<span class="min-w-0 flex-1 truncate text-primary !font-medium">
								{{ dependant.title }}
							</span>
						</a>
					</li>
				</ul>
			</ScrollablePanel>
		</div>
	</div>
</template>

<script setup lang="ts">
import { XIcon } from '@lucide/vue'
import { LoaderCircleIcon, TriangleAlertIcon } from '@modrinth/assets'
import { Avatar, defineMessages, MultiSelect, ScrollablePanel, useVIntl } from '@modrinth/ui'
import { onMounted, ref, watch } from 'vue'

import { modrinthClient } from '../../api/client'
import { moderationProjectTypes } from "@@/modrinth/apps/frontend/src/helpers/moderation-queue.ts";

const { formatMessage } = useVIntl()
const messages = defineMessages({
	title: { id: 'dependantsSidebar.title', defaultMessage: 'Dependants' },
})

const props = defineProps<{ pageUrl: string }>()

const selectedTypes = ref(['mod', 'resourcepack', 'modpack'])

const slug = new URL(props.pageUrl).pathname.match(
	/^\/(mod|plugin|datapack|shader|resourcepack|modpack|server)\/([^/]+)/,
)?.[2]

const dependants = ref<Array<{ project_id: string; slug: string; title: string; icon_url: string; project_type: string }>>(
	[],
)
const loading = ref(true)
const error = ref(false)

async function fetchDependants() {
	if (!slug || selectedTypes.value.length === 0) {
		dependants.value = []
		return
	}

	loading.value = true
	error.value = false

	try {
		const project = await modrinthClient.labrinth.projects_v2.get(slug)

		const typesFilter = selectedTypes.value
			.map((type) => `\`${type}\``)
			.join(', ')

		const result = await modrinthClient.labrinth.projects_v2.search({
			new_filters: `compatible_dependency_project_ids = \`${project.id}\` AND project_types IN [${typesFilter}]`,
			limit: 100,
			index: 'downloads',
		})

		const candidates = result.hits

		const verified = await Promise.all(
			candidates.map(async (candidate) => {
				const versions = await modrinthClient.labrinth.versions_v3.getProjectVersions(
					candidate.project_id,
					{ include_changelog: false, apiVersion: 3 },
				)

				const sortedVersions = versions.sort(
					(a, b) =>
						new Date(b.date_published).getTime() -
						new Date(a.date_published).getTime(),
				)

				const checked = new Set<string>()

				for (const version of sortedVersions) {
					const gameVersions = Array.isArray(version.game_versions)
						? version.game_versions
						: [null]

					const loaders = Array.isArray(version.loaders)
						? version.loaders
						: [null]

					const combinations = gameVersions.flatMap(gameVersion =>
						loaders.map(loader => `${gameVersion ?? '*'}:${loader ?? '*'}`),
					)

					const isLatestForCombination = combinations.some(key => {
						if (checked.has(key)) return false
						checked.add(key)
						return true
					})

					if (
						isLatestForCombination &&
						version.dependencies?.some(
							dependency => dependency.project_id === project.id,
						)
					) return candidate
				}

				return null
			}),
		)

		dependants.value = verified.filter(project => project !== null)
	} catch (err) {
		console.error('[Modrinth Extras] Failed to load dependants:', err)
		error.value = true
	} finally {
		loading.value = false
	}
}

onMounted(fetchDependants)
watch(selectedTypes, fetchDependants)
</script>
