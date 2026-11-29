import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { type InjectionPlan, synthesizeProjectFiles } from '../injector.js'
import {
  deriveOptionalFeatures,
  requiredFeatureForPackage,
  selectOptionalFeatures,
} from '../optional-features.js'
import { loadRegistry } from '../registry.js'

const ARTICLE = '@molecule/api-resource-article'
const FOLLOW = '@molecule/api-resource-follow'
const REACTION = '@molecule/api-resource-reaction'
const USER = '@molecule/api-resource-user'

describe('transitive peer resource routes (follows, reactions)', () => {
  const registry = loadRegistry()
  let scratch: string

  beforeAll(async () => {
    scratch = await mkdtemp(join(tmpdir(), 'mlcl-peer-resource-routes-'))
  })

  afterAll(async () => {
    await rm(scratch, { recursive: true, force: true })
  })

  function plansFor(names: string[]): InjectionPlan[] {
    return names.map((name) => {
      const pkg = registry.find((entry) => entry.name === name)
      if (!pkg) throw new Error(`Missing registry entry for ${name}`)
      return {
        molecule: name,
        moleculePackage: {
          name: pkg.name,
          version: pkg.version,
          type: pkg.molecule?.type ?? 'resource',
          category: pkg.molecule?.category ?? 'resources',
          exports: pkg.exports ?? [],
          routes: pkg.routes ?? [],
          tables: pkg.tables ?? [],
          molecule: pkg.molecule,
        },
        files: [],
        dependencies: {},
        devDependencies: {},
        peerDependencies: {},
        migrations: [],
        warnings: [],
        errors: [],
      } as unknown as InjectionPlan
    })
  }

  it('requires explicit selection for follow and reaction resources', () => {
    expect(requiredFeatureForPackage(FOLLOW)).toBe('follows')
    expect(requiredFeatureForPackage(REACTION)).toBe('reactions')
    expect(requiredFeatureForPackage(ARTICLE)).toBeUndefined()
    expect(selectOptionalFeatures([USER, ARTICLE])).toEqual([])
    expect(selectOptionalFeatures([USER, ARTICLE, FOLLOW, REACTION]).sort()).toEqual([
      'follows',
      'reactions',
    ])
  })

  it('does not mount follow or reaction routers when installed only as peers of article', async () => {
    const installed = [USER, ARTICLE, FOLLOW, REACTION]
    const optionalFeatures = deriveOptionalFeatures(
      installed,
      registry,
      selectOptionalFeatures([USER, ARTICLE]),
    )
    const files = await synthesizeProjectFiles(
      plansFor(installed),
      installed,
      scratch,
      registry,
      'express',
      {
        optionalFeatures,
      },
    )
    const paths = files.map((f) => f.targetPath)
    const router = files.find((f) => f.targetPath.endsWith(join('App', 'router.ts')))?.content ?? ''

    expect(paths.some((p) => p.endsWith(join('handlers', 'articles.ts')))).toBe(true)
    expect(paths.some((p) => p.endsWith(join('handlers', 'follows.ts')))).toBe(false)
    expect(paths.some((p) => p.endsWith(join('handlers', 'reactions.ts')))).toBe(false)
    expect(router).toContain('articles.js')
    expect(router).not.toContain('follows.js')
    expect(router).not.toContain('reactions.js')
  })

  it('mounts follow and reaction routers when explicitly selected', async () => {
    const installed = [USER, ARTICLE, FOLLOW, REACTION]
    const optionalFeatures = deriveOptionalFeatures(
      installed,
      registry,
      selectOptionalFeatures(installed),
    )
    const files = await synthesizeProjectFiles(
      plansFor(installed),
      installed,
      scratch,
      registry,
      'express',
      {
        optionalFeatures,
      },
    )
    const paths = files.map((f) => f.targetPath)
    const router = files.find((f) => f.targetPath.endsWith(join('App', 'router.ts')))?.content ?? ''

    expect(paths.some((p) => p.endsWith(join('handlers', 'articles.ts')))).toBe(true)
    expect(paths.some((p) => p.endsWith(join('handlers', 'follows.ts')))).toBe(true)
    expect(paths.some((p) => p.endsWith(join('handlers', 'reactions.ts')))).toBe(true)
    expect(router).toContain('articles.js')
    expect(router).toContain('follows.js')
    expect(router).toContain('reactions.js')
  })
})
