import { describe, expect, it } from '@jest/globals';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  assertConditionRegistry,
  assertTraced,
  buildFunnels,
  compareSides,
  describeOutcome,
  outcomesByRule,
  ownerTeamOf,
  ownerTeamsByPath,
  pathKeyOf,
} from '../../scripts/ipa-report';

const rule = {
  name: 'rule-a',
  given: '$.paths[*]',
  meta: { appliesTo: [{ id: 'cond.first' }, { id: 'cond.second' }] },
};
const entries = {
  entered: ['paths./a', 'paths./b', 'paths./c', 'paths./d', 'paths./d'].map((componentId) => ({
    componentId,
    ruleName: 'rule-a',
  })),
  skipped: [
    { componentId: 'paths./a', ruleName: 'rule-a', conditionId: 'cond.first', failedAt: ['cond.first', 'cond.leaf'] },
    { componentId: 'paths./b', ruleName: 'rule-a', conditionId: 'cond.second', failedAt: ['cond.second'] },
  ],
  adoptions: [
    { componentId: 'paths./c', ruleName: 'rule-a' },
    { componentId: 'paths./d', ruleName: 'rule-a' },
    { componentId: 'paths./d', ruleName: 'rule-a' },
  ],
  violations: [{ componentId: 'paths./x', ruleName: 'rule-b' }],
};

describe('tools/spectral/ipa/scripts/ipa-report.js', () => {
  it('counts each (rule, component) once', () => {
    expect(outcomesByRule(entries).get('rule-a').size).toBe(4);
  });

  it('takes the violation, not the internal error, when the error was also collected as one', () => {
    const outcomes = outcomesByRule({
      internalErrors: [
        { componentId: 'paths./a', ruleName: 'rule-a', collected: true },
        { componentId: 'paths./b', ruleName: 'rule-a', collected: false },
      ],
      violations: [{ componentId: 'paths./a', ruleName: 'rule-a' }],
    });
    expect(outcomes.get('rule-a').get('paths./a').outcome).toBe('violated');
    expect(outcomes.get('rule-a').get('paths./b').outcome).toBe('internalError');
  });

  it('skips path items that are null when finding owner teams', () => {
    const owner = ownerTeamOf({ paths: { '/a': null, '/b': { get: { 'x-xgen-owner-team': 'team' } } } });
    expect(owner('paths./a.get')).toBe('(no owner)');
    expect(owner('paths./b.get')).toBe('team');
  });

  it('builds a funnel from the conditions in order', () => {
    const [funnel] = buildFunnels([rule], entries);
    expect(funnel.traced).toBe(true);
    expect(funnel.groups.all).toEqual(
      expect.objectContaining({
        entered: 4,
        skipped: { 'cond.first': 1, 'cond.second': 1 },
        skippedBy: { 'cond.first > cond.leaf': 1, 'cond.second > cond.second': 1 },
        adopted: 2,
        violated: 0,
      })
    );
  });

  it('reports outcomes only for rules not built with defineRule', () => {
    const [funnel] = buildFunnels([{ name: 'rule-b', given: '$', meta: undefined }], entries);
    expect(funnel.traced).toBe(false);
    expect(funnel.groups.all).toEqual(expect.objectContaining({ entered: 1, violated: 1 }));
  });

  it('groups by owner team', () => {
    const groupOf = ownerTeamOf({
      paths: { '/a': { get: { 'x-xgen-owner-team': 'team-a' } }, '/c': { post: { 'x-xgen-owner-team': 'team-c' } } },
    });
    const [funnel] = buildFunnels([rule], entries, groupOf);
    expect(Object.keys(funnel.groups)).toEqual(['(no owner)', 'team-a', 'team-c']);
    expect(funnel.groups['team-c'].adopted).toBe(1);
  });

  it.each([
    ['paths./api/atlas/v2/groups/{groupId}', '/api/atlas/v2/groups/{groupId}'],
    ['paths./api/atlas/v2/groups/{groupId}.get.responses.200', '/api/atlas/v2/groups/{groupId}'],
    ['paths./a/metadata.xml.get', '/a/metadata.xml'],
    ['components.schemas.Group', undefined],
  ])('extracts the path key from %s', (componentId, expected) => {
    expect(pathKeyOf(componentId)).toBe(expected);
  });
  describe('diff', () => {
    const skipped = (conditionId, ...failedAt) => ({ outcome: 'skipped', conditionId, failedAt });
    const side = (outcomes, findings = []) => ({ outcomes: new Map(outcomes), findings, conditions: [] });

    it('tells apart skips by different conditions that fail at the same leaf', () => {
      expect(describeOutcome(skipped('allOf(a, b)', 'allOf(a, b)', 'resource.isSingleton'))).not.toBe(
        describeOutcome(skipped('allOf(a, c)', 'allOf(a, c)', 'resource.isSingleton'))
      );
      expect(describeOutcome(skipped('resource.isSingleton', 'resource.isSingleton'))).toBe(
        'skipped(resource.isSingleton)'
      );
      const result = compareSides(
        side([['rule-a', new Map([['paths./a', skipped('c1', 'c1', 'leaf')]])]]),
        side([['rule-a', new Map([['paths./a', skipped('c2', 'c2', 'leaf')]])]])
      );
      expect(Object.keys(result.transitions['rule-a'])).toEqual(['skipped(c1 > leaf) → skipped(c2 > leaf)']);
    });

    it('counts only the filtered rules in the finding totals', () => {
      const finding = (code) => ({ code, path: 'paths./a', severity: 0, message: 'm' });
      const result = compareSides(
        side([], [finding('rule-a'), finding('rule-b'), finding('rule-b')]),
        side([], [finding('rule-a'), finding('rule-b')]),
        'rule-b'
      );
      expect(result.findings.base).toBe(2);
      expect(result.findings.head).toBe(1);
      expect(Object.keys(result.findings.byRule)).toEqual(['rule-b']);
    });
  });

  it('refuses a run without tracing', () => {
    expect(() => assertTraced({ violations: [] }, 'The base checkout')).toThrow('records no rule tracing');
    expect(() => assertTraced({ entered: [{ componentId: 'paths./a', ruleName: 'r' }] }, 'x')).not.toThrow();
  });

  it('refuses a checkout without the condition registry', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ipa-report-test-'));
    try {
      expect(() => assertConditionRegistry(dir)).toThrow('no condition registry');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('finds no owner teams in a spec without x-xgen-owner-team', () => {
    expect(ownerTeamsByPath({ paths: { '/a': { get: {} } } })).toEqual({});
    expect(ownerTeamsByPath({ paths: { '/a': { get: { 'x-xgen-owner-team': 't' } } } })).toEqual({ '/a': 't' });
  });
});
