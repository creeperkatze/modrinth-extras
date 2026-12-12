// The same seed always gives the same number between 0 and 1
export function seededRandom(seed: number): number {
	const x = Math.sin(seed * 9301 + 49297) * 233280
	return x - Math.floor(x)
}
