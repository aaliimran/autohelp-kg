import { expect, test } from './fixtures';
import { signInAsDemoClient, signInAsDemoProvider } from './helpers';

test.describe('before signing in', () => {
  test('the login screen links to both documents, and they open without an account', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/Продолжая, вы принимаете/)).toBeVisible();

    await page.getByRole('link', { name: 'Условия использования' }).click();
    await expect(page).toHaveURL(/\/terms$/);
    await expect(page.getByRole('heading', { name: 'Условия использования', level: 1 })).toBeVisible();
    await expect(page.getByRole('note')).toContainText('черновик');
    await expect(page.getByText('Если есть пострадавшие или угроза жизни, сначала звоните 112.')).toBeVisible();

    await page.getByRole('button', { name: 'Назад' }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.getByRole('link', { name: 'Политика конфиденциальности' }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole('heading', { name: '4. Какие сервисы получают данные' })).toBeVisible();
  });

  test('a direct link works for someone who is not signed in', async ({ page }) => {
    const response = await page.goto('/privacy');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Политика конфиденциальности', level: 1 })).toBeVisible();
  });

  test('the documents follow the language chosen on the login screen', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'en', exact: true }).click();
    await page.getByRole('link', { name: 'Privacy Policy' }).click();
    await expect(page.getByRole('heading', { name: 'Privacy Policy', level: 1 })).toBeVisible();
    await expect(page.getByText('We do not sell data, show ads, or use analytics or trackers.')).toBeVisible();
  });
});

test.describe('signed in', () => {
  for (const [who, signIn] of [['client', signInAsDemoClient], ['provider', signInAsDemoProvider]] as const) {
    test(`the ${who} finds both documents in Settings and can go back`, async ({ page }) => {
      await signIn(page);
      await page.goto('/settings');
      await page.getByRole('link', { name: 'Политика конфиденциальности' }).click();
      await expect(page).toHaveURL(/\/privacy$/);
      await expect(page.getByRole('list').filter({ hasText: 'Vercel' }).first()).toContainText('OpenFreeMap');
      await page.getByRole('button', { name: 'Назад' }).click();
      await expect(page).toHaveURL(/\/settings$/);
    });
  }

  test('every numbered section of the privacy policy is shown, in order', async ({ page }) => {
    await signInAsDemoClient(page);
    await page.goto('/privacy');
    const headings = await page.getByRole('heading', { level: 2 }).allTextContents();
    expect(headings.length).toBeGreaterThanOrEqual(10);
    headings.forEach((text, i) => expect(text.startsWith(`${i + 1}. `)).toBe(true));
  });
});
