# Copilot Review Guidelines

## IPA Developement guidelines

These guidelines should be applied only to changes within the following folders:
- `tools/spectral/ipa/`
 
Ensure that the changes being reviewed or implemented are within these specified folders. If changes are outside these folders, these guidelines do not apply.

### Role and Expertise
When reviewing IPA rule implementations, act as a Node.js Software Engineer with expert knowledge in OpenAPI specifications and Spectral validation framework. Focus on ensuring rules are functional and well-documented.

### Review Checklist
When reviewing IPA rule implementations, verify:
- `severity` and the `message` format match the neighbouring rules in the same `IPA-XXX.yaml`
- New or changed rules use `defineRule` with named conditions, not the raw `(input, options, context)` signature
- The rule is in the ruleset's `functions:` list and `rules:`, has a test, and `rulesets/README.md` and `CONDITIONS.md` were regenerated with `npm run gen-ipa-docs` and not edited by hand
- `CHANGELOG.md`, the `package.json` version and `package-lock.json` are not changed outside a release PR
- Exceptions are properly placed on the given object
- Rules follow the proper format (order of checks and method names)
- Appropriate use of resolved or unresolved Spectral documents
- No redundant JavaScript checks for undefined inputs
- Code follows latest Node.js best practices

### Implementation Guidelines
Ensure the rule follows this structure:
- Proper determination of component level for rule processing
- Consistent collection of exceptions, adoptions, and violations at the same component level
- With `defineRule`, adoptions, violations and exceptions are collected for you; `exceptionTarget` points at the object that carries the exception. Rules not yet migrated use `evaluateAndCollectAdoptionStatus` from #file:tools/spectral/ipa/rulesets/functions/utils/collectionUtils.js
- See the guides in #file:tools/spectral/ipa/AGENTS.md

### Context

Please refer to the example IPA (OpenAPI standard) implementations. The first is a recent `defineRule` rule, the rest are older style:
- #file:tools/spectral/ipa/rulesets/functions/IPA104EachResourceHasGetMethod.js
- #file:tools/spectral/ipa/__tests__/IPA104EachResourceHasGetMethod.test.js
- #file:tools/spectral/ipa/__tests__/IPA102CollectionIdentifierCamelCase.test.js
- #file:tools/spectral/ipa/rulesets/IPA-102.yaml
- #file:/tools/spectral/ipa/rulesets/functions/IPA102CollectionIdentifierCamelCase.js
