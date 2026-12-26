import { expect, test } from '@playwright/test';

test('a scenario opens straight from the address, for a manual check', async ({ page }) => {
  for (const kind of ['note', 'workflow', 'task', 'project']) {
    await page.goto(`/?scenario=${kind}`);
    await expect(page.locator('#conflict-heading')).toContainText('Conflict:');
    await expect(page.locator('#conflict-heading')).toBeFocused();
    await expect(page.getByRole('button', { name: 'Resolve conflict' })).toBeVisible();
  }
});
