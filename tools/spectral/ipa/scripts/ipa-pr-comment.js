// Builds the pull request comment that shows how a change moves the results of the IPA ruleset.
//
// Usage: node tools/spectral/ipa/scripts/ipa-pr-comment.js --spec <oas-file> --base <git-ref> --out <file> [--head-sha <sha>]
//
// Lints the spec with the ruleset at the base ref and at this checkout (see ipa-snapshot-compare.js) and writes the
// comment body to <file>. --head-sha only names the pull request's commit in the comment text.
//
// Prints status=changed, status=unchanged or status=error, and appends it to $GITHUB_OUTPUT when that is set. The
// comment is informational, so this exits 0 in all three cases: when the comparison fails, the error goes to stderr
// and to $GITHUB_STEP_SUMMARY, and no comment file is written.

import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { compareRefs, formatComparison, isIdentical } from './ipa-snapshot-compare.js';

// Hidden in the rendered comment. The workflow finds its earlier comment by it, so each pull request has one comment.
export const COMMENT_MARKER = '<!-- ipa-results-comment -->';
// GitHub rejects comments over 65,536 characters
export const MAX_COMMENT_LENGTH = 60000;

const short = (sha) => sha.slice(0, 10);

/**
 * @param {Object} params
 * @param {string[]} params.report lines from formatComparison
 * @param {boolean} params.changed whether the two sides differ
 * @param {string} params.spec the linted spec, as shown to the reader
 * @param {string} params.baseSha commit of the base ruleset
 * @param {string} [params.headSha] commit of the pull request, shown when given
 * @param {number} [params.maxLength] longest body to return; the report is cut to fit
 * @returns {string} the comment body in markdown, starting with COMMENT_MARKER
 */
export function buildComment({ report, changed, spec, baseSha, headSha, maxLength = MAX_COMMENT_LENGTH }) {
  const compared = `\`${spec}\` with the ruleset at the base (\`${short(baseSha)}\`) and at this pull request${
    headSha ? ` (\`${short(headSha)}\`)` : ''
  }`;
  if (!changed) {
    return [
      COMMENT_MARKER,
      '### IPA rule results: no changes',
      '',
      `Linting ${compared} gives the same findings and collector entries.`,
    ].join('\n');
  }

  const head = [
    COMMENT_MARKER,
    '### IPA rule results changed',
    '',
    `Linting ${compared} gives different results. This comment is informational and does not block the pull request: check that the changes below are the ones you meant.`,
    '',
    'Per rule, `+` counts entries the pull request adds and `-` entries it removes.',
    '',
    '```text',
  ];
  const truncatedNote = '_The report is cut short. The full report is in the job summary of the workflow run._';
  const tailFor = (truncated) => [
    '```',
    '',
    ...(truncated ? [truncatedNote, ''] : []),
    'To list the affected components, run from the repository root:',
    '',
    `\`node tools/spectral/ipa/scripts/ipa-snapshot-compare.js --spec ${spec} --base ${short(baseSha)} --verbose\``,
  ];

  const lengthOf = (lines) => lines.join('\n').length;
  if (lengthOf([...head, ...report, ...tailFor(false)]) <= maxLength) {
    return [...head, ...report, ...tailFor(false)].join('\n');
  }
  const tail = tailFor(true);
  const budget = maxLength - lengthOf([...head, ...tail]) - 1;
  const lines = [];
  let used = 0;
  for (const line of report) {
    if (used + line.length + 1 > budget) {
      break;
    }
    lines.push(line);
    used += line.length + 1;
  }
  return [...head, ...lines, ...tail].join('\n');
}

function appendTo(envFile, text) {
  if (process.env[envFile]) {
    fs.appendFileSync(process.env[envFile], `${text}\n`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      spec: { type: 'string' },
      base: { type: 'string' },
      out: { type: 'string' },
      'head-sha': { type: 'string' },
    },
  });
  if (!values.spec || !values.base || !values.out) {
    console.error('Usage: node ipa-pr-comment.js --spec <oas-file> --base <git-ref> --out <file> [--head-sha <sha>]');
    process.exit(2);
  }

  let status;
  try {
    const baseSha = execFileSync('git', ['rev-parse', '--verify', `${values.base}^{commit}`], {
      encoding: 'utf-8',
    }).trim();
    const comparison = compareRefs({ spec: values.spec, base: baseSha });
    const changed = !isIdentical(comparison);
    const report = formatComparison(comparison);
    fs.writeFileSync(
      values.out,
      buildComment({ report, changed, spec: values.spec, baseSha, headSha: values['head-sha'] })
    );
    // The job summary has no length limit that matters here, so it always gets the full report
    appendTo('GITHUB_STEP_SUMMARY', ['### IPA rule results', '', '```text', ...report, '```'].join('\n'));
    status = changed ? 'changed' : 'unchanged';
  } catch (error) {
    console.error(error);
    appendTo('GITHUB_STEP_SUMMARY', `IPA rule results could not be compared: ${error.message}`);
    status = 'error';
  }
  console.log(`status=${status}`);
  appendTo('GITHUB_OUTPUT', `status=${status}`);
}
