import { expect, test } from './fixtures';
import { signInAsDemoClient, signInAsDemoProvider, stored } from './helpers';

test.describe('theme', () => {
  test('follows the system theme by default', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('the choice in settings is applied and remembered', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await signInAsDemoClient(page);
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Тёмная' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await stored<string>(page, 'theme')).toBe('dark');

    // The inline script in index.html must apply it before first paint, with no flash.
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});

test.describe('language', () => {
  test('switching to English translates the interface and the mock chat', async ({ page }) => {
    await signInAsDemoClient(page);
    await page.goto('/settings');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

    await page.goto('/request/battery');
    await page.getByRole('button', { name: 'Find assistance' }).click();
    await expect(page.locator('article')).toHaveCount(1, { timeout: 5000 });
    await page.getByRole('button', { name: 'Negotiate' }).click();
    await expect(page.getByText(/I can be there in \d+ min\. My price: \d+ KGS\./)).toBeVisible();
  });
});

test.describe('installable app', () => {
  test('serves a manifest with working icons', async ({ request }) => {
    const manifest = await (await request.get('/manifest.webmanifest')).json();
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes).sort()).toEqual(['192x192', '512x512', '512x512']);
    for (const icon of manifest.icons as { src: string }[]) {
      expect((await request.get(icon.src)).status(), icon.src).toBe(200);
    }
    expect((await request.get('/favicon.svg')).status()).toBe(200);
    expect((await request.get('/apple-touch-icon.png')).status()).toBe(200);
  });

  test('registers a service worker', async ({ page }) => {
    await page.goto('/');
    const active = await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active);
    expect(active).toBe(true);
  });

  test('deep links work thanks to the SPA fallback', async ({ page }) => {
    const response = await page.goto('/login');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('button', { name: 'Получить код' })).toBeVisible();
  });
});

test.describe('support', () => {
  for (const [who, signIn] of [['client', signInAsDemoClient], ['provider', signInAsDemoProvider]] as const) {
    test(`the ${who} profile links to the Telegram support bot`, async ({ page }) => {
      await signIn(page);
      await page.goto('/profile');
      const link = page.getByRole('link', { name: /Поддержка/ });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', 'https://t.me/RoadHelpSupport_bot');
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /noopener/); // the opened page must not get access to ours
    });
  }
});
