<template>
	<div ref="root" style="display: contents" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

import { pageState } from '../../content/injection'
import { isExcludedProject } from '../../features/search/exclusion-lookup'
import { parseExcludedCategories } from '../../features/search/strict-exclusions'

const props = defineProps<{
	projectSlug: string
}>()

const root = useTemplateRef<HTMLElement>('root')
let card: HTMLElement | null = null
let previousDisplay: string | null = null
let cancelled = false

onMounted(async () => {
	const excluded = parseExcludedCategories(new URLSearchParams(window.location.search))
	if (excluded.size === 0) return
	if (!(await isExcludedProject(props.projectSlug, excluded)) || cancelled) return
	card = root.value?.closest<HTMLElement>('.project-card-container') ?? null
	if (!card) return
	previousDisplay = card.style.display
	card.style.display = 'none'
	card.dataset.strictExcluded = [...excluded].join(',')
})

// Navigating away unmounts us while the old page still shows, and its cards leave with it
onBeforeUnmount(() => {
	cancelled = true
	if (!card || pageState.navigating) return
	card.style.display = previousDisplay ?? ''
	delete card.dataset.strictExcluded
})
</script>
