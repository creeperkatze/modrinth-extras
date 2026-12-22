<template>
	<!-- Modrinth's empty state with less space above the icon, the pattern moves up with it -->
	<EmptyState
		:icon="icon"
		:heading="heading"
		:description="description"
		class="!pt-24 [&>.dot-pattern]:!top-[-95px]"
	>
		<template v-if="$slots.actions" #actions>
			<slot name="actions" />
		</template>
	</EmptyState>
</template>

<script setup lang="ts">
import { EmptyState } from '@modrinth/ui'
import type { Component } from 'vue'

defineProps<{
	icon: Component
	heading: string
	description?: string
}>()
</script>
