// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { Config } from '@oclif/core'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  checkCliSelfUpgrade,
  CLI_SELF_UPGRADED_ENV,
  detectCliInstallMode,
  formatCliUpgradeNoticeLine,
} from '../../lib/cli-self-upgrade.js'
import { checkProjectUpgrades, type RegistryReleasesIndex } from '../../lib/project-upgrades.js'
import Check from '../check.js'
import Upgrade from '../upgrade.js'

const MLCL_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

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

describe('mlcl CLI self-upgrade', () => {
  let config: Config
  let tmp: string
  let projectDir: string
  let releasesFile: string
  const origCwd = process.cwd()
  const origCheckUpgrades = Upgrade.checkUpgrades
  const origCheckCliUpgrade = Upgrade.checkCliUpgrade
  const origRunGlobalCliUpgrade = Upgrade.runGlobalCliUpgrade
  const origReexecCli = Upgrade.reexecCli
  const origRunNpmInstall = Upgrade.runNpmInstall
  const origRunProjectCheck = Upgrade.runProjectCheck
  const origCheckCmdCliUpgrade = Check.checkCliUpgrade

  const RELEASES: RegistryReleasesIndex = {
    schemaVersion: 1,
    generatedFrom: '2026-12-12',
    cli: { mlcl: { latest: '2.3.1', date: '2026-12-12' } },
    packages: {
      '@molecule/app-routing': {
        latest: '1.6.0',
        date: '2026-12-12',
        releases: [
          { version: '1.6.0', date: '2026-12-12', kind: 'minor', summary: 'Add typed helper.' },
        ],
      },
    },
  }

  beforeAll(async () => {
    config = await Config.load({ root: MLCL_ROOT })
  })

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), 'mlcl-self-upgrade-'))
    projectDir = join(tmp, 'my-app')
    releasesFile = join(tmp, 'registry-releases.json')
    writeJson(releasesFile, RELEASES)

    writeJson(join(projectDir, 'package.json'), {
      name: 'my-app',
      private: true,
      devDependencies: {
        mlcl: '2.3.0',
      },
      dependencies: {
        '@molecule/app-routing': '1.6.0',
      },
    })

    process.env.MOLECULE_RELEASES_FILE = releasesFile
    delete process.env[CLI_SELF_UPGRADED_ENV]
    delete process.env.MOLECULE_UPGRADE_CHECK
    process.chdir(projectDir)

    Upgrade.checkUpgrades = (root, opts) =>
      checkProjectUpgrades(root, { ...opts, filePath: releasesFile, useBundledRegistry: false })
  })

  afterEach(() => {
    process.chdir(origCwd)
    delete process.env.MOLECULE_RELEASES_FILE
    delete process.env[CLI_SELF_UPGRADED_ENV]
    delete process.env.MOLECULE_UPGRADE_CHECK
    Upgrade.checkUpgrades = origCheckUpgrades
    Upgrade.checkCliUpgrade = origCheckCliUpgrade
    Upgrade.runGlobalCliUpgrade = origRunGlobalCliUpgrade
    Upgrade.reexecCli = origReexecCli
    Upgrade.runNpmInstall = origRunNpmInstall
    Upgrade.runProjectCheck = origRunProjectCheck
    Check.checkCliUpgrade = origCheckCmdCliUpgrade
    rmSync(tmp, { recursive: true, force: true })
  })

  it('detects dev, npx, local, and global install modes accurately', () => {
    const devDir = join(tmp, 'dev-cli')
    mkdirSync(join(devDir, '.git'), { recursive: true })
    expect(detectCliInstallMode(devDir, projectDir)).toBe('dev')

    const npxDir = join(tmp, '.npm', '_npx', 'abc123', 'node_modules', 'mlcl')
    mkdirSync(npxDir, { recursive: true })
    expect(detectCliInstallMode(npxDir, projectDir)).toBe('npx')

    const localDir = join(projectDir, 'node_modules', 'mlcl')
    mkdirSync(localDir, { recursive: true })
    expect(detectCliInstallMode(localDir, projectDir)).toBe('local')

    const globalDir = join(tmp, 'usr', 'lib', 'node_modules', 'mlcl')
    mkdirSync(globalDir, { recursive: true })
    expect(detectCliInstallMode(globalDir, projectDir)).toBe('global')
  })

  it('re-execs under npx mlcl@<latest> when running from an outdated _npx cache', async () => {
    Upgrade.checkCliUpgrade = (opts) =>
      checkCliSelfUpgrade({
        ...opts,
        currentVersion: '2.3.0',
        installMode: 'npx',
      })
    const reexecSpy = vi.fn(async () => ({ spawned: true, exitCode: 0 }))
    const installSpy = vi.fn(async () => {})
    Upgrade.reexecCli = reexecSpy
    Upgrade.runNpmInstall = installSpy

    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
    try {
      const { exitCode } = await runCommand(Upgrade, [], config)
      expect(exitCode).toBeNull()
      expect(reexecSpy).toHaveBeenCalledTimes(1)
      expect(reexecSpy).toHaveBeenCalledWith('npx', '2.3.1', [])
      // Parent exits immediately after delegating to the refreshed CLI
      expect(installSpy).not.toHaveBeenCalled()
    } finally {
      stderrSpy.mockRestore()
    }
  })

  it('upgrades global mlcl via npm install -g and re-execs, falling back gracefully on permission error', async () => {
    Upgrade.checkCliUpgrade = (opts) =>
      checkCliSelfUpgrade({
        ...opts,
        currentVersion: '2.3.0',
        installMode: 'global',
      })
    const globalSpy = vi.fn(async () => {})
    const reexecSpy = vi.fn(async () => ({ spawned: true, exitCode: 0 }))
    Upgrade.runGlobalCliUpgrade = globalSpy
    Upgrade.reexecCli = reexecSpy

    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
    try {
      const res = await runCommand(Upgrade, [], config)
      expect(res.exitCode).toBeNull()
      expect(globalSpy).toHaveBeenCalledWith('2.3.1')
      expect(reexecSpy).toHaveBeenCalledWith('global', '2.3.1', [])

      // Permission error falls back non-fatally and still updates project pin
      globalSpy.mockRejectedValueOnce(new Error('EACCES: permission denied'))
      const installSpy = vi.fn(async () => {})
      const checkSpy = vi.fn(async () => ({ ok: true, report: 'ok', results: [] }))
      Upgrade.runNpmInstall = installSpy
      Upgrade.runProjectCheck = checkSpy

      const fallback = await runCommand(Upgrade, ['--json'], config)
      expect(fallback.exitCode).toBeNull()
      const parsed = JSON.parse(fallback.stdout)
      expect(parsed.cli.warning).toContain('npm install -g mlcl@2.3.1')
      expect(installSpy).toHaveBeenCalledWith(projectDir)
      const pkg = JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf8'))
      expect(pkg.devDependencies.mlcl).toBe('2.3.1')
    } finally {
      stderrSpy.mockRestore()
    }
  })

  it('updates a project-local mlcl pin even when all @molecule/* packages are already current, and respects --no-self', async () => {
    Upgrade.checkCliUpgrade = (opts) =>
      checkCliSelfUpgrade({
        ...opts,
        currentVersion: '2.3.0',
        installMode: 'local',
      })
    const installSpy = vi.fn(async () => {})
    const checkSpy = vi.fn(async () => ({ ok: true, report: 'ok', results: [] }))
    Upgrade.runNpmInstall = installSpy
    Upgrade.runProjectCheck = checkSpy

    // --no-self skips CLI upgrade completely
    const noSelf = await runCommand(Upgrade, ['--no-self', '--json'], config)
    expect(noSelf.exitCode).toBeNull()
    expect(JSON.parse(noSelf.stdout).cli).toBeUndefined()
    expect(installSpy).not.toHaveBeenCalled()

    // Normal upgrade updates the project's devDependencies.mlcl exact pin
    const res = await runCommand(Upgrade, [], config)
    expect(res.exitCode).toBeNull()
    expect(installSpy).toHaveBeenCalledWith(projectDir)
    expect(checkSpy).toHaveBeenCalledWith(projectDir, {
      steps: ['typecheck', 'lint', 'build', 'unit'],
    })
    const pkg = JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf8'))
    expect(pkg.devDependencies.mlcl).toBe('2.3.1')
  })

  it('mlcl check displays a non-blocking CLI update notice when registry-releases.json advertises a newer mlcl', async () => {
    writeJson(join(projectDir, 'package.json'), {
      name: 'my-app',
      private: true,
      scripts: { typecheck: 'node -e "process.exit(0)"' },
      dependencies: { '@molecule/app-routing': '1.6.0' },
    })

    Check.checkCliUpgrade = (opts) =>
      checkCliSelfUpgrade({
        ...opts,
        currentVersion: '2.3.0',
        installMode: 'npx',
      })

    const res = await runCommand(Check, ['--steps', 'typecheck'], config)
    expect(res.exitCode).toBeNull()
    expect(res.stdout).toContain(
      'mlcl CLI update available: 2.3.0 -> 2.3.1 — run npx --yes mlcl@latest upgrade',
    )

    const jsonRes = await runCommand(Check, ['--steps', 'typecheck', '--json'], config)
    const parsed = JSON.parse(jsonRes.stdout)
    expect(parsed.cliUpgrade).toEqual({
      name: 'mlcl',
      current: '2.3.0',
      latest: '2.3.1',
      bump: 'patch',
    })

    // Dev checkout produces no passive CLI notice
    expect(
      formatCliUpgradeNoticeLine({
        name: 'mlcl',
        current: '2.3.0',
        latest: '2.3.1',
        updateAvailable: true,
        bump: 'patch',
        installMode: 'dev',
        pinLocations: [],
      }),
    ).toBeNull()
  })
})
