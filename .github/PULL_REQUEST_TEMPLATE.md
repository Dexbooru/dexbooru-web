## Summary

<!-- Briefly describe what changed and why. -->

## Changelog Classification

<!-- Used when drafting the next release on `main` via `pnpm release:prepare`. -->

- **Category**: `feature` | `fix` | `patch` | `security` | `breaking` | `internal-only`
- **Target audience**: `all` | `moderator` | `admin` | `n/a`

## Checklist

- [ ] Branch name follows `<prefix>/<kebab-case-slug>` (`feat`, `fix`, `security`, `perf`, `refactor`, `chore`, `docs`, `test`, `ci`, `revert`)
- [ ] PR title uses Conventional Commit style (`feat: ...`, `fix: ...`, `security: ...`, `chore: ...`, `feat!: ...`)
- [ ] Unit tests added/updated (`pnpm test`)
- [ ] Typecheck and lint pass (`pnpm check && pnpm lint`)
- [ ] E2E scenarios updated when changing user-visible auth or navigation (`pnpm test:e2e`)
