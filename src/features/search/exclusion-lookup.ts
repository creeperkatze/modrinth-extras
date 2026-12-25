import { modrinthClient } from '../../api/client'
import { projectMatchesExclusion } from './strict-exclusions'

// One batched lookup per render burst instead of one request per card.
const verdictCache = new Map<string, boolean>()
let pending = new Map<string, Set<string>>()
let waiters: Array<() => void> = []
let flushQueued = false

function cacheKey(slug: string, excluded: Set<string>): string {
	return `${[...excluded].sort().join(',')}|${slug}`
}

async function flushPending() {
	flushQueued = false
	const batch = pending
	const done = waiters
	pending = new Map()
	waiters = []
	try {
		const slugs = [...new Set([...batch.values()].flatMap((set) => [...set]))]
		const projects = await modrinthClient.labrinth.projects_v2.getMultiple(slugs)
		const bySlug = new Map(projects.map((project) => [project.slug, project]))
		for (const [signature, batchSlugs] of batch) {
			const excluded = new Set(signature.split(',').filter(Boolean))
			for (const slug of batchSlugs) {
				const project = bySlug.get(slug)
				// Fail open: unknown projects stay visible rather than vanishing on error.
				verdictCache.set(
					cacheKey(slug, excluded),
					project ? projectMatchesExclusion(project, excluded) : false,
				)
			}
		}
	} catch {
		// Fail open on network/API errors; leave slugs uncached so a remount can retry.
	}
	done.forEach((resolve) => resolve())
}

/** Resolves true when the project should be hidden for these exclusions. */
export async function isExcludedProject(slug: string, excluded: Set<string>): Promise<boolean> {
	if (excluded.size === 0) return false
	const key = cacheKey(slug, excluded)
	const cached = verdictCache.get(key)
	if (cached !== undefined) return cached
	const signature = [...excluded].sort().join(',')
	if (!pending.has(signature)) pending.set(signature, new Set())
	pending.get(signature)!.add(slug)
	if (!flushQueued) {
		flushQueued = true
		setTimeout(() => void flushPending(), 50)
	}
	await new Promise<void>((resolve) => waiters.push(resolve))
	return verdictCache.get(key) ?? false
}
