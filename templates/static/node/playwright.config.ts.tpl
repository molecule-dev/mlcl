import { defineConfig, devices } from '@playwright/test'

import { e2eRunnerDefaults, resolveE2EProviderName } from '@molecule/app-e2e'

const PORT = process.env.PORT || '4173'
const preview = resolveE2EProviderName() === 'preview'

export default defineConfig({
  ...e2eRunnerDefaults(),
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  testMatch: /.*\.spec\.ts$/,
  reporter: [['list']],
  expect: { timeout: 10_000 },
  use: {
    baseURL: process.env.APP_BASE || `http://127.0.0.1:${PORT}`,
    screenshot: preview ? 'off' : 'only-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
  },
  ...(process.env.APP_BASE || preview
    ? {}
    : {
        webServer: {
          command:
            process.env.MLCL_CHECK_BUILT === '1'
              ? 'npx tsx src/dev.ts --no-watch'
              : 'npm run build && npx tsx src/dev.ts --no-watch',
          url: `http://127.0.0.1:${PORT}`,
          reuseExistingServer: !process.env.CI,
          timeout: 60_000,
        },
      }),
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
