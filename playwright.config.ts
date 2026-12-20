import { defineConfig } from '@playwright/test'

const deployment = process.env.BASE_URL
const local = 'http://127.0.0.1:4187/'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 2,
  reporter: 'list',
  timeout: 45000,
  expect: { timeout: 8000 },
  use: {
    baseURL: deployment || local,
    browserName: 'firefox',
    headless: true,
    viewport: { width: 1440, height: 940 },
    acceptDownloads: true,
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'retain-on-failure',
  },
  webServer: deployment
    ? undefined
    : {
        command: 'npm run preview -- --port 4187 --strictPort',
        port: 4187,
      },
})
