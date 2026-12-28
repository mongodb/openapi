// @ts-check
import { defineRule } from './utils/defineRule.js';
import { isInstance } from './utils/conditions/path.js';

const ERROR_MESSAGE = 'DELETE method should return an empty response. The response should not have a schema property.';

export default defineRule({
  appliesTo: [isInstance],
  // input is the 204 response object; one error per media type that defines a schema
  check: ({ input, path }) =>
    Object.entries(input.content ?? {})
      .filter(([, mediaTypeObject]) => mediaTypeObject && mediaTypeObject.schema)
      .map(([contentType]) => ({ path, message: `Error found for ${contentType}: ${ERROR_MESSAGE}` })),
});
