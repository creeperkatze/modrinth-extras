<template>
	<SlideLayout>
		<span class="wrapped-rise text-lg font-semibold text-brand md:text-xl">{{ eyebrow }}</span>
		<component
			:is="top?.href ? 'a' : 'span'"
			v-bind="top?.href ? { href: top.href, target: '_blank', rel: 'noopener' } : {}"
			class="wrapped-rise group flex items-center break-words font-extrabold leading-tight text-contrast no-underline max-md:gap-3 max-md:text-3xl md:gap-4 md:text-5xl"
			style="animation-delay: 150ms"
		>
			<Avatar
				v-if="top?.iconUrl !== undefined"
				:src="top?.iconUrl"
				size="clamp(3.5rem, 16vw, 4.5rem)"
				class="shrink-0"
			/>
			<img
				v-else-if="top?.flagUrl"
				:src="top.flagUrl"
				alt=""
				aria-hidden="true"
				class="shrink-0 rounded-lg object-cover max-md:h-10 max-md:w-[3.75rem] md:h-12 md:w-[4.5rem]"
			/>
			<component
				:is="top.icon"
				v-else-if="top?.icon"
				class="shrink-0 max-md:size-11 md:size-14"
				:style="top.iconColor ? { color: top.iconColor } : undefined"
				aria-hidden="true"
			/>
			<span class="min-w-0 break-words" :class="{ 'group-hover:underline': top?.href }">
				{{ top?.label }}
			</span>
		</component>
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
