import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from 'tailwindcss'
import type { Plugin } from 'vite'
import svgLoader from 'vite-svg-loader'
import { defineConfig } from 'wxt'

import { CURSEFORGE_ORIGINS } from './src/features/curseforge/constants'

const { version } = createRequire(import.meta.url)('./package.json')

const IMAGE_FILE = /\.(png|webp|jpe?g|gif|avif|svg)$/i

// Vite emits imported images even if the code using them is tree-shaken
function dropUnusedImages(): Plugin {
	return {
		name: 'modrinth-extras:drop-unused-images',
		apply: 'build',
		enforce: 'post',
		generateBundle(_, bundle) {
			const outputs = Object.values(bundle).flatMap((file) =>
				file.type === 'chunk' ? [file.code] : typeof file.source === 'string' ? [file.source] : [],
			)
			for (const [fileName, file] of Object.entries(bundle)) {
				if (file.type !== 'asset' || !IMAGE_FILE.test(fileName)) continue
				const name = path.basename(fileName)
				if (!outputs.some((output) => output.includes(name))) delete bundle[fileName]
			}
		},
	}
}

// Warnings about dependencies and the Modrinth packages can't be fixed here
function isDependencyWarning(warning: { id?: string; message: string }): boolean {
	const source = (warning.id ?? warning.message).replaceAll('\\', '/')
	return source.includes('node_modules/') || source.includes('modrinth/packages/')
}

export default defineConfig({
	srcDir: 'src',
	publicDir: 'src/public',
	outDir: '.output',
	modules: ['@wxt-dev/module-vue'],
	alias: { '#ui': fileURLToPath(new URL('./modrinth/packages/ui/src', import.meta.url)) },
	manifest: ({ browser, manifestVersion }) => ({
		name: '__MSG_extName__',
		description: '__MSG_extDescription__',
		default_locale: 'en_US',
		version,
		icons: {
			16: '/icon-16.png',
			32: '/icon-32.png',
			48: '/icon-48.png',
			128: '/icon-128.png',
		},
		permissions: ['cookies', 'storage', 'alarms', 'activeTab', 'scripting'],
		// MV2 takes optional origins in optional_permissions
		optional_permissions: [
			// Safari has no notifications API
			...(browser === 'safari' ? [] : ['notifications']),
			...(manifestVersion === 2 ? CURSEFORGE_ORIGINS : []),
		],
		optional_host_permissions: CURSEFORGE_ORIGINS,
		host_permissions: ['https://modrinth.com/*', 'https://api.modrinth.com/*'],
		// The Wrapped music, fetched by the content script only when Wrapped opens
		web_accessible_resources:
			manifestVersion === 2
				? ['audio/*', 'data/*']
				: [{ resources: ['audio/*', 'data/*'], matches: ['https://modrinth.com/*'] }],

		browser_specific_settings: {
			// MAIN world content scripts need Safari 18
			safari: { strict_min_version: '18.0' },
			gecko: {
				id: 'contact@creeperkatze.de',
				data_collection_permissions: {
					required: ['none'],
					optional: ['technicalAndInteraction'],
				},
			},
		},
	}),
	zip: {
		artifactTemplate: 'modrinth-extras-{{version}}-{{browser}}.zip',
		sourcesTemplate: 'modrinth-extras-{{version}}-sources.zip',
	},
	vite: () => ({
		define: {
			'import.meta.env.MOCK_HOSTING': JSON.stringify(!!process.env.MOCK_HOSTING),
			'import.meta.env.MOCK_NOTIFICATIONS': JSON.stringify(!!process.env.MOCK_NOTIFICATIONS),
			'import.meta.env.MOCK_ORGANIZATIONS': JSON.stringify(process.env.MOCK_ORGANIZATIONS ?? ''),
		},
		plugins: [
			svgLoader({
				svgoConfig: {
					plugins: [
						{
							name: 'preset-default',
							params: {
								overrides: {
									removeViewBox: false,
									cleanupIds: false,
								},
							},
						},
					],
				},
			}),
			dropUnusedImages(),
		],
		css: { postcss: { plugins: [tailwindcss()] } },
		build: {
			// Extension files load from disk, so big chunks cost nothing
			chunkSizeWarningLimit: 4096,
			rolldownOptions: {
				checks: { pluginTimings: false },
				onwarn(warning, warn) {
					if (!isDependencyWarning(warning)) warn(warning)
				},
			},
		},
		resolve: {
			alias: {
				'@stripe/stripe-js/pure': fileURLToPath(
					new URL('./src/mocks/stripe-js.ts', import.meta.url),
				),
				'@intercom/messenger-js-sdk': fileURLToPath(
					new URL('./src/mocks/intercom.ts', import.meta.url),
				),
				'./language-settings-coverage.generated': fileURLToPath(
					new URL('./src/mocks/language-settings-coverage.ts', import.meta.url),
				),
			},
		},
	}),
})
