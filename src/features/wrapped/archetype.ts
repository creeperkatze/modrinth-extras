import type { WrappedStats } from './stats'

export type ArchetypeId =
	| 'modpack'
	| 'viral'
	| 'rising'
	| 'specialist'
	| 'workshop'
	| 'globetrotter'
	| 'loyalist'
	| 'builder'

export interface Archetype {
	id: ArchetypeId
	// Numbers the description fills in, like a share or a multiplier
	values: Record<string, string | number>
}

interface Candidate extends Archetype {
	// 1 or more means the creator clearly fits
	score: number
}

const percent = (part: number, total: number) => Math.round((part / Math.max(1, total)) * 100)

export function pickArchetype(stats: WrappedStats): Archetype {
	const total = Math.max(1, stats.downloads)
	const days = Math.max(1, stats.dailyDownloads.length)
	const candidates: Candidate[] = []

	const modpackShare = stats.modpackDownloads / total
	candidates.push({
		id: 'modpack',
		score: modpackShare / 0.4,
		values: { percent: percent(stats.modpackDownloads, total) },
	})

	if (stats.bestDay) {
		const times = stats.bestDay.downloads / (total / days)
		candidates.push({
			id: 'viral',
			score: times / 15,
			values: { times: Math.round(times), date: stats.bestDay.date },
		})
	}

	// December is still running, so it is left out of the second half
	const firstHalf = stats.monthlyDownloads.slice(0, 6).reduce((sum, value) => sum + value, 0) / 6
	const secondHalf = stats.monthlyDownloads.slice(6, 11).reduce((sum, value) => sum + value, 0) / 5
	if (firstHalf > 0) {
		const growth = secondHalf / firstHalf
		candidates.push({
			id: 'rising',
			score: growth / 2,
			values: { times: Math.round(growth * 10) / 10 },
		})
	}

	const top = stats.topProjects[0]
	if (top && stats.projectCount >= 2) {
		candidates.push({
			id: 'specialist',
			score: top.downloads / total / 0.8,
			values: { project: top.project.name, percent: percent(top.downloads, total) },
		})
	}
	if (top && stats.projectCount >= 6 && top.downloads / total < 0.5) {
		candidates.push({
			id: 'workshop',
			score: stats.projectCount / 6,
			values: { count: stats.projectCount },
		})
	}

	const topCountry = stats.countries[0]
	if (topCountry) {
		candidates.push({
			id: 'globetrotter',
			score: 0.2 / Math.max(0.01, topCountry.downloads / total),
			values: { percent: percent(topCountry.downloads, total) },
		})
	}

	// Most projects only target one loader, so this one only wins when nothing else does
	const topLoader = stats.loaders[0]
	if (topLoader) {
		const loaderTotal = stats.loaders.reduce((sum, { downloads }) => sum + downloads, 0)
		candidates.push({
			id: 'loyalist',
			score: topLoader.downloads / Math.max(1, loaderTotal) >= 0.95 ? 1 : 0,
			values: { loader: topLoader.key, percent: percent(topLoader.downloads, loaderTotal) },
		})
	}

	const best = candidates.reduce<Candidate | null>(
		(winner, candidate) => (candidate.score > (winner?.score ?? 0) ? candidate : winner),
		null,
	)
	if (best && best.score >= 1) return { id: best.id, values: best.values }
	return { id: 'builder', values: { downloads: stats.downloads } }
}
