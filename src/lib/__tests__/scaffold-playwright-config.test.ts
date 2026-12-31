import * as nodeFs from 'node:fs'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import * as nodeOs from 'node:os'
import { tmpdir } from 'node:os'
import * as nodePath from 'node:path'
import { dirname, join } from 'node:path'
import * as nodeUrl from 'node:url'
import { pathToFileURL } from 'node:url'

import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const TEMPLATE_PATH = join(ROOT, 'templates', 'app', 'shared', 'playwright.config.ts.tpl')

interface EvaluatedPlaywrightConfig {
  use?: { baseURL?: string; screenshot?: string }
  webServer?: {
    command: string
    cwd?: string
    url?: string
    reuseExistingServer?: boolean
    timeout?: number
  }
}

const tempDirs: string[] = []
const savedEnv: Record<string, string | undefined> = {}

function setEnv(overrides: Record<string, string | undefined>): void {
  for (const [key, value] of Object.entries(overrides)) {
    if (!(key in savedEnv)) savedEnv[key] = process.env[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}

function makeTempProject(layout: 'full-stack-node' | 'full-stack-other' | 'frontend-only'): string {
  const root = mkdtempSync(join(tmpdir(), 'mlcl-pw-cfg-'))
  tempDirs.push(root)
  if (layout === 'frontend-only') {
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'demo-app' }))
    return join(root, 'playwright.config.ts')
  }
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ name: 'demo', workspaces: ['api', 'app'] }),
  )
  mkdirSync(join(root, 'api'), { recursive: true })
  mkdirSync(join(root, 'app'), { recursive: true })
  if (layout === 'full-stack-node') {
    writeFileSync(join(root, 'api', 'package.json'), JSON.stringify({ name: 'demo-api' }))
  }
  return join(root, 'app', 'playwright.config.ts')
}

function evaluateTemplate(
  configPath: string,
  options: { provider?: 'playwright' | 'preview' } = {},
): EvaluatedPlaywrightConfig {
  const raw = readFileSync(TEMPLATE_PATH, 'utf-8').replaceAll(
    'import.meta.url',
    JSON.stringify(pathToFileURL(configPath).href),
  )
  const { outputText } = ts.transpileModule(raw, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  })
  const mod: { exports: { default?: EvaluatedPlaywrightConfig } } = { exports: {} }
  const req = (spec: string): unknown => {
    if (spec === 'node:fs')
      return {
        existsSync: (p: string) => (p === '/etc/mol/app-root' ? false : nodeFs.existsSync(p)),
      }
    if (spec === 'node:os') return nodeOs
    if (spec === 'node:path') return nodePath
    if (spec === 'node:url') return nodeUrl
    if (spec === '@playwright/test') {
      return {
        defineConfig: (cfg: EvaluatedPlaywrightConfig) => cfg,
        devices: { 'Desktop Chrome': { defaultBrowserType: 'chromium' } },
      }
    }
    if (spec === '@molecule/app-e2e') {
      return {
        e2eRunnerDefaults: () => ({ workers: 2 }),
        resolveE2EProviderName: () => options.provider ?? 'playwright',
      }
    }
    throw new Error(`Unexpected import: ${spec}`)
  }
  new Function('require', 'exports', 'module', outputText)(req, mod.exports, mod)
  return mod.exports.default!
}

afterEach(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
    delete savedEnv[key]
  }
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

describe('app/shared/playwright.config.ts.tpl standalone webServer', () => {
  it('contains zero em-dashes', () => {
    const raw = readFileSync(TEMPLATE_PATH, 'utf-8')
    expect(raw).not.toContain('\u2014')
  })

  it('auto-starts root npm run dev and waits on /health for full-stack Node apps when APP_BASE is unset', () => {
    setEnv({ APP_BASE: undefined, VITE_PORT: undefined })
    const configPath = makeTempProject('full-stack-node')
    const cfg = evaluateTemplate(configPath)
    expect(cfg.use?.baseURL).toBe('http://localhost:3000')
    expect(cfg.webServer).toEqual({
      command: 'npm run dev',
      cwd: dirname(dirname(configPath)),
      url: 'http://localhost:3000/health',
      reuseExistingServer: true,
      timeout: 60_000,
    })
  })

  it('auto-starts local npm run dev against root URL for frontend-only apps', () => {
    setEnv({ APP_BASE: undefined, VITE_PORT: '3111' })
    const configPath = makeTempProject('frontend-only')
    const cfg = evaluateTemplate(configPath)
    expect(cfg.use?.baseURL).toBe('http://localhost:3111')
    expect(cfg.webServer).toEqual({
      command: 'npm run dev',
      cwd: dirname(configPath),
      url: 'http://localhost:3111',
      reuseExistingServer: true,
      timeout: 60_000,
    })
  })

  it('omits webServer when APP_BASE is set or when running in preview mode', () => {
    const configPath = makeTempProject('full-stack-node')

    setEnv({ APP_BASE: 'http://127.0.0.1:4500', VITE_PORT: undefined })
    const withAppBase = evaluateTemplate(configPath)
    expect(withAppBase.use?.baseURL).toBe('http://127.0.0.1:4500')
    expect(withAppBase.webServer).toBeUndefined()

    setEnv({ APP_BASE: undefined, VITE_PORT: undefined })
    const inPreview = evaluateTemplate(configPath, { provider: 'preview' })
    expect(inPreview.webServer).toBeUndefined()
    expect(inPreview.use?.screenshot).toBe('off')
  })

  it('supports custom PORT, VITE_PORT, VITE_HOST, and isolated E2E runs without reusing concurrent servers', () => {
    const configPath = makeTempProject('full-stack-node')
    setEnv({
      APP_BASE: undefined,
      PORT: '4010',
      VITE_PORT: '3010',
      VITE_HOST: '127.0.0.1',
      VITE_API_PROXY_TARGET: undefined,
      MLCL_CHECK_ISOLATED_E2E: '1',
    })
    const cfg = evaluateTemplate(configPath)
    expect(cfg.use?.baseURL).toBe('http://127.0.0.1:3010')
    expect(cfg.webServer).toEqual({
      command: 'npm run dev',
      cwd: dirname(dirname(configPath)),
      url: 'http://127.0.0.1:3010/health',
      reuseExistingServer: false,
      timeout: 60_000,
    })
    expect(process.env.VITE_API_PROXY_TARGET).toBe('http://127.0.0.1:4010')
  })

  it('respects MOL_E2E_ISOLATED=1, API_PORT, APP_PORT, and DATABASE_PATH so local E2E runs never mutate api/data/app.db', () => {
    const configPath = makeTempProject('full-stack-node')
    const isolatedDb = join(dirname(dirname(configPath)), 'custom-e2e.db')
    setEnv({
      APP_BASE: undefined,
      PORT: undefined,
      API_PORT: '4123',
      VITE_PORT: undefined,
      APP_PORT: '3123',
      VITE_HOST: '127.0.0.1',
      VITE_API_PROXY_TARGET: undefined,
      MLCL_CHECK_ISOLATED_E2E: undefined,
      MOL_E2E_ISOLATED: '1',
      DATABASE_PATH: isolatedDb,
      SQLITE_PATH: undefined,
      DATABASE_URL: undefined,
    })
    const cfg = evaluateTemplate(configPath)
    expect(cfg.use?.baseURL).toBe('http://127.0.0.1:3123')
    expect(cfg.webServer?.reuseExistingServer).toBe(false)
    expect(process.env.PORT).toBe('4123')
    expect(process.env.VITE_PORT).toBe('3123')
    expect(process.env.VITE_API_PROXY_TARGET).toBe('http://127.0.0.1:4123')
    expect(process.env.SQLITE_PATH).toBe(isolatedDb)
    expect(process.env.DATABASE_PATH).toBe(isolatedDb)

    // When MOL_E2E_ISOLATED=1 with no explicit DATABASE_PATH/SQLITE_PATH, auto-isolates to tmpdir (never api/data/app.db).
    setEnv({
      DATABASE_PATH: undefined,
      SQLITE_PATH: undefined,
      DATABASE_URL: undefined,
      MOL_E2E_ISOLATED: '1',
    })
    evaluateTemplate(configPath)
    expect(process.env.SQLITE_PATH).toBeTruthy()
    expect(process.env.SQLITE_PATH).not.toContain('data/app.db')
    expect(process.env.DATABASE_PATH).toBe(process.env.SQLITE_PATH)
  })
})
