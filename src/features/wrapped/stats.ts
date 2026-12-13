import type { Labrinth } from '@modrinth/api-client'
import { storage } from '@wxt-dev/storage'

import { modrinthClient } from '../../api/client'
import { chunk } from '../../utils/array'
import { DAY_MS } from '../../utils/time'
import { type CreatorTwin, findCreatorTwin } from './twin'

export interface WrappedProject {
	id: string
	name: string
	slug: string
	iconUrl: string | null
}

export interface RankedEntry {
	key: string
	downloads: number
}

export interface RankedProject {
	project: WrappedProject
	downloads: number
}

export type DownloadReason = Labrinth.Analytics.v3.DownloadReason

export interface WrappedStats {
	year: number
	// The last day counted, since the year may not be over yet
	until: string
	projectCount: number
	downloads: number
	views: number
	revenue: number
	playtimeSeconds: number
	monthlyDownloads: number[]
	monthlyViews: number[]
	// One entry per day from January 1
	dailyDownloads: number[]
	bestDay: { date: string; downloads: number } | null
	topProjects: RankedProject[]
	countries: RankedEntry[]
	loaders: RankedEntry[]
	gameVersions: RankedEntry[]
	reasons: Partial<Record<DownloadReason, number>>
	modpackDownloads: number
	// Public modpacks that include a project now, since search can't look back in time
	modpackCount: number
	topModpacks: RankedProject[]
	twin: CreatorTwin | null
}

// The website sends at most this many projects per analytics request
const PROJECT_IDS_PER_REQUEST = 40
const TOP_LIMIT = 5
const MODPACK_IDS_PER_SEARCH = 50
const CACHE_MAX_AGE = 6 * 60 * 60_000

interface CachedStats {
	key: string
	savedAt: number
	stats: WrappedStats
}

const cacheItem = storage.defineItem<CachedStats | null>('local:wrappedStats', {
	defaultValue: null,
})

function toProject(project: Labrinth.Projects.v3.Project): WrappedProject {
	return {
		id: project.id,
		name: project.name,
		slug: project.slug ?? project.id,
		iconUrl: project.icon_url ?? null,
	}
}

// Ends at the start of today, so every day counted is complete
function yearRange(year: number, now = new Date()) {
	const start = Date.UTC(year, 0, 1)
	const yearEnd = Date.UTC(year + 1, 0, 1)
	const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
	const end = Math.min(yearEnd, today)
	const days = Math.max(1, Math.round((end - start) / DAY_MS))
	return { start, end: start + days * DAY_MS, days }
}

type ReturnMetrics = Labrinth.Analytics.v3.ReturnMetrics

async function fetchMetrics(
	projectIds: string[],
	range: { start: number; end: number },
	slices: number,
	metrics: ReturnMetrics,
): Promise<Labrinth.Analytics.v3.FetchResponse[]> {
	return Promise.all(
		chunk(projectIds, PROJECT_IDS_PER_REQUEST).map((batch) =>
			modrinthClient.labrinth.analytics_v3.fetch({
				time_range: {
					start: new Date(range.start).toISOString(),
					end: new Date(range.end).toISOString(),
					resolution: { slices },
				},
				project_ids: batch,
				return_metrics: metrics,
			}),
		),
	)
}

function downloadPoints(responses: Labrinth.Analytics.v3.FetchResponse[]) {
	const points: Extract<Labrinth.Analytics.v3.AnalyticsData, { metric_kind: 'downloads' }>[] = []
	for (const response of responses) {
		for (const slice of response.metrics) {
			for (const point of slice) {
				if (point.metric_kind === 'downloads') points.push(point)
			}
		}
	}
	return points
}

function rankBy<T>(
	points: T[],
	key: (point: T) => string | null | undefined,
	value: (point: T) => number,
): RankedEntry[] {
	const totals = new Map<string, number>()
	for (const point of points) {
		const name = key(point)
		// Points the API couldn't attribute come back as an empty key or "unknown"
		if (!name || name === 'unknown') continue
		totals.set(name, (totals.get(name) ?? 0) + value(point))
	}
	return [...totals]
		.map(([name, downloads]) => ({ key: name, downloads }))
		.filter((entry) => entry.downloads > 0)
		.sort((a, b) => b.downloads - a.downloads)
}

// The same search as the modpacks sidebar, for every project at once
async function fetchModpacks(
	projectIds: string[],
): Promise<{ count: number; top: RankedProject[] }> {
	const results = await Promise.all(
		chunk(projectIds, MODPACK_IDS_PER_SEARCH).map((batch) =>
			modrinthClient.labrinth.projects_v2.search({
				new_filters: `compatible_dependency_project_ids IN [${batch.map((id) => `\`${id}\``).join(', ')}] AND project_types = \`modpack\``,
				index: 'downloads',
				limit: TOP_LIMIT,
			}),
		),
	)
	const hits = new Map(results.flatMap((result) => result.hits).map((hit) => [hit.project_id, hit]))
	return {
		count: results.reduce((total, result) => total + result.total_hits, 0),
		top: [...hits.values()]
			.sort((a, b) => b.downloads - a.downloads)
			.slice(0, TOP_LIMIT)
			.map((hit) => ({
				project: {
					id: hit.project_id,
					name: hit.title,
					slug: hit.slug,
					iconUrl: hit.icon_url || null,
				},
				downloads: hit.downloads,
			})),
	}
}

async function computeStats(userId: string, year: number): Promise<WrappedStats> {
	const owned = await modrinthClient.request<Labrinth.Projects.v3.Project[]>(
		`/user/${userId}/projects`,
		{ api: 'labrinth', version: 3 },
	)
	const projects = new Map(owned.map((project) => [project.id, toProject(project)]))
	const projectIds = [...projects.keys()]
	const range = yearRange(year)
	const untilDate = new Date(range.end - DAY_MS).toISOString().slice(0, 10)

	const stats: WrappedStats = {
		year,
		until: untilDate,
		projectCount: projectIds.length,
		downloads: 0,
		views: 0,
		revenue: 0,
		playtimeSeconds: 0,
		monthlyDownloads: Array.from({ length: 12 }, () => 0),
		monthlyViews: Array.from({ length: 12 }, () => 0),
		dailyDownloads: [],
		bestDay: null,
		topProjects: [],
		countries: [],
		loaders: [],
		gameVersions: [],
		reasons: {},
		modpackDownloads: 0,
		modpackCount: 0,
		topModpacks: [],
		twin: null,
	}
	if (!projectIds.length) return stats

	// One slice per day for the totals, one slice for every breakdown
	const [daily, byCountry, byLoader, byGameVersion, byReason, modpacks] = await Promise.all([
		fetchMetrics(projectIds, range, range.days, {
			project_downloads: { bucket_by: ['project_id'] },
			project_views: { bucket_by: ['project_id'] },
			project_revenue: { bucket_by: ['project_id'] },
		}),
		fetchMetrics(projectIds, range, 1, {
			project_downloads: { bucket_by: ['country'] },
			project_playtime: { bucket_by: ['project_id'] },
		}),
		fetchMetrics(projectIds, range, 1, { project_downloads: { bucket_by: ['loader'] } }),
		fetchMetrics(projectIds, range, 1, { project_downloads: { bucket_by: ['game_version'] } }),
		fetchMetrics(projectIds, range, 1, { project_downloads: { bucket_by: ['reason'] } }),
		fetchModpacks(projectIds),
	])

	const dailyDownloads = Array.from({ length: range.days }, () => 0)
	const projectDownloads = new Map<string, number>()
	for (const response of daily) {
		response.metrics.forEach((slice, day) => {
			for (const point of slice) {
				if (point.metric_kind === 'downloads') {
					dailyDownloads[day] = (dailyDownloads[day] ?? 0) + point.downloads
					projectDownloads.set(
						point.source_project,
						(projectDownloads.get(point.source_project) ?? 0) + point.downloads,
					)
				} else if (point.metric_kind === 'views') {
					stats.views += point.views
					const month = new Date(range.start + day * DAY_MS).getUTCMonth()
					stats.monthlyViews[month]! += point.views
				} else if (point.metric_kind === 'revenue') {
					const value = Number.parseFloat(point.revenue)
					if (Number.isFinite(value)) stats.revenue += value
				}
			}
		})
	}

	stats.dailyDownloads = dailyDownloads
	dailyDownloads.forEach((downloads, day) => {
		const date = new Date(range.start + day * DAY_MS)
		stats.downloads += downloads
		stats.monthlyDownloads[date.getUTCMonth()]! += downloads
		if (downloads > (stats.bestDay?.downloads ?? 0)) {
			stats.bestDay = { date: date.toISOString().slice(0, 10), downloads }
		}
	})

	stats.topProjects = rankBy(
		[...projectDownloads],
		([id]) => id,
		([, downloads]) => downloads,
	)
		.slice(0, TOP_LIMIT)
		.flatMap(({ key, downloads }) => {
			const project = projects.get(key)
			return project ? [{ project, downloads }] : []
		})

	const countryPoints = downloadPoints(byCountry)
	stats.countries = rankBy(
		countryPoints,
		// The API marks downloads from an unknown country as XX
		(point) => (point.country === 'XX' ? null : point.country),
		(point) => point.downloads,
	).slice(0, TOP_LIMIT)
	for (const response of byCountry) {
		for (const point of response.metrics.flat()) {
			if (point.metric_kind === 'playtime') stats.playtimeSeconds += point.seconds
		}
	}

	stats.loaders = rankBy(
		downloadPoints(byLoader),
		(point) => point.loader,
		(point) => point.downloads,
	).slice(0, TOP_LIMIT)
	stats.gameVersions = rankBy(
		downloadPoints(byGameVersion),
		(point) => point.game_version,
		(point) => point.downloads,
	).slice(0, TOP_LIMIT)

	for (const { key, downloads } of rankBy(
		downloadPoints(byReason),
		(point) => point.reason,
		(point) => point.downloads,
	)) {
		stats.reasons[key as DownloadReason] = downloads
	}

	stats.modpackDownloads = stats.reasons.modpack ?? 0
	stats.modpackCount = modpacks.count
	stats.topModpacks = modpacks.top

	// A bonus slide, so a failed search only skips it
	stats.twin = await findCreatorTwin(
		userId,
		owned,
		stats.topProjects.map(({ project }) => project.id),
		stats.gameVersions.map(({ key }) => key),
	).catch((err) => {
		console.error('[Modrinth Extras] Failed to find the creator twin:', err)
		return null
	})

	return stats
}

export async function loadWrappedStats(userId: string, year: number): Promise<WrappedStats> {
	// Bumped when the stats change shape
	const key = `9:${userId}:${year}`
	const cached = await cacheItem.getValue()
	const fresh = !!cached && Date.now() - cached.savedAt < CACHE_MAX_AGE
	// Older versions also saved empty results
	if (cached?.key === key && fresh && cached.stats.downloads > 0) return cached.stats

	const stats = await computeStats(userId, year)
	console.log(
		`[Modrinth Extras] Wrapped: Loaded ${stats.projectCount} projects with ${stats.downloads} downloads`,
	)
	// An empty result may be a hiccup, so it is fetched again next time
	if (stats.downloads > 0) await cacheItem.setValue({ key, savedAt: Date.now(), stats })
	return stats
}
