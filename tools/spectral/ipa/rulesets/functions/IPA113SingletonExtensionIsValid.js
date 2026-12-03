import { evaluateAndCollectAdoptionStatusWithoutExceptions } from './utils/collectionUtils.js';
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

export default (input, _, { path, rule, documentInventory }) => {
  const ruleName = rule.name;
  const resourcePath = path[1];

  if (input === null || typeof input !== 'object' || !(SINGLETON_EXTENSION in input)) {
    return;
  }

  const errors = checkViolationsAndReturnErrors(
    input,
    resourcePath,
    path,
    documentInventory.resolved?.paths?.[resourcePath],
    documentInventory.resolved?.paths
  );
  return evaluateAndCollectAdoptionStatusWithoutExceptions(errors, ruleName, path);
};

function checkViolationsAndReturnErrors(pathItem, resourcePath, path, resolvedPathItem, allPathItems = {}) {
  const fieldPath = [...path, SINGLETON_EXTENSION];
  if (pathItem[SINGLETON_EXTENSION] !== true) {
    return [{ path: fieldPath, message: `${SINGLETON_EXTENSION} must be set to true.` }];
  }
  if (
    isCustomMethodIdentifier(resourcePath) ||
    !isResourceCollectionIdentifier(resourcePath) ||
    !isRootLevelResource(resourcePath)
  ) {
    return [
      {
        path: fieldPath,
        message: `${SINGLETON_EXTENSION} is only allowed on a top-level resource path such as /me. Singletons with a parent do not need it.`,
      },
    ];
  }
  if (hasPostMethod(pathItem)) {
    return [
      {
        path: fieldPath,
        message: `${SINGLETON_EXTENSION} is not allowed on a resource with a Create (POST) method, singleton resources must not define Create.`,
      },
    ];
  }
  const hasNonCustomMethodSubPaths = Object.keys(getResourcePathItems(resourcePath, allPathItems)).some(
    (p) => p !== resourcePath && !isCustomMethodIdentifier(p)
  );
  if (hasNonCustomMethodSubPaths) {
    return [
      {
        path: fieldPath,
        message: `${SINGLETON_EXTENSION} is not allowed on a resource with an instance path such as ${resourcePath}/{id}. A singleton only has custom method paths besides its own path.`,
      },
    ];
  }
  if (getHasPaginationQueryParams(resolvedPathItem) || getResponseIsListOrPaginated(resolvedPathItem)) {
    return [
      {
        path: fieldPath,
        message: `${SINGLETON_EXTENSION} is not allowed on a resource whose Get response is an array or a paginated list, or that has the pageNum or itemsPerPage query parameters. A singleton returns a single resource.`,
      },
    ];
  }
  return [];
}

function getHasPaginationQueryParams(pathItem) {
  return (pathItem?.get?.parameters ?? []).some(
    (param) => param?.in === 'query' && PAGINATION_QUERY_PARAMS.includes(param.name)
  );
}

function getResponseIsListOrPaginated(pathItem) {
  const responses = pathItem?.get?.responses ?? {};
  return Object.entries(responses)
    .filter(([code]) => code.startsWith('2'))
    .flatMap(([, response]) => Object.values(response?.content ?? {}))
    .map((mediaType) => mediaType?.schema)
    .some((schema) => schema && typeof schema === 'object' && (schemaIsPaginated(schema) || schemaIsArray(schema)));
}
