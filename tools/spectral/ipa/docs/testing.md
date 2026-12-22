# Testing IPA rules

IPA validation code is tested with [Jest](https://jestjs.io/). Run everything from the **repository root**, where Jest is configured:

```sh
npm test                          # all tests
npm test -- IPA113SingletonHasNoId  # tests whose file name matches
```

## Rule tests

Each custom function has a test in [`__tests__/`](../__tests__) named after it, using the [`testRule`](../__tests__/__helpers__/testRule.js) helper:

```js
import testRule from './__helpers__/testRule';
import { DiagnosticSeverity } from '@stoplight/types';

testRule('xgen-IPA-113-reset-method-only-on-singleton-resources', [
  {
    name: 'valid reset on singleton resource',
    document: { paths: { '/resource/{exampleId}/singleton': { get: {} }, '/resource/{exampleId}/singleton:reset': { post: {} } } },
    errors: [],
  },
  {
    name: 'invalid reset on non-singleton resource',
    document: { paths: { '/resource': { get: {}, post: {} }, '/resource:reset': { post: {} } } },
    errors: [
      {
        code: 'xgen-IPA-113-reset-method-only-on-singleton-resources',
        message: 'The :reset custom method must only be defined on singleton resources.',
        path: ['paths', '/resource:reset'],
        severity: DiagnosticSeverity.Error,
      },
    ],
  },
]);
```

- The helper loads the ruleset file from the rule name: `xgen-IPA-113-...` loads `rulesets/IPA-113.yaml`, and runs only that rule.
- `errors` must match in number, `code`, `message` (matched with Jest `toMatch`: a string is a substring match, a regular expression also works), `path` and `severity`. An empty array asserts no errors.
- Cover at least: a valid case, an invalid case, and an exception (`x-xgen-IPA-exception`) case. A rule that allows exceptions also reports an exception on a component that adopts the rule as unnecessary, so test that too.
- For rules that depend on real spec shapes, put a trimmed excerpt in `__tests__/__fixtures__/` and read it with `fs`, so CI does not depend on files outside the repository.

## Utility and condition tests

- Helpers and utils are tested in [`__tests__/utils/`](../__tests__/utils), for example `resourceEvaluation.test.js`.
- Every condition needs a definition and at least one `match` and one `noMatch` example. `__tests__/utils/conditions.test.js` runs them all, so there is no separate test to write.

## Checking that a change does not alter results

For a refactor of the ruleset, `ipa-snapshot-compare.js` lints a spec with the ruleset at a git ref and with this checkout, and reports per rule which findings and collector entries (violations, adoptions, exceptions) were gained or lost. It exits 1 on any difference.

```sh
node tools/spectral/ipa/scripts/ipa-snapshot-compare.js --spec openapi/v2.json --base origin/main
```

- The ref is checked out into a temporary worktree that is removed afterwards, so your working tree is not touched. Nothing needs building.
- Without `--head`, the head is this checkout as it is now, including uncommitted changes. Pass `--head <git-ref>` to compare two refs.
- Add `--verbose` to list the entries. A full run on `openapi/v2.json` takes about 15 seconds.
- On pull requests that change `tools/spectral/ipa/`, the `IPA Rule Results Comment` workflow runs the same comparison against the base branch and posts the per-rule counts on `openapi/.raw/v2.json` as a comment on pull requests from this repository, updated on each push, including a push that removes all IPA changes. A failed comparison never fails the pull request: the comment is marked out of date and the error is in the workflow run. Pull requests from forks get the report in the job summary instead.
