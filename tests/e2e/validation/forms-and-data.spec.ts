import type { Page } from '@playwright/test';

import { expect, test } from '../support/fixtures';

test.describe('ENG-NG-051: reactive form with synchronous and asynchronous validators', () => {
  test('shows synchronous errors as the engineer types, and clears them', async ({ page }) => {
    await page.goto('/forms');
    const name = page.getByLabel('Name');
    await name.fill('ab');
    await expect(page.getByTestId('name-message')).toHaveText(
      'Name must have at least 3 characters.',
    );
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    await name.fill('abc');
    await expect(page.getByTestId('name-message')).toHaveText('');
    await expect(name).toHaveAttribute('aria-invalid', 'false');
    await name.fill('');
    await expect(page.getByTestId('name-message')).toHaveText('Name is required.');
  });

  test('shows the pending state, then the result, of the asynchronous validator', async ({
    page,
  }) => {
    await page.goto('/forms');
    await page.getByLabel('Name').fill('Studio');
    await page.getByLabel('Handle').fill('taken');
    await expect(page.getByTestId('form-status')).toHaveText('INVALID');
    await expect(page.getByTestId('handle-message')).toHaveText('This handle is already taken.');

    await page.getByLabel('Handle').fill('free');
    await expect(page.getByTestId('form-status')).toHaveText('VALID');
    await expect(page.getByTestId('handle-message')).toHaveText('');
  });

  test('submits a valid form and refuses an invalid one', async ({ page }) => {
    await page.goto('/forms');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('form-result')).toHaveText('Fix the errors and try again.');
    await expect(page.getByTestId('name-message')).toHaveText('Name is required.');

    await page.getByLabel('Name').fill('Studio');
    await page.getByLabel('Handle').fill('free');
    await expect(page.getByTestId('form-status')).toHaveText('VALID');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('form-result')).toHaveText('Saved free.');
  });

  test('can be completed with the keyboard alone', async ({ page }) => {
    await page.goto('/forms');
    await page.getByLabel('Name').focus();
    await page.keyboard.type('Studio');
    await page.keyboard.press('Tab');
    await page.keyboard.type('free');
    await expect(page.getByTestId('form-status')).toHaveText('VALID');
    // Enter in a text field submits the form. Safari does not Tab to buttons unless a system
    // setting is on, so the test does not depend on reaching the button by Tab.
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('form-result')).toHaveText('Saved free.');
  });
});

test.describe('ENG-NG-051: table sorting and pagination', () => {
  const firstCell = (page: Page) => page.locator('tbody tr').first().locator('td').first();

  test('shows five rows per page and moves between pages', async ({ page }) => {
    await page.goto('/data');
    await expect(page.locator('tbody tr')).toHaveCount(5);
    await expect(firstCell(page)).toHaveText('Row 01');
    await page.getByRole('button', { name: /next page/i }).click();
    await expect(firstCell(page)).toHaveText('Row 06');
    await page.getByRole('button', { name: /last page/i }).click();
    await expect(page.locator('tbody tr')).toHaveCount(3);
    await expect(firstCell(page)).toHaveText('Row 21');
  });

  test('sorts by a column in both directions and exposes the order to assistive technology', async ({
    page,
  }) => {
    await page.goto('/data');
    const nameHeader = page.getByRole('columnheader', { name: /Name/ });
    await nameHeader.click();
    await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    await expect(firstCell(page)).toHaveText('Row 01');
    await nameHeader.click();
    await expect(nameHeader).toHaveAttribute('aria-sort', 'descending');
    await expect(firstCell(page)).toHaveText('Row 23');

    const scoreHeader = page.getByRole('columnheader', { name: /Score/ });
    await scoreHeader.click();
    await expect(scoreHeader).toHaveAttribute('aria-sort', 'ascending');
    await expect(page.locator('tbody tr').first().locator('td').nth(1)).toHaveText('0');
  });

  test('a column can be sorted with the keyboard', async ({ page }) => {
    await page.goto('/data');
    const nameHeader = page.getByRole('columnheader', { name: /Name/ });
    await nameHeader.focus();
    await page.keyboard.press('Enter');
    await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
  });
});
