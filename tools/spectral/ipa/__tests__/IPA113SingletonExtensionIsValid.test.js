import fs from 'node:fs';
import path from 'node:path';
import testRule from './__helpers__/testRule';
import { DiagnosticSeverity } from '@stoplight/types';

// Get operations copied from the mms OpenAPI spec (server/openapi/services/openapi-mms.json), trimmed of
// descriptions and examples. mms paginated responses are envelope objects with a results array, never a bare array.
const mms = JSON.parse(fs.readFileSync(path.join(__dirname, '__fixtures__/mms-get-operations.json'), 'utf8'));

function mmsSingletonDocument(mmsPath) {
  return {
    openapi: mms.openapi,
    info: mms.info,
    paths: { '/api/atlas/v2/me': { 'x-xgen-IPA-singleton': true, get: mms.paths[mmsPath].get } },
    components: mms.components,
  };
}

const paginationError = (pattern, resourcePath = '/api/atlas/v2/me') => ({
  code: RULE,
  message: pattern,
  path: ['paths', resourcePath, 'x-xgen-IPA-singleton'],
  severity: DiagnosticSeverity.Error,
});

const RULE = 'xgen-IPA-113-singleton-extension-is-valid';

testRule(RULE, [
  {
    name: 'valid top-level singleton',
    document: { paths: { '/api/atlas/v2/me': { 'x-xgen-IPA-singleton': true, get: {} } } },
    errors: [],
  },
  {
    name: 'no extension',
    document: { paths: { '/api/atlas/v2/me': { get: {} } } },
    errors: [],
  },
  {
    name: 'extension value is not true',
    document: { paths: { '/me': { 'x-xgen-IPA-singleton': 'yes', get: {} } } },
    errors: [
      {
        code: RULE,
        message: /must be set to true/,
        path: ['paths', '/me', 'x-xgen-IPA-singleton'],
        severity: DiagnosticSeverity.Error,
      },
    ],
  },
  {
    name: 'extension on a path with a parent',
    document: { paths: { '/groups/{groupId}/settings': { 'x-xgen-IPA-singleton': true, get: {} } } },
    errors: [
      {
        code: RULE,
        message: /only allowed on a top-level resource path/,
        path: ['paths', '/groups/{groupId}/settings', 'x-xgen-IPA-singleton'],
        severity: DiagnosticSeverity.Error,
      },
    ],
  },
  {
    name: 'extension on a custom method path',
    document: { paths: { '/me:reset': { 'x-xgen-IPA-singleton': true, post: {} } } },
    errors: [
      {
        code: RULE,
        message: /only allowed on a top-level resource path/,
        path: ['paths', '/me:reset', 'x-xgen-IPA-singleton'],
        severity: DiagnosticSeverity.Error,
      },
    ],
  },
  {
    name: 'extension on a resource with POST',
    document: { paths: { '/me': { 'x-xgen-IPA-singleton': true, get: {}, post: {} } } },
    errors: [
      {
        code: RULE,
        message: /not allowed on a resource with a Create/,
        path: ['paths', '/me', 'x-xgen-IPA-singleton'],
        severity: DiagnosticSeverity.Error,
      },
    ],
  },
  {
    name: 'Get response is a paginated schema',
    document: {
      paths: {
        '/me': {
          'x-xgen-IPA-singleton': true,
          get: {
            responses: {
              200: {
                content: {
                  'application/json': {
                    schema: { type: 'object', properties: { results: { type: 'array', items: {} } } },
                  },
                },
              },
            },
          },
        },
      },
    },
    errors: [
      {
        code: RULE,
        message: /Get response is an array or a paginated list/,
        path: ['paths', '/me', 'x-xgen-IPA-singleton'],
        severity: DiagnosticSeverity.Error,
      },
    ],
  },
  {
    name: 'Get response is an array',
    document: {
      paths: {
        '/me': {
          'x-xgen-IPA-singleton': true,
          get: { responses: { 200: { content: { 'application/json': { schema: { type: 'array', items: {} } } } } } },
        },
      },
    },
    errors: [
      {
        code: RULE,
        message: /Get response is an array or a paginated list/,
        path: ['paths', '/me', 'x-xgen-IPA-singleton'],
        severity: DiagnosticSeverity.Error,
      },
    ],
  },
  {
    name: 'Get response is a single object',
    document: {
      paths: {
        '/me': {
          'x-xgen-IPA-singleton': true,
          get: {
            responses: {
              200: {
                content: { 'application/json': { schema: { type: 'object', properties: { id: { type: 'string' } } } } },
              },
            },
          },
        },
      },
    },
    errors: [],
  },
  {
    name: 'mms listDefaultGroupLimits: paginated envelope response with pageNum and itemsPerPage',
    document: mmsSingletonDocument('/api/atlas/v2/defaultGroupLimits'),
    errors: [paginationError(/array or a paginated list/)],
  },
  {
    name: 'mms listPerformanceAdvisorSuggestedIndexes: pageNum query param without a results array in the response',
    document: mmsSingletonDocument(
      '/api/atlas/v2/groups/{groupId}/processes/{processId}/performanceAdvisor/suggestedIndexes'
    ),
    errors: [paginationError(/array or a paginated list/)],
  },
  {
    name: 'mms getGroup: single resource response without pagination params',
    document: mmsSingletonDocument('/api/atlas/v2/groups/{groupId}'),
    errors: [],
  },
  {
    name: 'pageNum query param on an inline Get without a paginated response schema',
    document: {
      paths: {
        '/me': {
          'x-xgen-IPA-singleton': true,
          get: { parameters: [{ name: 'pageNum', in: 'query', schema: { type: 'integer' } }] },
        },
      },
    },
    errors: [paginationError(/pageNum or itemsPerPage/, '/me')],
  },
  {
    name: 'extension on a resource with an instance path',
    document: { paths: { '/me': { 'x-xgen-IPA-singleton': true, get: {} }, '/me/{id}': { get: {} } } },
    errors: [
      {
        code: RULE,
        message: /instance path/,
        path: ['paths', '/me', 'x-xgen-IPA-singleton'],
        severity: DiagnosticSeverity.Error,
      },
    ],
  },
  {
    name: 'extension on a resource with a custom method',
    document: {
      paths: { '/me': { 'x-xgen-IPA-singleton': true, get: {} }, '/me:reset': { post: {} } },
    },
    errors: [],
  },
]);
