# Dexbooru Web — Agent Guide

Canonical instructions for AI agents working in this repository. Refresh this file when project conventions or structure change materially.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| UI | Svelte 5, SvelteKit 3, Tailwind CSS 4 |
| Components | Flowbite-Svelte, Flowbite-Svelte-Icons |
| Backend | Node.js ≥20, SvelteKit API routes |
| Database | PostgreSQL, Prisma 7 |
| Cache / rate limits | Redis |
| Object storage | AWS S3 (Localstack locally) |
| Messaging | RabbitMQ, AWS SQS |
| Validation | Zod 4 |
| Testing | Vitest 5 (unit); Playwright + Gherkin via playwright-bdd (E2E) |
| Package manager | **pnpm only** (`preinstall` enforces this) |

---

## Local Development

### Prerequisites

- Node.js ≥20
- pnpm (`packageManager` in `package.json`)
- Docker + Docker Compose
- `ffmpeg` + `ffprobe` on `PATH` (only when `allowVideoUploads` is on; preflight fails without them)
- `.env` at repo root (see `.env.example` and `README.md`)

### Core commands

```bash
pnpm install          # install deps; prisma generate + Chromium (unless PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1)
pnpm dev              # Vite dev server (default http://localhost:5173)
pnpm build            # production build
pnpm run-build        # run built app
pnpm check            # svelte-check + TypeScript
pnpm test             # vitest run (unit; used by Husky pre-commit)
pnpm test:coverage    # coverage report
pnpm test:e2e         # Playwright Gherkin scenarios (needs live app + seeded DB)
pnpm test:e2e:ui      # Playwright UI mode
pnpm e2e:install      # download Chromium if postinstall was skipped
pnpm lint             # prettier + eslint
pnpm lint:fix         # auto-fix
pnpm changelog:render   # regenerate CHANGELOG.md from changelog.yaml
pnpm changelog:validate # validate changelog.yaml, package.json version parity, and CHANGELOG.md sync
pnpm release:prepare    # draft next SemVer release from the current branch's first-parent commits
pnpm branch:validate    # validate current branch name against prefix conventions
```

### Database (Prisma)

```bash
pnpm dbmigrate        # prisma migrate dev
pnpm dbreset          # migrate reset (dev only)
pnpm dbpush           # db push
pnpm dbseed           # force-reset + seed
pnpm dbstudio         # Prisma Studio
pnpm dbgenerate       # regenerate client
pnpm datamigration:run   # run custom data migrations
pnpm appconfig:sync   # sync instance-configuration.yaml overrides
```

### Docker services

`docker-compose.yml` runs **postgres**, **redis**, **localstack** (S3 + SQS), and optionally **app**.

```bash
# Start infra only (typical local dev)
docker compose up postgres redis localstack -d

# Or use helper scripts from README:
# scripts/setup-db.sh       — postgres + redis + seed
# scripts/setup-aws-resources.sh — legacy localstack setup
pnpm setup:localstack     — init S3 buckets + SQS queues via init script
```

Localstack endpoint: `http://localhost:4566`. Buckets and queues are created by `scripts/init-localstack.sh` on container ready.

### Instance configuration

Optional `instance-configuration.yaml` at repo root overrides runtime limits (auth, posts, rate limits, etc.). Sync with `pnpm appconfig:sync`.

---

## Project Structure

```
src/
├── lib/
│   ├── client/     # Browser-only: components, api clients, helpers, stores
│   ├── server/     # Node-only: never import into client components
│   └── shared/     # Safe on both sides: types, constants, pure helpers
├── routes/
│   ├── api/        # Thin +server.ts handlers → lib/server/controllers
│   └── [pages]/    # +page.svelte, +page.server.ts, +layout.*
├── hooks.server.ts
└── app.css

tests/              # Mirrors src/lib layout; mocks in tests/mocks/ (Vitest only)
e2e/                # Playwright Gherkin features + step definitions
prisma/schema/      # Split Prisma schema files
scripts/            # One-off scripts, localstack init, data migrations
```

---

## lib/ Boundaries — Where Code Belongs

### `#lib/client` — browser only

Put code here when it uses DOM APIs, `fetch` wrappers for the UI, Svelte components, client-side state, or browser-only helpers.

```
client/
├── api/            # fetch() wrappers calling /api/* (e.g. posts.ts, users.ts)
├── components/     # .svelte UI (auth/, posts/, moderation/, reusable/)
├── constants/      # UI labels, toast options, layout tokens
├── helpers/        # Client-side formatting, URL builders, draft storage
├── notifications/  # WebSocket client classes
└── types/          # Client-specific response shapes (ICoreApiResponse, etc.)
```

**Never** import `#lib/server/*` from client code or `.svelte` files that ship to the browser.

### `#lib/server` — Node.js only

Secrets, DB, auth, file processing, email, AWS, Redis, RabbitMQ.

```
server/
├── controllers/        # Request handlers (handleCreatePost, handleUserAuth…)
│   └── request-schemas/  # Zod schemas per domain
├── db/
│   ├── actions/        # Prisma queries (one module per entity)
│   └── prisma.ts
├── helpers/            # controllers.ts, sessions, cookies, password, oauth
├── middleware/         # rateLimit.ts
├── applicationConfiguration/
├── logging/
├── rabbitmq/
├── constants/
└── types/
```

**Route files stay thin.** Example pattern:

```typescript
// src/routes/api/posts/+server.ts
import { handleCreatePost, handleGetPosts } from '#lib/server/controllers/posts/index.ts';
import type { RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async (request) => {
  return (await handleGetPosts(request, 'api-route')) as ReturnType<RequestHandler>;
};
```

Business logic lives in `controllers/` and `db/actions/`, not in `+server.ts`.

### `#lib/shared` — isomorphic

Pure functions, Zod-free or runtime-safe validation helpers, constants, and DTO types used by both client and server.

```
shared/
├── types/          # TUser, TPost, auth form field types
├── helpers/        # password/username rules, labels, comments
├── constants/      # session keys, auth defaults, pagination limits
└── applicationConfiguration/
```

**Share when:** no Node/browser APIs, no secrets, no Prisma imports.

**Do not share when:** the code touches `process.env`, filesystem, DB, cookies, or JWT signing — keep that in `server/`.

---

## TypeScript Conventions

### Inference over annotation

Prefer inferred types. Add explicit types at module boundaries (exported APIs, Zod-inferred shapes, public controller signatures) only when inference is unclear.

```typescript
// Good — inference
const count = data.length;
export async function deletePostById(postId: string) { … }

// Good — boundary type
export type TUser = User & { preferences: TPreference };

// Avoid — redundant locals
const count: number = data.length;
```

### `type` vs `interface`

This codebase **prefers `type`** for data shapes, unions, and mapped types. **`interface`** is reserved for extensible contracts (e.g. `IOauthProvider`) and a few client response wrappers (`ICoreApiResponse`).

| Use | Pattern | Example |
|-----|---------|---------|
| Data / DTO / union | `type` with `T` prefix | `TPost`, `TLoginFormFields` |
| Extensible contract | `interface` with `I` prefix | `IOauthProvider` |
| Class implementations | `class` | `GoogleOauthProvider`, `NotificationWebSocketClient` |

### Naming

| Kind | Convention | Example |
|------|------------|---------|
| Types | `T` + PascalCase | `TRequestSchema`, `TRateLimitRedis` |
| Interfaces | `I` + PascalCase | `IOauthProvider` |
| Functions | camelCase verb phrases | `handleCreatePost`, `findUserByName` |
| Constants | SCREAMING_SNAKE or camelCase objects | `SESSION_ID_KEY`, `NULLABLE_USER` |
| Files (TS) | camelCase | `getPostComments.ts`, `rateLimit.ts` |
| Components | PascalCase.svelte | `LoginForm.svelte` |
| Controller handlers | `handle` + action | `handleUserAuthFlowValidate` |
| DB actions | verb + entity | `deletePostById`, `findUserByEmail` |

### Classes vs functions

- **Functions** for stateless logic (most of the codebase).
- **Classes** when extending a base (`SkeletonOauthProvider`), encapsulating connection state (`NotificationWebSocketClient`), or publisher patterns (`NewPostCommentPublisher`).

### Request handling

Controllers use `validateAndHandleRequest` with Zod schemas from `request-schemas/`. Handler variant is `'api-route'` or `'form-action'`. Use `createSuccessResponse` / `createErrorResponse` from `#lib/server/helpers/controllers.ts`.

---

## Comments

**Minimize comments.** Code should read through naming and structure.

Add a comment only when it explains non-obvious *why* (security tradeoff, fail-open behavior, external API quirk, Prisma workaround). Never narrate *what* the next line does.

```typescript
// Good — explains policy
// Fail-open: do not block traffic when Redis is unavailable.
logger.error('Rate limit check failed (Redis); allowing request', …);

// Bad
// Increment the counter
const count = await redis.incr(key);
```

---

## Svelte 5 Practices

Use runes — no legacy `export let` for component props.

```svelte
<script lang="ts">
  type Props = {
    form: ActionData;
  };

  let { form }: Props = $props();
  let showPassword = $state(false);
  const disabled = $derived.by(() => !(username.length > 0 && password.length > 0));
</script>
```

- **`$props()`** — component inputs with a `Props` type
- **`$state()`** — mutable local state
- **`$derived` / `$derived.by()`** — computed values
- Import route types from `$types` where applicable (`ActionData`, `PageData`)
- Use `$app/state` (`page`) instead of deprecated stores where the codebase already does

**Before shipping Svelte changes:** run the Svelte MCP `svelte-autofixer` on new/edited components until clean.

**SvelteKit patterns:**
- Form mutations: `+page.server.ts` actions
- API: `+server.ts` delegating to controllers
- Auth user on server: `event.locals.user` populated in `hooks.server.ts`

---

## Flowbite-Svelte

Import components individually — do not barrel-import the whole library.

```svelte
import Button from 'flowbite-svelte/Button.svelte';
import Input from 'flowbite-svelte/Input.svelte';
import Card from 'flowbite-svelte/Card.svelte';
import EyeOutline from 'flowbite-svelte-icons/EyeOutline.svelte';
```

Common components in this project: `Button`, `Input`, `Label`, `Card`, `Checkbox`, `Alert`, `Modal`, `Tabs`/`TabItem`, `Textarea`, `Avatar`, `Fileupload`, `Dropdown`, `Badge`.

Combine Flowbite structure with Tailwind utility classes (`class="mt-4 p-6 shadow-lg"`). Use `dark:` variants for theme support.

Charts: `@flowbite-svelte-plugins/chart` where needed.

Docs: https://flowbite-svelte.com

---

## Testing Requirements

**All shipped code must include meaningful tests** covering happy path, error/validation paths, and edge cases. Do not merge behavior changes without tests.

### Layout

Tests mirror source under `tests/`:

```
tests/lib/server/controllers/posts/createPost.test.ts  ↔  src/lib/server/controllers/posts/createPost.ts
tests/db/actions/post.test.ts                          ↔  src/lib/server/db/actions/post.ts
```

Co-located tests also exist (e.g. `src/lib/shared/helpers/__tests__/`) — prefer `tests/` for new server/controller tests to match existing convention.

### Running tests

```bash
pnpm test                    # Vitest unit suite
pnpm test path/to/file.test.ts
pnpm test:coverage
```

Do **not** put browser E2E under `tests/` (Vitest + global mocks). Do **not** add `pnpm test:e2e` to Husky.

### E2E (Playwright + Gherkin)

Browser scenarios use [playwright-bdd](https://github.com/vitalets/playwright-bdd): `.feature` files compiled by `bddgen`, then run with the Playwright test runner (Chromium).

**Prerequisites:** Docker postgres + redis (and Localstack if the flow needs S3), `.env` at repo root, `pnpm dbseed`, app reachable at `http://localhost:5173` (or set `PLAYWRIGHT_BASE_URL`). `playwright.config.ts` starts `pnpm dev` if nothing is already listening.

**Browsers:** `pnpm install` downloads Chromium via `scripts/installPlaywrightBrowsers.mjs`. Skip with `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` (CI unit jobs do this). Re-install with `pnpm e2e:install`.

**Seeded login accounts** (password `password`): `owner` (OWNER), `moderator` (MODERATOR), `user` (USER). Constants live in `scripts/helpers/seedAccounts.ts`.

```bash
pnpm test:e2e         # bddgen && playwright test
pnpm test:e2e:ui
```

Layout:

```
e2e/features/**/*.feature   # Gherkin
e2e/steps/**/*.ts           # Given / When / Then
e2e/fixtures.ts             # createBdd()
playwright.config.ts
.features-gen/              # generated specs (gitignored)
```

When changing user-visible auth or navigation, add or update a Gherkin scenario and run `pnpm test:e2e`.

### Mocking

- Global mocks in `tests/setup.ts` (Prisma, Redis, SvelteKit `redirect`/`error`/`fail`, AWS, logger)
- Reusable mocks in `tests/mocks/` — mirror `src/lib/server` structure
- Configure behavior per test via exported mock objects from `tests/mocks/index.ts`
- **Do not** add `vi.mock()` in test files for modules already globally mocked (hoisting issues)
- To test real DB action logic: `vi.unmock('#lib/server/db/actions/…')` at top of file before imports
- When adding repository/helper methods, update corresponding mocks

### What to test

| Layer | Focus |
|-------|--------|
| Controllers | Auth gates, validation failures, success responses, side effects |
| DB actions | Query behavior with mocked Prisma; edge cases (not found, constraints) |
| Shared helpers | Pure logic, boundary values |
| Validation (Zod + custom) | Invalid input, min/max, cross-field rules |
| Middleware | Rate limit exceeded, fail-open, key construction |

Example edge-case coverage (from existing tests):

```typescript
it('rejects reduced varchar lengths below current row data max', async () => { … });
it('allows increased minimumUsernameLength when there are no users', async () => { … });
```

---

## Database & Performance Expectations

- Encapsulate all Prisma access in `db/actions/`
- Add `@@index` for columns used in `where`, `orderBy`, and join filters — see `prisma/schema/*.prisma`
- Composite indexes for common filter + sort patterns (e.g. `[moderationStatus, createdAt(sort: Desc)]`)
- Rate limiting via Redis (`consumeRateLimit` in `#lib/server/middleware/rateLimit.ts`) — respect `rateLimit` section in instance config
- Use `select`/`include` intentionally; avoid over-fetching large relations in list endpoints

---

## Security Expectations

- Validate all input server-side with Zod — client validation is UX only
- Auth: session JWT in httpOnly cookie (`SESSION_ID_KEY`); check `event.locals.user` in controllers
- Password hashing via server helpers (`bcryptjs`) — never roll custom crypto
- Role/moderation checks in controller layer before mutations (see `ownerRoleCheck.ts`, moderation controllers)
- Redact sensitive fields in logs (`redaction.ts`)
- Never commit secrets; use `.env` locally

For automated review of changes, invoke the **security-audit** subagent (see `.agents/subagents/security-audit/SKILL.md`).

---

## Branching, Versioning & Changelog

### Branch Naming Convention

All working branches must match `<prefix>/<kebab-case-slug>` (validated by `pnpm branch:validate`, `.husky/pre-push`, and `.github/workflows/pr-lint.yml`):

| Prefix | Use When | Default SemVer Bump | Default Changelog Category |
|--------|----------|---------------------|----------------------------|
| `feat/` | New user- or admin-facing feature | `minor` (`major` if breaking) | `feature` (or `breaking`) |
| `fix/` | Bug fix | `patch` | `fix` |
| `security/` | Security fix or hardening | `patch` | `security` |
| `perf/` | Performance optimization | `patch` | `patch` |
| `refactor/` | Internal refactor | none / `patch` | omitted (or `patch`) |
| `chore/` | Dependencies, tooling, release commits | `patch` / none | `patch` (or omitted) |
| `docs/` | Documentation and agent guides only | none | omitted |
| `test/` | Unit or E2E test additions only | none | omitted |
| `ci/` | GitHub Actions, Docker, deploy scripts | none / `patch` | `patch` (`audience: admin`) |
| `revert/` | Reverting an earlier merge commit | `patch` | `fix` |

Exempt branches: `main`, `develop`, `dependabot/*`, `release/vX.Y.Z`.

Prefer Conventional Commit prefixes on commits and PR titles (`feat:`, `fix:`, `security:`, `perf:`, `chore:`, `feat!:`) so release drafting infers SemVer bumps and categories automatically.

### Changelog Architecture & SemVer Rules

- **Canonical source**: `changelog.yaml` at repo root (parsed with `yaml`, validated by Zod in `src/lib/server/changelog/schema.ts`, cached in memory by `src/lib/server/changelog/load.ts`, and checked at startup in `src/lib/server/preflight/index.ts`).
- **Generated Markdown**: `CHANGELOG.md` is auto-generated from `changelog.yaml` via `pnpm changelog:render`. **Never hand-edit `CHANGELOG.md`.**
- **Version parity**: `package.json` `"version"` must always match the top release in `changelog.yaml` (enforced by `pnpm changelog:validate` in CI).
- **Entry schema**: each release has `version` (strict SemVer, strictly descending), `date` (`YYYY-MM-DD`), optional `title`/`summary`, and `entries[]` with:
  - `category`: `'feature' | 'fix' | 'patch' | 'security' | 'breaking'`
  - `audience`: `'all' | 'moderator' | 'admin'` (defaults to `'all'`; role-filtered for in-app UI presentation so admin-only releases do not trigger empty modals for normal users — note that `changelog.yaml`, `CHANGELOG.md`, and GitHub Releases remain repository-readable, so never put secrets or sensitive operational details in entries)
  - `description`: plain text (no raw HTML)
  - `commit`: 7–40 char lowercase hex SHA of the real commit that made the change (it must stay reachable from `main` after the merge)
  - `pr` (optional): positive integer PR number
- **Same-branch workflow**: the changelog entry, `package.json` bump and rendered `CHANGELOG.md` ship in the same branch and PR as the change. Commit the change first, then draft with `pnpm release:prepare --bump=auto|patch|minor|major --since=origin/main` (reads `git log <since>..HEAD --first-parent`), curate `changelog.yaml`, run `pnpm changelog:render` and `pnpm changelog:validate`, and commit as `chore(release): vX.Y.Z`. Never invent commit SHAs. Merge the PR with a merge commit: squash or rebase merging drops the referenced SHAs from `main`, and release validation checks that they exist. Tag `vX.Y.Z` on `main` after the merge.
- **UI & Read-State Tracking**:
  - Authenticated users persist `UserPreference.lastSeenChangelogVersion` via `POST /api/users/self/changelog-seen` (monotonic forward-only SemVer update).
  - Guests fall back to `localStorage` (`dexbooru:lastSeenChangelogVersion`).
  - Instance owners control modal auto-opening via `ApplicationConfiguration.autoOpenChangelogModalForUsers` (default `true`) and `autoOpenChangelogModalForGuests` (default `false`) in `/admin/instance-configuration` or `instance-configuration.yaml`.
  - Full history is available on `/changelog` and via `GET /api/changelog`.

For step-by-step release cutting, read `.agents/skills/release-changelog/SKILL.md`.

---

## Agent Subagents

Specialized review agents and workflow skills live in `.agents/subagents/` and `.agents/skills/`. Symlinked into `.cursor/skills/`, `.claude/skills/`, and `.gemini/skills/`.

| Skill / Subagent | Purpose | Invoke when |
|----------|---------|-------------|
| `security-audit` | Dependency vulnerabilities + app-level security | Before merging auth, crypto, or API changes |
| `code-performance` | Indexes, rate limits, memory/CPU tradeoffs | Before merging DB queries, list endpoints, or hot paths |
| `release-changelog` | SemVer bumping, `changelog.yaml` curation, `CHANGELOG.md` rendering, and tagging | Cutting a release or updating changelog entries |

**Default scope:** staged changes (`git diff --cached`). User may request branch diff or full codebase scan explicitly.

---

## Svelte MCP Tools

When working on Svelte/SvelteKit:

1. `list-sections` — discover docs
2. `get-documentation` — fetch relevant sections
3. `svelte-autofixer` — validate components (required before shipping)
4. `playground-link` — only on user request, never for project files

---

## Quick Checklist Before Shipping

- [ ] Code in correct `lib/` tier (client / server / shared)
- [ ] No server imports in client bundle
- [ ] Types inferred where possible; `T`/`I` prefixes at boundaries
- [ ] Minimal comments
- [ ] Zod validation on server inputs
- [ ] Tests for major, minor, and edge cases
- [ ] Branch name matches `<prefix>/<kebab-case-slug>` (`pnpm branch:validate`)
- [ ] `pnpm changelog:validate` passes (and `CHANGELOG.md` was never hand-edited)
- [ ] `pnpm test` and `pnpm check` pass
- [ ] `pnpm test:e2e` when changing user-visible auth or navigation
- [ ] Svelte components validated with autofixer
- [ ] Flowbite imports are per-component paths
