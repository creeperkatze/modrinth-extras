<template>
	<div
		v-if="repoInfo"
		class="my-3 flex flex-col gap-3 rounded-2xl border border-solid border-surface-4 bg-surface-3 p-4"
	>
		<h2 class="m-0 text-lg font-semibold text-contrast">
			{{ formatMessage(messages['repositorySidebar.title']) }}
		</h2>
		<div class="flex min-w-0 max-w-full flex-col gap-3">
			<div v-if="loading" class="flex w-full min-w-0 max-w-full items-start gap-2 font-normal">
				<LoaderCircleIcon class="mt-0.5 shrink-0 animate-spin" />
				<span class="min-w-0 flex-1 break-words leading-tight">
					{{ formatMessage(messages['repositorySidebar.loading']) }}
				</span>
			</div>
			<div
				v-else-if="error"
				class="flex w-full min-w-0 max-w-full items-start gap-2 font-normal text-secondary"
			>
				<TriangleAlertIcon aria-hidden="true" class="mt-0.5 shrink-0" />
				<span class="min-w-0 flex-1 break-words leading-tight">
					{{ formatMessage(messages['repositorySidebar.loadError']) }}
				</span>
			</div>
			<template v-else>
				<component
					:is="row.href ? 'a' : 'div'"
					v-for="row in statRows"
					:key="row.key"
					:href="row.href"
					:target="row.href ? '_blank' : undefined"
					:rel="row.href ? 'noopener' : undefined"
					class="flex w-full min-w-0 max-w-full items-start gap-2 font-normal"
					:class="row.href ? 'hover:underline' : ''"
				>
					<component :is="row.icon" aria-hidden="true" class="mt-0.5 shrink-0" />
					<span class="min-w-0 flex-1 break-words leading-tight">
						{{ row.text }}
						<ExternalIcon
							v-if="row.href"
							aria-hidden="true"
							class="external-icon ml-1 inline !mb-0 align-[-0.125em]"
						/>
					</span>
				</component>
			</template>
		</div>
	</div>
</template>

<script setup lang="ts">
import { GitForkIcon, GitPullRequestIcon } from '@lucide/vue'
import {
	ExternalIcon,
	IssuesIcon,
	LoaderCircleIcon,
	StarIcon,
	TriangleAlertIcon,
} from '@modrinth/assets'
import { defineMessages, useVIntl } from '@modrinth/ui'
import { useQuery } from '@tanstack/vue-query'
import { computed, onMounted, ref } from 'vue'

import { modrinthClient } from '../../api/client'
import { queryBackground } from '../../core/query'
import {
	detectRepository,
	getRepositoryLinks,
	type RepositoryInfo,
} from '../../features/repository/links'

const { formatMessage } = useVIntl()
const messages = defineMessages({
	'repositorySidebar.title': { id: 'repositorySidebar.title', defaultMessage: 'Repository' },
	'repositorySidebar.loading': { id: 'repositorySidebar.loading', defaultMessage: 'Loading' },
	'repositorySidebar.loadError': {
		id: 'repositorySidebar.loadError',
		defaultMessage: 'Failed to load repository data',
	},
	'repositorySidebar.stars': {
		id: 'repositorySidebar.stars',
		defaultMessage: '{count, plural, one {# star} other {# stars}}',
	},
	'repositorySidebar.openIssues': {
		id: 'repositorySidebar.openIssues',
		defaultMessage: '{count, plural, one {# open issue} other {# open issues}}',
	},
	'repositorySidebar.openPRs': {
		id: 'repositorySidebar.openPRs',
		defaultMessage: '{count, plural, one {# open pull request} other {# open pull requests}}',
	},
	'repositorySidebar.forks': {
		id: 'repositorySidebar.forks',
		defaultMessage: '{count, plural, one {# fork} other {# forks}}',
	},
})

const props = defineProps<{ pageUrl: string }>()

interface RepositoryStats {
	stars?: number
	issues?: number
	prs?: number
	forks?: number
}

const repoInfo = ref<RepositoryInfo | null>(null)

// Kept between visits, since unauthenticated GitHub lookups are tightly rate limited.
const statsQuery = useQuery({
	queryKey: computed(() => ['repository-stats', repoInfo.value?.host, repoInfo.value?.repo]),
	queryFn: () => fetchStats(repoInfo.value as RepositoryInfo),
	enabled: computed(() => repoInfo.value !== null),
})
const stats = computed(() => statsQuery.data.value ?? null)
const { isPending: loading, isError: error } = statsQuery

async function fetchStats(info: RepositoryInfo): Promise<RepositoryStats> {
	const { stats } = await queryBackground<{ stats?: RepositoryStats }>({
		type: 'repository-stats',
		platform: info.platform,
		host: info.host,
		repo: info.repo,
	})
	if (!stats) throw new Error('No repository stats')
	return stats
}

const statRows = computed(() => {
	if (!stats.value || !repoInfo.value) return []
	const links = getRepositoryLinks(repoInfo.value.platform, repoInfo.value.repoUrl)
	const rows: { key: string; icon: unknown; text: string; href?: string }[] = []

	if (stats.value.stars !== undefined) {
		rows.push({
			key: 'stars',
			icon: StarIcon,
			text: formatMessage(messages['repositorySidebar.stars'], {
				count: stats.value.stars,
			}),
			href: links.stars,
		})
	}
	if (stats.value.issues !== undefined) {
		rows.push({
			key: 'issues',
			icon: IssuesIcon,
			text: formatMessage(messages['repositorySidebar.openIssues'], { count: stats.value.issues }),
			href: links.issues,
		})
	}
	if (stats.value.prs !== undefined) {
		rows.push({
			key: 'prs',
			icon: GitPullRequestIcon,
			text: formatMessage(messages['repositorySidebar.openPRs'], { count: stats.value.prs }),
			href: links.prs,
		})
	}
	if (stats.value.forks !== undefined) {
		rows.push({
			key: 'forks',
			icon: GitForkIcon,
			text: formatMessage(messages['repositorySidebar.forks'], {
				count: stats.value.forks,
			}),
			href: links.forks,
		})
	}

	return rows
})

onMounted(async () => {
	try {
		const slug = new URL(props.pageUrl).pathname.match(
			/^\/(mod|plugin|datapack|shader|resourcepack|modpack|server)\/([^/]+)/,
		)?.[2]
		if (!slug) return

		const project = await modrinthClient.labrinth.projects_v3.get(slug)
		const sourceUrl = project.link_urls.source?.url ?? ''

		repoInfo.value = detectRepository(sourceUrl)
	} catch (err) {
		console.error('[Modrinth Extras] Failed to load repository data:', err)
	}
})
</script>
