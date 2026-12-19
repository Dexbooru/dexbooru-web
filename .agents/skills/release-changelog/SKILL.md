---
name: release-changelog
description: Cut SemVer releases, draft and curate changelog.yaml entries tied to main merge commits, regenerate CHANGELOG.md, and validate version parity for Dexbooru Web. Use whenever asked to prepare a release, bump the version, update the changelog, or tag a new release.
---

# Dexbooru Web — Release & Changelog Runbook

Follow this runbook whenever drafting a release, bumping the SemVer version, or updating changelog entries.

## Rules & Invariants

1. **`changelog.yaml` is the single source of truth.** Never hand-edit `CHANGELOG.md`; always regenerate it with `pnpm changelog:render`.
2. **Version parity is mandatory.** `package.json` `"version"` must equal `releases[0].version` in `changelog.yaml`, and releases must be strictly descending SemVer.
3. **Every entry maps to a real `main` commit.** Never fabricate commit SHAs inside an unmerged PR. Draft releases on `main` after PRs are merged.
4. **Scope audience accurately (in-app UI presentation only).**
   - `all`: visible to all users and guests
   - `moderator`: visible to `MODERATOR` and `OWNER`
   - `admin`: visible only to `OWNER` (Docker, Coolify, preflight, instance config, dependency/infra updates)
   - Note: releases containing only `admin` or `moderator` entries automatically suppress popups for regular users.
   - **Important:** `audience` only controls in-app UI filtering. `changelog.yaml`, `CHANGELOG.md`, and GitHub Releases are repository-readable — never place secrets, credentials, or sensitive operational details in changelog entries.
5. **Plain text only.** Do not include raw HTML tags in `title`, `summary`, or `description`.

## Step-by-Step Release Procedure

### 1. Confirm Branch & Clean State
Ensure you are on up-to-date `main` (or a `release/vX.Y.Z` branch cut from `main`) with a clean working tree:

```bash
git status
git tag --list 'v*' --sort=-v:refname | head -n 5
```

### 2. Draft the Release from First-Parent `main` Commits
Run the preparation script to inspect `git log <lastTag>..HEAD --first-parent`, infer categories and PR numbers, bump `package.json`, prepend the release to `changelog.yaml`, and render `CHANGELOG.md`:

```bash
pnpm release:prepare --bump=auto
# Or specify explicitly:
# pnpm release:prepare --bump=patch|minor|major
# pnpm release:prepare --version=1.2.0 --since=<commit-or-tag>
# Add --dry-run to preview without writing files
```

### 3. Curate `changelog.yaml`
Review the newly prepended release block in `changelog.yaml`:
- Add a concise `title` and `summary` when helpful.
- Rewrite raw commit subjects into clear, user- or administrator-friendly sentences.
- Verify each entry's `category` (`feature`, `fix`, `patch`, `security`, `breaking`) and `audience` (`all`, `moderator`, `admin`).
- Drop internal-only commits (e.g. test/doc tweaks) if they do not help users or instance administrators.
- Confirm the SemVer bump matches the highest-impact change (`breaking` → MAJOR, `feature` → MINOR, `fix`/`patch`/`security` → PATCH).

### 4. Render & Validate
Regenerate `CHANGELOG.md` and run all checks:

```bash
pnpm changelog:render
pnpm changelog:validate
pnpm check
pnpm test
```

### 5. Commit, Merge (if on a release branch), & Tag
Commit the release preparation changes:

```bash
git add changelog.yaml CHANGELOG.md package.json
git commit -m "chore(release): vX.Y.Z"
```

If you prepared the release on a `release/vX.Y.Z` branch, push and merge it into `main` first (via PR or fast-forward merge), then check out the updated `main` before tagging:

```bash
git checkout main
git pull origin main
```

Once `chore(release): vX.Y.Z` is at the tip of `main`, create and push the annotated/lightweight tag from `main`:

```bash
git tag vX.Y.Z
git push origin main --tags
```

Pushing tag `vX.Y.Z` triggers `.github/workflows/release.yml`, which re-validates parity and publishes the GitHub Release using the rendered notes for that version.
