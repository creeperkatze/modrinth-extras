<template>
	<NewModal
		ref="modal"
		:header="formatMessage(messages['collectionDownload.title'])"
		max-width="600px"
		scrollable
		max-content-height="70vh"
		actions-divider
	>
		<div
			v-if="state === 'loading'"
			class="flex items-center justify-center gap-2 p-8 text-secondary"
		>
			<SpinnerIcon class="size-5 animate-spin" aria-hidden="true" />
			{{ formatMessage(messages['collectionDownload.loading']) }}
		</div>

		<div v-else-if="state === 'error'" class="flex flex-col items-center gap-3 p-8 text-center">
			<span class="text-secondary">{{ formatMessage(messages['collectionDownload.failed']) }}</span>
			<Button @click="load">
				<RefreshCwIcon aria-hidden="true" />
				{{ formatMessage(messages['collectionDownload.retry']) }}
			</Button>
		</div>

		<div
			v-else-if="state === 'ready' && installable.length === 0"
			class="p-8 text-center text-secondary"
		>
			{{ formatMessage(messages['collectionDownload.nothing']) }}
		</div>

		<div v-else-if="phase === 'downloading'" class="flex flex-col gap-4">
			<CollectionDownloadProgress
				:name="collectionName"
				:icon-url="iconUrl"
				:done="doneCount"
				:count="included.length"
				:loaded-bytes="loadedBytes"
				:total-bytes="totalBytes"
			/>
			<div class="h-px shrink-0 bg-surface-5" />
			<CollectionProjectList
				:title="formatMessage(messages['collectionDownload.files'])"
				:items="includedItems"
				flat
			/>
		</div>

		<div v-else-if="phase === 'incomplete'" class="flex flex-col gap-6">
			<Admonition
				type="warning"
				:header="
					formatMessage(messages['collectionDownload.incomplete'], { count: failedItems.length })
				"
			>
				{{ formatMessage(messages['collectionDownload.incompleteDescription']) }}
			</Admonition>
			<CollectionProjectList
				:title="formatMessage(messages['collectionDownload.missing'])"
				:items="failedItems"
			/>
		</div>

		<div v-else-if="state === 'ready'" class="flex flex-col gap-6">
			<div class="flex flex-col gap-2">
				<span class="font-semibold text-contrast">
					{{ formatMessage(messages['collectionDownload.mode']) }}
				</span>
				<SegmentedControl
					v-model="mode"
					:items="MODES"
					:format-label="modeLabel"
					:disabled-items="selection ? [] : ['compatible']"
					:disabled-tooltip="formatMessage(messages['collectionDownload.noneIncluded'])"
					:aria-label="formatMessage(messages['collectionDownload.mode'])"
				/>
				<span class="text-sm text-secondary">
					{{ formatMessage(messages[`collectionDownload.${mode}Description`]) }}
				</span>
			</div>

			<div v-if="mode === 'compatible'" class="flex flex-col gap-2">
				<span class="font-semibold text-contrast">
					{{ formatMessage(messages['collectionDownload.format']) }}
				</span>
				<SegmentedControl
					v-model="format"
					:items="FORMATS"
					:format-label="formatLabel"
					:disabled-items="onlyPlugins ? ['mrpack'] : []"
					:disabled-tooltip="formatMessage(messages['collectionDownload.zipOnlyDescription'])"
					:aria-label="formatMessage(messages['collectionDownload.format'])"
				/>
				<span class="text-sm text-secondary">
					{{ formatMessage(messages[`collectionDownload.${format}Description`]) }}
				</span>
			</div>

			<div
				v-if="mode === 'compatible' && selection"
				class="grid grid-cols-1 gap-4"
				:class="{ 'sm:grid-cols-2': hasMods || hasPlugins }"
			>
				<div class="flex flex-col gap-2">
					<span class="font-semibold text-contrast">
						{{ formatMessage(messages['collectionDownload.gameVersion']) }}
					</span>
					<Combobox
						:model-value="selection.gameVersion"
						:options="gameVersionOptions"
						searchable
						@update:model-value="(gameVersion) => select({ gameVersion })"
					/>
				</div>
				<div v-if="hasMods" class="flex flex-col gap-2" :class="{ 'sm:col-start-1': hasPlugins }">
					<span class="font-semibold text-contrast">
						{{ formatMessage(messages['collectionDownload.loader']) }}
					</span>
					<Combobox
						:model-value="selection.loader"
						:options="loaderOptions"
						show-icon-in-selected
						@update:model-value="(loader) => select({ loader })"
					/>
				</div>
				<div v-if="hasPlugins" class="flex flex-col gap-2">
					<span class="font-semibold text-contrast">
						{{ formatMessage(messages['collectionDownload.pluginLoader']) }}
					</span>
					<Combobox
						:model-value="selection.pluginLoader"
						:options="pluginLoaderOptions"
						show-icon-in-selected
						@update:model-value="(pluginLoader) => select({ pluginLoader })"
					/>
				</div>
			</div>

			<label
				v-if="mode === 'compatible' && (hasMods || hasPlugins)"
				class="flex cursor-pointer items-center justify-between gap-4"
			>
				<span class="flex flex-col gap-0.5">
					<span class="font-semibold text-contrast">
						{{ formatMessage(messages['collectionDownload.dependencies']) }}
					</span>
					<span class="text-sm text-secondary">
						{{ formatMessage(messages['collectionDownload.dependenciesDescription']) }}
					</span>
				</span>
				<Toggle v-model="withDependencies" />
			</label>

			<CollectionProjectList
				:title="formatMessage(messages['collectionDownload.included'])"
				:items="resolving ? [] : includedItems"
				:aside="!resolving && totalBytes > 0 ? formatBytes(totalBytes, locale) : undefined"
			>
				<div v-if="resolving" class="flex items-center gap-2 text-sm text-secondary">
					<SpinnerIcon class="size-4 animate-spin" aria-hidden="true" />
					{{ formatMessage(messages['collectionDownload.resolving']) }}
				</div>
				<div v-else-if="resolveFailed" class="flex items-center justify-between gap-3">
					<span class="text-sm text-secondary">
						{{ formatMessage(messages['collectionDownload.resolveFailed']) }}
					</span>
					<Button @click="resolve">
						<RefreshCwIcon aria-hidden="true" />
						{{ formatMessage(messages['collectionDownload.retry']) }}
					</Button>
				</div>
				<span v-else-if="resolved.length === 0" class="text-sm text-secondary">
					{{ formatMessage(messages['collectionDownload.noneIncluded']) }}
				</span>
			</CollectionProjectList>

			<CollectionProjectList
				v-if="!resolving && !resolveFailed && notIncluded.length > 0"
				:title="
					formatMessage(
						messages[
							mode === 'compatible'
								? 'collectionDownload.incompatible'
								: 'collectionDownload.notIncluded'
						],
					)
				"
				:description="notIncludedDescription"
				:items="notIncluded.map(projectItem)"
				muted
			/>

			<CollectionProjectList
				v-if="!resolving && zipOnly.length > 0"
				:title="formatMessage(messages['collectionDownload.zipOnly'])"
				:description="formatMessage(messages['collectionDownload.zipOnlyDescription'])"
				:items="zipOnly.map(entryItem)"
				muted
			/>

			<CollectionProjectList
				v-if="unsupported.length > 0"
				:title="formatMessage(messages['collectionDownload.unsupported'])"
				:description="formatMessage(messages['collectionDownload.unsupportedDescription'])"
				:items="unsupported.map(projectItem)"
				muted
			/>
		</div>

		<template #actions>
			<div class="flex flex-wrap items-center justify-end gap-2">
				<span v-if="phase === 'downloading'" class="mr-auto text-sm text-secondary">
					{{ formatMessage(messages['collectionDownload.background']) }}
				</span>
				<Button @click="cancel">
					<XIcon aria-hidden="true" />
					{{ formatMessage(messages['collectionDownload.cancel']) }}
				</Button>
				<template v-if="phase === 'incomplete'">
					<Button v-if="doneCount > 0" @click="saveZip">
						<DownloadIcon aria-hidden="true" />
						{{ formatMessage(messages['collectionDownload.saveIncomplete']) }}
					</Button>
					<Button type="colored" color="brand" @click="fetchFiles">
						<RefreshCwIcon aria-hidden="true" />
						{{ formatMessage(messages['collectionDownload.retry']) }}
					</Button>
				</template>
				<Button
					v-else-if="phase === 'settings'"
					type="colored"
					color="brand"
					:disabled="resolving || savingPack || included.length === 0"
					@click="download"
				>
					<SpinnerIcon v-if="savingPack" class="animate-spin" aria-hidden="true" />
					<DownloadIcon v-else aria-hidden="true" />
					{{ downloadLabel }}
				</Button>
			</div>
		</template>
	</NewModal>
</template>

<script setup lang="ts">
import { ModrinthApiError } from '@modrinth/api-client'
import { DownloadIcon, getLoaderIcon, RefreshCwIcon, SpinnerIcon, XIcon } from '@modrinth/assets'
import {
	Admonition,
	Button,
	Combobox,
	type ComboboxOption,
	defineMessages,
	formatLoader,
	NewModal,
	SegmentedControl,
	Toggle,
	useVIntl,
} from '@modrinth/ui'
import { computed, h, onUnmounted, reactive, ref, shallowRef, useTemplateRef, watch } from 'vue'

import { showNotification } from '../../content/notifications'
import { reportError } from '../../core/telemetry'
import {
	bestSelection,
	type CollectionProject,
	type ContentKind,
	fetchReleaseVersions,
	loadCollection,
	MOD_LOADERS,
	type ModLoader,
	mightSupport,
	PLUGIN_LOADERS,
	type PluginLoader,
	type Selection,
} from '../../features/collection-download/collection'
import {
	buildMrpack,
	type ExportFormat,
	exportFileName,
	MissingLoaderVersionError,
} from '../../features/collection-download/export'
import {
	createZipDownload,
	type FileStatus,
	type ZipDownload,
} from '../../features/collection-download/files'
import {
	type ResolvedEntry,
	resolveCollection,
	resolveEverything,
} from '../../features/collection-download/resolve'
import { formatBytes } from '../../utils/bytes'
import { saveBlob } from '../../utils/dom'
import CollectionDownloadProgress from './CollectionDownloadProgress.vue'
import CollectionProjectList, { type ProjectListItem } from './CollectionProjectList.vue'

const props = defineProps<{
	collectionId: string
	collectionName: string
}>()

const { formatMessage, locale } = useVIntl()

const messages = defineMessages({
	'collectionDownload.title': {
		id: 'collectionDownload.title',
		defaultMessage: 'Download collection',
	},
	'collectionDownload.loading': {
		id: 'collectionDownload.loading',
		defaultMessage: 'Loading projects…',
	},
	'collectionDownload.failed': {
		id: 'collectionDownload.failed',
		defaultMessage: "Couldn't load the projects of this collection. Wait a moment and try again.",
	},
	'collectionDownload.retry': { id: 'collectionDownload.retry', defaultMessage: 'Retry' },
	'collectionDownload.nothing': {
		id: 'collectionDownload.nothing',
		defaultMessage: 'None of the projects in this collection can be downloaded together.',
	},
	'collectionDownload.mode': { id: 'collectionDownload.mode', defaultMessage: 'Download' },
	'collectionDownload.compatible': {
		id: 'collectionDownload.compatible',
		defaultMessage: 'Compatible',
	},
	'collectionDownload.compatibleDescription': {
		id: 'collectionDownload.compatibleDescription',
		defaultMessage: 'One game version and loader.',
	},
	'collectionDownload.everything': {
		id: 'collectionDownload.everything',
		defaultMessage: 'Everything',
	},
	'collectionDownload.everythingDescription': {
		id: 'collectionDownload.everythingDescription',
		defaultMessage: 'The newest version of every project.',
	},
	'collectionDownload.format': { id: 'collectionDownload.format', defaultMessage: 'Format' },
	'collectionDownload.mrpack': { id: 'collectionDownload.mrpack', defaultMessage: 'Modpack' },
	'collectionDownload.mrpackDescription': {
		id: 'collectionDownload.mrpackDescription',
		defaultMessage: 'For the Modrinth App and other launchers.',
	},
	'collectionDownload.zip': { id: 'collectionDownload.zip', defaultMessage: 'Zip file' },
	'collectionDownload.zipDescription': {
		id: 'collectionDownload.zipDescription',
		defaultMessage: 'Files sorted into folders.',
	},
	'collectionDownload.gameVersion': {
		id: 'collectionDownload.gameVersion',
		defaultMessage: 'Game version',
	},
	'collectionDownload.loader': { id: 'collectionDownload.loader', defaultMessage: 'Loader' },
	'collectionDownload.pluginLoader': {
		id: 'collectionDownload.pluginLoader',
		defaultMessage: 'Server software',
	},
	'collectionDownload.zipOnly': {
		id: 'collectionDownload.zipOnly',
		defaultMessage: 'Only in the zip file',
	},
	'collectionDownload.zipOnlyDescription': {
		id: 'collectionDownload.zipOnlyDescription',
		defaultMessage: "A modpack can't contain plugins.",
	},
	'collectionDownload.plugin': { id: 'collectionDownload.plugin', defaultMessage: 'Plugin' },
	'collectionDownload.projectCount': {
		id: 'collectionDownload.projectCount',
		defaultMessage: '{count, plural, one {# compatible project} other {# compatible projects}}',
	},
	'collectionDownload.dependencies': {
		id: 'collectionDownload.dependencies',
		defaultMessage: 'Include dependencies',
	},
	'collectionDownload.dependenciesDescription': {
		id: 'collectionDownload.dependenciesDescription',
		defaultMessage: 'Adds what the included mods and plugins need to run.',
	},
	'collectionDownload.included': {
		id: 'collectionDownload.included',
		defaultMessage: 'Included',
	},
	'collectionDownload.resolving': {
		id: 'collectionDownload.resolving',
		defaultMessage: 'Finding the right versions…',
	},
	'collectionDownload.resolveFailed': {
		id: 'collectionDownload.resolveFailed',
		defaultMessage: "Couldn't find the right versions. Wait a moment and try again.",
	},
	'collectionDownload.noneIncluded': {
		id: 'collectionDownload.noneIncluded',
		defaultMessage: 'No project has a version for this game version and loader.',
	},
	'collectionDownload.dependency': {
		id: 'collectionDownload.dependency',
		defaultMessage: 'Dependency',
	},
	'collectionDownload.incompatible': {
		id: 'collectionDownload.incompatible',
		defaultMessage: 'Not compatible',
	},
	'collectionDownload.incompatibleDescription': {
		id: 'collectionDownload.incompatibleDescription',
		defaultMessage: 'No version for {loader} {gameVersion}.',
	},
	'collectionDownload.notIncluded': {
		id: 'collectionDownload.notIncluded',
		defaultMessage: 'Not included',
	},
	'collectionDownload.noVersion': {
		id: 'collectionDownload.noVersion',
		defaultMessage: 'No file could be found.',
	},
	'collectionDownload.incompatibleVersionDescription': {
		id: 'collectionDownload.incompatibleVersionDescription',
		defaultMessage: 'No version for {gameVersion}.',
	},
	'collectionDownload.unsupported': {
		id: 'collectionDownload.unsupported',
		defaultMessage: "Can't be included",
	},
	'collectionDownload.unsupportedDescription': {
		id: 'collectionDownload.unsupportedDescription',
		defaultMessage: "Modpacks and servers can't be combined with other projects.",
	},
	'collectionDownload.mod': { id: 'collectionDownload.mod', defaultMessage: 'Mod' },
	'collectionDownload.resourcepack': {
		id: 'collectionDownload.resourcepack',
		defaultMessage: 'Resource pack',
	},
	'collectionDownload.shader': { id: 'collectionDownload.shader', defaultMessage: 'Shader' },
	'collectionDownload.datapack': { id: 'collectionDownload.datapack', defaultMessage: 'Data pack' },
	'collectionDownload.cancel': { id: 'collectionDownload.cancel', defaultMessage: 'Cancel' },
	'collectionDownload.download': {
		id: 'collectionDownload.download',
		defaultMessage: 'Download {count, plural, one {# project} other {# projects}}',
	},
	'collectionDownload.background': {
		id: 'collectionDownload.background',
		defaultMessage: 'You can close this window while it downloads.',
	},
	'collectionDownload.incomplete': {
		id: 'collectionDownload.incomplete',
		defaultMessage: "{count, plural, one {# file} other {# files}} couldn't be downloaded",
	},
	'collectionDownload.incompleteDescription': {
		id: 'collectionDownload.incompleteDescription',
		defaultMessage: 'Retry only downloads what is missing.',
	},
	'collectionDownload.files': { id: 'collectionDownload.files', defaultMessage: 'Files' },
	'collectionDownload.missing': { id: 'collectionDownload.missing', defaultMessage: 'Missing' },
	'collectionDownload.saveIncomplete': {
		id: 'collectionDownload.saveIncomplete',
		defaultMessage: 'Save without them',
	},
	'collectionDownload.exportFailed': {
		id: 'collectionDownload.exportFailed',
		defaultMessage: "Couldn't download the collection",
	},
	'collectionDownload.exportFailedText': {
		id: 'collectionDownload.exportFailedText',
		defaultMessage: 'Something went wrong. Try again in a moment.',
	},
	'collectionDownload.noLoaderVersion': {
		id: 'collectionDownload.noLoaderVersion',
		defaultMessage: 'There is no {loader} release for {gameVersion} yet.',
	},
})

const modal = useTemplateRef<InstanceType<typeof NewModal>>('modal')

const state = ref<'idle' | 'loading' | 'error' | 'ready'>('idle')
const iconUrl = ref<string | null>(null)
const projects = shallowRef<CollectionProject[]>([])
const releases = shallowRef<string[]>([])
const selection = ref<Selection | null>(null)
const format = ref<ExportFormat>('mrpack')
type Mode = 'compatible' | 'everything'
const mode = ref<Mode>('everything')
const withDependencies = ref(true)
const resolved = shallowRef<ResolvedEntry[]>([])
const resolving = ref(false)
const resolveFailed = ref(false)
const savingPack = ref(false)
const phase = ref<'settings' | 'downloading' | 'incomplete'>('settings')
const statuses = reactive(new Map<string, FileStatus>())
const loadedBytes = ref(0)

const FORMATS: ExportFormat[] = ['mrpack', 'zip']
const MODES: Mode[] = ['everything', 'compatible']

function modeLabel(item: Mode): string {
	return formatMessage(messages[`collectionDownload.${item}`])
}

// Files for different versions and loaders can't make up a modpack
const exportFormat = computed(() => (mode.value === 'everything' ? 'zip' : format.value))

function entryDetails({ kind, version, loaders }: ResolvedEntry): string {
	if (mode.value === 'compatible') return `${kindLabel(kind)} · ${version.version_number}`
	const details = [kindLabel(kind)]
	if (kind === 'mod' || kind === 'plugin') {
		details.push(loaders.map((name) => formatLoader(formatMessage, name)).join(', '))
	}
	const gameVersion = version.game_versions?.at(-1)
	if (gameVersion) details.push(gameVersion)
	return details.join(' · ')
}

// A project that is both a mod and a plugin has two files
function entryKey(entry: ResolvedEntry): string {
	return `${entry.project.id}-${entry.kind}`
}

function projectItem(project: CollectionProject): ProjectListItem {
	return { key: project.id, name: project.name, iconUrl: project.iconUrl }
}

function entryItem(entry: ResolvedEntry): ProjectListItem {
	const key = entryKey(entry)
	return {
		...projectItem(entry.project),
		key,
		details: entryDetails(entry),
		badge: entry.dependency ? formatMessage(messages['collectionDownload.dependency']) : undefined,
		status: statuses.get(key),
	}
}

function formatLabel(item: ExportFormat): string {
	return formatMessage(messages[`collectionDownload.${item}`])
}

const installable = computed(() => projects.value.filter((project) => project.kind))
const unsupported = computed(() => projects.value.filter((project) => !project.kind))
const hasMods = computed(() => installable.value.some((project) => project.kind === 'mod'))
const hasPlugins = computed(() => installable.value.some((project) => project.kind === 'plugin'))
// Nothing could go into a modpack then
const onlyPlugins = computed(() => installable.value.every((project) => project.kind === 'plugin'))

function countFor(next: Selection): number {
	return installable.value.filter((project) => mightSupport(project, next)).length
}

function projectCount(count: number): string {
	return formatMessage(messages['collectionDownload.projectCount'], { count })
}

// Only versions at least one project supports, each with how many do
const gameVersionOptions = computed<ComboboxOption<string>[]>(() => {
	if (!selection.value) return []
	const current = selection.value
	return releases.value.flatMap((gameVersion) => {
		const count = countFor({ ...current, gameVersion })
		return count > 0
			? [{ value: gameVersion, label: gameVersion, subLabel: projectCount(count) }]
			: []
	})
})

// Colored like Modrinth's loader filters, inline so it wins over the dropdown's icon color
function loaderIcon(loader: string) {
	const icon = getLoaderIcon(loader)
	if (!icon) return undefined
	return () => h(icon, { style: { color: `var(--color-platform-${loader})` } })
}

const loaderOptions = computed<ComboboxOption<ModLoader>[]>(() => {
	if (!selection.value) return []
	const current = selection.value
	return MOD_LOADERS.map((loader) => ({
		value: loader,
		label: formatLoader(formatMessage, loader),
		subLabel: projectCount(countFor({ ...current, loader })),
		icon: loaderIcon(loader),
	}))
})

const pluginLoaderOptions = computed<ComboboxOption<PluginLoader>[]>(() => {
	if (!selection.value) return []
	const current = selection.value
	return PLUGIN_LOADERS.map((pluginLoader) => ({
		value: pluginLoader,
		label: formatLoader(formatMessage, pluginLoader),
		subLabel: projectCount(countFor({ ...current, pluginLoader })),
		icon: loaderIcon(pluginLoader),
	}))
})

// A .mrpack is a client modpack, so plugins are left out of it
const zipOnly = computed(() =>
	exportFormat.value === 'mrpack' ? resolved.value.filter((entry) => entry.kind === 'plugin') : [],
)
const included = computed(() => resolved.value.filter((entry) => !zipOnly.value.includes(entry)))

const includedItems = computed(() => included.value.map(entryItem))
const failedItems = computed(() => includedItems.value.filter((item) => item.status === 'failed'))
const doneCount = computed(
	() => includedItems.value.filter((item) => item.status === 'done').length,
)
const totalBytes = computed(() =>
	included.value.reduce((total, entry) => total + entry.file.size, 0),
)

const notIncluded = computed(() => {
	const ids = new Set(resolved.value.map((entry) => entry.project.id))
	return installable.value.filter((project) => !ids.has(project.id))
})

const notIncludedDescription = computed(() => {
	if (mode.value === 'everything') return formatMessage(messages['collectionDownload.noVersion'])
	if (!selection.value) return ''
	const { gameVersion, loader, pluginLoader } = selection.value
	const loaders = [hasMods.value && loader, hasPlugins.value && pluginLoader].filter(
		(name) => name !== false,
	)
	return loaders.length > 0
		? formatMessage(messages['collectionDownload.incompatibleDescription'], {
				loader: loaders.map((name) => formatLoader(formatMessage, name)).join(' / '),
				gameVersion,
			})
		: formatMessage(messages['collectionDownload.incompatibleVersionDescription'], { gameVersion })
})

const downloadLabel = computed(() =>
	formatMessage(messages['collectionDownload.download'], {
		count: new Set(included.value.map((entry) => entry.project.id)).size,
	}),
)

function kindLabel(kind: ContentKind): string {
	return formatMessage(messages[`collectionDownload.${kind}`])
}

// API errors can contain the collection's projects, so only their status is reported
function report(action: string, err: unknown) {
	console.error(`[Modrinth Extras] Failed to ${action}:`, err)
	const reason =
		err instanceof ModrinthApiError ? `status ${err.statusCode ?? 'unknown'}` : String(err)
	reportError(new Error(`Failed to ${action}: ${reason}`))
}

async function load() {
	state.value = 'loading'
	try {
		const [loaded, versions] = await Promise.all([
			loadCollection(props.collectionId),
			fetchReleaseVersions(),
		])
		iconUrl.value = loaded.iconUrl
		projects.value = loaded.projects
		releases.value = versions
		if (onlyPlugins.value) format.value = 'zip'
		selection.value = bestSelection(installable.value, versions)
		state.value = 'ready'
	} catch (err) {
		report('load collection', err)
		state.value = 'error'
	}
}

function select(change: Partial<Selection>) {
	if (selection.value) selection.value = { ...selection.value, ...change }
}

// A newer pick cancels the lookups of the one before
let lookup: AbortController | null = null

async function resolve() {
	lookup?.abort()
	const { signal } = (lookup = new AbortController())
	resolving.value = true
	resolveFailed.value = false
	try {
		const entries =
			mode.value === 'everything' || !selection.value
				? await resolveEverything(projects.value, signal)
				: await resolveCollection(projects.value, selection.value, withDependencies.value, signal)
		if (signal.aborted) return
		resolved.value = entries
	} catch (err) {
		if (signal.aborted) return
		report('resolve collection versions', err)
		resolved.value = []
		resolveFailed.value = true
	}
	resolving.value = false
}

watch([mode, selection, withDependencies, projects], resolve)

function save(blob: Blob) {
	saveBlob(blob, exportFileName(props.collectionName, exportFormat.value))
	modal.value?.hide()
}

function showExportError(text: string) {
	showNotification({
		type: 'error',
		title: formatMessage(messages['collectionDownload.exportFailed']),
		text,
	})
}

async function savePack(target: Selection) {
	const { loader, gameVersion } = target
	savingPack.value = true
	try {
		save(await buildMrpack(props.collectionName, target, included.value))
	} catch (err) {
		if (err instanceof MissingLoaderVersionError) {
			showExportError(
				formatMessage(messages['collectionDownload.noLoaderVersion'], {
					loader: formatLoader(formatMessage, loader),
					gameVersion,
				}),
			)
		} else {
			report('export collection as a modpack', err)
			showExportError(formatMessage(messages['collectionDownload.exportFailedText']))
		}
	} finally {
		savingPack.value = false
	}
}

let zip: ZipDownload | null = null
let transfer: AbortController | null = null
let unmounted = false

function resetDownload() {
	transfer?.abort()
	zip = null
	statuses.clear()
	loadedBytes.value = 0
	phase.value = 'settings'
}

function saveZip() {
	if (!zip) return
	save(zip.finish())
	resetDownload()
}

async function fetchFiles() {
	if (!zip) return
	const { signal } = (transfer = new AbortController())
	const count = included.value.length
	phase.value = 'downloading'
	try {
		const failed = await zip.fetchMissing(signal)
		if (failed.length === 0) return saveZip()
		report('download collection files', `${failed.length} of ${count} missing`)
		// Nobody is left to ask after leaving the page
		if (unmounted) {
			showExportError(
				formatMessage(messages['collectionDownload.incomplete'], { count: failed.length }),
			)
			if (failed.length < count) saveZip()
			return
		}
		phase.value = 'incomplete'
		modal.value?.show()
	} catch (err) {
		if (signal.aborted) return
		report('export collection as a zip', err)
		showExportError(formatMessage(messages['collectionDownload.exportFailedText']))
		resetDownload()
	}
}

function download() {
	if (exportFormat.value === 'mrpack') return savePack(selection.value!)
	zip = createZipDownload(included.value, {
		onStatus: (entry, status) => statuses.set(entryKey(entry), status),
		onProgress: (bytes) => (loadedBytes.value = bytes),
	})
	return fetchFiles()
}

function cancel() {
	if (phase.value === 'settings') modal.value?.hide()
	else resetDownload()
}

function open() {
	modal.value?.show()
	if (phase.value !== 'settings') return
	// Compatible is only picked for one visit
	mode.value = 'everything'
	if (state.value === 'idle' || state.value === 'error') void load()
	else if (resolveFailed.value) void resolve()
}

onUnmounted(() => {
	unmounted = true
	lookup?.abort()
})

defineExpose({ open, downloading: computed(() => phase.value === 'downloading') })
</script>
