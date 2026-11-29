import { describe, expect, it } from 'vitest'

import { declareInjectedThirdParty } from '../injected-third-party.js'

describe('declareInjectedThirdParty', () => {
  it('declares third-party dependencies and peers for wired @molecule packages at exact pins', () => {
    const manifest: {
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    } = {
      dependencies: {
        '@molecule/api-database-sqlite': '1.4.4',
        '@molecule/api-jwt-jsonwebtoken': '1.0.5',
      },
      devDependencies: {},
    }

    declareInjectedThirdParty(manifest, [
      '@molecule/api-database-sqlite',
      '@molecule/api-jwt-jsonwebtoken',
    ])

    expect(manifest.dependencies['better-sqlite3']).toMatch(/^\d+\.\d+\.\d+/)
    expect(manifest.dependencies['jsonwebtoken']).toMatch(/^\d+\.\d+\.\d+/)
  })

  it('respects excludedPeers so bundler-aliased framework peers are not pre-declared', () => {
    const manifest: {
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    } = {
      dependencies: {
        '@molecule/api-resource-article': '1.5.0',
      },
      devDependencies: {},
    }

    declareInjectedThirdParty(manifest, ['@molecule/api-resource-article'], ['express'])

    expect(manifest.dependencies['express']).toBeUndefined()
    expect(manifest.dependencies['zod']).toBeDefined()
  })
})
