import { defineConfig, devices } from '@playwright/test'

import { e2eRunnerDefaults, resolveE2EProviderName } from '@molecule/app-e2e'

import { resolveSiteConfig } from './src/site.js'

const site = resolveSiteConfig()
const PORT = process.env.PORT || '4173'
const preview = resolveE2EProviderName() === 'preview'
const serverUrl = `http://127.0.0.1:${PORT}${site.basePath}`

function resolveBaseURL(appBase: string | undefined, port: string, basePath: string): string {
  const trimmed = appBase?.trim()
  if (!trimmed) return `http://127.0.0.1:${port}${basePath}`
  try {
    const parsed = new URL(trimmed)
    if (parsed.pathname === '/' && basePath !== '/') {
      return `${parsed.origin}${basePath}`
    }
  } catch (_error) {
    // Keep non-URL APP_BASE overrides as provided.
  }
  return trimmed
}

const baseURL = resolveBaseURL(process.env.APP_BASE, PORT, site.basePath)

export default defineConfig({
  ...e2eRunnerDefaults(),
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  testMatch: /.*\.spec\.ts$/,
  reporter: [['list']],
  expect: { timeout: 10_000 },
  use: {
    baseURL,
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
          url: serverUrl,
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
