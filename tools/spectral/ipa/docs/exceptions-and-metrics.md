# Exceptions, adoptions and violations

Every rule evaluation produces exactly one of three results for a component, and the metrics collector records it:

- **adoption**: the component follows the rule
- **violation**: it does not, and Spectral reports the errors
- **exception**: it does not, but the component carries an `x-xgen-IPA-exception` for the rule

If a component adopts the rule but has an exception for it, the exception is reported as unnecessary so it gets removed.

Rules built with `defineRule` get all of this automatically, see [define-rule-and-conditions.md](define-rule-and-conditions.md). The rest of this page explains the model, and the older function style that rules not yet migrated still use.

## Exceptions

Exceptions are [custom OAS extensions](https://swagger.io/docs/specification/v3_0/openapi-extensions/), not Spectral overrides. They go on the component to exempt, with the rule name and a reason:

```yaml
x-xgen-IPA-exception:
  xgen-IPA-104-resource-has-GET: Legacy API, not used by infrastructure-as-code tooling
```

Some rules allow an exception to be inherited from a parent component. For example, an exception for `xgen-IPA-112-boolean-field-names-avoid-is-prefix` can be set on a schema instead of on each field, and applies to fields defined directly on that schema. Fields in nested inline schemas or in `allOf`, `anyOf` or `oneOf` need their own. Inherited exceptions still count in the metrics. Check the rule's implementation details in [`rulesets/README.md`](../rulesets/README.md) to see whether it supports inheritance.

## Choosing the component level

Decide at which component the exception can be defined. Adoption, violation and exception are all collected at that same component and the same JSON path.

1. Find where the thing being checked lives in the spec. `enum` values live in a schema, so the component is the schema `components/schemas/SchemaName`.
2. The exception goes on that component:

   ```yaml
   SchemaName:
     type: string
     enum: [queued, inProgress]
     x-xgen-IPA-exception:
       xgen-IPA-123-enum-values-must-be-upper-snake-case: Schema predates IPA validation
   ```

3. The `path` of the errors and the path used for collection must be the same, either the rule's `path` or a path derived from it.

Exceptions can sit at these levels: resource, path, operation (HTTP method), parameter, response, request body, schema, schema property, tag. Use `exceptionTarget` in `defineRule` when the object that carries the exception is not the rule's input.

## `given` and `then` in the ruleset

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

Copy `severity` and the `message` link format from the neighbouring rules in the same `IPA-XXX.yaml`.

## Older function style

Rules not yet migrated to `defineRule` are plain Spectral functions that collect results with the helpers in [`collectionUtils.js`](../rulesets/functions/utils/collectionUtils.js). Do not write new rules this way; this section is for reading and migrating them.

A Spectral custom function is `export default (input, options, context)`:

- `input`: the component selected by `given` and `then.field`
- `options`: the rule's `functionOptions`, if any
- `context`: `context.path` is the JSON path array of the input, `context.documentInventory` holds the whole spec (`resolved` or `unresolved`, pick by what the rule needs), `context.rule.name` is the rule name

```js
import { evaluateAndCollectAdoptionStatus, handleInternalError } from './utils/collectionUtils.js';

export default (input, _options, { path, rule }) => {
  const ruleName = rule.name;
  const errors = checkViolationsAndReturnErrors(input, path, ruleName);
  return evaluateAndCollectAdoptionStatus(errors, ruleName, input, path);
};

function checkViolationsAndReturnErrors(enums, path, ruleName) {
  try {
    return enums.flatMap((value, index) =>
      isUpperSnakeCase(value) ? [] : [{ path: [...path, index], message: `${value} is not in UPPER_SNAKE_CASE` }]
    );
  } catch (e) {
    return handleInternalError(ruleName, path, e);
  }
}
```

Helpers:

- `evaluateAndCollectAdoptionStatus(errors, ruleName, object, jsonPath)`: collects the adoption, violation or exception. `object` is where the exception may be, `jsonPath` where to collect.
- `evaluateAndCollectAdoptionStatusWithInheritedException(errors, ruleName, parentObject, jsonPath)`: for exceptions inherited from a parent.
- `evaluateAndCollectAdoptionStatusWithoutExceptions(errors, ruleName, jsonPath)`: for rules that do not allow exceptions.
- `handleInternalError(ruleName, path, error)`: returns an error entry for an unexpected failure so the lint run does not crash.

A rule collects only one of adoption, violation or exception per evaluation. A violation can carry several messages: put them in the `errors` array. `input` is assumed defined, so do not check it for existence.
