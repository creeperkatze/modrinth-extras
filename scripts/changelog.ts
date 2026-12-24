import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

type PullRequest = {
	number: number
	url: string
	author: { login: string }
	comments: { author: { login: string }; body: string }[]
}

const CATEGORIES = ['Added', 'Changed', 'Removed', 'Fixed', 'Security']

const [command, target] = process.argv.slice(2)
const changelog = readFileSync('CHANGELOG.md', 'utf8').replace(/\r\n/g, '\n')

function fail(message: string): never {
	console.error(message)
	process.exit(1)
}

function parseSections(markdown: string) {
	const sections = new Map<string, string[]>()
	for (const part of markdown.split(/^### /m).slice(1)) {
		const [heading = '', ...lines] = part.split('\n')
		const entries = lines
			.join('\n')
			.split(/^(?=- )/m)
			.map((entry) => entry.trim())
			.filter(Boolean)
		sections.set(heading.trim(), entries)
	}
	return sections
}

function addCredit(entry: string, { number, url, author }: PullRequest) {
	const owner = new URL(url).pathname.split('/')[1]
	const credit = `[#${number}](${url})${author.login === owner ? '' : ` by @${author.login}`}`
	const text = entry.replace(/\.$/, '')
	return /\(\[#\d+\]\([^)]+\)\)$/.test(text)
		? `${text.slice(0, -1)}, ${credit}).`
		: `${text} (${credit}).`
}

function addPullRequest(pullRequest: PullRequest) {
	const { number, url, comments } = pullRequest
	const comment = comments.find(
		({ author, body }) =>
			author.login === 'github-actions' && body.startsWith('<!-- changelog -->'),
	)
	if (!comment || changelog.includes(`(${url})`)) return

	const start = changelog.indexOf('## [Unreleased]') + '## [Unreleased]'.length
	const end = changelog.indexOf('\n## [', start)
	const sections = new Map(CATEGORIES.map((category) => [category, [] as string[]]))
	for (const [category, entries] of parseSections(changelog.slice(start, end))) {
		sections.set(category, entries)
	}
	for (const [category, entries] of parseSections(comment.body.replace(/\r\n/g, '\n'))) {
		if (!CATEGORIES.includes(category)) fail(`Unknown category "${category}" in #${number}`)
		sections.get(category)?.push(...entries.map((entry) => addCredit(entry, pullRequest)))
	}

	const body = [...sections]
		.filter(([, entries]) => entries.length)
		.map(([category, entries]) => `\n\n### ${category}\n\n${entries.join('\n')}`)
		.join('')
	writeFileSync('CHANGELOG.md', `${changelog.slice(0, start)}${body}\n${changelog.slice(end)}`)
}

if (command === 'notes') {
	const name = target?.replace(/^v/, '')
	const section = changelog.split(/^## /m).find((part) => part.startsWith(`[${name}]`)) ?? ''
	const notes = section
		.slice(section.indexOf('\n') + 1)
		.split(/^\[.+\]: /m)[0]
		?.trim()
	if (!notes) fail(`No notes for ${target} in CHANGELOG.md`)
	console.log(notes)
} else if (command === 'release') {
	const next = process.env.npm_package_version
	const tag = `v${next}`
	const date = new Date().toISOString().slice(0, 10)
	writeFileSync(
		'CHANGELOG.md',
		changelog
			.replace('## [Unreleased]', `## [Unreleased]\n\n## [${next}] - ${date}`)
			.replace(
				/^\[Unreleased\]: (.+)\/compare\/(.+)\.\.\.HEAD$/m,
				`[Unreleased]: $1/compare/${tag}...HEAD\n[${next}]: $1/compare/$2...${tag}`,
			),
	)
} else if (command === 'add' && target) {
	const fields = 'number,url,author,comments'
	addPullRequest(
		JSON.parse(execFileSync('gh', ['pr', 'view', target, '--json', fields], { encoding: 'utf8' })),
	)
} else {
	fail('Usage: node scripts/changelog.ts notes <version> | add <pr> | release')
}
