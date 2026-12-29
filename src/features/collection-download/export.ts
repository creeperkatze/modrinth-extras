import { strToU8, zipSync } from 'fflate'

import { slugify } from '../../utils/strings'
import { KIND_FOLDERS, type Selection } from './collection'
import { latestLoaderVersion, MRPACK_LOADER_KEYS } from './loader-versions'
import type { ResolvedEntry } from './resolve'

export type ExportFormat = 'mrpack' | 'zip'

// Two projects can use the same file name, so the second one gets its slug in front
export function exportPaths(entries: ResolvedEntry[]): { entry: ResolvedEntry; path: string }[] {
	const taken = new Set<string>()
	return entries.map((entry) => {
		const folder = KIND_FOLDERS[entry.kind]
		let path = `${folder}/${entry.file.filename}`
		if (taken.has(path)) path = `${folder}/${entry.project.slug}-${entry.file.filename}`
		taken.add(path)
		return { entry, path }
	})
}

export function exportFileName(name: string, format: ExportFormat): string {
	return `${slugify(name, 'collection')}.${format}`
}

export class MissingLoaderVersionError extends Error {}

// Launchers download the files themselves, so the pack only lists them with their hashes
export async function buildMrpack(
	name: string,
	selection: Selection,
	entries: ResolvedEntry[],
): Promise<Blob> {
	const dependencies: Record<string, string> = { minecraft: selection.gameVersion }
	if (entries.some((entry) => entry.kind === 'mod')) {
		const loaderVersion = await latestLoaderVersion(selection.loader, selection.gameVersion)
		if (!loaderVersion) throw new MissingLoaderVersionError(selection.loader)
		dependencies[MRPACK_LOADER_KEYS[selection.loader]] = loaderVersion
	}
	const index = {
		formatVersion: 1,
		game: 'minecraft',
		versionId: '1.0.0',
		name,
		files: exportPaths(entries).map(({ entry, path }) => ({
			path,
			hashes: { sha1: entry.file.hashes.sha1, sha512: entry.file.hashes.sha512 },
			downloads: [entry.file.url],
			fileSize: entry.file.size,
		})),
		dependencies,
	}
	const data = zipSync({ 'modrinth.index.json': strToU8(JSON.stringify(index, null, '\t')) })
	return new Blob([data as Uint8Array<ArrayBuffer>], { type: 'application/x-modrinth-modpack+zip' })
}
