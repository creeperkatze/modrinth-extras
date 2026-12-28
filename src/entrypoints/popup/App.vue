<template>
	<div class="flex h-[600px] w-[420px] flex-col">
		<header class="flex shrink-0 items-center gap-2 px-4 py-3.5">
			<a
				href="https://github.com/creeperkatze/modrinth-extras"
				target="_blank"
				rel="noopener"
				class="mr-auto flex shrink-0 items-center no-underline"
			>
				<Logo role="img" aria-label="Modrinth Extras" class="!h-10 !w-auto text-brand" />
			</a>
			<IconButton
				v-if="!isMainTab(view)"
				v-tooltip="formatMessage(messages['popup.nav.back'])"
				:label="formatMessage(messages['popup.nav.back'])"
				@click="view = lastTab"
			>
				<LeftArrowIcon aria-hidden="true" />
			</IconButton>
			<template v-else>
				<IconButton v-tooltip="aboutLabel" :label="aboutLabel" @click="view = 'about'">
					<span class="relative flex">
						<InfoIcon aria-hidden="true" />
						<span
							v-if="update.status === 'available'"
							class="absolute -top-2 left-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-yellow px-1 text-black"
						>
							<DownloadIcon class="!size-2.5" aria-hidden="true" />
						</span>
					</span>
				</IconButton>
				<IconButton
					ref="settingsButton"
					v-tooltip="formatMessage(messages['popup.nav.settings'])"
					:label="formatMessage(messages['popup.nav.settings'])"
					@click="view = 'settings'"
				>
					<SettingsIcon aria-hidden="true" />
				</IconButton>
			</template>
			<ButtonLink
				href="https://modrinth.com"
				target="_blank"
				type="colored"
				color="brand"
				class="no-underline"
			>
				Modrinth
				<ArrowUpRightIcon aria-hidden="true" />
			</ButtonLink>
		</header>

		<HorizontalRule class="shrink-0" />

		<template v-if="settingsLoaded">
			<SettingsView v-if="view === 'settings'" />
			<AboutView v-else-if="view === 'about'" />
			<template v-else>
				<div class="flex shrink-0 flex-col gap-2 px-3 pt-3 empty:hidden">
					<DiscordCard />
					<DonateCard />
				</div>
				<div ref="tabBar" class="shrink-0 p-3">
					<Tabs
						:value="view"
						:tabs="tabs"
						class="!w-full [&>button[aria-selected=false]>span]:sr-only [&>button[aria-selected=false]]:flex-1 [&>button[aria-selected=true]]:flex-auto [&>button]:min-w-0 [&>button]:px-2 [&_span]:truncate"
						@update:value="selectTab"
					/>
				</div>
				<div ref="scroller" class="scroll-fade min-h-0 flex-1 overflow-y-auto" @scroll="updateFade">
					<div ref="content">
						<SearchView v-if="view === 'search'" key="search" />
						<NotificationsView v-else-if="view === 'notifications'" key="notifications" />
						<CreatorView v-else-if="view === 'creator'" key="creator" />
						<HostingView v-else key="hosting" />
					</div>
				</div>
			</template>
		</template>
		<div v-else class="min-h-0 flex-1" />

		<IntroductionTour
			:active="settingsLoaded && isMainTab(view)"
			:resolve-target="introductionTourTarget"
		/>
	</div>
</template>

<script setup lang="ts">
import {
	ArrowUpRightIcon,
	DashboardIcon,
	DownloadIcon,
	InfoIcon,
	LeftArrowIcon,
	SearchIcon,
	ServerStackIcon,
	SettingsIcon,
} from '@modrinth/assets'
import {
	ButtonLink,
	defineMessages,
	HorizontalRule,
	IconButton,
	Tabs,
	useVIntl,
} from '@modrinth/ui'
import { computed, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'

import { applyAccentColor } from '../../features/accent-color/apply'
import { themeLibrary } from '../../features/themes/library'
import { applyThemeSettings } from '../../features/themes/themes'
import Logo from '../../public/logo.svg?component'
import DiscordCard from './components/DiscordCard.vue'
import DonateCard from './components/DonateCard.vue'
import IntroductionTour, { type IntroductionTourTarget } from './components/IntroductionTour.vue'
import NotificationsTabIcon from './components/NotificationsTabIcon.vue'
import { loadAccount } from './state/account'
import { loadPopupSettings, settings, settingsLoaded } from './state/settings'
import { checkForUpdate, update } from './state/update'
import AboutView from './views/AboutView.vue'
import CreatorView from './views/CreatorView.vue'
import HostingView from './views/HostingView.vue'
import NotificationsView from './views/NotificationsView.vue'
import SearchView from './views/SearchView.vue'
import SettingsView from './views/SettingsView.vue'

const { formatMessage } = useVIntl()

const messages = defineMessages({
	'popup.nav.search': { id: 'popup.nav.search', defaultMessage: 'Search' },
	'popup.nav.notifications': {
		id: 'popup.nav.notifications',
		defaultMessage: 'Notifications',
	},
	'popup.nav.creator': { id: 'popup.nav.creator', defaultMessage: 'Creator' },
	'popup.nav.hosting': { id: 'popup.nav.hosting', defaultMessage: 'Hosting' },
	'popup.nav.settings': { id: 'popup.nav.settings', defaultMessage: 'Settings' },
	'popup.nav.about': { id: 'popup.nav.about', defaultMessage: 'About' },
	'popup.about.updateAvailable': {
		id: 'popup.about.updateAvailable',
		defaultMessage: 'v{version} available',
	},
	'popup.nav.back': { id: 'popup.nav.back', defaultMessage: 'Back' },
})

type MainTab = 'search' | 'notifications' | 'creator' | 'hosting'
type PopupView = MainTab | 'settings' | 'about'

const MAIN_TABS: MainTab[] = ['search', 'notifications', 'creator', 'hosting']
const VIEW_STORAGE_KEY = 'popup-view'

const tabs = computed(() => [
	{ value: 'search', label: formatMessage(messages['popup.nav.search']), icon: SearchIcon },
	{
		value: 'notifications',
		label: formatMessage(messages['popup.nav.notifications']),
		icon: NotificationsTabIcon,
	},
	{ value: 'creator', label: formatMessage(messages['popup.nav.creator']), icon: DashboardIcon },
	{ value: 'hosting', label: formatMessage(messages['popup.nav.hosting']), icon: ServerStackIcon },
])

function isMainTab(value: unknown): value is MainTab {
	return MAIN_TABS.includes(value as MainTab)
}

function savedTab(): MainTab {
	try {
		const saved = localStorage.getItem(VIEW_STORAGE_KEY)
		return isMainTab(saved) ? saved : 'search'
	} catch {
		return 'search'
	}
}

// Reopens on the tab that was open last, settings and about are always one click away
const lastTab = ref<MainTab>(savedTab())
const view = ref<PopupView>(lastTab.value)

watch(lastTab, (value) => {
	try {
		localStorage.setItem(VIEW_STORAGE_KEY, value)
	} catch {
		// Remembering the tab is optional
	}
})

const scroller = useTemplateRef<HTMLElement>('scroller')
const content = useTemplateRef<HTMLElement>('content')

// Same fade as Modrinth's scrollable panels, starting below a view's stuck header
const fade = reactive({ start: 0, top: false, bottom: false })

function updateFade() {
	const element = scroller.value
	if (!element) return
	fade.top = element.scrollTop > 0
	fade.bottom = Math.ceil(element.scrollTop + element.clientHeight) < element.scrollHeight
	const scrollerTop = element.getBoundingClientRect().top
	const stuckBottoms = [...element.querySelectorAll('[data-sticky-header]')]
		.map((header) => header.getBoundingClientRect())
		.filter((rect) => rect.top - scrollerTop <= 1)
		.map((rect) => rect.bottom - scrollerTop)
	fade.start = Math.max(0, ...stuckBottoms)
}

let layoutObserver: ResizeObserver | undefined

// Loading content changes whether there is anything left to scroll to
watch([scroller, content], ([scrollerElement, contentElement]) => {
	layoutObserver?.disconnect()
	if (!scrollerElement || !contentElement) return
	layoutObserver = new ResizeObserver(updateFade)
	layoutObserver.observe(scrollerElement)
	layoutObserver.observe(contentElement)
})

onBeforeUnmount(() => layoutObserver?.disconnect())

const tabBar = useTemplateRef<HTMLElement>('tabBar')
const settingsButton = useTemplateRef<InstanceType<typeof IconButton>>('settingsButton')

function introductionTourTarget(target: IntroductionTourTarget): HTMLElement | null | undefined {
	if (target === 'settings') return settingsButton.value?.$el as HTMLElement | undefined
	return tabBar.value?.querySelectorAll<HTMLElement>('[role="tab"]')[MAIN_TABS.indexOf(target)]
}

function selectTab(value: string | number) {
	if (!isMainTab(value)) return
	lastTab.value = value
	view.value = lastTab.value
	if (scroller.value) scroller.value.scrollTop = 0
}

watch(
	() => settings.themes,
	() => applyAccentColor(settings),
	{ deep: true, immediate: true },
)

watch(
	() => [settings.themes, themeLibrary.state],
	() => applyThemeSettings(settings, themeLibrary.state),
	{ deep: true, immediate: true },
)

const aboutLabel = computed(() =>
	update.value.status === 'available'
		? `${formatMessage(messages['popup.nav.about'])}\n${formatMessage(messages['popup.about.updateAvailable'], { version: update.value.latest })}`
		: formatMessage(messages['popup.nav.about']),
)

onMounted(() => {
	void loadPopupSettings()
	void loadAccount()
	void checkForUpdate()
})
</script>

<style scoped>
.scroll-fade {
	--fade-start: v-bind('`${fade.start}px`');
	--fade-top: v-bind("fade.top ? '48px' : '0px'");
	--fade-bottom: v-bind("fade.bottom ? '48px' : '0px'");

	/* The second layer keeps the side padding unmasked so the scrollbar doesn't fade */
	mask-image:
		linear-gradient(
			to bottom,
			black var(--fade-start),
			transparent var(--fade-start),
			black calc(var(--fade-start) + var(--fade-top)),
			black calc(100% - var(--fade-bottom)),
			transparent
		),
		linear-gradient(
			to right,
			black 12px,
			transparent 12px calc(100% - 12px),
			black calc(100% - 12px)
		);
}
</style>
