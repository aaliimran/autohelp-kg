import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { requestService, signInAsDemoClient, trackErrors } from './helpers';

const map = (page: Page) => page.getByRole('img', { name: 'Карта Бишкека' });
const provider = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(name) });

async function centreOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('element has no box');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function expectInside(inner: Locator, outer: Locator) {
  const [a, b] = await Promise.all([inner.boundingBox(), outer.boundingBox()]);
  expect(a && b && a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height).toBe(true);
}

test.describe('home map', () => {
  test('shows the customer and the three nearby providers on screen', async ({ page }) => {
    await signInAsDemoClient(page);
    await expect(page.getByRole('button', { name: 'Вы здесь' })).toBeVisible();
    for (const name of ['Азамат Токтосунов', 'Нурлан Асанов', 'Эрмек Садыков']) {
      await expect(provider(page, name)).toBeVisible();
      await expectInside(provider(page, name), map(page));
    }
  });

  test('tapping a provider opens the profile', async ({ page }) => {
    await signInAsDemoClient(page);
    await provider(page, 'Эрмек Садыков').click();
    await expect(page).toHaveURL(/\/provider\/p3$/);
  });

  test('markers stay attached to the map when it is zoomed', async ({ page }) => {
    await signInAsDemoClient(page);
    const me = page.getByRole('button', { name: 'Вы здесь' });
    const nearest = provider(page, 'Эрмек Садыков');
    await expect(nearest).toBeVisible();
    const gap = async () => {
      const [a, b] = await Promise.all([centreOf(me), centreOf(nearest)]);
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const before = await gap();
    await page.getByRole('button', { name: 'Приблизить' }).click();
    await expect.poll(gap).toBeGreaterThan(before * 1.5);
  });

  test('selecting another pickup place moves the map to it', async ({ page }) => {
    await signInAsDemoClient(page);
    const me = page.getByRole('button', { name: 'Вы здесь' });
    const before = await centreOf(me);
    await page.getByLabel('Поиск адреса в Бишкеке').fill('Ошский');
    await page.getByRole('button', { name: /Ошский рынок/ }).click();
    // The camera eases to the new place, so the "you are here" dot ends up back in the middle of the map.
    await expect.poll(async () => {
      const [dot, box] = await Promise.all([centreOf(me), map(page).boundingBox()]);
      return Math.abs(dot.x - (box!.x + box!.width / 2)) + Math.abs(dot.y - (box!.y + box!.height / 2));
    }).toBeLessThan(5);
    expect(before).toBeDefined();
  });
});

test.describe('theme and fallbacks', () => {
  test('uses the light style in a light theme and switches to dark live', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    const light = page.waitForRequest(/tiles\.openfreemap\.org\/styles\/positron/);
    await signInAsDemoClient(page);
    await light;

    const dark = page.waitForRequest(/tiles\.openfreemap\.org\/styles\/dark/);
    await page.emulateMedia({ colorScheme: 'dark' });
    await dark;
  });

  test('still works with the map tiles blocked', async ({ page }) => {
    const errors = trackErrors(page);
    await signInAsDemoClient(page);
    await expect(provider(page, 'Азамат Токтосунов')).toBeVisible();
    await page.getByRole('button', { name: 'SOS' }).click();
    await expect(page.getByRole('link', { name: '112' })).toBeVisible();
    // Failed tile requests show up as console errors in the browser; only real exceptions matter here.
    expect(errors.filter((e) => e.startsWith('pageerror'))).toEqual([]);
  });

  test('shows a message instead of crashing when WebGL is unavailable', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (type.includes('webgl')) return null;
        return (original as (this: HTMLCanvasElement, type: string, ...rest: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
    const errors = trackErrors(page);
    await signInAsDemoClient(page);
    await expect(page.getByText('Карта недоступна на этом устройстве')).toBeVisible();
    await expect(page.getByRole('button', { name: 'SOS' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Эвакуатор/ }).first()).toBeVisible();
    expect(errors.filter((e) => e.startsWith('pageerror'))).toEqual([]);
  });
});

test.describe('tracking map', () => {
  /** Orders a battery jump start and accepts the first offer, ending on the tracking screen. */
  async function acceptFirstOffer(page: Page) {
    await signInAsDemoClient(page);
    await requestService(page, 'battery');
    await expect(page.locator('article')).toHaveCount(3, { timeout: 10_000 });
    await page.getByRole('button', { name: 'Принять' }).first().click();
    await expect(page).toHaveURL(/\/tracking$/);
  }
  const routeLine = (page: Page) => page.locator('polyline[stroke="var(--color-accent)"]');
  const pointCount = async (line: Locator) => ((await line.getAttribute('points')) ?? '').trim().split(/\s+/).length;

  test('shows the provider and the customer, and the provider drives towards the customer', async ({ page }) => {
    await acceptFirstOffer(page);
    const truck = provider(page, 'Нурлан Асанов');
    await expect(truck).toBeVisible();
    await expect(page.getByRole('button', { name: /Площадь Ала-Тоо/ })).toBeVisible();

    // Wait for "on the way", then the marker must visibly move.
    await expect(page.locator('li[aria-current="step"]')).toHaveText('Исполнитель в пути', { timeout: 6000 });
    const start = await centreOf(truck);
    await expect.poll(async () => {
      const now = await centreOf(truck);
      return Math.hypot(now.x - start.x, now.y - start.y);
    }, { timeout: 8000 }).toBeGreaterThan(8);
  });

  test('without a routing service the route is a straight line', async ({ page }) => {
    await acceptFirstOffer(page);
    await expect(routeLine(page)).toBeAttached();
    expect(await pointCount(routeLine(page))).toBe(2);
  });

  test('follows the road geometry returned by the routing service', async ({ page }) => {
    // Registered after the fixture's blocker, so this handler wins.
    const road = [[74.58655, 42.85543], [74.5890, 42.8620], [74.5950, 42.8690], [74.6000, 42.8740], [74.60368, 42.87607]];
    await page.route(/router\.project-osrm\.org/, (route) => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ code: 'Ok', routes: [{ geometry: { coordinates: road } }] }),
    }));
    await acceptFirstOffer(page);
    await expect.poll(() => pointCount(routeLine(page))).toBeGreaterThanOrEqual(4);
  });
});
