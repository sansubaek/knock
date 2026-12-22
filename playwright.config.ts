import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4317'

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  forbidOnly: true,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: {
    baseURL,
    serviceWorkers: 'block',
    screenshot: 'on',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'npm run start -- --hostname 127.0.0.1 --port 4317',
    url: baseURL + '/demo/bang',
    reuseExistingServer: false,
    env: { NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_ANON_KEY: '', SUPABASE_SERVICE_ROLE_KEY: '' },
  },
})
