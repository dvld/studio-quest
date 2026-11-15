import type { Page } from '@playwright/test';

import { expect, test } from './support/fixtures';

/**
 * Waits until the service worker controls the page and every file of the application shell is in
 * its cache. The driver state alone does not prove that, so the cache is compared with the file
 * list in ngsw.json.
 */
async function waitForServiceWorker(page: Page): Promise<void> {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          if (navigator.serviceWorker.controller === null) return 'not controlling';
          const manifest = (await (await fetch('/ngsw.json')).json()) as {
            assetGroups: { name: string; urls: string[] }[];
          };
          const shell = manifest.assetGroups.find((group) => group.name === 'app-shell');
          if (shell === undefined) return 'no app-shell group';
          const cacheName = (await caches.keys()).find((name) =>
            name.endsWith(':assets:app-shell:cache'),
          );
          if (cacheName === undefined) return 'no app-shell cache';
          const cached = (await (await caches.open(cacheName)).keys()).map(
            (request) => new URL(request.url).pathname,
          );
          const missing = shell.urls.filter((url) => !cached.includes(url));
          return missing.length === 0 ? 'ready' : `missing ${missing.join(', ')}`;
        }),
      { message: 'the service worker takes control and caches the whole shell' },
    )
    .toBe('ready');
}

test.describe('ADR-0026: application shell service worker', () => {
  test('the manifest and icons are served', async ({ page, request }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      'href',
      'manifest.webmanifest',
    );
    const manifest = await request.get('/manifest.webmanifest');
    expect(manifest.ok()).toBe(true);
    const body = (await manifest.json()) as {
      name: string;
      icons: { src: string; sizes: string }[];
    };
    expect(body.name).toBe('StudioQuest');
    for (const icon of body.icons) {
      const response = await request.get(`/${icon.src}`);
      expect(response.ok(), icon.src).toBe(true);
      expect(response.headers()['content-type']).toBe('image/png');
    }
  });

  test('ENG-A11Y-020: the shell loads offline, and the offline state is announced', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard');
    await waitForServiceWorker(page);

    await context.setOffline(true);
    await expect(page.getByTestId('offline-badge')).toHaveText('Offline');
    await expect(page.getByRole('status')).toContainText('You are offline');

    // A reload and a route that was never visited both come from the service worker cache,
    // including the lazy-loaded page chunk.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard');
    await expect(page.getByTestId('offline-badge')).toBeVisible();
    await page.getByRole('link', { name: 'Workflows', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Workflows');
    await page.goto('/analytics');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Analytics');
  });

  // Reconnection is tested in a document that was open the whole time. In Playwright's Firefox, a
  // page that was loaded while offline gets navigator.onLine = true when the connection returns,
  // but no `online` event, so the app cannot be told. Chromium and WebKit send the event.
  test('ENG-A11Y-020: going back online removes the offline state and announces it', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard');

    await context.setOffline(true);
    await expect(page.getByTestId('offline-badge')).toHaveText('Offline');
    await context.setOffline(false);
    await expect(page.getByTestId('offline-badge')).toHaveCount(0);
    await expect(page.getByRole('status')).toContainText('You are back online');
  });

  test('ENG-NG-063: the worker caches only static files, never data', async ({ page }) => {
    await page.goto('/');
    await waitForServiceWorker(page);
    const config = await page.evaluate(async () => {
      const response = await fetch('/ngsw.json');
      return (await response.json()) as {
        dataGroups?: unknown[];
        assetGroups?: { urls: string[] }[];
      };
    });
    expect(config.dataGroups ?? []).toEqual([]);
    const urls = (config.assetGroups ?? []).flatMap((group) => group.urls);
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(url, url).toMatch(/^\/[^/]/);
      expect(url).toMatch(/\.(js|css|html|svg|png|webmanifest)$/);
    }
  });
});
