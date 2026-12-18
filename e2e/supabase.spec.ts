import { expect, test } from './fixtures';
import { signInAsDemoClient } from './helpers';

// These scenarios talk to a real Supabase project, so they only run on request:
//   SUPABASE_E2E=1 npm run e2e -- supabase.spec.ts      (with VITE_SUPABASE_* set, e.g. in .env.local)
// Each run creates a few anonymous demo users and orders in that project.
test.skip(!process.env.SUPABASE_E2E, 'needs a real Supabase project: set SUPABASE_E2E=1');

async function finishAnOrder(page: import('@playwright/test').Page, stars: number) {
  await page.goto('/request/battery');
  await page.getByRole('button', { name: 'Найти помощь' }).click();
  await expect(page).toHaveURL(/\/offers$/);
  await expect(page.locator('article')).toHaveCount(3, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Принять' }).first().click();
  await expect(page).toHaveURL(/\/tracking$/);
  await page.getByRole('button', { name: 'Демо: следующий этап' }).click();
  await page.getByRole('button', { name: 'Демо: следующий этап' }).click();
  await page.getByRole('button', { name: `${stars} / 5` }).click();
  await page.getByRole('button', { name: 'Готово' }).click();
  await expect(page).toHaveURL(/\/history$/);
}

test('the account and its data live in the database, and survive a reload', async ({ page }) => {
  await signInAsDemoClient(page);

  // A brand-new account starts empty: the seeded demo history of the browser-only mode is not here.
  await page.goto('/history');
  await expect(page.getByText('Здесь пока пусто')).toBeVisible();

  await finishAnOrder(page, 4);
  const entry = page.locator('article').filter({ hasText: 'Прикурить аккумулятор' });
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText('Завершён');

  // Reloading must bring the same history back from the database, with the rating.
  await page.reload();
  await expect(page.locator('article').filter({ hasText: 'Прикурить аккумулятор' })).toHaveCount(1);
  await expect(page.locator('article').filter({ hasText: 'Прикурить аккумулятор' })).toContainText('4');

  // Order numbers come from the database (the browser-only mode starts at AH-1043 for everyone).
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem('autohelp:v1:history') ?? '[]')[0]?.id as string);
  expect(id).toMatch(/^AH-\d+$/);

  // A favourite is saved too.
  await page.goto('/provider/p1');
  await page.getByRole('button', { name: 'В избранное' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Убрать из избранного' })).toBeVisible();
  await page.goto('/favorites');
  await expect(page.getByText('Азамат Токтосунов')).toBeVisible();
});

test('an order in progress is restored after a reload, with the offers already received', async ({ page }) => {
  await signInAsDemoClient(page);
  await page.goto('/request/battery');
  await page.getByRole('button', { name: 'Найти помощь' }).click();
  await expect(page).toHaveURL(/\/offers$/);
  await expect(page.locator('article')).toHaveCount(2, { timeout: 15_000 }); // let at least two offers arrive and be saved

  await page.reload();
  await expect(page).toHaveURL(/\/offers$/);
  await expect(page.locator('article').first()).toBeVisible();
  expect(await page.locator('article').count()).toBeGreaterThanOrEqual(2);
});

test('another visitor sees none of it, and signing out wipes the account from the device', async ({ browser }) => {
  test.setTimeout(120_000); // a whole order, a second visitor, sign-out and sign-in again
  const first = await (await browser.newContext()).newPage();
  await signInAsDemoClient(first);
  await finishAnOrder(first, 5);
  await expect(first.locator('article')).toHaveCount(1);

  // A second, separate visitor gets their own empty account.
  const second = await (await browser.newContext()).newPage();
  await signInAsDemoClient(second);
  await second.goto('/history');
  await expect(second.getByText('Здесь пока пусто')).toBeVisible();
  await second.goto('/favorites');
  await expect(second.getByText('Нет избранных исполнителей')).toBeVisible();

  // Signing out leaves nothing of the account behind on the first device...
  await first.goto('/profile');
  await first.getByRole('button', { name: 'Выйти' }).click();
  await expect(first.getByRole('button', { name: 'Получить код' })).toBeVisible();
  const leftovers = await first.evaluate(() => ({
    history: JSON.parse(localStorage.getItem('autohelp:v1:history') ?? '[]'),
    favorites: JSON.parse(localStorage.getItem('autohelp:v1:favorites') ?? '[]'),
  }));
  expect(leftovers).toEqual({ history: [], favorites: [] });

  // ...and the next visitor on that device does not inherit it.
  await signInAsDemoClient(first);
  await first.goto('/history');
  await expect(first.getByText('Здесь пока пусто')).toBeVisible();
});

test('phone sign-in says plainly that it is not available yet, instead of blaming the number', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/SMS не отправляются/)).toBeVisible();

  await page.getByRole('button', { name: 'Регистрация', exact: true }).click();
  await page.getByLabel('Имя').fill('Тест');
  await page.getByLabel('Телефон').fill('700000001'); // a well-formed 9-digit number
  await page.getByRole('button', { name: 'Получить код' }).click();

  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Вход по номеру пока недоступен');
  await expect(alert).not.toContainText('9 цифр'); // the number is fine; the SMS service is what refused
});
