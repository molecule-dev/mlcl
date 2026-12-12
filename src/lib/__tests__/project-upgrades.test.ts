// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  applyProjectUpgrades,
  checkProjectUpgrades,
  classifyBump,
  discoverProjectManifests,
  discoverProjectMoleculeDeps,
  formatMcpUpgradeHint,
  formatUpgradeNoticeLine,
  isBumpIncluded,
  loadReleasesIndex,
  type RegistryReleasesIndex,
  RELEASES_CACHE_TTL_MS,
} from '../project-upgrades.js'

const createdDirs: string[] = []

function makeTempDir(prefix = 'mlcl-project-upgrades-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  createdDirs.push(dir)
  return dir
}

function writeJson(filePath: string, data: unknown, indent = 2): void {
  mkdirSync(join(filePath, '..'), { recursive: true })
  writeFileSync(filePath, `${JSON.stringify(data, null, indent)}\n`, 'utf8')
}

const SAMPLE_INDEX: RegistryReleasesIndex = {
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
        {
          version: '1.0.5',
          date: '2026-11-08',
          kind: 'patch',
          summary: 'Align generated API documentation.',
        },
      ],
    },
    '@molecule/api-two-factor-otplib': {
      latest: '1.0.5',
      date: '2026-12-10',
      releases: [
        {
          version: '1.0.5',
          date: '2026-12-10',
          kind: 'patch',
          summary: 'Accept legacy 80-bit TOTP secrets when verifying codes.',
          bugfix: true,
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
          summary: 'Streamline class map tokens.',
        },
      ],
    },
    '@molecule/app-routing': {
      latest: '1.6.0',
      date: '2026-12-08',
      releases: [
        {
          version: '1.6.0',
          date: '2026-12-08',
          kind: 'minor',
          summary: 'Add typed route search params helper.',
        },
      ],
    },
  },
}

afterEach(() => {
  delete process.env.MOLECULE_UPGRADE_CHECK
  delete process.env.MOLECULE_RELEASES_FILE
  delete process.env.MOLECULE_RELEASES_URL
  delete process.env.MLCL_RELEASES_CACHE_FILE
  for (const dir of createdDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('project-upgrades', () => {
  it('classifies semver bump tiers and scope inclusion accurately', () => {
    expect(classifyBump('1.0.4', '1.0.5')).toBe('patch')
    expect(classifyBump('1.0.4', '1.2.0')).toBe('minor')
    expect(classifyBump('1.9.9', '2.0.0')).toBe('major')

    expect(isBumpIncluded('patch', 'patch')).toBe(true)
    expect(isBumpIncluded('minor', 'patch')).toBe(false)
    expect(isBumpIncluded('minor', 'minor')).toBe(true)
    expect(isBumpIncluded('major', 'minor')).toBe(false)
    expect(isBumpIncluded('major', 'all')).toBe(true)
  })

  it('discovers root, api, app, and globbed workspace manifests while skipping non-semver pins', () => {
    const root = makeTempDir()
    writeJson(join(root, 'package.json'), {
      name: 'demo',
      workspaces: ['api', 'app', 'sites/*'],
      devDependencies: { '@molecule/eslint-config': '2.0.0' },
    })
    writeJson(join(root, 'api', 'package.json'), {
      dependencies: {
        '@molecule/api-two-factor-otplib': '1.0.4',
        '@molecule/api-local': 'workspace:*',
        express: '5.3.0',
      },
    })
    writeJson(join(root, 'app', 'package.json'), {
      dependencies: { '@molecule/app-ui': '1.19.0' },
    })
    writeJson(join(root, 'sites', 'blog', 'package.json'), {
      dependencies: { '@molecule/app-routing': '1.5.0' },
    })

    const manifests = discoverProjectManifests(root)
    expect(manifests).toHaveLength(4)

    const { deps } = discoverProjectMoleculeDeps(root)
    expect([...deps.keys()].sort()).toEqual([
      '@molecule/api-two-factor-otplib',
      '@molecule/app-routing',
      '@molecule/app-ui',
      '@molecule/eslint-config',
    ])
    expect(deps.has('@molecule/api-local')).toBe(false)
  })

  it('returns immediately with zero fetches when a project has no @molecule/* dependencies', async () => {
    const root = makeTempDir()
    writeJson(join(root, 'package.json'), { name: 'plain', dependencies: { express: '5.0.0' } })
    const fetchSpy = vi.fn()

    const report = await checkProjectUpgrades(root, {
      fetchImpl: fetchSpy as unknown as typeof fetch,
      useBundledRegistry: false,
    })

    expect(report.installedCount).toBe(0)
    expect(report.upgrades).toEqual([])
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('uses the 24h disk cache, refreshes after TTL, and falls back to stale cache when offline', async () => {
    const cacheDir = makeTempDir('mlcl-cache-')
    const cachePath = join(cacheDir, 'releases-cache.json')
    const url = 'https://www.molecule.dev/registry-releases.json'
    let now = 1_700_000_000_000

    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => SAMPLE_INDEX,
    }))

    // 1. Cold fetch populates cache
    const first = await loadReleasesIndex({
      url,
      cachePath,
      now: () => now,
      fetchImpl: fetchMock as unknown as typeof fetch,
    })
    expect(first.source).toBe('remote')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // 2. Warm hit within 24h avoids network
    now += 60_000
    const second = await loadReleasesIndex({
      url,
      cachePath,
      now: () => now,
      fetchImpl: fetchMock as unknown as typeof fetch,
    })
    expect(second.source).toBe('cache')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // 3. Past TTL while offline falls back cleanly to stale cache
    now += RELEASES_CACHE_TTL_MS + 1_000
    const failingFetch = vi.fn(async () => {
      throw new Error('ECONNREFUSED')
    })
    const third = await loadReleasesIndex({
      url,
      cachePath,
      now: () => now,
      fetchImpl: failingFetch as unknown as typeof fetch,
    })
    expect(third.source).toBe('cache')
    expect(third.index?.packages['@molecule/api-two-factor-otplib']?.latest).toBe('1.0.5')
  })

  it('orders security -> bugfix -> patch -> minor -> major, respects scopes, and applies exact pins', async () => {
    const root = makeTempDir()
    const indexPath = join(root, 'releases.json')
    writeJson(indexPath, SAMPLE_INDEX)

    writeJson(join(root, 'api', 'package.json'), {
      dependencies: {
        '@molecule/api-emails-inbound-mailgun': '1.0.4',
        '@molecule/api-two-factor-otplib': '1.0.4',
      },
    })
    writeJson(join(root, 'app', 'package.json'), {
      dependencies: {
        '@molecule/app-ui': '1.19.0',
        '@molecule/app-routing': '1.5.0',
      },
    })

    const all = await checkProjectUpgrades(root, {
      filePath: indexPath,
      useBundledRegistry: false,
      scope: 'all',
    })
    expect(all.source).toBe('file')
    expect(all.upgrades.map((u) => u.name)).toEqual([
      '@molecule/api-emails-inbound-mailgun',
      '@molecule/api-two-factor-otplib',
      '@molecule/app-routing',
      '@molecule/app-ui',
    ])
    expect(all.securityCount).toBe(1)
    expect(all.bugfixCount).toBe(2)
    expect(all.majorCount).toBe(1)
    expect(all.minorCount).toBe(1)
    expect(all.patchCount).toBe(2)

    // Passive notice + MCP hint formatting
    const notice = formatUpgradeNoticeLine(all, 'npx mlcl')
    expect(notice).toBe(
      '4 @molecule/* packages have bug/security fixes available (1 security, 1 bugfix) — run npx mlcl upgrade',
    )
    const hint = formatMcpUpgradeHint(all, 'npx mlcl')
    expect(hint).toContain('@molecule/api-emails-inbound-mailgun 1.0.4 -> 1.0.6 [security]')
    expect(hint).toContain('@molecule/api-two-factor-otplib 1.0.4 -> 1.0.5 [bugfix]')
    expect(hint).not.toContain('@molecule/app-routing') // non-bugfix minor excluded from passive hint
    expect(hint).not.toContain('@molecule/app-ui') // non-bugfix major excluded from passive hint

    // Default minor scope excludes major bump
    const minorOnly = await checkProjectUpgrades(root, {
      filePath: indexPath,
      useBundledRegistry: false,
      scope: 'minor',
    })
    expect(minorOnly.upgrades.map((u) => u.name)).not.toContain('@molecule/app-ui')

    // Apply writes exact pins (no ^ or ~)
    const applied = applyProjectUpgrades(minorOnly.upgrades)
    expect(applied).toHaveLength(2)
    const apiPkg = JSON.parse(readFileSync(join(root, 'api', 'package.json'), 'utf8'))
    const appPkg = JSON.parse(readFileSync(join(root, 'app', 'package.json'), 'utf8'))
    expect(apiPkg.dependencies['@molecule/api-emails-inbound-mailgun']).toBe('1.0.6')
    expect(apiPkg.dependencies['@molecule/api-two-factor-otplib']).toBe('1.0.5')
    expect(appPkg.dependencies['@molecule/app-routing']).toBe('1.6.0')
    expect(appPkg.dependencies['@molecule/app-ui']).toBe('1.19.0') // held back major
  })

  it('honors MOLECULE_UPGRADE_CHECK=0 for passive checks', async () => {
    const root = makeTempDir()
    const indexPath = join(root, 'releases.json')
    writeJson(indexPath, SAMPLE_INDEX)
    writeJson(join(root, 'api', 'package.json'), {
      dependencies: { '@molecule/api-two-factor-otplib': '1.0.4' },
    })
    process.env.MOLECULE_UPGRADE_CHECK = '0'

    const passive = await checkProjectUpgrades(root, {
      filePath: indexPath,
      useBundledRegistry: false,
      passive: true,
    })
    expect(passive.upgrades).toEqual([])
  })

  it('discovers standalone nested Molecule sub-projects not listed in root workspaces', () => {
    const root = makeTempDir()
    writeJson(join(root, 'package.json'), {
      name: 'monorepo',
      private: true,
      workspaces: ['api', 'app'],
    })
    writeJson(join(root, 'api', 'package.json'), {
      dependencies: { '@molecule/api-two-factor-otplib': '1.0.4' },
    })
    writeJson(join(root, 'app', 'package.json'), {
      dependencies: { '@molecule/app-ui': '1.19.0' },
    })
    // Standalone nested sites NOT listed in root workspaces
    writeJson(join(root, 'sites', 'www', 'package.json'), {
      name: 'www',
      dependencies: { '@molecule/app-routing': '1.5.0' },
    })
    writeJson(join(root, 'sites', 'status', 'package.json'), {
      name: 'status',
      workspaces: ['api', 'app'],
    })
    writeJson(join(root, 'sites', 'status', 'api', 'package.json'), {
      dependencies: { '@molecule/api-emails-inbound-mailgun': '1.0.5' },
    })
    writeJson(join(root, 'sites', 'status', 'app', 'package.json'), {
      dependencies: { '@molecule/app-routing': '1.5.0' },
    })
    // Non-Molecule nested dir and ignored dirs must NOT be picked up
    writeJson(join(root, 'tools', 'helper', 'package.json'), {
      dependencies: { chalk: '5.0.0' },
    })
    writeJson(join(root, 'fixtures', 'sample', 'package.json'), {
      dependencies: { '@molecule/app-ui': '1.0.0' },
    })

    const { manifests, deps } = discoverProjectMoleculeDeps(root)
    expect(manifests).toContain(join(root, 'sites', 'www', 'package.json'))
    expect(manifests).toContain(join(root, 'sites', 'status', 'api', 'package.json'))
    expect(manifests).toContain(join(root, 'sites', 'status', 'app', 'package.json'))
    expect(manifests).not.toContain(join(root, 'tools', 'helper', 'package.json'))
    expect(manifests).not.toContain(join(root, 'fixtures', 'sample', 'package.json'))
    expect(deps.get('@molecule/app-routing')).toHaveLength(2)
    expect(deps.get('@molecule/api-emails-inbound-mailgun')).toHaveLength(1)
  })
})
