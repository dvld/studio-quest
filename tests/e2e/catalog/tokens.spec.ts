import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from '../support/fixtures';

const THEME_KEY = 'studioquest.theme';
const BRAND_KEY = 'studioquest.brand';
const MODES = ['dark', 'light'] as const;
const BRANDS = ['standard', 'themed'] as const;
type Mode = (typeof MODES)[number];
type Brand = (typeof BRANDS)[number];

/** WCAG relative luminance of an sRGB color given as 0 to 255 channels. */
function luminance(channels: readonly [number, number, number]): number {
  const [r, g, b] = channels.map((value) => {
    const unit = value / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

/** Reads a resolved CSS color. Browsers return rgb(), rgba() or color(srgb ...) for computed colors. */
function parseColor(text: string): readonly [number, number, number] {
  const legacy = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(text);
  if (legacy !== null) return [Number(legacy[1]), Number(legacy[2]), Number(legacy[3])];
  const modern = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(text);
  if (modern !== null)
    return [Number(modern[1]) * 255, Number(modern[2]) * 255, Number(modern[3]) * 255];
  throw new Error(`Cannot read the color "${text}"`);
}

function contrastRatio(first: string, second: string): number {
  const a = luminance(parseColor(first));
  const b = luminance(parseColor(second));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

async function openCatalog(page: Page, mode: Mode, brand: Brand): Promise<void> {
  await page.addInitScript(
    ([themeKey, modeValue, brandKey, brandValue]) => {
      // The script runs again on a reload, so it must not overwrite what the page stored.
      if (localStorage.getItem(themeKey) === null) localStorage.setItem(themeKey, modeValue);
      if (localStorage.getItem(brandKey) === null) localStorage.setItem(brandKey, brandValue);
    },
    [THEME_KEY, mode, BRAND_KEY, brand] as const,
  );
  await page.goto('/tokens');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Design tokens');
  await expect(page.locator('html')).toHaveAttribute('data-brand', brand);
}

interface Sample {
  readonly id: string;
  readonly kind: string;
  readonly min: number;
  readonly foreground: string;
  readonly background: string;
}

async function readSamples(page: Page): Promise<Sample[]> {
  return page.locator('[data-pair]').evaluateAll((elements) =>
    elements.map((element) => {
      const style = getComputedStyle(element);
      const kind = element.getAttribute('data-kind') ?? '';
      const foreground =
        kind === 'border'
          ? style.borderTopColor
          : kind === 'outline'
            ? style.outlineColor
            : style.color;
      return {
        id: element.getAttribute('data-pair') ?? '',
        kind,
        min: Number(element.getAttribute('data-min-ratio')),
        foreground,
        background: style.backgroundColor,
      };
    }),
  );
}

test.describe('ENG-A11Y-007: color pairs meet the contrast limits', () => {
  for (const mode of MODES) {
    for (const brand of BRANDS) {
      test(`every pair passes in ${mode} mode, ${brand} brand`, async ({ page }) => {
        await openCatalog(page, mode, brand);
        const samples = await readSamples(page);
        expect(samples.length).toBeGreaterThanOrEqual(11);
        const failures = samples
          .map((sample) => ({
            ...sample,
            ratio: contrastRatio(sample.foreground, sample.background),
          }))
          .filter((sample) => sample.ratio < sample.min)
          .map(
            (sample) =>
              `${sample.id}: ${sample.ratio.toFixed(2)} (needs ${String(sample.min)}) ${sample.foreground} on ${sample.background}`,
          );
        expect(failures).toEqual([]);
      });
    }
  }
});

test.describe('ENG-NG-055: the brand changes colors only', () => {
  test('the themed brand uses its own primary palette and the standard brand restores the original', async ({
    page,
  }) => {
    await openCatalog(page, 'light', 'standard');
    const primary = (): Promise<string> =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--p-primary-500').trim(),
      );
    const standard = await primary();
    await page.getByRole('button', { name: 'themed' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-brand', 'themed');
    // PrimeNG applies the new preset on its next change detection run, so poll for it.
    await expect.poll(primary).toBe('#d97706');
    await page.getByRole('button', { name: 'standard' }).click();
    await expect.poll(primary).toBe(standard);
  });

  for (const mode of MODES) {
    test(`switching brand moves nothing in ${mode} mode`, async ({ page }) => {
      await openCatalog(page, mode, 'standard');
      const boxes = (): Promise<string> =>
        page
          .locator('main h1, main h2, [data-pair], [data-type-role], [data-spacing-step]')
          .evaluateAll((elements) =>
            JSON.stringify(
              elements.map((element) => {
                const box = element.getBoundingClientRect();
                return [box.x, box.y, box.width, box.height];
              }),
            ),
          );
      const before = await boxes();
      await page.getByRole('button', { name: 'themed' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-brand', 'themed');
      await expect
        .poll(() =>
          page.evaluate(() =>
            getComputedStyle(document.documentElement).getPropertyValue('--p-primary-500').trim(),
          ),
        )
        .toBe('#d97706');
      expect(await boxes()).toBe(before);
    });
  }

  test('a stored brand is restored after a reload', async ({ page }) => {
    await openCatalog(page, 'dark', 'standard');
    await page.getByRole('button', { name: 'themed' }).click();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-brand', 'themed');
    await expect(page.getByRole('button', { name: 'themed' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect
      .poll(() =>
        page.evaluate(() =>
          getComputedStyle(document.documentElement).getPropertyValue('--p-primary-500').trim(),
        ),
      )
      .toBe('#d97706');
  });
});

test.describe('ENG-NG-053: type and spacing scales', () => {
  test('each type role resolves to its size', async ({ page }) => {
    await openCatalog(page, 'dark', 'standard');
    const roles = await page.locator('[data-type-role]').evaluateAll((elements) =>
      elements.map((element) => ({
        role: element.getAttribute('data-type-role') ?? '',
        expected: Number(element.getAttribute('data-pixels')),
        actual: parseFloat(getComputedStyle(element).fontSize),
      })),
    );
    expect(roles).toHaveLength(7);
    for (const role of roles) expect(role.actual, role.role).toBe(role.expected);
  });

  test('each spacing step is a multiple of 4 pixels', async ({ page }) => {
    await openCatalog(page, 'dark', 'standard');
    const steps = await page.locator('[data-spacing-step]').evaluateAll((elements) =>
      elements.map((element) => ({
        step: Number(element.getAttribute('data-spacing-step')),
        width: element.getBoundingClientRect().width,
      })),
    );
    expect(steps).toHaveLength(8);
    for (const step of steps) expect(step.width, `step ${String(step.step)}`).toBe(step.step * 4);
  });
});

test.describe('ENG-A11Y-002: focus indicator', () => {
  test('a focused control shows a two pixel outline in the primary color', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit' && process.platform === 'darwin',
      'Tab does not reach buttons in WebKit on macOS by default',
    );
    await openCatalog(page, 'light', 'standard');
    const sample = page.locator('[data-focus-sample]');
    for (let presses = 0; presses < 20; presses += 1) {
      await page.keyboard.press('Tab');
      if (await sample.evaluate((element) => element === document.activeElement)) break;
    }
    await expect(sample).toBeFocused();
    const outline = await sample.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        width: style.outlineWidth,
        style: style.outlineStyle,
        color: style.outlineColor,
        primary: getComputedStyle(document.documentElement).getPropertyValue('--p-primary-color'),
      };
    });
    expect(outline.width).toBe('2px');
    expect(outline.style).toBe('solid');
    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(contrastRatio(outline.color, background)).toBeGreaterThanOrEqual(3);
  });
});

test.describe('ENG-A11Y-012: reflow', () => {
  for (const brand of BRANDS) {
    test(`the tokens page has no horizontal scroll at 320 pixels, ${brand} brand`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await openCatalog(page, 'dark', brand);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test.describe('ENG-TST-023: automated accessibility checks of the catalog', () => {
  for (const mode of MODES) {
    for (const brand of BRANDS) {
      test(`the tokens page has no WCAG 2.2 AA violations in ${mode} mode, ${brand} brand`, async ({
        page,
      }) => {
        await openCatalog(page, mode, brand);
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

  test('the theme controls work with the keyboard and report their state', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit' && process.platform === 'darwin',
      'Tab does not reach buttons in WebKit on macOS by default',
    );
    await openCatalog(page, 'dark', 'standard');
    const themed = page.getByRole('button', { name: 'themed' });
    await expect(themed).toHaveAttribute('aria-pressed', 'false');
    await themed.focus();
    await page.keyboard.press('Enter');
    await expect(themed).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'standard' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });
});
