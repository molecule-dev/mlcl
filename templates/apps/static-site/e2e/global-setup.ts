/**
 * Runs once before the specs: verifies the target URL answers and checks local
 * Playwright browser readiness before any test worker launches.
 *
 * Without these checks every worker spends its navigation timeout on an
 * unstarted server or crashes repeatedly on missing browser binaries / Linux
 * shared libraries. The preview bond is exempt: there the page comes from the
 * IDE tab and neither `baseURL` nor a local Playwright browser is used.
 */
import { dirname } from 'node:path'

import type { FullConfig, LaunchOptions } from '@playwright/test'

import { resolveE2EProviderName } from '@molecule/app-e2e'
import type { BrowserReadinessResult, PlaywrightBrowserName } from '@molecule/app-e2e-playwright'

interface PlaywrightReadinessBond {
  checkBrowserReady?: (options: {
    browser: PlaywrightBrowserName
    cwd: string
    launchOptions: LaunchOptions
    requireFfmpeg: boolean
  }) => Promise<BrowserReadinessResult>
  ensureBrowserReady?: (options: {
    browser: PlaywrightBrowserName
    cwd: string
    launchOptions: LaunchOptions
    requireFfmpeg: boolean
    onlyShell: boolean
    installDeps: boolean
  }) => Promise<BrowserReadinessResult>
  formatBrowserReadinessError?: (result: BrowserReadinessResult) => string
}

interface LocalBrowserTarget {
  browser: PlaywrightBrowserName
  headless: boolean
  launchOptions: LaunchOptions
  requireFfmpeg: boolean
  isCustomRuntime: boolean
}

function isManagedBrowser(value: unknown): value is PlaywrightBrowserName {
  return value === 'chromium' || value === 'firefox' || value === 'webkit'
}

function browserDisplayName(browser: PlaywrightBrowserName): string {
  if (browser === 'firefox') return 'Firefox'
  if (browser === 'webkit') return 'WebKit'
  return 'Chromium'
}

function isVideoEnabled(video: unknown): boolean {
  if (!video) return false
  if (typeof video === 'string') return video !== 'off'
  if (typeof video === 'object' && 'mode' in video) {
    const mode = (video as { mode?: unknown }).mode
    return typeof mode === 'string' && mode !== 'off'
  }
  return false
}

function formatBoundedInstallDepsCommand(rawCommand: string): string {
  const trimmed = rawCommand.replace(/\s+/g, ' ').trim()
  if (!trimmed) return trimmed
  if (/(?:\|\s*tail\b|>\s*\/dev\/null|pipefail)/i.test(trimmed)) return trimmed
  const escaped = trimmed.replace(/'/g, "'\\''")
  return `bash -o pipefail -c '${escaped} 2>&1 | tail -n 20'`
}

function formatReadinessFailure(
  result: BrowserReadinessResult,
  formatError?: (result: BrowserReadinessResult) => string,
): string {
  const isMissingDeps =
    Boolean(result.missingLibs?.length) || Boolean(result.fixCommand?.includes('install-deps'))
  if (isMissingDeps) {
    const label = browserDisplayName(result.browser)
    const libs = result.missingLibs?.length
      ? `, including ${result.missingLibs.slice(0, 4).join(', ')}`
      : ''
    const rawFix = result.fixCommand || `npx playwright install-deps ${result.browser}`
    const boundedFix = formatBoundedInstallDepsCommand(rawFix)
    return [
      `MOL_E2E_BROWSER_SETUP_FAILED: ${label} cannot start. Linux libraries are missing${libs}.`,
      `Run with administrator approval: ${boundedFix}`,
      'Then rerun npm run test:e2e.',
    ].join('\n')
  }
  const lines = [`MOL_E2E_BROWSER_SETUP_FAILED: ${result.summary}`]
  if (result.fixCommand) {
    lines.push(`Run: ${result.fixCommand}`)
  } else if (result.error) {
    const singleLine = result.error.replace(/\s+/g, ' ').trim()
    lines.push(singleLine.length > 240 ? `${singleLine.slice(0, 237)}...` : singleLine)
  } else if (typeof formatError === 'function') {
    return formatError(result)
  }
  lines.push('Then rerun npm run test:e2e.')
  return lines.join('\n')
}

function resolveLocalBrowserTargets(
  config: FullConfig,
  verifiedBrowsers: ReadonlySet<string>,
): LocalBrowserTarget[] {
  const explicitBrowser = process.env.MOL_E2E_BROWSER?.trim()
  const headedOverride = process.env.MOL_E2E_HEADED === '1'
  const targets = new Map<string, LocalBrowserTarget>()
  const addTarget = (target: LocalBrowserTarget): void => {
    if (verifiedBrowsers.has(target.browser)) return
    const key = [
      target.browser,
      String(target.headless),
      target.launchOptions.executablePath ?? '',
      target.launchOptions.channel ?? '',
      String(target.requireFfmpeg),
    ].join('|')
    if (!targets.has(key)) targets.set(key, target)
  }

  const projects = Array.isArray(config.projects) ? config.projects : []
  if (projects.length === 0) {
    const browser = isManagedBrowser(explicitBrowser) ? explicitBrowser : 'chromium'
    addTarget({
      browser,
      headless: !headedOverride,
      launchOptions: { headless: !headedOverride },
      requireFfmpeg: false,
      isCustomRuntime: false,
    })
    return [...targets.values()]
  }

  for (const project of projects) {
    const use = project?.use
    if (use?.connectOptions) continue
    const rawBrowser = explicitBrowser || use?.browserName || use?.defaultBrowserType || 'chromium'
    if (!isManagedBrowser(rawBrowser)) continue
    const baseLaunch = use?.launchOptions ?? {}
    const headless = headedOverride ? false : (use?.headless ?? baseLaunch.headless ?? true)
    const channel = use?.channel ?? baseLaunch.channel
    const executablePath = baseLaunch.executablePath
    const launchOptions: LaunchOptions = {
      ...baseLaunch,
      headless,
      ...(channel ? { channel } : {}),
    }
    const isCustomRuntime = Boolean(executablePath) || Boolean(channel && channel !== 'chromium')
    addTarget({
      browser: rawBrowser,
      headless,
      launchOptions,
      requireFfmpeg: isVideoEnabled(use?.video),
      isCustomRuntime,
    })
  }

  return [...targets.values()]
}

async function loadPlaywrightReadinessBond(): Promise<PlaywrightReadinessBond | null> {
  try {
    return (await import('@molecule/app-e2e-playwright')) as PlaywrightReadinessBond
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | undefined)?.code
    if (code === 'ERR_MODULE_NOT_FOUND' || code === 'MODULE_NOT_FOUND') return null
    throw error
  }
}

async function ensureConfiguredBrowsersReady(config: FullConfig): Promise<void> {
  if (
    process.env.MOL_E2E_SKIP_BROWSER_PREFLIGHT === '1' ||
    process.env.PW_TEST_CONNECT_WS_ENDPOINT ||
    process.env.SELENIUM_REMOTE_URL
  ) {
    return
  }
  const verifiedEnv = process.env.MOL_E2E_BROWSER_VERIFIED?.trim()
  if (verifiedEnv === '1') return
  const verifiedBrowsers = new Set(
    verifiedEnv
      ? verifiedEnv
          .split(',')
          .map((item) => item.trim().toLowerCase())
          .filter(Boolean)
      : [],
  )

  const targets = resolveLocalBrowserTargets(config, verifiedBrowsers)
  if (targets.length === 0) return

  const playwrightBond = await loadPlaywrightReadinessBond()
  if (!playwrightBond || typeof playwrightBond.checkBrowserReady !== 'function') return

  const cwd = config.configFile ? dirname(config.configFile) : process.cwd()
  for (const target of targets) {
    let result = await playwrightBond.checkBrowserReady({
      browser: target.browser,
      cwd,
      launchOptions: target.launchOptions,
      requireFfmpeg: target.requireFfmpeg,
    })
    if (result.ready) continue

    const isMissingDeps =
      Boolean(result.missingLibs?.length) || Boolean(result.fixCommand?.includes('install-deps'))
    const isMissingBinary =
      !isMissingDeps &&
      (Boolean(result.fixCommand?.includes('playwright install')) ||
        /Executable doesn't exist/i.test(result.error ?? ''))
    if (
      isMissingBinary &&
      !target.isCustomRuntime &&
      process.env.MOL_E2E_SKIP_BROWSER_INSTALL !== '1' &&
      typeof playwrightBond.ensureBrowserReady === 'function'
    ) {
      result = await playwrightBond.ensureBrowserReady({
        browser: target.browser,
        cwd,
        launchOptions: target.launchOptions,
        requireFfmpeg: target.requireFfmpeg,
        onlyShell: target.headless && target.launchOptions.channel !== 'chromium',
        installDeps: false,
      })
      if (result.ready) continue
    }

    throw new Error(formatReadinessFailure(result, playwrightBond.formatBrowserReadinessError))
  }
}

async function probeServerReachable(target: string): Promise<void> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3_000)
  try {
    await fetch(target, { signal: controller.signal, redirect: 'manual' })
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(
      `Nothing answers at ${target} (${reason}). Start the app first: \`npm run dev\`, or ` +
        '`npm run build && npm run preview` for the built site, or point the specs at a ' +
        'running server with APP_BASE=http://localhost:<port>. Inside a molecule sandbox the ' +
        'dev server is already running on port 5173.',
      { cause: error },
    )
  } finally {
    clearTimeout(timer)
  }
}

export default async function globalSetup(config: FullConfig): Promise<void> {
  if (resolveE2EProviderName() === 'preview') return
  // The helpers honour APP_BASE over the config's baseURL; probe what they use.
  const target = process.env.APP_BASE || config.projects[0]?.use?.baseURL
  if (target) await probeServerReachable(target)
  await ensureConfiguredBrowsersReady(config)
}
