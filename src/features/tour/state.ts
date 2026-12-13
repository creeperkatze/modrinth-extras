import { getFlag, setFlag } from '../../core/flags'

export async function markExtensionUpdated() {
	if (!(await getFlag('extensionUpdated'))) await setFlag('extensionUpdated', true)
}

export async function markTourStepsSeen(ids: string[]) {
	const seen = await getFlag('seenTourSteps')
	await setFlag('seenTourSteps', [...new Set([...seen, ...ids])])
}
