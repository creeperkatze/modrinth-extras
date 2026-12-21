import { h } from 'vue'

import { showcase } from '../../src/showcase'
import { browserStoreStats, createTheme, messagesFromGlob, StatsBar } from '../shared/theme'
import FeaturedVideo from './FeaturedVideo.vue'
import Logo from './icons/logo.svg?skipsvgo'
// Must come after the theme so the brand colors win
import './custom.css'

const stats = browserStoreStats({
	chrome: 'ajmkilipadfpaefpcjfgnkejalmhdlcj',
	firefox: 'modrinth-extras',
	edge: 'jkfgnimibfpoohbmaibjdjdmfnjmbjcj',
})

export default createTheme({
	messages: messagesFromGlob(
		import.meta.glob('../../src/locales/*.json', { eager: true, import: 'default' }),
	),
	logo: Logo,
	showcase: showcase.map(({ key, image }) => ({ key, image: `/screenshots/${image}` })),
	featured: [
		{
			publication: 'KasaiSora',
			title: 'Make Modrinth BETTER With Extras',
			icon: '/kasaisora.jpg',
			date: '2026-12-21',
			link: 'https://www.youtube.com/watch?v=4S6x7NiooM4',
		},
	],
	slots: {
		// Replaces the built-in stats slot so the video can sit right below it
		'home-features-before': () => [
			h(StatsBar, { load: stats }),
			h(FeaturedVideo, {
				id: '4S6x7NiooM4',
				title: 'Make Modrinth BETTER With Extras',
			}),
		],
	},
})
