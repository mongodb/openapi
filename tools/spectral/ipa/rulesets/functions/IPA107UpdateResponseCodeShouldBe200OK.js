import { evaluateAndCollectAdoptionStatus } from './utils/collectionUtils.js';
import {
  getResourcePathItems,
  isResourceCollectionIdentifier,
  isSingleResourceIdentifier,
  isSingletonResource,
} from './utils/resourceEvaluation.js';
import { isNonLegacyLongRunningOperation } from './utils/longRunningOperations.js';
import { checkResponseCodeAndReturnErrors } from './utils/validations/checkResponseCodeAndReturnErrors.js';

const ERROR_MESSAGE =
  'The Update method response status code should be 200 OK. This method either lacks a 200 OK response or defines a different 2xx status code.';

export default (input, _, { path, documentInventory, rule }) => {
  const resourcePath = path[1];
  const oas = documentInventory.resolved;
  const resourcePaths = getResourcePathItems(resourcePath, oas.paths);
  const ruleName = rule.name;

  if (
    !isSingleResourceIdentifier(resourcePath) &&
    !(isResourceCollectionIdentifier(resourcePath) && isSingletonResource(resourcePaths))
  ) {
    return;
  }

  // An Update that starts a long-running operation returns 202 Accepted and is validated by the IPA-132 rules
  if (isNonLegacyLongRunningOperation(input)) {
    return;
  }

  const errors = checkResponseCodeAndReturnErrors(input, '200', path, ruleName, ERROR_MESSAGE);
  return evaluateAndCollectAdoptionStatus(errors, ruleName, input, path);
};
