import { expect, test as base } from '@playwright/test';

/**
 * Same as Playwright's `test`, but third-party map services are blocked.
 * Tests must not depend on someone else's servers, and the app has to cope without them anyway.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route(/(tiles\.openfreemap\.org|router\.project-osrm\.org|photon\.komoot\.io)/, (route) => route.abort());
    await use(page);
  },
});

export { expect };
