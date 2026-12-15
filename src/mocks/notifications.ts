import { AbstractFeature, type Labrinth, type RequestContext } from '@modrinth/api-client'
import { storage } from '@wxt-dev/storage'

// Adds fake notifications in front of the signed in account's real ones

type Notification = Labrinth.Notifications.v2.Notification

const ID_PREFIX = 'mock-notification-'
const LOADED_AT = Date.now()

const readItem = storage.defineItem<string[]>('local:mockNotificationsRead', { fallback: [] })

function minutesAgo(minutes: number): string {
	return new Date(LOADED_AT - minutes * 60_000).toISOString()
}

function mockNotifications(userId: string, read: string[]): Notification[] {
	const notifications: Omit<Notification, 'user_id' | 'read'>[] = [
		{
			id: `${ID_PREFIX}update`,
			type: 'project_update',
			title: 'Sodium has been updated!',
			text: 'The project Sodium has released a new version: mc26.4-0.9.4-fabric',
			link: '/mod/sodium/version/Q5eO2uNw',
			created: minutesAgo(5),
			actions: [],
			body: { type: 'project_update', project_id: 'AANobbMI', version_id: 'Q5eO2uNw' },
		},
		{
			id: `${ID_PREFIX}status`,
			type: 'status_change',
			title: 'Fabric API has been approved',
			text: 'Your project is now approved and listed publicly.',
			link: '/mod/fabric-api',
			created: minutesAgo(90),
			actions: [],
			body: {
				type: 'status_change',
				project_id: 'P7dR8mSH',
				old_status: 'processing',
				new_status: 'approved',
			},
		},
	]
	return notifications.map((n) => ({ ...n, user_id: userId, read: read.includes(n.id) }))
}

async function markRead(ids: string[]) {
	const read = await readItem.getValue()
	await readItem.setValue([...new Set([...read, ...ids])])
}

export class MockNotificationsFeature extends AbstractFeature {
	constructor() {
		super({ name: 'mock-notifications' })
	}

	async execute<T>(next: () => Promise<T>, context: RequestContext): Promise<T> {
		if (context.options.api !== 'labrinth') return next()
		const method = context.options.method ?? 'GET'
		const [pathname = ''] = context.path.replace(/^\/?/, '/').split('?')

		const user = pathname.match(/^\/user\/([^/]+)\/notifications$/)
		if (method === 'GET' && user) {
			const [real, read] = await Promise.all([next(), readItem.getValue()])
			return [...mockNotifications(user[1] ?? '', read), ...(real as Notification[])] as T
		}

		if (method === 'PATCH' && pathname.startsWith(`/notification/${ID_PREFIX}`)) {
			await markRead([pathname.slice('/notification/'.length)])
			return undefined as T
		}

		if (method === 'PATCH' && pathname === '/notifications') {
			const ids: string[] = JSON.parse(String(context.options.params?.ids ?? '[]'))
			const mock = ids.filter((id) => id.startsWith(ID_PREFIX))
			if (mock.length === 0) return next()
			await markRead(mock)
			const real = ids.filter((id) => !id.startsWith(ID_PREFIX))
			if (real.length === 0) return undefined as T
			context.options.params = { ...context.options.params, ids: JSON.stringify(real) }
		}

		return next()
	}
}
