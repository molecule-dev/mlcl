/**
 * `resolveTransitivePeers` holds back a transitive PROVIDER peer whose core
 * the selection already provides. `@molecule/api-bonds-default-express`
 * peers on every default provider it re-exports, so a selection that chose
 * SQLite also gained Postgres — and the scaffold then wired BOTH database
 * bonds, the last setup call winning the pool while the platform's env still
 * advertised a Postgres `DATABASE_URL` (X0 run xr-molecule-flash-m23: the
 * agent spent ~3 of its 25 minutes deciding which database was real). Runs
 * against the real registry.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

import { resolveDefaultProviders, resolveTransitivePeers } from '../features.js'
import { planInjection, resolveDefaultProvidersFromPlans } from '../injector.js'
import { missingMoleculePeers } from '../peer-closure.js'
import {
  findRegistryPackage,
  getRawRegistry,
  loadRegistry,
  serializeRegistry,
} from '../registry.js'

const registry = loadRegistry()

describe('resolveTransitivePeers and duplicate providers', () => {
  it('adds no second database provider to a selection that already has one', () => {
    const peers = resolveTransitivePeers(
      ['@molecule/api-bonds-default-express', '@molecule/api-database-sqlite'],
      registry,
    )
    expect(peers).not.toContain('@molecule/api-database-postgresql')
  })

  it('dedups the same overlap for search and uploads', () => {
    const peers = resolveTransitivePeers(
      [
        '@molecule/api-bonds-default-express',
        '@molecule/api-search-meilisearch',
        '@molecule/api-uploads-s3',
      ],
      registry,
    )
    expect(peers).not.toContain('@molecule/api-search-postgres')
    expect(peers).not.toContain('@molecule/api-uploads-filesystem')
  })

  it('still adds a provider peer when the core has no provider yet', () => {
    const peers = resolveTransitivePeers(['@molecule/api-bonds-default-express'], registry)
    // The aggregate's own default database — nothing else provides the core.
    expect(peers).toContain('@molecule/api-database-postgresql')
  })

  it('keeps framework bindings flowing (they implement a core but are not bonds)', () => {
    const peers = resolveTransitivePeers(['@molecule/app-achievement-card-react'], registry)
    expect(peers).toContain('@molecule/app-ui-react')
  })

  it('waits for a source-declared peer to reach the installable catalog', async () => {
    const entry = '@molecule/app-achievement-card-react'
    const peer = '@molecule/app-ui-react'
    const current = getRawRegistry()
    const { [peer]: unpublished, ...packages } = current.packages
    const dir = await mkdtemp(join(tmpdir(), 'mlcl-pending-peer-'))
    const path = join(dir, 'registry.json')
    try {
      await writeFile(
        path,
        serializeRegistry({
          ...current,
          packages,
          pendingPackages: { ...current.pendingPackages, [peer]: unpublished },
        }),
      )
      vi.stubEnv('MLCL_REGISTRY_PATH', path)
      const installable = loadRegistry()
      const peers = resolveTransitivePeers([entry], installable)
      expect(peers).not.toContain(peer)
      expect(peers).toContain('@molecule/app-ui')
      const missing = missingMoleculePeers(
        [entry],
        new Map(installable.map((pkg) => [pkg.name, pkg])),
      )
      expect(missing).not.toContain(peer)
      expect(missing).toContain('@molecule/app-ui')
    } finally {
      vi.unstubAllEnvs()
      await rm(dir, { recursive: true, force: true })
    }
  })

  it.each(['fastify', 'nestjs'] as const)(
    'does not add Express middleware defaults when %s runtime selects pending middleware providers',
    (runtime) => {
      const profile = getRawRegistry().apiRuntimes?.[runtime]
      expect(profile).toBeDefined()
      const selected = [...profile!.packages]
      const transitive = resolveTransitivePeers(selected, registry)
      const withPeers = [...selected, ...transitive]
      const defaults = resolveDefaultProviders(withPeers, registry)
      const missing = missingMoleculePeers(
        [...withPeers, ...defaults],
        new Map(registry.map((pkg) => [pkg.name, pkg])),
      )
      const combined = [...transitive, ...defaults, ...missing]
      expect(combined).not.toContain('@molecule/api-middleware-body-parser-express')
      expect(combined).not.toContain('@molecule/api-middleware-cookie-parser-express')
      expect(combined).not.toContain('@molecule/api-middleware-cors-express')
      expect(combined).toContain('@molecule/api-middleware-body-parser')
      expect(combined).toContain('@molecule/api-middleware-cookie-parser')
      expect(combined).toContain('@molecule/api-middleware-cors')
    },
  )

  it.each(['fastify', 'nestjs'] as const)(
    'looks up pending %s middleware metadata for bondWiring:none and suppresses Express defaults during inject',
    async (runtime) => {
      const bodyParserPkg = `@molecule/api-middleware-body-parser-${runtime}`
      const entry = findRegistryPackage(bodyParserPkg)
      expect(entry?.molecule?.implements).toBe('@molecule/api-middleware-body-parser')
      expect(entry?.molecule?.bondWiring).toEqual({ type: 'none', bondCategory: 'body-parser' })

      const dir = await mkdtemp(join(tmpdir(), `mlcl-pending-inject-${runtime}-`))
      try {
        const nm = join(dir, 'node_modules', '@molecule', `api-middleware-body-parser-${runtime}`)
        await writeFile(
          join(dir, 'package.json'),
          JSON.stringify({
            name: 'pending-inject-test',
            dependencies: {
              '@molecule/api-middleware-body-parser': '1.2.0',
              [bodyParserPkg]: '1.1.0',
            },
          }),
        )
        const { mkdir } = await import('node:fs/promises')
        await mkdir(nm, { recursive: true })
        await writeFile(
          join(nm, 'package.json'),
          JSON.stringify({
            name: bodyParserPkg,
            version: '1.1.0',
            peerDependencies: { '@molecule/api-middleware-body-parser': '^1.2.0' },
          }),
        )
        const plan = await planInjection(bodyParserPkg, dir)
        expect(plan.conflicts).toEqual([])
        expect(plan.files).toEqual([])
        expect(plan.bondSetup).toBeNull()

        const added = await resolveDefaultProvidersFromPlans(
          [plan],
          [bodyParserPkg, '@molecule/api-middleware-body-parser'],
          dir,
          [bodyParserPkg, '@molecule/api-middleware-body-parser'],
        )
        expect(added).not.toContain('@molecule/api-middleware-body-parser-express')
      } finally {
        await rm(dir, { recursive: true, force: true })
      }
    },
  )
})
