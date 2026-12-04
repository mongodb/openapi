// @ts-check
import { defineRule } from './utils/defineRule.js';
import { hasSingletonMarker } from './utils/conditions/path.js';
import { SINGLETON_EXTENSION } from './utils/extensions.js';
import { schemaIsArray, schemaIsPaginated } from './utils/schemaUtils.js';
import {
  getResourcePathItems,
  hasPostMethod,
  isCustomMethodIdentifier,
  isResourceCollectionIdentifier,
  isRootLevelResource,
} from './utils/resourceEvaluation.js';

const PAGINATION_QUERY_PARAMS = ['pageNum', 'itemsPerPage'];

export default defineRule({
  appliesTo: [hasSingletonMarker],
  check: ({ input, path, resourcePath, oas }) => {
    const fieldPath = [...path, SINGLETON_EXTENSION];
    const error = (message) => [{ path: fieldPath, message: `${SINGLETON_EXTENSION} ${message}` }];

    if (input[SINGLETON_EXTENSION] !== true) {
      return error('must be set to true.');
    }
    if (
      isCustomMethodIdentifier(resourcePath) ||
      !isResourceCollectionIdentifier(resourcePath) ||
      !isRootLevelResource(resourcePath)
    ) {
      return error(
        'is only allowed on a top-level resource path such as /me. Singletons with a parent do not need it.'
      );
    }
    if (hasPostMethod(input)) {
      return error(
        'is not allowed on a resource with a Create (POST) method, singleton resources must not define Create.'
      );
    }
    const hasInstancePath = Object.keys(getResourcePathItems(resourcePath, oas.paths)).some(
      (p) => p !== resourcePath && !isCustomMethodIdentifier(p)
    );
    if (hasInstancePath) {
      return error(
        `is not allowed on a resource with an instance path such as ${resourcePath}/{id}. A singleton only has custom method paths besides its own path.`
      );
    }
    if (hasPaginationQueryParams(input) || getResponseIsListOrPaginated(input)) {
      return error(
        'is not allowed on a resource whose Get response is an array or a paginated list, or that has the pageNum or itemsPerPage query parameters. A singleton returns a single resource.'
      );
    }
    return [];
  },
});

function hasPaginationQueryParams(pathItem) {
  return (pathItem.get?.parameters ?? []).some(
    (param) => param?.in === 'query' && PAGINATION_QUERY_PARAMS.includes(param.name)
  );
}

function getResponseIsListOrPaginated(pathItem) {
  return Object.entries(pathItem.get?.responses ?? {})
    .filter(([code]) => code.startsWith('2'))
    .flatMap(([, response]) => Object.values(response?.content ?? {}))
    .map((mediaType) => mediaType?.schema)
    .some((schema) => schema && typeof schema === 'object' && (schemaIsPaginated(schema) || schemaIsArray(schema)));
}
