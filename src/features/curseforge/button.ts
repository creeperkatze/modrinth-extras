import { type App, createApp } from 'vue'

import ModrinthButton from '../../components/curseforge/ModrinthButton.vue'
import { installI18n } from '../../core/i18n/i18n'
import { installErrorReporting } from '../../core/telemetry'
import { EXTERNAL_UI_CLASS } from './constants'
import { injectStyles } from './styles'

const TARGETS = {
	sidebar: {
		selector: '.project-details-box .preview-actions-group > .project-download-wrapper',
		position: 'after',
		legacy: false,
	},
	floating: {
		selector: '.floating-header .preview-actions-group > .project-download-wrapper',
		position: 'before',
		legacy: false,
	},
	legacy: {
		selector: '.px-1:has(> a[data-project-id][href$="/download"])',
		position: 'before',
		legacy: true,
	},
} as const

type Placement = keyof typeof TARGETS

const mounted = new Map<Placement, { container: HTMLElement; app: App }>()
let style: HTMLStyleElement | null = null
let observer: MutationObserver | null = null
let projectUrl = ''

function unmountButton(placement: Placement) {
	const current = mounted.get(placement)
	if (!current) return
	current.app.unmount()
	current.container.remove()
	mounted.delete(placement)
}

export function hideModrinthButton() {
	observer?.disconnect()
	observer = null
	for (const placement of mounted.keys()) unmountButton(placement)
	style?.remove()
	style = null
}

function mountButton(placement: Placement) {
	if (mounted.get(placement)?.container.isConnected) return
	unmountButton(placement)
	const target = TARGETS[placement]
	const download = document.querySelector(target.selector)
	if (!download) return

	const el = document.createElement('div')
	el.id = `modrinth-extras-curseforge-integration-${placement}`
	let mountPoint = el
	if (target.legacy) {
		el.className = `px-1 ${EXTERNAL_UI_CLASS}`
	} else {
		el.className = `project-download-wrapper ${EXTERNAL_UI_CLASS}`
		mountPoint = document.createElement('div')
		mountPoint.className = 'split-button'
		el.appendChild(mountPoint)
	}

	const vueApp = createApp(ModrinthButton, { url: projectUrl, legacy: target.legacy })
	installErrorReporting(vueApp)
	installI18n(vueApp)
	if (target.position === 'before') download.before(el)
	else download.after(el)
	vueApp.mount(mountPoint)
	mounted.set(placement, { container: el, app: vueApp })
}

function mountButtons() {
	for (const placement of Object.keys(TARGETS) as Placement[]) mountButton(placement)
}

export function showModrinthButton(url: string) {
	hideModrinthButton()
	projectUrl = url
	style = injectStyles()
	observer = new MutationObserver(mountButtons)
	observer.observe(document.body, { childList: true, subtree: true })
	mountButtons()
}
