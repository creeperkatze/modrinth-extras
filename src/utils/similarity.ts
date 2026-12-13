// Filler words that say nothing about what a text is about
const STOP_WORDS = new Set(
	(
		'the and for with that your you this from more which into are also all any new can its not use ' +
		'using used make makes made have has was will lets let like just get one two out but than then ' +
		'them they their there here when what how who why our ever every some other only very much many ' +
		'most way ways such each well onto over under about based allows allow simple small little lot lots'
	).split(' '),
)

// Lowercase words without filler, with a plural s dropped so "biomes" matches "biome"
export function keywords(text: string, ignored: ReadonlySet<string> = new Set()): string[] {
	return (text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
		.filter((word) => word.length >= 3 && !STOP_WORDS.has(word))
		.map((word) => (word.length > 4 && word.endsWith('s') ? word.slice(0, -1) : word))
		.filter((word) => !ignored.has(word))
}

export interface TextVector {
	weights: Map<string, number>
	norm: number
}

// Rare words weigh more, so two texts sharing them count as close
export function rarityWeights(documents: string[][]): Map<string, number> {
	const counts = new Map<string, number>()
	for (const document of documents) {
		for (const word of new Set(document)) counts.set(word, (counts.get(word) ?? 0) + 1)
	}
	return new Map(
		[...counts].map(([word, count]) => [word, Math.log((documents.length + 1) / (count + 1)) + 1]),
	)
}

export function textVector(words: string[], rarity: Map<string, number>): TextVector {
	const weights = new Map<string, number>()
	for (const word of words) weights.set(word, (weights.get(word) ?? 0) + 1)
	let norm = 0
	for (const [word, count] of weights) {
		const weight = count * (rarity.get(word) ?? 0)
		weights.set(word, weight)
		norm += weight * weight
	}
	return { weights, norm: Math.sqrt(norm) }
}

export function cosineSimilarity(a: TextVector, b: TextVector): number {
	if (!a.norm || !b.norm) return 0
	let dot = 0
	for (const [word, weight] of a.weights) dot += weight * (b.weights.get(word) ?? 0)
	return dot / (a.norm * b.norm)
}

export function sharedWords(a: TextVector, b: TextVector): string[] {
	return [...a.weights.keys()].filter((word) => b.weights.has(word))
}

export function jaccardSimilarity<T>(a: Set<T>, b: Set<T>): number {
	const union = new Set([...a, ...b]).size
	if (!union) return 0
	return [...a].filter((item) => b.has(item)).length / union
}
