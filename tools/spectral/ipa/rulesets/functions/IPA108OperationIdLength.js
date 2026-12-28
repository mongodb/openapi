// @ts-check
import { not } from './utils/conditions/registry.js';
import { isCustomMethod } from './utils/conditions/operation.js';
import { operationIdLengthRule } from './utils/operationIdRules.js';

export default operationIdLengthRule([not(isCustomMethod)]);
