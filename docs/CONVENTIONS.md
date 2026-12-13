# Code style and conventions

## Style

Linted with oxlint and formatted with oxfmt (imports sorted automatically): tabs, single quotes, no semicolons, trailing commas, 100-character lines, LF line endings.

## API calls

Use the shared `modrinthClient` from `src/api/client.ts` rather than calling `fetch` directly. It reads the auth token from the `auth-token` cookie automatically. It also shares identical GET requests between components, runs at most 4 requests at once and pauses after being rate limited, so fetching the same data from several components is fine. Still prefer batch routes like `/projects?ids` over one request per item.

## Settings

Components read settings with `useSettings()` from `src/core/settings-store.ts`. It returns one reactive copy that follows storage, so a component updates in place when an option changes. Never pass a setting to an injected component as a prop. An injection only mounts or unmounts when its `isEnabled()` changes. Code outside components uses `getSettings()`. Never read extension storage directly.

Settings are saved to sync storage, which allows 8 KB per item and about two writes a second. A setting tied to the browser, like a permission, goes in `LOCAL_SETTINGS`.

Things the user makes, like custom themes, aren't settings. Each gets its own list from `defineSyncedList()` in `src/core/synced-list.ts`, with a limit, so they never reach telemetry, logs or `withoutSecrets()`.

Any setting that holds a credential, like an API token, must be listed in `SECRET_SETTINGS`. Use `withoutSecrets()` whenever settings are logged or sent anywhere.

## Flags

What the extension remembers about the user is a flag, not a setting: a closed card, a seen tour step, the install date. Add it to `Flags` in `src/core/flags.ts` with a default, and never define your own storage item for it. Components use `useFlag()`, which stays `undefined` until loaded so a closed card never flashes. Other code uses `getFlag()` and `setFlag()`.

- A dismissal that should come back later stores what it was closed for, like a year or a version, instead of `true`.
- A condition for showing something is its own flag too, like `installedAt` for the donate and Discord cards.
- Never let a dismissal hide the only way to a feature. Keep one place that can't be closed, and let its setting turn the feature off.
- Each flag is its own sync item, so contexts saving different flags never overwrite each other.
- Where the popup left off, like its tab, stays in the popup's `localStorage`, since it has to be read before the first render.

## Logging

- Prefix every log message with `[Modrinth Extras]`, plus a subsystem sub-prefix where relevant (e.g. `[Modrinth Extras] Badge:`).
- Use `console.error` for problems, always passing the error value as the last argument: `console.error('[Modrinth Extras] Failed to fetch:', err)`.
- Use `console.log` for informational messages, phrased in the past tense ("Loaded", "Injected").
- Don't use `console.warn`.
