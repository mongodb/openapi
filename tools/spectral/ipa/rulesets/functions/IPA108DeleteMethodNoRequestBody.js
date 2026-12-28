// @ts-check
import { defineRule } from './utils/defineRule.js';
import { isInstance } from './utils/conditions/path.js';

const ERROR_MESSAGE = 'DELETE method should not have a request body.';

export default defineRule({
  appliesTo: [isInstance],
  onInternalError: 'throw',
  check: ({ input, path }) => (input.requestBody ? [{ path, message: ERROR_MESSAGE }] : []),
});
