// Linear interpolation between the closest ranks, expects sorted values
export function quantile(sorted: number[], q: number): number {
	const pos = (sorted.length - 1) * q
	const lower = sorted[Math.floor(pos)]
	const upper = sorted[Math.ceil(pos)]
	if (lower === undefined || upper === undefined) return Number.NaN
	return lower + (upper - lower) * (pos - Math.floor(pos))
}
