<template>
	<SlideLayout>
		<span class="wrapped-rise text-lg font-semibold text-brand md:text-xl">{{ eyebrow }}</span>
		<span
			class="wrapped-rise flex items-center gap-4 break-words text-4xl font-extrabold leading-tight text-contrast md:text-5xl"
			style="animation-delay: 150ms"
		>
			<Avatar v-if="top?.iconUrl !== undefined" :src="top?.iconUrl" size="4.5rem" />
			<img
				v-else-if="top?.flagUrl"
				:src="top.flagUrl"
				alt=""
				aria-hidden="true"
				class="h-12 w-[4.5rem] shrink-0 rounded-lg object-cover"
			/>
			<component
				:is="top.icon"
				v-else-if="top?.icon"
				class="size-14 shrink-0"
				:style="top.iconColor ? { color: top.iconColor } : undefined"
				aria-hidden="true"
			/>
			<span class="min-w-0 break-words">{{ top?.label }}</span>
		</span>
		<span class="wrapped-rise text-lg text-secondary md:text-xl" style="animation-delay: 300ms">
			{{ caption }}
		</span>
		<template #visual>
			<RankList :entries="entries" />
		</template>
	</SlideLayout>
</template>

<script setup lang="ts">
import { Avatar } from '@modrinth/ui'
import { computed } from 'vue'

import RankList, { type RankListEntry } from '../RankList.vue'
import SlideLayout from './SlideLayout.vue'

const props = defineProps<{ eyebrow: string; caption: string; entries: RankListEntry[] }>()

const top = computed(() => props.entries[0])
</script>
