// @ts-check
import { defineRule } from './utils/defineRule.js';
import { not } from './utils/conditions/registry.js';
import { isInstance } from './utils/conditions/path.js';
import { isLongRunningOperation } from './utils/conditions/lro.js';

const ERROR_MESSAGE = 'DELETE method should return 204 No Content status code.';

export default defineRule({
  appliesTo: [isInstance, not(isLongRunningOperation)],
  check: ({ input, path }) => {
    const responses = input.responses;
    // A 204 must be defined, and no other 2xx response
    if (!responses || !responses['204'] || Object.keys(responses).some((key) => key.startsWith('2') && key !== '204')) {
      return [{ path, message: ERROR_MESSAGE }];
    }
    return [];
  },
});
