import type { AbstractFeature } from '@modrinth/api-client'

import { MockHostingFeature } from './hosting'

// Only builds with MOCK_HOSTING set include it, like `MOCK_HOSTING=1 pnpm build`
export function mockFeatures(): AbstractFeature[] {
	// Scripts like test:platforms run outside Vite, without import.meta.env
	const enabled = import.meta.env !== undefined && import.meta.env.MOCK_HOSTING
	return enabled ? [new MockHostingFeature()] : []
}
