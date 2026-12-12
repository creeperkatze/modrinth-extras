<template>
	<StatSlide
		v-if="revealed"
		:eyebrow="formatMessage(messages.eyebrow)"
		:value="stats.revenue"
		:format="(value) => formatMoney(value)"
		:caption="formatMessage(messages.caption)"
	>
		<div class="flex flex-col gap-4">
			<div
				v-for="(fact, index) in facts"
				:key="fact.id"
				class="wrapped-rise flex items-center gap-4"
				:style="{ animationDelay: `${450 + index * 150}ms` }"
			>
				<div
					class="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-highlight text-brand"
				>
					<component :is="fact.icon" class="size-6" aria-hidden="true" />
				</div>
				<div class="flex min-w-0 flex-col">
					<span class="text-2xl font-extrabold text-contrast">{{ fact.value }}</span>
					<span class="text-secondary">{{ fact.label }}</span>
				</div>
			</div>
		</div>
	</StatSlide>
	<SlideLayout v-else>
		<span class="wrapped-rise text-lg font-semibold text-brand md:text-xl">
			{{ formatMessage(messages.eyebrow) }}
		</span>
		<div class="wrapped-rise" style="animation-delay: 150ms">
			<Button type="colored" color="brand" size="lg" @click="revealed = true">
				<EyeIcon aria-hidden="true" />
				{{ formatMessage(messages.reveal) }}
			</Button>
		</div>
	</SlideLayout>
</template>

<script setup lang="ts">
import {
	BlocksIcon,
	CloudIcon,
	CoffeeIcon,
	CpuIcon,
	EyeIcon,
	KeyboardIcon,
	MonitorIcon,
} from '@modrinth/assets'
import {
	Button,
	defineMessages,
	type MessageDescriptor,
	useFormatMoney,
	useFormatNumber,
	useVIntl,
} from '@modrinth/ui'
import { type Component, computed, ref } from 'vue'

import type { WrappedStats } from '../../../features/wrapped/stats'
import SlideLayout from './SlideLayout.vue'
import StatSlide from './StatSlide.vue'

const props = defineProps<{ stats: WrappedStats }>()

const { formatMessage } = useVIntl()
const formatMoney = useFormatMoney()
const formatNumber = useFormatNumber()

const messages = defineMessages({
	eyebrow: { id: 'wrapped.revenue.eyebrow', defaultMessage: 'Your projects earned' },
	caption: { id: 'wrapped.revenue.caption', defaultMessage: 'from ads on your project pages.' },
	reveal: { id: 'wrapped.revenue.reveal', defaultMessage: 'Show my revenue' },
	coffee: {
		id: 'wrapped.revenue.coffee',
		defaultMessage:
			'{count, plural, one {cup of coffee to fuel the next update} other {cups of coffee to fuel the next update}}',
	},
	realms: {
		id: 'wrapped.revenue.realms',
		defaultMessage:
			'{count, plural, one {month of Minecraft Realms} other {months of Minecraft Realms}}',
	},
	minecraft: {
		id: 'wrapped.revenue.minecraft',
		defaultMessage:
			'{count, plural, one {copy of Minecraft for a friend} other {copies of Minecraft for your friends}}',
	},
	keyboard: {
		id: 'wrapped.revenue.keyboard',
		defaultMessage:
			'{count, plural, one {very clicky mechanical keyboard} other {very clicky mechanical keyboards}}',
	},
	pc: {
		id: 'wrapped.revenue.pc',
		defaultMessage:
			'{count, plural, one {gaming PC to test your mods on} other {gaming PCs to test your mods on}}',
	},
	gpu: {
		id: 'wrapped.revenue.gpu',
		defaultMessage:
			'{count, plural, one {top end graphics card for your shaders} other {top end graphics cards for your shaders}}',
	},
	coffeeShare: {
		id: 'wrapped.revenue.coffeeShare',
		defaultMessage: 'of a cup of coffee. Every sip counts.',
	},
})

// Creators may be streaming, so the amount waits for a click on every visit
const revealed = ref(false)

// Rough US prices, close enough for a laugh
const PURCHASES: { id: string; icon: Component; price: number; message: MessageDescriptor }[] = [
	{ id: 'coffee', icon: CoffeeIcon, price: 4.5, message: messages.coffee },
	{ id: 'realms', icon: CloudIcon, price: 7.99, message: messages.realms },
	{ id: 'minecraft', icon: BlocksIcon, price: 29.99, message: messages.minecraft },
	{ id: 'keyboard', icon: KeyboardIcon, price: 150, message: messages.keyboard },
	{ id: 'pc', icon: MonitorIcon, price: 1500, message: messages.pc },
	{ id: 'gpu', icon: CpuIcon, price: 2000, message: messages.gpu },
]

interface Fact {
	id: string
	icon: Component
	value: string
	label: string
}

// The priciest thing you can afford, Minecraft, and a big pile of the cheapest
const facts = computed<Fact[]>(() => {
	const { revenue } = props.stats
	const affordable = PURCHASES.filter(({ price }) => revenue >= price)
	if (!affordable.length) {
		return [
			{
				id: 'coffee',
				icon: CoffeeIcon,
				value: `${Math.max(1, Math.round((revenue / PURCHASES[0]!.price) * 100))}%`,
				label: formatMessage(messages.coffeeShare),
			},
		]
	}
	const picks = new Set([
		affordable[affordable.length - 1]!,
		...affordable.filter(({ id }) => id === 'minecraft'),
		affordable[0]!,
	])
	for (const purchase of [...affordable].reverse()) {
		if (picks.size >= 3) break
		picks.add(purchase)
	}
	return [...picks]
		.sort((a, b) => b.price - a.price)
		.map(({ id, icon, price, message }) => {
			const count = Math.floor(revenue / price)
			return { id, icon, value: formatNumber(count), label: formatMessage(message, { count }) }
		})
})
</script>
