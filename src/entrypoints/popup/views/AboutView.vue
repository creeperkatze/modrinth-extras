<template>
	<div class="flex min-h-0 flex-1 flex-col">
		<ScrollablePanel
			class="min-h-0 flex-1 [&>.scrollable-pane-wrapper]:h-full [&__.scrollable-pane]:max-h-none [&__.scrollable-pane]:!gap-0 [&__.scrollable-pane]:pt-3 [&__.wrapper-wrapper]:overflow-visible"
		>
			<div class="flex flex-col gap-3 px-3 pb-3">
				<section
					class="flex flex-col items-center rounded-2xl border border-solid border-surface-4 bg-surface-3 px-4 pb-4 pt-5 text-center"
				>
					<h2 class="m-0 flex">
						<Logo role="img" aria-label="Modrinth Extras" class="!h-14 !w-auto text-brand" />
					</h2>
					<p class="m-0 mt-3 max-w-[18rem] text-[13px] leading-snug text-secondary">
						{{ formatMessage(SUMMARY) }}
					</p>

					<div class="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-medium">
						<span class="rounded-full bg-surface-4 px-2.5 py-1 text-primary">v{{ version }}</span>
						<span
							v-if="update.status === 'checking'"
							class="flex items-center gap-1 rounded-full bg-surface-4 px-2.5 py-1 text-secondary"
						>
							<LoaderCircleIcon class="!size-3.5 shrink-0 animate-spin" aria-hidden="true" />
							{{ formatMessage(messages['popup.about.checking']) }}
						</span>
						<a
							v-else-if="update.status === 'latest'"
							:href="LINKS.latestRelease"
							target="_blank"
							rel="noopener"
							class="flex items-center gap-1 rounded-full bg-highlight-green px-2.5 py-1 text-green no-underline"
						>
							<CheckCircleIcon class="!size-3.5 shrink-0" aria-hidden="true" />
							{{ formatMessage(messages['popup.about.upToDate']) }}
						</a>
						<a
							v-else-if="update.status === 'available'"
							:href="LINKS.latestRelease"
							target="_blank"
							rel="noopener"
							class="update-pill flex items-center gap-1 rounded-full px-2.5 py-1 text-yellow no-underline transition-[filter] hover:brightness-125"
						>
							<DownloadIcon class="!size-3.5 shrink-0" aria-hidden="true" />
							{{
								formatMessage(messages['popup.about.updateAvailable'], { version: update.latest })
							}}
						</a>
					</div>

					<div class="mt-4 flex w-full flex-wrap gap-2">
						<ButtonLink
							:href="LINKS.donate"
							target="_blank"
							rel="noopener"
							type="colored"
							class="min-w-max flex-1 justify-center no-underline"
							style="--button-color: #ff5e5b"
						>
							<KofiIcon aria-hidden="true" />
							{{ formatMessage(messages['popup.about.donate']) }}
						</ButtonLink>
						<ButtonLink
							:href="LINKS.repository"
							target="_blank"
							rel="noopener"
							type="colored"
							class="min-w-max flex-1 justify-center no-underline"
							style="--button-color: var(--color-yellow)"
						>
							<StarIcon aria-hidden="true" />
							{{ formatMessage(messages['popup.about.star']) }}
						</ButtonLink>
					</div>
				</section>

				<nav class="overflow-clip rounded-2xl border border-solid border-surface-4 bg-surface-3">
					<a
						v-for="link in links"
						:key="link.href"
						:href="link.href"
						target="_blank"
						rel="noopener"
						class="about-link flex items-center gap-3 px-3 py-2.5 text-primary no-underline transition-colors hover:bg-surface-4"
					>
						<component
							:is="link.icon"
							class="!size-5 shrink-0"
							:style="link.color ? { color: link.color } : undefined"
							aria-hidden="true"
						/>
						<span class="min-w-0 flex-1">
							<span class="block text-sm font-semibold text-contrast">{{ link.title }}</span>
							<span class="block truncate text-xs text-secondary">{{ link.description }}</span>
						</span>
						<ArrowUpRightIcon class="!size-4 shrink-0 text-secondary" aria-hidden="true" />
					</a>
				</nav>

				<footer
					class="flex flex-col items-center gap-1 px-2 pb-1 text-center text-xs font-medium text-secondary"
				>
					<p class="m-0">
						<IntlFormatted :message-id="messages['popup.about.madeBy']">
							<template #heart>
								<HeartIcon
									class="heart !size-3.5 align-[-0.15em] text-red"
									:aria-label="formatMessage(messages['popup.about.love'])"
								/>
							</template>
							<template #author="{ children }">
								<a :href="LINKS.author" target="_blank" rel="noopener" class="footer-link">
									<component :is="() => children" />
								</a>
							</template>
						</IntlFormatted>
						·
						{{ formatMessage(messages['popup.about.notAffiliated']) }}
					</p>
					<p class="m-0">
						<a :href="LINKS.privacy" target="_blank" rel="noopener" class="footer-link">
							{{ formatMessage(messages['popup.about.privacy']) }}
						</a>
						·
						<a :href="LINKS.license" target="_blank" rel="noopener" class="footer-link">
							{{ formatMessage(messages['popup.about.license']) }}
						</a>
					</p>
				</footer>
			</div>
		</ScrollablePanel>
	</div>
</template>

<script setup lang="ts">
import { WormIcon } from '@lucide/vue'
import {
	ArrowUpRightIcon,
	CheckCircleIcon,
	DiscordIcon,
	DownloadIcon,
	GlobeIcon,
	HeartIcon,
	LanguagesIcon,
	LightBulbIcon,
	LoaderCircleIcon,
	NewspaperIcon,
	StarIcon,
} from '@modrinth/assets'
import {
	ButtonLink,
	defineMessages,
	IntlFormatted,
	type MessageDescriptor,
	ScrollablePanel,
	useVIntl,
} from '@modrinth/ui'
import { storage } from '@wxt-dev/storage'
import { type Component, computed, onMounted, ref } from 'vue'
import { browser } from 'wxt/browser'

import KofiIcon from '../../../assets/icons/kofi.svg?component'
import Logo from '../../../public/logo.svg?component'

const { formatMessage } = useVIntl()

const messages = defineMessages({
	'popup.about.checking': { id: 'popup.about.checking', defaultMessage: 'Checking for updates' },
	'popup.about.upToDate': { id: 'popup.about.upToDate', defaultMessage: 'Up to date' },
	'popup.about.updateAvailable': {
		id: 'popup.about.updateAvailable',
		defaultMessage: 'v{version} available',
	},
	'popup.about.donate': { id: 'popup.about.donate', defaultMessage: 'Donate' },
	'popup.about.star': { id: 'popup.about.star', defaultMessage: 'Star on GitHub' },
	'popup.about.website': { id: 'popup.about.website', defaultMessage: 'Website' },
	'popup.about.website.description': {
		id: 'popup.about.website.description',
		defaultMessage: 'Learn more about Modrinth Extras',
	},
	'popup.about.discord': { id: 'popup.about.discord', defaultMessage: 'Discord server' },
	'popup.about.discord.description': {
		id: 'popup.about.discord.description',
		defaultMessage: 'Get help, share feedback, and follow updates',
	},
	'popup.about.changelog': { id: 'popup.about.changelog', defaultMessage: 'Changelog' },
	'popup.about.changelog.description': {
		id: 'popup.about.changelog.description',
		defaultMessage: "See what's new in every version",
	},
	'popup.about.bug': { id: 'popup.about.bug', defaultMessage: 'Report a bug' },
	'popup.about.bug.description': {
		id: 'popup.about.bug.description',
		defaultMessage: 'Something not working as it should',
	},
	'popup.about.feature': { id: 'popup.about.feature', defaultMessage: 'Request a feature' },
	'popup.about.feature.description': {
		id: 'popup.about.feature.description',
		defaultMessage: 'Suggest an idea for the extension',
	},
	'popup.about.translate': { id: 'popup.about.translate', defaultMessage: 'Help translate' },
	'popup.about.translate.description': {
		id: 'popup.about.translate.description',
		defaultMessage: 'Bring the extension to your language on Crowdin',
	},
	'popup.about.review': { id: 'popup.about.review', defaultMessage: 'Leave a review' },
	'popup.about.review.description': {
		id: 'popup.about.review.description',
		defaultMessage: 'Rate the extension on {store}',
	},
	'popup.about.notAffiliated': {
		id: 'popup.about.notAffiliated',
		defaultMessage: 'Not affiliated with Modrinth',
	},
	'popup.about.privacy': { id: 'popup.about.privacy', defaultMessage: 'Privacy' },
	'popup.about.license': { id: 'popup.about.license', defaultMessage: 'License' },
	'popup.about.madeBy': {
		id: 'popup.about.madeBy',
		defaultMessage: 'Made with {heart} by <author>Creeperkatze</author>',
	},
	'popup.about.love': {
		id: 'popup.about.love',
		defaultMessage: 'love',
	},
})

// Shared with the store listing and already translated, so it stays out of message extraction
const SUMMARY: MessageDescriptor = { id: 'meta.summary' }

const REPOSITORY = 'https://github.com/creeperkatze/modrinth-extras'
const WEBSITE = 'https://modrinth-extras.creeperkatze.dev'

const LINKS = {
	repository: REPOSITORY,
	releases: `${REPOSITORY}/releases`,
	latestRelease: `${REPOSITORY}/releases/latest`,
	bugReport: `${REPOSITORY}/issues/new?template=1-bug_report.yml`,
	featureRequest: `${REPOSITORY}/issues/new?template=2-feature_request.yml`,
	author: 'https://github.com/creeperkatze',
	donate: 'https://ko-fi.com/creeperkatze',
	website: WEBSITE,
	privacy: `${WEBSITE}/privacy`,
	license: `${REPOSITORY}/blob/main/LICENSE`,
	discord: 'https://link.creeperkatze.dev/discord',
	crowdin: 'https://crowdin.com/project/modrinth-extras',
}

const STORES = {
	chrome: {
		name: 'Chrome Web Store',
		url: 'https://chromewebstore.google.com/detail/modrinth-extras/ajmkilipadfpaefpcjfgnkejalmhdlcj/reviews',
	},
	firefox: {
		name: 'Firefox Add-ons',
		url: 'https://addons.mozilla.org/firefox/addon/modrinth-extras/reviews/',
	},
	edge: {
		name: 'Edge Add-ons',
		url: 'https://microsoftedge.microsoft.com/addons/detail/modrinth-extras/jkfgnimibfpoohbmaibjdjdmfnjmbjcj',
	},
}

// Edge runs the Chrome build, so it can only be told apart at runtime
const store = import.meta.env.FIREFOX
	? STORES.firefox
	: navigator.userAgent.includes('Edg/')
		? STORES.edge
		: STORES.chrome

interface AboutLink {
	href: string
	icon: Component
	color?: string
	title: string
	description: string
}

const links = computed<AboutLink[]>(() => [
	{
		href: LINKS.website,
		icon: GlobeIcon,
		color: 'var(--color-brand)',
		title: formatMessage(messages['popup.about.website']),
		description: formatMessage(messages['popup.about.website.description']),
	},
	{
		href: LINKS.discord,
		icon: DiscordIcon,
		color: '#5865f2',
		title: formatMessage(messages['popup.about.discord']),
		description: formatMessage(messages['popup.about.discord.description']),
	},
	{
		href: store.url,
		icon: StarIcon,
		color: 'var(--color-orange)',
		title: formatMessage(messages['popup.about.review']),
		description: formatMessage(messages['popup.about.review.description'], { store: store.name }),
	},
	{
		href: LINKS.releases,
		icon: NewspaperIcon,
		title: formatMessage(messages['popup.about.changelog']),
		description: formatMessage(messages['popup.about.changelog.description']),
	},
	{
		href: LINKS.bugReport,
		icon: WormIcon,
		title: formatMessage(messages['popup.about.bug']),
		description: formatMessage(messages['popup.about.bug.description']),
	},
	{
		href: LINKS.featureRequest,
		icon: LightBulbIcon,
		title: formatMessage(messages['popup.about.feature']),
		description: formatMessage(messages['popup.about.feature.description']),
	},
	{
		href: LINKS.crowdin,
		icon: LanguagesIcon,
		title: formatMessage(messages['popup.about.translate']),
		description: formatMessage(messages['popup.about.translate.description']),
	},
])

const version = browser.runtime.getManifest().version

type UpdateState =
	| { status: 'checking' }
	| { status: 'latest' }
	| { status: 'available'; latest: string }
	| { status: 'unknown' }

const update = ref<UpdateState>({ status: 'checking' })

const UPDATE_CHECK_TTL = 10 * 60 * 1000

const updateCheckCacheItem = storage.defineItem<{ tag: string; ts: number }>(
	'local:updateCheckCache',
)

async function latestReleaseTag(): Promise<string> {
	const entry = await updateCheckCacheItem.getValue()
	if (entry && Date.now() - entry.ts < UPDATE_CHECK_TTL) return entry.tag

	const res = await fetch(
		`https://api.github.com/repos/creeperkatze/modrinth-extras/releases/latest`,
	)
	if (!res.ok) throw new Error(`HTTP ${res.status}`)
	const data = await res.json()
	const tag: string = data.tag_name?.replace(/^v/, '') ?? ''
	await updateCheckCacheItem.setValue({ tag, ts: Date.now() })
	return tag
}

onMounted(async () => {
	try {
		const tag = await latestReleaseTag()
		if (!tag) update.value = { status: 'unknown' }
		else if (tag === version) update.value = { status: 'latest' }
		else update.value = { status: 'available', latest: tag }
	} catch (err) {
		update.value = { status: 'unknown' }
		console.error('[Modrinth Extras] Failed to check for updates:', err)
	}
})
</script>

<style scoped>
.about-link + .about-link {
	border-top: 1px solid var(--surface-4);
}

.heart {
	fill: currentColor;
}

.footer-link {
	color: var(--color-contrast);
	text-decoration: underline;
	text-decoration-thickness: 1px;
	text-underline-offset: 2px;
}

.footer-link:hover {
	opacity: 0.8;
}

.update-pill {
	background-color: color-mix(in srgb, var(--color-yellow) 15%, transparent);
}
</style>
