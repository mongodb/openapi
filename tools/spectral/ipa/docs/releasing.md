# Releasing the IPA package

A new version of the IPA package is released when the version in `tools/spectral/ipa/package.json` changes. A release PR contains only the updated changelog and edits to `package.json` and `package-lock.json`. Feature and fix PRs never touch them.

Prerequisites:

- Node set up with `asdf install` or `mise install`, see [CONTRIBUTING.md](../../../../CONTRIBUTING.md#prerequisites).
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

When the PR is approved and merged to main, the package is published to the npm registry automatically, by the `Release IPA Package` workflow: it creates the `ipa-validation-ruleset-vX.X.X` tag, publishes to npm, then creates the GitHub release page with the version's changelog section as notes. The release page is only created after a successful publish. If a run failed after the tag was created, the tag exists without a release page: re-run the failed jobs of that workflow run.
