import { modrinthClient } from '../../api/client'
import { quantile } from '../../utils/stats'
import { DAY_MS } from '../../utils/time'

const SAMPLE_SIZE = 100
const RECENT_DAYS = 30
const MIN_RECENT_SAMPLES = 10
const MIN_SAMPLES = 3

// Mods that are also datapacks or plugins are counted with those instead
const TYPE_FACETS: Record<string, string[][]> = {
	mod: [['project_type:mod'], ['project_types!=datapack'], ['project_types!=plugin']],
	plugin: [['project_type:plugin']],
	datapack: [['project_type:datapack']],
	shader: [['project_type:shader']],
	resourcepack: [['project_type:resourcepack']],
	modpack: [['project_type:modpack']],
}

export interface ReviewEstimate {
	typicalMs: number
	lowMs: number
	highMs: number
}

function parseDate(value: string | undefined): number | null {
	const time = value ? Date.parse(value) : Number.NaN
	// Projects from before the review queue have placeholder dates
	return Number.isNaN(time) || new Date(time).getUTCFullYear() < 2000 ? null : time
}

export async function fetchReviewEstimate(projectType: string): Promise<ReviewEstimate | null> {
	// The newest index is sorted by approval date
	const search = await modrinthClient.labrinth.projects_v2.search({
		index: 'newest',
		limit: SAMPLE_SIZE,
		facets: TYPE_FACETS[projectType],
	})
	const ids = search.hits.map((hit) => hit.project_id)
	if (!ids.length) return null
	const projects = await modrinthClient.labrinth.projects_v2.getMultiple(ids)

	const samples: { approved: number; delay: number }[] = []
	for (const project of projects) {
		const approved = parseDate(project.approved)
		const queued = parseDate(project.queued)
		if (approved === null || queued === null || approved < queued) continue
		samples.push({ approved, delay: approved - queued })
	}

	// Rarer types can reach back months, so stick to recent approvals when there are enough
	const since = Date.now() - RECENT_DAYS * DAY_MS
	const recent = samples.filter((sample) => sample.approved >= since)
	const used = recent.length >= MIN_RECENT_SAMPLES ? recent : samples
	if (used.length < MIN_SAMPLES) return null

	const delays = used.map((sample) => sample.delay).sort((a, b) => a - b)
	return {
		typicalMs: quantile(delays, 0.5),
		lowMs: quantile(delays, 0.25),
		highMs: quantile(delays, 0.75),
	}
}
