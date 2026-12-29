<template>
	<div ref="root" class="[&>.smart-clickable]:grid-cols-[minmax(0,1fr)]">
		<SmartClickable>
			<template #clickable>
				<a
					:href="modrinthUrl(path)"
					:aria-label="user.username"
					class="no-click-animation custom-focus-indicator rounded-2xl outline-none"
					@click.prevent="openModrinth(path)"
				/>
			</template>
			<div
				class="flex w-full items-start gap-3 rounded-2xl border bg-surface-3 p-3 transition-all smart-clickable:outline-on-focus smart-clickable:highlight-on-hover"
				:class="selected ? 'border-brand' : 'border-surface-4'"
			>
				<Avatar
					:src="user.avatar_url"
					:alt="user.username"
					size="3rem"
					circle
					no-shadow
					class="ease-brightness shrink-0"
				/>
				<!-- As tall as the avatar, so the card keeps its size while the details load -->
				<div class="flex min-h-12 min-w-0 flex-1 flex-col justify-center gap-0.5">
					<div class="flex min-w-0 items-center gap-1.5">
						<span
							class="min-w-0 truncate text-[15px] font-semibold text-contrast smart-clickable:underline-on-hover"
						>
							{{ user.username }}
						</span>
						<UserRoleIcon :role="details?.role" class="smart-clickable:allow-pointer-events" />
					</div>
					<span v-if="details?.bio" class="line-clamp-2 text-[13px] leading-snug text-secondary">{{
						details.bio
					}}</span>
					<span v-if="details" class="truncate text-[13px] text-secondary">
						{{ formatMessage(messages.joined, { time: formatRelativeTime(details.created) }) }}
					</span>
				</div>
				<div v-if="stats" class="flex shrink-0 flex-col items-end gap-2 text-sm">
					<div
						v-tooltip="formatMessage(messages.projects, { count: stats.projects })"
						class="flex items-center gap-2 smart-clickable:allow-pointer-events"
					>
						<BoxIcon class="size-5 shrink-0" aria-hidden="true" />
						<span class="font-medium">{{ formatCompactNumber(stats.projects) }}</span>
					</div>
					<div
						v-if="stats.projects > 0"
						v-tooltip="formatMessage(commonMessages.projectDownloads, { count: stats.downloads })"
						class="flex items-center gap-2 smart-clickable:allow-pointer-events"
					>
						<DownloadIcon class="size-5 shrink-0" aria-hidden="true" />
						<span class="font-medium">{{ formatCompactNumber(stats.downloads) }}</span>
					</div>
				</div>
			</div>
		</SmartClickable>
	</div>
</template>

<script setup lang="ts">
import { BoxIcon, DownloadIcon } from '@modrinth/assets'
import {
	Avatar,
	commonMessages,
	defineMessages,
	SmartClickable,
	useCompactNumber,
	useRelativeTime,
	UserRoleIcon,
	useVIntl,
} from '@modrinth/ui'
import { computed, onMounted, onUnmounted, shallowRef, useTemplateRef } from 'vue'

import {
	fetchUserStats,
	type UserDetails,
	type UserStats,
} from '../../../features/search/user-details'
import { type FoundUser, userPath } from '../../../features/search/useUserSearch'
import { modrinthUrl, openModrinth } from '../utils/tabs'

const props = defineProps<{
	user: FoundUser
	details?: UserDetails
	selected?: boolean
}>()

const { formatMessage } = useVIntl()
const { formatCompactNumber } = useCompactNumber()
const formatRelativeTime = useRelativeTime()

const messages = defineMessages({
	joined: {
		id: 'popup.user.joined',
		defaultMessage: 'Joined {time}',
	},
	projects: {
		id: 'popup.user.projects',
		defaultMessage: '{count, number} {count, plural, one {project} other {projects}}',
	},
})

const path = computed(() => userPath(props.user))

const root = useTemplateRef<HTMLElement>('root')
const stats = shallowRef<UserStats>()
const unmounted = new AbortController()

async function loadStats() {
	try {
		stats.value = await fetchUserStats(props.user.id, unmounted.signal)
	} catch (err) {
		if (unmounted.signal.aborted) return
		console.error('[Modrinth Extras] Failed to load user stats:', err)
	}
}

// Each card needs its own request, so only the ones scrolled into view send it
const observer = new IntersectionObserver((entries) => {
	if (!entries.some((entry) => entry.isIntersecting)) return
	observer.disconnect()
	void loadStats()
})

onMounted(() => {
	if (root.value) observer.observe(root.value)
})

onUnmounted(() => {
	observer.disconnect()
	unmounted.abort()
})
</script>
