import { describe, expect, it } from 'vitest'

import { declareInjectedThirdParty } from '../injected-third-party.js'

describe('declareInjectedThirdParty', () => {
  it('declares required third-party peers for wired @molecule packages without hoisting internal dependencies', () => {
    const manifest: {
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    } = {
      dependencies: {
        '@molecule/api-database-sqlite': '1.4.4',
        '@molecule/api-jwt-jsonwebtoken': '1.0.5',
        '@molecule/api-resource-article': '1.5.0',
      },
      devDependencies: {},
    }

    declareInjectedThirdParty(manifest, [
      '@molecule/api-database-sqlite',
      '@molecule/api-jwt-jsonwebtoken',
      '@molecule/api-resource-article',
    ])

    // Required third-party peers ARE declared at the registry's current safe exact pin
    // (never downgraded to an old `^4.0.0` -> `4.0.0` peer floor).
    expect(manifest.dependencies['express']).toMatch(/^5\.\d+\.\d+$/)
    expect(manifest.dependencies['express']).not.toBe('5.0.0')
    expect(manifest.dependencies['zod']).toMatch(/^4\.\d+\.\d+$/)
    expect(manifest.dependencies['zod']).not.toBe('4.0.0')
    // Internal dependencies (already installed transitively by npm) are NOT hoisted.
    expect(manifest.dependencies['better-sqlite3']).toBeUndefined()
    expect(manifest.dependencies['jsonwebtoken']).toBeUndefined()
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
