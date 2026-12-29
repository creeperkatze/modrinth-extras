import { AbstractFeature, type Labrinth, type RequestContext } from '@modrinth/api-client'
import { storage } from '@wxt-dev/storage'

import { DAY_MS } from '../utils/time'

// Puts the signed in account in fake organizations, whose projects have made up analytics

type Project = Labrinth.Projects.v3.Project
type FetchRequest = Labrinth.Analytics.v3.FetchRequest
type FetchResponse = Labrinth.Analytics.v3.FetchResponse
type AnalyticsData = Labrinth.Analytics.v3.AnalyticsData

interface MockProject {
	id: string
	name: string
	summary: string
	organization: string
	type: string
	loaders: string[]
	category: string
	downloads: number
	dailyDownloads: number
}

const ORGANIZATIONS = [
	{ id: 'mock-org-owned', name: 'Cubic Collective', owned: true },
	{ id: 'mock-org-member', name: 'Pixel Guild', owned: false },
]

const PROJECTS: MockProject[] = [
	{
		id: 'mock-project-clockwork',
		name: 'Copper Clockwork',
		summary: 'Adds copper gears and machines',
		organization: 'mock-org-owned',
		type: 'mod',
		loaders: ['fabric', 'neoforge'],
		category: 'technology',
		downloads: 1_240_000,
		dailyDownloads: 2600,
	},
	{
		id: 'mock-project-lanterns',
		name: 'Lantern Lights',
		summary: 'New lanterns for every biome',
		organization: 'mock-org-owned',
		type: 'mod',
		loaders: ['fabric'],
		category: 'decoration',
		downloads: 86_000,
		dailyDownloads: 340,
	},
	{
		id: 'mock-project-isles',
		name: 'Skyward Isles',
		summary: 'Floating islands above the overworld',
		organization: 'mock-org-member',
		type: 'mod',
		loaders: ['fabric', 'neoforge'],
		category: 'worldgen',
		downloads: 410_000,
		dailyDownloads: 1100,
	},
]

const SHARES: Record<string, Record<string, number>> = {
	country: { US: 0.4, DE: 0.25, BR: 0.2, JP: 0.15 },
	loader: { fabric: 0.65, neoforge: 0.35 },
	game_version: { '1.21.1': 0.5, '1.20.1': 0.3, '1.21.4': 0.2 },
	reason: { standalone: 0.45, modpack: 0.35, dependency: 0.15, update: 0.05 },
}

const isMockId = (id: string) => PROJECTS.some((project) => project.id === id)

function toProject(project: MockProject): Project {
	return {
		id: project.id,
		slug: project.id,
		name: project.name,
		summary: project.summary,
		organization: project.organization,
		status: 'approved',
		project_types: [project.type],
		loaders: project.loaders,
		categories: [project.category],
		additional_categories: [],
		game_versions: ['1.21.1'],
		downloads: project.downloads,
		icon_url: null,
	} as unknown as Project
}

function toOrganization(
	{ id, name, owned }: (typeof ORGANIZATIONS)[number],
	userId: string,
): Labrinth.Organizations.v3.Organization {
	const member = (user: string, isOwner: boolean) => ({
		user: { id: user, username: user },
		is_owner: isOwner,
		accepted: true,
	})
	return {
		id,
		slug: id,
		name,
		description: '',
		icon_url: null,
		members: owned
			? [member(userId, true)]
			: [member('mock-organization-owner', true), member(userId, false)],
	} as unknown as Labrinth.Organizations.v3.Organization
}

// Depends only on the day, so every range agrees on the same numbers
function downloadsOn(project: MockProject, day: number): number {
	const phase = PROJECTS.indexOf(project) * 2
	const wave = 1 + 0.25 * Math.sin(day / 6 + phase) + 0.15 * Math.sin(day * 2.3 + phase)
	return Math.round(project.dailyDownloads * wave)
}

function toPoint(kind: AnalyticsData['metric_kind'], downloads: number) {
	switch (kind) {
		case 'downloads':
			return { metric_kind: kind, downloads: Math.round(downloads) }
		case 'views':
			return { metric_kind: kind, views: Math.round(downloads * 0.6) }
		case 'revenue':
			return { metric_kind: kind, revenue: (downloads * 0.0015).toFixed(4) }
		case 'playtime':
			return { metric_kind: kind, seconds: Math.round(downloads * 900) }
	}
}

function mockMetrics(request: FetchRequest, projects: MockProject[]): AnalyticsData[][] {
	const start = new Date(request.time_range.start).getTime()
	const length = new Date(request.time_range.end).getTime() - start
	const { resolution } = request.time_range
	const slices =
		'slices' in resolution ? resolution.slices : Math.ceil(length / (resolution.minutes * 60_000))
	const daysPerSlice = Math.max(1, Math.round(length / slices / DAY_MS))
	const firstDay = Math.floor(start / DAY_MS)

	return Array.from({ length: slices }, (_, slice) =>
		projects.flatMap((project) => {
			let downloads = 0
			for (let day = 0; day < daysPerSlice; day++) {
				downloads += downloadsOn(project, firstDay + slice * daysPerSlice + day)
			}
			return Object.entries(request.return_metrics).flatMap(([metric, options]) => {
				const kind = metric.replace('project_', '') as AnalyticsData['metric_kind']
				const field = options?.bucket_by?.find((name) => name in SHARES)
				const buckets = field ? Object.entries(SHARES[field]!) : [['', 1] as const]
				return buckets.map(
					([value, share]) =>
						({
							source_project: project.id,
							...(field ? { [field]: value } : {}),
							...toPoint(kind, downloads * share),
						}) as AnalyticsData,
				)
			})
		}),
	)
}

// Otherwise results saved by a normal build hide the mock for a while
async function clearCaches() {
	const saved = await storage.snapshot('local')
	const keys = Object.keys(saved).filter(
		(key) => key.startsWith('popupCache:') || key === 'wrappedStats',
	)
	await storage.removeItems(keys.map((key) => `local:${key}` as const))
}

export class MockOrganizationsFeature extends AbstractFeature {
	// Without personal projects the account only has the organization ones
	constructor(private readonly personalProjects: boolean) {
		super({ name: 'mock-organizations' })
		// Only the background, which starts before the popup can open
		if (typeof document === 'undefined') {
			clearCaches().catch((err) =>
				console.error('[Modrinth Extras] Failed to clear caches for the mock:', err),
			)
		}
	}

	async execute<T>(next: () => Promise<T>, context: RequestContext): Promise<T> {
		if (context.options.api !== 'labrinth') return next()
		const method = context.options.method ?? 'GET'
		const [pathname = ''] = context.path.replace(/^\/?/, '/').split('?')

		if (method === 'GET' && /^\/user\/[^/]+\/projects$/.test(pathname)) {
			return this.personalProjects ? next() : ([] as T)
		}

		const user = pathname.match(/^\/user\/([^/]+)\/all-projects$/)
		if (method === 'GET' && user) {
			const real = this.personalProjects
				? ((await next()) as Labrinth.Users.v3.AllProjectsResponse)
				: { projects: [], organizations: {} }
			const userId = decodeURIComponent(user[1]!)
			return {
				projects: [...real.projects, ...PROJECTS.map(toProject)],
				organizations: {
					...real.organizations,
					...Object.fromEntries(ORGANIZATIONS.map((org) => [org.id, toOrganization(org, userId)])),
				},
			} as T
		}

		if (method === 'POST' && pathname === '/analytics') {
			const request = context.options.body as FetchRequest
			const ids = request.project_ids ?? []
			const mocked = PROJECTS.filter((project) => ids.includes(project.id))
			if (!mocked.length) return next()

			const metrics = mockMetrics(request, mocked)
			const realIds = ids.filter((id) => !isMockId(id))
			if (!realIds.length) {
				return { metrics, projects: {}, users: {}, project_events: [] } as T
			}
			context.options.body = { ...request, project_ids: realIds }
			const real = (await next()) as FetchResponse
			return {
				...real,
				metrics: metrics.map((slice, index) => [...(real.metrics[index] ?? []), ...slice]),
			} as T
		}

		return next()
	}
}
