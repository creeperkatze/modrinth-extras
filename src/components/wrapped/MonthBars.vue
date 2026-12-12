<template>
	<div class="flex h-32 items-end gap-1.5 md:h-64">
		<div v-for="(value, index) in months" :key="index" class="flex h-full flex-1 flex-col gap-1">
			<div class="flex flex-1 items-end">
				<div
					:title="labels.tooltips[index]"
					class="wrapped-bar w-full rounded-md bg-brand"
					:class="index === best ? 'opacity-100' : 'opacity-40'"
					:style="{
						height: `${Math.max(4, (value / max) * 100)}%`,
						animationDelay: `${450 + index * 50}ms`,
					}"
				/>
			</div>
			<span class="text-center text-xs text-secondary">{{ labels.months[index] }}</span>
		</div>
	</div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
	months: number[]
	labels: { months: string[]; tooltips: string[] }
}>()

const max = computed(() => Math.max(1, ...props.months))
const best = computed(() => props.months.indexOf(Math.max(...props.months)))
</script>
