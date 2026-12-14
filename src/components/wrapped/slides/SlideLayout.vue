<template>
	<div
		class="grid min-h-full items-center [align-content:safe_center] max-md:gap-6 md:gap-14"
		:class="
			wide
				? 'md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]'
				: 'md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'
		"
	>
		<div class="relative z-10 flex min-w-0 flex-col gap-3">
			<slot />
		</div>
		<div
			v-if="$slots.visual"
			class="wrapped-rise min-w-0"
			:class="
				bare ? '' : 'rounded-2xl border border-solid border-surface-5 bg-surface-2 p-4 md:p-5'
			"
			style="animation-delay: 200ms"
		>
			<slot name="visual" />
		</div>
	</div>
</template>

<script setup lang="ts">
defineProps<{
	// Gives the visual more room than the text
	wide?: boolean
	// Puts the visual straight on the background, without a card
	bare?: boolean
}>()
</script>
