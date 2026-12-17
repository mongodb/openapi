# Writing a rule with `defineRule` and conditions

New and changed rules use [`defineRule`](../rulesets/functions/utils/defineRule.js). A rule declares the named **conditions** it applies under, and its `check` only does the check. A condition is a named, reusable yes/no question about a component, for example "singleton resource" or "read-only resource". Conditions live in [`rulesets/functions/utils/conditions`](../rulesets/functions/utils/conditions) with a plain-English definition and examples that run as tests.

Adoptions, violations and exceptions are collected for you from what `check` returns, reading `x-xgen-IPA-exception` from the input or from `exceptionTarget`.

## A rule

```js
// @ts-check
import { defineRule } from './utils/defineRule.js';
import { isSingleton } from './utils/conditions/resource.js';
import { hasDeleteMethod } from './utils/resourceEvaluation.js';

const ERROR_MESSAGE = 'Singleton resources must not define the Delete standard method.';

export default defineRule({
  appliesTo: [isSingleton],
  check: ({ input, path }) => (hasDeleteMethod(input) ? [{ path, message: ERROR_MESSAGE }] : []),
});
```

- `appliesTo`: conditions that must all hold, evaluated in order. The first that fails skips the rule, so a later condition may assume the earlier ones held. Combine with `allOf`, `anyOf` and `not` from `conditions/registry.js`.
- `check(ctx)`: returns the errors Spectral reports, or `[]` when the component adheres. Do not check `ctx.input` for existence, it is defined when the rule runs.
- `checkUses`: conditions the check evaluates itself, for example to pick an error message. They do not affect where the rule applies and are listed for the generated docs.
- `exceptionTarget(ctx)`: the object that carries the exception, defaults to the input. Use it when the exception lives on another object, for example `ctx.pathItem`.
- `document`: `'resolved'` (default) or `'unresolved'`. Use the unresolved document when the rule needs to see `$ref`s.
- `onInternalError`: what happens if `check` throws: `'violation'` (default), `'return'` or `'throw'`. With `'throw'` the exception ends the lint run, so for that component the count of entered equals outcomes in a trace does not hold.
- `beforeCheck`: runs once the rule applies, outside any try, for failures that must stop the lint run.

## `RuleContext`

`check` and conditions receive a [`RuleContext`](../rulesets/functions/utils/ruleContext.js):

| Member                | Meaning                                                                    |
| --------------------- | -------------------------------------------------------------------------- |
| `input`, `options`    | What Spectral passed, and the rule's `functionOptions`                     |
| `path`                | JSON path array of the input, for example `['paths', '/groups', 'get']`    |
| `resourcePath`        | The path key, `path[1]`                                                    |
| `resourcePathItems`   | All path items of the resource, see [resource-evaluation.md](resource-evaluation.md) |
| `pathItem`, `oas`     | The path item at `resourcePath`, and the document the rule reads           |
| `is(condition)`       | Evaluates a condition on this context                                      |
| `atPath(resourcePath)`| A context for another path, for example the base resource of a custom method |

## Writing a condition

```js
export const isReset = defineCondition({
  id: 'path.isResetMethod', // '<subject>.<name>'; the subject is path, resource, operation, response, ...
  label: 'the path is a `:reset` custom method', // completes "Applies when ..." in the generated rule docs
  subject: 'path',
  definition: 'The path is a custom method named `reset`, e.g. `/groups/{groupId}/settings:reset`.',
  fn: (ctx) => isResetMethod(ctx.resourcePath),
  examples: {
    match: [{ path: ['paths', '/api/atlas/v2/groups/{groupId}/settings:reset'] }],
    noMatch: [{ path: ['paths', '/api/atlas/v2/groups/{groupId}/settings'] }],
  },
});
```

- An example is a rule context fixture: `path`, and `paths` for the document's paths. A `note` says what makes it match or not, and shows in the glossary.
- A condition that throws fails the whole lint run, so it must not throw on a component it was not meant for. Put the conditions it relies on before it in `appliesTo`.
- Reuse an existing condition. If a rule needs a different definition of the same concept, add a condition with `variantOf` and a `divergence` note instead of changing the shared one.
- Combine conditions with `of: allOf(...)`, as `resource.isSingleton` does.
- "Applies to" in `rulesets/README.md` and `rulesets/CONDITIONS.md` are generated from `label`s and `note`s by `npm run gen-ipa-docs`. Do not describe where a rule applies in its yaml description.

## Tracing rules and conditions

To see the effect of rules and conditions on a spec (see the header of each script for options):

- `node tools/spectral/ipa/scripts/ipa-report.js funnel --spec <oas-file> --rule <name>`: how many components each condition excludes, and the outcomes. `--by-team` splits the counts by `x-xgen-owner-team`.
- `node tools/spectral/ipa/scripts/ipa-report.js conditions --spec <oas-file>`: how many paths match each path-level condition (conditions on paths, resources and path items; conditions on operations, responses and media types are not listed), and which rules use it.
- `node tools/spectral/ipa/scripts/ipa-report.js diff --spec <oas-file> --base <git-ref>`: what changes when a definition changes. Both sides must include rule tracing; `--base-dir` takes an existing checkout instead of a ref.

The reports turn tracing on themselves. To record a trace from a normal run, set `IPA_TRACE=1`; it is off by default and does not change findings.
