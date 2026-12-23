import type { Labrinth } from '@modrinth/api-client'

import { chunkIdsForQuery } from '../../api/chunk-ids'
import { modrinthClient } from '../../api/client'

export interface RawDep {
	project_id: string
	version_id?: string
	dependency_type: 'required' | 'optional' | 'incompatible' | 'embedded'
}

export interface EnrichedDep extends RawDep {
	project: Labrinth.Projects.v3.Project | null
}

export function isGraphDependency(dependency: RawDep): boolean {
	return (
		dependency.dependency_type === 'required' ||
		dependency.dependency_type === 'optional' ||
		dependency.dependency_type === 'embedded'
	)
}

export function normalizeDeps(dependencies: Labrinth.Versions.v3.Dependency[]): RawDep[] {
	return dependencies.flatMap((dependency) =>
		'project_id' in dependency && dependency.project_id
			? [
					{
						project_id: dependency.project_id,
						version_id: 'version_id' in dependency ? dependency.version_id : undefined,
						dependency_type: dependency.dependency_type,
					},
				]
			: [],
	)
}

export function indexProjectsById(
	projects: Labrinth.Projects.v3.Project[],
): Map<string, Labrinth.Projects.v3.Project> {
	return new Map(projects.map((project) => [project.id, project]))
}

export function buildEnrichedDeps(
	rawDeps: RawDep[],
	projectsById: ReadonlyMap<string, Labrinth.Projects.v3.Project>,
): EnrichedDep[] {
	return rawDeps.filter(isGraphDependency).map((d) => ({
		...d,
		project: projectsById.get(d.project_id) ?? null,
	}))
}

export async function fetchDependencyGraphRoot(
	projectSlug: string,
	versionNumber?: string,
): Promise<{ project: Labrinth.Projects.v3.Project; dependencies: RawDep[] }> {
	const [project, version] = await Promise.all([
		modrinthClient.labrinth.projects_v3.get(projectSlug),
		versionNumber
			? modrinthClient.labrinth.versions_v3.getVersionFromIdOrNumber(projectSlug, versionNumber)
			: modrinthClient.labrinth.versions_v3
					.getProjectVersions(projectSlug, { limit: 1, include_changelog: false, apiVersion: 3 })
					.then((versions) => versions[0]),
	])

	return { project, dependencies: normalizeDeps(version?.dependencies ?? []) }
}

export async function fetchDependencyGraphLayer(dependencies: RawDep[]): Promise<{
	projects: Labrinth.Projects.v3.Project[]
	dependenciesByProjectId: Map<string, RawDep[]>
}> {
	if (dependencies.length === 0) return { projects: [], dependenciesByProjectId: new Map() }

	const projects = await fetchProjects([
		...new Set(dependencies.map((dependency) => dependency.project_id)),
	])
	const versionIdsByProjectId = new Map<string, string>()
	for (const dependency of dependencies) {
		if (dependency.version_id && !versionIdsByProjectId.has(dependency.project_id)) {
			versionIdsByProjectId.set(dependency.project_id, dependency.version_id)
		}
	}
	// project.versions is ordered oldest first, so unpinned dependencies use the last one.
	const versions = await fetchVersions(
		projects.flatMap((project) => {
			const versionId = versionIdsByProjectId.get(project.id) ?? project.versions.at(-1)
			return versionId ? [versionId] : []
		}),
	)
	const versionsByProjectId = new Map(versions.map((version) => [version.project_id, version]))

	return {
		projects,
		dependenciesByProjectId: new Map(
			projects.map((project) => [
				project.id,
				normalizeDeps(versionsByProjectId.get(project.id)?.dependencies ?? []),
			]),
		),
	}
}

async function fetchProjects(ids: string[]): Promise<Labrinth.Projects.v3.Project[]> {
	const uniqueIds = [...new Set(ids)]
	const projects: Labrinth.Projects.v3.Project[] = []
	for (const batch of chunkIdsForQuery(uniqueIds)) {
		projects.push(...(await modrinthClient.labrinth.projects_v3.getMultiple(batch)))
	}

	// The bulk route silently leaves out some valid projects, like unlisted ones.
	const found = new Set(projects.map((project) => project.id))
	const fallbacks = await Promise.allSettled(
		uniqueIds
			.filter((id) => !found.has(id))
			.map((id) => modrinthClient.labrinth.projects_v3.get(id)),
	)
	for (const result of fallbacks) {
		if (result.status === 'fulfilled') projects.push(result.value)
	}
	return projects
}

async function fetchVersions(ids: string[]): Promise<Labrinth.Versions.v3.Version[]> {
	const versions: Labrinth.Versions.v3.Version[] = []
	for (const batch of chunkIdsForQuery([...new Set(ids)])) {
		versions.push(...(await modrinthClient.labrinth.versions_v3.getVersions(batch)))
	}
	return versions
}

export interface DependencyTree {
	rootProjectId: string
	roots: EnrichedDep[]
	childrenByProjectId: Map<string, EnrichedDep[]>
}

// Caps how many levels deep the tree is fetched, so it can't balloon into unbounded requests.
const MAX_DEPTH = 4

// Each layer costs one batched projects and one batched versions lookup, however wide it is.
export async function fetchDependencyTree(
	projectSlug: string,
	versionNumber?: string,
): Promise<DependencyTree> {
	const { project, dependencies } = await fetchDependencyGraphRoot(projectSlug, versionNumber)
	const rootDeps = dependencies.filter(isGraphDependency)

	const projectsById = new Map<string, Labrinth.Projects.v3.Project>()
	const rawChildrenByProjectId = new Map<string, RawDep[]>()
	let frontier = rootDeps

	for (let depth = 0; depth < MAX_DEPTH && frontier.length > 0; depth++) {
		const toExpand = frontier.filter((dep) => !rawChildrenByProjectId.has(dep.project_id))
		const { projects, dependenciesByProjectId } = await fetchDependencyGraphLayer(toExpand)

		frontier = []
		for (const project of projects) {
			projectsById.set(project.id, project)
			const children = (dependenciesByProjectId.get(project.id) ?? []).filter(isGraphDependency)
			rawChildrenByProjectId.set(project.id, children)
			frontier.push(...children)
		}
	}

	// The deepest layer isn't expanded, but its projects are still shown.
	const unknownIds = frontier.map((dep) => dep.project_id).filter((id) => !projectsById.has(id))
	for (const project of await fetchProjects(unknownIds)) projectsById.set(project.id, project)

	return {
		rootProjectId: project.id,
		roots: buildEnrichedDeps(rootDeps, projectsById),
		childrenByProjectId: new Map(
			[...rawChildrenByProjectId].map(([id, children]) => [
				id,
				buildEnrichedDeps(children, projectsById),
			]),
		),
	}
}
