import { expect, test } from './fixtures';
import { signInAsDemoProvider, stored } from './helpers';

test.describe('sign-in', () => {
  test('a client signs in with phone and SMS code', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Телефон').fill('700123456');
    await page.getByRole('button', { name: 'Получить код' }).click();

    const code = page.getByLabel('Код из SMS');
    await expect(code).toBeVisible();

    await code.fill('123');
    await page.getByRole('button', { name: 'Подтвердить' }).click();
    await expect(page.getByRole('alert')).toHaveText('Введите код из 4 цифр.');

    await code.fill('1234');
    await page.getByRole('button', { name: 'Подтвердить' }).click();
    await expect(page.getByRole('navigation')).toBeVisible();
    await expect(page).toHaveURL('/');

    const user = await stored<{ role: string; phone: string }>(page, 'user');
    expect(user).toMatchObject({ role: 'client', phone: '+996 700 123 456' });
  });

  test('the session survives a reload', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Войти как демо-пользователь' }).click();
    await expect(page.getByRole('navigation')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('navigation')).toBeVisible();
    await expect(page).toHaveURL('/');
  });

  test('registration asks for the name before sending a code', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Регистрация', exact: true }).click();
    await page.getByLabel('Телефон').fill('700123456');
    await page.getByRole('button', { name: 'Получить код' }).click();
    await expect(page.getByRole('alert')).toHaveText('Введите имя.');
  });
});

test.describe('provider role', () => {
  test('lands on the dashboard and has its own navigation', async ({ page }) => {
    await signInAsDemoProvider(page);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('navigation').getByRole('link')).toHaveText(['Заявки', 'Профиль', 'Настройки']);
  });

  test('cannot open client-only screens', async ({ page }) => {
    await signInAsDemoProvider(page);
    for (const path of ['/history', '/favorites', '/request/tow', '/offers', '/']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/dashboard$/);
    }
  });
});

test.describe('browser-only mode', () => {
  test('does not mention SMS being unavailable, because here any code works', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByLabel('Телефон')).toBeVisible();
    await expect(page.getByText(/SMS не отправляются/)).toHaveCount(0);
  });
});
