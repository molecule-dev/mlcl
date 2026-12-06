/**
 * Permanent scaffold architecture conformance gate.
 *
 * Prevents whole-app architectural defects from surviving unit-level isolation:
 * 1. Zero concrete `type: 'provider'` imports outside `src/bonds/` in generated API/app code
 *    (catches `migrate.ts` importing `@molecule/api-database-sqlite`, etc.).
 * 2. Every bonded `@molecule/api-config` provider is actually consumed by `api/src/server.ts`.
 * 3. Generated `app/src/resources/*.ts` modules reuse `app/src/types/api.d.ts` instead of
 *    duplicating DTO interfaces already exported by `api/src/types/contracts.ts`.
 * 4. Every runtime config key read by `api/src/server.ts` is documented in `api/.env.example`.
 * 5. React markdown bond (`@molecule/app-markdown-react-markdown`) re-exports `MarkdownContent`
 *    through `app/src/bonds/index.ts` so page components stay decoupled from concrete providers.
 *
 * Tested on both a content stack (articles + comments + markdown) and a non-blog project stack.
 *
 * @module
 */

import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { writeAppResourceModule } from '../app-resource-modules.js'
import { readDeclaredPackages } from '../capability-map.js'
import {
  generateBondSetupCode,
  generateBondsIndexContent,
  synthesizeAppProjectFiles,
  synthesizeProjectFiles,
} from '../injector.js'
import { readMigrateRunner } from '../migrate-runner.js'
import { getRawRegistry, loadRegistry } from '../registry.js'
import { createFullStackProject, generateEnvFile } from '../scaffold.js'
import type { InferredPackage } from '../schema.js'

const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function listTsFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true })
  const out: string[] = []
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await listTsFiles(full)))
    else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) out.push(full)
  }
  return out
}

describe('scaffold architecture conformance gate', () => {
  it('keeps concrete database driver imports out of migrate.ts and wires setupDatabase + @molecule/api-config in server.ts', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mlcl-arch-conformance-'))
    roots.push(root)
    await createFullStackProject(root, 'acme-desk', 'react')

    const registry = loadRegistry()
    const rawRegistry = getRawRegistry()
    const apiDir = join(root, 'api')

    const apiMolecules = [
      '@molecule/api-bond',
      '@molecule/api-config',
      '@molecule/api-config-env',
      '@molecule/api-database',
      '@molecule/api-database-sqlite',
      '@molecule/api-logger',
      '@molecule/api-logger-console',
      '@molecule/api-process-lifecycle',
      '@molecule/api-process-lifecycle-express',
      '@molecule/api-resource',
      '@molecule/api-resource-project',
      '@molecule/api-secrets',
      '@molecule/api-secrets-env',
    ]

    const synth = await synthesizeProjectFiles([], apiMolecules, apiDir, registry, 'express')
    const serverFile = synth.find((f) => f.targetPath.endsWith('src/server.ts'))
    expect(serverFile).toBeDefined()
    const serverSource = serverFile!.content!

    // 1. server.ts uses bonded @molecule/api-config rather than bypassing config-env.ts.
    expect(serverSource).toContain("import { get as getConfig } from '@molecule/api-config'")
    expect(serverSource).toContain("readConfig('PORT')")
    expect(serverSource).toContain("readConfig('TRUST_PROXY')")
    expect(serverSource).toContain("readConfig('APP_ORIGIN')")
    expect(serverSource).not.toContain('process.env.TRUST_PROXY')
    expect(serverSource).not.toContain('process.env.APP_ORIGIN')

    // 2. Every runtime config key read via readConfig(...) in server.ts is documented in api/.env.example
    //    (except NODE_ENV which is standard runtime mode).
    await generateEnvFile(apiDir, [], 'api', 'acme-desk')
    const envExample = await readFile(join(apiDir, '.env.example'), 'utf8')
    const configKeys = [...serverSource.matchAll(/readConfig\('([A-Z0-9_]+)'\)/g)]
      .map((m) => m[1]!)
      .filter((key) => key !== 'NODE_ENV')
    expect(configKeys.length).toBeGreaterThanOrEqual(6)
    for (const key of new Set(configKeys)) {
      expect(envExample, `api/.env.example must document ${key}`).toContain(key)
    }

    // 3. SQLite & MySQL migrate runners import zero concrete database provider packages.
    for (const dbPkg of ['@molecule/api-database-sqlite', '@molecule/api-database-mysql']) {
      const runner = await readMigrateRunner([dbPkg])
      expect(runner).toContain("from '@molecule/api-database'")
      expect(runner).toContain("from '../bonds/index.js'")
      expect(runner).not.toContain(`from '${dbPkg}'`)
    }

    // 4. api/src/bonds/index.ts exports setupDatabase() for standalone migrate scripts.
    const bondsIndex = generateBondsIndexContent(
      [
        {
          providerPackage: '@molecule/api-database-sqlite',
          interfacePackage: '@molecule/api-database',
          interfaceType: 'database',
          setupCode: '',
        },
      ],
      [],
      [],
      apiMolecules,
      registry,
    )
    expect(bondsIndex).toContain('export function setupDatabase(): void {')
    expect(bondsIndex).toContain('setupDatabaseSqlite()')

    // 5. Generated api/src/ files outside src/bonds/ import zero concrete provider packages.
    const providerPackages = new Set(
      Object.entries(rawRegistry.packages)
        .filter(([, entry]) => entry.type === 'provider')
        .map(([name]) => name),
    )
    // Lifecycle express adapter is express-framework wiring in server.ts, not a swappable data/infra bond.
    providerPackages.delete('@molecule/api-process-lifecycle-express')

    await writeFile(join(apiDir, 'src', 'server.ts'), serverSource)
    await writeFile(
      join(apiDir, 'src', 'scripts', 'migrate.ts'),
      await readMigrateRunner(['@molecule/api-database-sqlite']),
    )
    const apiSrcFiles = await listTsFiles(join(apiDir, 'src'))
    const concreteLeaks: string[] = []
    for (const file of apiSrcFiles) {
      const rel = relative(join(apiDir, 'src'), file)
      if (rel.startsWith('bonds/')) continue
      const content = await readFile(file, 'utf8')
      for (const match of content.matchAll(/from\s+['"](@molecule\/[^'"]+)['"]/g)) {
        if (providerPackages.has(match[1]!)) concreteLeaks.push(`${rel}: ${match[1]}`)
      }
    }
    expect(concreteLeaks).toEqual([])
  })

  it('eliminates duplicated DTO interfaces in generated app resource modules and re-exports MarkdownContent from app/src/bonds/index.ts', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mlcl-arch-app-'))
    roots.push(root)
    await createFullStackProject(root, 'editorial-hub', 'react')

    const registry = loadRegistry()
    const rawRegistry = getRawRegistry()

    // Simulate a full-stack project with articles + projects + markdown-react-markdown.
    const apiPkg = JSON.parse(await readFile(join(root, 'api', 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
    }
    apiPkg.dependencies['@molecule/api-resource-article'] = '1.9.1'
    apiPkg.dependencies['@molecule/api-resource-project'] = '1.0.0'
    await writeFile(join(root, 'api', 'package.json'), JSON.stringify(apiPkg, null, 2))

    const appPkg = JSON.parse(await readFile(join(root, 'app', 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
    }
    appPkg.dependencies['@molecule/app-query-react'] =
      rawRegistry.packages['@molecule/app-query-react']!.decisionGuide!.resourceModules!.since
    appPkg.dependencies['@molecule/app-http'] = '1.0.0'
    appPkg.dependencies['@molecule/app-markdown'] = '1.0.0'
    appPkg.dependencies['@molecule/app-markdown-react-markdown'] = '2.1.0'
    await writeFile(join(root, 'app', 'package.json'), JSON.stringify(appPkg, null, 2))

    // Synthesize api/src/types/contracts.ts for both Article and Project resources.
    const apiSynth = await synthesizeProjectFiles(
      [],
      ['@molecule/api-resource-article', '@molecule/api-resource-project'],
      join(root, 'api'),
      registry,
      'express',
    )
    const contractsOp = apiSynth.find((f) => f.targetPath.endsWith('src/types/contracts.ts'))
    expect(contractsOp?.content).toContain('export type { Article')
    expect(contractsOp?.content).toContain("from '@molecule/api-resource-article'")
    await writeFile(join(root, 'api', 'src', 'types', 'contracts.ts'), contractsOp!.content!)

    // Generate app/src/resources/articles.ts — must import Article from ../types/api.js, NOT duplicate it!
    const declared = await readDeclaredPackages(root)
    const res = await writeAppResourceModule(
      root,
      rawRegistry,
      declared,
      '@molecule/api-resource-article',
    )
    expect(res.written).toHaveLength(1)
    const articlesClient = await readFile(
      join(root, 'app', 'src', 'resources', 'articles.ts'),
      'utf8',
    )
    expect(articlesClient).toContain(
      "import type { Article, PaginatedResponse } from '../types/api.js'",
    )
    expect(articlesClient).toContain('export type { Article }')
    expect(articlesClient).not.toContain('export interface Article {')

    // Verify @molecule/app-markdown-react-markdown bond setup + app/src/bonds/index.ts re-export MarkdownContent.
    const mdReg = registry.find((p) => p.name === '@molecule/app-markdown-react-markdown')!
    const mdBondSetup = await generateBondSetupCode(
      mdReg as InferredPackage,
      'app-markdown-react-markdown',
      '@molecule/app-markdown',
      join(root, 'app'),
    )
    expect(mdBondSetup).toContain(
      "export { MarkdownContent } from '@molecule/app-markdown-react-markdown'",
    )
    expect(mdBondSetup).toContain(
      "export type { MarkdownContentProps } from '@molecule/app-markdown-react-markdown'",
    )

    const appSynth = await synthesizeAppProjectFiles(
      [
        {
          molecule: '@molecule/app-markdown-react-markdown',
          moleculePackage: mdReg,
          dependencies: [],
          files: [],
          migrations: [],
          conflicts: [],
          warnings: [],
          bondSetup: {
            providerPackage: '@molecule/app-markdown-react-markdown',
            interfacePackage: '@molecule/app-markdown',
            interfaceType: 'markdown',
            setupCode: mdBondSetup,
          },
        },
      ],
      ['@molecule/app-markdown', '@molecule/app-markdown-react-markdown'],
      join(root, 'app'),
      registry,
    )
    const appBondsIndex = appSynth.find((f) => f.targetPath.endsWith('src/bonds/index.ts'))
    expect(appBondsIndex?.content).toContain(
      "export { MarkdownContent } from './app-markdown-react-markdown.js'",
    )
  })
})
