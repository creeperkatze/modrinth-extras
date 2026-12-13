<template>
	<WrappedPromoCard
		v-if="isCreator"
		variant="page"
		style="margin-bottom: 0.75rem"
		@open="openWrapped('dashboard')"
	/>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { isWrappedCreator, openWrapped } from '../../features/wrapped/state'
import WrappedPromoCard from './WrappedPromoCard.vue'

const isCreator = ref(false)

// The projects page is there for everyone, but Wrapped is only for creators
onMounted(async () => {
	isCreator.value = await isWrappedCreator()
})
</script>
