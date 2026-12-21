<template>
	<div ref="root" style="display: contents">
		<QuickActions
			:project-slug="projectSlug"
			:project-type="projectType"
			:logged-in="loggedIn"
			:filters="settings.projectCardActions.useSearchFilters ? searchFilters : undefined"
			@navigate="navigate"
		/>
	</div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

import { getAuthToken } from '../../api/client'
import { pageState } from '../../content/injection'
import { navigate } from '../../content/page-router'
import { useSettings } from '../../core/settings-store'
import { fitCardTags } from '../../features/quick-actions/card-tags'
import { searchFilters } from '../../features/quick-actions/search-filters'
import QuickActions from './QuickActions.vue'

defineProps<{
	projectSlug: string
	projectType: string
}>()

const settings = useSettings()
const loggedIn = !!getAuthToken()
const root = useTemplateRef<HTMLElement>('root')
let releaseTags: ((restore: boolean) => void) | null = null

onMounted(() => {
	const card = root.value?.closest<HTMLElement>('.grid-project-card-list')
	if (card) releaseTags = fitCardTags(card)
})

// Navigating away unmounts us while the old page still shows, and its cards leave with it
onBeforeUnmount(() => releaseTags?.(!pageState.navigating))
</script>
