// Reports on where IPA rules apply and why, from a traced Spectral run (IPA_TRACE=1).
//
// Usage: node tools/spectral/ipa/scripts/ipa-report.js <command> --spec <oas-file> [options]
//
// Commands:
//   funnel      per rule: components the rule's `given` matched, how many remain after each appliesTo condition,
//               then the outcomes. --by-team splits the counts by x-xgen-owner-team.
//   conditions  per named path-level condition (path, resource, pathItem subjects): how many paths satisfy it, and which
//               rules use it.
//   diff        how conditions, outcomes and findings change between two checkouts, e.g. before and after a definition
//               change. Each side is a git ref (--base, --head), checked out into a temporary worktree, or an existing
//               checkout's root directory (--base-dir, --head-dir). The head defaults to this checkout.
//
// Options:
//   --rule <substring>   only rules whose name contains the substring
//   --format md|json     default md
//   --ruleset <file>     for funnel and conditions: the ruleset to run and to read rules from (conditions: which rules
//                        use each condition), default ipa-spectral.yaml in this checkout
//
// Units: counts are per (rule, component), where the component is the node the rule's `given` matched, in the resolved
// document. They are collector counts, before Spectral's `overrides` and deduplication. See takeSnapshot for findings.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import yaml from 'js-yaml';
import { checkoutWorktree, runSpectral } from './ipa-snapshot.js';
import { diffEntries } from './ipa-snapshot-compare.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IPA_DIR = path.join(__dirname, '..');
const REPO_ROOT = path.join(IPA_DIR, '..', '..', '..');
const IPA_DIR_IN_REPO = path.relative(REPO_ROOT, IPA_DIR);

// Outcomes a traced call can end in, besides being skipped by a condition
const OUTCOMES = ['adopted', 'violated', 'exempted', 'internalError'];

/**
 * Loads the rules of a ruleset through Spectral's bundler, the way Spectral itself loads them, so that rule metadata
 * (defineRule's meta) can be read.
 *
 * @param {string} ipaDir the tools/spectral/ipa directory of the checkout to load
 * @param {string} [rulesetFile] the ruleset to load, defaults to the checkout's ipa-spectral.yaml
 * @returns {Promise<Array<{name: string, given: string, meta: Object|undefined}>>}
 */
export async function loadRules(ipaDir, rulesetFile = path.join(ipaDir, 'ipa-spectral.yaml')) {
  const { bundleAndLoadRuleset } = await import('@stoplight/spectral-ruleset-bundler/with-loader');
  const ruleset = await bundleAndLoadRuleset(path.resolve(rulesetFile), { fs, fetch });
  return Object.values(ruleset.rules).map((rule) => ({
    name: rule.name,
    given: rule.definition.given ? [rule.definition.given].flat().join(', ') : '',
    meta: rule.then[0]?.function?.meta,
  }));
}

/**
 * Runs Spectral with tracing and returns the collector log and findings.
 *
 * @param {string} spec
 * @param {string} ruleset
 * @returns {{entries: Object<string, Array<Object>>, findings: Array<Object>}}
 */
export function traceRun(spec, ruleset) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ipa-report-'));
  try {
    return runSpectral({ spec, ruleset, out, env: { IPA_TRACE: '1' } });
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
}

/**
 * @param {Object<string, Array<Object>>} entries the collector log of a run
 * @param {string} what what was run, for the error message
 * @throws if the run recorded no tracing, because every skip would then be indistinguishable from "matched nothing"
 */
export function assertTraced(entries, what) {
  if (!entries.entered?.length) {
    throw new Error(`${what} records no rule tracing; use a checkout or ruleset that includes it`);
  }
}

/**
 * Builds the per-component outcome of every traced rule call. Components are deduplicated per rule: the collector can
 * record the same (rule, component) more than once, e.g. when a rule's `given` matches the same node twice.
 *
 * @param {Object<string, Array<Object>>} entries the collector log of a traced run
 * @returns {Map<string, Map<string, {outcome: string, failedAt?: Array<string>}>>} rule name to component id to outcome
 */
export function outcomesByRule(entries) {
  const byRule = new Map();
  const set = (entry, outcome) => {
    if (!byRule.has(entry.ruleName)) {
      byRule.set(entry.ruleName, new Map());
    }
    const components = byRule.get(entry.ruleName);
    if (!components.has(entry.componentId)) {
      components.set(entry.componentId, outcome);
    }
  };
  entries.skipped?.forEach((e) => set(e, { outcome: 'skipped', conditionId: e.conditionId, failedAt: e.failedAt }));
  // A collected internal error is also recorded as a violation or exception, which is the component's outcome
  entries.internalErrors?.filter((e) => !e.collected).forEach((e) => set(e, { outcome: 'internalError' }));
  entries.exceptions?.forEach((e) => set(e, { outcome: 'exempted' }));
  entries.violations?.forEach((e) => set(e, { outcome: 'violated' }));
  entries.adoptions?.forEach((e) => set(e, { outcome: 'adopted' }));
  return byRule;
}

/**
 * @param {Array<Object>} rules from loadRules
 * @param {Object<string, Array<Object>>} entries the collector log of a traced run
 * @param {(componentId: string) => string} [groupOf] splits counts into groups, e.g. by owner team
 * @returns {Array<Object>} one funnel per rule
 */
export function buildFunnels(rules, entries, groupOf = () => 'all') {
  const outcomes = outcomesByRule(entries);
  const entered = new Map();
  entries.entered?.forEach((e) => {
    if (!entered.has(e.ruleName)) {
      entered.set(e.ruleName, new Set());
    }
    entered.get(e.ruleName).add(e.componentId);
  });

  return rules.map((rule) => {
    const components = outcomes.get(rule.name) ?? new Map();
    const traced = Boolean(rule.meta);
    const groups = new Map();
    const componentIds = traced ? [...(entered.get(rule.name) ?? [])] : [...components.keys()];
    for (const componentId of componentIds) {
      const group = groupOf(componentId);
      if (!groups.has(group)) {
        groups.set(group, emptyCounts(rule));
      }
      const counts = groups.get(group);
      const result = components.get(componentId) ?? { outcome: 'missing' };
      counts.entered += 1;
      if (result.outcome === 'skipped') {
        counts.skipped[result.conditionId] = (counts.skipped[result.conditionId] ?? 0) + 1;
        const leaf = result.failedAt.at(-1);
        counts.skippedBy[`${result.conditionId} > ${leaf}`] =
          (counts.skippedBy[`${result.conditionId} > ${leaf}`] ?? 0) + 1;
      } else {
        counts[result.outcome] = (counts[result.outcome] ?? 0) + 1;
      }
    }
    return {
      rule: rule.name,
      given: rule.given,
      traced,
      appliesTo: rule.meta?.appliesTo.map((c) => c.id) ?? [],
      groups: Object.fromEntries([...groups.entries()].sort(([a], [b]) => a.localeCompare(b))),
    };
  });
}

function emptyCounts(rule) {
  return {
    entered: 0,
    skipped: Object.fromEntries((rule.meta?.appliesTo ?? []).map((c) => [c.id, 0])),
    skippedBy: {},
    ...Object.fromEntries(OUTCOMES.map((o) => [o, 0])),
  };
}

/**
 * @param {Object} oas the unresolved spec
 * @returns {Object<string, string>} path key to owner team, for the paths whose operations carry x-xgen-owner-team
 */
export function ownerTeamsByPath(oas) {
  const teams = {};
  for (const [pathKey, pathItem] of Object.entries(oas.paths ?? {})) {
    for (const operation of Object.values(pathItem ?? {})) {
      if (operation && typeof operation === 'object' && operation['x-xgen-owner-team']) {
        teams[pathKey] ??= operation['x-xgen-owner-team'];
      }
    }
  }
  return teams;
}

/**
 * Maps a component id to the owner team of its path, from x-xgen-owner-team on the path's operations.
 *
 * @param {Object} oas the unresolved spec
 * @returns {(componentId: string) => string}
 */
export function ownerTeamOf(oas) {
  const teams = ownerTeamsByPath(oas);
  return (componentId) => {
    const pathKey = pathKeyOf(componentId);
    return (pathKey && teams[pathKey]) ?? '(no owner)';
  };
}

/**
 * @param {string} componentId e.g. 'paths./api/atlas/v2/groups/{groupId}.get.responses'
 * @returns {string|undefined} the path key, e.g. '/api/atlas/v2/groups/{groupId}'
 */
export function pathKeyOf(componentId) {
  if (!componentId.startsWith('paths./')) {
    return undefined;
  }
  // Path keys contain '.' only inside path segments like 'metadata.xml', which never start with a method name
  const match = componentId
    .slice('paths.'.length)
    .match(/^(\/.*?)(?:\.(?:get|put|post|delete|patch|options|head|trace|parameters|x-[^.]+)(?:\.|$)|$)/);
  return match ? match[1] : undefined;
}

export function assertConditionRegistry(ipaDir) {
  if (!fs.existsSync(path.join(ipaDir, 'rulesets', 'functions', 'utils', 'conditions', 'registry.js'))) {
    throw new Error(`The checkout ${ipaDir} has no condition registry; compare checkouts that include it`);
  }
}

/**
 * Evaluates every named condition on every path of the spec.
 *
 * @param {string} ipaDir the tools/spectral/ipa directory of the checkout to load
 * @param {Object} resolved the resolved spec
 * @param {Array<Object>} rules from loadRules
 * @returns {Promise<Array<Object>>} one entry per named condition
 */
export async function evaluateConditions(ipaDir, resolved, rules) {
  const utils = path.join(ipaDir, 'rulesets', 'functions', 'utils');
  assertConditionRegistry(ipaDir);
  const importUtil = (file) => import(pathToFileURL(path.join(utils, file)).href);
  const { listConditions } = await importUtil('conditions/registry.js');
  const { RuleContext } = await importUtil('ruleContext.js');
  // Conditions register themselves when their module is loaded
  for (const file of fs.readdirSync(path.join(utils, 'conditions')).filter((f) => f.endsWith('.js'))) {
    await importUtil(`conditions/${file}`);
  }
  const named = new Set(listConditions().map((c) => c.id));
  const namedConditionsIn = (condition) => [
    ...(named.has(condition.id) ? [condition] : []),
    ...(condition.children ?? []).flatMap(namedConditionsIn),
  ];

  const usedBy = new Map();
  for (const rule of rules.filter((r) => r.meta)) {
    for (const [role, conditions] of [
      ['appliesTo', rule.meta.appliesTo],
      ['checkUses', rule.meta.checkUses ?? []],
    ]) {
      for (const condition of conditions.flatMap(namedConditionsIn)) {
        if (!usedBy.has(condition.id)) {
          usedBy.set(condition.id, new Set());
        }
        usedBy.get(condition.id).add(role === 'appliesTo' ? rule.name : `${rule.name} (check)`);
      }
    }
  }

  const paths = Object.keys(resolved.paths ?? {});
  // One context per path, so derived values and condition results are shared between conditions
  const contexts = paths.map(
    (p) => new RuleContext({ input: resolved.paths[p], options: {}, path: ['paths', p], ruleName: '', oas: resolved })
  );
  return listConditions()
    .filter((condition) => ['path', 'resource', 'pathItem'].includes(condition.subject) && !condition.readsRuleOptions)
    .map((condition) => {
      const matches = paths.filter((p, i) => contexts[i].is(condition));
      return {
        id: condition.id,
        subject: condition.subject,
        definition: condition.definition,
        variantOf: condition.variantOf,
        matches: matches.length,
        total: paths.length,
        matchingPaths: matches,
        usedBy: [...(usedBy.get(condition.id) ?? [])].sort(),
      };
    });
}

/**
 * Compares two traced runs per rule and component.
 *
 * @returns {Object} per-rule outcome transitions and finding changes, and how many paths each condition gained or lost
 */
export async function buildDiff({ spec, baseDir, headDir, resolved, rule }) {
  const sides = {};
  for (const [side, ipaDir] of [
    ['base', baseDir],
    ['head', headDir],
  ]) {
    const { entries, findings } = traceRun(spec, path.join(ipaDir, 'ipa-spectral.yaml'));
    // Without trace entries every skip would show up as a change
    assertTraced(entries, `The ${side} checkout (${ipaDir})`);
    // Conditions are loaded from each side's checkout, so a changed definition is picked up
    let conditions = [];
    if (resolved) {
      assertConditionRegistry(ipaDir);
      conditions = await evaluateConditionsIsolated(ipaDir, resolved);
    }
    sides[side] = { outcomes: outcomesByRule(entries), findings, conditions };
  }
  return compareSides(sides.base, sides.head, rule);
}

/**
 * Describes how a skip or an outcome is told apart in a diff: a skip by the condition and the leaf that failed, so a
 * changed `appliesTo` shows up even when the same leaf condition fails.
 */
export function describeOutcome(result) {
  if (result.outcome !== 'skipped') {
    return result.outcome;
  }
  const leaf = result.failedAt.at(-1);
  return `skipped(${leaf === result.conditionId ? leaf : `${result.conditionId} > ${leaf}`})`;
}

/**
 * @param {{outcomes: Map, findings: Array<Object>, conditions: Array<Object>}} base
 * @param {{outcomes: Map, findings: Array<Object>, conditions: Array<Object>}} head
 * @param {string} [ruleFilter] only rules whose name contains this; the finding totals count only those rules too
 */
export function compareSides(base, head, ruleFilter) {
  const keepRule = (name) => !ruleFilter || name.includes(ruleFilter);
  const baseFindings = base.findings.filter((f) => keepRule(f.code));
  const headFindings = head.findings.filter((f) => keepRule(f.code));

  const rules = new Set([...base.outcomes.keys(), ...head.outcomes.keys()]);
  const transitions = {};
  for (const rule of [...rules].filter(keepRule).sort()) {
    const baseOutcomes = base.outcomes.get(rule) ?? new Map();
    const headOutcomes = head.outcomes.get(rule) ?? new Map();
    for (const componentId of new Set([...baseOutcomes.keys(), ...headOutcomes.keys()])) {
      // For rules not built with defineRule, 'no outcome' also covers components the rule skipped
      const from = baseOutcomes.has(componentId) ? describeOutcome(baseOutcomes.get(componentId)) : 'no outcome';
      const to = headOutcomes.has(componentId) ? describeOutcome(headOutcomes.get(componentId)) : 'no outcome';
      if (from !== to) {
        transitions[rule] ??= {};
        const key = `${from} → ${to}`;
        (transitions[rule][key] ??= []).push(componentId);
      }
    }
  }

  const findings = Object.fromEntries(
    [...diffEntries(baseFindings, headFindings, (f) => f.code).entries()].map(([rule, { added, removed }]) => [
      rule,
      { added, removed },
    ])
  );

  // Conditions only on one side were added or removed, so every path they match was gained or lost
  const byId = (list) => new Map(list.map((c) => [c.id, c]));
  const baseConditions = byId(base.conditions);
  const headConditions = byId(head.conditions);
  const conditions = [...new Set([...baseConditions.keys(), ...headConditions.keys()])]
    .map((id) => {
      const before = new Set(baseConditions.get(id)?.matchingPaths);
      const after = new Set(headConditions.get(id)?.matchingPaths);
      return {
        id,
        usedBy: (headConditions.get(id) ?? baseConditions.get(id)).usedBy,
        gained: [...after].filter((p) => !before.has(p)),
        lost: [...before].filter((p) => !after.has(p)),
      };
    })
    .filter((c) => c.gained.length || c.lost.length)
    .filter((c) => !ruleFilter || c.usedBy.some(keepRule));

  return {
    findings: { base: baseFindings.length, head: headFindings.length, byRule: findings },
    transitions,
    conditions,
  };
}

// Conditions register into a module-level registry, so each checkout's conditions are evaluated in its own process
function evaluateConditionsIsolated(ipaDir, resolved) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ipa-report-resolved-'));
  const resolvedFile = path.join(tmpDir, 'resolved.json');
  try {
    fs.writeFileSync(resolvedFile, JSON.stringify(resolved));
    const output = execFileSync(
      process.execPath,
      [fileURLToPath(import.meta.url), 'conditions-json', '--ipa-dir', ipaDir, '--resolved', resolvedFile],
      { cwd: REPO_ROOT, encoding: 'utf-8', maxBuffer: 100 * 1024 * 1024 }
    );
    return JSON.parse(output);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

/**
 * @param {string} spec
 * @returns {Promise<Object>} the spec with $refs resolved, as the rules see it
 */
export async function resolveSpec(spec) {
  const { default: spectralCore } = await import('@stoplight/spectral-core');
  const { Spectral, Document } = spectralCore;
  const { default: parsers } = await import('@stoplight/spectral-parsers');
  const { httpAndFileResolver } = await import('@stoplight/spectral-ref-resolver');
  const spectral = new Spectral({ resolver: httpAndFileResolver });
  spectral.setRuleset({ rules: {} });
  const specPath = path.resolve(spec);
  const parser = specPath.endsWith('.json') ? parsers.Json : parsers.Yaml;
  const document = new Document(fs.readFileSync(specPath, 'utf-8'), parser, specPath);
  const { resolved } = await spectral.runWithResolved(document, { ignoreUnknownFormat: true });
  return resolved;
}

// ---------- formatting ----------

function formatFunnels(funnels, byTeam) {
  const lines = [];
  for (const funnel of funnels) {
    lines.push(`### ${funnel.rule}`, '', `given: \`${funnel.given}\``, '');
    if (!funnel.traced) {
      lines.push('_Not built with defineRule: outcomes only, skips are not visible._', '');
    }
    for (const [group, counts] of Object.entries(funnel.groups)) {
      if (byTeam) {
        lines.push(`**${group}**`, '');
      }
      lines.push('| step | remaining | dropped |', '|---|---:|---:|');
      let remaining = counts.entered;
      lines.push(`| ${funnel.traced ? 'given matched' : 'outcomes recorded'} | ${remaining} | |`);
      for (const conditionId of funnel.appliesTo) {
        const dropped = counts.skipped[conditionId] ?? 0;
        remaining -= dropped;
        lines.push(`| \`${conditionId}\` | ${remaining} | ${dropped || ''} |`);
      }
      const outcomes = OUTCOMES.filter((o) => counts[o]).map((o) => `${o} ${counts[o]}`);
      lines.push('', `Outcomes: ${outcomes.join(', ') || 'none'}`);
      if (counts.missing) {
        lines.push(`**${counts.missing} entered without an outcome** (tracing invariant broken)`);
      }
      const leaves = Object.entries(counts.skippedBy).filter(([key]) => !key.endsWith(` > ${key.split(' > ')[0]}`));
      if (leaves.length) {
        lines.push('', 'Skipped because:', ...leaves.map(([key, n]) => `- \`${key}\`: ${n}`));
      }
      lines.push('');
    }
  }
  return lines.join('\n');
}

function formatConditions(conditions) {
  const lines = ['| condition | paths matching | used by |', '|---|---:|---|'];
  for (const c of conditions) {
    const variant = c.variantOf ? ` (variant of \`${c.variantOf}\`)` : '';
    lines.push(`| \`${c.id}\`${variant} | ${c.matches} / ${c.total} | ${c.usedBy.join('<br>') || '_unused_'} |`);
  }
  return lines.join('\n');
}

function formatDiff(diff) {
  const lines = [`Findings: ${diff.findings.base} → ${diff.findings.head}`, ''];
  for (const [rule, { added, removed }] of Object.entries(diff.findings.byRule)) {
    const count = (list) => list.reduce((sum, e) => sum + (e.count ?? 1), 0);
    lines.push(`- ${rule}: +${count(added)} -${count(removed)}`);
  }
  lines.push('', '## Conditions', '');
  if (!diff.conditions.length) {
    lines.push('No condition changed on any path.');
  }
  for (const c of diff.conditions) {
    lines.push(`- \`${c.id}\`: +${c.gained.length} -${c.lost.length} paths`);
    [...c.lost.map((p) => `  - ${p}`), ...c.gained.map((p) => `  + ${p}`)].forEach((l) => lines.push(l));
  }
  lines.push('', '## Outcome transitions', '');
  for (const [rule, transitions] of Object.entries(diff.transitions)) {
    lines.push(`### ${rule}`);
    for (const [transition, components] of Object.entries(transitions)) {
      lines.push(`- ${transition}: ${components.length}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

// ---------- CLI ----------

async function main() {
  // Loading the rules creates the metrics collector, which writes its log to the working directory when the process
  // exits and would overwrite the log of an earlier validation run; the child processes inherit this
  process.env.IPA_COLLECTOR_FILE = os.devNull;
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      spec: { type: 'string' },
      ruleset: { type: 'string' },
      rule: { type: 'string' },
      format: { type: 'string', default: 'md' },
      'by-team': { type: 'boolean', default: false },
      base: { type: 'string' },
      head: { type: 'string' },
      'base-dir': { type: 'string' },
      'head-dir': { type: 'string' },
      'ipa-dir': { type: 'string' },
      resolved: { type: 'string' },
    },
  });
  const [command] = positionals;
  const ruleFilter = (rule) => !values.rule || rule.name.includes(values.rule);
  const print = (data, format) => console.log(values.format === 'json' ? JSON.stringify(data, null, 2) : format(data));

  if (command === 'conditions-json') {
    // Internal: used by diff to evaluate one checkout's conditions in a separate process
    const resolved = JSON.parse(fs.readFileSync(values.resolved, 'utf-8'));
    const rules = await loadRules(values['ipa-dir']);
    console.log(JSON.stringify(await evaluateConditions(values['ipa-dir'], resolved, rules)));
    return;
  }

  if (
    !['funnel', 'conditions', 'diff'].includes(command) ||
    !values.spec ||
    !['md', 'json'].includes(values.format) ||
    (command === 'diff' && !values.base && !values['base-dir'])
  ) {
    console.error(
      'Usage: node ipa-report.js funnel|conditions --spec <oas-file> [--rule <substring>] [--by-team] [--format md|json]\n' +
        '       node ipa-report.js diff --spec <oas-file> --base <git-ref>|--base-dir <checkout> [--head <git-ref>|--head-dir <checkout>] [--rule <substring>]'
    );
    process.exit(2);
  }

  if (command === 'funnel') {
    const ruleset = values.ruleset ?? path.join(IPA_DIR, 'ipa-spectral.yaml');
    const rules = (await loadRules(IPA_DIR, ruleset)).filter(ruleFilter);
    const { entries } = traceRun(values.spec, ruleset);
    assertTraced(entries, `The ruleset ${ruleset}`);
    let groupOf;
    if (values['by-team']) {
      const oas = yaml.load(fs.readFileSync(values.spec, 'utf-8'));
      if (!Object.keys(ownerTeamsByPath(oas)).length) {
        console.error(`Warning: ${values.spec} has no x-xgen-owner-team, so every component is in "(no owner)"`);
      }
      groupOf = ownerTeamOf(oas);
    }
    print(buildFunnels(rules, entries, groupOf), (f) => formatFunnels(f, values['by-team']));
  }

  if (command === 'conditions') {
    const rules = await loadRules(IPA_DIR, values.ruleset);
    const conditions = await evaluateConditions(IPA_DIR, await resolveSpec(values.spec), rules);
    const filtered = values.rule ? conditions.filter((c) => c.usedBy.some((r) => r.includes(values.rule))) : conditions;
    print(filtered, formatConditions);
  }

  if (command === 'diff') {
    const worktrees = [];
    try {
      const sideDir = (ref, checkoutDir) => {
        if (checkoutDir) {
          return path.join(path.resolve(checkoutDir), IPA_DIR_IN_REPO);
        }
        if (!ref) {
          return IPA_DIR;
        }
        const worktree = checkoutWorktree(ref);
        worktrees.push(worktree);
        return path.join(worktree.dir, IPA_DIR_IN_REPO);
      };
      const baseDir = sideDir(values.base, values['base-dir']);
      const headDir = sideDir(values.head, values['head-dir']);
      const resolved = await resolveSpec(values.spec);
      print(await buildDiff({ spec: values.spec, baseDir, headDir, resolved, rule: values.rule }), formatDiff);
    } finally {
      worktrees.forEach((w) => w.remove());
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
