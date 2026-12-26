import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { open, record } from './support.js';

const KINDS = ['note', 'workflow', 'task', 'project'] as const;

test.describe('Spike 4: the compare view (BR-CNF-004, ENG-A11Y-001, ENG-A11Y-004)', () => {
  for (const kind of KINDS) {
    test(`S4-AC7: the ${kind} compare view has no axe violations and can be resolved with the keyboard alone`, async ({ page, browserName }) => {
      // Safari (and so WebKit) moves between buttons and radios with Option+Tab unless Full Keyboard Access is on.
      const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
      await open(page, true);
      const entity = await page.evaluate((k) => window.spike4.scenario(k), kind);
      await page.evaluate((e) => window.spike4.render(e), entity);

      // Automated accessibility check, WCAG 2.2 AA rules.
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

      // A picture of the view for the design system roadmap phase.
      if (browserName === 'chromium') await page.screenshot({ path: join(__dirname, '..', 'results', `compare-${kind}.png`), fullPage: true });

      // Focus starts on the heading, so a screen reader announces the conflict.
      await expect(page.locator('#conflict-heading')).toBeFocused();
      // The accessibility tree, saved for a manual screen reader review. Playwright's snapshot crashed Firefox on the note view.
      if (browserName !== 'firefox') record(`compare-tree-${kind}`, browserName, { kind, tree: await page.locator('main').ariaSnapshot() });

      // Keyboard only: Tab to the controls, choose with Space, submit with Enter.
      const radios = page.locator('input[type="radio"]');
      const groups = await radios.evaluateAll((els) => [...new Set(els.map((e) => (e as HTMLInputElement).name))]);
      let guard = 0;
      for (const name of groups) {
        // Focus moves to the group by Tab. A group with a chosen default is skipped as a whole.
        const checked = await page.locator(`input[name="${name}"]:checked`).count();
        if (checked > 0) continue;
        for (; guard < 40; guard += 1) {
          await page.keyboard.press(tab);
          const inGroup = await page.evaluate((n) => (document.activeElement as HTMLInputElement | null)?.name === n, name);
          if (inGroup) break;
        }
        await page.keyboard.press('Space');
        await expect(page.locator(`input[name="${name}"]:checked`)).toHaveCount(1);
      }
      for (; guard < 80; guard += 1) {
        const onButton = await page.evaluate(() => document.activeElement?.tagName === 'BUTTON');
        if (onButton) break;
        await page.keyboard.press(tab);
      }
      await page.keyboard.press('Enter');
      await expect(page.locator('#conflict-heading')).toHaveText('Conflict resolved');
      await expect(page.locator('#conflict-heading')).toBeFocused();
      await expect(page.locator('#result')).toContainText('Both original versions stay in the conflict record');

      const after = await page.evaluate(() => window.spike4.summary());
      record(`compare-result-${kind}`, browserName, after);
      expect(after.A.open).toBe(0);
      expect(after.A.pending).toBe(0);
      expect(after.A.records.map((r) => r.status)).toEqual(['resolved']);
      // Both versions are still in the record.
      expect(after.A.records[0]?.local).toBeGreaterThan(0);
      expect(after.A.records[0]?.server).toBeGreaterThan(0);
    });
  }

  test('control: the axe check reports a control with no label', async ({ page }) => {
    await open(page, true);
    const entity = await page.evaluate(() => window.spike4.scenario('project'));
    await page.evaluate((e) => window.spike4.render(e), entity);
    await page.evaluate(() => {
      const bad = document.createElement('input');
      bad.type = 'radio';
      bad.name = 'unlabelled';
      document.getElementById('resolve-form')?.append(bad);
    });
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => v.id)).toContain('label');
  });
});
