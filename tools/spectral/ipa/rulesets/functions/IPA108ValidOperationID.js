// @ts-check
import { not } from './utils/conditions/registry.js';
import { isCustomMethod } from './utils/conditions/operation.js';
import { validOperationIdRule } from './utils/operationIdRules.js';

export default validOperationIdRule([not(isCustomMethod)]);
