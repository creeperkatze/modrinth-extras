import type { RepositoryStats } from './index'

const API = 'https://api.tangled.org/xrpc/org.tangled'
const RESOLVER = 'https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle'

async function getJson<T>(url: string): Promise<T> {
	const res = await fetch(url)
	if (!res.ok) throw new Error(res.statusText)
	return (await res.json()) as T
}

async function findRepoDid(repo: string): Promise<string> {
	const [handle, name] = repo.split('/') as [string, string]
	const owner = await getJson<{ did: string }>(`${RESOLVER}?handle=${handle}`)
	const record = await getJson<{ uri: string }>(
		`${API}.repo.getRepoByName?owner=${owner.did}&name=${name}`,
	)
	return record.uri.split('/')[2]!
}

export async function fetchTangledStats(repo: string): Promise<RepositoryStats> {
	const did = await findRepoDid(repo)
	const count = (method: string, filter = '') =>
		getJson<{ count: number; distinctAuthors: number }>(`${API}.${method}?subject=${did}${filter}`)

	const [stars, forks, issues, prs] = await Promise.all([
		count('feed.countStars'),
		count('repo.countForks'),
		count('repo.countIssues', '&state=open'),
		count('repo.countPulls', '&status=open'),
	])

	return {
		stars: stars.distinctAuthors,
		forks: forks.count,
		issues: issues.count,
		prs: prs.count,
	}
}
