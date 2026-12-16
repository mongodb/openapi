# Adding or changing an IPA rule

Run every command from the repository root. Use a recent rule as a model, for example `rulesets/functions/IPA104EachResourceHasGetMethod.js` with `__tests__/IPA104EachResourceHasGetMethod.test.js`.

## Checklist

1. **Decide the component level.** Which component carries the exception, for example a path item, an operation, a schema or a property? Adoption, violation and exception are all collected there. See [exceptions-and-metrics.md](exceptions-and-metrics.md#choosing-the-component-level).
2. **Write the function** in `rulesets/functions/IPA<number><PascalCaseName>.js` with `defineRule`. See [define-rule-and-conditions.md](define-rule-and-conditions.md). Reuse existing conditions from `rulesets/functions/utils/conditions/`. Add a condition only if none fits.
3. **Register it in the ruleset** `rulesets/IPA-<number>.yaml`:
   - add the function file name (without `.js`) to the `functions:` list
   - add the rule under `rules:` named `xgen-IPA-<number>-<kebab-case-name>`, with `description`, `message`, `severity`, `given` and `then.function` (see [Choosing `given` and `then`](#choosing-given-and-then))
   - copy `severity` and the `message` link format from the neighbouring rules in the same file
   - a new IPA number needs a new `rulesets/IPA-<number>.yaml` and an entry in `ipa-spectral.yaml` `extends:`
4. **Write the test** `__tests__/IPA<number><PascalCaseName>.test.js` with `testRule('<rule name>', [...])`. Cover a valid case, an invalid case with the exact `message` and `path`, and an exception case. See [testing.md](testing.md).
5. **Run the tests:** `npm test`.
6. **Regenerate the docs:** `npm run gen-ipa-docs`, and commit the changes to `rulesets/README.md` and `rulesets/CONDITIONS.md`. Do not edit those two files by hand.
7. **Format and lint:** `npm run format` and `npm run lint-js`.
8. **Open the PR** with a conventional title scoped to IPA, for example `feat(ipa): add IPA-XXX rule for ...`. CI requires the pattern `^[a-z]+\(ipa\): .+$`.

## Choosing `given` and `then`

`given` and `then` in the rule's yaml decide what the function receives:

**The rule evaluates an object as a whole.** `input` is the object and `path` is for example `['paths', '<pathKey>', 'get']`.

```yaml
xgen-IPA-xxx-rule-name:
  description: 'Rule description'
  message: '{{error}} https://mdb.link/mongodb-atlas-openapi-validation#xgen-IPA-xxx-rule-name'
  severity: error
  given: '$.paths[*].get'
  then:
    function: 'IPAxxxRuleName'
```

**The rule evaluates the keys of an object.** Use `field: '@key'`, and `input` is the key string, for example `/api/atlas/v2/groups`, with `path` `['paths', '/api/atlas/v2/groups']`.

```yaml
  given: '$.paths'
  then:
    field: '@key'
    function: 'IPAxxxRuleName'
```

**Parameterized rules.** `functionOptions` are passed to the function as the second argument.

```yaml
  then:
    function: 'IPAxxxRuleName'
    functionOptions:
      option1: 'value1'
```

## What not to touch

- `CHANGELOG.md`, the version in `package.json` and `package-lock.json`. Only a release PR changes them, see [releasing.md](releasing.md).
- The generated sections of `rulesets/README.md` and `rulesets/CONDITIONS.md`.

## Common failures

- **The rule never reports anything, or Spectral cannot find the function.** The function is missing from `functions:` in the yaml, or the file name and the entry differ.
- **`testRule` cannot find the rule.** It loads the ruleset file from the rule name, so `xgen-IPA-113-...` must be in `IPA-113.yaml`.
- **A condition test fails because of a missing example.** Every condition needs at least one `match` and one `noMatch` example.
- **`gen-ipa-docs` output differs in CI.** The generated files were edited by hand, or not regenerated after changing a condition or description.
- **`npx jest` fails inside `tools/spectral/ipa`.** Run `npm test` from the repository root.
