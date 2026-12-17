// @ts-check
// Conditions for long-running operations and Operations endpoints (IPA-132).

import { defineCondition } from './registry.js';
import { isNonLegacyLongRunningOperation } from '../longRunningOperations.js';

const lro = (operation, note) => ({
  path: ['paths', '/groups/{groupId}/clusters', 'post'],
  paths: { '/groups/{groupId}/clusters': { post: operation } },
  note,
});

export const isLongRunningOperation = defineCondition({
  id: 'operation.isLongRunning',
  label: 'the operation is a long-running operation (returns 202 Accepted) and not a legacy one',
  subject: 'operation',
  definition:
    'The operation defines a 202 response, is not marked `x-xgen-long-running-operation: { legacy: true }`, and its operation ID is not in the list of legacy long-running operations. The extension is derived from the 202 during the merge step, so this behaves the same on merged and per-service specs.',
  fn: (ctx) => isNonLegacyLongRunningOperation(ctx.operation),
  examples: {
    match: [lro({ operationId: 'createCluster', responses: { 202: {} } }, 'returns 202')],
    noMatch: [
      lro({ operationId: 'createCluster', responses: { 201: {} } }, 'returns 201'),
      lro(
        { operationId: 'createCluster', responses: { 202: {} }, 'x-xgen-long-running-operation': { legacy: true } },
        'marked legacy'
      ),
    ],
  },
});
