import type { AbstractFeature } from '@modrinth/api-client'

import { MockHostingFeature } from './hosting'
import { MockNotificationsFeature } from './notifications'

// Only builds with a mock flag set include them, like `MOCK_HOSTING=1 pnpm build`
export function mockFeatures(): AbstractFeature[] {
	// Scripts like test:platforms run outside Vite, without import.meta.env
	if (import.meta.env === undefined) return []
	return [
		...(import.meta.env.MOCK_HOSTING ? [new MockHostingFeature()] : []),
		...(import.meta.env.MOCK_NOTIFICATIONS ? [new MockNotificationsFeature()] : []),
	]
}
