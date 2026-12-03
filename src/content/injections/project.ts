import ActivitySparkline from '../../components/project/ActivitySparkline.vue'
import CompareVersionsButton from '../../components/project/CompareVersionsButton.vue'
import CompareVersionsLink from '../../components/project/CompareVersionsLink.vue'
import GalleryBackground from '../../components/project/GalleryBackground.vue'
import MonetizationBadge from '../../components/project/MonetizationBadge.vue'
import ReviewEstimate from '../../components/project/ReviewEstimate.vue'
import ProjectReviews from '../../components/project/reviews/ProjectReviews.vue'
import TranslateDescription from '../../components/project/TranslateDescription.vue'
import { isTranslationSupported } from '../../features/translation/translator'
import {
	createDynamicInjection,
	createExtensionApp,
	createInjection,
	type SettingsGetter,
} from '../injection'
import { PROJECT_TYPE_PATTERN } from '../page'

const VERSION_PAGE_PATTERN =
	/^\/(mod|plugin|datapack|shader|resourcepack|modpack)\/([^/?#]+)\/version\/([^/?#]+)/

const MODERATION_PAGE_PATTERN =
	/^\/(mod|plugin|datapack|shader|resourcepack|modpack|map)\/([^/?#]+)\/moderation\/?$/

function linkedVersion(target: HTMLElement): { projectSlug: string; version: string } | null {
	const href = target.querySelector<HTMLAnchorElement>('a[href*="/version/"]')?.getAttribute('href')
	const [, , projectSlug, version] =
		new URL(href ?? '/', window.location.origin).pathname.match(VERSION_PAGE_PATTERN) ?? []
	return projectSlug && version ? { projectSlug, version: decodeURI(version) } : null
}

function insertAfter(sibling: Element | null | undefined): HTMLElement | null {
	if (!sibling) return null
	const container = document.createElement('div')
	container.style.display = 'contents'
	sibling.after(container)
	return container
}

export function projectInjections(settings: SettingsGetter) {
	const activitySparkline = createInjection({
		id: 'modrinth-extras-activity-sparkline',
		isEnabled: () => settings().activitySparkline.enabled,
		persistent: false,
		projectScoped: true,
		attach(container) {
			const path = window.location.pathname
			if (!/^\/(mod|plugin|datapack|shader|resourcepack|modpack)\/[^/?#]+/.test(path)) return false
			const header = document.querySelector('.normal-page__header')
			if (!header) return false
			// Try the border div first (description/versions tabs), fall back to header itself (gallery tab)
			const target =
				header.querySelector<HTMLElement>('div.border-b.border-solid.border-divider') ??
				(header as HTMLElement)
			target.style.position = 'relative'
			target.style.isolation = 'isolate'
			container.style.display = 'contents'
			target.appendChild(container)
			return document.contains(container)
		},
		createApp() {
			const slug = window.location.pathname.match(
				/^\/(mod|plugin|datapack|shader|resourcepack|modpack)\/([^/]+)/,
			)?.[2]
			return createExtensionApp(ActivitySparkline, { projectSlug: slug ?? '' })
		},
	})

	const galleryBackground = createInjection({
		id: 'modrinth-extras-gallery-background',
		isEnabled: () => settings().galleryBackground.enabled,
		persistent: false,
		projectScoped: true,
		attach(container) {
			const path = window.location.pathname
			if (!/^\/(mod|plugin|datapack|shader|resourcepack|modpack|server)\/[^/?#]+/.test(path))
				return false
			const header = document.querySelector('.normal-page__header')
			if (!header) return false
			const page = header.parentElement
			if (!page) return false
			container.style.display = 'contents'
			page.insertBefore(container, page.firstChild)
			return true
		},
		createApp() {
			const slug = window.location.pathname.match(
				/^\/(mod|plugin|datapack|shader|resourcepack|modpack|server)\/([^/]+)/,
			)?.[2]
			return createExtensionApp(GalleryBackground, { projectSlug: slug ?? '' })
		},
	})

	const monetizationBadge = createInjection({
		id: 'modrinth-extras-monetization-badge',
		isEnabled: () => settings().monetizationBadge.enabled,
		persistent: false,
		projectScoped: true,
		attach(container) {
			const path = window.location.pathname
			if (!/^\/(mod|plugin|datapack|shader|resourcepack|modpack)\/[^/?#]+/.test(path)) return false
			const list = document.querySelector<HTMLElement>(
				'.normal-page__sidebar [class*="[&>div>svg]:shrink-0"]',
			)
			if (!list) return false
			container.style.display = 'contents'
			list.appendChild(container)
			return document.contains(container)
		},
		createApp() {
			const slug = window.location.pathname.match(
				/^\/(mod|plugin|datapack|shader|resourcepack|modpack|server)\/([^/]+)/,
			)?.[2]
			return createExtensionApp(MonetizationBadge, { projectSlug: slug ?? '' })
		},
	})

	const translateDescription = createInjection({
		id: 'modrinth-extras-translate-description',
		isEnabled: () => settings().translateDescription.enabled && isTranslationSupported(),
		persistent: false,
		projectScoped: true,
		scopeKey: () => window.location.pathname,
		attach(container) {
			const path = window.location.pathname
			if (!/^\/(mod|plugin|datapack|shader|resourcepack|modpack|server)\/[^/?#]+\/?$/.test(path))
				return false
			const descriptionCard = document.querySelector<HTMLElement>('.normal-page__content .card')
			if (!descriptionCard) return false
			container.style.display = 'contents'
			descriptionCard.parentElement?.insertBefore(container, descriptionCard)
			return document.contains(container)
		},
		createApp() {
			const slug = window.location.pathname.match(
				/^\/(mod|plugin|datapack|shader|resourcepack|modpack|server)\/([^/]+)/,
			)?.[2]
			return createExtensionApp(TranslateDescription, { projectSlug: slug ?? '' })
		},
	})

	const projectReviews = createInjection({
		id: 'modrinth-extras-project-reviews',
		isEnabled: () =>
			settings().reviews.enabled &&
			(settings().reviews.moddex || settings().reviews.curseforge || settings().reviews.spigot),
		persistent: false,
		projectScoped: true,
		attach(container) {
			if (!PROJECT_TYPE_PATTERN.test(window.location.pathname)) return false
			const nav = document.querySelector<HTMLElement>('.normal-page__content > div > nav')
			if (!nav) return false
			container.style.display = 'contents'
			nav.appendChild(container)
			return document.contains(container)
		},
		createApp() {
			const [, , slug] = window.location.pathname.match(PROJECT_TYPE_PATTERN) ?? []
			return createExtensionApp(ProjectReviews, { projectSlug: slug ?? '' })
		},
	})

	const reviewEstimate = createInjection({
		id: 'modrinth-extras-review-estimate',
		isEnabled: () => settings().reviewEstimate.enabled,
		persistent: false,
		projectScoped: true,
		scopeKey: () => window.location.pathname,
		attach(container) {
			if (!MODERATION_PAGE_PATTERN.test(window.location.pathname)) return false
			const admonitions = document.querySelectorAll<HTMLElement>(
				'.normal-page__content > .grid.rounded-2xl.border-solid',
			)
			const last = admonitions[admonitions.length - 1]
			if (!last) return false
			container.style.display = 'contents'
			last.after(container)
			return document.contains(container)
		},
		createApp() {
			const [, type, slug] = window.location.pathname.match(MODERATION_PAGE_PATTERN) ?? []
			return createExtensionApp(ReviewEstimate, {
				projectSlug: slug ?? '',
				projectType: type ?? '',
			})
		},
	})

	const compareVersions = createInjection({
		id: 'modrinth-extras-compare-versions',
		isEnabled: () => settings().compareVersions.enabled,
		persistent: false,
		projectScoped: true,
		scopeKey: () => window.location.pathname.match(VERSION_PAGE_PATTERN)?.[3] ?? '',
		attach(container) {
			if (!VERSION_PAGE_PATTERN.test(window.location.pathname)) return false
			const actions = document.querySelector<HTMLElement>(
				'.normal-page__content .flex.flex-wrap.gap-4.justify-between.items-center > .flex.gap-2.flex-wrap.items-center',
			)
			const download = actions?.firstElementChild
			if (!download) return false
			container.style.display = 'contents'
			download.after(container)
			return document.contains(container)
		},
		createApp() {
			const [, , slug, version] = window.location.pathname.match(VERSION_PAGE_PATTERN) ?? []
			return createExtensionApp(CompareVersionsButton, {
				projectSlug: slug ?? '',
				version: decodeURI(version ?? ''),
			})
		},
	})

	const compareVersionRows = createDynamicInjection({
		persistent: false,
		isEnabled: () => settings().compareVersions.enabled,
		targets: 'tr.version-row-link',
		attach(row) {
			if (!linkedVersion(row)) return null
			const actions = row.querySelector<HTMLElement>('[data-no-row-click].justify-end')
			// Right-aligned so rows without a compare button still line up
			if (actions) actions.style.marginLeft = 'auto'
			return insertAfter(actions?.firstElementChild)
		},
		createApp: (row) => createExtensionApp(CompareVersionsLink, { ...linkedVersion(row) }),
	})

	const compareChangelogEntries = createDynamicInjection({
		persistent: false,
		isEnabled: () => settings().compareVersions.enabled,
		targets: '.changelog-item',
		attach(entry) {
			if (!linkedVersion(entry)) return null
			return insertAfter(entry.querySelector('.version-header > .ml-auto'))
		},
		createApp: (entry) => createExtensionApp(CompareVersionsLink, { ...linkedVersion(entry) }),
	})

	return [
		activitySparkline,
		galleryBackground,
		monetizationBadge,
		translateDescription,
		projectReviews,
		reviewEstimate,
		compareVersions,
		compareVersionRows,
		compareChangelogEntries,
	]
}
