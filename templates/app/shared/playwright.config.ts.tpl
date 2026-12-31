import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { defineConfig, devices } from '@playwright/test'

import { e2eRunnerDefaults, resolveE2EProviderName } from '@molecule/app-e2e'

// Inside a molecule sandbox (the marker the platform writes) the app is served on
// 5173; elsewhere Vite's scaffolded 3000. Set on process.env so the spec workers
// and the e2e helpers, which read VITE_PORT themselves, see the same port.
const inSandbox = existsSync('/etc/mol/app-root')
const configuredAppPort = process.env.APP_PORT?.trim() || process.env.VITE_PORT?.trim()
process.env.VITE_PORT = configuredAppPort || (inSandbox ? '5173' : '3000')
const VITE_PORT = process.env.VITE_PORT
const rawHost = process.env.VITE_HOST?.trim()
const VITE_HOST = rawHost && rawHost !== '0.0.0.0' && rawHost !== '::' ? rawHost : 'localhost'
const devOrigin = `http://${VITE_HOST}:${VITE_PORT}`
const isolatedE2E =
  process.env.MOL_E2E_ISOLATED === '1' || process.env.MLCL_CHECK_ISOLATED_E2E === '1'
const configDir = dirname(fileURLToPath(import.meta.url))
const rootDir = join(configDir, '..')
const hasRootWorkspace = existsSync(join(rootDir, 'package.json'))
const hasApiDir = existsSync(join(rootDir, 'api'))
const hasNodeApi = existsSync(join(rootDir, 'api', 'package.json'))
const configuredApiPort = process.env.API_PORT?.trim() || process.env.PORT?.trim()
if (hasNodeApi && configuredApiPort) {
  process.env.PORT = configuredApiPort
  if (!process.env.VITE_API_PROXY_TARGET?.trim()) {
    process.env.VITE_API_PROXY_TARGET = `http://${VITE_HOST}:${configuredApiPort}`
  }
}
if (hasNodeApi) {
  const explicitDbPath = process.env.DATABASE_PATH?.trim() || process.env.SQLITE_PATH?.trim()
  if (explicitDbPath) {
    process.env.SQLITE_PATH = explicitDbPath
    process.env.DATABASE_PATH = explicitDbPath
  } else if (isolatedE2E && !process.env.DATABASE_URL?.trim()) {
    const isolatedDbPath = join(tmpdir(), `mol-e2e-${process.pid}.db`)
    process.env.SQLITE_PATH = isolatedDbPath
    process.env.DATABASE_PATH = isolatedDbPath
  }
}

/**
 * Optional browser E2E config (`npm run test:e2e` runs specs in `e2e/`).
 * Only install Chromium or run browser E2E when explicitly requested; routine verification uses
 * `npx mlcl check --steps typecheck,lint,build,unit` (API HTTP + jsdom unit tests).
 *
 * When requested, specs run on a real browser through `@molecule/app-e2e-playwright`: inside a
 * molecule sandbox on the Chromium the sandbox ships against the running dev server on `localhost`,
 * or locally/in CI by reusing an already-running dev server or starting `npm run dev` automatically
 * via `webServer` (unless `APP_BASE` points at an external server). `MOL_E2E_PROVIDER=preview`
 * drives the live preview the IDE is showing instead (`@molecule/app-e2e-preview`; `baseURL` is
 * ignored there because the preview page's own origin is used, and it fails fast when no tab is
 * attached). See `e2e/bonds.ts`.
 *
 * Workers, parallelism, retries, the failure cap and the per-test timeout come
 * from `e2eRunnerDefaults()` (@molecule/app-e2e), spread first so a field set
 * below it wins. Inside a sandbox that means no retries, a stop after 8
 * failures and 30 s per test; on a real browser the tests run in parallel on
 * half the machine's cores, so the suite costs roughly its slowest file; over
 * the preview there is one page, so one worker. A test that genuinely runs long
 * says so itself (`test.slow()`), rather than raising the timeout for all.
 *
 * Run the WHOLE suite with `npm run test:e2e`. A file per command pays the runner
 * startup again each time.
 * Narrow it only when you mean to: `npm run test:e2e -- e2e/home.spec.ts` (a
 * list of files is also one process), or `npm run test:e2e:changed`, which
 * runs the spec files that differ from HEAD, plus any spec that IMPORTS a
 * changed file. It does NOT see edits to app source no spec imports, and it
 * prints `Total: 0 tests in 0 files` when nothing matched; read that line,
 * because a run that selects nothing still exits 0.
 */
// Which bond runs the specs is @molecule/app-e2e's one rule (MOL_E2E_PROVIDER, else the
// environment).
const preview = resolveE2EProviderName() === 'preview'

export default defineConfig({
  ...e2eRunnerDefaults(),
  testDir: './e2e',
  // Fails in seconds when nothing answers at the target (see e2e/global-setup.ts).
  globalSetup: './e2e/global-setup.ts',
  testMatch: /.*\.spec\.ts$/,
  reporter: [['list']],
  expect: { timeout: 10_000 },
  use: {
    baseURL: process.env.APP_BASE || devOrigin,
    // Nothing can capture over the preview: the page comes from the bonded
    // provider, so Playwright creates no browser context and page.screenshot()
    // throws outright there (@molecule/app-e2e-preview).
    screenshot: preview ? 'off' : 'only-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
  },
  ...(process.env.APP_BASE || preview || inSandbox
    ? {}
    : {
        webServer: {
          command: 'npm run dev',
          cwd: hasRootWorkspace && hasApiDir ? rootDir : configDir,
          url: hasNodeApi ? `${devOrigin}/health` : devOrigin,
          reuseExistingServer: !isolatedE2E,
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
