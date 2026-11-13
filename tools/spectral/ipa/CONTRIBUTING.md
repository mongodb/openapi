# Contributing to MongoDB IPA Validation

Thank you for your interest in contributing! We welcome contributions of all kinds—bug fixes, new features, documentation improvements, and more.

> **Note:** For MongoDB engineers, please review https://go/ipa-validation-internal-wiki for additional information.

---
## IPA Rule Development

The rule validations are custom JS functions (see [/rulesets/functions](https://github.com/mongodb/openapi/tree/main/tools/spectral/ipa/rulesets/functions)). To learn more about custom functions, refer to the [Spectral Documentation](https://docs.stoplight.io/docs/spectral/a781e290eb9f9-custom-functions).

The custom rule implementation allows for:

- Advanced validations not available using the standard Spectral rules
- Custom exception handling
- Metrics collection

### Exceptions

Instead of using the [Spectral overrides approach](https://docs.stoplight.io/docs/spectral/293426e270fac-overrides), we use [custom OAS extensions](https://swagger.io/docs/specification/v3_0/openapi-extensions/) to handle exceptions to IPA validation rules. Exception extensions are added to the component which should be exempted, with the Spectral rule name and a reason.

```
"x-xgen-IPA-exception": {
    "xgen-IPA-104-resource-has-GET": "Legacy API, not used by infrastructure-as-code tooling",
}
```

Some rules allow an exception to be inherited from a parent component. For example, an exception for `xgen-IPA-112-boolean-field-names-avoid-is-prefix` can be set on a schema instead of on each of its fields, and applies to all fields defined directly on that schema. Fields in nested inline schemas or in `allOf`, `anyOf` or `oneOf` composition need their own exception. Inherited exceptions are still counted in the IPA metrics. See the rule's implementation details in the [rulesets README](https://github.com/mongodb/openapi/tree/main/tools/spectral/ipa/rulesets/README.md) to check whether it supports inherited exceptions.

---
## Testing

- IPA Validation related code is tested using [Jest](https://jestjs.io/)
- Each custom validation function has tests, located in [/\_\_tests\_\_](https://github.com/mongodb/openapi/tree/main/tools/spectral/ipa/__tests__). They use the test hook [testRule.js](https://github.com/mongodb/openapi/blob/main/tools/spectral/ipa/__tests__/__helpers__/testRule.js) as a common approach for Spectral rule testing
- Helper/util functions are tested as well, see [/\_\_tests\_\_/utils](https://github.com/mongodb/openapi/tree/main/tools/spectral/ipa/__tests__/utils)

Install necessary dependencies with `npm install` if you haven't already. All Jest tests can be run with:

```
npm run test
```

To run a single test, in this case `singletonHasNoId.test.js`:

```
npm run test -- singletonHasNoId
```
---

### Checking that a change does not alter results

For a refactor of the ruleset, `ipa-snapshot-compare.js` lints a spec with the ruleset at a git ref and with this checkout, and reports per rule which findings and collector entries (violations, adoptions, exceptions) were gained or lost. It exits 1 on any difference.

```
node tools/spectral/ipa/scripts/ipa-snapshot-compare.js --spec openapi/v2.json --base origin/main
```

- The ref is checked out into a temporary worktree that is removed afterwards, so your working tree is not touched. Nothing needs building.
- Without `--head`, the head is this checkout as it is now, including uncommitted changes. Pass `--head <git-ref>` to compare two refs.
- Add `--verbose` to list the entries. A full run on `openapi/v2.json` takes about 15 seconds.

## Code Style

- Use [Prettier](https://prettier.io/) for code formatting

```
npx prettier . --write
```

- [ESLint](https://eslint.org/) is being used for linting
---

## Pull Request Checklist

- [ ] Ensure that code builds and CI tests pass
- [ ] Add or update unit tests as needed
- [ ] Update documentation (if applicable)
- [ ] Ensure that PR title is conventional and scoped to IPA (ie: `fix(ipa): my fix`)

```
npm run gen-ipa-docs
```

- [ ] Reference related issues (e.g., Closes #123)

---

## IPA Package Release

A new version of the IPA package will be released when the version in the package.json is changed. To release a new version:

- [ ] Ensure your branch is clean and you have no outstanding changes. Release PRs should only contain the updated changelog and edits to the package.json and package-lock.json
- [ ] Determine whether your update is major/minor/patch. We follow [semantic versioning](https://semver.org/) custom to the ruleset where: 
    - major (X.0.0) - Changes in behaviour to existing rules, breaking changes
    - minor (0.X.0) - New rules or custom extensions
    - patch (0.0.X) - Backwards-compatible bug fixes 
- [ ] Update the version number in package.json
- [ ] Run `npm install --package-lock-only` from `tools/spectral/ipa` to sync the version in package-lock.json (it appears twice: top-level and under `packages[""]`) and commit the changes. CI fails if the lockfile version does not match package.json.
- [ ] Run `npm run gen-ipa-changelog` and commit the changes. The changelog must be updated alongside a new release.
- [ ] Open a PR and ensure the title is conventional and scoped to IPA (ie: `ci(ipa): release new version x.x.x`)

When your PR is approved and merged to main, the package will be automatically published to the NPM registry.

---
## Getting Started with IPA Rule Development

#### Custom Rule Function Signature

Spectral custom rule functions follow this format:

```js
export default (input, options, context)
```

- `input`: The current component from the OpenAPI spec. Derived from the given and field values in the rule definition.
- `options`: Optional input options passed from the rule definition.
- `context`: Additional input context such as the OAS being evaluated, the following properties are commonly used:
  - `context.path`: JSONPath array to the current component.
  - `context.documentInventory`: The entire OpenAPI specification (use `resolved` or `unresolved` depending on rule context).

To learn more about Spectral custom functions, see the [Spectral Documentation](https://docs.stoplight.io/docs/spectral/a781e290eb9f9-custom-functions).

---

### Where a Rule Applies: Conditions and `defineRule`

A rule function usually decides where it applies with early `return`s, which every rule words its own way and which record nothing. With [`defineRule`](./rulesets/functions/utils/defineRule.js) a rule declares the **conditions** it applies under, and its check only does the check. A condition is a named, reusable yes/no question about a component. Concepts such as "singleton resource", "read-only resource" or "single resource path" are defined once, in [`rulesets/functions/utils/conditions`](./rulesets/functions/utils/conditions), each with a plain-English definition and examples that run as tests:

```js
import { defineRule } from './utils/defineRule.js';
import { not } from './utils/conditions/registry.js';
import { isReadOnly, isSingleton } from './utils/conditions/resource.js';

export default defineRule({
  appliesTo: [isSingleton, not(isReadOnly)],
  check: ({ input, path }) => (hasPutMethod(input) || hasPatchMethod(input) ? [] : [{ path, message: ERROR_MESSAGE }]),
});
```

- `appliesTo` conditions are evaluated in order. If one does not hold, the rule does not apply and the check does not run. Combine conditions with `allOf`, `anyOf` and `not`.
- A condition that throws fails the whole lint run, so a condition must not throw on a component it was not meant for. Put the conditions it relies on before it in `appliesTo`: evaluation stops at the first one that does not hold. A `check` that throws is reported according to `onInternalError`, below.
- `check` receives a `RuleContext` with the `input`, `options`, `path`, and values derived from them such as `resourcePath` and `resourcePathItems`, computed once per call. It returns the validation errors, as a rule function does today.
- Adoptions, violations and exceptions are collected for you from what `check` returns, reading `x-xgen-IPA-exception` from the input (or from `exceptionTarget`). `onInternalError` (`'violation'`, `'return'`, `'throw'`) sets what happens if `check` throws, and `beforeCheck` runs outside that try for a failure that must stop the lint run.
- The rule's "Applies to" section in [`rulesets/README.md`](./rulesets/README.md) and the glossary [`rulesets/CONDITIONS.md`](./rulesets/CONDITIONS.md) are generated by `npm run gen-ipa-docs` from the conditions' `label`s and the examples' `note`s, so don't describe where a rule applies in its YAML description.
- Reuse an existing condition where possible. If a rule needs a different definition of the same concept, add a condition with `variantOf` and a `divergence` note rather than changing the shared one.

To see the effect of rules and conditions on a spec (see the header of each script for options):

- `node tools/spectral/ipa/scripts/ipa-report.js funnel --spec <oas-file> --rule <name>`: how many components each condition excludes, and the outcomes. `--by-team` splits the counts by `x-xgen-owner-team`.
- `node tools/spectral/ipa/scripts/ipa-report.js conditions --spec <oas-file>`: how many paths match each condition, and which rules use it.
- `node tools/spectral/ipa/scripts/ipa-report.js diff --spec <oas-file> --base <git-ref>`: what changes when a definition changes. Both sides must include rule tracing; `--base-dir` takes an existing checkout instead of a ref.

The reports turn tracing on themselves. To record a trace from a normal run, set `IPA_TRACE=1`; it is off by default and does not change findings.

To check that a refactor changes no result, see [Checking that a change does not alter results](#checking-that-a-change-does-not-alter-results).

### Resource & Singleton Evaluation

In IPA Spectral validation, a **resource** is typically identified using a *resource collection path*, such as `/resource`.

The conditions above wrap the following utility functions, which rules not yet built with `defineRule` use directly:

####  Retrieve Resource Path Items

Use [`getResourcePathItems`](https://github.com/mongodb/openapi/blob/99823b3dfd315f892c5f64f1db50f2124261929c/tools/spectral/ipa/rulesets/functions/utils/resourceEvaluation.js#L143) to retrieve all relevant path objects for a given resource:

- Returns path objects for:
  - Resource collection path: `/resource`
  - Single resource path: `/resource/{someId}`
  - Custom method paths:
    - `/resource/{someId}:customMethod`
    - `/resource:customMethod`

####  Determine if Resource is a Singleton

Use [`isSingletonResource`](https://github.com/mongodb/openapi/blob/99823b3dfd315f892c5f64f1db50f2124261929c/tools/spectral/ipa/rulesets/functions/utils/resourceEvaluation.js#L71) to check if the resource behaves as a singleton. Pass the object returned by `getResourcePathItems`.

#### Identify Resource Collection or Single Resource Paths

Use the following helpers to check the type of a path:

- [`isResourceCollectionIdentifier`](https://github.com/mongodb/openapi/blob/99823b3dfd315f892c5f64f1db50f2124261929c/tools/spectral/ipa/rulesets/functions/utils/resourceEvaluation.js#L13): Determines if a path represents a resource collection (e.g., `/resource`).
- [`isSingleResourceIdentifier`](https://github.com/mongodb/openapi/blob/99823b3dfd315f892c5f64f1db50f2124261929c/tools/spectral/ipa/rulesets/functions/utils/resourceEvaluation.js#L31): Determines if a path represents a single resource (e.g., `/resource/{someId}`).

> **Note:** Paths such as `/resource/resource` or `/resource/{id}/{id}` are not recognized as valid resource or single resource identifiers using `isResourceCollectionIdentifier` or `isSingleResourceIdentifier`.

### Collecting Adoption, Violation, or Exception

#### Rule Design Guidance

As a rule developer, you need to define:

- What qualifies as a **violation**?
- What qualifies as an **adoption**?
- When should an **exception** be collected?

---
#### Helper Functions

Use the following helper function from the `collectionUtils` module:

[`evaluateAndCollectAdoptionStatus(errors, ruleName, object, jsonPath)`](https://github.com/mongodb/openapi/blob/cd4e085a68cb3bb6078e85dba85ad8ce1674f7da/tools/spectral/ipa/rulesets/functions/utils/collectionUtils.js#L14)

Passing the validation errors, the name of the rule, the object (which may contain an exception), and the path to the object, the helper function will collect adoptions, violations and exceptions accordingly. If the object adopts the rule (i.e. there are no errors passed) but the object has an exception. An error message will be returned informing the developer to remove the unnecessary exception.

The helper [`evaluateAndCollectAdoptionStatusWithoutExceptions(errors, ruleName, jsonPath)`](https://github.com/mongodb/openapi/blob/cd4e085a68cb3bb6078e85dba85ad8ce1674f7da/tools/spectral/ipa/rulesets/functions/utils/collectionUtils.js#L32) is used for reporting rule adoptions and violations (exceptions will be ignored - used for rules that do not allow exceptions).

---

#### How to Decide the component level at which the rule will be processed

##### Collect the Exemption

When designing a rule, it is important to decide at which component level the rule exemption can be defined. It will also define the component level the adoption and violation will be collected.

**Decision Process**:

1. Identify where the component is defined in the OpenAPI specification. For instance, `enum` values are typically defined under the `schema` level in the OpenAPI spec.

**Example OpenAPI Spec**:
```yaml
"schemaName": {
  "type": "string",
  "enum": [
    "ABC_ENUM",
    "DEF_ENUM"
  ]
}
```
2. Determine the component level for the rule exemption. In this case, it would be `schemaName` in the OpenAPI spec.
```yaml
"schemaName": {
  "type": "string",
  "description": "Description",
  "readOnly": true,
  "enum": ["queued", "inProgress", "completed", "failed"],
  "x-xgen-IPA-exception": {
    "xgen-IPA-123-enum-values-must-be-upper-snake-case": "Schema predates IPA validation"
  }
}
```
3. In the rule implementation, use the `evaluateAndCollectAdoptionStatus(errors, ruleName, object, jsonPath)` helper function to collect adoptions, violations and exceptions. The `object` here is what you get when you traverse the path defined by the `jsonPath`. In this example, `jsonPath` would be `['components', 'schemas', 'SchemaName]`.

Exceptions can be defined at different levels, such as:
- Resource level
- Path level
- Operation (HTTP method) level
- Parameter level
- Response level
- Request body level
- Schema level
- Schema property level
- Tag level

##### Rule Design
Once you have decided on the component for which you want to collect exemptions, you can proceed with the rule design.

Each rule must specify the `given` and `then` fields, which define how the rule will traverse and evaluate the OpenAPI document. These fields should be determined based on the chosen component, ensuring that the rule is applied correctly to the relevant part of the specification.

**Case 1**: The rule evaluates an object as a whole

- If the given parameter targets a specific object (e.g., HTTP methods like get, post, etc.), and we want to pass that object in its entirety to the rule function:
  - The rule function parameters will be:
    - `input`: The object for the current `<pathKey>` the rule is processing
    - `path`: `[‘paths’, ‘<pathKey>’, ‘get’]`

```yaml
xgen-IPA-xxx-rule-name:
  description: "Rule description"
  message: "{{error}} http:://go/ipa/x"
  severity: warn
  given: '$.paths[*].get'
  then:
  function: "customRuleFunction"
```

**Case 2**: The rule evaluates keys of an object

If the given parameter refers to an object, and we want to iterate through its keys (e.g., top-level API paths), use `@key` to pass each key (string) as the input.

- `input`: API endpoint path string such as `/api/atlas/v2/groups`
- `path`: `[‘paths’, ‘/api/atlas/v2/groups’]`

```yaml
xgen-IPA-xxx-rule-name:
  description: "Rule description"
  message: "{{error}} http:://go/ipa/x"
  severity: warn
  given: '$.paths'
  then:
  field: @key
  function: "customRuleFunction"
```

**Case 3**: Parameterized rules

The `functionOptions` in the rule definition can be used to pass additional parameters to your custom rule function. This is useful when you need to configure or provide specific settings to the rule function for more flexible behavior.

- **Example**: Define `functionOptions` within the rule to adjust behavior:

```yaml
xgen-IPA-xxx-rule-name:
  description: "Rule description"
  message: "{{error}} http:://go/ipa/x"
  severity: warn
  given: '$.paths[*].get'
  then:
    function: "customRuleFunction"
    functionOptions:
      option1: "value1"
      option2: "value2"
```

In the custom rule function:
```js
export default (input, opts, { path, documentInventory }) => {
  const { option1, option2 } = opts.functionOptions;
  
  // Use the options in your rule logic
};
```

##### Collect the Adoption and Violation
In IPA rule development, **adoption**, **violation**, and **exception** must be collected at the same component level.

A rule must collect **only one** of the following for each evaluation:
  - An **adoption**
  - A **violation**
  - An **exception**

You can include **multiple error messages** for a violation. To do so:
  - Gather the messages into an array
  - Pass them to `evaluateAndCollectAdoptionStatus`

###### Considerations

- Use the **same `jsonPath`** for:
  - The `path` property in the errors/violations collected
  - The `path` property passed to `evaluateAndCollectAdoptionStatus`

  > 💡 This path should either be the `path` parameter from the rule function or a derived value from it.

- The `input` parameter is assumed to be **defined** when the rule runs. No need to check for its existence.


**Example Rule Implementation**: Enum Case Validation

```js
const RULE_NAME = 'xgen-IPA-xxx-rule-name'

export default (input, opts, { path, documentInventory }) => {
  // Optional filter cases that we do not want to handle
  // Return no response for those cases.
  if (!Array.isArray(input)) {
      return;
  }
  
  // Decide the jsonPath (component level) at which you want to collect exceptions, adoption, and violation
  // It can be "path" parameter of custom rule function
  // Or, a derived path from "path" parameter

  const errors = checkViolationsAndReturnErrors(input);
  
  return evaluateAndCollectAdoptionStatus(errors, RULE_NAME, input, path);
};


// This function can accept "input", "path", "documentInventory", or other derived parameters
function checkViolationsAndReturnErrors(enums){
  try {
    const errors = [];
    enums.forEach((index, enumValue) => {
        if (!isUpperSnakeCase(enumValue)) {
          // Append the enum index to the path to collect multiple errors
          errors.push({
            path: [...path, index],
            message: `${enumValue} is not in UPPER_SNAKE_CASE`,
          });
        }
      });
    }
    return errors;
  } catch(e) {
    // Use common error handler to return useful error messages in case of unexpected failures
    handleInternalError(RULE_NAME, jsonPathArray, e);
  }
}
```
