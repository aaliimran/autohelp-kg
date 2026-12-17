import { expect, test } from './fixtures';
import { requestService, signInAsDemoClient, stored } from './helpers';

const searchBox = (page: import('@playwright/test').Page) => page.getByLabel('Поиск адреса в Бишкеке');

const feature = (name: string, street: string, housenumber: string, lng: number, lat: number, id: number) => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [lng, lat] },
  properties: { name, street, housenumber, district: 'Чыгыш-5 кичи району', city: 'Bishkek', osm_type: 'W', osm_id: id },
});

test.describe('address search', () => {
  test('finds an address that is not a known landmark and uses it as the pickup place', async ({ page }) => {
    await page.route(/\/api\/geocode/, (route) => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ type: 'FeatureCollection', features: [
        feature('Кафе «Тест»', 'улица Тестовая', '5', 74.605, 42.88, 111),
        feature('Кафе в Оше', 'улица Ошская', '1', 72.8, 40.5, 222), // far outside Bishkek
      ] }),
    }));
    await signInAsDemoClient(page);
    await searchBox(page).fill('Тестовая');

    const option = page.getByRole('button', { name: /Кафе «Тест»/ });
    await expect(option).toBeVisible();
    await expect(page.getByRole('button', { name: /Кафе в Оше/ })).toHaveCount(0);

    await option.click();
    await expect(searchBox(page)).toHaveAttribute('placeholder', /Кафе «Тест»/);
    expect(await stored(page, 'pickup')).toMatchObject({ id: 'osm:W111', lat: 42.88, lng: 74.605 });
  });

  test('an order from a searched address starts from it, and the form can still switch back', async ({ page }) => {
    await page.route(/\/api\/geocode/, (route) => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ features: [feature('Кафе «Тест»', 'улица Тестовая', '5', 74.605, 42.88, 111)] }),
    }));
    await signInAsDemoClient(page);
    await searchBox(page).fill('Тестовая');
    await page.getByRole('button', { name: /Кафе «Тест»/ }).click();

    await page.goto('/request/battery');
    const pickup = page.getByLabel('Место подачи');
    await expect(pickup).toHaveValue('osm:W111'); // the searched place is one of the options
    await page.getByRole('button', { name: 'Найти помощь' }).click();
    await expect(page).toHaveURL(/\/offers$/);
    expect(await stored<{ pickup: { id: string } }>(page, 'order')).toMatchObject({ pickup: { id: 'osm:W111' } });

    // Arrival times are worked out from this place, not copied from fixed numbers.
    await expect(page.locator('article')).toHaveCount(3, { timeout: 10_000 });
    const offers = await stored<{ offers: { eta: number; distance: number }[] }>(page, 'order');
    expect(offers.offers.every((o) => o.eta >= 3 && o.distance > 0)).toBe(true);
  });

  test('landmarks are found instantly even when the search service is down', async ({ page }) => {
    await signInAsDemoClient(page);
    await searchBox(page).fill('Ошский');
    await expect(page.getByRole('button', { name: /Ошский рынок/ })).toBeVisible();
  });

  test('says so when nothing matches', async ({ page }) => {
    await page.route(/\/api\/geocode/, (route) => route.fulfill({ contentType: 'application/json', body: '{"features":[]}' }));
    await signInAsDemoClient(page);
    await searchBox(page).fill('zzzzqq');
    await expect(page.getByText('Адрес не найден')).toBeVisible();
  });
});

test.describe('my location', () => {
  test.describe('inside Bishkek', () => {
    test.use({ permissions: ['geolocation'], geolocation: { latitude: 42.8746, longitude: 74.5698 } });

    test('uses the device position as the pickup place', async ({ page }) => {
      await signInAsDemoClient(page);
      await page.getByRole('button', { name: 'Использовать моё местоположение' }).click();
      await expect(searchBox(page)).toHaveAttribute('placeholder', /Моё местоположение/);
      expect(await stored(page, 'pickup')).toMatchObject({ id: 'gps', lat: 42.8746, lng: 74.5698 });
    });
  });

  test.describe('outside Bishkek', () => {
    test.use({ permissions: ['geolocation'], geolocation: { latitude: 55.7558, longitude: 37.6173 } });

    test('refuses with a clear message and keeps the previous place', async ({ page }) => {
      await signInAsDemoClient(page);
      await page.getByRole('button', { name: 'Использовать моё местоположение' }).click();
      await expect(page.getByRole('alert')).toHaveText('Сервис пока работает только в Бишкеке.');
      expect(await stored(page, 'pickup')).toBeNull();
    });
  });

  test('explains what to do when location access is blocked', async ({ page }) => {
    await signInAsDemoClient(page);
    await page.getByRole('button', { name: 'Использовать моё местоположение' }).click();
    await expect(page.getByRole('alert')).toContainText('Доступ к геолокации запрещён');
  });

  test('requesting a service still works after a location error', async ({ page }) => {
    await signInAsDemoClient(page);
    await page.getByRole('button', { name: 'Использовать моё местоположение' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await requestService(page, 'fuel');
  });
});

test.describe('tow destination', () => {
  const stubSearch = (page: import('@playwright/test').Page) => page.route(/\/api\/geocode/, (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ features: [feature('Автосервис «Тест»', 'улица Сервисная', '7', 74.63, 42.89, 333)] }),
  }));
  const destination = (page: import('@playwright/test').Page) => page.getByLabel('Куда доставить');

  test('the destination can be any address, not only a landmark', async ({ page }) => {
    await stubSearch(page);
    await signInAsDemoClient(page);
    await page.goto('/request/tow');
    await expect(destination(page)).toHaveAttribute('placeholder', /Vefa Center/); // the default

    await destination(page).fill('Сервисная');
    await page.getByRole('button', { name: /Автосервис «Тест»/ }).click();
    await expect(destination(page)).toHaveAttribute('placeholder', /Автосервис «Тест»/);

    await page.getByRole('button', { name: 'Найти помощь' }).click();
    await expect(page).toHaveURL(/\/offers$/);
    expect(await stored(page, 'order')).toMatchObject({ destination: { id: 'osm:W333', lat: 42.89, lng: 74.63 } });
  });

  test('landmarks are offered for the destination without typing anything', async ({ page }) => {
    await signInAsDemoClient(page);
    await page.goto('/request/tow');
    await destination(page).click();
    await expect(page.getByRole('button', { name: /Asia Mall/ })).toBeVisible();
  });

  test('refuses a destination that is the pickup place', async ({ page }) => {
    await signInAsDemoClient(page); // the default pickup is Ala-Too Square
    await page.goto('/request/tow');
    await destination(page).fill('Ала-Тоо');
    await page.getByRole('button', { name: /Площадь Ала-Тоо/ }).click();
    await page.getByRole('button', { name: 'Найти помощь' }).click();
    await expect(page.getByRole('alert')).toHaveText(/Пункт назначения совпадает с местом подачи/);
    await expect(page).toHaveURL(/\/request\/tow$/);
    expect(await stored(page, 'order')).toBeNull();
  });

  test('the error goes away once another place is chosen', async ({ page }) => {
    await signInAsDemoClient(page);
    await page.goto('/request/tow');
    await destination(page).fill('Ала-Тоо');
    await page.getByRole('button', { name: /Площадь Ала-Тоо/ }).click();
    await page.getByRole('button', { name: 'Найти помощь' }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    await destination(page).fill('Asia');
    await page.getByRole('button', { name: /Asia Mall/ }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await page.getByRole('button', { name: 'Найти помощь' }).click();
    await expect(page).toHaveURL(/\/offers$/);
  });

  test('other services do not ask for a destination', async ({ page }) => {
    await signInAsDemoClient(page);
    await page.goto('/request/battery');
    await expect(destination(page)).toHaveCount(0);
  });
});
