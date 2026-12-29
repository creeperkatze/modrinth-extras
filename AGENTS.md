# Modrinth Extras

Modrinth Extras is a browser extension that enhances the Modrinth website with extra features, built with WXT, Vue 3, TypeScript and Tailwind CSS.

This project uses pnpm workspaces. The Modrinth upstream packages (`@modrinth/ui`, `@modrinth/assets`, `@modrinth/utils`, `@modrinth/api-client`) come from the `modrinth/` git submodule, consumed as local workspace packages.

## Commands

- `pnpm build` builds for Chrome/Edge, `pnpm build:firefox` for Firefox, `pnpm build:safari` for Safari.
- `pnpm zip` packages a zip for Chrome/Edge, `pnpm zip:firefox` for Firefox, `pnpm zip:safari` for Safari.
- `pnpm lint` lints with oxlint, `pnpm lint:fix` lints and auto-fixes.
- `pnpm fmt` formats with oxfmt, `pnpm fmt:check` checks formatting.
- `pnpm typecheck` checks the types.
- There is no automated test suite; testing is manual in the browser.
- Never run the `release` script or push tags. Releases are done by the maintainer.

## Rules

- Never edit locale JSON files by hand, they're generated from `defineMessages` calls. After adding or changing one, run `pnpm intl:extract` to regenerate them.
- Never import from the `modrinth/` submodule's internal path; always import from the package name, e.g. `import { ButtonStyled } from '@modrinth/ui'`.
- Before building anything that loads data, find the most efficient way first. Check how the Modrinth App and website do it in `modrinth/apps/`, and look through the API routes in `modrinth/apps/labrinth/src/routes/` for one that handles many items at once. Never send one request per item when a batch route exists, like `/projects?ids`, `/versions?ids` or `/version_files/update_many`.
- Only write a comment when the code can't explain something itself. Keep it short and simple: no em dashes, no semicolons, no nested clauses.

## Changelog

- Add every user-facing change to `## [Unreleased]` in `CHANGELOG.md`, under `### Added`, `### Changed`, `### Fixed` or `### Security`. Write entries for users, so describe what changes for them instead of repeating what you were told to change. Never edit released sections.
- If an entry solves a GitHub issue, end it with a short link in parentheses before the period, like `... display scaling ([#113](https://github.com/creeperkatze/modrinth-extras/issues/113)).`
- If an entry was contributed through a pull request, link it and credit the author the same way, like `Added new modpacks sidebar ([#15](https://github.com/creeperkatze/modrinth-extras/pull/15) by @username).`
- New pull requests get a bot comment with an empty changelog. The maintainer fills it in, or leaves it empty if the PR needs no entry. Merging the PR adds any entries to Unreleased with the PR link and author.
- `pnpm release patch|minor|major` moves the entries into the new version. That section becomes the GitHub release notes. It refuses to run while Unreleased is empty.

For the content-script worlds, background worker and injection helpers, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
For code style, API/settings access and logging conventions, see [docs/CONVENTIONS.md](docs/CONVENTIONS.md).
For the full i18n / locale workflow, see [docs/LOCALES.md](docs/LOCALES.md).
For working with the Modrinth submodule packages, see [docs/MODRINTH-PACKAGES.md](docs/MODRINTH-PACKAGES.md).
