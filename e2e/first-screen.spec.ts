import { expect, test } from './fixtures';
import { signInAsDemoClient } from './helpers';

const quick = (page: import('@playwright/test').Page) => page.getByRole('group', { name: 'Быстрый вызов' });

test.describe('quick help buttons', () => {
  test.beforeEach(async ({ page }) => { await signInAsDemoClient(page); });

  test('three big buttons for the most common situations are on the first screen', async ({ page }) => {
    await expect(quick(page).getByRole('link')).toHaveText(['Не заводится', 'Колесо', 'Эвакуатор']);
  });

  test('"won\'t start" opens the battery request with the problem already described', async ({ page }) => {
    await quick(page).getByRole('link', { name: 'Не заводится' }).click();
    await expect(page).toHaveURL(/\/request\/battery\?issue=noStart$/);
    await expect(page.getByLabel('Что случилось?')).toHaveValue('Не заводится');
  });

  test('"flat tire" and "tow truck" open the matching requests', async ({ page }) => {
    await quick(page).getByRole('link', { name: 'Колесо' }).click();
    await expect(page).toHaveURL(/\/request\/tire$/);
    await expect(page.getByLabel('Что случилось?')).toHaveValue('');

    await page.goto('/');
    await quick(page).getByRole('link', { name: 'Эвакуатор' }).click();
    await expect(page).toHaveURL(/\/request\/tow$/);
  });

  test('the buttons are translated', async ({ page }) => {
    await page.goto('/settings');
    await page.getByRole('button', { name: 'English' }).click();
    await page.goto('/');
    await expect(page.getByRole('group', { name: 'Quick help' }).getByRole('link')).toHaveText(['Won’t start', 'Flat tire', 'Tow truck']);
  });
});

test.describe('first-time hint', () => {
  test.beforeEach(async ({ page }) => { await signInAsDemoClient(page); });

  test('explains the idea in three steps and goes away for good once dismissed', async ({ page }) => {
    const hint = page.getByRole('region', { name: 'Как это работает' });
    await expect(hint).toBeVisible();
    await expect(hint.getByRole('listitem')).toHaveCount(3);
    await expect(hint).toContainText('назовите свою цену');

    await hint.getByRole('button', { name: 'Понятно' }).click();
    await expect(hint).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('group', { name: 'Быстрый вызов' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Как это работает' })).toHaveCount(0);
  });

  test('the request form tells the customer they can haggle and pay in cash', async ({ page }) => {
    await page.goto('/request/battery');
    await expect(page.getByText(/можете торговаться/)).toBeVisible();
    await expect(page.getByText(/Платите наличными/)).toBeVisible();
  });
});
