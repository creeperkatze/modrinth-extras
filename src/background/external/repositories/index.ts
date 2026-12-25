import type { RepositoryPlatform } from '../../../features/repository/links'
import { fetchBitbucketStats } from './bitbucket'
import { fetchForgejoStats } from './forgejo'
import { fetchGitHubStats } from './github'
import { fetchGitLabStats } from './gitlab'
import { fetchTangledStats } from './tangled'

export interface RepositoryStats {
	stars?: number
	issues?: number
	prs?: number
	forks?: number
}

export function fetchRepositoryStats(
	platform: RepositoryPlatform,
	host: string,
	repo: string,
): Promise<RepositoryStats> {
	switch (platform) {
		case 'github':
			return fetchGitHubStats(repo)
		case 'gitlab':
			return fetchGitLabStats(host, repo)
		case 'forgejo':
			return fetchForgejoStats(host, repo)
		case 'tangled':
			return fetchTangledStats(repo)
		case 'bitbucket':
			return fetchBitbucketStats(repo)
	}
}
