import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // The map renders with software WebGL, which is CPU-hungry: too many parallel browsers starve each other.
  workers: process.env.CI ? 1 : 2,
  // Headroom for a cold start of the map (library chunk + software WebGL) on a busy machine.
  timeout: 45_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    // The system Chrome (preinstalled on GitHub runners) keeps CI free of browser downloads.
    channel: 'chrome',
    ...devices['Pixel 7'],
    // Headless Chrome needs software WebGL for the map; recent versions only allow it behind this flag.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  // Tests run against the production build, the same thing users get.
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // The regular scenarios assume the browser-only mode, so a developer's .env.local must not leak into the build.
    // Only the Supabase scenarios (SUPABASE_E2E=1) use the real project.
    env: process.env.SUPABASE_E2E ? {} : { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  },
});
