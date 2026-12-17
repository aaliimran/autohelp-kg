import { expect, type Page } from '@playwright/test';

/** Collects uncaught exceptions and console errors so a test can assert there were none. */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    // Failed network requests (blocked map tiles in tests, flaky mobile data in real life) are logged by the browser itself.
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(`console: ${m.text()}`);
  });
  return errors;
}

export async function signInAsDemoClient(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Войти как демо-пользователь' }).click();
  await expect(page.getByRole('navigation')).toBeVisible();
}

export async function signInAsDemoProvider(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Войти как демо-исполнитель' }).click();
  await expect(page.getByRole('navigation')).toBeVisible();
}

/** Reads a value the app persisted in localStorage (see src/lib/persist.ts). */
export const stored = <T>(page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(`autohelp:v1:${k}`) ?? 'null') as T, key);

/** Opens the request form for a service and submits it, ending on the offers screen. */
export async function requestService(page: Page, service: string, price?: number) {
  await page.goto(`/request/${service}`);
  if (price !== undefined) await page.getByLabel('Ваша цена').fill(String(price));
  await page.getByRole('button', { name: 'Найти помощь' }).click();
  await expect(page).toHaveURL(/\/offers$/);
}
