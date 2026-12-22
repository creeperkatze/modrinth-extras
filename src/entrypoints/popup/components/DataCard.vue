<template>
	<SettingCard
		:icon="DatabaseIcon"
		:title="formatMessage(messages['popup.data.title'])"
		:description="formatMessage(messages['popup.data.description'])"
	>
		<div class="flex flex-col gap-3 border-t border-surface-4 bg-surface-2 p-3 text-sm">
			<div class="flex items-center justify-between gap-4">
				<span class="font-medium text-contrast">{{
					formatMessage(messages['popup.data.exportLabel'])
				}}</span>
				<Button size="sm" @click="download">
					<DownloadIcon aria-hidden="true" />
					{{ formatMessage(messages['popup.data.export']) }}
				</Button>
			</div>
			<div class="flex items-center justify-between gap-4">
				<span class="font-medium text-contrast">{{
					formatMessage(messages['popup.data.importLabel'])
				}}</span>
				<Button size="sm" @click="fileInput?.click()">
					<UploadIcon aria-hidden="true" />
					{{ formatMessage(messages['popup.data.import']) }}
				</Button>
			</div>
			<div class="flex items-center justify-between gap-4">
				<span class="font-medium text-contrast">{{
					formatMessage(messages['popup.data.resetLabel'])
				}}</span>
				<Button size="sm" type="colored" color="red" @click="resetModal?.show()">
					<RotateCounterClockwiseIcon aria-hidden="true" />
					{{ formatMessage(messages['popup.resetSettings.button']) }}
				</Button>
			</div>
			<p v-if="error" role="alert" class="m-0 text-red">{{ error }}</p>
			<input
				ref="fileInput"
				type="file"
				accept=".json,application/json"
				class="hidden"
				@change="readFile"
			/>
		</div>
	</SettingCard>

	<NewModal
		ref="importModal"
		max-width="360px"
		:header="formatMessage(messages['popup.data.importTitle'])"
	>
		<div class="flex flex-col gap-4">
			<p class="m-0">{{ formatMessage(messages['popup.data.importMessage']) }}</p>
			<div class="flex justify-end gap-2">
				<Button @click="importModal?.hide()">
					<XIcon aria-hidden="true" />
					{{ formatMessage(messages['popup.resetSettings.cancel']) }}
				</Button>
				<Button type="colored" color="brand" @click="confirmImport">
					<UploadIcon aria-hidden="true" />
					{{ formatMessage(messages['popup.data.import']) }}
				</Button>
			</div>
		</div>
	</NewModal>

	<NewModal
		ref="resetModal"
		danger
		max-width="360px"
		:header="formatMessage(messages['popup.resetSettings.confirmTitle'])"
	>
		<div class="flex flex-col gap-4">
			<p class="m-0">{{ formatMessage(messages['popup.resetSettings.confirmMessage']) }}</p>
			<div class="flex justify-end gap-2">
				<Button @click="resetModal?.hide()">
					<XIcon aria-hidden="true" />
					{{ formatMessage(messages['popup.resetSettings.cancel']) }}
				</Button>
				<Button type="colored" color="red" @click="confirmReset">
					<RotateCounterClockwiseIcon aria-hidden="true" />
					{{ formatMessage(messages['popup.resetSettings.button']) }}
				</Button>
			</div>
		</div>
	</NewModal>
</template>

<script setup lang="ts">
import {
	DatabaseIcon,
	DownloadIcon,
	RotateCounterClockwiseIcon,
	UploadIcon,
	XIcon,
} from '@modrinth/assets'
import { Button, defineMessages, NewModal, useVIntl } from '@modrinth/ui'
import { ref, useTemplateRef } from 'vue'

import { type Backup, exportBackup, importBackup } from '../../../features/backup/backup'
import { quickActionProfiles } from '../../../features/quick-actions/profiles'
import { themeLibrary } from '../../../features/themes/library'
import { saveBlob } from '../../../utils/dom'
import { applyBackup, resetSettings, settings } from '../state/settings'
import SettingCard from './SettingCard.vue'

const { formatMessage } = useVIntl()

const messages = defineMessages({
	'popup.data.title': {
		id: 'popup.data.title',
		defaultMessage: 'Data',
	},
	'popup.data.description': {
		id: 'popup.data.description',
		defaultMessage: 'Export, import or reset your settings, custom themes and profiles.',
	},
	'popup.data.export': {
		id: 'popup.data.export',
		defaultMessage: 'Export',
	},
	'popup.data.import': {
		id: 'popup.data.import',
		defaultMessage: 'Import',
	},
	'popup.data.exportLabel': {
		id: 'popup.data.exportLabel',
		defaultMessage: 'Export settings',
	},
	'popup.data.importLabel': {
		id: 'popup.data.importLabel',
		defaultMessage: 'Import settings',
	},
	'popup.data.resetLabel': {
		id: 'popup.data.resetLabel',
		defaultMessage: 'Reset settings',
	},
	'popup.data.importTitle': {
		id: 'popup.data.importTitle',
		defaultMessage: 'Import settings?',
	},
	'popup.data.importMessage': {
		id: 'popup.data.importMessage',
		defaultMessage:
			'This replaces your current settings, custom themes and profiles. This cannot be undone.',
	},
	'popup.data.invalid': {
		id: 'popup.data.invalid',
		defaultMessage: 'This file does not contain Modrinth Extras settings.',
	},
	'popup.data.newer': {
		id: 'popup.data.newer',
		defaultMessage: 'This file is from a newer version. Update the extension first.',
	},
	'popup.data.failed': {
		id: 'popup.data.failed',
		defaultMessage: 'The settings could not be saved. Please try again.',
	},
	'popup.resetSettings.button': {
		id: 'popup.resetSettings.button',
		defaultMessage: 'Reset',
	},
	'popup.resetSettings.confirmTitle': {
		id: 'popup.resetSettings.confirmTitle',
		defaultMessage: 'Reset all settings?',
	},
	'popup.resetSettings.confirmMessage': {
		id: 'popup.resetSettings.confirmMessage',
		defaultMessage:
			'All settings go back to their defaults, including the language and sidebar layout, and your custom themes and quick action profiles are deleted. This cannot be undone.',
	},
	'popup.resetSettings.cancel': {
		id: 'popup.resetSettings.cancel',
		defaultMessage: 'Cancel',
	},
})

const fileInput = useTemplateRef<HTMLInputElement>('fileInput')
const importModal = useTemplateRef<InstanceType<typeof NewModal>>('importModal')
const resetModal = useTemplateRef<InstanceType<typeof NewModal>>('resetModal')

const error = ref('')
let pending: Backup | undefined

function download() {
	const contents = exportBackup({
		settings,
		themes: themeLibrary.state,
		profiles: quickActionProfiles.state,
	})
	saveBlob(new Blob([contents], { type: 'application/json' }), 'modrinth-extras-settings.json')
}

async function readFile(event: Event) {
	const input = event.target as HTMLInputElement
	const file = input.files?.[0]
	input.value = ''
	if (!file) return
	error.value = ''
	const result = importBackup(await file.text(), settings)
	if ('error' in result) {
		error.value = formatMessage(messages[`popup.data.${result.error}`])
		return
	}
	pending = result.backup
	importModal.value?.show()
}

async function confirmImport() {
	if (!pending) return
	importModal.value?.hide()
	try {
		await applyBackup(pending)
	} catch (err) {
		console.error('[Modrinth Extras] Failed to import settings:', err)
		error.value = formatMessage(messages['popup.data.failed'])
	}
}

function confirmReset() {
	resetModal.value?.hide()
	error.value = ''
	void resetSettings()
}
</script>
