import { ref } from 'vue'

export interface SearchFilters {
	gameVersions: string[]
	loaders: string[]
}

function readSearchFilters(): SearchFilters {
	const params = new URLSearchParams(window.location.search)
	return {
		gameVersions: params.getAll('v'),
		loaders: params
			.getAll('g')
			.filter((value) => value.startsWith('categories:'))
			.map((value) => value.slice('categories:'.length)),
	}
}

export const searchFilters = ref<SearchFilters>(readSearchFilters())

// Modrinth changes the filters through the router, which also fires after-navigate
window.addEventListener('modrinth-extras:after-navigate', () => {
	searchFilters.value = readSearchFilters()
})
window.addEventListener('popstate', () => {
	searchFilters.value = readSearchFilters()
})

// With several filters picked, the saved default wins if it's one of them
export function pickFilter(values: string[], preferred: string): string {
	if (values.length === 0) return ''
	return values.includes(preferred) ? preferred : (values[0] ?? '')
}
