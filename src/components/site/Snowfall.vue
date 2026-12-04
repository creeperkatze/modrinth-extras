<template>
	<canvas
		v-if="active"
		ref="canvas"
		aria-hidden="true"
		style="
			position: fixed;
			inset: 0;
			width: 100vw;
			height: 100vh;
			pointer-events: none;
			z-index: 2147483000;
		"
	/>
</template>

<script setup lang="ts">
import { defineMessages, useVIntl } from '@modrinth/ui'
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

import { showNotification } from '../../content/notifications'
import { useSettings } from '../../core/settings-store'
import { type Snowfall, startSnowfall } from '../../features/snow/snowfall'
import {
	stopSeasonalSnow,
	TOGGLE_SNOW_EVENT,
	toggleSnow,
	updateSeasonalSnow,
} from '../../features/snow/toggle'

const PHRASE = 'snow'

const settings = useSettings()
const { formatMessage } = useVIntl()

const messages = defineMessages({
	startedTitle: {
		id: 'snow.started.title',
		defaultMessage: 'Let it snow!',
	},
	startedText: {
		id: 'snow.started.text',
		defaultMessage:
			'Brush the snow off with your cursor, or click something to shake it off. Type snow again to make it stop.',
	},
	seasonTitle: {
		id: 'snow.season.title',
		defaultMessage: "It's snowing on Modrinth!",
	},
	seasonText: {
		id: 'snow.season.text',
		defaultMessage:
			'Click the hat on the logo or type snow to make it stop. You can turn off seasonal snow in the extension settings.',
	},
	stoppedTitle: {
		id: 'snow.stopped.title',
		defaultMessage: 'The snow has stopped',
	},
})

const active = ref(false)
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let running: Snowfall | null = null
let fading: Snowfall | null = null

async function letItSnow() {
	fading?.destroy()
	fading = null
	if (running) return
	active.value = true
	await nextTick()
	if (!canvas.value || !settings.snow.enabled || running) return
	running = startSnowfall(canvas.value)
}

async function stopSnow() {
	if (!running) return
	const current = running
	running = null
	fading = current
	await current.stop()
	if (fading !== current) return
	fading = null
	active.value = false
}

watch(
	() => settings.snow.enabled,
	(enabled) => (enabled ? letItSnow() : stopSnow()),
	{ immediate: true },
)

watch(
	() => settings.seasonalSnow.enabled,
	(enabled) => {
		if (enabled) return
		stopSeasonalSnow().catch((err) =>
			console.error('[Modrinth Extras] Failed to stop seasonal snow:', err),
		)
	},
)

async function startSeason() {
	try {
		if ((await updateSeasonalSnow()) !== 'started') return
		showNotification({
			type: 'success',
			title: formatMessage(messages.seasonTitle),
			text: formatMessage(messages.seasonText),
		})
	} catch (err) {
		console.error('[Modrinth Extras] Failed to start seasonal snow:', err)
	}
}

async function toggle() {
	try {
		const enabled = await toggleSnow()
		showNotification(
			enabled
				? {
						type: 'success',
						title: formatMessage(messages.startedTitle),
						text: formatMessage(messages.startedText),
					}
				: { type: 'info', title: formatMessage(messages.stoppedTitle) },
		)
	} catch (err) {
		console.error('[Modrinth Extras] Failed to toggle snow:', err)
	}
}

function isTyping(target: EventTarget | null): boolean {
	return (
		target instanceof HTMLElement &&
		(target.isContentEditable || !!target.closest('input, textarea, select'))
	)
}

let typed = ''

function onKeydown(event: KeyboardEvent) {
	if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
	if (isTyping(event.target)) return
	if (!/^[a-z]$/i.test(event.key)) {
		typed = ''
		return
	}
	typed = (typed + event.key.toLowerCase()).slice(-PHRASE.length)
	if (typed !== PHRASE) return
	typed = ''
	void toggle()
}

onMounted(() => {
	window.addEventListener('keydown', onKeydown)
	window.addEventListener(TOGGLE_SNOW_EVENT, toggle)
	void startSeason()
})

onBeforeUnmount(() => {
	window.removeEventListener('keydown', onKeydown)
	window.removeEventListener(TOGGLE_SNOW_EVENT, toggle)
	running?.destroy()
	fading?.destroy()
})
</script>
