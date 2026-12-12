<template>
	<WrappedPromoCard
		v-if="isCreator"
		variant="page"
		style="margin-bottom: 0.75rem"
		@open="openWrapped('dashboard')"
	/>
</template>

<script setup lang="ts">
import type { Labrinth } from '@modrinth/api-client'
import { onMounted, ref } from 'vue'

import { modrinthClient } from '../../api/client'
import { accountItem } from '../../features/account/account'
import { openWrapped } from '../../features/wrapped/state'
import WrappedPromoCard from './WrappedPromoCard.vue'

const isCreator = ref(false)

// The projects page is there for everyone, but Wrapped is only for creators
onMounted(async () => {
	const account = await accountItem.getValue()
	if (!account) return
	try {
		const projects = await modrinthClient.request<Labrinth.Projects.v3.Project[]>(
			`/user/${account.id}/projects`,
			{ api: 'labrinth', version: 3 },
		)
		isCreator.value = projects.length > 0
	} catch (err) {
		console.error('[Modrinth Extras] Failed to check for Wrapped projects:', err)
	}
})
</script>
