// @ts-check
import { not } from './utils/conditions/registry.js';
import { getOperationIdRuleConditions } from './utils/conditions/operationIdRules.js';
import { isTopLevelSingleton } from './utils/conditions/resource.js';
import { validOperationIdRule } from './utils/operationIdRules.js';

// A top-level singleton such as /me is named for what it represents (getCurrentUser), not derived from its path
export default validOperationIdRule([...getOperationIdRuleConditions(), not(isTopLevelSingleton)]);
