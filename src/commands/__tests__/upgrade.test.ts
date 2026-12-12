// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { Config } from '@oclif/core'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { checkProjectUpgrades, type RegistryReleasesIndex } from '../../lib/project-upgrades.js'
import Check from '../check.js'
import Upgrade from '../upgrade.js'

const MLCL_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

const RELEASES: RegistryReleasesIndex = {
  schemaVersion: 1,
  generatedFrom: '2026-12-11',
  packages: {
    '@molecule/api-emails-inbound-mailgun': {
      latest: '1.0.6',
      date: '2026-12-11',
      releases: [
        {
          version: '1.0.6',
          date: '2026-12-11',
          kind: 'patch',
          summary: 'Enforce constant-time HMAC signature verification.',
          security: true,
          bugfix: true,
        },
      ],
    },
    '@molecule/app-routing': {
      latest: '1.6.0',
      date: '2026-12-10',
      releases: [
        {
          version: '1.6.0',
          date: '2026-12-10',
          kind: 'minor',
          summary: 'Add typed route search params helper.',
        },
      ],
    },
    '@molecule/app-ui': {
      latest: '2.0.0',
      date: '2026-12-09',
      releases: [
        {
          version: '2.0.0',
          date: '2026-12-09',
          kind: 'major',
          summary: 'Revamp class map token contract.',
        },
      ],
    },
  },
}

function writeJson(filePath: string, data: unknown): void {
  mkdirSync(dirname(filePath), { recursive: true })
  writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
}

async function runCommand(
  commandClass: typeof Upgrade | typeof Check,
  argv: string[],
  config: Config,
): Promise<{ stdout: string; exitCode: number | null }> {
  const lines: string[] = []
  const cmd = new commandClass(argv, config)
  cmd.log = (msg = '') => {
    lines.push(String(msg))
  }
  let exitCode: number | null = null
  try {
    await cmd.run()
  } catch (error) {
    const code = (error as { oclif?: { exit?: number } })?.oclif?.exit
    if (typeof code === 'number') exitCode = code
    else throw error
  }
  return { stdout: lines.join('\n'), exitCode }
}

describe('mlcl upgrade command & mlcl check upgrade notice', () => {
  let config: Config
  let tmp: string
  let projectDir: string
  let releasesFile: string
  const origCwd = process.cwd()
  const origCheckUpgrades = Upgrade.checkUpgrades
  const origRunNpmInstall = Upgrade.runNpmInstall
  const origRunProjectCheck = Upgrade.runProjectCheck

  beforeAll(async () => {
    config = await Config.load({ root: MLCL_ROOT })
  })

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), 'mlcl-upgrade-cmd-'))
    projectDir = join(tmp, 'my-app')
    releasesFile = join(tmp, 'registry-releases.json')
    writeJson(releasesFile, RELEASES)

    writeJson(join(projectDir, 'package.json'), {
      name: 'my-app',
      private: true,
      workspaces: ['api', 'app'],
    })
    writeJson(join(projectDir, 'api', 'package.json'), {
      name: 'my-app-api',
      dependencies: {
        '@molecule/api-emails-inbound-mailgun': '1.0.5',
      },
    })
    writeJson(join(projectDir, 'app', 'package.json'), {
      name: 'my-app-app',
      dependencies: {
        '@molecule/app-routing': '1.5.0',
        '@molecule/app-ui': '1.19.0',
      },
    })

    process.env.MOLECULE_RELEASES_FILE = releasesFile
    process.chdir(projectDir)
    Upgrade.checkUpgrades = (root, opts) =>
      checkProjectUpgrades(root, { ...opts, filePath: releasesFile, useBundledRegistry: false })
  })

  afterEach(() => {
    process.chdir(origCwd)
    delete process.env.MOLECULE_RELEASES_FILE
    delete process.env.MOLECULE_UPGRADE_CHECK
    Upgrade.checkUpgrades = origCheckUpgrades
    Upgrade.runNpmInstall = origRunNpmInstall
    Upgrade.runProjectCheck = origRunProjectCheck
    rmSync(tmp, { recursive: true, force: true })
  })

  it('--dry-run --json lists patch+minor upgrades, holds back major, and touches no files', async () => {
    const installSpy = vi.fn()
    const checkSpy = vi.fn()
    Upgrade.runNpmInstall = installSpy
    Upgrade.runProjectCheck = checkSpy

    const { stdout, exitCode } = await runCommand(Upgrade, ['--dry-run', '--json'], config)
    expect(exitCode).toBeNull()
    const parsed = JSON.parse(stdout)
    expect(parsed.dryRun).toBe(true)
    expect(parsed.scope).toBe('minor')
    expect(parsed.upgrades.map((u: { name: string }) => u.name)).toEqual([
      '@molecule/api-emails-inbound-mailgun',
      '@molecule/app-routing',
    ])
    expect(parsed.heldBack.map((u: { name: string }) => u.name)).toEqual(['@molecule/app-ui'])
    expect(parsed.upgrades[0].changes[0].summary).toContain('HMAC')
    expect(installSpy).not.toHaveBeenCalled()
    expect(checkSpy).not.toHaveBeenCalled()

    // Files untouched
    const apiPkg = JSON.parse(readFileSync(join(projectDir, 'api', 'package.json'), 'utf8'))
    expect(apiPkg.dependencies['@molecule/api-emails-inbound-mailgun']).toBe('1.0.5')
  })

  it('--patch writes exact pins, installs once at workspace root, and runs mlcl check', async () => {
    const installSpy = vi.fn(async () => {})
    const checkSpy = vi.fn(async () => ({
      ok: true,
      report: 'typecheck passed',
      results: [
        {
          kind: 'typecheck' as const,
          name: 'typecheck',
          status: 'passed' as const,
          durationMs: 10,
          errors: [],
          errorTotal: 0,
          logPath: '',
        },
      ],
    }))
    Upgrade.runNpmInstall = installSpy
    Upgrade.runProjectCheck = checkSpy

    const { stdout, exitCode } = await runCommand(Upgrade, ['--patch'], config)
    expect(exitCode).toBeNull()
    expect(stdout).toContain('@molecule/api-emails-inbound-mailgun')
    expect(stdout).toContain('1.0.5 ->')
    expect(stdout).toContain('1.0.6')
    expect(stdout).toContain('Enforce constant-time HMAC signature verification.')
    expect(stdout).toContain('Held back (1 minor, 1 major)')

    // Exact pin written only for patch package
    const apiPkg = JSON.parse(readFileSync(join(projectDir, 'api', 'package.json'), 'utf8'))
    const appPkg = JSON.parse(readFileSync(join(projectDir, 'app', 'package.json'), 'utf8'))
    expect(apiPkg.dependencies['@molecule/api-emails-inbound-mailgun']).toBe('1.0.6')
    expect(appPkg.dependencies['@molecule/app-routing']).toBe('1.5.0')
    expect(appPkg.dependencies['@molecule/app-ui']).toBe('1.19.0')

    // Installed once at workspace root, then checked with unit tests included
    expect(installSpy).toHaveBeenCalledTimes(1)
    expect(installSpy).toHaveBeenCalledWith(projectDir)
    expect(checkSpy).toHaveBeenCalledTimes(1)
    expect(checkSpy).toHaveBeenCalledWith(projectDir, {
      steps: ['typecheck', 'lint', 'build', 'unit'],
    })
  })

  it('upgrades nested sub-projects, installs and checks each root with unit tests, and dedupes batch notes in text output', async () => {
    const sharedSummary =
      'Guard keyboard handlers against modified shortcuts and clean up listeners across app packages.'
    const sharedReleases: RegistryReleasesIndex = {
      schemaVersion: 1,
      generatedFrom: '2026-12-11',
      packages: {
        '@molecule/app-routing': {
          latest: '1.6.0',
          date: '2026-12-11',
          releases: [
            { version: '1.6.0', date: '2026-12-11', kind: 'minor', summary: sharedSummary },
          ],
        },
        '@molecule/app-i18n': {
          latest: '1.4.2',
          date: '2026-12-11',
          releases: [
            {
              version: '1.4.2',
              date: '2026-12-11',
              kind: 'patch',
              summary: sharedSummary,
              bugfix: true,
            },
          ],
        },
      },
    }
    writeJson(releasesFile, sharedReleases)
    writeJson(join(projectDir, 'app', 'package.json'), {
      name: 'my-app-app',
      dependencies: {
        '@molecule/app-i18n': '1.4.1',
        '@molecule/app-routing': '1.5.0',
      },
    })
    const nestedSite = join(projectDir, 'sites', 'www')
    writeJson(join(nestedSite, 'package.json'), {
      name: 'my-app-www',
      dependencies: {
        '@molecule/app-routing': '1.5.0',
      },
    })

    // Dry-run human output prints the shared note once and references the first package on duplicates
    const dryRun = await runCommand(Upgrade, ['--dry-run'], config)
    expect(dryRun.exitCode).toBeNull()
    expect(dryRun.stdout.split(sharedSummary)).toHaveLength(2)
    expect(dryRun.stdout).toContain('(same release note as @molecule/app-i18n)')
    expect(dryRun.stdout).toContain('sites/www/package.json')

    // --json preserves the full summary on every package
    const dryJson = await runCommand(Upgrade, ['--dry-run', '--json'], config)
    const parsedDry = JSON.parse(dryJson.stdout)
    expect(parsedDry.upgrades).toHaveLength(2)
    expect(parsedDry.upgrades[0].changes[0].summary).toBe(sharedSummary)
    expect(parsedDry.upgrades[1].changes[0].summary).toBe(sharedSummary)

    // Real upgrade installs and runs check (including unit tests) for BOTH root and sites/www
    const installSpy = vi.fn(async () => {})
    const checkSpy = vi.fn(async () => ({
      ok: true,
      report: 'all passed',
      results: [],
    }))
    Upgrade.runNpmInstall = installSpy
    Upgrade.runProjectCheck = checkSpy

    const applied = await runCommand(Upgrade, [], config)
    expect(applied.exitCode).toBeNull()
    expect(installSpy.mock.calls.map((c) => c[0])).toEqual([projectDir, nestedSite])
    expect(checkSpy.mock.calls).toEqual([
      [projectDir, { steps: ['typecheck', 'lint', 'build', 'unit'] }],
      [nestedSite, { steps: ['typecheck', 'lint', 'build', 'unit'] }],
    ])
    const wwwPkg = JSON.parse(readFileSync(join(nestedSite, 'package.json'), 'utf8'))
    expect(wwwPkg.dependencies['@molecule/app-routing']).toBe('1.6.0')
  })

  it('--all applies major upgrades too and exits 1 if post-upgrade check fails', async () => {
    Upgrade.runNpmInstall = vi.fn(async () => {})
    Upgrade.runProjectCheck = vi.fn(async () => ({
      ok: false,
      report: 'typecheck failed',
      results: [
        {
          kind: 'typecheck' as const,
          name: 'typecheck',
          status: 'failed' as const,
          durationMs: 10,
          errors: ['TS2322'],
          errorTotal: 1,
          logPath: '',
        },
      ],
    }))

    const { stdout, exitCode } = await runCommand(Upgrade, ['--all', '--json'], config)
    expect(exitCode).toBe(1)
    const parsed = JSON.parse(stdout)
    expect(parsed.upgrades).toHaveLength(3)
    expect(parsed.heldBack).toHaveLength(0)
    expect(parsed.check.ok).toBe(false)

    const appPkg = JSON.parse(readFileSync(join(projectDir, 'app', 'package.json'), 'utf8'))
    expect(appPkg.dependencies['@molecule/app-ui']).toBe('2.0.0')
  })

  it('mlcl check appends a non-blocking upgrade notice without affecting exit status', async () => {
    // Give the test project a fast no-op script so check completes cleanly in milliseconds
    writeJson(join(projectDir, 'package.json'), {
      name: 'my-app',
      private: true,
      workspaces: ['api', 'app'],
      scripts: { typecheck: 'node -e "process.exit(0)"' },
    })

    const { stdout, exitCode } = await runCommand(Check, ['--steps', 'typecheck'], config)
    expect(exitCode).toBeNull()
    expect(stdout).toContain('@molecule/* packages have bug/security fixes available')
    expect(stdout).toContain('upgrade')

    const jsonRes = await runCommand(Check, ['--steps', 'typecheck', '--json'], config)
    expect(jsonRes.exitCode).toBeNull()
    const payload = JSON.parse(jsonRes.stdout)
    expect(payload.ok).toBe(true)
    expect(payload.upgrades).toBeDefined()
    expect(payload.upgrades.security).toBe(1)
    expect(
      payload.upgrades.packages.some(
        (p: { name: string }) => p.name === '@molecule/api-emails-inbound-mailgun',
      ),
    ).toBe(true)

    // Opt-out silences passive check notice
    process.env.MOLECULE_UPGRADE_CHECK = '0'
    const optOut = await runCommand(Check, ['--steps', 'typecheck', '--json'], config)
    expect(JSON.parse(optOut.stdout).upgrades).toBeUndefined()
  })
})
