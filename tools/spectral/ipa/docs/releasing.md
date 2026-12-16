# Releasing the IPA package

A new version of the IPA package is released when the version in `tools/spectral/ipa/package.json` changes. A release PR contains only the updated changelog and edits to `package.json` and `package-lock.json`. Feature and fix PRs never touch them.

1. Make sure your branch is clean, with no outstanding changes.
2. Pick the version bump. The ruleset uses semantic versioning with these meanings:
   - **major** (X.0.0): changes in behaviour of existing rules, breaking changes
   - **minor** (0.X.0): new rules or custom extensions
   - **patch** (0.0.X): backwards-compatible bug fixes
3. Update the version in `package.json`.
4. From `tools/spectral/ipa`, run `npm install --package-lock-only` to sync the version in `package-lock.json` (it appears twice: top-level and under `packages[""]`) and commit it. CI fails if the lockfile version does not match `package.json`.
5. Run `npm run gen-ipa-changelog` from `tools/spectral/ipa` and commit the result. The changelog must be updated alongside a new release.
6. Open a PR with a conventional title scoped to IPA: `ci(ipa): release new version x.x.x`.

When the PR is approved and merged to main, the package is published to the npm registry automatically, by the `Release IPA Package` workflow: it creates the `ipa-validation-ruleset-vX.X.X` tag, publishes to npm, then creates the GitHub release page with the version's changelog section as notes. The release page is only created after a successful publish. If a run failed after the tag was created, the tag exists without a release page: re-run the failed jobs of that workflow run.
