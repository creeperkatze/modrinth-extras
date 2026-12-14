import { browser } from 'wxt/browser'

// The track is mastered loud, so it plays well below full volume
const VOLUME = 0.25
const FADE_IN_SECONDS = 2
const FADE_OUT_SECONDS = 0.6

let context: AudioContext | null = null
let gain: GainNode | null = null
let source: AudioBufferSourceNode | null = null
let track: Promise<AudioBuffer | null> | null = null
let wanted = false
let stopTimer: ReturnType<typeof setTimeout> | undefined

function rampTo(audio: AudioContext, volume: GainNode, value: number, seconds: number) {
	const now = audio.currentTime
	volume.gain.cancelScheduledValues(now)
	volume.gain.setValueAtTime(volume.gain.value, now)
	volume.gain.linearRampToValueAtTime(value, now + seconds)
}

function loadTrack(audio: AudioContext): Promise<AudioBuffer | null> {
	track ??= fetch(browser.runtime.getURL('/audio/wrapped.ogg'))
		.then((response) => response.arrayBuffer())
		.then((data) => audio.decodeAudioData(data))
		.catch((err) => {
			console.error('[Modrinth Extras] Failed to load the Wrapped music:', err)
			track = null
			return null
		})
	return track
}

// Browsers keep audio paused until the page gets a click or key press
function resumeOnInteraction(audio: AudioContext) {
	const resume = () => {
		window.removeEventListener('pointerdown', resume, true)
		window.removeEventListener('keydown', resume, true)
		if (wanted) void audio.resume()
	}
	window.addEventListener('pointerdown', resume, true)
	window.addEventListener('keydown', resume, true)
}

// Quiet while the tab is in the background
function onVisibilityChange() {
	if (!context) return
	if (document.hidden) void context.suspend()
	else if (wanted) void context.resume()
}

export async function startWrappedMusic(): Promise<void> {
	wanted = true
	if (!context) {
		context = new AudioContext()
		gain = context.createGain()
		gain.gain.value = 0
		gain.connect(context.destination)
		document.addEventListener('visibilitychange', onVisibilityChange)
	}
	const audio = context
	const volume = gain!
	// Not awaited, since it can stay pending until the page gets a click
	if (audio.state !== 'running') {
		void audio.resume().catch(() => {})
		resumeOnInteraction(audio)
	}
	const buffer = await loadTrack(audio)
	if (!buffer || !wanted) return

	// Starting again during a fade out picks the same track back up
	clearTimeout(stopTimer)
	if (!source) {
		source = audio.createBufferSource()
		source.buffer = buffer
		source.loop = true
		source.connect(volume)
		source.start()
	}
	rampTo(audio, volume, VOLUME, FADE_IN_SECONDS)
}

export function stopWrappedMusic(): void {
	wanted = false
	if (!context || !gain || !source) return
	rampTo(context, gain, 0, FADE_OUT_SECONDS)
	clearTimeout(stopTimer)
	stopTimer = setTimeout(() => {
		source?.stop()
		source = null
	}, FADE_OUT_SECONDS * 1000)
}
