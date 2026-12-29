<template>
	<Button size="xl" type="colored" color="brand" @click="modal?.open()">
		<SpinnerIcon v-if="modal?.downloading" class="animate-spin" aria-hidden="true" />
		<DownloadIcon v-else aria-hidden="true" />
		{{
			formatMessage(
				messages[
					modal?.downloading ? 'collectionDownload.buttonDownloading' : 'collectionDownload.button'
				],
			)
		}}
	</Button>
	<CollectionDownloadModal
		ref="modal"
		:collection-id="collectionId"
		:collection-name="collectionName"
	/>
</template>

<script setup lang="ts">
import { DownloadIcon, SpinnerIcon } from '@modrinth/assets'
import { Button, defineMessages, useVIntl } from '@modrinth/ui'
import { useTemplateRef } from 'vue'

import CollectionDownloadModal from './CollectionDownloadModal.vue'

defineProps<{
	collectionId: string
	collectionName: string
}>()

const { formatMessage } = useVIntl()

const messages = defineMessages({
	'collectionDownload.button': { id: 'collectionDownload.button', defaultMessage: 'Download' },
	'collectionDownload.buttonDownloading': {
		id: 'collectionDownload.buttonDownloading',
		defaultMessage: 'Downloading…',
	},
})

const modal = useTemplateRef<InstanceType<typeof CollectionDownloadModal>>('modal')
</script>
