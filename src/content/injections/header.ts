import NotificationsIndicator from '../../components/header/NotificationsIndicator.vue'
import QuickSearch from '../../components/header/QuickSearch.vue'
import SnowHat from '../../components/header/SnowHat.vue'
import { isSettingsStoreLoaded } from '../../core/settings-store'
import { createExtensionApp, createInjection, type SettingsGetter } from '../injection'

export function headerInjections(settings: SettingsGetter) {
	const notifications = createInjection({
		id: 'modrinth-extras-notifications',
		isEnabled: () => settings().notificationsIndicator.enabled,
		persistent: true,
		attach(container) {
			const header = document.querySelector('header')
			if (!header) return false

			const triggers = [...header.querySelectorAll<HTMLElement>('.btn-dropdown-animation')]
			const userTrigger = triggers.findLast((el) => !!el.querySelector('img')) ?? null
			if (!userTrigger) return false

			let childInFlex: HTMLElement = userTrigger
			let flexRow: HTMLElement | null = userTrigger.parentElement
			while (flexRow && flexRow !== header) {
				const { display } = window.getComputedStyle(flexRow)
				if (display === 'flex' || display === 'inline-flex') break
				childInFlex = flexRow
				flexRow = flexRow.parentElement as HTMLElement | null
			}
			if (!flexRow) return false

			container.style.display = 'flex'
			container.style.alignItems = 'center'
			flexRow.insertBefore(container, childInFlex)
			return true
		},
		createApp: () => createExtensionApp(NotificationsIndicator),
	})

	const quickSearch = createInjection({
		id: 'modrinth-extras-quick-search',
		isEnabled: () => settings().quickSearch.enabled,
		persistent: true,
		attach(container) {
			document.body.appendChild(container)
			return true
		},
		createApp: () => createExtensionApp(QuickSearch),
	})

	// Mounts once settings load so it only animates when the snow is toggled
	const headerSnowHat = createInjection({
		id: 'modrinth-extras-snow-hat',
		isEnabled: isSettingsStoreLoaded,
		persistent: true,
		attach(container) {
			const logo = document.querySelector<SVGElement>('header a[href="/"] svg')
			const wrapper = logo?.closest('a')?.parentElement
			if (!logo || !wrapper) return false

			const logoRect = logo.getBoundingClientRect()
			const wrapperRect = wrapper.getBoundingClientRect()
			wrapper.style.position = 'relative'
			container.style.position = 'absolute'
			container.style.zIndex = '1'
			// Sits on the round icon at the start of the logo, with the brim over its top
			container.style.left = `${logoRect.left - wrapperRect.left - 3}px`
			container.style.top = `${logoRect.top - wrapperRect.top - 18}px`
			container.style.pointerEvents = 'none'
			wrapper.appendChild(container)
			return true
		},
		createApp: () => createExtensionApp(SnowHat),
	})

	return [notifications, quickSearch, headerSnowHat]
}
