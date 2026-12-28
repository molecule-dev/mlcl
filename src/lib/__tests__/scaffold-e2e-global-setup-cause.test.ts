/**
 * The scaffolded `e2e/global-setup.ts` must attach the caught error as the
 * symptom's `cause`.
 *
 * `globalSetup` turns a failed probe into "Nothing answers at <url>" so the run
 * fails in seconds instead of spending every navigation timeout. It re-threw a
 * bare `new Error(message)`, which discards the original `fetch` failure — so
 * the real reason (DNS, TLS, a refused connection on the wrong port) never
 * reached the run, and the emitted file failed the scaffold's own lint:
 * `preserve-caught-error` reported "There is no `cause` attached to the symptom
 * error being thrown" for every generated app that lints `e2e/`.
 *
 * The template at `templates/app/shared/e2e/global-setup.ts.tpl` is copied into
 * every app scaffold, and each flagship template also carries its own copy at
 * `templates/apps/<slug>/e2e/global-setup.ts`. Both halves must stay identical
 * or a scaffold from one path ships what the other one fixed.
 *
 * @module
 */

import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { FullConfig } from '@playwright/test'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const TEMPLATES = join(ROOT, 'templates')
const SHARED = join(TEMPLATES, 'app', 'shared', 'e2e', 'global-setup.ts.tpl')

/** The symptom construction, with and without the attached cause. */
const WITH_CAUSE = `        'dev server is already running on port 5173.',\n      { cause: error },\n    )`
const WITHOUT_CAUSE = `        'dev server is already running on port 5173.',\n    )`

/** Flagship template slugs under `templates/apps/`. */
async function flagshipSlugs(): Promise<string[]> {
  const entries = await readdir(join(TEMPLATES, 'apps'), { withFileTypes: true })
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

interface MockPlaywrightBond {
  checkBrowserReady?: (options?: Record<string, unknown>) => Promise<Record<string, unknown>>
  ensureBrowserReady?: (options?: Record<string, unknown>) => Promise<Record<string, unknown>>
  formatBrowserReadinessError?: (result: Record<string, unknown>) => string
}

async function loadGlobalSetup(mocks: {
  providerName?: 'playwright' | 'preview'
  playwrightBond?: MockPlaywrightBond
  playwrightImportError?: Error
  onPlaywrightImport?: () => void
}): Promise<(config: FullConfig) => Promise<void>> {
  const source = await readFile(SHARED, 'utf-8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  })
  const mod: { exports: { default?: (config: FullConfig) => Promise<void> } } = { exports: {} }
  const req = (spec: string): unknown => {
    if (spec === 'node:path') return { dirname: (p: string) => p.replace(/\/[^/]+$/, '') || '.' }
    if (spec === '@molecule/app-e2e') {
      return { resolveE2EProviderName: () => mocks.providerName ?? 'playwright' }
    }
    if (spec === '@molecule/app-e2e-playwright') {
      mocks.onPlaywrightImport?.()
      if (mocks.playwrightImportError) throw mocks.playwrightImportError
      return mocks.playwrightBond ?? {}
    }
    throw new Error(`Unexpected import in global-setup.ts: ${spec}`)
  }
  new Function('require', 'exports', 'module', outputText)(req, mod.exports, mod)
  return mod.exports.default!
}

const ENV_KEYS = [
  'APP_BASE',
  'MOL_E2E_BROWSER',
  'MOL_E2E_HEADED',
  'MOL_E2E_SKIP_BROWSER_PREFLIGHT',
  'MOL_E2E_SKIP_BROWSER_INSTALL',
  'MOL_E2E_BROWSER_VERIFIED',
  'PW_TEST_CONNECT_WS_ENDPOINT',
  'SELENIUM_REMOTE_URL',
] as const

const savedEnv: Record<string, string | undefined> = {}
function setEnv(overrides: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>>): void {
  for (const key of ENV_KEYS) {
    if (!(key in savedEnv)) savedEnv[key] = process.env[key]
    if (key in overrides) {
      if (overrides[key] === undefined) delete process.env[key]
      else process.env[key] = overrides[key]
    }
  }
}

afterEach(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
    delete savedEnv[key]
  }
  vi.restoreAllMocks()
})

describe('the scaffolded e2e global setup preserves the caught error', () => {
  it('the shared template attaches the fetch failure as the cause and has zero em-dashes', async () => {
    const template = await readFile(SHARED, 'utf-8')
    expect(template).toContain('catch (error)')
    expect(template).toContain(WITH_CAUSE)
    expect(template).not.toContain(WITHOUT_CAUSE)
    expect(template).not.toContain('\u2014')
  })

  it('every flagship template carries the same fixed body', async () => {
    const template = await readFile(SHARED, 'utf-8')
    const slugs = await flagshipSlugs()
    expect(slugs.length).toBeGreaterThan(0)

    const drift: string[] = []
    for (const slug of slugs) {
      const copy = await readFile(join(TEMPLATES, 'apps', slug, 'e2e', 'global-setup.ts'), 'utf-8')
      if (copy !== template) drift.push(slug)
    }
    expect(drift).toEqual([])
  })
})

describe('suite-boundary Playwright browser readiness in global-setup.ts', () => {
  const makeConfig = (projects: Array<{ use?: Record<string, unknown> }> = []): FullConfig =>
    ({
      configFile: '/tmp/proj/playwright.config.ts',
      projects,
    }) as unknown as FullConfig

  it('fails once with a bounded 3-line remediation on missing Linux host libs and never runs sudo', async () => {
    setEnv({
      APP_BASE: undefined,
      MOL_E2E_BROWSER_VERIFIED: undefined,
      MOL_E2E_SKIP_BROWSER_PREFLIGHT: undefined,
      PW_TEST_CONNECT_WS_ENDPOINT: undefined,
      SELENIUM_REMOTE_URL: undefined,
    })
    const checkBrowserReady = vi.fn().mockResolvedValue({
      ready: false,
      browser: 'chromium',
      missingLibs: ['libnspr4.so', 'libnss3.so'],
      fixCommand: 'sudo npx playwright install-deps chromium',
      error: 'Host system is missing dependencies...\n' + 'raw noise '.repeat(400),
      summary: 'Playwright chromium cannot launch: missing shared libraries.',
    })
    const ensureBrowserReady = vi.fn()
    const setup = await loadGlobalSetup({
      playwrightBond: { checkBrowserReady, ensureBrowserReady },
    })

    let caught: Error | undefined
    try {
      await setup(makeConfig([{ use: { browserName: 'chromium' } }]))
    } catch (error) {
      caught = error as Error
    }
    expect(caught).toBeInstanceOf(Error)
    const lines = caught!.message.split('\n')
    expect(lines).toHaveLength(3)
    expect(lines[0]).toBe(
      'MOL_E2E_BROWSER_SETUP_FAILED: Chromium cannot start. Linux libraries are missing, including libnspr4.so, libnss3.so.',
    )
    expect(lines[1]).toBe(
      "Run with administrator approval: bash -o pipefail -c 'sudo npx playwright install-deps chromium 2>&1 | tail -n 20'",
    )
    expect(lines[2]).toBe('Then rerun npm run test:e2e.')
    expect(caught!.message).not.toContain('raw noise')
    expect(ensureBrowserReady).not.toHaveBeenCalled()
    expect(checkBrowserReady).toHaveBeenCalledTimes(1)
  })

  it('quietly installs a missing managed binary when permitted and honors opt-outs and read-only cache failures', async () => {
    setEnv({
      APP_BASE: undefined,
      MOL_E2E_BROWSER_VERIFIED: undefined,
      MOL_E2E_SKIP_BROWSER_PREFLIGHT: undefined,
      MOL_E2E_SKIP_BROWSER_INSTALL: undefined,
    })
    const checkBrowserReady = vi.fn().mockResolvedValue({
      ready: false,
      browser: 'chromium',
      fixCommand: 'npx playwright install chromium',
      summary: 'Playwright chromium executable is not installed.',
    })
    const ensureBrowserReady = vi.fn().mockResolvedValue({
      ready: true,
      browser: 'chromium',
      installed: true,
      summary: 'Playwright chromium installed and verified ready.',
    })
    const setup = await loadGlobalSetup({
      playwrightBond: { checkBrowserReady, ensureBrowserReady },
    })
    await setup(makeConfig([{ use: { browserName: 'chromium' } }]))
    expect(ensureBrowserReady).toHaveBeenCalledWith(
      expect.objectContaining({
        browser: 'chromium',
        installDeps: false,
        onlyShell: true,
      }),
    )

    // Opt-out via MOL_E2E_SKIP_BROWSER_INSTALL=1 refuses auto-install and fails concisely.
    ensureBrowserReady.mockClear()
    setEnv({ MOL_E2E_SKIP_BROWSER_INSTALL: '1' })
    await expect(setup(makeConfig([{ use: { browserName: 'chromium' } }]))).rejects.toThrow(
      /MOL_E2E_BROWSER_SETUP_FAILED:.*npx playwright install chromium/s,
    )
    expect(ensureBrowserReady).not.toHaveBeenCalled()

    // Read-only cache error returned by ensureBrowserReady fails concisely without raw logs.
    setEnv({ MOL_E2E_SKIP_BROWSER_INSTALL: undefined })
    ensureBrowserReady.mockResolvedValueOnce({
      ready: false,
      browser: 'chromium',
      error: 'Browser cache /ro-cache is read-only; cannot install Playwright chromium.',
      summary: 'Playwright chromium cannot be installed into read-only cache /ro-cache.',
    })
    await expect(setup(makeConfig([{ use: { browserName: 'chromium' } }]))).rejects.toThrow(
      /read-only cache \/ro-cache/,
    )
  })

  it('skips duplicate probes within the same mlcl check invocation and preserves preview, remote, custom-executable, headed, and video configs', async () => {
    const checkBrowserReady = vi.fn().mockResolvedValue({
      ready: true,
      browser: 'chromium',
      summary: 'ready',
    })
    const ensureBrowserReady = vi.fn()

    // 1. Preview provider skips both server reachability and browser readiness.
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const previewSetup = await loadGlobalSetup({
      providerName: 'preview',
      playwrightBond: { checkBrowserReady, ensureBrowserReady },
    })
    await previewSetup(makeConfig([{ use: { baseURL: 'http://127.0.0.1:9999' } }]))
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(checkBrowserReady).not.toHaveBeenCalled()

    const setup = await loadGlobalSetup({
      playwrightBond: { checkBrowserReady, ensureBrowserReady },
    })

    // 2. Duplicate probe avoidance when mlcl check already verified chromium.
    setEnv({
      APP_BASE: undefined,
      MOL_E2E_BROWSER_VERIFIED: 'chromium',
      MOL_E2E_SKIP_BROWSER_PREFLIGHT: undefined,
      PW_TEST_CONNECT_WS_ENDPOINT: undefined,
    })
    await setup(makeConfig([{ use: { browserName: 'chromium' } }]))
    expect(checkBrowserReady).not.toHaveBeenCalled()

    // Unverified firefox is still probed when only chromium was verified.
    await setup(makeConfig([{ use: { browserName: 'firefox' } }]))
    expect(checkBrowserReady).toHaveBeenCalledTimes(1)
    expect(checkBrowserReady).toHaveBeenCalledWith(expect.objectContaining({ browser: 'firefox' }))

    // 3. Remote connection configs (env or project.use.connectOptions) skip local probe.
    checkBrowserReady.mockClear()
    setEnv({ MOL_E2E_BROWSER_VERIFIED: undefined })
    await setup(makeConfig([{ use: { connectOptions: { wsEndpoint: 'ws://remote:1234' } } }]))
    expect(checkBrowserReady).not.toHaveBeenCalled()

    setEnv({ PW_TEST_CONNECT_WS_ENDPOINT: 'ws://remote:1234' })
    await setup(makeConfig([{ use: { browserName: 'chromium' } }]))
    expect(checkBrowserReady).not.toHaveBeenCalled()

    // 4. Custom executablePath + headed + video preserves all options and never installs managed binary.
    setEnv({ PW_TEST_CONNECT_WS_ENDPOINT: undefined })
    checkBrowserReady.mockResolvedValueOnce({
      ready: false,
      browser: 'chromium',
      error: "Executable doesn't exist at /opt/custom/chrome",
      summary: 'Custom chrome missing.',
    })
    await expect(
      setup(
        makeConfig([
          {
            use: {
              browserName: 'chromium',
              headless: false,
              video: 'on',
              launchOptions: { executablePath: '/opt/custom/chrome' },
            },
          },
        ]),
      ),
    ).rejects.toThrow(/MOL_E2E_BROWSER_SETUP_FAILED/)
    expect(checkBrowserReady).toHaveBeenCalledWith(
      expect.objectContaining({
        browser: 'chromium',
        requireFfmpeg: true,
        launchOptions: expect.objectContaining({
          headless: false,
          executablePath: '/opt/custom/chrome',
        }),
      }),
    )
    expect(ensureBrowserReady).not.toHaveBeenCalled()

    // 5. Deduplicates identical Chromium projects to one probe.
    checkBrowserReady.mockClear()
    checkBrowserReady.mockResolvedValue({ ready: true, browser: 'chromium', summary: 'ready' })
    await setup(
      makeConfig([
        { use: { browserName: 'chromium' } },
        { use: { defaultBrowserType: 'chromium' } },
      ]),
    )
    expect(checkBrowserReady).toHaveBeenCalledTimes(1)
  })

  it('loads @molecule/app-e2e-playwright lazily and tolerates its absence without swallowing other errors', async () => {
    const onPlaywrightImport = vi.fn()
    const previewSetup = await loadGlobalSetup({
      providerName: 'preview',
      onPlaywrightImport,
    })
    await previewSetup(makeConfig([{ use: { browserName: 'chromium' } }]))
    expect(onPlaywrightImport).not.toHaveBeenCalled()

    setEnv({
      APP_BASE: undefined,
      MOL_E2E_SKIP_BROWSER_PREFLIGHT: '1',
      MOL_E2E_BROWSER_VERIFIED: undefined,
      PW_TEST_CONNECT_WS_ENDPOINT: undefined,
    })
    const skipSetup = await loadGlobalSetup({ onPlaywrightImport })
    await skipSetup(makeConfig([{ use: { browserName: 'chromium' } }]))
    expect(onPlaywrightImport).not.toHaveBeenCalled()

    // Missing optional Playwright readiness bond returns cleanly instead of crashing module load.
    setEnv({ MOL_E2E_SKIP_BROWSER_PREFLIGHT: undefined })
    const missingErr = Object.assign(
      new Error("Cannot find package '@molecule/app-e2e-playwright'"),
      {
        code: 'ERR_MODULE_NOT_FOUND',
      },
    )
    const missingBondSetup = await loadGlobalSetup({
      playwrightImportError: missingErr,
      onPlaywrightImport,
    })
    await expect(
      missingBondSetup(makeConfig([{ use: { browserName: 'chromium' } }])),
    ).resolves.toBeUndefined()
    expect(onPlaywrightImport).toHaveBeenCalledTimes(1)

    // Non-module-not-found errors still surface.
    const unexpectedErr = new Error('Unexpected syntax error in bond')
    const brokenBondSetup = await loadGlobalSetup({
      playwrightImportError: unexpectedErr,
    })
    await expect(
      brokenBondSetup(makeConfig([{ use: { browserName: 'chromium' } }])),
    ).rejects.toThrow('Unexpected syntax error in bond')
  })
})
