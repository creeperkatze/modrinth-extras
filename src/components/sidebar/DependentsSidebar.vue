<template>
	<div
		v-if="slug"
		class="my-3 flex flex-col gap-3 rounded-2xl border border-solid border-surface-4 bg-surface-3 p-4"
	>
		<h2 class="m-0 text-lg font-semibold text-contrast">
			{{ formatMessage(messages.title) }}
			<LoaderCircleIcon
				v-if="loading"
				class="size-4 animate-spin text-secondary"
				aria-label="Loading dependents"
			/>
		</h2>
		<div class="flex flex-col gap-1">
			<label class="text-base font-medium text-secondary">
				{{ formatMessage(messages.types) }}
			</label>

			<MultiSelect
				v-model="selectedTypes"
				:options="types"
				:placeholder="formatMessage(messages.select)"
				:max-tag-rows="2"
				:max-height="280"
				searchable
				clearable
			/>
		</div>
		<div class="flex min-w-0 max-w-full flex-col gap-3">
			<div
				v-if="initialLoading || filterLoading"
				class="flex w-full min-w-0 max-w-full items-start gap-2 font-normal"
			>
				<LoaderCircleIcon class="mt-0.5 shrink-0 animate-spin" />
				<span class="min-w-0 flex-1 break-words leading-tight">
					{{ formatMessage(messages.loading) }}
				</span>
			</div>
			<div
				v-else-if="error"
				class="flex w-full min-w-0 max-w-full items-start gap-2 font-normal text-secondary"
			>
				<TriangleAlertIcon aria-hidden="true" class="mt-0.5 shrink-0" />
				<span class="min-w-0 flex-1 break-words leading-tight">
					{{ formatMessage(messages.loadError) }}
				</span>
			</div>
			<div
				v-else-if="dependents.length === 0"
				class="flex w-full min-w-0 max-w-full items-start gap-2 font-normal text-secondary"
			>
				<XIcon aria-hidden="true" class="mt-0.5 shrink-0" />
				<span class="min-w-0 flex-1 break-words leading-tight">
					{{ formatMessage(messages.noneFound) }}
				</span>
			</div>
			<ScrollablePanel v-else class="[&__.scrollable-pane]:max-h-96">
				<ul class="m-0 flex list-none flex-col gap-3 p-0 pr-2">
					<li v-for="dependent in dependents" :key="dependent.project_id">
						<a
							:href="`https://modrinth.com/${dependent.project_type}/${dependent.slug}`"
							target="_blank"
							rel="noopener"
							class="flex w-full min-w-0 max-w-full items-center gap-2 font-normal hover:underline"
						>
							<Avatar :src="dependent.icon_url" alt="" size="1.5em" no-shadow class="shrink-0" />
							<span class="min-w-0 flex-1 truncate text-primary !font-medium">
								{{ dependent.title }}
							</span>
						</a>
					</li>
				</ul>
			</ScrollablePanel>
		</div>

		<PaginationSkeleton v-if="initialLoading || filterLoading" class="mx-auto" />
		<Pagination
			v-else-if="totalPages > 1 && !error"
			class="mx-auto"
			role="group"
			aria-label="Dependents pagination"
			:page="currentPage"
			:count="totalPages"
			@switch-page="handlePageChange"
		/>
	</div>
</template>

<script setup lang="ts">
import { XIcon } from '@lucide/vue'
import { LoaderCircleIcon, TriangleAlertIcon } from '@modrinth/assets'
import {
	Avatar,
	defineMessages,
	MultiSelect,
	ScrollablePanel,
	Pagination,
	useVIntl,
} from '@modrinth/ui'
import { computed, onMounted, ref, watch } from 'vue'

import { modrinthClient } from '../../api/client'
import { PROJECT_TYPES } from '../../entrypoints/popup/search/project-types'
import PaginationSkeleton from '../project/reviews/PaginationSkeleton.vue'

const { formatMessage } = useVIntl()
const messages = defineMessages({
	title: { id: 'dependentsSidebar.title', defaultMessage: 'Dependents' },
	loading: { id: 'dependentsSidebar.loading', defaultMessage: 'Loading' },
	loadError: { id: 'dependentsSidebar.loadError', defaultMessage: 'Failed to load dependents' },
	noneFound: { id: 'dependentsSidebar.noneFound', defaultMessage: 'No dependents found' },
	types: { id: 'dependentsSidebar.types', defaultMessage: 'Project Types' },
	select: { id: 'dependentsSidebar.select', defaultMessage: 'Select project types' },
})

const props = defineProps<{ pageUrl: string }>()

const types = PROJECT_TYPES.map(({ searchType, label }) => ({
	value: searchType,
	label: formatMessage(label),
}))
const selectedTypes = ref(types.map((type) => type.value))

const slug = new URL(props.pageUrl).pathname.match(
	/^\/(mod|plugin|datapack|shader|resourcepack|modpack|server)\/([^/]+)/,
)?.[2]

const dependents = ref<
	Array<{ project_id: string; slug: string; title: string; icon_url: string; project_type: string }>
>([])

const currentPage = ref(1)
const pageSize = 15
const totalDependents = ref(0)

const totalPages = computed(() => Math.ceil(totalDependents.value / pageSize))

function handlePageChange(page: number) {
	currentPage.value = page
	fetchDependents()
}

/**
 * `true` on first request, changing `selectedTypes`, and changing page
 *
 * Basically whenever an API request is in progress
 */
const loading = ref(false)
/** `true` before and on first request */
const initialLoading = ref(true)
/** `true` when changing `selectedTypes` */
const filterLoading = ref(false)
const error = ref(false)
let requestId = 0

async function fetchDependents(showLoading = false) {
	const currentRequestId = ++requestId

	try {
		error.value = false

		if (!slug || selectedTypes.value.length === 0) {
			dependents.value = []
			totalDependents.value = 0
			return
		}

		if (showLoading) {
			filterLoading.value = true
		}

		loading.value = true

		const project = await modrinthClient.labrinth.projects_v2.get(slug)

		if (currentRequestId !== requestId) return
		const typesFilter = selectedTypes.value.map((type) => `\`${type}\``).join(', ')

		const result = await modrinthClient.labrinth.projects_v2.search({
			new_filters: `compatible_dependency_project_ids = \`${project.id}\` AND project_types IN [${typesFilter}]`,
			limit: pageSize,
			offset: (currentPage.value - 1) * pageSize,
			index: 'downloads',
		})

		if (currentRequestId !== requestId) return
		dependents.value = result.hits
		totalDependents.value = result.total_hits
	} catch (err) {
		if (currentRequestId !== requestId) return
		console.error('[Modrinth Extras] Failed to load dependents:', err)
		error.value = true
	} finally {
		if (currentRequestId === requestId) {
			loading.value = false
			initialLoading.value = false
			filterLoading.value = false
		}
	}
}

onMounted(fetchDependents)
watch(selectedTypes, () => {
	currentPage.value = 1
	fetchDependents(true)
})
</script>
