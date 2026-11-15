import type { Page } from '@playwright/test';

import { CSP_PROFILES } from '../support/csp-profiles.mjs';
import { expect, profileOf, test } from '../support/fixtures';

// R-05, ENG-SEC-033: the validation suite is run with three header profiles and the
// securitypolicyviolation events are counted. P0 and P2 must report none. P1, the strictest
// policy, is expected to report blocked inline styles, which is the evidence behind ADR-0037.

/** Visits every validation page and drives each overlay, so every runtime style injection happens. */
async function exercise(page: Page): Promise<void> {
  await page.goto('/controls');
  await page.getByRole('button', { name: 'Increment' }).click();
  await page.getByRole('combobox', { name: 'Fruit' }).click();
  await page.getByRole('option', { name: 'Apple' }).click();
  await page.getByRole('tab', { name: 'Details' }).click();
  await page.getByRole('button', { name: 'Hover or focus me' }).hover();
  await page.getByRole('switch', { name: 'Dark mode' }).click();
  await page.getByRole('switch', { name: 'Dark mode' }).click();

  await page.goto('/forms');
  await page.getByLabel('Name').fill('Studio');
  await page.getByLabel('Handle').fill('free');

  await page.goto('/overlays');
  // Each overlay is waited for before it is closed, so a key press never races its animation.
  const dialog = page.getByRole('dialog', { name: 'Example dialog' });
  await page.getByRole('button', { name: 'Open dialog' }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  const popup = page.getByRole('menu', { name: 'Example popup menu' });
  await page.getByRole('button', { name: 'Open popup menu' }).click();
  await expect(popup).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(popup).toBeHidden();

  const drawer = page.getByRole('complementary');
  await page.getByRole('button', { name: 'Open drawer' }).click();
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();

  const confirm = page.getByRole('alertdialog', { name: 'Delete item' });
  await page.getByRole('button', { name: 'Delete item' }).click();
  await expect(confirm).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(confirm).toBeHidden();
  await page.getByRole('button', { name: 'Show toast later' }).click();
  await expect(page.getByText('Saved from a timer.')).toBeVisible();

  await page.goto('/data');
  await page.getByRole('columnheader', { name: /Name/ }).click();
  await page.getByRole('button', { name: /next page/i }).click();

  await page.goto('/async');
  await expect(page.getByTestId('stream')).toHaveText('tick 3');
}

test.describe('ENG-SEC-033: content security policy profiles', () => {
  test('the server sends the profile’s policy header', async ({ page }, testInfo) => {
    const profile = profileOf(testInfo.project.metadata);
    expect(profile).toBeDefined();
    const response = await page.goto('/controls');
    const header = response?.headers()['content-security-policy'];
    expect(header).toBe(
      CSP_PROFILES[profile ?? 'P0'] === '' ? undefined : CSP_PROFILES[profile ?? 'P0'],
    );
  });

  test('counts violations across every validation page and overlay', async ({
    page,
    cspViolations,
  }, testInfo) => {
    const profile = profileOf(testInfo.project.metadata);
    await exercise(page);
    const violations = await cspViolations();

    const byDirective = new Map<string, number>();
    for (const violation of violations) {
      byDirective.set(violation.directive, (byDirective.get(violation.directive) ?? 0) + 1);
    }
    const summary = Object.fromEntries([...byDirective].sort());
    await testInfo.attach('csp-violations', {
      body: JSON.stringify(
        {
          profile,
          total: violations.length,
          byDirective: summary,
          samples: violations.slice(0, 5),
        },
        null,
        2,
      ),
      contentType: 'application/json',
    });
    testInfo.annotations.push({
      type: 'csp-violations',
      description: `${profile ?? '?'}: ${String(violations.length)} ${JSON.stringify(summary)}`,
    });

    if (profile === 'P1') {
      // The strict profile blocks the style elements PrimeNG and Angular insert at run time.
      expect(violations.length, 'P1 is expected to report blocked styles').toBeGreaterThan(0);
      expect([...byDirective.keys()].every((directive) => directive.startsWith('style-src'))).toBe(
        true,
      );
      expect(byDirective.has('script-src-elem')).toBe(false);
    } else {
      expect(violations, `${profile ?? '?'} must report no violations`).toEqual([]);
    }
  });
});
