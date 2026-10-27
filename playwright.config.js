const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/playwright',
  timeout: 60000,
  expect: {
    timeout: 10000,
  },
  use: {
    baseURL: 'https://localhost:8081',
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 1280 },
    trace: 'on-first-retry',
    channel: 'chrome',
  },
});