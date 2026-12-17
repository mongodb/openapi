import { describe, expect, it } from '@jest/globals';
import { COMMENT_MARKER, buildComment } from '../../scripts/ipa-pr-comment';
import { formatComparison, isIdentical } from '../../scripts/ipa-snapshot-compare';

const baseSha = '0123456789abcdef0123456789abcdef01234567';
const headSha = 'fedcba9876543210fedcba9876543210fedcba98';
const spec = 'openapi/v2.json';

describe('tools/spectral/ipa/scripts/ipa-snapshot-compare.js formatComparison', () => {
  const diff = (rule, added, removed) => new Map([[rule, { added, removed }]]);

  it('reports identical sections and per-rule counts', () => {
    const comparison = {
      findings: diff('r', [{ code: 'r', path: 'p', message: 'm', count: 2 }], []),
      collector: { violations: new Map(), adoptions: diff('r', [], [{ ruleName: 'r', componentId: 'c', count: 1 }]) },
    };
    expect(formatComparison(comparison)).toEqual([
      'Findings:',
      '  r: +2 -0',
      'Collector violations: identical',
      'Collector adoptions:',
      '  r: +0 -1',
    ]);
    expect(isIdentical(comparison)).toBe(false);
  });

  it('treats empty differences as identical', () => {
    expect(isIdentical({ findings: new Map(), collector: { violations: new Map() } })).toBe(true);
  });
});

describe('tools/spectral/ipa/scripts/ipa-pr-comment.js buildComment', () => {
  const report = ['Findings:', '  xgen-IPA-106-rule: +11 -18', 'Collector exceptions: identical'];

  it('starts with the marker and shows the report when results changed', () => {
    const body = buildComment({ report, changed: true, spec, baseSha, headSha });
    expect(body.startsWith(COMMENT_MARKER)).toBe(true);
    expect(body).toContain('### IPA rule results changed');
    expect(body).toContain('(`0123456789`)');
    expect(body).toContain('(`fedcba9876`)');
    expect(body).toContain('```text\nFindings:\n  xgen-IPA-106-rule: +11 -18\nCollector exceptions: identical\n```');
    expect(body).toContain('--spec openapi/v2.json --base 0123456789 --verbose');
  });

  it('says there are no changes, without a report, when results are the same', () => {
    const body = buildComment({ report, changed: false, spec, baseSha });
    expect(body.startsWith(COMMENT_MARKER)).toBe(true);
    expect(body).toContain('### IPA rule results: no changes');
    expect(body).not.toContain('```');
    expect(body).not.toContain('this pull request (');
  });

  it('cuts the report to fit the length limit and says so', () => {
    const longReport = Array.from({ length: 2000 }, (_, i) => `  xgen-IPA-${i}-some-long-rule-name: +1 -0`);
    const maxLength = 5000;
    const body = buildComment({ report: longReport, changed: true, spec, baseSha, maxLength });
    expect(body.length).toBeLessThanOrEqual(maxLength);
    expect(body).toContain('```\n\n_The report is cut short.');
    expect(body.indexOf('The report is cut short')).toBeGreaterThan(body.lastIndexOf('```text'));
    expect(body).toContain(longReport[0]);
    expect(body).not.toContain(longReport[1999]);
    expect(body.trimEnd().endsWith('--verbose`')).toBe(true);
  });

  it('leaves a report that fits untouched', () => {
    const body = buildComment({ report, changed: true, spec, baseSha, maxLength: 5000 });
    expect(body).not.toContain('cut short');
  });
});
