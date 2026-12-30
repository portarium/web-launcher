import { defineConfig } from '@playwright/test'
export default defineConfig({
  testMatch: '**/*.spec.ts',
  use: {
    baseURL: process.env.SITE || 'http://127.0.0.1:4173/',
    channel: 'chrome',
    locale: 'en-US',
  },
  webServer: process.env.SITE
    ? undefined
    : { command: 'npm run preview -- --host 127.0.0.1', port: 4173 },
})
