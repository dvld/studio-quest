import AxeBuilder from '@axe-core/playwright';

import { expect, settled, test } from '../support/fixtures';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.describe('ENG-A11Y-004: dialog', () => {
  test('moves focus in, traps it, closes on Escape and returns focus to the trigger', async ({
    page,
  }) => {
    await page.goto('/overlays');
    const trigger = page.getByRole('button', { name: 'Open dialog' });
    await trigger.click();

    const dialog = page.getByRole('dialog', { name: 'Example dialog' });
    await expect(dialog).toBeVisible();
    await expect
      .poll(() => dialog.evaluate((element) => element.contains(document.activeElement)))
      .toBe(true);

    for (let step = 0; step < 6; step += 1) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(
        true,
      );
    }
    for (let step = 0; step < 3; step += 1) {
      await page.keyboard.press('Shift+Tab');
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(
        true,
      );
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('closes from its own button and returns focus', async ({ page }) => {
    await page.goto('/overlays');
    const trigger = page.getByRole('button', { name: 'Open dialog' });
    await trigger.click();
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await expect(page.getByRole('dialog', { name: 'Example dialog' })).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('has no accessibility violations while open', async ({ page }) => {
    await page.goto('/overlays');
    await expect(page.getByRole('heading', { level: 1, name: 'Overlays' })).toBeVisible();
    await settled(page);
    // The page behind the modal scrim is checked closed, on its own. Behind the scrim its colors
    // are blended with the mask, which gives different contrast results in each browser.
    const closed = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    expect(closed.violations.map((violation) => violation.id)).toEqual([]);

    await page.getByRole('button', { name: 'Open dialog' }).click();
    await expect(page.getByRole('dialog', { name: 'Example dialog' })).toBeVisible();
    // The dialog fades in. Axe reads colors, so it must not run while they are blending.
    await settled(page);
    const results = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withTags(TAGS)
      .analyze();
    expect(
      results.violations.map(
        (violation) =>
          `${violation.id}: ${violation.nodes.map((n) => n.target.join(' ')).join(', ')}`,
      ),
    ).toEqual([]);
  });
});

test.describe('ENG-NG-051: menu and popup menu', () => {
  test('a menu item runs its command by mouse and by keyboard', async ({ page }) => {
    await page.goto('/overlays');
    await page.getByRole('menuitem', { name: 'Rename' }).first().click();
    await expect(page.getByTestId('last-action')).toHaveText('rename');

    const menu = page.getByRole('menu', { name: 'Example menu' });
    await menu.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('last-action')).not.toHaveText('none');
  });

  test('a popup menu opens, is operable by keyboard, closes on Escape and returns focus', async ({
    page,
  }) => {
    await page.goto('/overlays');
    const trigger = page.getByRole('button', { name: 'Open popup menu' });
    await trigger.click();
    const popup = page.getByRole('menu', { name: 'Example popup menu' });
    await expect(popup).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await popup.getByRole('menuitem', { name: 'Archive' }).click();
    await expect(page.getByTestId('last-action')).toHaveText('archive');
    await expect(popup).toBeHidden();
  });

  test('the open popup menu has no accessibility violations', async ({ page }) => {
    await page.goto('/overlays');
    await page.getByRole('button', { name: 'Open popup menu' }).click();
    await expect(page.getByRole('menu', { name: 'Example popup menu' })).toBeVisible();
    await settled(page);
    const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });
});

test.describe('ENG-NG-051: drawer', () => {
  test('opens, closes on Escape and returns focus to the trigger', async ({ page }) => {
    await page.goto('/overlays');
    const trigger = page.getByRole('button', { name: 'Open drawer' });
    await trigger.click();
    // PrimeNG exposes the drawer as a complementary landmark, not as a dialog.
    const drawer = page.getByRole('complementary');
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('button', { name: 'Close' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});

test.describe('ENG-NG-051: confirm dialog', () => {
  test('accept and reject run their callbacks, and focus returns to the trigger', async ({
    page,
  }) => {
    await page.goto('/overlays');
    const trigger = page.getByRole('button', { name: 'Delete item' });

    await trigger.click();
    // PrimeNG leaves an empty, unnamed alertdialog in the page when closed, so the open one is
    // found by its name (ADR-0036).
    const dialog = page.getByRole('alertdialog', { name: 'Delete item' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Yes' }).click();
    await expect(page.getByTestId('last-action')).toHaveText('delete accepted');
    await expect(trigger).toBeFocused();

    await trigger.click();
    await dialog.getByRole('button', { name: 'No' }).click();
    await expect(page.getByTestId('last-action')).toHaveText('delete rejected');
  });

  test('Escape rejects without running accept', async ({ page }) => {
    await page.goto('/overlays');
    await page.getByRole('button', { name: 'Delete item' }).click();
    await expect(page.getByText('Delete the item? This cannot be undone.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Delete the item? This cannot be undone.')).toBeHidden();
    await expect(page.getByTestId('last-action')).not.toHaveText('delete accepted');
  });
});

test.describe('ENG-NG-051: toast', () => {
  test('a toast added from an asynchronous callback appears and is announced', async ({ page }) => {
    await page.goto('/overlays');
    await page.getByRole('button', { name: 'Show toast later' }).click();
    await expect(page.getByText('Saved from a timer.')).toBeVisible();
    await expect(
      page
        .locator('[role="alert"], [role="status"], [aria-live]')
        .filter({ hasText: 'Saved from a timer.' })
        .first(),
    ).toBeAttached();
  });
});
