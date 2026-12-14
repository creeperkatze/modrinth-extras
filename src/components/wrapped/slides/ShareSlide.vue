<template>
	<div
		class="min-h-full max-md:flex max-md:flex-col max-md:gap-5 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center md:gap-14 md:[align-content:center]"
	>
		<div
			class="wrapped-pop flex items-center justify-center max-md:min-h-0 max-md:flex-1 max-md:[container-type:size]"
		>
			<div
				class="aspect-[4/5] rounded-3xl border border-solid border-surface-5 bg-surface-1 shadow-card max-md:w-[min(100cqw,80cqh)] max-md:p-2 md:h-[27rem] md:p-4"
			>
				<img
					v-if="previewUrl"
					:src="previewUrl"
					:alt="formatMessage(messages.previewAlt)"
					class="block h-full w-full rounded-2xl object-cover"
				/>
				<div v-else class="flex h-full items-center justify-center">
					<SpinnerIcon class="size-6 animate-spin text-secondary" aria-hidden="true" />
				</div>
			</div>
		</div>

		<div class="flex min-w-0 shrink-0 flex-col max-md:gap-3 md:gap-5">
			<span class="wrapped-rise font-extrabold text-contrast max-md:text-2xl md:text-5xl">
				{{ formatMessage(messages.title) }}
			</span>

			<div class="wrapped-rise flex flex-wrap gap-2" style="animation-delay: 300ms">
				<Button type="colored" color="brand" size="lg" :disabled="!blob" @click="copy">
					<CheckIcon v-if="copied" aria-hidden="true" />
					<CopyIcon v-else aria-hidden="true" />
					{{ formatMessage(copied ? messages.copied : messages.copy) }}
				</Button>
				<Button size="lg" :disabled="!blob" @click="download">
					<DownloadIcon aria-hidden="true" />
					{{ formatMessage(messages.download) }}
				</Button>
			</div>

			<div class="wrapped-rise flex flex-col gap-2" style="animation-delay: 450ms">
				<span class="text-sm font-semibold text-secondary">
					{{ formatMessage(messages.postOn) }}
				</span>
				<div class="flex flex-wrap gap-2">
					<IconButton
						v-for="network in NETWORKS"
						:key="network.id"
						v-tooltip="network.name"
						size="lg"
						:label="network.name"
						:disabled="!blob"
						@click="post(network)"
					>
						<component :is="network.icon" aria-hidden="true" />
					</IconButton>
					<IconButton
						v-if="canShareFiles"
						v-tooltip="formatMessage(messages.more)"
						size="lg"
						:label="formatMessage(messages.more)"
						:disabled="!blob"
						@click="shareNative"
					>
						<ShareIcon aria-hidden="true" />
					</IconButton>
				</div>
			</div>

			<span v-if="hint" class="text-sm text-secondary">{{ hint }}</span>
		</div>
	</div>
</template>

<script setup lang="ts">
import {
	BlueskyIcon,
	CheckIcon,
	CopyIcon,
	DownloadIcon,
	FacebookIcon,
	MastodonIcon,
	RedditIcon,
	ShareIcon,
	SpinnerIcon,
	ThreadsIcon,
	TwitterIcon,
} from '@modrinth/assets'
import {
	Button,
	defineMessages,
	IconButton,
	useCompactNumber,
	useFormatNumber,
	useVIntl,
} from '@modrinth/ui'
import { type Component, markRaw, onMounted, onUnmounted, ref } from 'vue'

import { i18n } from '../../../core/i18n/i18n'
import { pickArchetype } from '../../../features/wrapped/archetype'
import { countryName, formatDay } from '../../../features/wrapped/format'
import { illustrationUrl, logoUrl } from '../../../features/wrapped/share-art'
import { renderShareCard, type ShareCardTile } from '../../../features/wrapped/share-card'
import { trackWrapped } from '../../../features/wrapped/state'
import type { WrappedStats } from '../../../features/wrapped/stats'
import { saveBlob } from '../../../utils/dom'
import { archetypeFacts, archetypeTitles, archetypeValues } from './ArchetypeSlide.vue'

const props = defineProps<{
	stats: WrappedStats
	username: string
	avatarUrl: string | null
}>()

const WEBSITE_URL = 'https://modrinth-extras.creeperkatze.dev'
const COPIED_RESET_MS = 2500

interface Network {
	id: string
	name: string
	icon: Component
	url: (text: string, link: string) => string
}

// Brand names stay untranslated, like in the site footer
const NETWORKS: Network[] = [
	{
		id: 'x',
		name: 'X',
		icon: markRaw(TwitterIcon),
		url: (text) => `https://x.com/intent/post?text=${encodeURIComponent(text)}`,
	},
	{
		id: 'bluesky',
		name: 'Bluesky',
		icon: markRaw(BlueskyIcon),
		url: (text) => `https://bsky.app/intent/compose?text=${encodeURIComponent(text)}`,
	},
	{
		id: 'mastodon',
		name: 'Mastodon',
		icon: markRaw(MastodonIcon),
		url: (text) => `https://tootpick.org/#text=${encodeURIComponent(text)}`,
	},
	{
		id: 'threads',
		name: 'Threads',
		icon: markRaw(ThreadsIcon),
		url: (text) => `https://www.threads.net/intent/post?text=${encodeURIComponent(text)}`,
	},
	{
		id: 'reddit',
		name: 'Reddit',
		icon: markRaw(RedditIcon),
		url: (text, link) =>
			`https://www.reddit.com/submit?url=${encodeURIComponent(link)}&title=${encodeURIComponent(text)}`,
	},
	{
		id: 'facebook',
		name: 'Facebook',
		icon: markRaw(FacebookIcon),
		url: (_text, link) =>
			`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`,
	},
]

const { formatMessage } = useVIntl()
const formatNumber = useFormatNumber()
const { formatCompactNumber } = useCompactNumber()

const messages = defineMessages({
	title: { id: 'wrapped.share.title', defaultMessage: 'Share your year' },
	previewAlt: { id: 'wrapped.share.previewAlt', defaultMessage: 'Your Wrapped card' },
	copy: { id: 'wrapped.share.copy', defaultMessage: 'Copy image' },
	copied: { id: 'wrapped.share.copied', defaultMessage: 'Copied' },
	download: { id: 'wrapped.share.download', defaultMessage: 'Download' },
	postOn: { id: 'wrapped.share.postOn', defaultMessage: 'Post it on' },
	more: { id: 'wrapped.share.more', defaultMessage: 'More' },
	pasteHint: {
		id: 'wrapped.share.pasteHint',
		defaultMessage: 'The image is copied, paste it into your post.',
	},
	copyFailed: {
		id: 'wrapped.share.copyFailed',
		defaultMessage: 'Copying failed, so the image was downloaded instead.',
	},
	postText: {
		id: 'wrapped.share.postText',
		defaultMessage: 'My {year} on Modrinth. Get your own Wrapped with Modrinth Extras:',
	},
	cardTitle: { id: 'wrapped.card.name', defaultMessage: 'Wrapped' },
	cardDownloads: { id: 'wrapped.card.downloads', defaultMessage: 'Downloads' },
	cardViews: { id: 'wrapped.card.views', defaultMessage: 'Page views' },
	cardTopProject: { id: 'wrapped.card.topProject', defaultMessage: 'Top project' },
	cardPlaytime: { id: 'wrapped.card.playtime', defaultMessage: 'Played by others' },
	cardHours: {
		id: 'wrapped.card.hours',
		defaultMessage: '{count, plural, one {{hours} hour} other {{hours} hours}}',
	},
	cardCountry: { id: 'wrapped.card.country', defaultMessage: 'Top country' },
	cardTwin: { id: 'wrapped.card.twin', defaultMessage: 'My creator twin' },
	cardBestDay: { id: 'wrapped.card.bestDay', defaultMessage: 'Biggest day' },
	cardArchetype: { id: 'wrapped.card.archetype', defaultMessage: 'This year I was' },
})

const blob = ref<Blob | null>(null)
const previewUrl = ref<string | null>(null)
const copied = ref(false)
const hint = ref<string | null>(null)
let copiedTimer: ReturnType<typeof setTimeout> | undefined

function cardTiles(): ShareCardTile[] {
	const { stats } = props
	const hours = Math.round(stats.playtimeSeconds / 3600)
	const top = stats.topProjects[0]
	const candidates: (ShareCardTile | null)[] = [
		top
			? {
					label: formatMessage(messages.cardTopProject),
					value: top.project.name,
					iconUrl: top.project.iconUrl,
				}
			: null,
		hours > 0
			? {
					label: formatMessage(messages.cardPlaytime),
					value: formatMessage(messages.cardHours, {
						count: hours,
						hours: formatCompactNumber(hours),
					}),
				}
			: null,
		stats.bestDay
			? {
					label: formatMessage(messages.cardBestDay),
					value: formatDay(stats.bestDay.date, i18n.global.locale.value),
				}
			: null,
		stats.countries[0]
			? {
					label: formatMessage(messages.cardCountry),
					value: countryName(stats.countries[0].key, i18n.global.locale.value),
				}
			: null,
	]
	return candidates.filter((tile): tile is ShareCardTile => !!tile).slice(0, 3)
}

// Exact up to millions, then shortened so it still fits
function cardTotal(value: number): string {
	return value < 10_000_000 ? formatNumber(value) : formatCompactNumber(value)
}

// The card is always dark, so it uses the dark theme green
const CARD_ACCENT = '#1bd96a'
const CARD_TEXT = '#f2f4f7'

onMounted(async () => {
	const { stats } = props
	try {
		const archetype = pickArchetype(stats)
		blob.value = await renderShareCard({
			title: formatMessage(messages.cardTitle),
			year: stats.year,
			username: props.username,
			avatarUrl: props.avatarUrl,
			archetypeEyebrow: formatMessage(messages.cardArchetype),
			archetypeTitle: formatMessage(archetypeTitles[archetype.id]),
			archetypeDescription: formatMessage(archetypeFacts[archetype.id], archetypeValues(archetype)),
			illustrationUrl: illustrationUrl(archetype.id),
			charts: [
				{
					label: formatMessage(messages.cardDownloads),
					value: cardTotal(stats.downloads),
					months: stats.monthlyDownloads,
				},
				// Only drawn without a twin, which takes its place
				{
					label: formatMessage(messages.cardViews),
					value: cardTotal(stats.views),
					months: stats.monthlyViews,
				},
			],
			twin: stats.twin
				? {
						label: formatMessage(messages.cardTwin),
						username: stats.twin.username,
						avatarUrl: stats.twin.avatarUrl,
						projectName: stats.twin.project.name,
						projectIconUrl: stats.twin.project.iconUrl,
					}
				: null,
			tiles: cardTiles(),
			logoUrl: logoUrl(CARD_ACCENT, CARD_TEXT),
			accent: CARD_ACCENT,
		})
		previewUrl.value = URL.createObjectURL(blob.value)
		trackWrapped('wrapped_completed')
	} catch (err) {
		console.error('[Modrinth Extras] Failed to render the Wrapped card:', err)
	}
})

onUnmounted(() => {
	if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
	clearTimeout(copiedTimer)
})

function fileName(): string {
	return `modrinth-wrapped-${props.stats.year}-${props.username}.png`
}

async function copyImage(): Promise<boolean> {
	if (!blob.value) return false
	try {
		await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob.value })])
		copied.value = true
		clearTimeout(copiedTimer)
		copiedTimer = setTimeout(() => (copied.value = false), COPIED_RESET_MS)
		return true
	} catch (err) {
		console.error('[Modrinth Extras] Failed to copy the Wrapped card:', err)
		saveBlob(blob.value, fileName())
		hint.value = formatMessage(messages.copyFailed)
		return false
	}
}

async function copy() {
	if (await copyImage()) trackWrapped('wrapped_shared', { method: 'copy' })
}

function download() {
	if (!blob.value) return
	saveBlob(blob.value, fileName())
	trackWrapped('wrapped_shared', { method: 'download' })
}

function postText(): string {
	return formatMessage(messages.postText, { year: props.stats.year })
}

async function post(network: Network) {
	// Opened first, since popup blockers only allow it straight after the click
	const tab = window.open('about:blank', '_blank')
	if (await copyImage()) hint.value = formatMessage(messages.pasteHint)
	const url = network.url(`${postText()} ${WEBSITE_URL}`, WEBSITE_URL)
	if (tab) {
		// So the site it opens can't redirect the Modrinth tab
		tab.opener = null
		tab.location.href = url
	} else window.open(url, '_blank', 'noopener')
	trackWrapped('wrapped_shared', { method: network.id })
}

const canShareFiles = (() => {
	try {
		const file = new File([''], 'card.png', { type: 'image/png' })
		return !!navigator.canShare?.({ files: [file] })
	} catch {
		return false
	}
})()

// The system share sheet reaches apps without a share link, like Discord or WhatsApp
async function shareNative() {
	if (!blob.value) return
	const file = new File([blob.value], fileName(), { type: 'image/png' })
	try {
		await navigator.share({ files: [file], text: `${postText()} ${WEBSITE_URL}` })
		trackWrapped('wrapped_shared', { method: 'native' })
	} catch (err) {
		if (err instanceof DOMException && err.name === 'AbortError') return
		console.error('[Modrinth Extras] Failed to share the Wrapped card:', err)
	}
}
</script>
