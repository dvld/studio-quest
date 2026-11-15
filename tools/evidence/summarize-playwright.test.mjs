import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  browserOf,
  buildEvidence,
  collectCases,
  renderMarkdown,
  summarize,
} from './summarize-playwright.mjs';

const annotation = (type, description) => ({ type, description });

function test(project, status, annotations = []) {
  return { projectName: project, status, annotations, results: [{ status, duration: 10 }] };
}

const REPORT = {
  config: { version: '1.65.0' },
  suites: [
    {
      title: 'validation/overlays.spec.ts',
      file: 'validation/overlays.spec.ts',
      suites: [
        {
          title: 'dialog',
          specs: [
            {
              title: 'opens',
              tests: [
                test('chromium-validation-P0', 'expected', [
                  annotation('browser', 'chromium 158.0'),
                ]),
                test('firefox-validation-P0', 'expected', [annotation('browser', 'firefox 159.0')]),
                test('webkit-validation-P0', 'unexpected'),
              ],
            },
          ],
        },
      ],
    },
    {
      title: 'validation/csp.spec.ts',
      file: 'validation/csp.spec.ts',
      specs: [
        {
          title: 'counts violations',
          tests: [
            test('chromium-csp-P1', 'expected', [
              annotation('csp-violations', 'P1: 77 {"style-src-attr":77}'),
            ]),
            test('chromium-csp-P2', 'skipped'),
          ],
        },
      ],
    },
  ],
};

describe('evidence: Playwright results to compatibility record', () => {
  it('flattens nested suites into one record per test and project, with the full title', () => {
    const cases = collectCases(REPORT);
    assert.equal(cases.length, 5);
    assert.equal(cases[0].file, 'overlays.spec.ts');
    assert.equal(cases[0].title, 'dialog › opens');
    assert.deepEqual(
      cases.slice(0, 3).map((item) => item.status),
      ['passed', 'passed', 'failed'],
    );
  });

  it('names the browser from the project name', () => {
    assert.equal(browserOf('chromium-validation-P2'), 'chromium');
    assert.equal(browserOf('webkit'), 'webkit');
  });

  it('records browser builds, totals and violation counts', () => {
    const summary = summarize(collectCases(REPORT));
    assert.deepEqual(summary.browserBuilds, {
      chromium: 'chromium 158.0',
      firefox: 'firefox 159.0',
    });
    assert.deepEqual(summary.totals['webkit-validation-P0'], {
      passed: 0,
      failed: 1,
      skipped: 0,
      flaky: 0,
    });
    assert.deepEqual(summary.totals['chromium-csp-P2'], {
      passed: 0,
      failed: 0,
      skipped: 1,
      flaky: 0,
    });
    assert.equal(summary.profileCounts.length, 1);
  });

  it('builds an evidence record with the environment and a run reference', () => {
    const evidence = buildEvidence(REPORT, {
      runUrl: 'https://example.test/run/1',
      now: new Date('2026-11-14T00:00:00Z'),
    });
    assert.equal(evidence.schema, 1);
    assert.equal(evidence.generatedAt, '2026-11-14T00:00:00.000Z');
    assert.equal(evidence.runUrl, 'https://example.test/run/1');
    assert.equal(evidence.environment.playwright, '1.65.0');
    assert.ok(evidence.environment.node.startsWith('v'));
    assert.equal(evidence.cases.length, 5);
  });

  it('renders pass counts per case group, failures, skips and violation counts', () => {
    const markdown = renderMarkdown(buildEvidence(REPORT));
    assert.match(
      markdown,
      /Dialog, drawer, menus, confirm dialog, toast \(R-04\) \| 1\/1 pass \| 1\/1 pass \| 0\/1 pass, 1 FAIL \|/,
    );
    assert.match(markdown, /Content security policy profiles \(R-05\)/);
    assert.match(markdown, /## Skipped cases/);
    assert.match(markdown, /chromium csp-P1|chromium-csp-P1|chromium P1/);
    assert.match(markdown, /local run, no CI link yet/);
    assert.match(markdown, /chromium: chromium 158.0/);
  });

  it('does not use the bare word that the terminology rules forbid', () => {
    const markdown = renderMarkdown(buildEvidence(REPORT));
    assert.doesNotMatch(markdown, /\bphase\b/i);
  });
});
