<template>
	<div class="relative h-full">
		<img
			:src="cubeUrl"
			alt=""
			aria-hidden="true"
			class="wrapped-pop pointer-events-none absolute -right-24 top-1/2 w-[30rem] max-w-none -translate-y-1/2 select-none md:-right-16 md:w-[38rem]"
		/>
		<div class="relative flex h-full max-w-lg flex-col justify-center gap-5">
			<div class="wrapped-rise flex items-center gap-4">
				<Avatar
					:src="avatarUrl"
					:alt="username"
					size="4.5rem"
					circle
					class="shrink-0 ring-4 ring-brand"
				/>
				<div class="flex min-w-0 flex-col">
					<span class="text-sm font-semibold uppercase tracking-wide text-secondary">
						{{ formatMessage(messages.greeting) }}
					</span>
					<span class="truncate text-2xl font-bold text-contrast">{{ username }}</span>
				</div>
			</div>
			<span
				class="wrapped-rise text-5xl font-extrabold leading-none text-contrast md:text-7xl"
				style="animation-delay: 150ms"
			>
				{{ formatMessage(messages.heading) }}
				<span class="text-brand">{{ year }}</span>
			</span>
			<span class="wrapped-rise text-lg text-secondary md:text-xl" style="animation-delay: 300ms">
				{{ formatMessage(messages.description, { year }) }}
			</span>
		</div>
	</div>
</template>

<script setup lang="ts">
import { Avatar, defineMessages, useVIntl } from '@modrinth/ui'

import { mazeCubeUrl } from '../../../features/wrapped/format'

defineProps<{ username: string; avatarUrl: string | null; year: number }>()

const { formatMessage } = useVIntl()

const messages = defineMessages({
	greeting: { id: 'wrapped.intro.greeting', defaultMessage: 'Welcome back' },
	heading: { id: 'wrapped.intro.heading', defaultMessage: 'Wrapped' },
	description: {
		id: 'wrapped.intro.description',
		defaultMessage: "Let's look back at everything your projects did in {year}.",
	},
})

const cubeUrl = mazeCubeUrl()
</script>
