import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { parseExcludedCategories, projectMatchesExclusion } from './strict-exclusions'

describe('parseExcludedCategories', () => {
	test('reads modern != encodings for categories and loaders', () => {
		const params = new URLSearchParams('f=categories:adventure&g=categories!=folia')
		assert.deepEqual([...parseExcludedCategories(params)], ['folia'])
	})

	test('collects several excluded values', () => {
		const params = new URLSearchParams(
			'g=categories!=folia,categories!=paper&f=categories!=optimization',
		)
		assert.deepEqual([...parseExcludedCategories(params)].sort(), [
			'folia',
			'optimization',
			'paper',
		])
	})

	test('reads the legacy nf parameter', () => {
		const params = new URLSearchParams('nf=categories:folia')
		assert.deepEqual([...parseExcludedCategories(params)], ['folia'])
	})

	test('ignores free-text parameters that merely mention a facet', () => {
		const params = new URLSearchParams('query=categories!=folia&q=categories!=folia')
		assert.equal(parseExcludedCategories(params).size, 0)
	})

	test('ignores positive facets and unsupported fields', () => {
		const params = new URLSearchParams(
			'f=categories:folia&l=open_source!=true&v=game_versions:26.4',
		)
		assert.equal(parseExcludedCategories(params).size, 0)
	})
})

describe('projectMatchesExclusion', () => {
	const excluded = new Set(['folia'])

	test('matches a loader anywhere on the project', () => {
		assert.equal(projectMatchesExclusion({ loaders: ['paper', 'folia'] }, excluded), true)
	})

	test('matches categories and additional categories case-insensitively', () => {
		assert.equal(projectMatchesExclusion({ additional_categories: ['Folia'] }, excluded), true)
	})

	test('keeps projects without the excluded tag visible', () => {
		assert.equal(
			projectMatchesExclusion({ categories: ['optimization'], loaders: ['paper'] }, excluded),
			false,
		)
	})

	test('empty exclusion set never matches', () => {
		assert.equal(projectMatchesExclusion({ loaders: ['folia'] }, new Set()), false)
	})
})
