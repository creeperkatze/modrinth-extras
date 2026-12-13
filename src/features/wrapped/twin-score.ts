import {
	cosineSimilarity,
	jaccardSimilarity,
	keywords,
	sharedWords,
	type TextVector,
} from '../../utils/similarity'

// Tested against real creators: below these the matches stop making sense
const MIN_SIMILARITY = 0.3
const MIN_TEXT_SIMILARITY = 0.15
// One shared word is often a coincidence, like "item" or "heads"
export const MIN_SHARED_WORDS = 2

// Words every Minecraft project uses, so sharing them says nothing
const MINECRAFT_WORDS = new Set(
	(
		'mod minecraft game player version fabric forge neoforge quilt support block item mob world ' +
		'gameplay experience feature'
	).split(' '),
)

export const twinWords = (text: string) => keywords(text, MINECRAFT_WORDS)

export interface TwinProfile {
	categories: Set<string>
	loaders: Set<string>
	versions: Set<string>
	text: TextVector
}

export interface TwinScores {
	// Only set when the projects clearly do the same thing
	close: number
	// Always set, for creators without a close match
	loose: number
}

// A close match is mostly about what the projects do, a loose one about their tags
export function twinScores(own: TwinProfile, other: TwinProfile): TwinScores {
	const text = cosineSimilarity(own.text, other.text)
	const categories = jaccardSimilarity(own.categories, other.categories)
	const loader = [...other.loaders].some((tag) => own.loaders.has(tag)) ? 1 : 0
	const versions = own.versions.size
		? [...own.versions].filter((version) => other.versions.has(version)).length / own.versions.size
		: 0
	const confident =
		text >= MIN_TEXT_SIMILARITY && sharedWords(own.text, other.text).length >= MIN_SHARED_WORDS
	const close = text * 0.55 + categories * 0.25 + loader * 0.1 + versions * 0.1
	return {
		close: confident && close >= MIN_SIMILARITY ? close : 0,
		loose: categories * 0.5 + loader * 0.15 + versions * 0.15 + text * 0.2,
	}
}

// A project of about your size wins over a much bigger one that is only a bit closer
function sizeFactor(theirs: number, yours: number): number {
	const gap = Math.abs(Math.log10(theirs + 1) - Math.log10(yours + 1))
	return 1 / (1 + gap * 0.5)
}

// Matching several of your projects counts a little extra
export function twinScore(
	similarity: number,
	matches: number,
	theirDownloads: number,
	yourDownloads: number,
): number {
	return (
		similarity * (1 + 0.05 * Math.min(matches - 1, 3)) * sizeFactor(theirDownloads, yourDownloads)
	)
}

export const compactName = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '')

// Ports and forks of your own projects name them, and are no twin
export function isCopyOf(compactOwnName: string, title: string, description: string): boolean {
	return (
		compactOwnName.length >= 4 &&
		(compactName(title).includes(compactOwnName) ||
			compactName(description).includes(compactOwnName))
	)
}
