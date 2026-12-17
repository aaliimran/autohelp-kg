import { expect, test } from './fixtures';
import { requestService, signInAsDemoClient, stored, trackErrors } from './helpers';

interface StoredOrder { id: string; status: string; price: number; urgent: boolean; agreed?: number }
interface StoredHistory { id: string; status: string; rating?: number; agreed?: number }

test.beforeEach(async ({ page }) => { await signInAsDemoClient(page); });

test('offers arrive one by one from three providers', async ({ page }) => {
  await requestService(page, 'battery');
  await expect(page.locator('article')).toHaveCount(0);
  await expect(page.locator('article')).toHaveCount(1, { timeout: 5000 });
  await expect(page.locator('article')).toHaveCount(3, { timeout: 8000 });
});

test('negotiate, accept, follow the order to the end, rate it', async ({ page }) => {
  await requestService(page, 'battery');
  await expect(page.locator('article')).toHaveCount(3, { timeout: 10_000 });

  // Cheapest provider first (sorted by price): 500 KGS.
  await page.getByRole('button', { name: 'Торг' }).first().click();
  await expect(page).toHaveURL(/\/chat\//);
  await expect(page.getByText(/Буду у вас через \d+ мин\. Моя цена: 500 сом\./)).toBeVisible();

  // 400 is below the 85% floor (450), so the provider counters at the floor.
  await page.getByLabel('Сообщение').fill('400');
  await page.getByLabel('Сообщение').press('Enter');
  await expect(page.getByText(/печатает/)).toBeVisible();
  await expect(page.getByText('Так дёшево не получится. Могу за 450 сом.')).toBeVisible();
  await expect(page.getByTestId('chat-price')).toContainText('450');

  await page.getByRole('button', { name: /Принять/ }).click();
  await expect(page).toHaveURL(/\/tracking$/);

  // Every stage name is always listed on the page, so follow the highlighted (current) step instead.
  const currentStep = page.locator('li[aria-current="step"]');
  await expect(currentStep).toHaveText('Исполнитель принял заказ');
  await expect(currentStep).toHaveText('Исполнитель в пути', { timeout: 6000 }); // moves on by itself after ~2.5s

  await page.getByRole('button', { name: 'Демо: следующий этап' }).click();
  await expect(currentStep).toHaveText('Помощь выполняется');
  await page.getByRole('button', { name: 'Демо: следующий этап' }).click();
  await expect(page.getByText('Оцените исполнителя')).toBeVisible();

  // The order is in the history even before the customer taps "Done".
  await expect.poll(async () => (await stored<StoredHistory[]>(page, 'history'))[0])
    .toMatchObject({ id: 'AH-1043', status: 'completed', agreed: 450 });

  await page.getByRole('button', { name: '4 / 5' }).click();
  await page.getByRole('button', { name: 'Готово' }).click();
  await expect(page).toHaveURL(/\/history$/);

  const history = await stored<StoredHistory[]>(page, 'history');
  expect(history[0]).toMatchObject({ rating: 4, agreed: 450 });
  expect(await stored(page, 'order')).toBeNull();
});

test('a price far below the usual rate gets no offers until it is raised', async ({ page }) => {
  await requestService(page, 'tow', 300);
  await expect(page.getByText('Никто не откликнулся')).toBeVisible();
  await expect(page.locator('article')).toHaveCount(0);

  await page.getByRole('button', { name: /Поднять до/ }).click();
  await expect(page.locator('article')).toHaveCount(3, { timeout: 10_000 });
});

test('offers are still there after a reload', async ({ page }) => {
  await requestService(page, 'battery');
  await expect(page.locator('article')).toHaveCount(3, { timeout: 10_000 });
  await page.reload();
  await expect(page.locator('article')).toHaveCount(3);
});

// Guards against the mock backend replaying its offers after a reload and resetting prices.
test('a negotiated price survives a reload', async ({ page }) => {
  await requestService(page, 'battery');
  await expect(page.locator('article')).toHaveCount(3, { timeout: 10_000 });
  await page.getByRole('button', { name: 'Торг' }).first().click();
  await page.getByLabel('Сообщение').fill('450');
  await page.getByLabel('Сообщение').press('Enter');
  await expect(page.getByText('Хорошо, согласен на 450 сом.')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('chat-price')).toContainText('450');
  await page.waitForTimeout(5500);
  await expect(page.getByTestId('chat-price')).toContainText('450');
});

test('order numbers keep counting across orders', async ({ page }) => {
  await requestService(page, 'fuel');
  expect((await stored<StoredOrder>(page, 'order')).id).toBe('AH-1043');
  await page.getByRole('button', { name: 'Отменить заказ' }).click();
  await page.getByRole('button', { name: /Нажмите ещё раз/ }).click();
  await requestService(page, 'fuel');
  expect((await stored<StoredOrder>(page, 'order')).id).toBe('AH-1044');
});

test('double-tapping "Find help" creates exactly one order', async ({ page }) => {
  await page.goto('/request/fuel');
  await page.getByRole('button', { name: 'Найти помощь' }).dblclick();
  await expect(page).toHaveURL(/\/offers$/);
  expect(await stored<number>(page, 'counter')).toBe(1044);
});

test('cancelling while a provider is typing causes no errors', async ({ page }) => {
  const errors = trackErrors(page);
  await requestService(page, 'battery');
  await expect(page.locator('article')).toHaveCount(3, { timeout: 10_000 });
  await page.getByRole('button', { name: 'Торг' }).first().click();
  await page.getByLabel('Сообщение').fill('привет');
  await page.getByLabel('Сообщение').press('Enter');
  await expect(page.getByText(/печатает/)).toBeVisible();

  await page.goBack();
  await page.getByRole('button', { name: 'Отменить заказ' }).click();
  await page.getByRole('button', { name: /Нажмите ещё раз/ }).click();
  await expect(page).toHaveURL('/');
  await page.waitForTimeout(2000); // the late reply must be ignored
  expect(errors).toEqual([]);
});

// That an urgent order skips the artificial delay is covered by a fake-timer unit test (mockBackend.test.ts):
// wall-clock assertions here would measure how busy the machine is, not the app.
test('SOS opens an urgent tow order', async ({ page }) => {
  await page.getByRole('button', { name: 'SOS' }).click();
  await expect(page.getByRole('link', { name: '112' })).toBeVisible();
  await page.getByRole('button', { name: /Срочно вызвать эвакуатор/ }).click();
  await expect(page).toHaveURL(/\/offers$/);

  await expect(page.getByText('Срочно', { exact: true })).toBeVisible();
  expect(await stored<StoredOrder>(page, 'order')).toMatchObject({ urgent: true, price: 1500 });
});
