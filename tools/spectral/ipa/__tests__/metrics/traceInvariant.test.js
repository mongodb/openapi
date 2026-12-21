import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as yaml from 'js-yaml';
import { Spectral } from '@stoplight/spectral-core';
import collector, { EntryType, TraceEntryType } from '../../metrics/collector';

// Runs the rules in-process (not bundled) so they record to the same collector instance as this test
const RULESETS = ['IPA-104', 'IPA-113'];

async function loadRuleset() {
  const rules = {};
  let aliases = {};
  for (const name of RULESETS) {
    const ruleset = yaml.load(fs.readFileSync(path.join(__dirname, '../../rulesets', `${name}.yaml`), 'utf-8'));
    aliases = { ...aliases, ...ruleset.aliases };
    for (const [ruleName, rule] of Object.entries(ruleset.rules)) {
      const module = await import(`../../rulesets/functions/${rule.then.function}.js`);
      rules[ruleName] = { ...rule, then: { ...rule.then, function: module.default } };
    }
  }
  return { aliases, rules };
}

const getResponse = (schema) => ({ 200: { content: { 'application/vnd.atlas.2024-01-01+json': { schema } } } });
const readOnlyProperties = { properties: { name: { type: 'string', readOnly: true } } };
const writableProperties = { properties: { name: { type: 'string' } } };

const document = {
  openapi: '3.0.0',
  info: { title: 'test', version: '1' },
  paths: {
    // Standard resource
    '/api/atlas/v2/groups': {
      get: { operationId: 'listGroups', responses: getResponse(writableProperties) },
      post: {},
    },
    '/api/atlas/v2/groups/{groupId}': {
      get: { operationId: 'getGroup', responses: getResponse(writableProperties) },
      delete: {},
    },
    // Writable singleton with :reset, missing an update method
    '/api/atlas/v2/groups/{groupId}/settings': {
      get: { operationId: 'getGroupSettings', responses: getResponse(writableProperties) },
    },
    '/api/atlas/v2/groups/{groupId}/settings:reset': {
      post: { operationId: 'resetGroupSettings', responses: getResponse(writableProperties) },
    },
    // Read-only singleton, with an exception on a rule it violates
    '/api/atlas/v2/groups/{groupId}/status': {
      get: { operationId: 'getGroupStatus', responses: getResponse(readOnlyProperties) },
      delete: { 'x-xgen-IPA-exception': { 'xgen-IPA-113-singleton-must-not-have-delete-method': 'reason' } },
      'x-xgen-IPA-exception': { 'xgen-IPA-113-singleton-must-not-have-delete-method': 'reason' },
    },
  },
};

describe('trace invariant for rules built with defineRule', () => {
  let entries;
  let definedRules;

  beforeAll(async () => {
    collector.tracing = true;
    collector.entries = Object.fromEntries(
      [...Object.values(EntryType), ...Object.values(TraceEntryType)].map((type) => [type, []])
    );
    const spectral = new Spectral();
    const ruleset = await loadRuleset();
    definedRules = Object.values(ruleset.rules).filter((rule) => rule.then.function.meta).length;
    spectral.setRuleset(ruleset);
    await spectral.run(JSON.stringify(document));
    entries = collector.entries;
    collector.tracing = false;
  });

  // The collector flushes on process exit; don't leave a log behind in the cwd
  afterAll(() => {
    collector.entries = Object.fromEntries(Object.values(EntryType).map((type) => [type, []]));
  });

  it('traces every rule and records both skips and outcomes', () => {
    const tracedRules = new Set(entries[TraceEntryType.ENTERED].map((e) => e.ruleName));
    expect(definedRules).toBeGreaterThan(0);
    expect(tracedRules.size).toBe(definedRules);
    expect(entries[TraceEntryType.SKIPPED].length).toBeGreaterThan(0);
    expect(entries[EntryType.ADOPTION].length).toBeGreaterThan(0);
    expect(entries[EntryType.VIOLATION].length).toBeGreaterThan(0);
    expect(entries[EntryType.EXCEPTION].length).toBeGreaterThan(0);
  });

  it('gives every entered component exactly one outcome: entered = skipped + outcomes', () => {
    const count = (list) => {
      const counts = {};
      list.forEach(({ ruleName, componentId }) => {
        const key = `${ruleName} ${componentId}`;
        counts[key] = (counts[key] ?? 0) + 1;
      });
      return counts;
    };
    const outcomes = [
      ...entries[TraceEntryType.SKIPPED],
      ...entries[EntryType.ADOPTION],
      ...entries[EntryType.VIOLATION],
      ...entries[EntryType.EXCEPTION],
      ...entries[TraceEntryType.INTERNAL_ERROR].filter((e) => !e.collected),
    ];
    expect(count(outcomes)).toEqual(count(entries[TraceEntryType.ENTERED]));
  });

  it('records the condition that caused a skip', () => {
    const skip = entries[TraceEntryType.SKIPPED].find(
      (e) =>
        e.ruleName === 'xgen-IPA-113-singleton-should-have-update-method' &&
        e.componentId === 'paths./api/atlas/v2/groups/{groupId}/status'
    );
    expect(skip).toEqual(expect.objectContaining({ conditionId: 'not(resource.isReadOnly)' }));
  });
});
