import { expect, test } from '../support/fixtures';

// R-04: PrimeNG controls under zoneless change detection. No case calls markForCheck,
// detectChanges or NgZone (tools/compat-check scans the sources), and the fixtures fail a test on a
// console error such as ExpressionChangedAfterItHasBeenChecked.

test.describe('ENG-NG-051: zoneless runtime', () => {
  test('there is no Zone and no zone script in the page', async ({ page }) => {
    await page.goto('/controls');
    await expect(page.getByRole('heading', { level: 1, name: 'Controls' })).toBeVisible();
    expect(await page.evaluate(() => 'Zone' in window)).toBe(false);
    const scripts = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((name) => /\.js(\?|$)/.test(name)),
    );
    expect(scripts.length).toBeGreaterThan(0);
    expect(scripts.filter((name) => /zone/i.test(name))).toEqual([]);
  });
});

test.describe('ENG-NG-051: button, input and select update signals', () => {
  test('a button click updates a signal and the screen', async ({ page }) => {
    await page.goto('/controls');
    const button = page.getByRole('button', { name: 'Increment' });
    await button.click();
    await button.click();
    await button.click();
    await expect(page.getByTestId('count')).toHaveText('3');
  });

  test('typing in an input updates a signal and the screen', async ({ page }) => {
    await page.goto('/controls');
    await page.getByLabel('Type here').fill('hello studio');
    await expect(page.getByTestId('echo')).toHaveText('hello studio');
    await page.getByLabel('Type here').fill('');
    await expect(page.getByTestId('echo')).toHaveText('');
  });

  test('choosing an option in a select updates a signal, by mouse and by keyboard', async ({
    page,
  }) => {
    await page.goto('/controls');
    await expect(page.getByTestId('fruit')).toHaveText('none');

    await page.getByRole('combobox', { name: 'Fruit' }).click();
    await page.getByRole('option', { name: 'Banana' }).click();
    await expect(page.getByTestId('fruit')).toHaveText('banana');

    await page.getByRole('combobox', { name: 'Fruit' }).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('option', { name: 'Cherry' }).click();
    await expect(page.getByTestId('fruit')).toHaveText('cherry');
  });
});

test.describe('ENG-NG-051: tabs, tooltip and theme', () => {
  test('tabs switch panels by mouse and by arrow keys', async ({ page }) => {
    await page.goto('/controls');
    const overview = page.getByRole('tab', { name: 'Overview' });
    const details = page.getByRole('tab', { name: 'Details' });
    await expect(overview).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Overview panel')).toBeVisible();

    await details.click();
    await expect(details).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Details panel')).toBeVisible();

    await overview.click();
    await overview.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(details).toHaveAttribute('aria-selected', 'true');
  });

  test('a tooltip appears on hover and on keyboard focus', async ({ page }) => {
    await page.goto('/controls');
    const trigger = page.getByRole('button', { name: 'Hover or focus me' });
    await trigger.hover();
    await expect(page.getByText('Tooltip text')).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(page.getByText('Tooltip text')).toBeHidden();
    await trigger.focus();
    await expect(page.getByText('Tooltip text')).toBeVisible();
  });

  test('the theme switch restyles PrimeNG components without a reload', async ({ page }) => {
    await page.goto('/controls');
    // The component's own design token changes with the theme. Its painted color is not compared,
    // because PrimeNG animates it and a read during the transition is not stable.
    // PrimeNG 22 resolves its tokens with light-dark(), driven by color-scheme, so the token's text
    // never changes. A probe element paints the token, and its computed color is the resolved value.
    const background = (): Promise<string> =>
      page.evaluate(() => {
        const probe = document.createElement('div');
        probe.style.background = 'var(--p-select-background)';
        document.body.append(probe);
        const color = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return color;
      });
    // PrimeNG injects its theme when the app starts, so wait until the token has a value.
    await expect.poll(background).toMatch(/^rgb\(/);
    const dark = await background();
    expect(dark).toMatch(/^rgb\(/);
    await expect(page.locator('html')).toHaveClass(/app-dark/);

    await page.getByRole('switch', { name: 'Dark mode' }).click();
    await expect(page.locator('html')).not.toHaveClass(/app-dark/);
    await expect.poll(background).not.toBe(dark);

    await page.getByRole('switch', { name: 'Dark mode' }).click();
    await expect.poll(background).toBe(dark);
  });
});

test.describe('ENG-NG-051: values changed by timers, fetch and RxJS', () => {
  test('reach the screen with no interaction and no manual change detection', async ({ page }) => {
    await page.goto('/async');
    await expect(page.getByTestId('timer')).toHaveText('fired');
    await expect(page.getByTestId('fetch')).toHaveText('status 200');
    await expect(page.getByTestId('stream')).toHaveText('tick 3');
  });
});
