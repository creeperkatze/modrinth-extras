// Pairs every Modrinth creator with a creator twin, so both see each other in their Wrapped
// Run with `pnpm twins` before each Wrapped release. Pass --fresh to crawl again.
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

import {
	compactName,
	isCopyOf,
	MIN_SHARED_WORDS,
	type TwinProfile,
	twinScore,
	twinScores,
	twinWords,
} from '../src/features/wrapped/twin-score'
import { rarityWeights, textVector } from '../src/utils/similarity'

const API = 'https://api.modrinth.com/v2'
const CACHE = 'node_modules/.cache/modrinth-extras/twin-projects.json'
// Saved while crawling, so a crawl that stops can carry on where it was
const PARTIAL_CACHE = 'node_modules/.cache/modrinth-extras/twin-projects.partial.json'
const SAVE_EVERY_PAGES = 50
const OUTPUT = 'src/public/data/twins.txt'
const PAGE_SIZE = 100
// Stays under the 300 requests a minute limit
const REQUEST_DELAY = 250
const REQUEST_TIMEOUT = 30_000
const SEEDS = 3
// Words in more projects than this say little and slow the matching down a lot
const MAX_WORD_PROJECTS = 2000
const MAX_EDGES_PER_CREATOR = 20
// Twins are at most a hundred times apart in downloads, until the last round
const MAX_SIZE_GAP = 2

const closeInSize = (a: number, b: number) =>
	Math.abs(Math.log10(a + 1) - Math.log10(b + 1)) <= MAX_SIZE_GAP

interface Project {
	id: string
	type: string
	author: string
	title: string
	description: string
	categories: string[]
	versions: string[]
	downloads: number
}

interface SearchHit {
	project_id: string
	project_type: string
	author_id?: string | null
	title: string
	description: string
	categories: string[]
	versions: string[]
	downloads: number
}

interface Edge {
	a: string
	b: string
	projectA: number
	projectB: number
	weight: number
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function get<T>(path: string): Promise<T> {
	for (let attempt = 1; ; attempt++) {
		try {
			const response = await fetch(`${API}${path}`, {
				signal: AbortSignal.timeout(REQUEST_TIMEOUT),
			})
			if (response.status === 429) {
				const wait = Number(response.headers.get('x-ratelimit-reset') ?? 10)
				console.log(`\nRate limited, waiting ${wait}s`)
				await sleep(wait * 1000)
				continue
			}
			if (!response.ok) throw new Error(`HTTP ${response.status}`)
			return (await response.json()) as T
		} catch (error) {
			if (attempt >= 5) throw new Error(`Failed to fetch ${path}`, { cause: error })
			console.log(`\nRetrying ${path}: ${error}`)
			await sleep(attempt * 2000)
		}
	}
}

async function crawl(): Promise<Project[]> {
	const projects = new Map<string, Project>()
	let start = 0
	if (existsSync(PARTIAL_CACHE)) {
		const partial = JSON.parse(await readFile(PARTIAL_CACHE, 'utf8')) as {
			offset: number
			projects: Project[]
		}
		start = partial.offset
		for (const project of partial.projects) projects.set(project.id, project)
		console.log(`Carrying on from project ${start}`)
	}
	const save = (offset: number) =>
		writeFile(PARTIAL_CACHE, JSON.stringify({ offset, projects: [...projects.values()] }))
	await mkdir(dirname(CACHE), { recursive: true })
	let total = Infinity
	// Newest first, so projects published during the crawl only repeat a few, never skip any
	for (let offset = start; offset < total; offset += PAGE_SIZE) {
		const page = await get<{ hits: SearchHit[]; total_hits: number }>(
			`/search?index=newest&limit=${PAGE_SIZE}&offset=${offset}`,
		)
		total = page.total_hits
		for (const hit of page.hits) {
			if (!hit.author_id) continue
			projects.set(hit.project_id, {
				id: hit.project_id,
				type: hit.project_type,
				author: hit.author_id,
				title: hit.title,
				description: hit.description,
				categories: hit.categories,
				versions: hit.versions,
				downloads: hit.downloads,
			})
		}
		process.stdout.write(`\rCrawled ${Math.min(offset + PAGE_SIZE, total)} of ${total} projects`)
		if ((offset / PAGE_SIZE + 1) % SAVE_EVERY_PAGES === 0) await save(offset + PAGE_SIZE)
		await sleep(REQUEST_DELAY)
	}
	process.stdout.write('\n')
	return [...projects.values()]
}

async function loadProjects(): Promise<Project[]> {
	if (existsSync(CACHE) && !process.argv.includes('--fresh')) {
		console.log(`Using the crawl in ${CACHE}`)
		return JSON.parse(await readFile(CACHE, 'utf8')) as Project[]
	}
	if (process.argv.includes('--fresh')) await rm(PARTIAL_CACHE, { force: true })
	const projects = await crawl()
	await writeFile(CACHE, JSON.stringify(projects))
	await rm(PARTIAL_CACHE, { force: true })
	return projects
}

const loaders = new Set((await get<{ name: string }[]>('/tag/loader')).map((tag) => tag.name))
const projects = await loadProjects()
console.log(`Scoring ${projects.length} projects`)

const documents = projects.map((project) => twinWords(`${project.title} ${project.description}`))
const rarity = rarityWeights(documents)
const profiles: TwinProfile[] = projects.map((project, index) => ({
	categories: new Set(project.categories.filter((tag) => !loaders.has(tag))),
	loaders: new Set(project.categories.filter((tag) => loaders.has(tag))),
	versions: new Set(project.versions),
	text: textVector(documents[index]!, rarity),
}))

const postings = new Map<string, number[]>()
documents.forEach((words, index) => {
	for (const word of new Set(words)) {
		const list = postings.get(word)
		if (list) list.push(index)
		else postings.set(word, [index])
	}
})

// Each creator's projects, biggest first
const creators = new Map<string, number[]>()
projects.forEach((project, index) => {
	const list = creators.get(project.author)
	if (list) list.push(index)
	else creators.set(project.author, [index])
})
// Only main projects match, so nobody is paired through a small side project
const mainProjects = new Set<number>()
for (const list of creators.values()) {
	list.sort((a, b) => projects[b]!.downloads - projects[a]!.downloads)
	for (const index of list.slice(0, SEEDS)) mainProjects.add(index)
}
console.log(`Found ${creators.size} creators`)

const edges: Edge[] = []
const counts = new Int32Array(projects.length)
let done = 0
for (const [author, owned] of creators) {
	const ownNames = owned.map((index) => compactName(projects[index]!.title))
	const best = new Map<
		string,
		{ similarity: number; matches: number; own: number; other: number }
	>()
	for (const own of owned.slice(0, SEEDS)) {
		const touched: number[] = []
		for (const word of profiles[own]!.text.weights.keys()) {
			const list = postings.get(word)!
			if (list.length > MAX_WORD_PROJECTS) continue
			for (const other of list) {
				if (counts[other] === 0) touched.push(other)
				counts[other]!++
			}
		}
		for (const other of touched) {
			const shared = counts[other]!
			counts[other] = 0
			if (shared < MIN_SHARED_WORDS || !mainProjects.has(other)) continue
			const theirs = projects[other]!
			if (theirs.author === author) continue
			if (ownNames.some((name) => isCopyOf(name, theirs.title, theirs.description))) continue
			if (!closeInSize(theirs.downloads, projects[own]!.downloads)) continue
			const similarity = twinScores(profiles[own]!, profiles[other]!).close
			if (!similarity) continue
			const current = best.get(theirs.author)
			if (!current) best.set(theirs.author, { similarity, matches: 1, own, other })
			else {
				current.matches++
				if (similarity > current.similarity) Object.assign(current, { similarity, own, other })
			}
		}
	}
	const creatorEdges = [...best].map(([b, match]) => ({
		a: author,
		b,
		projectA: match.own,
		projectB: match.other,
		weight: twinScore(
			match.similarity,
			match.matches,
			projects[match.other]!.downloads,
			projects[match.own]!.downloads,
		),
	}))
	creatorEdges.sort((x, y) => y.weight - x.weight)
	edges.push(...creatorEdges.slice(0, MAX_EDGES_PER_CREATOR))
	if (++done % 5000 === 0) process.stdout.write(`\rScored ${done} of ${creators.size} creators`)
}
process.stdout.write('\n')

// Best pairs first, so every creator ends up with the closest twin still free
const lines: string[] = []
const paired = new Set<string>()
edges.sort((x, y) => y.weight - x.weight)
for (const edge of edges) {
	if (paired.has(edge.a) || paired.has(edge.b)) continue
	paired.add(edge.a)
	paired.add(edge.b)
	lines.push(`${edge.a} ${edge.b} ${projects[edge.projectA]!.id} ${projects[edge.projectB]!.id}`)
}
const closePairs = lines.length

// The rest pair up with creators of the same kind of project, from specific to broad
const categoryCounts = new Map<string, number>()
for (const profile of profiles) {
	for (const tag of profile.categories) categoryCounts.set(tag, (categoryCounts.get(tag) ?? 0) + 1)
}
const rarestCategory = (index: number) =>
	[...profiles[index]!.categories].sort(
		(a, b) => categoryCounts.get(a)! - categoryCounts.get(b)! || a.localeCompare(b),
	)[0] ?? ''
const levels: ((index: number) => string)[] = [
	(index) => `${projects[index]!.type} ${[...profiles[index]!.categories].sort().join(',')}`,
	(index) => `${projects[index]!.type} ${rarestCategory(index)}`,
	(index) => projects[index]!.type,
	() => '',
]
let remaining = [...creators.keys()].filter((author) => !paired.has(author))
for (const [round, level] of levels.entries()) {
	const last = round === levels.length - 1
	const buckets = new Map<string, string[]>()
	for (const author of remaining) {
		const key = level(creators.get(author)![0]!)
		const bucket = buckets.get(key)
		if (bucket) bucket.push(author)
		else buckets.set(key, [author])
	}
	remaining = []
	for (const bucket of buckets.values()) {
		const top = (author: string) => creators.get(author)![0]!
		bucket.sort(
			(a, b) => projects[top(b)]!.downloads - projects[top(a)]!.downloads || (a < b ? -1 : 1),
		)
		for (let i = 0; i < bucket.length; i++) {
			const [a, b] = [bucket[i]!, bucket[i + 1]]
			const [projectA, projectB] = [projects[top(a)]!, b && projects[top(b)]!]
			if (!b || !projectB || (!last && !closeInSize(projectA.downloads, projectB.downloads))) {
				remaining.push(a)
				continue
			}
			lines.push(`${a} ${b} ${projectA.id} ${projectB.id}`)
			i++
		}
	}
}

// With an odd number of creators one is left, who gets a twin that is already taken
for (const author of remaining) {
	const own = creators.get(author)![0]!
	const [b, , projectB] = lines.at(-1)!.split(' ')
	lines.push(`${author} ${b} ${projects[own]!.id} ${projectB} >`)
}

await mkdir(dirname(OUTPUT), { recursive: true })
const date = new Date().toISOString().slice(0, 10)
await writeFile(OUTPUT, `# ${date} ${projects.length} projects\n${lines.join('\n')}\n`)
console.log(
	`Wrote ${lines.length} pairs to ${OUTPUT}: ${closePairs} close, ${lines.length - closePairs} by kind`,
)
