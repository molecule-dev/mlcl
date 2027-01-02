import { execFile } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'

import { afterEach, describe, expect, it } from 'vitest'

const execFileAsync = promisify(execFile)

import {
  diagnosePlaywrightLaunchFailure,
  formatBoundedInstallDepsCommand,
  probeFastBrowserReadiness,
  projectPinnedPlaywrightSetupGuidance,
  runStandalonePlaywrightPreflight,
} from '../browser-readiness.js'

const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

function makePlaywrightProject(options: {
  version?: string
  revision?: string
  cachedRevision?: string
  createBinary?: boolean
}): {
  root: string
  browsersPath: string
  expectedExec: string
  cliPath: string
} {
  const root = makeTempDir('mlcl-browser-readiness-')
  const browsersPath = makeTempDir('mlcl-browser-cache-')
  const version = options.version ?? '1.64.1'
  const revision = options.revision ?? '1248'
  const cachedRevision = options.cachedRevision ?? revision

  mkdirSync(join(root, 'node_modules', 'playwright-core'), { recursive: true })
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ name: 'ui-app', devDependencies: { '@playwright/test': version } }),
  )
  writeFileSync(join(root, 'playwright.config.ts'), 'export default {}\n')
  writeFileSync(
    join(root, 'node_modules', 'playwright-core', 'package.json'),
    JSON.stringify({ name: 'playwright-core', version, main: './index.cjs' }),
  )
  writeFileSync(
    join(root, 'node_modules', 'playwright-core', 'browsers.json'),
    JSON.stringify({ browsers: [{ name: 'chromium-headless-shell', revision }] }),
  )
  const cliPath = join(root, 'node_modules', 'playwright-core', 'cli.js')
  writeFileSync(cliPath, '#!/usr/bin/env node\nprocess.exit(0)\n')
  chmodSync(cliPath, 0o755)

  const expectedExec = join(
    browsersPath,
    `chromium_headless_shell-${revision}`,
    'chrome-headless-shell-linux64',
    'chrome-headless-shell',
  )
  const cachedExec = join(
    browsersPath,
    `chromium_headless_shell-${cachedRevision}`,
    'chrome-headless-shell-linux64',
    'chrome-headless-shell',
  )
  writeFileSync(
    join(root, 'node_modules', 'playwright-core', 'index.cjs'),
    `module.exports = { chromium: { executablePath: () => ${JSON.stringify(expectedExec)} } }\n`,
  )
  if (options.createBinary) {
    mkdirSync(dirname(cachedExec), { recursive: true })
    writeFileSync(cachedExec, '#!/bin/sh\nexit 0\n')
    chmodSync(cachedExec, 0o755)
  }

  return { root, browsersPath, expectedExec, cliPath }
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

describe('browser readiness (Wave 29 L2)', () => {
  it('clean Linux: reports ready with project-local Playwright reuse guidance and zero em-dashes', async () => {
    const { root, browsersPath, expectedExec } = makePlaywrightProject({ createBinary: true })
    const env = { PLAYWRIGHT_BROWSERS_PATH: browsersPath }
    const ran: string[] = []

    const fast = await probeFastBrowserReadiness(root, {
      deps: {
        platform: 'linux',
        env,
        uid: 1000,
        runCommand: async (file, args) => {
          ran.push(`${file} ${args.join(' ')}`)
          return {
            exitCode: 0,
            stdout: [
              '\tlinux-vdso.so.1 (0x00007fff)',
              '\tlibnspr4.so => /usr/lib/x86_64-linux-gnu/libnspr4.so',
              '\tlibnss3.so => /usr/lib/x86_64-linux-gnu/libnss3.so',
            ].join('\n'),
            stderr: '',
          }
        },
      },
    })
    expect(fast.status).toBe('ready')
    expect(fast.browser).toBe('chromium')
    expect(fast.playwrightVersion).toBe('1.64.1')
    expect(fast.revision).toBe('1248')
    expect(fast.executablePath).toBe(expectedExec)
    expect(fast.summary).toContain('is ready')
    expect(fast.summary).toContain('check_project({ steps: "e2e" })')
    expect(fast.summary).toContain('/tmp')
    expect(fast.summary.length).toBeLessThanOrEqual(320)
    expect(fast.summary).not.toContain('\u2014')
    expect(ran.some((cmd) => cmd.startsWith('ldd '))).toBe(true)

    const preflight = await runStandalonePlaywrightPreflight(root, root, {
      deps: {
        platform: 'linux',
        env,
        uid: 1000,
        runCommand: async () => ({
          exitCode: 0,
          stdout: '\tlinux-vdso.so.1 (0x00007fff)\n',
          stderr: '',
        }),
        probeLaunch: async () => ({ ok: true, executablePath: expectedExec }),
      },
    })
    expect(preflight.ready).toBe(true)
    expect(preflight.installed).toBe(false)
    expect(preflight.installedDeps).toBe(false)
    expect(preflight.summary.length).toBeLessThanOrEqual(320)
    expect(preflight.summary).not.toContain('\u2014')
  })

  it('missing Chromium binary: distinguishes missing binary cleanly and bounds 30KB installer output', async () => {
    const { root, browsersPath, expectedExec } = makePlaywrightProject({ createBinary: false })
    const env = { PLAYWRIGHT_BROWSERS_PATH: browsersPath }

    const fast = await probeFastBrowserReadiness(root, {
      deps: { platform: 'linux', env, uid: 1000 },
    })
    expect(fast.status).toBe('missing-binary')
    expect(fast.playwrightVersion).toBe('1.64.1')
    expect(fast.revision).toBe('1248')
    expect(fast.nextAction).toBe('check_project({ steps: "preflight-browser", fix: true })')
    expect(fast.fixCommand).toBeUndefined()
    expect(fast.summary).toContain('binary is missing')
    expect(fast.summary).toContain('check_project({ steps: "preflight-browser", fix: true })')
    expect(fast.summary).not.toContain('npx --no-install playwright install')
    expect(fast.summary.length).toBeLessThanOrEqual(320)
    expect(fast.summary).not.toContain('\u2014')

    const hugeProgressDump = '|■■■■■■■■| 10% of 207.9 MiB\n'.repeat(1_200)
    expect(hugeProgressDump.length).toBeGreaterThan(26_500)
    const preflight = await runStandalonePlaywrightPreflight(root, root, {
      autoInstall: true,
      deps: {
        platform: 'linux',
        env,
        uid: 1000,
        runCommand: async (file, args) => {
          if (args.includes('install')) {
            mkdirSync(dirname(expectedExec), { recursive: true })
            writeFileSync(expectedExec, '#!/bin/sh\nexit 0\n')
            chmodSync(expectedExec, 0o755)
            return { exitCode: 0, stdout: hugeProgressDump, stderr: '' }
          }
          return { exitCode: 0, stdout: '\tlinux-vdso.so.1 (0x00007fff)\n', stderr: '' }
        },
        probeLaunch: async () => ({ ok: true, executablePath: expectedExec }),
      },
    })
    expect(preflight.ready).toBe(true)
    expect(preflight.installed).toBe(true)
    expect(preflight.summary.length).toBeLessThanOrEqual(320)
    expect(preflight.summary).not.toContain('207.9 MiB')
    expect(preflight.summary).not.toContain('\u2014')
  })

  it('missing Linux shared libraries: bounds diagnostics against 30KB raw apt dumps and refuses silent sudo', async () => {
    const { root, browsersPath } = makePlaywrightProject({ createBinary: true })
    const env = { PLAYWRIGHT_BROWSERS_PATH: browsersPath }
    const lddOut = [
      '\tlibnspr4.so => not found',
      '\tlibnss3.so => not found',
      '\tlibgbm.so.1 => not found',
      '\tlibatk-1.0.so.0 => not found',
      '\tlibcups.so.2 => not found',
      '\tlibasound.so.2 => not found',
    ].join('\n')

    const fast = await probeFastBrowserReadiness(root, {
      deps: {
        platform: 'linux',
        env,
        uid: 1000,
        runCommand: async () => ({ exitCode: 0, stdout: lddOut, stderr: '' }),
      },
    })
    expect(fast.status).toBe('missing-libs')
    expect(fast.missingLibs).toHaveLength(6)
    expect(fast.requiresPrivilegedInstall).toBe(true)
    expect(fast.nextAction).toBeUndefined()
    expect(fast.fixCommand).toBe('npx mlcl doctor --only browser-runtime --fix')
    expect(fast.fixCommand).not.toContain('playwright install')
    expect(fast.summary).toContain('+2 more')
    expect(fast.summary).toContain('refusing automatic sudo')
    expect(fast.summary).not.toContain('check_project({ steps: "preflight-browser", fix: true })')
    expect(fast.summary.length).toBeLessThanOrEqual(320)
    expect(fast.summary).not.toContain('\u2014')

    const rawAptDump =
      'Reading package lists...\n' +
      'Get:1 http://archive.ubuntu.com/ubuntu noble/main amd64 libnspr4 2:4.35 [118 kB]\n'.repeat(
        400,
      ) +
      'Unpacking libnspr4...\nSetting up libnspr4...\n'
    expect(rawAptDump.length).toBeGreaterThan(30_000)

    // Non-root with installDeps: true refuses sudo and returns bounded remediation command.
    const nonRoot = await runStandalonePlaywrightPreflight(root, root, {
      installDeps: true,
      deps: {
        platform: 'linux',
        env,
        uid: 1000,
        runCommand: async (file) => {
          if (file === 'ldd') return { exitCode: 0, stdout: lddOut, stderr: '' }
          throw new Error(`Unexpected privileged execution: ${file}`)
        },
      },
    })
    expect(nonRoot.ready).toBe(false)
    expect(nonRoot.reason).toBe('missing-libs')
    expect(nonRoot.requiresPrivilegedInstall).toBe(true)
    expect(nonRoot.summary).toContain('refusing to run sudo')
    expect(nonRoot.summary.length).toBeLessThanOrEqual(320)
    expect(nonRoot.fixCommand).toBe(
      formatBoundedInstallDepsCommand('npx --no-install playwright install-deps chromium'),
    )
    expect(nonRoot.summary).not.toContain('\u2014')

    // Root failing install-deps with 30KB raw apt output keeps summary strictly bounded (never dumps apt).
    const failedDeps = await runStandalonePlaywrightPreflight(root, root, {
      installDeps: true,
      deps: {
        platform: 'linux',
        env,
        uid: 0,
        runCommand: async (file, args) => {
          if (file === 'ldd') return { exitCode: 0, stdout: lddOut, stderr: '' }
          if (args.includes('install-deps')) {
            return { exitCode: 100, stdout: rawAptDump, stderr: 'E: Unable to locate package' }
          }
          return { exitCode: 0, stdout: '', stderr: '' }
        },
      },
    })
    expect(failedDeps.ready).toBe(false)
    expect(failedDeps.reason).toBe('missing-libs')
    expect(failedDeps.summary.length).toBeLessThanOrEqual(320)
    expect(failedDeps.summary).not.toContain('Get:1')
    expect(failedDeps.summary).not.toContain('Reading package lists')
    expect(failedDeps.summary).not.toContain('\u2014')
    expect(failedDeps.capturedLog.length).toBeGreaterThan(26_500)

    // Launch failure diagnosis also collapses huge logs cleanly with quiet log-redirected remediation.
    const diag = diagnosePlaywrightLaunchFailure(
      `${rawAptDump}\nchrome-headless-shell: error while loading shared libraries: libnspr4.so: cannot open shared object file`,
    )
    expect(diag?.kind).toBe('missing-libs')
    expect(diag?.diagnostic.length).toBeLessThanOrEqual(320)
    expect(diag?.diagnostic).not.toContain('Get:1')
    expect(diag?.fixCommand).toContain('/tmp/pw-install.log')
    expect(diag?.fixCommand).toContain('tail -n 40')
    expect(diag?.fixCommand).not.toMatch(/\bsudo\b/)
  })

  it('explicit opt-out: skips browser readiness cleanly with zero subprocesses', async () => {
    const { root, browsersPath } = makePlaywrightProject({ createBinary: true })
    let ranAnyCommand = false
    const guardRun = async (): Promise<{ exitCode: number; stdout: string; stderr: string }> => {
      ranAnyCommand = true
      return { exitCode: 0, stdout: '', stderr: '' }
    }

    const optOutFlag = await probeFastBrowserReadiness(root, {
      optOut: true,
      deps: {
        platform: 'linux',
        env: { PLAYWRIGHT_BROWSERS_PATH: browsersPath },
        runCommand: guardRun,
      },
    })
    expect(optOutFlag.status).toBe('skipped')
    expect(optOutFlag.reason).toBe('opt-out')
    expect(optOutFlag.summary).not.toContain('\u2014')

    const optOutEnv = await probeFastBrowserReadiness(root, {
      deps: {
        platform: 'linux',
        env: { PLAYWRIGHT_BROWSERS_PATH: browsersPath, MOL_E2E_PROVIDER: 'none' },
        runCommand: guardRun,
      },
    })
    expect(optOutEnv.status).toBe('skipped')
    expect(optOutEnv.reason).toBe('opt-out')

    const optOutSkipEnv = await runStandalonePlaywrightPreflight(root, root, {
      deps: {
        platform: 'linux',
        env: { PLAYWRIGHT_BROWSERS_PATH: browsersPath, MOL_E2E_SKIP: '1' },
        runCommand: guardRun,
      },
    })
    expect(optOutSkipEnv.ready).toBe(true)
    expect(optOutSkipEnv.skipped).toBe(true)
    expect(optOutSkipEnv.reason).toBe('opt-out')
    expect(optOutSkipEnv.summary).not.toContain('\u2014')
    expect(ranAnyCommand).toBe(false)
  })

  it('API-only vs UI-without-E2E: cleanly distinguishes api-only projects (zero work) from UI projects lacking Playwright', async () => {
    let ranAnyCommand = false
    const guardRun = async (): Promise<{ exitCode: number; stdout: string; stderr: string }> => {
      ranAnyCommand = true
      return { exitCode: 0, stdout: '', stderr: '' }
    }

    // 1. API-only project (auto-detected via @molecule/api-* dep and no app/ workspace).
    const apiDir = makeTempDir('mlcl-api-only-readiness-')
    writeFileSync(
      join(apiDir, 'package.json'),
      JSON.stringify({
        name: 'billing-api',
        dependencies: { '@molecule/api-database-sqlite': '1.0.0', express: '5.0.0' },
      }),
    )
    const apiFast = await probeFastBrowserReadiness(apiDir, {
      deps: { platform: 'linux', env: {}, runCommand: guardRun },
    })
    expect(apiFast.status).toBe('not-applicable')
    expect(apiFast.reason).toBe('api-only')
    expect(apiFast.summary).toContain('API-only')
    expect(apiFast.summary).not.toContain('\u2014')

    const apiPreflight = await runStandalonePlaywrightPreflight(apiDir, apiDir, {
      projectType: 'api',
      deps: { platform: 'linux', env: {}, runCommand: guardRun },
    })
    expect(apiPreflight.ready).toBe(true)
    expect(apiPreflight.skipped).toBe(true)
    expect(apiPreflight.reason).toBe('api-only')

    // 2. UI project without Playwright -> reason is `no-tooling` and points to e2e:true / local Playwright (no /tmp).
    const uiDir = makeTempDir('mlcl-ui-no-e2e-')
    mkdirSync(join(uiDir, 'app'), { recursive: true })
    writeFileSync(
      join(uiDir, 'package.json'),
      JSON.stringify({ name: 'fieldnotes', workspaces: ['api', 'app'] }),
    )
    writeFileSync(
      join(uiDir, 'app', 'package.json'),
      JSON.stringify({ name: 'fieldnotes-app', dependencies: { react: '19.0.0' } }),
    )
    const uiFast = await probeFastBrowserReadiness(uiDir, {
      deps: { platform: 'linux', env: {}, runCommand: guardRun },
    })
    expect(uiFast.status).toBe('not-applicable')
    expect(uiFast.reason).toBe('no-tooling')
    expect(uiFast.summary).toContain('e2e: true')
    expect(uiFast.summary).toContain('/tmp')
    expect(uiFast.summary).not.toContain('\u2014')

    const setup = projectPinnedPlaywrightSetupGuidance(uiDir)
    expect(setup.fixCommand).toBe('npm --prefix app install -D @playwright/test')
    expect(setup.summary).toContain('/tmp')
    expect(setup.summary).not.toContain('\u2014')
    expect(ranAnyCommand).toBe(false)
  })

  it('Wave 29b Stream F: surfaces missing host Linux shared libraries alongside missing binary within <= 320 chars and < 1.5s', async () => {
    const { root, browsersPath } = makePlaywrightProject({ createBinary: false })
    const env = { PLAYWRIGHT_BROWSERS_PATH: browsersPath }
    const strippedLdconfig = [
      "120 libs found in cache `/etc/ld.so.cache'",
      '\tlibc.so.6 (libc6,x86-64) => /lib/x86_64-linux-gnu/libc.so.6',
      '\tlibpthread.so.0 (libc6,x86-64) => /lib/x86_64-linux-gnu/libpthread.so.0',
      '\tlibm.so.6 (libc6,x86-64) => /lib/x86_64-linux-gnu/libm.so.6',
    ].join('\n')
    const ran: string[] = []
    const t0 = Date.now()
    const fast = await probeFastBrowserReadiness(root, {
      deps: {
        platform: 'linux',
        env,
        uid: 1000,
        runCommand: async (file, args) => {
          ran.push(`${file} ${args.join(' ')}`)
          return { exitCode: 0, stdout: strippedLdconfig, stderr: '' }
        },
      },
    })
    const elapsedMs = Date.now() - t0
    expect(elapsedMs).toBeLessThan(1_500)
    expect(ran).toEqual(['ldconfig -p'])
    expect(fast.status).toBe('missing-binary')
    expect(fast.missingLibs).toContain('libnspr4.so')
    expect(fast.missingLibs).toContain('libnss3.so')
    expect(fast.requiresPrivilegedInstall).toBe(true)
    expect(fast.nextAction).toBeUndefined()
    expect(fast.fixCommand).toBe('npx mlcl doctor --only browser-runtime --fix')
    expect(fast.fixCommand).not.toContain('playwright install')
    expect(fast.summary).toContain('binary and Linux libs')
    expect(fast.summary).toContain('libnspr4.so')
    expect(fast.summary).toContain('refusing automatic sudo')
    expect(fast.summary).not.toContain('check_project({ steps: "preflight-browser", fix: true })')
    expect(fast.summary.length).toBeLessThanOrEqual(320)
    expect(fast.summary).not.toContain('\u2014')

    // Standalone preflight with autoInstall: false also combines missing binary + missing host libs
    // without recommending a guaranteed-failing fix: true call for non-root POSIX users.
    const preflight = await runStandalonePlaywrightPreflight(root, root, {
      autoInstall: false,
      deps: {
        platform: 'linux',
        env,
        uid: 1000,
        runCommand: async () => ({ exitCode: 0, stdout: strippedLdconfig, stderr: '' }),
      },
    })
    expect(preflight.ready).toBe(false)
    expect(preflight.reason).toBe('missing-binary')
    expect(preflight.requiresPrivilegedInstall).toBe(true)
    expect(preflight.missingLibs).toContain('libnspr4.so')
    expect(preflight.summary).toContain('libnspr4.so')
    expect(preflight.summary).not.toContain(
      'check_project({ steps: "preflight-browser", fix: true })',
    )
    expect(preflight.summary.length).toBeLessThanOrEqual(320)
    expect(preflight.summary).not.toContain('\u2014')

    // Unavailable ldconfig never false-positives missing host libraries.
    const noLdconfig = await probeFastBrowserReadiness(root, {
      deps: {
        platform: 'linux',
        env,
        uid: 1000,
        runCommand: async () => ({ exitCode: 127, stdout: '', stderr: 'ldconfig: not found' }),
      },
    })
    expect(noLdconfig.status).toBe('missing-binary')
    expect(noLdconfig.missingLibs).toBeUndefined()
    expect(noLdconfig.nextAction).toBe('check_project({ steps: "preflight-browser", fix: true })')
    expect(noLdconfig.fixCommand).toBeUndefined()
    expect(noLdconfig.summary).toContain('check_project({ steps: "preflight-browser", fix: true })')
    expect(noLdconfig.summary.length).toBeLessThanOrEqual(320)
    expect(noLdconfig.summary).not.toContain('\u2014')

    // formatBoundedInstallDepsCommand redirects output to /tmp/pw-install.log, stays silent on
    // success, tails the last 40 lines on failure while preserving exit code, and never injects sudo.
    expect(
      formatBoundedInstallDepsCommand('npx --no-install playwright install-deps chromium'),
    ).toBe(
      'bash -c \'( npx --no-install playwright install-deps chromium ) >/tmp/pw-install.log 2>&1 || { rc=$?; tail -n 40 /tmp/pw-install.log; exit "$rc"; }\'',
    )
    expect(
      formatBoundedInstallDepsCommand(
        'npx --no-install playwright install --only-shell chromium && npx --no-install playwright install-deps chromium',
      ),
    ).toBe(
      'bash -c \'( npx --no-install playwright install --only-shell chromium && npx --no-install playwright install-deps chromium ) >/tmp/pw-install.log 2>&1 || { rc=$?; tail -n 40 /tmp/pw-install.log; exit "$rc"; }\'',
    )
  })

  it('Wave 29c Stream 8: keeps fixCommand for non-auto-fixable not-installed state', async () => {
    const dir = makeTempDir('mlcl-not-installed-')
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'web', devDependencies: { '@playwright/test': '1.64.1' } }),
    )
    const notInstalled = await probeFastBrowserReadiness(dir, {
      deps: { platform: 'linux', env: {}, uid: 1000 },
    })
    expect(notInstalled.status).toBe('not-installed')
    expect(notInstalled.fixCommand).toBe('npm install')
    expect(notInstalled.nextAction).toBeUndefined()
    expect(notInstalled.summary).toContain(
      'check_project({ steps: "preflight-browser", fix: true })',
    )
    expect(notInstalled.summary).not.toContain('\u2014')
  })

  it('Wave 29d: privilege-aware readiness matrix (root/non-root x binary present/missing x libs present/missing) emits zero guaranteed-failing nextAction recommendations', async () => {
    const fullLdconfig = [
      "120 libs found in cache `/etc/ld.so.cache'",
      '\tlibnspr4.so (libc6,x86-64) => /usr/lib/x86_64-linux-gnu/libnspr4.so',
      '\tlibnss3.so (libc6,x86-64) => /usr/lib/x86_64-linux-gnu/libnss3.so',
      '\tlibgbm.so.1 (libc6,x86-64) => /usr/lib/x86_64-linux-gnu/libgbm.so.1',
      '\tlibatk-1.0.so.0 (libc6,x86-64) => /usr/lib/x86_64-linux-gnu/libatk-1.0.so.0',
      '\tlibxkbcommon.so.0 (libc6,x86-64) => /usr/lib/x86_64-linux-gnu/libxkbcommon.so.0',
    ].join('\n')
    const strippedLdconfig = [
      "120 libs found in cache `/etc/ld.so.cache'",
      '\tlibc.so.6 (libc6,x86-64) => /lib/x86_64-linux-gnu/libc.so.6',
    ].join('\n')
    const cleanLdd = '\tlinux-vdso.so.1 (0x00007fff)\n\tlibnspr4.so => /usr/lib/libnspr4.so\n'
    const missingLdd = '\tlibnspr4.so => not found\n\tlibnss3.so => not found\n'

    type MatrixCase = {
      label: string
      platform: NodeJS.Platform
      uid: number
      createBinary: boolean
      libsPresent: boolean
      expectedStatus: string
      expectNextAction: boolean
      expectPrivileged: boolean
    }
    const cases: MatrixCase[] = [
      {
        label: 'linux non-root + binary present + libs present',
        platform: 'linux',
        uid: 1000,
        createBinary: true,
        libsPresent: true,
        expectedStatus: 'ready',
        expectNextAction: false,
        expectPrivileged: false,
      },
      {
        label: 'linux root + binary present + libs present',
        platform: 'linux',
        uid: 0,
        createBinary: true,
        libsPresent: true,
        expectedStatus: 'ready',
        expectNextAction: false,
        expectPrivileged: false,
      },
      {
        label: 'linux non-root + binary missing + libs present (user install succeeds)',
        platform: 'linux',
        uid: 1000,
        createBinary: false,
        libsPresent: true,
        expectedStatus: 'missing-binary',
        expectNextAction: true,
        expectPrivileged: false,
      },
      {
        label: 'linux root + binary missing + libs present',
        platform: 'linux',
        uid: 0,
        createBinary: false,
        libsPresent: true,
        expectedStatus: 'missing-binary',
        expectNextAction: true,
        expectPrivileged: false,
      },
      {
        label: 'linux non-root + binary present + libs missing (must NOT recommend fix:true)',
        platform: 'linux',
        uid: 1000,
        createBinary: true,
        libsPresent: false,
        expectedStatus: 'missing-libs',
        expectNextAction: false,
        expectPrivileged: true,
      },
      {
        label: 'linux root + binary present + libs missing (root can install-deps)',
        platform: 'linux',
        uid: 0,
        createBinary: true,
        libsPresent: false,
        expectedStatus: 'missing-libs',
        expectNextAction: true,
        expectPrivileged: true,
      },
      {
        label: 'linux non-root + binary missing + libs missing (must NOT recommend fix:true)',
        platform: 'linux',
        uid: 1000,
        createBinary: false,
        libsPresent: false,
        expectedStatus: 'missing-binary',
        expectNextAction: false,
        expectPrivileged: true,
      },
      {
        label: 'linux root + binary missing + libs missing (root can install both)',
        platform: 'linux',
        uid: 0,
        createBinary: false,
        libsPresent: false,
        expectedStatus: 'missing-binary',
        expectNextAction: true,
        expectPrivileged: true,
      },
      {
        label: 'darwin non-root + binary missing (user install succeeds without Linux libs)',
        platform: 'darwin',
        uid: 501,
        createBinary: false,
        libsPresent: false,
        expectedStatus: 'missing-binary',
        expectNextAction: true,
        expectPrivileged: false,
      },
    ]

    for (const tc of cases) {
      const { root, browsersPath } = makePlaywrightProject({ createBinary: tc.createBinary })
      const ranFiles: string[] = []
      const res = await probeFastBrowserReadiness(root, {
        deps: {
          platform: tc.platform,
          uid: tc.uid,
          env: { PLAYWRIGHT_BROWSERS_PATH: browsersPath },
          runCommand: async (file) => {
            ranFiles.push(file)
            if (file === 'ldconfig' || file === '/sbin/ldconfig') {
              return {
                exitCode: 0,
                stdout: tc.libsPresent ? fullLdconfig : strippedLdconfig,
                stderr: '',
              }
            }
            if (file === 'ldd') {
              return { exitCode: 0, stdout: tc.libsPresent ? cleanLdd : missingLdd, stderr: '' }
            }
            return { exitCode: 0, stdout: '', stderr: '' }
          },
        },
      })

      expect(res.status, tc.label).toBe(tc.expectedStatus)
      expect(res.requiresPrivilegedInstall, tc.label).toBe(tc.expectPrivileged)
      if (tc.expectNextAction) {
        expect(res.nextAction, tc.label).toBe(
          'check_project({ steps: "preflight-browser", fix: true })',
        )
        if (tc.expectPrivileged) {
          expect(res.fixCommand, tc.label).toBe('npx mlcl doctor --only browser-runtime --fix')
          expect(res.fixCommand, tc.label).not.toContain('playwright install')
        }
      } else {
        expect(res.nextAction, tc.label).toBeUndefined()
        if (tc.expectPrivileged) {
          expect(res.fixCommand, tc.label).toBe('npx mlcl doctor --only browser-runtime --fix')
          expect(res.fixCommand, tc.label).not.toContain('playwright install')
          expect(res.missingLibs?.length ?? 0, tc.label).toBeGreaterThan(0)
          expect(res.summary, tc.label).not.toContain('preflight-browser')
        }
      }
      expect(ranFiles, tc.label).not.toContain('sudo')
      expect(res.summary.length, tc.label).toBeLessThanOrEqual(320)
      expect(res.summary, tc.label).not.toContain('\u2014')
    }

    // Standalone preflight with installDeps: false on non-root missing-libs also refuses sudo
    // and never recommends preflight-browser fix: true.
    const { root: nonRootRoot, browsersPath: nonRootCache } = makePlaywrightProject({
      createBinary: true,
    })
    const nonRootNoFix = await runStandalonePlaywrightPreflight(nonRootRoot, nonRootRoot, {
      installDeps: false,
      deps: {
        platform: 'linux',
        uid: 1000,
        env: { PLAYWRIGHT_BROWSERS_PATH: nonRootCache },
        runCommand: async (file) => {
          if (file === 'ldd') return { exitCode: 0, stdout: missingLdd, stderr: '' }
          throw new Error(`Unexpected command: ${file}`)
        },
      },
    })
    expect(nonRootNoFix.ready).toBe(false)
    expect(nonRootNoFix.requiresPrivilegedInstall).toBe(true)
    expect(nonRootNoFix.fixCommand).toContain('playwright install-deps chromium')
    expect(nonRootNoFix.summary).not.toContain('preflight-browser')
    expect(nonRootNoFix.summary).not.toContain('\u2014')
  })

  it('Wave 30 P1-F: covers ready Chromium (0 installs), revision mismatch, insufficient privilege, genuine launch failure, compact doctor --fix default, and bounded output without polling triggers', async () => {
    // 1. Ready Chromium performs ZERO install commands and returns revision-verified evidence.
    const readyProj = makePlaywrightProject({ createBinary: true, revision: '1248' })
    const readyCommands: string[] = []
    const readyRes = await runStandalonePlaywrightPreflight(readyProj.root, readyProj.root, {
      autoInstall: true,
      installDeps: true,
      deps: {
        platform: 'linux',
        uid: 1000,
        env: { PLAYWRIGHT_BROWSERS_PATH: readyProj.browsersPath },
        runCommand: async (file, args) => {
          readyCommands.push(`${file} ${args.join(' ')}`)
          return { exitCode: 0, stdout: '\tlinux-vdso.so.1 (0x00007fff)\n', stderr: '' }
        },
        probeLaunch: async () => ({ ok: true, executablePath: readyProj.expectedExec }),
      },
    })
    expect(readyRes.ready).toBe(true)
    expect(readyRes.installed).toBe(false)
    expect(readyRes.installedDeps).toBe(false)
    expect(readyRes.revision).toBe('1248')
    expect(readyCommands.some((c) => c.includes('install'))).toBe(false)
    expect(readyRes.summary).toContain('rev 1248')
    expect(readyRes.summary.length).toBeLessThanOrEqual(320)
    expect(readyRes.summary).not.toContain('\u2014')

    // 2. Revision mismatch on disk: cached rev 1180 present while project expects rev 1248.
    const mismatchProj = makePlaywrightProject({
      createBinary: true,
      revision: '1248',
      cachedRevision: '1180',
    })
    const fastMismatch = await probeFastBrowserReadiness(mismatchProj.root, {
      deps: {
        platform: 'linux',
        uid: 1000,
        env: { PLAYWRIGHT_BROWSERS_PATH: mismatchProj.browsersPath },
        runCommand: async () => ({
          exitCode: 0,
          stdout: [
            '\tlibnspr4.so (libc6,x86-64) => /usr/lib/libnspr4.so',
            '\tlibnss3.so (libc6,x86-64) => /usr/lib/libnss3.so',
            '\tlibgbm.so.1 (libc6,x86-64) => /usr/lib/libgbm.so.1',
            '\tlibatk-1.0.so.0 (libc6,x86-64) => /usr/lib/libatk-1.0.so.0',
            '\tlibxkbcommon.so.0 (libc6,x86-64) => /usr/lib/libxkbcommon.so.0',
          ].join('\n'),
          stderr: '',
        }),
      },
    })
    expect(fastMismatch.status).toBe('missing-binary')
    expect(fastMismatch.revision).toBe('1248')
    expect(fastMismatch.revisionMismatch).toBe(true)
    expect(fastMismatch.cachedRevisions).toEqual(['1180'])
    expect(fastMismatch.summary).toContain('revision mismatch')
    expect(fastMismatch.summary).toContain('1180')
    expect(fastMismatch.summary).toContain('1248')
    expect(fastMismatch.summary).toContain('doctor --fix')
    expect(fastMismatch.summary).not.toMatch(/blocks 15-60s|10 to 60 seconds|15-90s/i)
    expect(fastMismatch.summary.length).toBeLessThanOrEqual(320)
    expect(fastMismatch.summary).not.toContain('\u2014')

    // 2b. Launch probe returning a mismatched revision executable path is rejected instead of falsely marked ready.
    const launchMismatch = await runStandalonePlaywrightPreflight(readyProj.root, readyProj.root, {
      deps: {
        platform: 'linux',
        uid: 1000,
        env: { PLAYWRIGHT_BROWSERS_PATH: readyProj.browsersPath },
        runCommand: async () => ({
          exitCode: 0,
          stdout: '\tlinux-vdso.so.1 (0x00007fff)\n',
          stderr: '',
        }),
        probeLaunch: async () => ({
          ok: true,
          executablePath: '/cache/ms-playwright/chromium_headless_shell-1180/chrome-headless-shell',
        }),
      },
    })
    expect(launchMismatch.ready).toBe(false)
    expect(launchMismatch.reason).toBe('missing-binary')
    expect(launchMismatch.revisionMismatch).toBe(true)
    expect(launchMismatch.cachedRevisions).toEqual(['1180'])
    expect(launchMismatch.summary).toContain('doctor --fix')
    expect(launchMismatch.summary.length).toBeLessThanOrEqual(320)
    expect(launchMismatch.summary).not.toContain('\u2014')

    // 3. Genuine launch failure (non-lib/non-binary crash) returns reason: 'launch-failed' with bounded output.
    const crashProj = makePlaywrightProject({ createBinary: true, revision: '1248' })
    const crashRes = await runStandalonePlaywrightPreflight(crashProj.root, crashProj.root, {
      deps: {
        platform: 'linux',
        uid: 1000,
        env: { PLAYWRIGHT_BROWSERS_PATH: crashProj.browsersPath },
        runCommand: async () => ({
          exitCode: 0,
          stdout: '\tlinux-vdso.so.1 (0x00007fff)\n',
          stderr: '',
        }),
        probeLaunch: async () => ({
          ok: false,
          error: `browserType.launch: Failed to launch: seccomp-bpf sandbox error\n${'stack frame\n'.repeat(400)}`,
        }),
      },
    })
    expect(crashRes.ready).toBe(false)
    expect(crashRes.reason).toBe('launch-failed')
    expect(crashRes.installed).toBe(false)
    expect(crashRes.summary).toContain('seccomp-bpf sandbox error')
    expect(crashRes.summary.length).toBeLessThanOrEqual(320)
    expect(crashRes.summary).not.toContain('\u2014')

    // 4. Launch-failure diagnostic points directly to compact `mlcl doctor --fix` for both missing-binary and missing-libs.
    const diagBin = diagnosePlaywrightLaunchFailure(
      "browserType.launch: Executable doesn't exist at /home/user/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell",
    )
    expect(diagBin?.kind).toBe('missing-binary')
    expect(diagBin?.diagnostic).toContain('doctor --fix')
    expect(diagBin?.diagnostic.length).toBeLessThanOrEqual(320)
    expect(diagBin?.diagnostic).not.toContain('\u2014')

    const diagLibs = diagnosePlaywrightLaunchFailure(
      'chrome-headless-shell: error while loading shared libraries: libnspr4.so: cannot open shared object file',
    )
    expect(diagLibs?.kind).toBe('missing-libs')
    expect(diagLibs?.diagnostic).toContain('doctor --fix')
    expect(diagLibs?.diagnostic.length).toBeLessThanOrEqual(320)
    expect(diagLibs?.diagnostic).not.toContain('\u2014')
  })

  it('Wave 31: bounded install-deps command stays silent on success, preserves exact non-zero exit codes with <= 40 tailed lines on failure, and never injects sudo', async () => {
    const runShell = async (
      cmd: string,
    ): Promise<{ exitCode: number; stdout: string; stderr: string }> => {
      try {
        const { stdout, stderr } = await execFileAsync('bash', ['-c', cmd], {
          encoding: 'utf8',
          maxBuffer: 1024 * 1024,
        })
        return { exitCode: 0, stdout, stderr }
      } catch (err) {
        const e = err as { code?: number; stdout?: string; stderr?: string }
        return {
          exitCode: typeof e.code === 'number' ? e.code : 1,
          stdout: typeof e.stdout === 'string' ? e.stdout : '',
          stderr: typeof e.stderr === 'string' ? e.stderr : '',
        }
      }
    }

    // 1. Noisy 30 KB success command -> exit 0 and 0 bytes flooded to stdout/stderr.
    const noisySuccessCmd = formatBoundedInstallDepsCommand(
      'for i in $(seq 1 400); do echo "Get:$i http://archive.ubuntu.com/ubuntu noble/main amd64 libfoo$i 1.0-1 [120 kB]"; done',
    )
    expect(noisySuccessCmd).toContain('/tmp/pw-install.log')
    expect(noisySuccessCmd).not.toMatch(/\bsudo\b/)
    // Idempotent when already wrapped.
    expect(formatBoundedInstallDepsCommand(noisySuccessCmd)).toBe(noisySuccessCmd)
    const okRes = await runShell(noisySuccessCmd)
    expect(okRes.exitCode).toBe(0)
    expect(okRes.stdout).toBe('')
    expect(okRes.stderr).toBe('')

    // 2. Noisy failure command -> preserves exact non-zero exit status (42) and tails <= 40 lines.
    const noisyFailCmd = formatBoundedInstallDepsCommand(
      'for i in $(seq 1 150); do echo "apt-line-$i"; done; echo "E: Unable to locate libnspr4" >&2; exit 42',
    )
    const failRes = await runShell(noisyFailCmd)
    expect(failRes.exitCode).toBe(42)
    const tailedLines = failRes.stdout.trim().split('\n')
    expect(tailedLines.length).toBeLessThanOrEqual(40)
    expect(failRes.stdout).toContain('E: Unable to locate libnspr4')
    expect(failRes.stdout).toContain('apt-line-150')
    expect(failRes.stdout).not.toContain('apt-line-1\n')

    // 3. Chained `&&` command preserves exact failure code of the failing segment (17).
    const chainedFailCmd = formatBoundedInstallDepsCommand(
      'echo "step1 ok" && (echo "step2 failed"; exit 17)',
    )
    const chainRes = await runShell(chainedFailCmd)
    expect(chainRes.exitCode).toBe(17)
    expect(chainRes.stdout).toContain('step2 failed')
  })

  it('W40-06: static annotated scaffold preserves ready vs unavailable browserReadiness alongside managed webServer and derived hooks within 2,500 chars', async () => {
    const { compactScaffoldResult } = await import('../../../mcp/src/scaffold-args.js')
    const { attachBrowserReadinessWithinBudget } = await import('../../../mcp/src/server.js')
    const { createStaticNodeProject } = await import('../scaffold.js')
    const { readFileSync } = await import('node:fs')

    const mlclRoot = join(import.meta.dirname, '..', '..', '..')
    const regFile = join(mlclRoot, 'registry.json')
    const pwTemplate = readFileSync(
      join(mlclRoot, 'templates', 'static', 'node', 'playwright.config.ts.tpl'),
      'utf8',
    )
    const dir = makeTempDir('mlcl-w40-06-readiness-')
    await createStaticNodeProject(dir, 'annotated-browser')
    writeFileSync(
      join(dir, 'src', 'site-hooks.ts'),
      [
        "import { createAnnotatedSiteHooks } from '@molecule/api-static-site/annotated'",
        'export function createProjectSiteHooks(options = {}) { return createAnnotatedSiteHooks(options) }',
        'export const siteHooks = createProjectSiteHooks()',
      ].join('\n'),
    )
    mkdirSync(join(dir, 'src', '__tests__'), { recursive: true })
    writeFileSync(
      join(dir, 'src', '__tests__', 'build.test.ts'),
      "import { assertAnnotatedSummaryCacheRoundtrip } from '@molecule/api-static-site/testing'\nvoid assertAnnotatedSummaryCacheRoundtrip\n",
    )
    writeFileSync(join(dir, 'playwright.config.ts'), pwTemplate)
    mkdirSync(join(dir, 'e2e'), { recursive: true })
    writeFileSync(
      join(dir, 'e2e', 'smoke.spec.ts'),
      [
        "import { verifyMarginNotesDesktopPage, verifyMarginNotesPlainPage, verifyMarginNotesPhonePage } from '@molecule/app-margin-notes-html/testing'",
        'export function registerMarginNotesTests() { void verifyMarginNotesDesktopPage; void verifyMarginNotesPlainPage; void verifyMarginNotesPhonePage }',
      ].join('\n'),
    )

    const compacted = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          ok: true,
          project: 'annotated-browser',
          path: dir,
          type: 'static',
          framework: 'none',
          packages: [
            '@molecule/api-static-site',
            '@molecule/api-content-markdown',
            '@molecule/api-ai-summarization-llm',
            '@molecule/app-margin-notes-html',
            '@playwright/test',
          ],
        }),
        regFile,
        2_120,
      ),
    ) as Record<string, unknown>

    const scenarios = [
      {
        label: 'ready',
        readiness: {
          status: 'ready' as const,
          browser: 'chromium' as const,
          playwrightVersion: '1.64.1',
          revision: '1248',
          summary:
            'Playwright chromium 1.64.1 (rev 1248) is ready. Run check_project({ steps: "e2e" }).',
        },
      },
      {
        label: 'unavailable-missing-binary',
        readiness: {
          status: 'missing-binary' as const,
          browser: 'chromium' as const,
          playwrightVersion: '1.64.1',
          revision: '1248',
          nextAction: 'check_project({ steps: "preflight-browser", fix: true })',
          summary:
            'Playwright chromium binary is missing. Run check_project({ steps: "preflight-browser", fix: true }).',
        },
      },
    ]

    for (const scenario of scenarios) {
      const attached = attachBrowserReadinessWithinBudget(
        structuredClone(compacted),
        scenario.readiness,
        dir,
        2_500,
        true,
      )
      expect(attached, scenario.label).not.toBeNull()
      expect(attached!.length, scenario.label).toBeLessThanOrEqual(2_500)
      expect(attached!, scenario.label).not.toContain('\u2014')
      const parsed = JSON.parse(attached!) as {
        browserReadiness?: { status?: string; nextAction?: string }
        editPoints?: { static?: string; verify?: string }
      }
      expect(parsed.browserReadiness?.status, scenario.label).toBe(scenario.readiness.status)
      const combined = `${parsed.editPoints?.static ?? ''}\n${parsed.editPoints?.verify ?? ''}`
      expect(combined, scenario.label).toContain('createProjectSiteHooks')
      expect(combined, scenario.label).toContain('assertAnnotatedSummaryCacheRoundtrip')
      expect(combined, scenario.label).toContain('registerMarginNotesTests')
      expect(combined, scenario.label).toContain('@molecule/app-margin-notes-html/testing')
      expect(combined, scenario.label).toContain('webServer')
    }
  })
})
