<!-- AUTO-GENERATED FILE: Do not edit directly. Update changelog.yaml and run `pnpm changelog:render`. -->

# Changelog

All notable changes to Dexbooru Web are documented here. This project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.2] - 2026-12-27 — Two-Factor Login Hardening

Hardens two-factor login against account takeover and gives each account its own 2FA secret.

### Security

- **[Admin]** Fixed a two-factor login flaw where a user who could complete any 2FA challenge could obtain a session for another account, and replaced the single shared TOTP secret with a per-account secret that is encrypted at rest. The upgrade turns 2FA off for existing users, since their old shared secret is not carried over; they sign in with their password and can re-enable 2FA from account settings. Set OTP\_PRIVATE\_KEY to a non-empty secret before enabling 2FA. ([`6f54e7b`](https://github.com/Dexbooru/dexbooru-web/commit/6f54e7b)) ([#43](https://github.com/Dexbooru/dexbooru-web/pull/43))

## [1.1.1] - 2026-12-26 — Safer, Structured Logs

Server logs no longer record secrets from request URLs, and are easier to search and trace.

### Security

- **[Admin]** Server logs no longer record tokens and other secrets from request URLs. Delete older logs, or restrict access to them. ([`1401f68`](https://github.com/Dexbooru/dexbooru-web/commit/1401f68f))

### Bug Fixes

- **[Admin]** Error logs now always include the error message, stack trace and cause. ([`1401f68`](https://github.com/Dexbooru/dexbooru-web/commit/1401f68f))

### Patches & Improvements

- **[Admin]** Logs are now one JSON object per line when NODE\_ENV is production, with the status, duration and request ID of each request. The ID is also returned in the X-Request-Id header. Set LOG\_LEVEL to change verbosity. ([`1401f68`](https://github.com/Dexbooru/dexbooru-web/commit/1401f68f))

## [1.1.0] - 2026-12-25 — Video Uploads

Posts can now include MP4 videos on instances that turn on video uploads, with limits controlled by the instance owner.

### Features

- Added MP4 video uploads to posts, on instances that allow them. Videos are compressed automatically and can be played on the post page. ([`09aba08`](https://github.com/Dexbooru/dexbooru-web/commit/09aba08))
- **[Admin]** Added instance settings to allow video uploads (off by default) and to control maximum video size, maximum video length, and video and image compression quality. ([`09aba08`](https://github.com/Dexbooru/dexbooru-web/commit/09aba08))

### Bug Fixes

- Fixed remaining images showing the wrong dimensions after an image was removed from a post. ([`09aba08`](https://github.com/Dexbooru/dexbooru-web/commit/09aba08))
- Fixed post edits and deletions that could leave posts pointing at missing files when something failed partway. ([`8fecb3c`](https://github.com/Dexbooru/dexbooru-web/commit/8fecb3c))

### Patches & Improvements

- **[Admin]** Turning on video uploads requires ffmpeg and ffprobe on the server (included in the Docker image), which will not start without them, and a BODY\_SIZE\_LIMIT large enough for a whole post. ([`09aba08`](https://github.com/Dexbooru/dexbooru-web/commit/09aba08))

## [1.0.1] - 2026-12-25 — Post Editing Security Fix

Security patch for post editing, plus dependency upgrades.

### Security

- Post edits can now only delete images that belong to the post being edited. ([`7db8eac`](https://github.com/Dexbooru/dexbooru-web/commit/7db8eac)) ([#37](https://github.com/Dexbooru/dexbooru-web/pull/37))

### Patches & Improvements

- **[Admin]** Upgraded project dependencies, including the move to SvelteKit 3. ([`a923532`](https://github.com/Dexbooru/dexbooru-web/commit/a923532)) ([#34](https://github.com/Dexbooru/dexbooru-web/pull/34))

## [1.0.0] - 2026-12-18 — Dexbooru Web 1.0.0 Baseline Release

Initial versioned release establishing SemVer tracking, SauceNAO source suggestions, responsive mobile navigation, and instance administration tools.

### Security

- Hardened full-text search against SQL injection and restricted search results to appropriate post moderation statuses. ([`ec08a6a`](https://github.com/Dexbooru/dexbooru-web/commit/ec08a6a))

### Features

- Added SauceNAO automatic source suggestions during post uploads. ([`ff78ffa`](https://github.com/Dexbooru/dexbooru-web/commit/ff78ffa)) ([#32](https://github.com/Dexbooru/dexbooru-web/pull/32))
- Added responsive mobile navigation and filter drawers with improved mobile spacing across pages. ([`9c754bf`](https://github.com/Dexbooru/dexbooru-web/commit/9c754bf)) ([#29](https://github.com/Dexbooru/dexbooru-web/pull/29))
- Added one-click copy to clipboard buttons for post, user, and collection IDs. ([`05cb2dd`](https://github.com/Dexbooru/dexbooru-web/commit/05cb2dd))
- Added asynchronous upload queue handling for posts, collections, and user profile pictures. ([`c4ffaae`](https://github.com/Dexbooru/dexbooru-web/commit/c4ffaae)) ([#18](https://github.com/Dexbooru/dexbooru-web/pull/18))
- **[Admin]** Added startup preflight checks for S3 buckets and worker thread modules, plus post image similarity configuration. ([`11119b6`](https://github.com/Dexbooru/dexbooru-web/commit/11119b6))
- **[Admin]** Added custom data migration tooling for database backfills and stricter username length validation in instance configuration. ([`934c78c`](https://github.com/Dexbooru/dexbooru-web/commit/934c78c))

### Bug Fixes

- Fixed form submit buttons remaining visually disabled after required fields were filled. ([`5624dd3`](https://github.com/Dexbooru/dexbooru-web/commit/5624dd3))
- Fixed undefined comment IDs in the UI and restored post thumbnail rendering on notification items. ([`1cc493e`](https://github.com/Dexbooru/dexbooru-web/commit/1cc493e))

### Patches & Improvements

- **[Admin]** Added SauceNAO index links in Instance Configuration and scoped index controls to the SauceNAO tab. ([`34b958f`](https://github.com/Dexbooru/dexbooru-web/commit/34b958f))
- **[Moderator]** Improved responsiveness of virtualized lists in moderation and post decision tabs. ([`d463f93`](https://github.com/Dexbooru/dexbooru-web/commit/d463f93))
- **[Admin]** Upgraded project dependencies to the latest patch releases. ([`9c4781b`](https://github.com/Dexbooru/dexbooru-web/commit/9c4781b)) ([#31](https://github.com/Dexbooru/dexbooru-web/pull/31))
