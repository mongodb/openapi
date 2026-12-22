// @ts-check
import { defineRule } from './utils/defineRule.js';
import { not } from './utils/conditions/registry.js';
import { hasStandardCreateMethod, isGetTarget, isReadOnly } from './utils/conditions/resource.js';

const ERROR_MESSAGE = 'Read-only resources must not define the Delete method.';

// A resource with a Create method is managed and not a true read-only resource; the Create method is evaluated by IPA-106
// Every Delete the rule applies to violates it
export default defineRule({
  appliesTo: [isGetTarget, isReadOnly, not(hasStandardCreateMethod)],
  check: ({ path }) => [{ path, message: ERROR_MESSAGE }],
});
