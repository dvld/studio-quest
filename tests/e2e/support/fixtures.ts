import { expect, test as base, type Page } from '@playwright/test';

import type { CspProfileName } from './csp-profiles.mjs';

export interface CspViolation {
  readonly directive: string;
  readonly blocked: string;
  readonly sample: string;
}

const STORAGE_KEY = 'e2e.cspViolations';

interface Fixtures {
  /** Internal: adds the browser version to the test annotations. */
  _browserVersion: undefined;
  /** When true (the default), a console error or uncaught exception fails the test. */
  shouldFailOnConsoleError: boolean;
  /** Console errors and uncaught exceptions seen so far. */
  consoleErrors: string[];
  /** The content security policy violations the page has reported so far. */
  cspViolations: () => Promise<CspViolation[]>;
}

/** The profile the project serves, or undefined for projects that have none. */
export function profileOf(metadata: unknown): CspProfileName | undefined {
  if (typeof metadata !== 'object' || metadata === null || !('cspProfile' in metadata))
    return undefined;
  const value = metadata.cspProfile;
  return value === 'P0' || value === 'P1' || value === 'P2' || value === 'P3' ? value : undefined;
}

/**
 * Every test fails on a console error, an uncaught exception or a content security policy
 * violation, unless it opts out. That catches ExpressionChangedAfterItHasBeenChecked errors and
 * blocked inline styles or scripts without each test having to look for them. The strict
 * profile P1 is expected to report style violations (ADR-0037), so it is exempt from the last
 * check and its violations are counted by csp.spec.ts instead.
 */
export const test = base.extend<Fixtures>({
  // Records the exact browser build in the results, for the evidence document.
  _browserVersion: [
    async ({ browser }, use, testInfo) => {
      testInfo.annotations.push({
        type: 'browser',
        description: `${browser.browserType().name()} ${browser.version()}`,
      });
      await use(undefined);
    },
    { auto: true },
  ],

  shouldFailOnConsoleError: [true, { option: true }],

  consoleErrors: [
    async ({ page, shouldFailOnConsoleError }, use, testInfo) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('pageerror', (error) => {
        errors.push(error.message);
      });
      await use(errors);
      // Under the strict profile P1 the browser logs every blocked inline style as a console
      // error. That is the expected evidence, counted by csp.spec.ts, not a failure.
      const isStrictProfile = profileOf(testInfo.project.metadata) === 'P1';
      if (shouldFailOnConsoleError && !isStrictProfile)
        expect(errors, 'console errors').toEqual([]);
    },
    { auto: true },
  ],

  cspViolations: [
    async ({ page }, use, testInfo) => {
      // sessionStorage survives navigations inside the tab, so violations from every page are kept.
      await page.addInitScript((key) => {
        document.addEventListener('securitypolicyviolation', (event) => {
          const stored: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
          const list: unknown[] = Array.isArray(stored) ? stored : [];
          list.push({
            directive: event.effectiveDirective,
            blocked: event.blockedURI,
            sample: event.sample,
          });
          sessionStorage.setItem(key, JSON.stringify(list));
        });
      }, STORAGE_KEY);
      const read = async (): Promise<CspViolation[]> => {
        // The page wrote this list itself in the script above, so its shape is known.
        const raw = await page
          .evaluate((key) => sessionStorage.getItem(key) ?? '[]', STORAGE_KEY)
          .catch(() => '[]');
        return JSON.parse(raw) as CspViolation[];
      };
      await use(read);
      if (profileOf(testInfo.project.metadata) !== 'P1') {
        expect(await read(), 'content security policy violations').toEqual([]);
      }
    },
    { auto: true },
  ],
});

/**
 * Waits until no CSS animation or transition is running. Axe reads painted colors, and PrimeNG
 * overlays fade in, so a check that runs mid-animation sees blended colors that differ by browser.
 */
export async function settled(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
}

export { expect };
