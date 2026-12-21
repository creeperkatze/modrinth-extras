/**
 * Project-scoped ("strict") search exclusions.
 *
 * Modrinth applies excluded facets per version: a project stays in the
 * results when any single version lacks the excluded tag. Excluding the
 * `folia` loader, for example, still shows Folia plugins that also ship a
 * non-Folia build. This applies the same exclusions at project scope
 * instead: a project is hidden when the excluded category or loader
 * appears anywhere in its project-level tags.
 *
 * The discover UI encodes excluded options in the URL as `field!=value`
 * (and as plain `field:value` under the legacy `nf` parameter). Loaders
 * are encoded through the `categories` field, so `categories` covers both
 * categories and loaders. Other fields (license, file types, ...) cannot
 * be evaluated from the project object and are ignored here.
 */

function addFacet(out: Set<string>, facet: string) {
	const colon = facet.indexOf(':')
	if (colon === -1) return
	if (facet.slice(0, colon) !== 'categories') return
	const value = facet
		.slice(colon + 1)
		.trim()
		.toLowerCase()
	if (value) out.add(value)
}

// Only the parameters the discover UI writes category facets into:
// `f` (categories) and `g` (loaders and other category-backed groups).
// Anything else can be free text, e.g. a search query mentioning `!=`.
const FACET_PARAMS = new Set(['f', 'g'])

/** Category/loader values the current route excludes, normalized to lowercase. */
export function parseExcludedCategories(search: URLSearchParams): Set<string> {
	const excluded = new Set<string>()
	for (const [key, value] of search) {
		if (key !== 'nf' && !FACET_PARAMS.has(key)) continue
		for (const facet of value.split(',')) {
			const trimmed = facet.trim()
			if (key === 'nf') {
				// Legacy parameter: every value is a negative facet.
				addFacet(excluded, trimmed)
			} else if (trimmed.includes('!=')) {
				addFacet(excluded, trimmed.replace('!=', ':'))
			}
		}
	}
	return excluded
}

export interface ProjectTags {
	categories?: string[]
	additional_categories?: string[]
	loaders?: string[]
}

/** True when any project-level tag matches an excluded category or loader. */
export function projectMatchesExclusion(project: ProjectTags, excluded: Set<string>): boolean {
	if (excluded.size === 0) return false
	const tags = [
		...(project.categories ?? []),
		...(project.additional_categories ?? []),
		...(project.loaders ?? []),
	]
	return tags.some((tag) => excluded.has(tag.toLowerCase()))
}
