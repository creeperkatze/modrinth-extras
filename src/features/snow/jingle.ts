// When each tap of "Jin-gle bells" lands, in beats
const RHYTHM = [0, 1, 2, 4, 5, 6, 8, 9, 10, 11.25, 12]
const LENGTH_IN_BEATS = 12

const TOLERANCE = 0.4
const MIN_BEAT_MS = 120
const MAX_BEAT_MS = 900

export function createJingleListener(onMatch: () => void) {
	let taps: number[] = []

	return function tap(time = performance.now()) {
		const last = taps.at(-1)
		if (last !== undefined && time - last > MAX_BEAT_MS * 2.5) taps = []
		taps = [...taps, time].slice(-RHYTHM.length)
		const [start] = taps
		if (start === undefined || taps.length < RHYTHM.length) return

		const beat = (time - start) / LENGTH_IN_BEATS
		if (beat < MIN_BEAT_MS || beat > MAX_BEAT_MS) return
		const inRhythm = taps.every(
			(t, i) => Math.abs((t - start) / beat - (RHYTHM[i] ?? 0)) <= TOLERANCE,
		)
		if (!inRhythm) return

		taps = []
		onMatch()
	}
}
