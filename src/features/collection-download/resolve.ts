import type { Labrinth } from '@modrinth/api-client'

import { modrinthClient } from '../../api/client'
import { chunk } from '../../utils/array'
import { getPrimaryFile } from '../quick-actions/version'
import {
	type CollectionProject,
	CONTENT_KINDS,
	type ContentKind,
	everyKind,
	everyLoader,
	fetchProjects,
	mightSupport,
	PLUGIN_COMPATIBILITY,
	type Selection,
} from './collection'

type Version = Labrinth.Versions.v3.Version

export interface ResolvedEntry {
	project: CollectionProject
	kind: ContentKind
	version: Version
	file: Labrinth.Versions.v3.VersionFile
	// The loaders it was looked up for, not everything the file supports
	loaders: string[]
	dependency: boolean
}

interface Filter {
	// Empty when any loader will do
	loaders: string[]
	gameVersion?: string
	channel?: Labrinth.Versions.v3.VersionChannel
}

const BATCH_SIZE = 500
const REQUEST_TIMEOUT_MS = 30_000

function withTimeout(signal: AbortSignal): AbortSignal {
	return AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)])
}

async function versionsById(ids: string[], signal: AbortSignal): Promise<Version[]> {
	const versions = await Promise.all(
		chunk([...new Set(ids)], BATCH_SIZE).map((batch) =>
			modrinthClient.request<Version[]>('/versions', {
				api: 'labrinth',
				version: 3,
				params: { ids: JSON.stringify(batch), include_changelog: 'false' },
				signal: withTimeout(signal),
			}),
		),
	)
	return versions.flat()
}

const sampleHashes = new Map<string, string>()

// The hash of any file of each project, which is what Modrinth looks up updates by
async function getSampleHashes(
	projects: CollectionProject[],
	signal: AbortSignal,
): Promise<string[]> {
	const missing = projects.flatMap((project) =>
		project.sampleVersionId && !sampleHashes.has(project.id) ? [project.sampleVersionId] : [],
	)
	for (const version of await versionsById(missing, signal)) {
		const hash = getPrimaryFile(version)?.hashes.sha1
		if (hash) sampleHashes.set(version.project_id, hash)
	}
	return projects.flatMap((project) => sampleHashes.get(project.id) ?? [])
}

// The Modrinth App's update check, which finds the newest version of many projects in one request
async function newestVersions(
	projects: CollectionProject[],
	{ loaders, gameVersion, channel }: Filter,
	signal: AbortSignal,
): Promise<Map<string, Version>> {
	const hashes = await getSampleHashes(projects, signal)
	const results = await Promise.all(
		chunk(hashes, BATCH_SIZE).map((batch) =>
			modrinthClient.request<Record<string, Version[]>>('/version_files/update_many', {
				api: 'labrinth',
				version: 3,
				method: 'POST',
				body: {
					algorithm: 'sha1',
					hashes: batch,
					loaders,
					game_versions: gameVersion ? [gameVersion] : [],
					version_types: channel ? [channel] : [],
				},
				signal: withTimeout(signal),
			}),
		),
	)
	// Other projects can contain the same file, so they are returned as well
	const ids = new Set(projects.map((project) => project.id))
	const versions = results.flatMap((result) => Object.values(result).flat())
	return new Map(
		versions
			.filter((version) => ids.has(version.project_id))
			.map((version) => [version.project_id, version]),
	)
}

// The newest release, or failing that a beta or alpha
async function newestStableVersions(
	projects: CollectionProject[],
	loaders: string[],
	signal: AbortSignal,
): Promise<Map<string, Version>> {
	const found = new Map<string, Version>()
	for (const channel of ['release', 'beta', 'alpha'] as const) {
		const remaining = projects.filter((project) => !found.has(project.id))
		if (remaining.length === 0) break
		for (const [id, version] of await newestVersions(remaining, { loaders, channel }, signal)) {
			found.set(id, version)
		}
	}
	return found
}

function toEntry(
	project: CollectionProject,
	kind: ContentKind,
	version: Version | undefined,
	loaders: string[],
	dependency = false,
): ResolvedEntry[] {
	const file = version && getPrimaryFile(version)
	if (!file) return []
	return [
		{
			project,
			kind,
			version,
			file,
			loaders: version.loaders.filter((loader) => loaders.includes(loader)),
			dependency,
		},
	]
}

function loadersFor(kind: ContentKind, selection: Selection): string[] {
	if (kind === 'mod') return [selection.loader]
	if (kind === 'plugin') return PLUGIN_COMPATIBILITY[selection.pluginLoader]
	if (kind === 'resourcepack') return ['minecraft']
	if (kind === 'datapack') return ['datapack']
	// Shaders are listed under the shader loader they need, any of them works
	return []
}

// Follows required dependencies until none are left, skipping what is already included
async function resolveDependencies(
	entries: ResolvedEntry[],
	kind: 'mod' | 'plugin',
	selection: Selection,
	includedIds: Set<string>,
	signal: AbortSignal,
): Promise<ResolvedEntry[]> {
	const filter = { loaders: loadersFor(kind, selection), gameVersion: selection.gameVersion }
	const found: ResolvedEntry[] = []
	const seen = new Set<string>()
	let frontier = entries.filter((entry) => entry.kind === kind)
	while (frontier.length > 0) {
		const pinnedIds: string[] = []
		const projectIds: string[] = []
		for (const dependency of frontier.flatMap((entry) => entry.version.dependencies ?? [])) {
			const { project_id: projectId, version_id: versionId } = dependency
			const key = projectId ?? versionId
			if (dependency.dependency_type !== 'required' || !key || seen.has(key)) continue
			seen.add(key)
			if (projectId && includedIds.has(projectId)) continue
			if (versionId) pinnedIds.push(versionId)
			else projectIds.push(key)
		}

		const pinned = await versionsById(pinnedIds, signal)
		const versions = new Map(pinned.map((version) => [version.project_id, version]))
		const projects = await fetchProjects([...new Set([...projectIds, ...versions.keys()])])
		const unpinned = projects.filter((project) => !versions.has(project.id))
		for (const [id, version] of await newestVersions(unpinned, filter, signal)) {
			versions.set(id, version)
		}

		frontier = projects.flatMap((project) => {
			// A plugin's dependency may also be a mod, but it goes with the plugins
			const dependencyKind = kind === 'plugin' ? kind : project.kind
			if (!dependencyKind || includedIds.has(project.id)) return []
			includedIds.add(project.id)
			return toEntry(project, dependencyKind, versions.get(project.id), filter.loaders, true)
		})
		found.push(...frontier)
	}
	return found
}

export async function resolveCollection(
	projects: CollectionProject[],
	selection: Selection,
	withDependencies: boolean,
	signal: AbortSignal,
): Promise<ResolvedEntry[]> {
	const candidates = projects.filter((project) => mightSupport(project, selection))
	const versions = new Map<string, Version>()
	await Promise.all(
		CONTENT_KINDS.map(async (kind) => {
			const matching = candidates.filter((project) => project.kind === kind)
			const filter = { loaders: loadersFor(kind, selection), gameVersion: selection.gameVersion }
			const newest = await newestVersions(matching, filter, signal)
			for (const project of matching) {
				const version = newest.get(project.id)
				if (version) versions.set(project.id, version)
			}
		}),
	)
	const entries = candidates.flatMap((project) =>
		toEntry(project, project.kind!, versions.get(project.id), loadersFor(project.kind!, selection)),
	)
	if (!withDependencies) return entries

	const includedIds = new Set(entries.map((entry) => entry.project.id))
	const mods = await resolveDependencies(entries, 'mod', selection, includedIds, signal)
	const plugins = await resolveDependencies(entries, 'plugin', selection, includedIds, signal)
	return [...entries, ...mods, ...plugins]
}

// Every project regardless of whether the files work together, so no dependencies are added
export async function resolveEverything(
	projects: CollectionProject[],
	signal: AbortSignal,
): Promise<ResolvedEntry[]> {
	const entries = await Promise.all(
		CONTENT_KINDS.map(async (kind) => {
			const matching = projects.filter((project) => everyKind(project).includes(kind))
			const loaders = everyLoader(kind, matching)
			const newest = await newestStableVersions(matching, loaders, signal)
			return matching.flatMap((project) => toEntry(project, kind, newest.get(project.id), loaders))
		}),
	)
	return entries.flat().sort((a, b) => a.project.name.localeCompare(b.project.name))
}
