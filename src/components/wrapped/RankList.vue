<template>
	<div class="flex flex-col gap-3">
		<component
			:is="entry.href ? 'a' : 'div'"
			v-for="(entry, index) in entries"
			:key="entry.key"
			v-bind="entry.href ? { href: entry.href, target: '_blank', rel: 'noopener' } : {}"
			class="wrapped-rise group items-center gap-3 no-underline"
			:class="index < 3 ? 'flex' : 'hidden md:flex'"
			:style="{ animationDelay: `${300 + index * 120}ms` }"
		>
			<span class="w-5 shrink-0 text-right text-sm font-bold text-secondary">{{ index + 1 }}</span>
			<Avatar
				v-if="entry.iconUrl !== undefined"
				:src="entry.iconUrl"
				:alt="entry.label"
				size="3rem"
				class="shrink-0"
			/>
			<img
				v-else-if="entry.flagUrl"
				:src="entry.flagUrl"
				alt=""
				aria-hidden="true"
				class="h-5 w-7 shrink-0 rounded-sm object-cover"
			/>
			<component
				:is="entry.icon"
				v-else-if="entry.icon"
				class="size-6 shrink-0"
				:style="entry.iconColor ? { color: entry.iconColor } : undefined"
				aria-hidden="true"
			/>
			<div class="flex min-w-0 flex-1 flex-col gap-1">
				<div class="flex items-baseline justify-between gap-2">
					<span
						class="truncate font-bold text-contrast"
						:class="{ 'group-hover:underline': entry.href }"
					>
						{{ entry.label }}
					</span>
					<span class="shrink-0 text-sm text-secondary">{{ entry.value }}</span>
				</div>
				<div class="h-1.5 overflow-hidden rounded-full bg-surface-4">
					<div
						class="wrapped-grow h-full rounded-full bg-brand"
						:style="{ width: `${Math.max(4, entry.share * 100)}%` }"
					/>
				</div>
			</div>
		</component>
	</div>
</template>

<script setup lang="ts">
import { Avatar } from '@modrinth/ui'
import type { Component } from 'vue'

export interface RankListEntry {
	key: string
	label: string
	value: string
	// Compared with the first entry, from 0 to 1
	share: number
	iconUrl?: string | null
	flagUrl?: string
	icon?: Component
	iconColor?: string
	href?: string
}

defineProps<{ entries: RankListEntry[] }>()
</script>
