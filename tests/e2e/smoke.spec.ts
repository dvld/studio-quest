import { DEPLOY_PROFILE, headersFor } from './support/csp-profiles.mjs';
import { expect, test } from './support/fixtures';

const THEME_KEY = 'studioquest.theme';

test.describe('shell smoke', () => {
  test('ENG-A11Y-019: the dashboard has a title, language, landmarks and one heading', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('Dashboard · StudioQuest');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('banner')).toContainText('StudioQuest');
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  });

  test('ENG-A11Y-019: navigating changes the page, title and current link, and focuses main', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Projects' }).click();
    await expect(page).toHaveURL('/projects');
    await expect(page).toHaveTitle('Projects · StudioQuest');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projects');
    await expect(page.getByRole('main')).toContainText('This area is not available yet.');
    await expect(page.getByRole('link', { name: 'Projects' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('link', { name: 'Dashboard', exact: true })).not.toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('main')).toBeFocused();
  });

  test('every section opens a page with its own heading', async ({ page }) => {
    await page.goto('/');
    for (const name of ['Workflows', 'Timer', 'Analytics', 'Settings']) {
      await page.getByRole('link', { name, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    }
  });

  test('an unknown address shows the not-found page with a way back', async ({ page }) => {
    await page.goto('/no/such/page');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
    await expect(page).toHaveTitle('Page not found · StudioQuest');
    await page.getByRole('link', { name: 'Go to the dashboard', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard');
  });

  test('D-09: the theme is dark by default, switches, and is remembered after a reload', async ({
    page,
  }) => {
    await page.goto('/');
    const html = page.locator('html');
    const toggle = page.getByRole('switch', { name: /Dark mode/ });
    await expect(html).toHaveClass(/app-dark/);
    await expect(toggle).toBeChecked();

    await toggle.click();
    await expect(html).not.toHaveClass(/app-dark/);
    await expect(toggle).not.toBeChecked();
    expect(await page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe('light');

    await page.reload();
    await expect(html).not.toHaveClass(/app-dark/);
    await expect(page.getByRole('switch', { name: /Dark mode/ })).not.toBeChecked();

    await page.getByRole('switch', { name: /Dark mode/ }).click();
    await expect(html).toHaveClass(/app-dark/);
    expect(await page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe('dark');
  });

  test('D-09: an invalid stored theme falls back to dark', async ({ page }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(key, 'sepia');
    }, THEME_KEY);
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/app-dark/);
  });

  test('ENG-SEC-005: the shell stores only the theme preference on the device', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('switch', { name: /Dark mode/ }).click();
    await page.getByRole('link', { name: 'Projects' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projects');

    const stored = await page.evaluate(async () => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage).filter((key) => !key.startsWith('e2e.')),
      databases: (await indexedDB.databases()).map((database) => database.name ?? ''),
      cookies: document.cookie,
    }));
    expect(stored.local).toEqual([THEME_KEY]);
    expect(stored.session).toEqual([]);
    expect(stored.databases).toEqual([]);
    expect(stored.cookies).toBe('');
    // Nothing that looks like a credential is stored under any name.
    expect(stored.local.join(' ')).not.toMatch(/token|password|secret|jwt|credential|session/i);
  });

  test('ENG-SEC-033: every response carries the deployment security headers', async ({
    page,
    request,
  }) => {
    const expected = headersFor(DEPLOY_PROFILE);
    const document = await page.goto('/projects');
    const responses = [
      document,
      await request.get('/manifest.webmanifest'),
      await request.get('/favicon.svg'),
    ];
    for (const response of responses) {
      expect(response).not.toBeNull();
      const headers = response?.headers() ?? {};
      for (const [key, value] of Object.entries(expected)) {
        expect(headers[key.toLowerCase()], `${key} on ${response?.url() ?? ''}`).toBe(value);
      }
    }
    // The page works under the policy: the heading renders and nothing was blocked.
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projects');
  });

  test('ENG-NG-002: the application runs without zone.js', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => 'Zone' in window)).toBe(false);
  });

  test('ENG-SEC-034: every request goes to the application origin', async ({ page, baseURL }) => {
    const origins = new Set<string>();
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol === 'http:' || url.protocol === 'https:') origins.add(url.origin);
    });
    await page.goto('/');
    await page.getByRole('link', { name: 'Timer', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Timer');
    expect([...origins]).toEqual([new URL(baseURL ?? '').origin]);
  });

  test('ENG-SEC-040: an unhandled error shows a notification and logs no message content', async ({
    page,
    consoleErrors,
  }) => {
    const logs: string[] = [];
    page.on('console', (message) => logs.push(message.text()));
    page.on('pageerror', () => undefined);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await page.evaluate(() => {
      setTimeout(() => {
        throw new Error('Client Alice Smith, alice@example.com');
      }, 0);
    });

    const alert = page.getByRole('alert');
    await expect(alert).toContainText('Something went wrong');
    await expect(alert).toContainText('Reference:');
    await expect(alert).not.toContainText('Alice');
    await expect.poll(() => logs.some((line) => line.includes('unhandled_error'))).toBe(true);
    expect(logs.join('\n')).not.toContain('Alice');
    expect(logs.join('\n')).not.toContain('alice@example.com');

    await alert.getByRole('button', { name: 'Dismiss' }).click();
    await expect(alert.getByRole('button', { name: 'Dismiss' })).toHaveCount(0);
    // This test throws on purpose. The error was asserted above, so it is not a failure.
    consoleErrors.length = 0;
  });
});
