<template>
	<NewModal
		ref="modal"
		max-width="min(96vw, 960px)"
		width="min(92vw, 920px)"
		:header="formatMessage(messages.title)"
		no-padding
		actions-divider
		:on-hide="() => (wrappedOpen = false)"
	>
		<template #header-actions>
			<IconButton
				v-tooltip="formatMessage(muted ? messages.unmute : messages.mute)"
				:label="formatMessage(muted ? messages.unmute : messages.mute)"
				@click="toggleMusic"
			>
				<VolumeXIcon v-if="muted" aria-hidden="true" />
				<Volume2Icon v-else aria-hidden="true" />
			</IconButton>
		</template>
		<div class="relative h-[min(548px,62vh)] overflow-hidden" @pointerup="onPointerUp">
			<Transition name="wrapped-background">
				<div
					v-if="currentSlide?.background"
					:key="currentSlide.id"
					class="pointer-events-none absolute inset-0"
				>
					<component
						:is="currentSlide.background.component"
						v-bind="currentSlide.background.props"
					/>
				</div>
			</Transition>

			<div class="relative h-full p-6">
				<div
					v-if="state === 'loading'"
					class="flex h-full items-center justify-center gap-2 text-secondary"
				>
					<SpinnerIcon class="animate-spin" aria-hidden="true" />
					{{ formatMessage(messages.loading) }}
				</div>

				<div
					v-else-if="state !== 'ready'"
					class="flex h-full flex-col items-center justify-center gap-4 text-center"
				>
					<span class="text-3xl font-bold text-contrast">{{ emptyState.title }}</span>
					<span class="max-w-md text-lg text-secondary">{{ emptyState.description }}</span>
					<Button v-if="state === 'failed'" type="colored" color="brand" @click="load">
						<UpdatedIcon aria-hidden="true" />
						{{ formatMessage(messages.retry) }}
					</Button>
				</div>

				<Transition v-else :name="`wrapped-slide-${direction}`" mode="out-in">
					<component
						:is="currentSlide!.component"
						:key="currentSlide!.id"
						class="relative h-full"
						v-bind="currentSlide!.props"
					/>
				</Transition>
			</div>
		</div>

		<template v-if="slides.length" #actions>
			<div class="flex items-center gap-4">
				<div class="flex flex-1 gap-1.5">
					<button
						v-for="(slide, slideIndex) in slides"
						:key="slide.id"
						type="button"
						class="wrapped-segment h-1.5 max-w-10 flex-1 cursor-pointer rounded-full border-0 p-0"
						:class="slideIndex <= index ? 'bg-brand' : 'bg-surface-5'"
						:aria-label="formatMessage(messages.goTo, { number: slideIndex + 1 })"
						@click="index = slideIndex"
					/>
				</div>
				<div class="flex shrink-0 gap-2">
					<Button v-if="index > 0" @click="previous">
						<LeftArrowIcon aria-hidden="true" />
						{{ formatMessage(messages.previous) }}
					</Button>
					<Button v-if="index < slides.length - 1" type="colored" color="brand" @click="next">
						{{ formatMessage(index === 0 ? messages.start : messages.next) }}
						<RightArrowIcon aria-hidden="true" />
					</Button>
					<Button v-else @click="close">
						<CheckIcon aria-hidden="true" />
						{{ formatMessage(messages.done) }}
					</Button>
				</div>
			</div>
		</template>
	</NewModal>
</template>

<script setup lang="ts">
import {
	CheckIcon,
	GameIcon,
	getLoaderIcon,
	LeftArrowIcon,
	RightArrowIcon,
	SpinnerIcon,
	UpdatedIcon,
	Volume2Icon,
	VolumeXIcon,
	XIcon,
} from '@modrinth/assets'
import { Button, defineMessages, IconButton, NewModal, useVIntl } from '@modrinth/ui'
import {
	type Component,
	computed,
	markRaw,
	onMounted,
	onUnmounted,
	ref,
	useTemplateRef,
	watch,
} from 'vue'

import { setHash } from '../../content/page-router'
import { getFlag, setFlag } from '../../core/flags'
import { type Account, accountItem } from '../../features/account/account'
import { startWrappedMusic, stopWrappedMusic } from '../../features/wrapped/music'
import { openWrapped, WRAPPED_HASH, wrappedOpen, wrappedYear } from '../../features/wrapped/state'
import {
	loadWrappedStats,
	type RankedProject,
	type WrappedStats,
} from '../../features/wrapped/stats'
import ClockBackground from './backgrounds/ClockBackground.vue'
import HeatmapBackground from './backgrounds/HeatmapBackground.vue'
import NetworkBackground from './backgrounds/NetworkBackground.vue'
import OrbitBackground from './backgrounds/OrbitBackground.vue'
import TickerBackground from './backgrounds/TickerBackground.vue'
import WaffleBackground from './backgrounds/WaffleBackground.vue'
import WorldMapBackground from './backgrounds/WorldMapBackground.vue'
import ArchetypeSlide from './slides/ArchetypeSlide.vue'
import BestDaySlide from './slides/BestDaySlide.vue'
import CountriesSlide from './slides/CountriesSlide.vue'
import DownloadsSlide from './slides/DownloadsSlide.vue'
import GameVersionsSlide from './slides/GameVersionsSlide.vue'
import IntroSlide from './slides/IntroSlide.vue'
import LoadersSlide from './slides/LoadersSlide.vue'
import ModpacksSlide from './slides/ModpacksSlide.vue'
import PlaytimeSlide from './slides/PlaytimeSlide.vue'
import RevenueSlide from './slides/RevenueSlide.vue'
import ShareSlide from './slides/ShareSlide.vue'
import TopProjectsSlide from './slides/TopProjectsSlide.vue'
import TwinSlide from './slides/TwinSlide.vue'

const { formatMessage } = useVIntl()

const messages = defineMessages({
	title: { id: 'wrapped.title', defaultMessage: 'Wrapped' },
	loading: { id: 'wrapped.loading', defaultMessage: 'Wrapping up your year...' },
	start: { id: 'wrapped.start', defaultMessage: "Let's go" },
	previous: { id: 'wrapped.previous', defaultMessage: 'Back' },
	next: { id: 'wrapped.next', defaultMessage: 'Next' },
	done: { id: 'wrapped.done', defaultMessage: 'Done' },
	goTo: { id: 'wrapped.goTo', defaultMessage: 'Go to slide {number}' },
	retry: { id: 'wrapped.retry', defaultMessage: 'Try again' },
	mute: { id: 'wrapped.mute', defaultMessage: 'Mute music' },
	unmute: { id: 'wrapped.unmute', defaultMessage: 'Play music' },
	failedTitle: { id: 'wrapped.failed.title', defaultMessage: 'Your year could not be loaded' },
	failedDescription: {
		id: 'wrapped.failed.description',
		defaultMessage: 'Modrinth may be busy right now. Try again in a moment.',
	},
	signedOutTitle: { id: 'wrapped.signedOut.title', defaultMessage: 'Sign in to see your year' },
	signedOutDescription: {
		id: 'wrapped.signedOut.description',
		defaultMessage: 'Wrapped shows how your projects did, so sign in to Modrinth first.',
	},
	emptyTitle: { id: 'wrapped.empty.title', defaultMessage: 'No downloads yet this year' },
	emptyDescription: {
		id: 'wrapped.empty.description',
		defaultMessage: 'Wrapped is for creators. Publish a project and come back next December!',
	},
})

interface Slide {
	id: string
	component: Component
	props: Record<string, unknown>
	background?: Background
}

interface Background {
	component: Component
	props: Record<string, unknown>
}

type LoadState = 'loading' | 'ready' | 'failed' | 'signed-out' | 'empty'

const modal = useTemplateRef<InstanceType<typeof NewModal>>('modal')
const year = wrappedYear() ?? new Date().getFullYear() - 1
const account = ref<Account | null>(null)
const stats = ref<WrappedStats | null>(null)
const state = ref<LoadState>('loading')
const index = ref(0)
const direction = ref<'forward' | 'back'>('forward')

watch(index, (value, previousValue) => {
	direction.value = value >= previousValue ? 'forward' : 'back'
})

const emptyState = computed(() => {
	if (state.value === 'failed') {
		return {
			title: formatMessage(messages.failedTitle),
			description: formatMessage(messages.failedDescription),
		}
	}
	if (state.value === 'signed-out') {
		return {
			title: formatMessage(messages.signedOutTitle),
			description: formatMessage(messages.signedOutDescription),
		}
	}
	return {
		title: formatMessage(messages.emptyTitle),
		description: formatMessage(messages.emptyDescription),
	}
})

function slide(
	id: string,
	component: Component,
	props: Record<string, unknown>,
	background?: Background,
): Slide {
	return { id, component: markRaw(component), props, background }
}

function background(component: Component, props: Record<string, unknown> = {}): Background {
	return { component: markRaw(component), props }
}

// Shuffled, so the columns don't count up in order
const DIGITS = ['7', '2', '9', '4', '0', '6', '1', '8', '3', '5']

function projectIcons(projects: RankedProject[]): string[] {
	return projects.flatMap(({ project }) => (project.iconUrl ? [project.iconUrl] : []))
}

const slides = computed<Slide[]>(() => {
	const current = stats.value
	const user = account.value
	if (state.value !== 'ready' || !current || !user) return []
	const withStats = { stats: current }
	const list = [
		slide('intro', IntroSlide, { username: user.username, avatarUrl: user.avatarUrl, year }),
		slide(
			'downloads',
			DownloadsSlide,
			withStats,
			background(TickerBackground, { items: DIGITS, vertical: true }),
		),
	]
	if (current.bestDay) {
		list.push(
			slide(
				'best-day',
				BestDaySlide,
				withStats,
				background(HeatmapBackground, {
					daily: current.dailyDownloads,
					year: current.year,
					bestDate: current.bestDay.date,
				}),
			),
		)
	}
	const topProject = current.topProjects[0]
	if (topProject) {
		list.push(
			slide(
				'top-projects',
				TopProjectsSlide,
				withStats,
				background(WaffleBackground, {
					share: topProject.downloads / Math.max(1, current.downloads),
					images: projectIcons([topProject]),
				}),
			),
		)
	}
	if (current.modpackDownloads > 0 || current.modpackCount > 0) {
		list.push(
			slide(
				'modpacks',
				ModpacksSlide,
				withStats,
				background(OrbitBackground, {
					images: projectIcons(current.topModpacks),
					count: current.modpackCount,
				}),
			),
		)
	}
	if (current.countries.length) {
		list.push(
			slide(
				'countries',
				CountriesSlide,
				withStats,
				background(WorldMapBackground, { countries: current.countries }),
			),
		)
	}
	if (current.loaders.length) {
		list.push(
			slide(
				'loaders',
				LoadersSlide,
				withStats,
				background(WaffleBackground, {
					groups: current.loaders.map(({ key, downloads }) => ({
						icon: markRaw(getLoaderIcon(key) ?? GameIcon),
						color: `var(--color-platform-${key}, var(--color-brand))`,
						weight: downloads,
					})),
				}),
			),
		)
	}

	if (current.gameVersions.length) {
		list.push(
			slide(
				'game-versions',
				GameVersionsSlide,
				withStats,
				background(TickerBackground, {
					items: current.gameVersions.map(({ key }) => key),
					highlight: current.gameVersions[0]?.key,
				}),
			),
		)
	}
	if (current.playtimeSeconds >= 3600) {
		list.push(slide('playtime', PlaytimeSlide, withStats, background(ClockBackground)))
	}
	if (current.revenue >= 0.01) {
		list.push(
			slide('revenue', RevenueSlide, withStats, background(TickerBackground, { items: ['$'] })),
		)
	}
	if (current.twin) {
		list.push(
			slide(
				'twin',
				TwinSlide,
				{ twin: current.twin, username: user.username, avatarUrl: user.avatarUrl },
				background(NetworkBackground),
			),
		)
	}
	list.push(slide('archetype', ArchetypeSlide, withStats))
	list.push(
		slide('share', ShareSlide, {
			stats: current,
			username: user.username,
			avatarUrl: user.avatarUrl,
		}),
	)
	return list
})

const currentSlide = computed(() => slides.value[index.value])

async function load() {
	state.value = 'loading'
	try {
		account.value = await accountItem.getValue()
		if (!account.value) {
			state.value = 'signed-out'
			return
		}
		stats.value = await loadWrappedStats(account.value.id, year)
		state.value = stats.value.downloads > 0 ? 'ready' : 'empty'
	} catch (err) {
		console.error('[Modrinth Extras] Failed to load Wrapped:', err)
		state.value = 'failed'
	}
}

function next() {
	if (index.value < slides.value.length - 1) index.value++
}

function previous() {
	if (index.value > 0) index.value--
}

function close() {
	modal.value?.hide()
}

// Phones get tap zones like stories, a mouse uses the buttons
function onPointerUp(event: PointerEvent) {
	if (event.pointerType !== 'touch' || !slides.value.length) return
	if ((event.target as HTMLElement).closest('button, a, img')) return
	const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
	if (event.clientX - bounds.left < bounds.width / 3) previous()
	else next()
}

function onKeydown(event: KeyboardEvent) {
	if (!wrappedOpen.value) return
	if (event.key === 'ArrowRight') next()
	else if (event.key === 'ArrowLeft') previous()
	else return
	event.preventDefault()
}

function openFromHash() {
	if (window.location.hash !== WRAPPED_HASH) return
	setHash('')
	openWrapped('popup')
}

const muted = ref(false)
const mutedLoaded = getFlag('wrappedMuted').then((value) => (muted.value = value))

function toggleMusic() {
	muted.value = !muted.value
	setFlag('wrappedMuted', muted.value).catch((err) =>
		console.error('[Modrinth Extras] Failed to save the Wrapped music choice:', err),
	)
	if (muted.value) stopWrappedMusic()
	else if (wrappedOpen.value) void startWrappedMusic()
}

watch(wrappedOpen, (open) => {
	if (!open) {
		modal.value?.hide()
		stopWrappedMusic()
		return
	}
	index.value = 0
	modal.value?.show()
	if (state.value !== 'ready') void load()
	void mutedLoaded.then(() => {
		if (wrappedOpen.value && !muted.value) void startWrappedMusic()
	})
})

onMounted(() => {
	window.addEventListener('keydown', onKeydown)
	window.addEventListener('hashchange', openFromHash)
	window.addEventListener('modrinth-extras:after-navigate', openFromHash)
	openFromHash()
})

onUnmounted(() => {
	window.removeEventListener('keydown', onKeydown)
	window.removeEventListener('hashchange', openFromHash)
	window.removeEventListener('modrinth-extras:after-navigate', openFromHash)
	wrappedOpen.value = false
	stopWrappedMusic()
})
</script>

<style>
/* Centred while the slide is one column, on the right once the text sits beside it */
.wrapped-art {
	left: 50%;
	top: 50%;
	translate: -50% -50%;
}

@media (min-width: 768px) {
	.wrapped-art {
		left: auto;
		right: var(--wrapped-art-right);
		translate: 0 -50%;
	}

	.wrapped-fade-left {
		-webkit-mask-image: linear-gradient(to right, transparent, black 55%);
		mask-image: linear-gradient(to right, transparent, black 55%);
	}

	.wrapped-fade-edge {
		-webkit-mask-image: linear-gradient(to right, transparent, black 30%);
		mask-image: linear-gradient(to right, transparent, black 30%);
	}
}

.wrapped-segment {
	transition: background-color 0.3s ease;
}

.wrapped-background-enter-active,
.wrapped-background-leave-active {
	transition: opacity 0.5s ease;
}

.wrapped-background-enter-from,
.wrapped-background-leave-to {
	opacity: 0;
}

.wrapped-slide-forward-enter-active,
.wrapped-slide-forward-leave-active,
.wrapped-slide-back-enter-active,
.wrapped-slide-back-leave-active {
	transition:
		opacity 0.2s ease,
		transform 0.2s ease;
}

.wrapped-slide-forward-enter-from,
.wrapped-slide-back-leave-to {
	opacity: 0;
	transform: translateX(24px);
}

.wrapped-slide-forward-leave-to,
.wrapped-slide-back-enter-from {
	opacity: 0;
	transform: translateX(-24px);
}

.wrapped-rise {
	animation: wrapped-rise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.wrapped-pop {
	animation: wrapped-pop 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) 0.2s both;
}

.wrapped-grow {
	transform-origin: left;
	animation: wrapped-grow 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) 0.4s both;
}

.wrapped-bar {
	transform-origin: bottom;
	animation: wrapped-bar 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

@keyframes wrapped-rise {
	from {
		opacity: 0;
		transform: translateY(16px);
	}
}

@keyframes wrapped-pop {
	from {
		opacity: 0;
		transform: scale(0.9);
	}
}

@keyframes wrapped-grow {
	from {
		transform: scaleX(0);
	}
}

@keyframes wrapped-bar {
	from {
		transform: scaleY(0);
	}
}

@media (prefers-reduced-motion: reduce) {
	.wrapped-rise,
	.wrapped-pop,
	.wrapped-grow,
	.wrapped-bar {
		animation: none;
	}

	.wrapped-slide-forward-enter-active,
	.wrapped-slide-forward-leave-active,
	.wrapped-slide-back-enter-active,
	.wrapped-slide-back-leave-active,
	.wrapped-background-enter-active,
	.wrapped-background-leave-active {
		transition: none;
	}
}
</style>
