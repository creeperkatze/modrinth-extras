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

export const CONTENT_KINDS = Object.keys(KIND_FOLDERS) as ContentKind[]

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
	// Any version will do, its file is what newer ones are looked up by
	sampleVersionId: string | null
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
		sampleVersionId: project.versions.at(-1) ?? null,
	}
}

export async function fetchProjects(ids: string[]): Promise<CollectionProject[]> {
	const projects = await Promise.all(
		chunkIdsForQuery(ids).map((chunk) => modrinthClient.labrinth.projects_v3.getMultiple(chunk)),
	)
	return projects.flat().map(toCollectionProject)
}

// The followed projects page has no collection behind it
async function fetchCollection(
	collectionId: string,
): Promise<{ iconUrl: string | null; projectIds: string[] }> {
	if (collectionId !== 'following') {
		const collection = await modrinthClient.labrinth.collections.get(collectionId)
		return { iconUrl: collection.icon_url, projectIds: collection.projects }
	}
	const user = await modrinthClient.labrinth.users_v3.getAuthenticated()
	const follows = await modrinthClient.request<Labrinth.Projects.v2.Project[]>(
		`/user/${user.id}/follows`,
		{ api: 'labrinth', version: 2 },
	)
	return { iconUrl: null, projectIds: follows.map((project) => project.id) }
}

export async function loadCollection(
	collectionId: string,
): Promise<{ iconUrl: string | null; projects: CollectionProject[] }> {
	const { iconUrl, projectIds } = await fetchCollection(collectionId)
	const projects = preferPlugins(await fetchProjects(projectIds))
	return { iconUrl, projects: projects.sort((a, b) => a.name.localeCompare(b.name)) }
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

// What to fetch when downloading everything. Both a mod and a plugin means one file of each
export function everyKind(project: CollectionProject): ContentKind[] {
	const kinds: ContentKind[] = []
	if (project.isMod) kinds.push('mod')
	if (project.loaders.some(isPluginLoader)) kinds.push('plugin')
	if (kinds.length === 0 && project.kind) kinds.push(project.kind)
	return kinds
}

// The loaders that tell a project's files of one kind apart from its other ones
export function everyLoader(kind: ContentKind, projects: CollectionProject[]): string[] {
	if (kind === 'resourcepack') return ['minecraft']
	if (kind === 'datapack') return ['datapack']
	if (kind === 'shader') return []
	// Geyser extensions are plugins too, but Geyser isn't a server software to pick
	const pluginLoaders = [...PLUGIN_LOADERS, 'geyser']
	if (kind === 'plugin') return pluginLoaders
	const others = new Set([...pluginLoaders, 'datapack', 'minecraft'])
	const loaders = new Set(projects.flatMap((project) => project.loaders))
	return [...loaders].filter((loader) => !others.has(loader))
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
