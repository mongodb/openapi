# Contributing to MongoDB IPA Validation

Thank you for your interest in contributing! We welcome contributions of all kinds—bug fixes, new features, documentation improvements, and more.

> **Note:** For MongoDB engineers, please review https://go/ipa-validation-internal-wiki for additional information.

The rules are custom JS functions in [`rulesets/functions`](./rulesets/functions), built on [Spectral custom functions](https://docs.stoplight.io/docs/spectral/a781e290eb9f9-custom-functions). They add advanced validations that standard Spectral rules cannot express, custom exception handling (`x-xgen-IPA-exception`) and metrics collection.

AI coding agents: start with [AGENTS.md](./AGENTS.md).

## Guides

| I want to...                                     | Read                                                              |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| Add or change a rule                             | [Adding a rule](./docs/adding-a-rule.md)                          |
| Understand `defineRule` and conditions           | [defineRule and conditions](./docs/define-rule-and-conditions.md) |
| Handle exceptions, adoptions and violations      | [Exceptions and metrics](./docs/exceptions-and-metrics.md)        |
| Work with resources and singletons               | [Resource evaluation](./docs/resource-evaluation.md)              |
| See what a rule or condition change affects      | [ipa-report](./docs/define-rule-and-conditions.md#tracing-rules-and-conditions) |
| Write tests, or check a refactor changes nothing | [Testing](./docs/testing.md)                                      |
| Release a new package version                    | [Releasing](./docs/releasing.md)                                  |

## Quick start

Set up Node with `asdf install` or `mise install` (see [CONTRIBUTING.md](../../../CONTRIBUTING.md#prerequisites)), install dependencies with `npm install` and run these from the repository root:

```sh
npm test               # Jest tests
npm run gen-ipa-docs   # regenerate rulesets/README.md and CONDITIONS.md
npm run format         # Prettier
npm run lint-js        # ESLint
```

## Pull request checklist

- [ ] The code builds and CI tests pass
- [ ] Unit tests are added or updated
- [ ] `npm run gen-ipa-docs` was run and its output committed
- [ ] The PR title is conventional and scoped to IPA, for example `fix(ipa): my fix`; CI requires the pattern `^[a-z]+\(ipa\): .+$`
- [ ] Related issues are referenced, for example `Closes #123`
- [ ] `CHANGELOG.md`, the version in `package.json` and `package-lock.json` are not changed (release PRs only)
