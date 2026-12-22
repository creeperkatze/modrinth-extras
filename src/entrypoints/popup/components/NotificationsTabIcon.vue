<template>
	<div class="relative">
		<BellIcon class="size-5" aria-hidden="true" />
		<div
			v-if="unreadCount > 0"
			class="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-inverted"
		>
			{{ unreadCount }}
		</div>
	</div>
</template>

<script setup lang="ts">
import { BellIcon } from '@modrinth/assets'
import { computed, onMounted } from 'vue'

import { useNotifications } from '../../../features/notifications/actions'
import { account } from '../state/account'

const { unread, refresh } = useNotifications(() => account.value?.id)

const unreadCount = computed(() => unread.value?.length ?? 0)

// The background doesn't poll when its badge and desktop notifications are off
const REFRESH_MAX_AGE = 30_000

onMounted(() => refresh(REFRESH_MAX_AGE))
</script>
