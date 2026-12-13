import { getFlag, setFlag } from '../../core/flags'

const DAY = 24 * 60 * 60 * 1000

interface Prompt {
	flag: 'dismissedDonatePrompt' | 'dismissedDiscordPrompt'
	delay: number
}

export const donatePrompt: Prompt = { flag: 'dismissedDonatePrompt', delay: 3 * DAY }

export const discordPrompt: Prompt = { flag: 'dismissedDiscordPrompt', delay: 7 * DAY }

// Another browser may have saved an earlier one
export async function saveInstallDate() {
	if (!(await getFlag('installedAt'))) await setFlag('installedAt', Date.now())
}

// Without a saved install date, like after updating from an older version, the delay starts now
export async function shouldShowPrompt({ flag, delay }: Prompt): Promise<boolean> {
	if (await getFlag(flag)) return false
	const installedAt = await getFlag('installedAt')
	if (!installedAt) {
		await saveInstallDate()
		return false
	}
	return Date.now() - installedAt >= delay
}

export async function dismissPrompt({ flag }: Prompt) {
	await setFlag(flag, true)
}
