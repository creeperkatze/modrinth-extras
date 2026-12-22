import type { Labrinth } from '@modrinth/api-client'

import { chunkIdsForQuery } from '../../api/chunk-ids'
import { modrinthClient } from '../../api/client'
import { fetchGameVersionTags } from '../../api/tags'

export type ContentKind = 'mod' | 'resourcepack' | 'shader' | 'datapack' | 'plugin'

export const KIND_FOLDERS: Record<ContentKind, string> = {
	mod: 'mods',
	resourcepack: 'resourcepacks',
	shader: 'shaderpacks',
	// Where the Modrinth App keeps them, to be added to worlds
	datapack: 'datapacks',
	plugin: 'plugins',
}

// The loaders a .mrpack can name
export const MOD_LOADERS = ['fabric', 'neoforge', 'forge', 'quilt'] as const
export type ModLoader = (typeof MOD_LOADERS)[number]

// Each server software with the plugin loaders it can run, in the order they are offered
export const PLUGIN_COMPATIBILITY = {
	paper: ['paper', 'spigot', 'bukkit'],
	purpur: ['purpur', 'paper', 'spigot', 'bukkit'],
	spigot: ['spigot', 'bukkit'],
	bukkit: ['bukkit'],
	folia: ['folia'],
	sponge: ['sponge'],
	velocity: ['velocity'],
	bungeecord: ['bungeecord'],
	waterfall: ['waterfall', 'bungeecord'],
}
export type PluginLoader = keyof typeof PLUGIN_COMPATIBILITY
export const PLUGIN_LOADERS = Object.keys(PLUGIN_COMPATIBILITY) as PluginLoader[]

export interface CollectionProject {
	id: string
	slug: string
	name: string
	iconUrl: string | null
	kind: ContentKind | null
	isMod: boolean
	loaders: string[]
	gameVersions: string[]
	// Anyone can see these, so they can be looked up without the auth header and its CORS preflight
	public: boolean
}

export interface Selection {
	gameVersion: string
	loader: ModLoader
	pluginLoader: PluginLoader
}

// Projects that are both a mod and a data pack are installed as mods
function contentKind(types: string[]): ContentKind | null {
	if (types.includes('mod')) return 'mod'
	if (types.includes('resourcepack')) return 'resourcepack'
	if (types.includes('shader')) return 'shader'
	if (types.includes('datapack')) return 'datapack'
	if (types.includes('plugin')) return 'plugin'
	return null
}

const PUBLIC_STATUSES = new Set<string>(['approved', 'archived', 'unlisted'])

export function toCollectionProject(project: Labrinth.Projects.v3.Project): CollectionProject {
	const gameVersions = project.game_versions
	return {
		id: project.id,
		slug: project.slug ?? project.id,
		name: project.name,
		iconUrl: project.icon_url ?? null,
		kind: contentKind(project.project_types),
		isMod: project.project_types.includes('mod'),
		loaders: project.loaders,
		gameVersions: Array.isArray(gameVersions) ? (gameVersions as string[]) : [],
		public: PUBLIC_STATUSES.has(project.status),
	}
}

export async function fetchProjects(ids: string[]): Promise<CollectionProject[]> {
	const projects = await Promise.all(
		chunkIdsForQuery(ids).map((chunk) => modrinthClient.labrinth.projects_v3.getMultiple(chunk)),
	)
	return projects.flat().map(toCollectionProject)
}

// The followed projects page has no collection behind it
async function collectionProjectIds(collectionId: string): Promise<string[]> {
	if (collectionId !== 'following') {
		return (await modrinthClient.labrinth.collections.get(collectionId)).projects
	}
	const user = await modrinthClient.labrinth.users_v3.getAuthenticated()
	const follows = await modrinthClient.request<Labrinth.Projects.v2.Project[]>(
		`/user/${user.id}/follows`,
		{ api: 'labrinth', version: 2 },
	)
	return follows.map((project) => project.id)
}

export async function loadCollection(collectionId: string): Promise<CollectionProject[]> {
	const projects = await fetchProjects(await collectionProjectIds(collectionId))
	return preferPlugins(projects).sort((a, b) => a.name.localeCompare(b.name))
}

// In a collection for a server, projects that are both a mod and a plugin are meant as plugins
function preferPlugins(projects: CollectionProject[]): CollectionProject[] {
	const isPlugin = (project: CollectionProject) => project.loaders.some(isPluginLoader)
	const serverOnly = projects.some((project) => project.kind === 'plugin')
	const clientMods = projects.some((project) => project.kind === 'mod' && !isPlugin(project))
	if (!serverOnly || clientMods) return projects
	return projects.map((project) =>
		project.kind === 'mod' && isPlugin(project) ? { ...project, kind: 'plugin' } : project,
	)
}

function isPluginLoader(loader: string): boolean {
	return loader in PLUGIN_COMPATIBILITY
}

export interface Target {
	kind: ContentKind
	// Empty when any version will do
	loaders: string[]
}

// What to fetch when downloading everything. Both a mod and a plugin means one file of each
export function everyTarget(project: CollectionProject): Target[] {
	if (!project.kind) return []
	const pluginLoaders = project.loaders.filter(isPluginLoader)
	const targets: Target[] = []
	if (project.isMod) {
		const loaders = project.loaders.filter(
			(loader) => !isPluginLoader(loader) && loader !== 'datapack' && loader !== 'minecraft',
		)
		targets.push({ kind: 'mod', loaders })
	}
	if (pluginLoaders.length > 0) targets.push({ kind: 'plugin', loaders: pluginLoaders })
	if (targets.length > 0) return targets
	const loaders = { resourcepack: ['minecraft'], datapack: ['datapack'] } as Record<
		string,
		string[]
	>
	return [{ kind: project.kind, loaders: loaders[project.kind] ?? [] }]
}

// Judged from what the project lists overall, the exact version is looked up afterwards
export function mightSupport(project: CollectionProject, selection: Selection): boolean {
	if (!project.kind || !project.gameVersions.includes(selection.gameVersion)) return false
	if (project.kind === 'mod') return project.loaders.includes(selection.loader)
	if (project.kind !== 'plugin') return true
	const compatible = PLUGIN_COMPATIBILITY[selection.pluginLoader]
	return project.loaders.some((loader) => compatible.includes(loader))
}

export async function fetchReleaseVersions(): Promise<string[]> {
	const versions = await fetchGameVersionTags()
	return versions.filter((version) => version.version_type === 'release').map((v) => v.version)
}

// The pick most projects support, the newest version winning a tie since the list is newest first
export function bestSelection(projects: CollectionProject[], releases: string[]): Selection | null {
	let best: { selection: Selection; count: number } | null = null
	for (const gameVersion of releases) {
		for (const loader of MOD_LOADERS) {
			for (const pluginLoader of PLUGIN_LOADERS) {
				const selection = { gameVersion, loader, pluginLoader }
				const count = projects.filter((project) => mightSupport(project, selection)).length
				if (count > (best?.count ?? 0)) best = { selection, count }
			}
		}
	}
	return best?.selection ?? null
}
