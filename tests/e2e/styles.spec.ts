import { expect, test } from './support/fixtures';

// ENG-NG-054: the cascade layer order is proven in a real browser. The probes are added to the
// page the way PrimeNG adds its styles: inside a named layer, with no !important.

test.describe('ENG-NG-054: cascade layers in the production build', () => {
  test('a Tailwind utility overrides a rule in the PrimeNG layer without !important', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const radius = await page.evaluate(() => {
      const style = document.createElement('style');
      // `rounded-lg` is a Tailwind utility the build emits. The probe rule sits in the primeui layer.
      style.textContent = '@layer primeui { .probe-radius { border-radius: 0; } }';
      document.head.append(style);
      const withUtility = document.createElement('div');
      withUtility.className = 'probe-radius rounded-lg';
      const withoutUtility = document.createElement('div');
      withoutUtility.className = 'probe-radius';
      document.body.append(withUtility, withoutUtility);
      return {
        withUtility: getComputedStyle(withUtility).borderTopLeftRadius,
        withoutUtility: getComputedStyle(withoutUtility).borderTopLeftRadius,
      };
    });
    expect(radius.withoutUtility).toBe('0px');
    expect(radius.withUtility).toBe('8px');
  });

  test('the PrimeNG layer sits above the Tailwind base layer', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const color = await page.evaluate(() => {
      const style = document.createElement('style');
      style.textContent =
        '@layer base { .probe-color { color: rgb(1, 1, 1); } }' +
        '@layer primeui { .probe-color { color: rgb(2, 2, 2); } }';
      document.head.append(style);
      const element = document.createElement('div');
      element.className = 'probe-color';
      document.body.append(element);
      return getComputedStyle(element).color;
    });
    expect(color).toBe('rgb(2, 2, 2)');
  });

  test('the layer order is theme, base, primeui, components, utilities', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // The first layer to be declared sorts lowest, so a lower layer loses to every later one.
    const winners = await page.evaluate(() => {
      const order = ['theme', 'base', 'primeui', 'components', 'utilities'];
      const style = document.createElement('style');
      style.textContent = order
        .map((layer, index) => `@layer ${layer} { .probe-order { z-index: ${String(index)}; } }`)
        .join('\n');
      document.head.append(style);
      const element = document.createElement('div');
      element.className = 'probe-order';
      element.style.position = 'relative';
      document.body.append(element);
      return getComputedStyle(element).zIndex;
    });
    // The utilities layer is last, so its rule wins.
    expect(winners).toBe('4');
  });
});
