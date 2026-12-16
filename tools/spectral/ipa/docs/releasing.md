# Releasing the IPA package

A new version of the IPA package is released when the version in `tools/spectral/ipa/package.json` changes. A release PR contains only the updated changelog and edits to `package.json` and `package-lock.json`. Feature and fix PRs never touch them.

Prerequisites:

- Node is managed with [asdf](https://asdf-vm.com/). The version is pinned in `tools/spectral/.tool-versions`. Run `asdf install` from `tools/spectral/ipa` once, and again whenever the pinned version changes. Without the pinned version installed, `node` and `npm` fail with "No version is set for nodejs".
- The changelog is generated from git tags, so run `git fetch --tags` first.

Steps:

1. Start from an up-to-date `main` with no outstanding changes, on a new branch such as `release-ipa-x.x.x`.
2. Pick the version bump. The ruleset uses semantic versioning with these meanings:
   - **major** (X.0.0): changes in behaviour of existing rules, breaking changes
   - **minor** (0.X.0): new rules or custom extensions
   - **patch** (0.0.X): backwards-compatible bug fixes
3. From `tools/spectral/ipa`, run `npm version x.x.x --no-git-tag-version`. It updates the version in `package.json` and `package-lock.json` (twice: top-level and under `packages[""]`). CI fails if the lockfile version does not match `package.json`.
4. Run `npm run gen-ipa-changelog` from `tools/spectral/ipa`. The changelog must be updated alongside a new release. It lists the PRs merged since the last release tag and also rewrites the previous version's heading, so expect that change in the diff.
5. Check that `git status` shows only `CHANGELOG.md`, `package.json` and `package-lock.json`, then commit.
6. Open a PR with a conventional title scoped to IPA: `ci(ipa): release new version x.x.x`.

When the PR is approved and merged to main, the package is published to the npm registry automatically.
