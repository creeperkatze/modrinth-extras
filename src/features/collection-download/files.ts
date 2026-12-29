import { Zip, ZipPassThrough } from 'fflate'

import { exportPaths } from './export'
import type { ResolvedEntry } from './resolve'

// The same limits the Modrinth App downloads with
const CONCURRENCY = 4
const ATTEMPTS = 3
const STALL_TIMEOUT_MS = 30_000

export type FileStatus = 'active' | 'done' | 'failed'

export interface DownloadEvents {
	onStatus: (entry: ResolvedEntry, status: FileStatus) => void
	onProgress: (loadedBytes: number) => void
}

export interface ZipDownload {
	// Fetches every file that is still missing and returns the ones that failed again
	fetchMissing: (signal: AbortSignal) => Promise<ResolvedEntry[]>
	finish: () => Blob
}

function fetchFile(
	url: string,
	signal: AbortSignal,
	onProgress: (loaded: number) => void,
): Promise<Uint8Array> {
	return new Promise((resolve, reject) => {
		const request = new XMLHttpRequest()
		let stallTimer: ReturnType<typeof setTimeout>
		const abort = () => request.abort()
		const watchForStall = () => {
			clearTimeout(stallTimer)
			stallTimer = setTimeout(abort, STALL_TIMEOUT_MS)
		}
		request.onprogress = (event) => {
			watchForStall()
			onProgress(event.loaded)
		}
		request.onload = () => {
			if (request.status === 200) resolve(new Uint8Array(request.response as ArrayBuffer))
			else reject(new Error(`Status ${request.status}`))
		}
		request.onerror = () => reject(new Error('Connection failed'))
		request.onabort = () => reject(signal.aborted ? signal.reason : new Error('Download stalled'))
		request.onloadend = () => {
			clearTimeout(stallTimer)
			signal.removeEventListener('abort', abort)
		}
		signal.addEventListener('abort', abort)
		request.open('GET', url)
		request.responseType = 'arraybuffer'
		request.send()
		watchForStall()
	})
}

async function fetchWithRetries(
	url: string,
	signal: AbortSignal,
	onProgress: (loaded: number) => void,
): Promise<Uint8Array> {
	for (let attempt = 1; ; attempt++) {
		signal.throwIfAborted()
		try {
			return await fetchFile(url, signal, onProgress)
		} catch (err) {
			onProgress(0)
			if (signal.aborted || attempt === ATTEMPTS) throw err
			await new Promise((resolve) => setTimeout(resolve, attempt * 1000))
		}
	}
}

// Finished files move into blobs, which the browser can keep on disk instead of in memory
export function createZipDownload(entries: ResolvedEntry[], events: DownloadEvents): ZipDownload {
	const parts: Blob[] = []
	const zip = new Zip((err, data) => {
		if (err) throw err
		parts.push(new Blob([data as Uint8Array<ArrayBuffer>]))
	})
	const loaded = new Map<string, number>()
	let missing = exportPaths(entries)

	return {
		async fetchMissing(signal) {
			const queue = missing
			const failed: typeof missing = []
			let next = 0
			async function worker() {
				while (next < queue.length) {
					const item = queue[next++]!
					events.onStatus(item.entry, 'active')
					try {
						const data = await fetchWithRetries(item.entry.file.url, signal, (bytes) => {
							loaded.set(item.path, bytes)
							events.onProgress([...loaded.values()].reduce((sum, value) => sum + value, 0))
						})
						// The files are already compressed, so they are only stored
						const file = new ZipPassThrough(item.path)
						zip.add(file)
						file.push(data, true)
						events.onStatus(item.entry, 'done')
					} catch (err) {
						if (signal.aborted) throw err
						console.error(`[Modrinth Extras] Failed to download ${item.path}:`, err)
						failed.push(item)
						events.onStatus(item.entry, 'failed')
					}
				}
			}
			await Promise.all(Array.from({ length: CONCURRENCY }, worker))
			missing = failed
			return failed.map((item) => item.entry)
		},
		finish() {
			zip.end()
			return new Blob(parts, { type: 'application/zip' })
		},
	}
}
