import SnowHat from '../../components/header/SnowHat.vue'
import ErrorNotice from '../../components/site/ErrorNotice.vue'
import FooterBadge from '../../components/site/FooterBadge.vue'
import Snowfall from '../../components/site/Snowfall.vue'
import UpdateNotice from '../../components/site/UpdateNotice.vue'
import DashboardWrappedCard from '../../components/wrapped/DashboardWrappedCard.vue'
import WrappedBanner from '../../components/wrapped/WrappedBanner.vue'
import WrappedOverlay from '../../components/wrapped/WrappedOverlay.vue'
import { isSettingsStoreLoaded } from '../../core/settings-store'
import { createExtensionApp, createInjection, type SettingsGetter } from '../injection'

function getErrorStatusCode(errorBox: Element): number | null {
	const details = errorBox.querySelector<HTMLElement>('.error-box__details')
	const statusText = details?.querySelector('p')?.textContent?.trim() ?? ''
	const statusCode = Number(statusText.match(/^Error\s+(\d+)$/)?.[1])
	return Number.isFinite(statusCode) ? statusCode : null
}

function shouldShowErrorNotice(errorBox: Element): boolean {
	const statusCode = getErrorStatusCode(errorBox)
	if (statusCode === null) return false
	return statusCode === 1000 || statusCode >= 500
}

export function siteInjections(settings: SettingsGetter) {
	const errorNotice = createInjection({
		id: 'modrinth-extras-error-notice',
		isEnabled: () => true,
		persistent: false,
		attach(container) {
			const errorBox = document.querySelector('.error-box')
			if (!errorBox) return false
			if (!shouldShowErrorNotice(errorBox)) return false

			errorBox.appendChild(container)
			return true
		},
		createApp: () => createExtensionApp(ErrorNotice),
	})

	const footerBadge = createInjection({
		id: 'modrinth-extras-footer-badge',
		isEnabled: () => true,
		persistent: true,
		attach(container) {
			const link = document.querySelector<HTMLAnchorElement>(
				'footer a[href="https://github.com/modrinth/code"]',
			)
			if (!link) return false

			const flexCol = link.closest('.flex.flex-wrap.justify-center.gap-3')
			if (!flexCol) return false

			container.style.display = 'flex'
			container.style.flexDirection = 'column'
			container.style.width = '100%'
			flexCol.appendChild(container)
			return true
		},
		createApp: () => createExtensionApp(FooterBadge),
	})

	// Always mounted to listen for the easter egg, it only draws while snow is on
	const snowfall = createInjection({
		id: 'modrinth-extras-snowfall',
		isEnabled: () => true,
		persistent: true,
		attach(container) {
			document.body.appendChild(container)
			return true
		},
		createApp: () => createExtensionApp(Snowfall),
	})

	// Worn by the big logo on the homepage, mounts once settings load like the header hat
	const homeSnowHat = createInjection({
		id: 'modrinth-extras-home-snow-hat',
		isEnabled: isSettingsStoreLoaded,
		persistent: false,
		attach(container) {
			const icon = document.querySelector<SVGElement>('.landing-hero > .modrinth-icon')
			if (!icon) return false

			// A zero size anchor at the icon's top center keeps the hat on it at every breakpoint
			container.style.position = 'relative'
			container.style.alignSelf = 'center'
			container.style.width = '0'
			container.style.height = '0'
			container.style.zIndex = '1'
			container.style.pointerEvents = 'none'
			icon.before(container)
			return true
		},
		createApp: () => createExtensionApp(SnowHat, { size: 150, offset: { left: -112, top: -90 } }),
	})

	// Sits below Modrinth's own banners above the header, like one of them
	const updateNotice = createInjection({
		id: 'modrinth-extras-update-notice',
		isEnabled: () => isSettingsStoreLoaded() && settings().updateNotice.enabled,
		persistent: true,
		attach(container) {
			const header = document.querySelector('.layout > header')
			if (!header) return false

			header.before(container)
			return true
		},
		createApp: () => createExtensionApp(UpdateNotice),
	})

	const wrappedEnabled = () => isSettingsStoreLoaded() && settings().wrapped.enabled

	// Above the header like the update notice, so creators find Wrapped from any page
	const wrappedBanner = createInjection({
		id: 'modrinth-extras-wrapped-banner',
		isEnabled: wrappedEnabled,
		persistent: true,
		attach(container) {
			const header = document.querySelector('.layout > header')
			if (!header) return false

			header.before(container)
			return true
		},
		createApp: () => createExtensionApp(WrappedBanner),
	})

	// Above the project list, where creators already look at their projects
	const wrappedCard = createInjection({
		id: 'modrinth-extras-wrapped-card',
		isEnabled: wrappedEnabled,
		persistent: false,
		attach(container) {
			if (window.location.pathname !== '/dashboard/projects') return false
			const content = document.querySelector('.normal-page__content')
			if (!content) return false

			content.prepend(container)
			return true
		},
		createApp: () => createExtensionApp(DashboardWrappedCard),
	})

	const wrappedOverlay = createInjection({
		id: 'modrinth-extras-wrapped-overlay',
		isEnabled: wrappedEnabled,
		persistent: true,
		attach(container) {
			document.body.appendChild(container)
			return true
		},
		createApp: () => createExtensionApp(WrappedOverlay),
	})

	return [
		errorNotice,
		footerBadge,
		snowfall,
		homeSnowHat,
		updateNotice,
		wrappedBanner,
		wrappedCard,
		wrappedOverlay,
	]
}
