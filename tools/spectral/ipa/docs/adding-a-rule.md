# Adding or changing an IPA rule

Run every command from the repository root. Use a recent rule as a model, for example `rulesets/functions/IPA104EachResourceHasGetMethod.js` with `__tests__/IPA104EachResourceHasGetMethod.test.js`.

## Checklist

1. **Decide the component level.** Which component carries the exception, for example a path item, an operation, a schema or a property? Adoption, violation and exception are all collected there. See [exceptions-and-metrics.md](exceptions-and-metrics.md#choosing-the-component-level).
2. **Write the function** in `rulesets/functions/IPA<number><PascalCaseName>.js` with `defineRule`. See [define-rule-and-conditions.md](define-rule-and-conditions.md). Reuse existing conditions from `rulesets/functions/utils/conditions/`. Add a condition only if none fits.
3. **Register it in the ruleset** `rulesets/IPA-<number>.yaml`:
   - add the function file name (without `.js`) to the `functions:` list
   - add the rule under `rules:` named `xgen-IPA-<number>-<kebab-case-name>`, with `description`, `message`, `severity`, `given` and `then.function`
   - copy `severity` and the `message` link format from the neighbouring rules in the same file
   - a new IPA number needs a new `rulesets/IPA-<number>.yaml` and an entry in `ipa-spectral.yaml` `extends:`
4. **Write the test** `__tests__/IPA<number><PascalCaseName>.test.js` with `testRule('<rule name>', [...])`. Cover a valid case, an invalid case with the exact `message` and `path`, and an exception case. See [testing.md](testing.md).
5. **Run the tests:** `npm test`.
6. **Regenerate the docs:** `npm run gen-ipa-docs`, and commit the changes to `rulesets/README.md` and `rulesets/CONDITIONS.md`. Do not edit those two files by hand.
7. **Format and lint:** `npm run format` and `npm run lint-js`.
8. **Open the PR** with a conventional title scoped to IPA, for example `feat(ipa): add IPA-XXX rule for ...`.

## What not to touch

- `CHANGELOG.md`, the version in `package.json` and `package-lock.json`. Only a release PR changes them, see [releasing.md](releasing.md).
- The generated sections of `rulesets/README.md` and `rulesets/CONDITIONS.md`.

## Common failures

| Symptom                                              | Cause                                                                                               |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Rule never reports anything, or Spectral cannot find the function | The function is missing from `functions:` in the yaml, or the file name and the entry differ |
| `testRule` cannot find the rule                      | The ruleset file is derived from the rule name (`xgen-IPA-113-...` loads `IPA-113.yaml`)             |
| A condition test fails with a missing example        | Every condition needs at least one `match` and one `noMatch` example                                 |
| `gen-ipa-docs` output differs in CI                  | The generated files were edited by hand or not regenerated after changing a condition or description |
| `npx jest` fails inside `tools/spectral/ipa`         | Run `npm test` from the repository root                                                              |
