<template>
	<div
		class="grid min-h-full content-center items-center gap-8 md:gap-14"
		:class="
			wide
				? 'md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]'
				: 'md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'
		"
	>
		<div class="flex min-w-0 flex-col gap-3">
			<slot />
		</div>
		<div
			v-if="$slots.visual"
			class="wrapped-rise min-w-0 rounded-2xl border border-solid border-surface-5 bg-surface-2 p-4 md:p-5"
			style="animation-delay: 200ms"
		>
			<slot name="visual" />
		</div>
	</div>
</template>

<script setup lang="ts">
// Wide gives the visual more room than the text
defineProps<{ wide?: boolean }>()
</script>
