# AGENTS.md: IPA validation ruleset

Spectral rules that validate the Atlas OpenAPI spec against the MongoDB IPA guidelines. Rules are custom JS functions in `rulesets/functions/`, registered in `rulesets/IPA-XXX.yaml`, tested with Jest.

## Commands

Run all of these from the **repository root**, not from `tools/spectral/ipa/` (Jest, Prettier and ESLint are configured at the root).

| Task                                       | Command                                                                  |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| All tests                                  | `npm test`                                                               |
| One test file                              | `npm test -- IPA113SingletonHasNoId`                                     |
| Regenerate rule docs (README, CONDITIONS)  | `npm run gen-ipa-docs`                                                   |
| Format                                     | `npm run format`                                                         |
| Lint                                       | `npm run lint-js`                                                        |
| Check a refactor changes no results        | `node tools/spectral/ipa/scripts/ipa-snapshot-compare.js --spec openapi/v2.json --base origin/main` |

## Rules for changes here

1. **New and changed rules use `defineRule`** with named conditions. Do not copy older rules that use the raw `(input, options, context)` signature. See [define-rule-and-conditions.md](docs/define-rule-and-conditions.md).
2. **Adding a rule is a fixed checklist** (function, `functions:` entry, `rules:` entry, test, regenerate docs). Follow [adding-a-rule.md](docs/adding-a-rule.md); a function missing from `functions:`, or a rule missing from the yaml, is never run.
3. **Never edit generated files by hand**: `rulesets/README.md` and `rulesets/CONDITIONS.md` come from `npm run gen-ipa-docs`. Rule descriptions go in the yaml, where a rule applies goes in `appliesTo` and the condition `label`s.
4. **Do not edit `CHANGELOG.md`, `package.json` version or `package-lock.json`** in a feature or fix PR. They change only in a release PR, see [releasing.md](docs/releasing.md).
5. **Adoption, violation and exception are collected at the same component level**, from the same JSON path. `defineRule` does this for you. See [exceptions-and-metrics.md](docs/exceptions-and-metrics.md).
6. **Every rule has a test** using `__tests__/__helpers__/testRule.js`, and every condition has `match` and `noMatch` examples that run as tests. See [testing.md](docs/testing.md).
7. **Match neighbouring rules** for `severity` and message format in the same `IPA-XXX.yaml`; do not assume a severity.
8. PR titles are conventional and scoped to IPA: `feat(ipa): ...`, `fix(ipa): ...`, `refactor(ipa): ...`.

## Guides

- [adding-a-rule.md](docs/adding-a-rule.md): step by step checklist for a new rule
- [define-rule-and-conditions.md](docs/define-rule-and-conditions.md): `defineRule`, conditions, `RuleContext`
- [exceptions-and-metrics.md](docs/exceptions-and-metrics.md): `x-xgen-IPA-exception`, collecting results, the older function style
- [resource-evaluation.md](docs/resource-evaluation.md): resources, singletons and path helpers
- [testing.md](docs/testing.md): Jest tests, fixtures, the snapshot compare script
- [releasing.md](docs/releasing.md): versioning and the release PR
