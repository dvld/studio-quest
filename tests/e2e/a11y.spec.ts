import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, test } from './support/fixtures';

const THEME_KEY = 'studioquest.theme';

/**
 * Safari on macOS does not move focus to links and buttons with Tab unless a system setting is
 * on, and Playwright's WebKit build follows that. The keyboard tests that depend on it run in
 * WebKit on Linux, which CI uses, and in Chromium and Firefox everywhere.
 */
function skipTabToLinksOnMac(browserName: string): void {
  test.skip(
    browserName === 'webkit' && process.platform === 'darwin',
    'Tab does not reach links in WebKit on macOS by default',
  );
}
const THEMES = ['dark', 'light'] as const;
const PAGES = [
  { path: '/', heading: 'Dashboard' },
  { path: '/projects', heading: 'Projects' },
  { path: '/missing', heading: 'Page not found' },
] as const;

async function openWithTheme(page: Page, path: string, theme: (typeof THEMES)[number]) {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [THEME_KEY, theme] as const,
  );
  await page.goto(path);
}

test.describe('ENG-TST-023: automated accessibility checks', () => {
  for (const theme of THEMES) {
    for (const { path, heading } of PAGES) {
      test(`${path} has no WCAG 2.2 AA violations in the ${theme} theme`, async ({ page }) => {
        await openWithTheme(page, path, theme);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        const summary = results.violations.map(
          (violation) =>
            `${violation.id} (${violation.impact ?? 'n/a'}): ${violation.nodes
              .map((node) => node.target.join(' '))
              .join(', ')}`,
        );
        expect(summary).toEqual([]);
      });
    }
  }

  test('control: the engine reports a known violation, so a clean result means something', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.evaluate(() => {
      const image = document.createElement('img');
      image.src = '/favicon.svg';
      document.querySelector('main')?.append(image);
    });
    const results = await new AxeBuilder({ page }).withTags(['wcag2a']).analyze();
    expect(results.violations.map((violation) => violation.id)).toContain('image-alt');
  });

  test('the notification regions have no violations when a message is shown', async ({
    page,
    consoleErrors,
  }) => {
    await page.goto('/');
    await page.evaluate(() => {
      setTimeout(() => {
        throw new Error('trigger');
      }, 0);
    });
    page.on('pageerror', () => undefined);
    await expect(page.getByRole('alert')).toContainText('Reference:');
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
    // The page threw on purpose to show a notification.
    consoleErrors.length = 0;
  });
});

test.describe('ENG-A11Y-002: keyboard operation', () => {
  test('the tab order is the skip link, the logo link, the theme switch, then the navigation', async ({
    page,
    browserName,
  }) => {
    skipTabToLinksOnMac(browserName);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const order: string[] = [];
    for (let step = 0; step < 9; step += 1) {
      await page.keyboard.press('Tab');
      order.push(
        await page.evaluate(() => {
          const element = document.activeElement;
          const label = element?.getAttribute('aria-label');
          const text = element instanceof HTMLElement ? element.innerText : '';
          return (label ?? text).replace(/\s+/g, ' ').trim();
        }),
      );
    }
    expect(order).toEqual([
      'Skip to main content',
      'StudioQuest, go to the dashboard',
      'Dark mode On',
      'Dashboard',
      'Projects',
      'Workflows',
      'Timer',
      'Analytics',
      'Settings',
    ]);
  });

  test('the skip link is visible when focused and moves focus to main without changing the route', async ({
    page,
    browserName,
  }) => {
    skipTabToLinksOnMac(browserName);
    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    await expect(page).toHaveURL('/settings');
  });

  test('WCAG 2.4.7: a focused control has a visible focus indicator', async ({
    page,
    browserName,
  }) => {
    skipTabToLinksOnMac(browserName);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (let step = 0; step < 4; step += 1) await page.keyboard.press('Tab');
    const outline = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement ?? document.body);
      return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) };
    });
    expect(outline.style).not.toBe('none');
    expect(outline.width).toBeGreaterThanOrEqual(2);
  });

  test('links open with Enter and the theme switch works with Space', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Timer', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Timer');

    const toggle = page.getByRole('switch', { name: /Dark mode/ });
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(toggle).not.toBeChecked();
    await expect(page.locator('html')).not.toHaveClass(/app-dark/);
  });
});

test.describe('ENG-A11Y-012: reflow and target size', () => {
  for (const width of [320, 768, 1440]) {
    test(`there is no horizontal scrolling at ${String(width)} px wide`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const { path } of PAGES) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${path} at ${String(width)} px`).toBeLessThanOrEqual(0);
      }
    });
  }

  test('ENG-A11Y-010: links and buttons are at least 24 by 24 CSS pixels', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const small = await page.evaluate(() =>
      Array.from(document.querySelectorAll('header a, header button, nav a, main a, main button'))
        .map((element) => {
          const box = element.getBoundingClientRect();
          return { name: element.textContent.trim(), width: box.width, height: box.height };
        })
        .filter((box) => box.width < 24 || box.height < 24),
    );
    expect(small).toEqual([]);
  });

  test('the content stays usable at 200 percent text size', async ({ page }) => {
    await page.goto('/');
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    await expect(page.getByRole('link', { name: 'Settings', exact: true })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('ENG-A11Y-009: reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the reduced motion preference is honoured and nothing is animating', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(
      true,
    );
    await page.getByRole('switch', { name: /Dark mode/ }).click();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});
