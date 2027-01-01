import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  checkHostPrerequisites,
  formatMissingHostPrerequisitesHint,
  type HostCommandResult,
} from '../host-prerequisites.js'

const tempDirs: string[] = []

function makeProject(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-doctor-'))
  tempDirs.push(dir)
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(dir, rel)
    mkdirSync(join(abs, '..'), { recursive: true })
    writeFileSync(abs, content, 'utf8')
  }
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
  vi.restoreAllMocks()
})

describe('checkHostPrerequisites (mlcl doctor)', () => {
  it('checks Node.js engines.node requirements and flags outdated versions', async () => {
    const root = makeProject({
      'package.json': JSON.stringify({ name: 'demo', engines: { node: '>=22.0.0' } }),
    })

    const old = await checkHostPrerequisites(root, {
      deps: { nodeVersion: 'v18.19.0', platform: 'linux', env: {} },
    })
    expect(old.ok).toBe(false)
    expect(old.results).toEqual([
      expect.objectContaining({
        id: 'node-runtime',
        status: 'missing',
      }),
    ])
    expect(formatMissingHostPrerequisitesHint(old, 'npx mlcl')).toContain('npx mlcl doctor --fix')

    const fresh = await checkHostPrerequisites(root, {
      deps: { nodeVersion: 'v22.14.0', platform: 'linux', env: {} },
    })
    expect(fresh.ok).toBe(true)
    expect(formatMissingHostPrerequisitesHint(fresh, 'npx mlcl')).toBeNull()
  })

  it('detects missing non-JS project toolchains (e.g. Go / Python uv)', async () => {
    const root = makeProject({
      'package.json': JSON.stringify({ name: 'polyglot', workspaces: ['app'] }),
      'api/molecule.go.json': JSON.stringify({ version: 1, packages: [] }),
      'api/go.mod': 'module demo\n\ngo 1.23\n',
    })

    const missing = await checkHostPrerequisites(root, {
      deps: {
        platform: 'linux',
        env: {},
        commandOnPath: async () => false,
      },
    })
    expect(missing.ok).toBe(false)
    expect(missing.results).toEqual([
      expect.objectContaining({
        id: 'project-toolchain',
        status: 'missing',
        missingItems: ['go'],
      }),
    ])

    const present = await checkHostPrerequisites(root, {
      deps: {
        platform: 'linux',
        env: {},
        commandOnPath: async (bin) => bin === 'go',
      },
    })
    expect(present.ok).toBe(true)
  })

  it('detects missing Linux shared libraries on native .node addons via ldd', async () => {
    const root = makeProject({
      'package.json': JSON.stringify({ name: 'native-app' }),
      'node_modules/better-sqlite3/build/Release/better_sqlite3.node': 'fake-elf',
    })

    const broken = await checkHostPrerequisites(root, {
      deps: {
        platform: 'linux',
        env: {},
        runCommand: async (file) =>
          file === 'ldd'
            ? {
                exitCode: 0,
                stdout: '\tlibstdc++.so.6 => not found\n',
                stderr: '',
              }
            : { exitCode: 0, stdout: '', stderr: '' },
      },
    })
    expect(broken.ok).toBe(false)
    expect(broken.results).toEqual([
      expect.objectContaining({
        id: 'native-shared-libs',
        status: 'needs-admin',
        missingItems: ['libstdc++.so.6'],
      }),
    ])
  })

  it('skips foreign libc, architecture, and OS native addon prebuilds when probing with ldd', async () => {
    const root = makeProject({
      'package.json': JSON.stringify({ name: 'native-prebuilds-app' }),
      'node_modules/better-sqlite3/prebuilds/linux-x64/node.napi.glibc.node': 'fake-glibc',
      'node_modules/better-sqlite3/prebuilds/linux-x64/node.napi.musl.node': 'fake-musl',
      'node_modules/better-sqlite3/prebuilds/linux-arm64/node.napi.glibc.node': 'fake-arm64',
      'node_modules/better-sqlite3/prebuilds/darwin-x64/node.napi.node': 'fake-darwin',
      'node_modules/sharp/prebuilds/linuxmusl-x64/sharp.node': 'fake-sharp-musl',
    })

    const probedGlibc: string[] = []
    const glibcRes = await checkHostPrerequisites(root, {
      deps: {
        platform: 'linux',
        arch: 'x64',
        isGlibc: true,
        env: {},
        runCommand: async (file, args) => {
          if (file === 'ldd') {
            probedGlibc.push(args[0] ?? '')
            return {
              exitCode: 0,
              stdout: '\tlibc.so.6 => /lib/x86_64-linux-gnu/libc.so.6\n',
              stderr: '',
            }
          }
          return { exitCode: 0, stdout: '', stderr: '' }
        },
      },
    })
    expect(glibcRes.ok).toBe(true)
    expect(probedGlibc).toHaveLength(1)
    expect(probedGlibc[0]).toMatch(/linux-x64\/node\.napi\.glibc\.node$/)

    const probedMusl: string[] = []
    const muslRes = await checkHostPrerequisites(root, {
      deps: {
        platform: 'linux',
        arch: 'x64',
        isGlibc: false,
        env: {},
        runCommand: async (file, args) => {
          if (file === 'ldd') {
            probedMusl.push(args[0] ?? '')
            return {
              exitCode: 0,
              stdout: '\tlibc.musl-x86_64.so.1 => /lib/ld-musl-x86_64.so.1\n',
              stderr: '',
            }
          }
          return { exitCode: 0, stdout: '', stderr: '' }
        },
      },
    })
    expect(muslRes.ok).toBe(true)
    expect(probedMusl).toHaveLength(2)
    expect(probedMusl.every((p) => p.includes('musl'))).toBe(true)
  })

  it('repairs missing browser binary and Linux OS libs quietly in one shot when passwordless sudo is available', async () => {
    const cacheDir = mkdtempSync(join(tmpdir(), 'mlcl-pw-cache-'))
    tempDirs.push(cacheDir)
    const root = makeProject({
      'package.json': JSON.stringify({
        name: 'e2e-app',
        devDependencies: { '@playwright/test': '1.64.1' },
      }),
      'playwright.config.ts': 'export default {}\n',
      'node_modules/.bin/playwright': '#!/bin/sh\nexit 0\n',
    })

    let depsInstalled = false
    const commands: string[] = []
    const runCommand = async (
      file: string,
      args: readonly string[],
    ): Promise<HostCommandResult> => {
      commands.push(`${file} ${args.join(' ')}`)
      if (args.includes('install') && args.includes('chromium')) {
        const binDir = join(
          cacheDir,
          'chromium_headless_shell-1248',
          'chrome-headless-shell-linux64',
        )
        mkdirSync(binDir, { recursive: true })
        writeFileSync(join(binDir, 'chrome-headless-shell'), 'fake-browser', 'utf8')
        return { exitCode: 0, stdout: 'Downloading Chromium...\nDone.\n', stderr: '' }
      }
      if (file === 'ldd') {
        return depsInstalled
          ? { exitCode: 0, stdout: '\tlibnspr4.so => /usr/lib/libnspr4.so\n', stderr: '' }
          : {
              exitCode: 0,
              stdout: '\tlibnspr4.so => not found\n\tlibnss3.so => not found\n',
              stderr: '',
            }
      }
      if (file === 'sudo' && args.includes('install-deps')) {
        depsInstalled = true
        return {
          exitCode: 0,
          stdout: 'Get:1 http://deb.debian.org bookworm InRelease\n'.repeat(200),
          stderr: '',
        }
      }
      return { exitCode: 0, stdout: '', stderr: '' }
    }

    const checkBefore = await checkHostPrerequisites(root, {
      deps: {
        platform: 'linux',
        uid: 1001,
        env: { PLAYWRIGHT_BROWSERS_PATH: cacheDir },
        runCommand,
        canRunPrivileged: async () => true,
      },
    })
    expect(checkBefore.ok).toBe(false)
    expect(checkBefore.results[0]?.status).toBe('missing')

    const fixed = await checkHostPrerequisites(root, {
      fix: true,
      deps: {
        platform: 'linux',
        uid: 1001,
        env: { PLAYWRIGHT_BROWSERS_PATH: cacheDir },
        runCommand,
        canRunPrivileged: async () => true,
      },
    })
    expect(fixed.ok).toBe(true)
    expect(fixed.results[0]?.status).toBe('fixed')
    expect(fixed.results[0]?.summary).toContain('browser binary and Linux OS shared libraries')
    expect(fixed.results[0]?.summary.length).toBeLessThan(200)
    expect(commands.some((c) => c.includes('install --only-shell chromium'))).toBe(true)
    expect(
      commands.some((c) => c.startsWith('sudo -n ') && c.includes('install-deps chromium')),
    ).toBe(true)
    const logText = readFileSync(fixed.results[0]!.logPath!, 'utf8')
    expect(logText).toContain('Get:1 http://deb.debian.org bookworm InRelease')
  })

  it('never runs sudo when passwordless elevation is unavailable and returns bounded needs-admin guidance', async () => {
    const cacheDir = mkdtempSync(join(tmpdir(), 'mlcl-pw-cache-'))
    tempDirs.push(cacheDir)
    const binDir = join(cacheDir, 'chromium_headless_shell-1248', 'chrome-headless-shell-linux64')
    mkdirSync(binDir, { recursive: true })
    writeFileSync(join(binDir, 'chrome-headless-shell'), 'fake-browser', 'utf8')

    const root = makeProject({
      'package.json': JSON.stringify({
        name: 'e2e-app',
        devDependencies: { '@playwright/test': '1.64.1' },
      }),
      'playwright.config.ts': 'export default {}\n',
    })

    const commands: string[] = []
    const res = await checkHostPrerequisites(root, {
      fix: true,
      deps: {
        platform: 'linux',
        uid: 1001,
        env: { PLAYWRIGHT_BROWSERS_PATH: cacheDir },
        canRunPrivileged: async () => false,
        runCommand: async (file, args) => {
          commands.push(`${file} ${args.join(' ')}`)
          if (file === 'ldd') {
            return { exitCode: 0, stdout: '\tlibnspr4.so => not found\n', stderr: '' }
          }
          return { exitCode: 0, stdout: '', stderr: '' }
        },
      },
    })

    expect(res.ok).toBe(false)
    expect(res.results[0]?.status).toBe('needs-admin')
    expect(res.results[0]?.fixCommand).toContain('tail -n 40')
    expect(commands.some((c) => c.startsWith('sudo'))).toBe(false)
  })
})
