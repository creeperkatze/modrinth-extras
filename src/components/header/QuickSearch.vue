<template>
	<Transition name="quick-search-overlay">
		<div
			v-if="open"
			class="fixed z-[99999] flex items-start justify-center pt-[28vh] inset-[-5rem] rounded-[180px] bg-[linear-gradient(180deg,#1d302b85_0%,#0e151af2_100%)] [backdrop-filter:blur(5px)] [-webkit-backdrop-filter:blur(5px)]"
			@mousedown.self="close"
		>
			<div
				class="qs-panel w-[min(760px,calc(100vw-32px))] overflow-hidden rounded-2xl p-4 border border-solid border-surface-5 bg-bg-raised shadow-[var(--shadow-raised),var(--shadow-inset)]"
			>
				<div
					class="flex min-h-12 cursor-text flex-wrap items-center gap-2 rounded-[14px] border border-solid border-surface-5 bg-surface-4 px-4 py-2.5 font-medium shadow-[0_1px_1px_rgba(0,0,0,0.12)] transition-shadow focus-within:text-contrast focus-within:ring-4 focus-within:ring-brand-shadow"
					@click="inputEl?.focus()"
				>
					<span
						v-for="tag in tags"
						:key="`${tag.facet}:${tag.value}`"
						class="box-border inline-flex h-7 max-w-full shrink-0 items-stretch overflow-hidden rounded-lg border border-solid border-brand bg-brand-highlight text-sm font-semibold text-brand"
					>
						<span class="flex min-w-0 items-center gap-1.5 px-2">
							<component :is="FACET_ICONS[tag.facet]" aria-hidden="true" class="size-4 shrink-0" />
							<span class="truncate">{{ tag.value }}</span>
						</span>
						<button
							type="button"
							class="grid w-7 shrink-0 cursor-pointer place-items-center border-0 border-l border-solid border-inherit bg-transparent p-0 text-inherit transition-[background-color] duration-150 hover:bg-brand-highlight"
							:aria-label="formatMessage(commonMessages.removeButton)"
							@click.stop="removeTag(tag.facet, tag.value)"
						>
							<XIcon class="size-4" aria-hidden="true" />
						</button>
					</span>
					<input
						ref="inputEl"
						v-model="query"
						:placeholder="activePlaceholder"
						class="min-w-[80px] flex-1 caret-brand !border-0 !bg-transparent p-0 text-base font-medium text-primary !shadow-none !outline-none focus:!border-0 focus:!ring-0 focus:!shadow-none [font-family:inherit]"
						@keydown="onKeydown"
					/>
				</div>

				<ul
					v-if="suggestions.length"
					class="m-0 mt-4 flex max-h-[50vh] list-none flex-col gap-2 overflow-y-auto p-0"
				>
					<li
						v-for="(s, i) in suggestions"
						:key="s.id"
						:ref="(el) => (suggestionEls[i] = el as HTMLElement | null)"
						:class="[
							'flex min-h-12 shrink-0 cursor-pointer items-center gap-3 rounded-xl border border-solid px-4 py-2 text-base font-semibold text-contrast',
							i === selectedIndex
								? 'border-surface-5 bg-surface-4'
								: 'border-surface-4 bg-surface-3 hover:bg-surface-4',
						]"
						@click="selectSuggestion(s)"
						@mouseenter="selectedIndex = i"
					>
						<component :is="s.icon" aria-hidden="true" class="size-5 shrink-0 text-secondary" />
						<span class="min-w-0 flex-1 truncate">
							<template v-if="s.action === 'search'">{{
								formatMessage(messages['quickSearch.searchFor'], { query: s.label })
							}}</template>
							<template v-else-if="s.matchStart !== undefined"
								>{{ s.label.slice(0, s.matchStart)
								}}<span class="font-semibold text-brand">{{
									s.label.slice(s.matchStart, s.matchEnd)
								}}</span
								>{{ s.label.slice(s.matchEnd) }}</template
							><template v-else>{{ s.label }}</template>
						</span>
						<span v-if="s.facet" class="shrink-0 text-sm font-medium text-secondary">
							{{ formatMessage(FACET_LABELS[s.facet]!) }}
						</span>
						<kbd
							:class="[
								'flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md border border-solid border-surface-5 bg-surface-3 px-1.5 font-sans text-xs font-medium text-primary',
								i !== selectedIndex && 'invisible',
							]"
							>↵</kbd
						>
					</li>
				</ul>

				<div
					v-else-if="!query && !tags.length"
					class="mt-4 flex max-h-[50vh] flex-col gap-2 overflow-y-auto"
				>
					<div class="flex h-9 shrink-0 items-center justify-between gap-2 px-1">
						<h3 class="m-0 text-base font-semibold text-contrast">
							{{
								recentSearches.length
									? formatMessage(messages['quickSearch.recent'])
									: formatMessage(messages['quickSearch.examples'])
							}}
						</h3>
						<IconButton
							v-if="recentSearches.length"
							v-tooltip="formatMessage(messages['quickSearch.clearRecent'])"
							size="sm"
							type="quiet"
							:label="formatMessage(messages['quickSearch.clearRecent'])"
							@click="clearRecentSearches"
						>
							<TrashIcon aria-hidden="true" />
						</IconButton>
					</div>
					<div
						v-for="(ex, i) in recentSearches.length ? recentSearches : EXAMPLES"
						:key="ex.label"
						:class="[
							'flex min-h-12 shrink-0 cursor-pointer items-center gap-3 rounded-xl border border-solid px-4 py-2',
							i === selectedIndex
								? 'border-surface-5 bg-surface-4'
								: 'border-surface-4 bg-surface-3 hover:bg-surface-4',
						]"
						@click="applyExample(ex)"
						@mouseenter="selectedIndex = i"
					>
						<SearchIcon aria-hidden="true" class="size-5 shrink-0 text-secondary" />
						<span class="text-base font-semibold text-secondary">{{ ex.label }}</span>
						<div class="ml-auto flex flex-wrap justify-end gap-1.5">
							<span
								v-for="t in ex.tags"
								:key="`${t.facet}:${t.value}`"
								class="box-border inline-flex h-7 items-center gap-1.5 rounded-lg border border-solid border-surface-5 bg-transparent px-2 text-sm font-semibold text-primary"
								><component
									:is="FACET_ICONS[t.facet]"
									aria-hidden="true"
									class="size-4 shrink-0 text-secondary"
								/>
								{{ t.value }}
							</span>
						</div>
					</div>
				</div>

				<div v-else-if="tags.length" class="mt-4">
					<div
						class="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-solid border-surface-5 bg-surface-4 px-4 py-2 text-base font-semibold text-contrast"
						@click="executeSearch"
					>
						<SearchIcon aria-hidden="true" class="size-5 shrink-0 text-secondary" />
						<span class="flex-1">{{ formatMessage(messages['quickSearch.search']) }}</span>
						<kbd
							class="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md border border-solid border-surface-5 bg-surface-3 px-1.5 font-sans text-xs font-medium text-primary"
							>↵</kbd
						>
					</div>
				</div>
			</div>
		</div>
	</Transition>
</template>

<script setup lang="ts">
import {
	ArrowUpDownIcon,
	CpuIcon,
	HashIcon,
	MonitorIcon,
	PackageIcon,
	ScaleIcon,
	SearchIcon,
	TagIcon,
	TrashIcon,
	XIcon,
} from '@modrinth/assets'
import {
	commonMessages,
	defineMessages,
	IconButton,
	type MessageDescriptor,
	useVIntl,
} from '@modrinth/ui'
import { type Component, computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

import { fetchCategoryTags, fetchGameVersionTags, fetchLoaderTags } from '../../api/tags'
import { navigate } from '../../content/page-router'
import { recentSearchesItem, withRecentSearch } from '../../features/search/recent-searches'

const { formatMessage } = useVIntl()
const messages = defineMessages({
	'quickSearch.recent': { id: 'quickSearch.recent', defaultMessage: 'Recent' },
	'quickSearch.examples': { id: 'quickSearch.examples', defaultMessage: 'Examples' },
	'quickSearch.search': { id: 'quickSearch.search', defaultMessage: 'Search' },
	'quickSearch.clearRecent': { id: 'quickSearch.clearRecent', defaultMessage: 'Clear recent' },
	'quickSearch.searchFor': { id: 'quickSearch.searchFor', defaultMessage: 'Search for “{query}”' },
})

const FACET_LABELS = defineMessages({
	loader: { id: 'quickSearch.facet.loader', defaultMessage: 'Loader' },
	category: { id: 'quickSearch.facet.category', defaultMessage: 'Category' },
	version: { id: 'quickSearch.facet.version', defaultMessage: 'Game version' },
	type: { id: 'quickSearch.facet.type', defaultMessage: 'Project type' },
	sort: { id: 'quickSearch.facet.sort', defaultMessage: 'Sort by' },
	license: { id: 'quickSearch.facet.license', defaultMessage: 'License' },
	env: { id: 'quickSearch.facet.env', defaultMessage: 'Environment' },
}) as Record<string, MessageDescriptor>

const FACET_ICONS = {
	loader: CpuIcon,
	category: TagIcon,
	version: HashIcon,
	type: PackageIcon,
	sort: ArrowUpDownIcon,
	license: ScaleIcon,
	env: MonitorIcon,
} as Record<string, Component>

interface Tag {
	facet: string
	value: string
}

interface Suggestion {
	id: string
	icon: unknown
	label: string
	facet?: string
	value?: string
	action: 'add-tag' | 'search'
	matchStart?: number
	matchEnd?: number
}

interface Example {
	label: string
	tags: Tag[]
	query?: string
}

const TYPES = ['mod', 'plugin', 'datapack', 'shader', 'resourcepack', 'modpack', 'server']
const SORT_OPTIONS = [
	{ name: 'downloads', display: 'downloads' },
	{ name: 'follows', display: 'followers' },
	{ name: 'newest', display: 'date published' },
	{ name: 'updated', display: 'date updated' },
]
const SERVER_SORT_OPTIONS = [
	{ name: 'minecraft_java_server.verified_plays_2w', display: 'verified plays' },
	{ name: 'minecraft_java_server.ping.data.players_online', display: 'players' },
	{ name: 'follows', display: 'followers' },
	{ name: 'date_created', display: 'date published' },
	{ name: 'date_modified', display: 'date updated' },
]
const ENV_OPTIONS = ['client', 'server']

const recentSearches = ref<Example[]>([])

async function loadRecentSearches() {
	try {
		recentSearches.value = await recentSearchesItem.getValue()
	} catch (err) {
		recentSearches.value = []
		console.error('[Modrinth Extras] Failed to load recent searches:', err)
	}
}

async function clearRecentSearches() {
	recentSearches.value = []
	try {
		await recentSearchesItem.removeValue()
	} catch (err) {
		console.error('[Modrinth Extras] Failed to clear recent searches:', err)
	}
}

async function saveRecentSearch(entry: Example) {
	const updated = withRecentSearch(recentSearches.value, entry)
	recentSearches.value = updated
	try {
		await recentSearchesItem.setValue(updated)
	} catch (err) {
		console.error('[Modrinth Extras] Failed to save recent searches:', err)
	}
}

const loaders = ref<string[]>([])
const categories = ref<string[]>([])
const gCategories = ref<Set<string>>(new Set())
const serverCategories = ref<string[]>([])
const versions = ref<string[]>([])

const EXAMPLES: Example[] = [
	{
		label: 'fabric optimization mod',
		tags: [
			{ facet: 'loader', value: 'fabric' },
			{ facet: 'category', value: 'optimization' },
			{ facet: 'type', value: 'mod' },
		],
	},
	{
		label: 'forge technology',
		tags: [
			{ facet: 'loader', value: 'forge' },
			{ facet: 'category', value: 'technology' },
		],
	},
	{
		label: '1.21.4 shader',
		tags: [
			{ facet: 'version', value: '1.21.4' },
			{ facet: 'type', value: 'shader' },
		],
	},
	{
		label: 'neoforge library',
		tags: [
			{ facet: 'loader', value: 'neoforge' },
			{ facet: 'category', value: 'library' },
		],
	},
	{
		label: 'datapack food',
		tags: [
			{ facet: 'type', value: 'datapack' },
			{ facet: 'category', value: 'food' },
		],
	},
	{
		label: 'skyblock server 1.8.9',
		tags: [
			{ facet: 'category', value: 'skyblock' },
			{ facet: 'type', value: 'server' },
			{ facet: 'version', value: '1.8.9' },
		],
	},
]

const PLACEHOLDER_EXAMPLES = EXAMPLES.map((e) => e.label)

const TYPE_PATH: Record<string, string> = {
	mod: '/discover/mods',
	plugin: '/discover/plugins',
	datapack: '/discover/datapacks',
	shader: '/discover/shaders',
	resourcepack: '/discover/resourcepacks',
	modpack: '/discover/modpacks',
	server: '/discover/servers',
}

const open = ref(false)
const query = ref('')
const tags = ref<Tag[]>([])
const selectedIndex = ref(0)
const inputEl = ref<HTMLInputElement | null>(null)
const suggestionEls = ref<(HTMLElement | null)[]>([])

const animatedText = ref('')
let animTimer: ReturnType<typeof setTimeout> | null = null

function stopAnimation() {
	if (animTimer) clearTimeout(animTimer)
	animTimer = null
	animatedText.value = ''
}

function startAnimation(immediate = false) {
	let exIdx = 0
	let charIdx = 0
	let deleting = false

	function tick() {
		if (!open.value || query.value || tags.value.length) {
			animatedText.value = ''
			return
		}
		const target = PLACEHOLDER_EXAMPLES[exIdx] ?? ''
		if (!deleting) {
			charIdx++
			animatedText.value = target.slice(0, charIdx)
			if (charIdx === target.length) {
				deleting = true
				animTimer = setTimeout(tick, 1400)
			} else {
				animTimer = setTimeout(tick, 75)
			}
		} else {
			charIdx--
			animatedText.value = target.slice(0, charIdx)
			if (charIdx === 0) {
				deleting = false
				exIdx = (exIdx + 1) % PLACEHOLDER_EXAMPLES.length
				animTimer = setTimeout(tick, 350)
			} else {
				animTimer = setTimeout(tick, 38)
			}
		}
	}

	if (immediate) tick()
	else animTimer = setTimeout(tick, 500)
}

const activePlaceholder = computed(() => {
	if (tags.value.length) return ''
	return animatedText.value
})

watch(open, (val) => {
	if (val) startAnimation(true)
	else stopAnimation()
})

watch(
	[query, tags],
	() => {
		if (query.value || tags.value.length) {
			stopAnimation()
		} else if (open.value) {
			stopAnimation()
			startAnimation(true)
		}
	},
	{ deep: true },
)

function hasTag(facet: string, value: string) {
	return tags.value.some((t) => t.facet === facet && t.value === value)
}

function hasFacet(facet: string) {
	return tags.value.some((t) => t.facet === facet)
}

function matchPos(label: string, q: string): { matchStart: number; matchEnd: number } | undefined {
	if (!q) return undefined
	const idx = label.toLowerCase().indexOf(q.toLowerCase())
	if (idx === -1) return undefined
	return { matchStart: idx, matchEnd: idx + q.length }
}

const isServerMode = computed(() => {
	if (tags.value.some((t) => t.facet === 'type' && t.value === 'server')) return true
	const serverCatSet = new Set(serverCategories.value)
	return tags.value.some((t) => t.facet === 'category' && serverCatSet.has(t.value))
})

const isNonServerMode = computed(() => {
	if (tags.value.some((t) => t.facet === 'type' && t.value !== 'server')) return true
	return tags.value.some((t) => t.facet === 'loader')
})

const suggestions = computed<Suggestion[]>(() => {
	const q = query.value.trim().toLowerCase()
	const results: Suggestion[] = []

	if (q) {
		if (!hasFacet('type')) {
			const validTypes = isServerMode.value
				? ['server']
				: isNonServerMode.value
					? TYPES.filter((t) => t !== 'server')
					: TYPES
			for (const t of validTypes) {
				if (t.includes(q)) {
					results.push({
						id: `type:${t}`,
						icon: PackageIcon,
						label: t,
						facet: 'type',
						value: t,
						action: 'add-tag',
						...matchPos(t, q),
					})
				}
			}
		}

		if (!isServerMode.value) {
			for (const l of loaders.value) {
				if (l.includes(q) && !hasTag('loader', l)) {
					results.push({
						id: `loader:${l}`,
						icon: CpuIcon,
						label: l,
						facet: 'loader',
						value: l,
						action: 'add-tag',
						...matchPos(l, q),
					})
				}
			}
		}

		if (!isServerMode.value) {
			for (const c of categories.value) {
				if (c.includes(q) && !hasTag('category', c)) {
					results.push({
						id: `category:${c}`,
						icon: TagIcon,
						label: c,
						facet: 'category',
						value: c,
						action: 'add-tag',
						...matchPos(c, q),
					})
				}
			}
		}

		if (!isNonServerMode.value) {
			for (const c of serverCategories.value) {
				if (c.includes(q) && !hasTag('category', c)) {
					results.push({
						id: `server-category:${c}`,
						icon: TagIcon,
						label: c,
						facet: 'category',
						value: c,
						action: 'add-tag',
						...matchPos(c, q),
					})
				}
			}
		}

		const versionMatches = versions.value
			.filter((v) => v.startsWith(q) && !hasTag('version', v))
			.sort((a, b) => a.length - b.length || a.localeCompare(b))
		for (const v of versionMatches) {
			results.push({
				id: `version:${v}`,
				icon: HashIcon,
				label: v,
				facet: 'version',
				value: v,
				action: 'add-tag',
				...matchPos(v, q),
			})
		}

		if (!isServerMode.value && !hasFacet('license') && 'open source'.includes(q)) {
			results.push({
				id: 'license:open-source',
				icon: ScaleIcon,
				label: 'open source',
				facet: 'license',
				value: 'open-source',
				action: 'add-tag',
				...matchPos('open source', q),
			})
		}

		if (!isServerMode.value) {
			for (const e of ENV_OPTIONS) {
				if (e.includes(q) && !hasTag('env', e)) {
					results.push({
						id: `env:${e}`,
						icon: MonitorIcon,
						label: e,
						facet: 'env',
						value: e,
						action: 'add-tag',
						...matchPos(e, q),
					})
				}
			}
		}

		if (!hasFacet('sort')) {
			const sortOpts = isServerMode.value ? SERVER_SORT_OPTIONS : SORT_OPTIONS
			for (const s of sortOpts) {
				if (s.display.toLowerCase().includes(q)) {
					results.push({
						id: `sort:${s.name}`,
						icon: ArrowUpDownIcon,
						label: s.display,
						facet: 'sort',
						value: s.display,
						action: 'add-tag',
						...matchPos(s.display, q),
					})
				}
			}
		}

		results.push({ id: 'search', icon: SearchIcon, label: query.value, action: 'search' })
	}

	return results.slice(0, 8)
})

watch([query, () => tags.value.length], () => {
	selectedIndex.value = 0
})

function openModal() {
	open.value = true
	nextTick(() => inputEl.value?.focus())
}

function close() {
	open.value = false
	query.value = ''
	tags.value = []
	selectedIndex.value = 0
}

function removeTag(facet: string, value: string) {
	tags.value = tags.value.filter((t) => !(t.facet === facet && t.value === value))
	inputEl.value?.focus()
}

function applyExample(ex: Example) {
	tags.value = [...ex.tags]
	query.value = ex.query ?? ''
	nextTick(() => inputEl.value?.focus())
}

function selectSuggestion(s: Suggestion) {
	if (s.action === 'add-tag' && s.facet && s.value) {
		if (s.facet === 'sort') tags.value = tags.value.filter((t) => t.facet !== 'sort')
		tags.value.push({ facet: s.facet, value: s.value })
		query.value = ''
		nextTick(() => inputEl.value?.focus())
	} else if (s.action === 'search') {
		executeSearch()
	}
}

function executeSearch() {
	const typeTag = tags.value.find((t) => t.facet === 'type')
	const categoryTags = tags.value.filter((t) => t.facet === 'category')
	const versionTags = tags.value.filter((t) => t.facet === 'version')
	const basePath = isServerMode.value
		? '/discover/servers'
		: typeTag
			? (TYPE_PATH[typeTag.value] ?? '/discover/mods')
			: '/discover/mods'
	const params = new URLSearchParams()
	if (query.value.trim()) params.set('q', query.value.trim())

	if (isServerMode.value) {
		for (const t of categoryTags) params.append('sc', t.value)
		for (const t of versionTags) params.append('sgv', t.value)
	} else {
		for (const t of tags.value.filter((t) => t.facet === 'loader'))
			params.append('g', `categories:${t.value}`)
		for (const t of categoryTags)
			params.append(gCategories.value.has(t.value) ? 'g' : 'f', `categories:${t.value}`)
		for (const t of versionTags) params.append('v', t.value)
		if (tags.value.some((t) => t.facet === 'license')) params.set('l', 'true')
		for (const t of tags.value.filter((t) => t.facet === 'env')) params.append('e', t.value)
	}

	const sortTag = tags.value.find((t) => t.facet === 'sort')
	if (sortTag) {
		const allSortOpts = [...SORT_OPTIONS, ...SERVER_SORT_OPTIONS]
		const apiName = allSortOpts.find((s) => s.display === sortTag.value)?.name ?? sortTag.value
		params.set(isServerMode.value ? 'ss' : 's', apiName)
	}

	const qs = params.toString().replaceAll('%3A', ':')
	navigate(`https://modrinth.com${basePath}${qs ? '?' + qs : ''}`)

	const labelParts = [
		...tags.value.map((t) => t.value.replace(/-/g, ' ')),
		query.value.trim(),
	].filter(Boolean)
	if (labelParts.length) {
		saveRecentSearch({
			label: labelParts.join(' '),
			tags: [...tags.value],
			query: query.value.trim(),
		})
	}

	close()
}

function onKeydown(e: KeyboardEvent) {
	const inExamples = !query.value && !tags.value.length && !suggestions.value.length
	const displayedList = recentSearches.value.length ? recentSearches.value : EXAMPLES
	const listLength = inExamples ? displayedList.length : suggestions.value.length

	if (e.key === 'Escape') {
		close()
	} else if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) {
		e.preventDefault()
		selectedIndex.value = Math.max(0, Math.min(selectedIndex.value + 1, listLength - 1))
		if (!inExamples) suggestionEls.value[selectedIndex.value]?.scrollIntoView({ block: 'nearest' })
	} else if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) {
		e.preventDefault()
		selectedIndex.value = Math.max(selectedIndex.value - 1, 0)
		if (!inExamples) suggestionEls.value[selectedIndex.value]?.scrollIntoView({ block: 'nearest' })
	} else if (e.key === 'Enter') {
		e.preventDefault()
		const example = displayedList[selectedIndex.value]
		const suggestion = suggestions.value[selectedIndex.value]
		if (inExamples && example) {
			applyExample(example)
		} else if (!inExamples && suggestion) {
			selectSuggestion(suggestion)
		} else {
			executeSearch()
		}
	} else if (e.key === 'Backspace' && !query.value && tags.value.length) {
		tags.value.pop()
	}
}

function onGlobalKeydown(e: KeyboardEvent) {
	if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
		e.preventDefault()
		if (open.value) close()
		else openModal()
		return
	}
	if (e.key === '/' && !open.value) {
		const target = e.target as HTMLElement
		const tag = target.tagName.toLowerCase()
		if (tag !== 'input' && tag !== 'textarea' && !target.isContentEditable) {
			e.preventDefault()
			openModal()
		}
	}
}

onMounted(async () => {
	window.addEventListener('keydown', onGlobalKeydown)
	loadRecentSearches()

	try {
		const [loadersRes, categoriesRes, versionsRes] = await Promise.all([
			fetchLoaderTags(),
			fetchCategoryTags(),
			fetchGameVersionTags(),
		])
		loaders.value = loadersRes.map((l) => l.name)
		const allCats = categoriesRes.filter((c) => c.project_type !== 'minecraft_java_server')
		categories.value = [...new Set(allCats.map((c) => c.name))]
		gCategories.value = new Set(
			allCats
				.filter((c) => c.header === 'resolutions' || c.header === 'loaders')
				.map((c) => c.name),
		)
		serverCategories.value = categoriesRes
			.filter((c) => c.project_type === 'minecraft_java_server')
			.map((c) => c.name)
		versions.value = versionsRes.map((v) => v.version)
	} catch (err) {
		console.error('[Modrinth Extras] Failed to load search suggestions:', err)
	}
})

onUnmounted(() => {
	window.removeEventListener('keydown', onGlobalKeydown)
	stopAnimation()
})
</script>

<style scoped>
.quick-search-overlay-enter-active,
.quick-search-overlay-leave-active {
	transition: opacity 0.2s ease;
}
.quick-search-overlay-enter-from,
.quick-search-overlay-leave-to {
	opacity: 0;
}
.quick-search-overlay-enter-active .qs-panel,
.quick-search-overlay-leave-active .qs-panel {
	transition:
		transform 0.2s ease,
		opacity 0.2s ease;
}
.quick-search-overlay-enter-from .qs-panel,
.quick-search-overlay-leave-to .qs-panel {
	transform: scale(0.96) translateY(-8px);
	opacity: 0;
}
</style>
