import { existsSync } from 'node:fs'
import type * as FsPromises from 'node:fs/promises'
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof FsPromises>()
  return { ...actual, access: vi.fn(actual.access) }
})

import { disableAI } from '../ai.js'
import { sortImportStatements } from '../format.js'
import type { BondSetup, InjectionPlan } from '../injector.js'
import {
  executeInjection,
  filterExcludedPeerDependencies,
  findMoleculePackage,
  generateBondSetupCode,
  generateBondsIndexContent,
  GENERATED_ROUTER_MARKER,
  planInjection,
  synthesizeAppProjectFiles,
  synthesizeProjectFiles,
} from '../injector.js'
import { BROWSER_PROFILE_GATE } from '../migrate-runner.js'
import { getMoleculeVersion, loadMoleculeVersions, loadRegistry } from '../registry.js'
import type { InferredPackage } from '../schema.js'
import { createTestProject } from './create-test-project.js'

// Load registry once — loadRegistry() caches internally
const registryPackages = loadRegistry()

/** A generated file without its comments: what runs, not the header that documents it. */
function executableCode(content: string | undefined): string {
  if (content === undefined) throw new Error('the generated file has no content')
  return content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

// Temporary directories for tests
let tempDir: string
let testProject: string

beforeAll(async () => {
  // These suites assert the HEURISTIC generators' output byte-for-byte
  // (`toContain('createRequestHandlerMap')` and friends) — a configured
  // ANTHROPIC_API_KEY would route every synthesis through the real model
  // (metered, seconds each, nondeterministic).
  disableAI()
  tempDir = await mkdtemp(join(tmpdir(), 'mlcl-injector-test-'))
  testProject = await createTestProject()
})

afterAll(async () => {
  await rm(tempDir, { recursive: true, force: true })
  await rm(testProject, { recursive: true, force: true })
})

// ============================================================================
// findMoleculePackage
// ============================================================================

describe('findMoleculePackage', () => {
  it('finds @molecule/api-resource-user in node_modules', async () => {
    const result = await findMoleculePackage('@molecule/api-resource-user', testProject)
    expect(result).not.toBeNull()
    expect(result).toContain('node_modules/@molecule/api-resource-user')
  })

  it('finds @molecule/api-oauth-github in node_modules', async () => {
    const result = await findMoleculePackage('@molecule/api-oauth-github', testProject)
    expect(result).not.toBeNull()
    expect(result).toContain('node_modules/@molecule/api-oauth-github')
  })

  it('finds @molecule/api-payments-stripe in node_modules', async () => {
    const result = await findMoleculePackage('@molecule/api-payments-stripe', testProject)
    expect(result).not.toBeNull()
    expect(result).toContain('node_modules/@molecule/api-payments-stripe')
  })

  it('finds @molecule/api-middleware-cors in node_modules', async () => {
    const result = await findMoleculePackage('@molecule/api-middleware-cors', testProject)
    expect(result).not.toBeNull()
    expect(result).toContain('node_modules/@molecule/api-middleware-cors')
  })

  it('finds @molecule/api-logger in node_modules', async () => {
    const result = await findMoleculePackage('@molecule/api-logger', testProject)
    expect(result).not.toBeNull()
    expect(result).toContain('node_modules/@molecule/api-logger')
  })

  it('returns null for non-existent package', async () => {
    const result = await findMoleculePackage('@molecule/api-does-not-exist', testProject)
    expect(result).toBeNull()
  })

  it('returns null for empty project directory', async () => {
    const emptyDir = join(tempDir, 'empty-project')
    await mkdir(emptyDir, { recursive: true })
    // TMPDIR may live below a workspace install. Model the intended absent-package
    // state explicitly; keep real access to the registry source fallback so an
    // accidental ungated fallback would still fail this assertion.
    const actual = await vi.importActual<typeof FsPromises>('node:fs/promises')
    vi.mocked(access).mockImplementation(async (path, mode) => {
      if (String(path).endsWith('/node_modules/@molecule/api-logger')) {
        throw Object.assign(new Error('package not installed'), { code: 'ENOENT' })
      }
      return actual.access(path, mode)
    })
    try {
      const result = await findMoleculePackage('@molecule/api-logger', emptyDir)
      expect(result).toBeNull()
    } finally {
      vi.mocked(access).mockRestore()
    }
  })
})

// ============================================================================
// planInjection
// ============================================================================

describe('planInjection', () => {
  it('plans resource injection with SQL migrations', async () => {
    const plan = await planInjection('@molecule/api-resource-user', testProject)

    expect(plan.molecule).toBe('@molecule/api-resource-user')
    expect(plan.moleculePackage).toBeDefined()
    expect(plan.moleculePackage.type).toBe('resource')
    expect(plan.moleculePackage.name).toBe('@molecule/api-resource-user')
  })

  it('plans bond injection with setup code', async () => {
    const plan = await planInjection('@molecule/api-oauth-github', testProject)

    expect(plan.molecule).toBe('@molecule/api-oauth-github')
    expect(plan.moleculePackage).toBeDefined()
    expect(plan.moleculePackage.type).toBe('bond')
    expect(plan.bondSetup).not.toBeNull()
    expect(plan.bondSetup!.providerPackage).toBe('@molecule/api-oauth-github')
    expect(plan.bondSetup!.interfacePackage).toBe('@molecule/api-oauth')
    expect(plan.bondSetup!.setupCode).toContain("bond('oauth'")
  })

  it('plans payment bond injection', async () => {
    const plan = await planInjection('@molecule/api-payments-stripe', testProject)

    expect(plan.bondSetup).not.toBeNull()
    expect(plan.bondSetup!.setupCode).toContain("bond('payments', 'stripe'")
  })

  it('plans middleware injection', async () => {
    const plan = await planInjection('@molecule/api-middleware-cors', testProject)

    expect(plan.moleculePackage).toBeDefined()
    expect(plan.moleculePackage.type).toBe('middleware')
    expect(plan.dependencies).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: '@molecule/api-middleware-cors' })]),
    )
    // Middleware packages ALSO produce a file plan: the always-emitted
    // `src/middleware/<shortName>.ts` setup file (the wiring into server.ts
    // comes from synthesizeProjectFiles on top of it). The old comment here
    // claimed no file plan, and no assertion covered the op — the middleware
    // setup file, its conflict check and the registry-declared companion
    // config were all uncovered.
    const middlewareFile = plan.files.find((op) =>
      op.targetPath.replaceAll('\\', '/').endsWith('src/middleware/cors.ts'),
    )
    expect(middlewareFile, 'the middleware setup file must be planned').toBeDefined()
    expect(middlewareFile?.action).toBe('create')
    expect(middlewareFile?.content.length ?? 0).toBeGreaterThan(0)
  })

  it('adds the package as a dependency', async () => {
    const plan = await planInjection('@molecule/api-logger', testProject)

    expect(plan.dependencies).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: '@molecule/api-logger' })]),
    )
  })

  it('adds peer dependencies as regular dependencies', async () => {
    const plan = await planInjection('@molecule/api-oauth-github', testProject)

    // OAuth packages have @molecule/api-oauth as peer dependency
    expect(plan.dependencies).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: '@molecule/api-oauth' })]),
    )
  })

  it('returns conflict for non-existent molecule', async () => {
    const plan = await planInjection('@molecule/api-nonexistent-xyz', testProject)

    expect(plan.conflicts.length).toBeGreaterThan(0)
    expect(plan.conflicts[0].message).toContain('Could not find molecule package')
  })
})

// ============================================================================
// excludePeerDependencies filtering (inject command logic)
// ============================================================================

describe('filterExcludedPeerDependencies', () => {
  /**
   * The same plan shape the react-native-web flow produces: the package
   * itself as a dependency plus its peer suggestions.
   */
  function planWithDeps(dependencies: InjectionPlan['dependencies']): InjectionPlan {
    return {
      molecule: '@molecule/app-ui-react-native',
      moleculePackage: {
        name: '@molecule/app-ui-react-native',
        version: '1.0.0',
        dependencies: {},
        peerDependencies: { 'react-native': '*' },
        type: 'bond',
        routes: [],
        tables: [],
        exports: [],
        path: '/fake',
      },
      files: [],
      dependencies,
      migrations: [],
      bondSetup: null,
      conflicts: [],
    }
  }

  it('filters excluded peer dependencies across every plan, keeping the package and other peers', () => {
    const excluded = ['react-native']
    const filtered = planWithDeps([
      { name: '@molecule/app-ui-react-native', version: '1.0.0', type: 'dependency' },
      { name: 'react-native', version: '0.79.5', type: 'peerDependency' },
      { name: 'react', version: '19.2.4', type: 'peerDependency' },
    ])
    const untouched = planWithDeps([
      { name: 'react-native', version: '0.79.5', type: 'peerDependency' },
    ])

    // The REAL function the inject command runs after planning — a local
    // reimplementation here would pin nothing.
    filterExcludedPeerDependencies([filtered, untouched], excluded)

    expect(filtered.dependencies).toHaveLength(2)
    expect(filtered.dependencies.map((d) => d.name)).toContain('@molecule/app-ui-react-native')
    expect(filtered.dependencies.map((d) => d.name)).toContain('react')
    expect(filtered.dependencies.map((d) => d.name)).not.toContain('react-native')
    // Every plan in the call is filtered, not just the first.
    expect(untouched.dependencies).toHaveLength(0)
  })

  it('does not filter non-peer dependencies even if in excludedPeers', () => {
    const plan = planWithDeps([
      { name: 'react-native', version: '0.79.5', type: 'dependency' },
      { name: 'react-native', version: '0.79.5', type: 'devDependency' },
    ])

    filterExcludedPeerDependencies([plan], ['react-native'])

    // Regular/dev dependencies are NOT filtered, only peer deps.
    expect(plan.dependencies).toHaveLength(2)
    expect(plan.dependencies.map((d) => d.type)).toEqual(['dependency', 'devDependency'])
  })

  it('leaves the plans untouched when the exclusion list is empty', () => {
    const plan = planWithDeps([{ name: 'react-native', version: '0.79.5', type: 'peerDependency' }])

    filterExcludedPeerDependencies([plan], [])

    expect(plan.dependencies).toHaveLength(1)
  })
})

// ============================================================================
// executeInjection
// ============================================================================

describe('executeInjection', () => {
  it('returns immediately on dry run', async () => {
    const plan: InjectionPlan = {
      molecule: '@molecule/test',
      moleculePackage: {
        name: '@molecule/test',
        version: '1.0.0',
        dependencies: {},
        peerDependencies: {},
        type: 'utility',
        routes: [],
        tables: [],
        exports: [],
        path: '/fake',
      },
      files: [
        {
          action: 'create',
          targetPath: join(tempDir, 'should-not-exist.ts'),
          content: 'test',
          description: 'test file',
        },
      ],
      dependencies: [],
      migrations: [],
      bondSetup: null,
      conflicts: [],
    }

    const result = await executeInjection(plan, tempDir, { dryRun: true })
    expect(result.success).toBe(true)
    expect(result.filesCreated).toHaveLength(0)
  })

  it('creates files from plan', async () => {
    const projectDir = join(tempDir, 'exec-test-create')
    await mkdir(join(projectDir, 'src'), { recursive: true })
    await writeFile(join(projectDir, 'package.json'), JSON.stringify({ name: 'test' }))

    const plan: InjectionPlan = {
      molecule: '@molecule/test',
      moleculePackage: {
        name: '@molecule/test',
        version: '1.0.0',
        dependencies: {},
        peerDependencies: {},
        type: 'utility',
        routes: [],
        tables: [],
        exports: [],
        path: '/fake',
      },
      files: [
        {
          action: 'create',
          targetPath: join(projectDir, 'src', 'test.ts'),
          content: 'export const test = true\n',
          description: 'Create test file',
        },
      ],
      dependencies: [],
      migrations: [],
      bondSetup: null,
      conflicts: [],
    }

    const result = await executeInjection(plan, projectDir, { autoInstall: false })
    expect(result.success).toBe(true)
    expect(result.filesCreated).toContain(join(projectDir, 'src', 'test.ts'))

    const content = await readFile(join(projectDir, 'src', 'test.ts'), 'utf-8')
    expect(content).toBe('export const test = true\n')
  })

  it('creates migration files', async () => {
    const projectDir = join(tempDir, 'exec-test-migration')
    await mkdir(projectDir, { recursive: true })
    await writeFile(join(projectDir, 'package.json'), JSON.stringify({ name: 'test' }))

    const plan: InjectionPlan = {
      molecule: '@molecule/test',
      moleculePackage: {
        name: '@molecule/test',
        version: '1.0.0',
        dependencies: {},
        peerDependencies: {},
        type: 'resource',
        routes: [],
        tables: [],
        exports: [],
        path: '/fake',
      },
      files: [],
      dependencies: [],
      migrations: [
        {
          name: '001_create_test.sql',
          content: 'CREATE TABLE "test" ("id" VARCHAR(36) PRIMARY KEY);',
          tableName: 'test',
        },
      ],
      bondSetup: null,
      conflicts: [],
    }

    const result = await executeInjection(plan, projectDir, { autoInstall: false })
    expect(result.success).toBe(true)
    expect(result.filesCreated).toEqual(
      expect.arrayContaining([expect.stringContaining('001_create_test.sql')]),
    )
  })

  it('skips conflicting files when not forced', async () => {
    const projectDir = join(tempDir, 'exec-test-conflict')
    await mkdir(join(projectDir, 'src'), { recursive: true })
    await writeFile(join(projectDir, 'package.json'), JSON.stringify({ name: 'test' }))

    const targetPath = join(projectDir, 'src', 'existing.ts')
    await writeFile(targetPath, 'original content')

    const plan: InjectionPlan = {
      molecule: '@molecule/test',
      moleculePackage: {
        name: '@molecule/test',
        version: '1.0.0',
        dependencies: {},
        peerDependencies: {},
        type: 'utility',
        routes: [],
        tables: [],
        exports: [],
        path: '/fake',
      },
      files: [
        {
          action: 'create',
          targetPath,
          content: 'new content',
          description: 'Should be skipped',
        },
      ],
      dependencies: [],
      migrations: [],
      bondSetup: null,
      conflicts: [{ path: targetPath, message: 'File exists', resolution: 'skip' }],
    }

    const result = await executeInjection(plan, projectDir, { autoInstall: false })
    expect(result.warnings).toEqual(expect.arrayContaining([expect.stringContaining('Skipped')]))

    // Original content preserved
    const content = await readFile(targetPath, 'utf-8')
    expect(content).toBe('original content')
  })

  it('appends content for modify action', async () => {
    const projectDir = join(tempDir, 'exec-test-modify')
    await mkdir(join(projectDir, 'src'), { recursive: true })
    await writeFile(join(projectDir, 'package.json'), JSON.stringify({ name: 'test' }))

    const targetPath = join(projectDir, 'src', 'index.ts')
    await writeFile(targetPath, 'export * from "./a.js"\n')

    const plan: InjectionPlan = {
      molecule: '@molecule/test',
      moleculePackage: {
        name: '@molecule/test',
        version: '1.0.0',
        dependencies: {},
        peerDependencies: {},
        type: 'utility',
        routes: [],
        tables: [],
        exports: [],
        path: '/fake',
      },
      files: [
        {
          action: 'modify',
          targetPath,
          content: 'export * from "./b.js"\n',
          description: 'Add b export',
        },
      ],
      dependencies: [],
      migrations: [],
      bondSetup: null,
      conflicts: [],
    }

    const result = await executeInjection(plan, projectDir, { autoInstall: false })
    expect(result.success).toBe(true)

    const content = await readFile(targetPath, 'utf-8')
    expect(content).toContain('export * from "./a.js"')
    expect(content).toContain('export * from "./b.js"')
  })
})

// ============================================================================
// synthesizeProjectFiles
// ============================================================================

describe('synthesizeProjectFiles', () => {
  let userPlan: InjectionPlan
  let devicePlan: InjectionPlan

  beforeAll(async () => {
    // Create real plans from actual packages
    userPlan = await planInjection('@molecule/api-resource-user', testProject)
    devicePlan = await planInjection('@molecule/api-resource-device', testProject)
  })

  it('generates router.ts', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan, devicePlan],
      ['@molecule/api-resource-user', '@molecule/api-resource-device', '@molecule/api-resource'],
      tempDir,
      registryPackages,
    )

    const router = files.find((f) => f.targetPath.includes('router.ts'))
    expect(router).toBeDefined()
    expect(router!.content).toContain("import { Router } from 'express'")
    expect(router!.content).toContain('export const router = Router()')
  })

  it('generates server.ts', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan],
      [
        '@molecule/api-resource-user',
        '@molecule/api-resource',
        '@molecule/api-logger',
        '@molecule/api-middleware-cors',
      ],
      tempDir,
      registryPackages,
    )

    const server = files.find((f) => f.targetPath.includes('server.ts'))
    expect(server).toBeDefined()
    expect(server!.content).toContain("import express from 'express'")
    expect(server!.content).toContain('setupBonds()')
    expect(server!.content).toContain("res.setHeader('X-Content-Type-Options', 'nosniff')")
    expect(server!.content).toContain("res.setHeader('X-Frame-Options', 'DENY')")
    expect(server!.content).toContain(
      "res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')",
    )
    expect(server!.content).toContain(
      `res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")`,
    )
    expect(server!.content).toContain("res.setHeader('Cache-Control', 'private, no-store')")
    expect(server!.content).toContain(
      "secFetchSite === 'cross-site' || secFetchSite === 'same-site'",
    )
    expect(server!.content).toContain('new URL(origin)')
    expect(server!.content).toContain('process.env.APP_ORIGIN')
    expect(server!.content).toContain('process.env.SITE_ORIGIN')
    expect(server!.content).toContain(
      'parsedOrigin.origin !== expectedOrigin && !sameOriginBehindTlsProxy && !isAllowedOrigin',
    )
    expect(server!.content).toContain('catch (_error)')
    expect(server!.content).not.toContain('} catch {')
    expect(server!.content).toContain('/health')
    expect(server!.content).toContain("import { logger } from '@molecule/api-logger'")
    expect(server!.content).toContain('corsMiddleware')
  })

  it('runs setupBonds() before runMigrations() in generated server.ts', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource', '@molecule/api-database-sqlite'],
      tempDir,
      registryPackages,
    )
    const server = files.find((f) => f.targetPath.includes('server.ts'))
    expect(server).toBeDefined()
    const bondsIdx = server!.content.indexOf('await setupBonds()')
    const migrateIdx = server!.content.indexOf('await runMigrations()')
    expect(bondsIdx).toBeGreaterThan(-1)
    expect(migrateIdx).toBeGreaterThan(bondsIdx)
  })

  it('generates server.ts without optional middleware', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource'],
      tempDir,
      registryPackages,
    )

    const server = files.find((f) => f.targetPath.includes('server.ts'))
    expect(server).toBeDefined()
    // Should use express.json() as fallback when no body-parser is installed —
    // with the parser's verify callback saving the RAW request bytes to
    // req.rawBody: webhook signature verification (Stripe, GitHub, …) HMACs the
    // exact bytes, which the parsed req.body no longer carries. A bare
    // express.json() leaves every req.rawBody reader (the stripe-checkout
    // example's webhook handler among them) rejecting legitimate deliveries
    // with "Missing raw body".
    expect(server!.content).toContain('express.json({ verify:')
    expect(server!.content).toContain('.rawBody = buf.toString(')
    // Should not have middleware imports
    expect(server!.content).not.toContain('corsMiddleware')
  })

  it('mounts the process lifecycle before routes when the bond is selected', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan],
      [
        '@molecule/api-resource-user',
        '@molecule/api-resource',
        '@molecule/api-process-lifecycle',
        '@molecule/api-process-lifecycle-express',
      ],
      tempDir,
      registryPackages,
    )

    const server = files.find((f) => f.targetPath.includes('server.ts'))
    expect(server).toBeDefined()
    expect(server!.content).toContain(
      "import { installExpressLifecycle } from '@molecule/api-process-lifecycle-express'",
    )
    expect(server!.content).toContain('const lifecycle = installExpressLifecycle({ app })')
    expect(server!.content).toContain('lifecycle.markReady()')
    expect(server!.content).toContain('lifecycle.attachServer(listener)')
    // The middleware must be mounted BEFORE the /api router, or requests it
    // never sees cannot be drained.
    expect(server!.content.indexOf('installExpressLifecycle({ app })')).toBeLessThan(
      server!.content.indexOf("app.use('/api', router)"),
    )
  })

  it('leaves a project without the lifecycle bond untouched (legacy inject)', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource'],
      tempDir,
      registryPackages,
    )

    const server = files.find((f) => f.targetPath.includes('server.ts'))
    expect(server!.content).not.toContain('api-process-lifecycle-express')
    expect(server!.content).not.toContain('installExpressLifecycle')
  })

  // Security regression (finding L1-2): the generated error handler must never
  // delegate to Express's default finalhandler, which leaks err.stack (absolute
  // file paths, dependency internals, error text) to clients whenever
  // NODE_ENV !== 'production'. It must always send a sanitized 500 instead.
  it('generates an error handler that sanitizes 500s and never delegates to Express default', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource', '@molecule/api-logger'],
      tempDir,
      registryPackages,
    )

    const server = files.find((f) => f.targetPath.includes('server.ts'))
    expect(server).toBeDefined()

    // Exploit blocked: the handler must NOT fall through to Express's default
    // error handler (no next(error) — that path returns err.stack to clients).
    expect(server!.content).not.toContain('next(error)')

    // Safe-by-construction: always respond with a generic 500 body, guarded so
    // an already-started response isn't double-sent. This matches the safe base
    // template (templates/api/server.ts.tpl) and is independent of NODE_ENV.
    expect(server!.content).toContain("res.status(500).json({ error: 'Internal Server Error' })")
    expect(server!.content).toContain('if (!res.headersSent) {')

    // Legitimate behavior preserved: 401 Unauthorized, 400/413 parser errors, and unmatched /api/* 404s return consistent JSON.
    expect(server!.content).toContain(
      "res.status(401).json({ error: errStr, errorKey: 'resource.error.unauthorized' })",
    )
    expect(server!.content).toContain('if (errStatus === 400 || errStatus === 413)')
    expect(server!.content).toContain("res.status(404).json({ error: 'Not found.' })")
  })

  it('generates a SQLite-specific migrate.ts when sqlite is the chosen database', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-database-sqlite', '@molecule/api-database'],
      tempDir,
      registryPackages,
    )

    const migrate = files.find((f) => f.targetPath.endsWith('scripts/migrate.ts'))
    expect(migrate).toBeDefined()
    // SQLite runner delegates through the bonded migrator in @molecule/api-database — no concrete driver or pg.
    expect(migrate!.content).toContain("from '@molecule/api-database'")
    expect(migrate!.content).toContain("from '../bonds/index.js'")
    expect(migrate!.content).toContain('SQLITE_PATH')
    expect(migrate!.content).not.toContain("from '@molecule/api-database-sqlite'")
    expect(migrate!.content).not.toContain("from 'pg'")
    expect(migrate!.content).not.toContain('CREATE DATABASE')
  })

  it('generates a MySQL-specific migrate.ts when mysql is the chosen database', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-database-mysql', '@molecule/api-database'],
      tempDir,
      registryPackages,
    )

    const migrate = files.find((f) => f.targetPath.endsWith('scripts/migrate.ts'))
    expect(migrate).toBeDefined()
    // MySQL runner delegates through the bonded migrator in @molecule/api-database — no concrete driver or pg.
    expect(migrate!.content).toContain("from '@molecule/api-database'")
    expect(migrate!.content).toContain("from '../bonds/index.js'")
    expect(migrate!.content).toContain('Database migration runner (MySQL)')
    expect(migrate!.content).not.toContain("from '@molecule/api-database-mysql'")
    expect(migrate!.content).not.toContain("from 'pg'")
  })

  it('generates the Postgres migrate.ts for a postgres database (default, unchanged)', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-database-postgresql', '@molecule/api-database'],
      tempDir,
      registryPackages,
    )

    const migrate = files.find((f) => f.targetPath.endsWith('scripts/migrate.ts'))
    expect(migrate).toBeDefined()
    expect(migrate!.content).toContain("import pg from 'pg'")
    expect(migrate!.content).toContain('CREATE DATABASE')
    expect(migrate!.content).not.toContain('@molecule/api-database-sqlite')
    expect(migrate!.content).not.toContain('@molecule/api-database-mysql')
  })

  it('renders migrate.ts from the target manifest ∪ the injected list — one injected database never erases a declared one', async () => {
    // `mlcl add @molecule/api-database-pglite --inject` into an existing
    // Postgres project: add writes the pglite dep into the api manifest
    // BEFORE the handoff, then runs `inject --molecule
    // @molecule/api-database-pglite` — so the injector's list is that ONE
    // package while the manifest still declares the project's real database.
    // Rendering from the list alone shipped a PGlite-only runner that
    // silently stopped migrating Postgres (and the reverse injection
    // dead-gated a browser-profile app's only database).
    const postgresProject = await mkdtemp(join(tmpdir(), 'mlcl-injector-manifest-'))
    try {
      await writeFile(
        join(postgresProject, 'package.json'),
        JSON.stringify({
          dependencies: {
            '@molecule/api-database-postgresql': '1.0.5',
            '@molecule/api-database-pglite': '1.0.0',
          },
        }),
      )
      const files = await synthesizeProjectFiles(
        [userPlan],
        ['@molecule/api-database-pglite', '@molecule/api-database'],
        postgresProject,
        registryPackages,
      )

      const migrate = files.find((f) => f.targetPath.endsWith('scripts/migrate.ts'))
      expect(migrate).toBeDefined()
      // The dual runner: the manifest's Postgres machinery is kept…
      expect(migrate!.content).toContain("import pg from 'pg'")
      expect(migrate!.content).toContain('CREATE DATABASE')
      // …and the injected PGlite's browser branch is reachable, not dead-gated:
      // the whole right-hand side is the profile comparison (the SAME literal
      // the renderer exports, so this cannot drift from what it writes).
      expect(migrate!.content).toContain(`const BROWSER_PROFILE = ${BROWSER_PROFILE_GATE}`)
      expect(migrate!.content).not.toContain('const BROWSER_PROFILE = false')
      // A literal glued to the gate with `&&` is a no-constant-binary-expression
      // error under the eslint config every scaffolded project ships, so the
      // emitted runner would fail its own `npm run lint`.
      expect(migrate!.content).not.toContain('const BROWSER_PROFILE = true &&')
      expect(migrate!.content).not.toContain('const BROWSER_PROFILE = false &&')
    } finally {
      await rm(postgresProject, { recursive: true, force: true })
    }
  })

  it('generates bonds/index.ts', async () => {
    const oauthPlan = {
      ...userPlan,
      bondSetup: {
        providerPackage: '@molecule/api-oauth-github',
        interfacePackage: '@molecule/api-oauth',
        interfaceType: 'oauth',
        setupCode: 'mock',
      } as BondSetup,
    }

    const files = await synthesizeProjectFiles(
      [oauthPlan],
      ['@molecule/api-oauth-github'],
      tempDir,
      registryPackages,
    )

    const bondsIndex = files.find((f) => f.targetPath.includes('bonds/index.ts'))
    expect(bondsIndex).toBeDefined()
    expect(bondsIndex!.content).toContain('setupBonds')
  })

  it('generates editable User routes from the package adapters', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource'],
      tempDir,
      registryPackages,
    )

    expect(files.some((f) => f.targetPath.includes('Resource/User/index.ts'))).toBe(false)
    const auth = files.find((f) => f.targetPath.includes('handlers/auth.ts'))?.content
    expect(auth).toContain('handlers.create(resource)')
    expect(auth).toContain('handlers.logIn(resource)')
    expect(auth).toContain('authorizers.authSelf()')
  })

  it('generates the Device resource wrapper when its routes are enabled', async () => {
    const files = await synthesizeProjectFiles(
      [devicePlan],
      ['@molecule/api-resource-device', '@molecule/api-resource'],
      tempDir,
      registryPackages,
      undefined,
      { optionalFeatures: new Set(['devices']) },
    )

    const wrapper = files.find((f) => f.targetPath.includes('Resource/Device/index.ts'))
    expect(wrapper).toBeDefined()
    expect(wrapper!.content).toContain('createRequestHandlerMap')
    expect(wrapper!.content).toContain('createRequestHandler')
  })

  it('generates service bond for device', async () => {
    const files = await synthesizeProjectFiles(
      [devicePlan],
      ['@molecule/api-resource-device', '@molecule/api-resource'],
      tempDir,
      registryPackages,
    )

    const serviceBond = files.find((f) => f.targetPath.includes('service-device.ts'))
    expect(serviceBond).toBeDefined()
    expect(serviceBond!.content).toContain("bond('device', deviceService)")
  })

  it('generates service bond for payment', async () => {
    const files = await synthesizeProjectFiles(
      [],
      ['@molecule/api-resource-payment'],
      tempDir,
      registryPackages,
    )

    const serviceBond = files.find((f) => f.targetPath.includes('service-payment.ts'))
    expect(serviceBond).toBeDefined()
    expect(serviceBond!.content).toContain("bond('plans', planService)")
    expect(serviceBond!.content).toContain("bond('paymentRecords', paymentRecordService)")
  })

  it('filters optional routes based on installed molecules', async () => {
    // Provider routers are mounted only when the feature is installed.
    const files = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource'],
      tempDir,
      registryPackages,
    )

    const router = files.find((f) => f.targetPath.includes('router.ts'))
    expect(router).toBeDefined()
    expect(router!.content).not.toContain('resourceUserPaymentsRouter')
    expect(router!.content).not.toContain('resourceUserOauthRouter')
  })

  it('includes optional routes when feature is installed', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource', '@molecule/api-payments-stripe'],
      tempDir,
      registryPackages,
    )

    const router = files.find((f) => f.targetPath.includes('router.ts'))
    expect(router).toBeDefined()
    expect(router!.content).toContain('router.use(resourceUserPaymentsRouter)')
  })

  it('writes no test files (OLD MUSTFAIL)', async () => {
    // Scaffolds used to write mocked server and route tests that passed with a throwing bond
    // setup and failed once an app replaced the starter routes (harness smoke run 4, X1
    // flash-m53). The project's own tests and the real HTTP check replace them.
    const files = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource'],
      tempDir,
      registryPackages,
    )
    expect(files.map((f) => f.targetPath).filter((p) => /__tests__|\.test\./.test(p))).toEqual([])
  })

  it('applies User authorization middleware globally', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource'],
      tempDir,
      registryPackages,
    )

    const router = files.find((f) => f.targetPath.includes('router.ts'))
    expect(router).toBeDefined()
    expect(router!.content).toContain('userAuthorization.verifyMiddleware()')
  })

  it('emits only requestHandlerMap members for route middlewares (project: `authenticate` is global, `authUser` is a key)', async () => {
    // Regression: registry.json's project routes carried `authenticate` — the
    // GLOBAL auth marker applied app-wide via verifyMiddleware(), not a key of
    // the resource's requestHandlerMap — so the generated router referenced
    // `Project.authenticate`: TS2339 in every scaffold that pulled the resource
    // (typecheck:scaffolds `api-resources-rich`) and an undefined handler at
    // boot. The router is generated from the registry's routes, so this holds
    // only while `sync-registry --scan-routes` keeps them equal to the scanner's
    // handler-map-filtered output. A minimal project that merely DECLARES the
    // dependency is enough: findMoleculePackage falls back to the registry path.
    const projectDir = join(tempDir, 'declares-project-resource')
    await mkdir(projectDir, { recursive: true })
    await writeFile(
      join(projectDir, 'package.json'),
      JSON.stringify({
        name: 'declares-project-resource',
        version: '1.0.0',
        type: 'module',
        dependencies: { '@molecule/api-resource-project': '1.0.0' },
      }),
    )
    const projectPlan = await planInjection('@molecule/api-resource-project', projectDir)
    expect(projectPlan.moleculePackage?.name).toBe('@molecule/api-resource-project')

    const files = await synthesizeProjectFiles(
      [userPlan, projectPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource-project', '@molecule/api-resource'],
      tempDir,
      registryPackages,
    )

    const router = files.find((f) => f.targetPath.includes('router.ts'))
    expect(router).toBeDefined()
    // Global auth is applied once, app-wide — never as a per-route handler ref.
    expect(router!.content).toContain('userAuthorization.verifyMiddleware()')
    expect(router!.content).not.toContain('Project.authenticate')
    // The resource-local authorizer IS a map key and must survive the filter.
    expect(router!.content).toContain('Project.authUser')
    expect(router!.content).toContain('Project.create')
    expect(router!.content).toContain('Project.list')
  })

  /**
   * X1 xr-molecule-flash-m133: the generated router carried no statement of what it was or
   * what its mounts served, the model replaced it, and `POST
   * /api/articles/:slug/comments` 404'd for a whole Hurl cycle.
   */
  it('stamps the generated router with what it mounts and where to add a route', async () => {
    const files = await synthesizeProjectFiles(
      [userPlan, devicePlan],
      ['@molecule/api-resource-user', '@molecule/api-resource-device', '@molecule/api-resource'],
      tempDir,
      registryPackages,
      undefined,
      { optionalFeatures: new Set(['devices']) },
    )

    const router = files.find((f) => f.targetPath.includes('router.ts'))
    expect(router).toBeDefined()
    const content = router!.content
    expect(content.startsWith(GENERATED_ROUTER_MARKER)).toBe(true)
    // What it mounts, at the /api prefix server.ts gives this router.
    expect(content).toContain('server.ts mounts this router at /api')
    expect(content).toContain('@molecule/api-resource-user: edit api/src/handlers/auth.ts')
    expect(content).toContain('@molecule/api-resource-device (Device):')
    expect(content).toContain('router.use(resourceUserRouter)')
    expect(content).toContain('GET /devices')
    // Where the app adds routes and edits resource routes.
    expect(content).toContain('api/src/handlers/index.ts')
    expect(content).toContain('To change a resource route, edit its handler file')
    // And the header SURVIVES the import sort the write path applies.
    expect(sortImportStatements(content, 'router.ts').startsWith(GENERATED_ROUTER_MARKER)).toBe(
      true,
    )
  })

  /**
   * X1 P314 and P315: 12 of 14 clean runs wrote their own sign-up and sign-in routes and signed
   * the token by hand. The generated router is the file every run reads before writing them.
   */
  it('names the account functions in the generated router when the user package exports them', async () => {
    const withUser = await synthesizeProjectFiles(
      [userPlan, devicePlan],
      ['@molecule/api-resource-user', '@molecule/api-resource-device', '@molecule/api-resource'],
      tempDir,
      registryPackages,
    )
    const content = withUser.find((f) => f.targetPath.includes('router.ts'))!.content
    expect(content).toContain(
      'createAccount({ username, email, password }, { req, res }) and signIn({ email, password }, { req, res }) from @molecule/api-resource-user',
    )
    expect(content).toContain('no route calls sign(), hash() or compare() for an account')
    expect(sortImportStatements(content, 'router.ts').startsWith(GENERATED_ROUTER_MARKER)).toBe(
      true,
    )
  })

  it('says nothing about accounts for an API with no user package, or one that predates them', async () => {
    const noAuth = await synthesizeProjectFiles(
      [devicePlan],
      ['@molecule/api-resource-device', '@molecule/api-resource'],
      tempDir,
      registryPackages,
    )
    expect(noAuth.find((f) => f.targetPath.includes('router.ts'))!.content).not.toContain(
      'createAccount',
    )
    // The same project on a user package whose export list has no such functions.
    const older = {
      ...userPlan,
      moleculePackage: {
        ...userPlan.moleculePackage,
        exports: (userPlan.moleculePackage.exports ?? []).filter(
          (name) => name !== 'createAccount' && name !== 'signIn',
        ),
      },
    }
    const before = await synthesizeProjectFiles(
      [older, devicePlan],
      ['@molecule/api-resource-user', '@molecule/api-resource-device', '@molecule/api-resource'],
      tempDir,
      registryPackages,
    )
    expect(before.find((f) => f.targetPath.includes('router.ts'))!.content).not.toContain(
      'createAccount',
    )
  })

  it('leaves a generated router alone when the package mounts did not change', async () => {
    const projectDir = join(tempDir, 'router-keeps-app-edits')
    const routerPath = join(projectDir, 'src', 'App', 'router.ts')
    const plans = [userPlan, devicePlan]
    const molecules = [
      '@molecule/api-resource-user',
      '@molecule/api-resource-device',
      '@molecule/api-resource',
    ]

    const first = await synthesizeProjectFiles(plans, molecules, projectDir, registryPackages)
    const generated = first.find((f) => f.targetPath === routerPath)
    expect(generated).toBeDefined()
    // The app's own edit beside the mounts, as the executor is told to write it.
    await mkdir(dirname(routerPath), { recursive: true })
    await writeFile(routerPath, `${generated!.content}\n// the app's own note\n`)

    const next = await synthesizeProjectFiles(plans, molecules, projectDir, registryPackages)
    expect(next.find((f) => f.targetPath === routerPath)).toBeUndefined()
  })

  it('adds newly enabled mounts to the generated router', async () => {
    const projectDir = join(tempDir, 'router-package-change')
    const routerPath = join(projectDir, 'src', 'App', 'router.ts')

    // On disk: the router generated for User alone.
    const one = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource'],
      projectDir,
      registryPackages,
    )
    await mkdir(dirname(routerPath), { recursive: true })
    await writeFile(routerPath, one.find((f) => f.targetPath === routerPath)!.content)

    // A later inject enables the Device routes alongside the existing mounts.
    const next = await synthesizeProjectFiles(
      [userPlan, devicePlan],
      ['@molecule/api-resource-user', '@molecule/api-resource-device', '@molecule/api-resource'],
      projectDir,
      registryPackages,
      undefined,
      { optionalFeatures: new Set(['devices']) },
    )
    const extended = next.find((f) => f.targetPath === routerPath)
    expect(extended?.content).toContain('requestHandlerMap as Device')
    expect(extended?.content).toContain('router.use(resourceUserRouter)')
  })

  it('writes the untouched placeholder, but never overwrites a router the app owns', async () => {
    const placeholderDir = join(tempDir, 'router-placeholder')
    const placeholderPath = join(placeholderDir, 'src', 'App', 'router.ts')
    await mkdir(dirname(placeholderPath), { recursive: true })
    await writeFile(
      placeholderPath,
      "import { Router } from 'express'\n\nexport const router = Router()\n",
    )
    const placeholder = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource'],
      placeholderDir,
      registryPackages,
    )
    expect(placeholder.find((f) => f.targetPath === placeholderPath)).toBeDefined()

    const appOwnedDir = join(tempDir, 'router-app-owned')
    const appOwnedPath = join(appOwnedDir, 'src', 'App', 'router.ts')
    await mkdir(dirname(appOwnedPath), { recursive: true })
    await writeFile(
      appOwnedPath,
      "import { Router } from 'express'\n\nexport const router = Router()\nrouter.use(app)\n",
    )
    const appOwned = await synthesizeProjectFiles(
      [userPlan],
      ['@molecule/api-resource-user', '@molecule/api-resource'],
      appOwnedDir,
      registryPackages,
    )
    expect(appOwned.find((f) => f.targetPath === appOwnedPath)).toBeUndefined()
  })
})

// ============================================================================
// generateBondsIndexContent
// ============================================================================

describe('generateBondsIndexContent', () => {
  it('generates empty bonds index when no setups', () => {
    const content = generateBondsIndexContent([], [])
    expect(content).toContain('setupBonds')
    expect(content).toContain('No providers to wire')
  })

  it('generates index with bond setups', () => {
    const setups: BondSetup[] = [
      {
        providerPackage: '@molecule/api-oauth-github',
        interfacePackage: '@molecule/api-oauth',
        interfaceType: 'oauth',
        setupCode: 'mock',
      },
      {
        providerPackage: '@molecule/api-emails-sendgrid',
        interfacePackage: '@molecule/api-emails',
        interfaceType: 'email',
        setupCode: 'mock',
      },
    ]

    const content = generateBondsIndexContent(setups)
    expect(content).toContain('setupOauthGithub')
    expect(content).toContain('setupEmailsSendgrid')
    expect(content).toContain("from './oauth-github.js'")
    expect(content).toContain("from './emails-sendgrid.js'")
    expect(content).toContain('export async function setupBonds')
  })

  it('puts service bonds before provider bonds', () => {
    const setups: BondSetup[] = [
      {
        providerPackage: '@molecule/api-oauth-github',
        interfacePackage: '@molecule/api-oauth',
        interfaceType: 'oauth',
        setupCode: 'mock',
      },
    ]

    const content = generateBondsIndexContent(setups, ['service-device', 'service-payment'])
    const serviceDeviceIdx = content.indexOf('setupServiceDevice()')
    const oauthIdx = content.indexOf('setupOauthGithub()')
    expect(serviceDeviceIdx).toBeLessThan(oauthIdx)
  })

  it('does not re-export bond modules (avoids TS2308 conflicts)', () => {
    const setups: BondSetup[] = [
      {
        providerPackage: '@molecule/api-emails-mailgun',
        interfacePackage: '@molecule/api-emails',
        interfaceType: 'email',
        setupCode: 'mock',
      },
    ]

    const content = generateBondsIndexContent(setups)
    expect(content).not.toContain("export * from './emails-mailgun.js'")
    expect(content).toContain("import { setupEmailsMailgun } from './emails-mailgun.js'")
  })

  it('wires setupEntitlements when @molecule/api-entitlements is in allMolecules', () => {
    const setups: BondSetup[] = [
      {
        providerPackage: '@molecule/api-payments-stripe',
        interfacePackage: '@molecule/api-payments',
        interfaceType: 'payments',
        setupCode: 'mock',
      },
    ]

    const content = generateBondsIndexContent(
      setups,
      [],
      [],
      ['@molecule/api-secrets', '@molecule/api-entitlements', '@molecule/api-payments-stripe'],
    )

    expect(content).toContain("import { setupEntitlements } from '../tiers.js'")
    expect(content).toContain('setupEntitlements()')
    // Order: setupEntitlements should come after secrets resolveAll and before provider bonds.
    const resolveIdx = content.indexOf('resolveAll(')
    const entitlementsIdx = content.indexOf('setupEntitlements()')
    const paymentsIdx = content.indexOf('setupPaymentsStripe()')
    expect(resolveIdx).toBeGreaterThanOrEqual(0)
    expect(entitlementsIdx).toBeGreaterThan(resolveIdx)
    expect(paymentsIdx).toBeGreaterThan(entitlementsIdx)
  })

  it('awaits every setup it calls', () => {
    // A setup may bond its provider only after its own `await`, so a bare call let
    // `setupBonds()` resolve before that provider existed, and let a failing setup
    // reject outside the boot path.
    const content = generateBondsIndexContent(
      [
        {
          providerPackage: '@molecule/api-secrets-env',
          interfacePackage: '@molecule/api-secrets',
          interfaceType: 'secrets',
          setupCode: 'mock',
        },
        {
          providerPackage: '@molecule/api-payments-stripe',
          interfacePackage: '@molecule/api-payments',
          interfaceType: 'payments',
          setupCode: 'mock',
        },
      ],
      [],
      ['STRIPE_SECRET_KEY'],
      ['@molecule/api-secrets', '@molecule/api-entitlements', '@molecule/api-payments-stripe'],
    )

    expect(content.split('\n').filter((line) => /^\s+setup[A-Z]\w*\(/.test(line))).toEqual([])
    expect(content).toMatch(/^ {2}await setupSecretsEnv\(\)$/m)
    expect(content).toMatch(/^ {2}await setupEntitlements\(\)$/m)
    expect(content).toMatch(/^ {2}await setupPaymentsStripe\(\)$/m)
  })

  it('omits entitlements wiring when @molecule/api-entitlements is not selected', () => {
    const setups: BondSetup[] = [
      {
        providerPackage: '@molecule/api-payments-stripe',
        interfacePackage: '@molecule/api-payments',
        interfaceType: 'payments',
        setupCode: 'mock',
      },
    ]

    const content = generateBondsIndexContent(setups, [], [], ['@molecule/api-payments-stripe'])

    expect(content).not.toContain("from '../tiers.js'")
    expect(content).not.toContain('setupEntitlements()')
  })

  // Harness eval `add`, 2026-11-23: a project Molecule did not create has no
  // @molecule/api-secrets unless it added one, and the import failed its build (TS2307).
  it('resolves secrets only in a project that depends on @molecule/api-secrets', () => {
    const setups: BondSetup[] = [
      {
        providerPackage: '@molecule/api-uploads-filesystem',
        interfacePackage: '@molecule/api-uploads',
        interfaceType: 'uploads',
        setupCode: 'mock',
      },
    ]
    const without = generateBondsIndexContent(setups, [], [], ['@molecule/api-uploads-filesystem'])
    expect(without).not.toContain('@molecule/api-secrets')
    expect(without).not.toContain('resolveAll')
    expect(without).toContain('Promise<void> {\n  await setupUploadsFilesystem()\n}')
    const withSecrets = generateBondsIndexContent(
      setups,
      [],
      [],
      ['@molecule/api-secrets', '@molecule/api-uploads-filesystem'],
    )
    expect(withSecrets).toContain("import { resolveAll } from '@molecule/api-secrets'")
    expect(withSecrets).toContain('  await resolveAll()\n  await setupUploadsFilesystem()')
  })
})

// ============================================================================
// synthesizeAppProjectFiles — service worker generation
// ============================================================================

describe('synthesizeAppProjectFiles', () => {
  const makePlan = (molecule: string, bondSetup?: BondSetup): InjectionPlan => ({
    molecule,
    moleculePackage: {
      name: molecule,
      version: '1.0.0',
      type: 'core',
      routes: [],
      tables: [],
      exports: [],
      path: '/tmp/test-app',
    },
    files: [],
    dependencies: [],
    migrations: [],
    bondSetup: bondSetup ?? null,
    conflicts: [],
  })

  it('leaves service-worker generation to the app build even when push is selected', () => {
    const packages = ['@molecule/app-version', '@molecule/app-push']
    const files = synthesizeAppProjectFiles(
      packages.map((name) => makePlan(name)),
      packages,
      '/tmp/test-app',
      registryPackages,
    )
    expect(files.some(({ targetPath }) => targetPath.endsWith('service-worker.ts'))).toBe(false)
  })

  it('always generates bonds/index.ts', () => {
    const plans = [makePlan('@molecule/app-version')]
    const molecules = ['@molecule/app-version']

    const files = synthesizeAppProjectFiles(plans, molecules, '/tmp/test-app', registryPackages)

    const bondsFile = files.find((f) => f.targetPath.endsWith('bonds/index.ts'))
    expect(bondsFile).toBeDefined()
    expect(bondsFile!.content).toContain('setupProviders')
  })

  it('re-exports providers with appBondSetup.reExport from registry', () => {
    // Create a plan with a bond setup that has appBondSetup metadata via the registry
    const themePlan: InjectionPlan = {
      molecule: '@molecule/app-theme-css-variables',
      moleculePackage: {
        name: '@molecule/app-theme-css-variables',
        version: '1.0.0',
        type: 'provider',
        routes: [],
        tables: [],
        exports: ['createCSSVariablesThemeProvider', 'lightTheme', 'darkTheme'],
        path: '/tmp/test-app',
        molecule: {
          category: 'theme',
          implements: '@molecule/app-theme',
          appBondSetup: {
            exportName: 'themeProvider',
            reExport: true,
            generatorType: 'theme',
          },
        },
      },
      files: [],
      dependencies: [],
      migrations: [],
      bondSetup: {
        providerPackage: '@molecule/app-theme-css-variables',
        interfacePackage: '@molecule/app-theme',
        interfaceType: 'theme',
        setupCode: 'mock',
      },
      conflicts: [],
    }

    const files = synthesizeAppProjectFiles(
      [themePlan],
      ['@molecule/app-theme-css-variables', '@molecule/app-theme'],
      '/tmp/test-app',
      registryPackages,
    )

    const bondsFile = files.find((f) => f.targetPath.endsWith('bonds/index.ts'))
    expect(bondsFile).toBeDefined()
    expect(bondsFile!.content).toContain(
      "export { themeProvider } from './app-theme-css-variables.js'",
    )
  })

  it('writes the bonds under the shared-code root and no test files (OLD MUSTFAIL)', () => {
    // `lib` is SvelteKit's `sharedCodeDir` (registry): the bonds land in `src/lib/bonds`.
    for (const shared of ['lib', undefined]) {
      const files = synthesizeAppProjectFiles(
        [makePlan('@molecule/app-version')],
        ['@molecule/app-version'],
        '/tmp/test-app',
        registryPackages,
        shared,
      )
      const paths = files.map((f) => f.targetPath)
      expect(paths).toContain(
        join('/tmp/test-app', 'src', ...(shared ? [shared] : []), 'bonds', 'index.ts'),
      )
      expect(paths.filter((p) => /__tests__|\.test\./.test(p))).toEqual([])
    }
  })

  it('rewrites the named-provider list in the shared config the scaffold writes', async () => {
    // Same root again: `copyTemplateFiles` puts config.ts under `src/lib` for
    // SvelteKit. The rewrite read `src/config.ts`, hit ENOENT and its catch
    // swallowed it — so the app's `oauthProviders` list stayed empty while the
    // providers were bonded: a sign-in surface with no buttons.
    const project = await mkdtemp(join(tmpdir(), 'mlcl-app-synth-'))
    try {
      const configPath = join(project, 'src', 'lib', 'config.ts')
      await mkdir(dirname(configPath), { recursive: true })
      await writeFile(configPath, 'export const config = {\n  oauthProviders: [],\n}\n')

      const files = synthesizeAppProjectFiles(
        [],
        ['@molecule/api-oauth-github'],
        project,
        registryPackages,
        'lib',
      )

      const updated = files.find((f) => f.targetPath.endsWith('config.ts'))
      expect(updated?.targetPath).toBe(configPath)
      expect(updated?.content).toContain("oauthProviders: ['github']")
    } finally {
      await rm(project, { recursive: true, force: true })
    }
  })

  it('wires nothing for a defaultBond whose defaultBondSetup is missing', () => {
    // `defaultBond` and `defaultBondSetup` are independent optionals. Registering
    // the bond name before knowing a setup file would be written emitted
    // `import { setupFakeBond } from './fake-bond.js'` into bonds/index.ts for a
    // module nothing generates — TS2307, then ERR_MODULE_NOT_FOUND on boot.
    const unpaired: InferredPackage = {
      name: '@molecule/app-fake-default',
      version: '1.0.0',
      description: '',
      dependencies: {},
      peerDependencies: {},
      type: 'core',
      routes: [],
      tables: [],
      exports: [],
      path: '/tmp/test-app',
      molecule: {
        type: 'core',
        category: 'fake-cat',
        label: 'Fake',
        defaultBond: 'fake-bond',
        // deliberately NO defaultBondSetup
      },
    }

    const files = synthesizeAppProjectFiles([], ['@molecule/app-fake-default'], '/tmp/test-app', [
      unpaired,
    ])

    expect(files.map((f) => f.targetPath)).not.toContain(
      join('/tmp/test-app', 'src', 'bonds', 'fake-bond.ts'),
    )
    const index = files.find((f) => f.targetPath.endsWith('bonds/index.ts'))
    expect(index?.content ?? '', 'no import of a file nothing generated').not.toContain(
      './fake-bond.js',
    )
  })

  it('omits the Theme type import when the project has no theme.css color overrides', async () => {
    // tempDir ships no theme.css, so the generated theme bond takes the
    // no-custom-colors branch and never declares a typed `Theme` constant.
    // The import must not be emitted, or the scaffolded app fails tsc with
    // TS6133 'Theme is declared but its value is never read'.
    const themePkg = registryPackages.find((p) => p.name === '@molecule/app-theme-css-variables')
    expect(themePkg).toBeDefined()

    const content = await generateBondSetupCode(
      themePkg!,
      'app-theme-css-variables',
      '@molecule/app-theme',
      tempDir,
    )

    expect(content).toContain('themeProvider')
    expect(content).not.toContain('import type { Theme }')
  })

  it('reads the palette from the workspace theme.css, never a sibling directory', async () => {
    // `projectPath` is the app WORKSPACE (see CLAUDE.md rule 7), so its palette
    // is exactly `<workspace>/src/theme.css`. The two other candidates the
    // reader used to probe were guesses: one keyed on the USER's project name
    // inside mlcl's own `templates/apps/` (no template ships a root
    // theme.css, so it matched nothing — and would have silently adopted a
    // flagship's palette for a custom app that happened to share its name),
    // the other `<parent>/app/src/theme.css`, which for an app-only project
    // reads a SIBLING directory's palette.
    const themePkg = registryPackages.find((p) => p.name === '@molecule/app-theme-css-variables')
    expect(themePkg).toBeDefined()

    const root = join(tempDir, 'theme-sibling')
    const workspace = join(root, 'myapp')
    await mkdir(join(root, 'app', 'src'), { recursive: true })
    await mkdir(join(workspace, 'src'), { recursive: true })
    // The sibling `app/` the removed `<parent>/app/src/theme.css` candidate
    // resolved to.
    await writeFile(
      join(root, 'app', 'src', 'theme.css'),
      ':root { --mol-color-primary: #abcdef; }\n',
    )

    const withoutOwnPalette = await generateBondSetupCode(
      themePkg!,
      'app-theme-css-variables',
      '@molecule/app-theme',
      workspace,
    )
    expect(withoutOwnPalette).not.toContain('#abcdef')

    // The positive twin: the workspace's OWN palette is the one applied.
    await writeFile(
      join(workspace, 'src', 'theme.css'),
      ':root { --mol-color-primary: #123456; }\n',
    )
    const withOwnPalette = await generateBondSetupCode(
      themePkg!,
      'app-theme-css-variables',
      '@molecule/app-theme',
      workspace,
    )
    expect(withOwnPalette).toContain("primary: '#123456'")
    expect(withOwnPalette).not.toContain('#abcdef')
  })

  it('Wave 29d: generates CSP-safe theme bond (applyToDocument: false + applyMode/data-mol-mode sync) across all web branches without runtime <style> injection', async () => {
    const themePkg = registryPackages.find((p) => p.name === '@molecule/app-theme-css-variables')
    expect(themePkg).toBeDefined()

    // 1. Default provider WITHOUT custom theme.css colors.
    const plainWs = join(tempDir, 'theme-csp-plain')
    await mkdir(join(plainWs, 'src'), { recursive: true })
    const plainCode = await generateBondSetupCode(
      themePkg!,
      'app-theme-css-variables',
      '@molecule/app-theme',
      plainWs,
    )
    expect(plainCode).toContain('applyToDocument: false,')
    expect(plainCode).toContain("import { applyMode } from '@molecule/app-styling'")
    expect(plainCode).toContain("root.setAttribute('data-mol-theme', theme.name)")
    expect(plainCode).toContain("root.setAttribute('data-mol-mode', theme.mode)")
    expect(plainCode).toContain('applyMode(root, theme.mode)')
    expect(plainCode).toContain('themeProvider.subscribe(applyDocumentThemeMode)')
    expect(plainCode).not.toContain('import type { Theme }')
    expect(plainCode).not.toContain('\u2014')

    // 2. Default provider WITH custom theme.css colors.
    const customWs = join(tempDir, 'theme-csp-custom')
    await mkdir(join(customWs, 'src'), { recursive: true })
    await writeFile(
      join(customWs, 'src', 'theme.css'),
      ':root { --mol-color-primary: #1a8917; }\n[data-mol-mode="dark"] { --mol-color-primary: #4ade80; }\n',
    )
    const customCode = await generateBondSetupCode(
      themePkg!,
      'app-theme-css-variables',
      '@molecule/app-theme',
      customWs,
    )
    expect(customCode).toContain("import type { Theme } from '@molecule/app-theme'")
    expect(customCode).toContain("primary: '#1a8917'")
    expect(customCode).toContain('applyToDocument: false,')
    expect(customCode).toContain("import { applyMode } from '@molecule/app-styling'")
    expect(customCode).toContain('applyMode(root, theme.mode)')
    expect(customCode).not.toContain('\u2014')

    // 3. Real runtime check: importing the generated bond performs zero DOM writes, and calling
    //    setupAppThemeCssVariables() + toggleMode() updates data-mol-mode/data-mol-theme/applyMode
    //    while NEVER creating an inline <style> tag (0 CSP style-src violations).
    const bondFile = join(customWs, 'src', 'app-theme-css-variables.ts')
    await writeFile(bondFile, customCode)
    const attrs: Record<string, string> = {}
    const createElementSpy = vi.fn(() => {
      throw new Error('CSP violation: unexpected <style> element creation')
    })
    const modeCalls: Array<[unknown, string]> = []
    const stylingMod = await import('@molecule/app-styling')
    stylingMod.setModeMarker((root, mode) => {
      modeCalls.push([root, mode])
    })
    const docStub = {
      documentElement: {
        setAttribute: (k: string, v: string) => {
          attrs[k] = v
        },
        classList: { toggle: vi.fn() },
      },
      head: { firstChild: null, insertBefore: vi.fn() },
      createElement: createElementSpy,
      getElementById: vi.fn(() => null),
    }
    vi.stubGlobal('document', docStub)
    try {
      const { pathToFileURL } = await import('node:url')
      const mod = (await import(`${pathToFileURL(bondFile).href}?t=${Date.now()}`)) as {
        themeProvider: { toggleMode: () => void; setTheme: (name: string) => void }
        setupAppThemeCssVariables: () => void
      }
      // Import-only must perform zero DOM writes.
      expect(createElementSpy).not.toHaveBeenCalled()
      expect(Object.keys(attrs)).toEqual([])
      expect(modeCalls).toEqual([])

      // Setup syncs initial mode without creating <style>.
      mod.setupAppThemeCssVariables()
      expect(createElementSpy).not.toHaveBeenCalled()
      expect(attrs['data-mol-theme']).toBe('light')
      expect(attrs['data-mol-mode']).toBe('light')
      expect(modeCalls.at(-1)?.[1]).toBe('light')

      // Toggling dark mode updates attributes + applyMode with zero <style> injection.
      mod.themeProvider.toggleMode()
      expect(createElementSpy).not.toHaveBeenCalled()
      expect(attrs['data-mol-theme']).toBe('dark')
      expect(attrs['data-mol-mode']).toBe('dark')
      expect(modeCalls.at(-1)?.[1]).toBe('dark')

      // Repeated setup calls do not leak duplicate subscriptions.
      const beforeCount = modeCalls.length
      mod.setupAppThemeCssVariables()
      mod.themeProvider.toggleMode()
      expect(modeCalls.length - beforeCount).toBe(2)
      expect(attrs['data-mol-mode']).toBe('light')
    } finally {
      stylingMod.setModeMarker(null)
      vi.unstubAllGlobals()
    }

    // 4. Strict TypeScript compilation check against real @molecule packages (0 errors, including noUnusedLocals).
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    if (
      existsSync(join(workspaceRoot, 'node_modules', '@molecule', 'app-theme-css-variables')) &&
      existsSync(join(workspaceRoot, 'node_modules', '@molecule', 'app-styling')) &&
      existsSync(join(workspaceRoot, 'node_modules', '@molecule', 'app-theme'))
    ) {
      const { ts } = await import('ts-morph')
      for (const [label, code] of [
        ['plain', plainCode],
        ['custom', customCode],
      ] as const) {
        const virtualPath = join(workspaceRoot, `__theme_csp_${label}_check__.ts`)
        const opts: Parameters<typeof ts.createCompilerHost>[0] = {
          target: ts.ScriptTarget.ESNext,
          module: ts.ModuleKind.NodeNext,
          moduleResolution: ts.ModuleResolutionKind.NodeNext,
          strict: true,
          noUnusedLocals: true,
          noUnusedParameters: true,
          skipLibCheck: true,
          noEmit: true,
        }
        const host = ts.createCompilerHost(opts)
        const origGet = host.getSourceFile.bind(host)
        const origExists = host.fileExists.bind(host)
        const origRead = host.readFile.bind(host)
        host.getSourceFile = (fileName, lang, onErr, shouldCreate) =>
          fileName === virtualPath
            ? ts.createSourceFile(fileName, code, lang, true)
            : origGet(fileName, lang, onErr, shouldCreate)
        host.fileExists = (fileName) => fileName === virtualPath || origExists(fileName)
        host.readFile = (fileName) => (fileName === virtualPath ? code : origRead(fileName))
        const domLibPath = join(workspaceRoot, 'node_modules', 'typescript', 'lib', 'lib.dom.d.ts')
        const rootNames = existsSync(domLibPath) ? [virtualPath, domLibPath] : [virtualPath]
        const program = ts.createProgram(rootNames, opts, host)
        const sf = program.getSourceFile(virtualPath)!
        const diags = [
          ...program.getSyntacticDiagnostics(sf),
          ...program.getSemanticDiagnostics(sf),
        ].map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`)
        expect(diags, `${label} generated theme bond must compile strictly`).toEqual([])
      }
    }
  })

  it('emits the deferred-attach stub for realtime bonds (bondSetup.generatorType=realtime-deferred)', async () => {
    // Zero-config createProvider() binds nothing and silently waits for an
    // attach that only happens when the scaffolded server calls
    // attachHttpServer — the registry marks the realtime bonds
    // realtime-deferred so the stub defers explicitly and server.ts.tpl
    // attaches the bonded provider to the API's HTTP server. Without this,
    // a fresh scaffold's SSE/ws realtime is dead (no port bound, never
    // attached).
    const cases: Array<[string, string]> = [
      ['@molecule/api-realtime-socketio', 'realtime-socketio'],
      ['@molecule/api-realtime-sse', 'realtime-sse'],
      ['@molecule/api-realtime-ws', 'realtime-ws'],
    ]
    for (const [name, bondName] of cases) {
      const pkg = registryPackages.find((p) => p.name === name)
      expect(pkg, `${name} present in registry`).toBeDefined()

      const content = await generateBondSetupCode(pkg!, bondName, '@molecule/api-realtime', tempDir)

      expect(content).toContain("import { setProvider } from '@molecule/api-realtime'")
      expect(content).toContain('createProvider({ deferAttach: true })')
      expect(content).not.toContain('setProvider(createProvider())')
    }
  })

  it('passes the app base path to setFont for font bonds', async () => {
    // Local faces load from `<basePath>fonts/<file>`; a site served under a
    // sub-path (Vite `base`) 404s every face at `/fonts/…` unless the app
    // passes the base. Only the app knows it (import.meta.env.BASE_URL), so
    // the generated bond file passes it (X0 x17/x18: every e2e test failed the
    // console guard on the Arimo 404 under BASE_PATH=/blog).
    const pkg = registryPackages.find((p) => p.name === '@molecule/app-fonts-arimo')
    expect(pkg, '@molecule/app-fonts-arimo present in registry').toBeDefined()

    const content = await generateBondSetupCode(
      pkg!,
      'app-fonts-arimo',
      '@molecule/app-fonts',
      tempDir,
    )

    expect(content).toContain("import { setFont } from '@molecule/app-fonts'")
    expect(content).toContain('setFont(font, { basePath: import.meta.env.BASE_URL })')
    expect(content).not.toContain('setFont(font)\n')
  })

  it('does not re-export providers without appBondSetup.reExport', () => {
    // Create a plan with a bond setup that does NOT have reExport
    const customPlan: InjectionPlan = {
      molecule: '@molecule/app-custom-bond',
      moleculePackage: {
        name: '@molecule/app-custom-bond',
        version: '1.0.0',
        type: 'provider',
        routes: [],
        tables: [],
        exports: ['provider'],
        path: '/tmp/test-app',
        molecule: {
          category: 'custom',
          implements: '@molecule/app-custom',
        },
      },
      files: [],
      dependencies: [],
      migrations: [],
      bondSetup: {
        providerPackage: '@molecule/app-custom-bond',
        interfacePackage: '@molecule/app-custom',
        interfaceType: 'custom',
        setupCode: 'mock',
      },
      conflicts: [],
    }

    const files = synthesizeAppProjectFiles(
      [customPlan],
      ['@molecule/app-custom-bond'],
      '/tmp/test-app',
      registryPackages,
    )

    const bondsFile = files.find((f) => f.targetPath.endsWith('bonds/index.ts'))
    expect(bondsFile).toBeDefined()
    // Should NOT have a re-export since there's no appBondSetup.reExport
    expect(bondsFile!.content).not.toContain('export {')
  })

  it('re-exports default bond from core package appBondSetup', () => {
    // When no provider bond exists but core package has defaultBond + appBondSetup,
    // the default bond setup file and re-export should be generated.
    const plans = [makePlan('@molecule/app-auth')]
    const molecules = ['@molecule/app-auth']

    const files = synthesizeAppProjectFiles(plans, molecules, '/tmp/test-app', registryPackages)

    const bondsFile = files.find((f) => f.targetPath.endsWith('bonds/index.ts'))
    expect(bondsFile).toBeDefined()
    // @molecule/app-auth has defaultBond: 'auth-default' and appBondSetup.exportName: 'authClient'
    expect(bondsFile!.content).toContain("export { authClient } from './auth-default.js'")
  })

  it('bonds the shared http client with the app API prefix', () => {
    // Without a bond, `getClient()` mints a client with `baseURL: ''`, so
    // `getClient().get('/articles')` requests the PAGE origin — Vite answers its
    // own index.html with a 200 and the HTML arrives as `data` (xr-molecule-flash-m126
    // spent 6.5 minutes and 22 probe scripts on exactly that). The scaffold's API
    // mounts under `/api` and its config already exports `API_BASE_URL`, so the
    // generated bond reads it instead of hardcoding a prefix.
    const files = synthesizeAppProjectFiles(
      [],
      ['@molecule/app-http'],
      '/tmp/test-app',
      registryPackages,
    )

    const bond = files.find((f) => f.targetPath.endsWith(join('bonds', 'http-default.ts')))
    expect(bond, 'a default http bond is generated').toBeDefined()
    expect(bond!.content).toContain("import { API_BASE_URL } from '../config.js'")
    expect(bond!.content).toContain('baseURL: API_BASE_URL')

    const bondsFile = files.find((f) => f.targetPath.endsWith('bonds/index.ts'))
    expect(bondsFile!.content).toContain("import { setupHttpDefault } from './http-default.js'")
    expect(bondsFile!.content).toContain('setupHttpDefault()')
  })

  it('attaches the live auth token source and restore gate to every bonded http client', () => {
    // The generated bond used a private interceptor on only the client created in this file.
    // A provider/client bonded later missed the session token entirely, even though app-http's
    // public setAuthTokenSource contract already handles current AND later clients. The source
    // belongs in the generated setup; the transport (not a second header writer) owns the
    // configured Authorization scheme.
    const files = synthesizeAppProjectFiles(
      [],
      ['@molecule/app-http', '@molecule/app-auth'],
      '/tmp/test-app',
      registryPackages,
    )

    const bond = files.find((f) => f.targetPath.endsWith(join('bonds', 'http-default.ts')))
    expect(bond, 'a default http bond is generated').toBeDefined()
    expect(bond!.content).toContain("import { authClient } from './auth-default.js'")
    expect(bond!.content).toContain('setAuthTokenSource(() => authClient.getAccessToken())')
    expect(bond!.content).toContain('authScheme: authConfig.authScheme')
    expect(bond!.content).toContain(
      'setAuthGate(() => authClient.whenRestored?.() ?? Promise.resolve())',
    )
    // The header shows the client's declared API, interceptors included; the code uses none.
    expect(executableCode(bond!.content)).not.toContain('addRequestInterceptor')
  })

  it('marks every cached read stale after a write when the app has a read cache, and only then', () => {
    // xr-molecule-flash-l1818: the editor read an article into the shared query cache, the save
    // removed its tags, and the article page mounted the same key inside the five-minute
    // freshness window and still showed both tags. The app's one HTTP client sees every write.
    const withCache = synthesizeAppProjectFiles(
      [],
      ['@molecule/app-http', '@molecule/app-query'],
      '/tmp/test-app',
      registryPackages,
    ).find((f) => f.targetPath.endsWith(join('bonds', 'http-default.ts')))!.content
    expect(withCache).toContain("import { getQueryClient } from '@molecule/app-query'")
    expect(withCache).toContain('httpClient.addResponseInterceptor((response) => {')
    expect(withCache).toContain('if (!/^(?:GET|HEAD|OPTIONS)$/i.test(response.config.method)) {')
    expect(withCache).toContain('getQueryClient().clear()')
    expect(withCache).toContain('getQueryClient().invalidate([])')
    const authBoundaryRe = /\/users(?:\/(?:log-?in|log-?out|oauth)|$)/i
    expect(withCache).toContain(authBoundaryRe.toString())
    expect(authBoundaryRe.test('/users/log-out')).toBe(true)
    expect(authBoundaryRe.test('/users/logout')).toBe(true)
    expect(authBoundaryRe.test('/users/log-in')).toBe(true)
    expect(authBoundaryRe.test('/users/login')).toBe(true)
    expect(authBoundaryRe.test('/users')).toBe(true)

    const without = synthesizeAppProjectFiles(
      [],
      ['@molecule/app-http'],
      '/tmp/test-app',
      registryPackages,
    ).find((f) => f.targetPath.endsWith(join('bonds', 'http-default.ts')))!.content
    expect(without).not.toContain('@molecule/app-query')
    expect(executableCode(without)).not.toContain('addResponseInterceptor')

    // When both @molecule/app-auth and @molecule/app-query are present, auth boundary events
    // must also clear the query cache directly (app-auth uses native fetch, bypassing httpClient),
    // and 401 auth errors on httpClient must trigger validateSession().
    const withAuthAndCache = synthesizeAppProjectFiles(
      [],
      ['@molecule/app-auth', '@molecule/app-http', '@molecule/app-query'],
      '/tmp/test-app',
      registryPackages,
    ).find((f) => f.targetPath.endsWith(join('bonds', 'http-default.ts')))!.content
    expect(withAuthAndCache).toContain('authClient.addEventListener((event) => {')
    expect(withAuthAndCache).toContain('getQueryClient().clear()')
    expect(withAuthAndCache).toContain('httpClient.onAuthError(() => {')
    expect(withAuthAndCache).toContain('authClient.validateSession?.()')
  })

  it('runs the HTTP bond setup before the auth bond that mirrors its token into it', () => {
    // xr-molecule-flash-m156 (+16:15): 14 of 15 Playwright failures were one 401. The
    // registry lists app-auth before app-http, and setup calls were emitted in that
    // order — `setupAuthDefault()` read `getClient()` while nothing was bonded, kept
    // the no-baseURL fallback, and mirrored the restored token into it; the scaffold's
    // real client was bonded afterwards and every request went out with no
    // `Authorization` header. `defaultBondSetup.setupAfter` states the dependency, and
    // the setup order is a topological sort over it.
    const files = synthesizeAppProjectFiles(
      [],
      ['@molecule/app-http', '@molecule/app-auth'],
      '/tmp/test-app',
      registryPackages,
    )

    const bondsFile = files.find((f) => f.targetPath.endsWith('bonds/index.ts'))
    const content = bondsFile!.content
    const http = content.indexOf('setupHttpDefault()')
    const auth = content.indexOf('setupAuthDefault()')
    expect(http).toBeGreaterThanOrEqual(0)
    expect(auth).toBeGreaterThanOrEqual(0)
    expect(http).toBeLessThan(auth)
  })

  it('imports no auth bond when the scaffold has none', () => {
    // The generated file must never name a module the same run did not write.
    const files = synthesizeAppProjectFiles(
      [],
      ['@molecule/app-http'],
      '/tmp/test-app',
      registryPackages,
    )

    const bond = files.find((f) => f.targetPath.endsWith(join('bonds', 'http-default.ts')))
    expect(bond).toBeDefined()
    expect(bond!.content).not.toContain('./auth-default.js')
    const executableBond = executableCode(bond!.content)
    expect(executableBond).not.toContain('addRequestInterceptor')
    expect(executableBond).not.toContain('setAuthTokenSource')
    expect(bond!.content).not.toContain('authScheme: authConfig.authScheme')
  })
})

// ============================================================================
// peerDependency version pinning
// ============================================================================

describe('peerDependency pinning', () => {
  /**
   * Build a minimal plan whose only effect is writing `dependencies` into the
   * target package.json, so the assertions are about pin resolution alone.
   */
  function makeDepsPlan(dependencies: InjectionPlan['dependencies']): InjectionPlan {
    return {
      molecule: '@molecule/test',
      moleculePackage: {
        name: '@molecule/test',
        version: '1.0.0',
        dependencies: {},
        peerDependencies: {},
        type: 'utility',
        routes: [],
        tables: [],
        exports: [],
        path: '/fake',
      },
      files: [],
      dependencies,
      migrations: [],
      bondSetup: null,
      conflicts: [],
    }
  }

  it('pins a @molecule peer to its registry override, not the peer-range floor', async () => {
    // Pick a real package whose registry override differs from the lockstep
    // default, and declare the peer with a range whose floor IS that default —
    // exactly the shape the fleet ships (e.g. @molecule/app-auth peers at
    // `^1.0.1` while moleculeVersions overrides it to 1.1.0). Reading the pair
    // from the registry keeps the test honest across release waves instead of
    // hardcoding two versions that may drift into being equal.
    const { default: defaultVersion, overrides } = loadMoleculeVersions()
    const overridden = Object.entries(overrides).find(([, v]) => v !== defaultVersion)
    expect(
      overridden,
      'registry has no @molecule override differing from the default',
    ).toBeDefined()
    const [peerName, overrideVersion] = overridden!

    const projectDir = join(tempDir, 'exec-test-peer-pin-override')
    await mkdir(projectDir, { recursive: true })
    await writeFile(join(projectDir, 'package.json'), JSON.stringify({ name: 'test' }))

    const plan = makeDepsPlan([
      { name: peerName, version: `^${defaultVersion}`, type: 'peerDependency' },
    ])

    const result = await executeInjection(plan, projectDir, { autoInstall: false })
    expect(result.success).toBe(true)

    const pkg = JSON.parse(await readFile(join(projectDir, 'package.json'), 'utf-8'))
    expect(pkg.dependencies[peerName]).toBe(overrideVersion)
    expect(pkg.dependencies[peerName]).toBe(getMoleculeVersion(peerName))
    // The floor of the declared range must NOT win.
    expect(pkg.dependencies[peerName]).not.toBe(defaultVersion)
  })

  it('pins a @molecule peer with no override to the lockstep default', async () => {
    const { default: defaultVersion, overrides } = loadMoleculeVersions()
    // Prefer a real registry package with no override; since the fleet-wide
    // pin bumps every registry package carries one, so fall back to a
    // synthetic @molecule name — getMoleculeVersion takes the same default
    // fallback path for any name without an override. Earlier incarnations
    // hardcoded `@molecule/app-theme`, then searched real packages, and both
    // went red over registry data, not behaviour.
    const realName = registryPackages
      .map((entry) => entry.name)
      .find((name) => overrides[name] === undefined)
    const peerName = realName ?? '@molecule/zz-test-no-override-fixture'

    const projectDir = join(tempDir, 'exec-test-peer-pin-default')
    await mkdir(projectDir, { recursive: true })
    await writeFile(join(projectDir, 'package.json'), JSON.stringify({ name: 'test' }))

    // A deliberately ancient range floor: the registry, not the range, decides.
    const plan = makeDepsPlan([{ name: peerName, version: '^0.0.1', type: 'peerDependency' }])

    const result = await executeInjection(plan, projectDir, { autoInstall: false })
    expect(result.success).toBe(true)

    const pkg = JSON.parse(await readFile(join(projectDir, 'package.json'), 'utf-8'))
    expect(pkg.dependencies[peerName]).toBe(defaultVersion)
    expect(pkg.dependencies[peerName]).not.toBe('0.0.1')
  })

  it('pins registry-tracked external peers to their current exact pin and strips unknown ranges', async () => {
    const projectDir = join(tempDir, 'exec-test-peer-pin-external')
    await mkdir(projectDir, { recursive: true })
    await writeFile(join(projectDir, 'package.json'), JSON.stringify({ name: 'test' }))

    const plan = makeDepsPlan([
      { name: 'react', version: '^19.2.4', type: 'peerDependency' },
      { name: 'express', version: '>=5.0.0', type: 'peerDependency' },
      { name: 'zod', version: '^4.0.0', type: 'peerDependency' },
      { name: 'untracked-peer-lib', version: '^1.2.3', type: 'peerDependency' },
    ])

    const result = await executeInjection(plan, projectDir, { autoInstall: false })
    expect(result.success).toBe(true)

    const pkg = JSON.parse(await readFile(join(projectDir, 'package.json'), 'utf-8'))
    expect(pkg.dependencies.react).toMatch(/^19\.\d+\.\d+$/)
    expect(pkg.dependencies.express).toMatch(/^5\.\d+\.\d+$/)
    expect(pkg.dependencies.express).not.toBe('5.0.0')
    expect(pkg.dependencies.zod).toMatch(/^4\.\d+\.\d+$/)
    expect(pkg.dependencies.zod).not.toBe('4.0.0')
    expect(pkg.dependencies['untracked-peer-lib']).toBe('1.2.3')
  })

  it('pins a union peer range to its lowest floor — never ships a range as the pin', async () => {
    const projectDir = join(tempDir, 'exec-test-peer-pin-union')
    await mkdir(projectDir, { recursive: true })
    await writeFile(join(projectDir, 'package.json'), JSON.stringify({ name: 'test' }))

    // The shapes the fleet actually declares (express `^4 || ^5`, vite's
    // four-way union): stripping ONE leading operator left `4.0.0 || ^5.0.0`
    // in the target's dependencies — still a range, so npm resolved it at
    // install time in a manifest that must pin exact.
    const plan = makeDepsPlan([
      { name: 'express', version: '^4.0.0 || ^5.0.0', type: 'peerDependency' },
      { name: 'vite', version: '^5.0.0 || ^6.0.0 || ^7.0.0 || ^8.0.0', type: 'peerDependency' },
    ])

    const result = await executeInjection(plan, projectDir, { autoInstall: false })
    expect(result.success).toBe(true)

    const pkg = JSON.parse(await readFile(join(projectDir, 'package.json'), 'utf-8'))
    // The floor of a union is the lowest concrete version any alternative
    // admits — 4.0.0 for express, 5.0.0 for vite.
    expect(pkg.dependencies.express).toBe('4.0.0')
    expect(pkg.dependencies.vite).toBe('5.0.0')
    // Whatever the shape, the pin is a bare exact version — no operator, no `||`.
    for (const pin of [pkg.dependencies.express, pkg.dependencies.vite]) {
      expect(pin).toMatch(/^\d+\.\d+\.\d+$/)
    }
  })

  it('refuses a non-@molecule peer whose range has no concrete floor — no range is shipped', async () => {
    const projectDir = join(tempDir, 'exec-test-peer-pin-unpinnable')
    await mkdir(projectDir, { recursive: true })
    const original = JSON.stringify({ name: 'test', dependencies: {} }, null, 2) + '\n'
    await writeFile(join(projectDir, 'package.json'), original)

    const plan = makeDepsPlan([{ name: 'left-pad', version: '*', type: 'peerDependency' }])

    const result = await executeInjection(plan, projectDir, { autoInstall: false })
    expect(result.success).toBe(false)
    expect(result.errors.join('\n')).toContain('no concrete version floor')
    // The refusal rolls back: the manifest is the pre-injection bytes — an
    // unpinnable peer never lands as a range.
    expect(await readFile(join(projectDir, 'package.json'), 'utf-8')).toBe(original)
  })
})

// ============================================================================
// regular dependency version pinning
// ============================================================================

describe('regular dependency pinning', () => {
  /**
   * The same minimal plan the peer suite builds — the assertions are about pin
   * resolution alone. Regular dependencies reach this list from an injected
   * package's own installed package.json, where nothing forces them exact.
   */
  function makeDepsPlan(dependencies: InjectionPlan['dependencies']): InjectionPlan {
    return {
      molecule: '@molecule/test',
      moleculePackage: {
        name: '@molecule/test',
        version: '1.0.0',
        dependencies: {},
        peerDependencies: {},
        type: 'utility',
        routes: [],
        tables: [],
        exports: [],
        path: '/fake',
      },
      files: [],
      dependencies,
      migrations: [],
      bondSetup: null,
      conflicts: [],
    }
  }

  it('pins a ranged dependency from an injected package’s manifest to its floor', async () => {
    // A third-party / `file:` package is free to declare `"^1.3.0"` in its own
    // dependencies — planInjection reads it verbatim, and the write used to
    // carry the range straight into the generated manifest, where npm resolved
    // it at install time in a manifest that must pin exact.
    const projectDir = join(tempDir, 'exec-test-dep-pin-range')
    await mkdir(projectDir, { recursive: true })
    await writeFile(join(projectDir, 'package.json'), JSON.stringify({ name: 'test' }))

    const plan = makeDepsPlan([{ name: 'left-pad', version: '^1.3.0', type: 'dependency' }])

    const result = await executeInjection(plan, projectDir, { autoInstall: false })
    expect(result.success).toBe(true)

    const pkg = JSON.parse(await readFile(join(projectDir, 'package.json'), 'utf-8'))
    expect(pkg.dependencies['left-pad']).toBe('1.3.0')
  })

  it('keeps a @molecule dependency at the scanned version, and an exact version verbatim', async () => {
    const projectDir = join(tempDir, 'exec-test-dep-pin-verbatim')
    await mkdir(projectDir, { recursive: true })
    await writeFile(join(projectDir, 'package.json'), JSON.stringify({ name: 'test' }))

    const plan = makeDepsPlan([
      { name: '@molecule/api-logger', version: '1.2.3', type: 'dependency' },
      { name: 'ms', version: '2.1.3', type: 'dependency' },
    ])

    const result = await executeInjection(plan, projectDir, { autoInstall: false })
    expect(result.success).toBe(true)

    const pkg = JSON.parse(await readFile(join(projectDir, 'package.json'), 'utf-8'))
    // The injected package's own scanned pin is the truth for a @molecule
    // entry; an already-exact version passes through unchanged (no
    // over-tightening — the pin only rewrites RANGES).
    expect(pkg.dependencies['@molecule/api-logger']).toBe('1.2.3')
    expect(pkg.dependencies.ms).toBe('2.1.3')
  })

  it('refuses an unpinnable dependency and rolls the manifest back — no range is shipped', async () => {
    const projectDir = join(tempDir, 'exec-test-dep-pin-unpinnable')
    await mkdir(projectDir, { recursive: true })
    const original = JSON.stringify({ name: 'test', dependencies: {} }, null, 2) + '\n'
    await writeFile(join(projectDir, 'package.json'), original)

    const plan = makeDepsPlan([{ name: 'left-pad', version: '*', type: 'dependency' }])

    const result = await executeInjection(plan, projectDir, { autoInstall: false })
    expect(result.success).toBe(false)
    expect(result.errors.join('\n')).toContain('no concrete version floor')
    // The refusal rolls back: the manifest is the pre-injection bytes — an
    // unpinnable dependency never lands as a range.
    expect(await readFile(join(projectDir, 'package.json'), 'utf-8')).toBe(original)
  })
})

// ============================================================================
// a package declared as dev tooling brings dev tooling
// ============================================================================

describe('dependencies of a package declared in devDependencies', () => {
  /** A plan for `molecule` whose only effect is writing `dependencies`. */
  function planFor(molecule: string, dependencies: InjectionPlan['dependencies']): InjectionPlan {
    return {
      molecule,
      moleculePackage: {
        name: molecule,
        version: '1.0.0',
        dependencies: {},
        peerDependencies: {},
        type: 'utility',
        routes: [],
        tables: [],
        exports: [],
        path: '/fake',
      },
      files: [],
      dependencies,
      migrations: [],
      bondSetup: null,
      conflicts: [],
    }
  }

  /** What `mlcl create` plans for `@molecule/eslint-config`: itself, a dependency, peers. */
  const lintPlan = (): InjectionPlan =>
    planFor('@molecule/eslint-config', [
      { name: 'typescript-eslint', version: '8.72.0', type: 'dependency' },
      { name: 'eslint-plugin-jsx-a11y', version: '^6.10.2', type: 'peerDependency' },
      { name: 'eslint', version: '^10.0.0', type: 'peerDependency' },
      { name: '@molecule/eslint-config', version: '1.1.2', type: 'dependency' },
    ])

  async function project(name: string, manifest: object): Promise<string> {
    const dir = join(tempDir, name)
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, 'package.json'), JSON.stringify(manifest))
    return dir
  }

  interface Manifest {
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
  const readManifest = async (dir: string): Promise<Manifest> =>
    JSON.parse(await readFile(join(dir, 'package.json'), 'utf-8')) as Manifest

  it('writes them to devDependencies and leaves the package where the manifest declares it', async () => {
    const dir = await project('exec-test-dev-owned', {
      name: 'test',
      dependencies: { express: '5.2.1' },
      devDependencies: { '@molecule/eslint-config': '1.1.2', eslint: '10.0.3' },
    })

    const result = await executeInjection(lintPlan(), dir, { autoInstall: false })
    expect(result.success).toBe(true)

    const pkg = await readManifest(dir)
    // What a running app needs is unchanged: no linter reaches production.
    expect(pkg.dependencies).toEqual({ express: '5.2.1' })
    expect(pkg.devDependencies).toEqual({
      '@molecule/eslint-config': '1.1.2',
      eslint: '10.0.3', // already declared: its pin is kept
      'eslint-plugin-jsx-a11y': '6.10.2', // a peer range pins to its floor
      'typescript-eslint': '8.72.0',
    })
  })

  it('keeps a runtime declaration where it is instead of adding a dev copy', async () => {
    const dir = await project('exec-test-dev-owned-runtime-dep', {
      name: 'test',
      dependencies: { 'typescript-eslint': '8.70.0' },
      devDependencies: { '@molecule/eslint-config': '1.1.2' },
    })

    await executeInjection(lintPlan(), dir, { autoInstall: false })

    const pkg = await readManifest(dir)
    expect(pkg.dependencies?.['typescript-eslint']).toBe('8.70.0')
    expect(pkg.devDependencies ?? {}).not.toHaveProperty(['typescript-eslint'])
  })

  it('moves a dev entry to dependencies when a runtime package needs it, keeping one declaration', async () => {
    const dir = await project('exec-test-dev-then-runtime', {
      name: 'test',
      dependencies: { '@molecule/api-test-runtime': '1.0.0' },
      devDependencies: { '@molecule/eslint-config': '1.1.2' },
    })

    await executeInjection(lintPlan(), dir, { autoInstall: false })
    await executeInjection(
      planFor('@molecule/api-test-runtime', [
        { name: 'typescript-eslint', version: '8.72.1', type: 'dependency' },
        { name: '@molecule/api-test-runtime', version: '1.0.0', type: 'dependency' },
      ]),
      dir,
      { autoInstall: false },
    )

    const pkg = await readManifest(dir)
    expect(pkg.dependencies?.['typescript-eslint']).toBe('8.72.0')
    expect(pkg.devDependencies ?? {}).not.toHaveProperty(['typescript-eslint'])
  })

  it('still writes a runtime package and what it brings to dependencies', async () => {
    const dir = await project('exec-test-runtime-owned', {
      name: 'test',
      dependencies: { '@molecule/api-test-runtime': '1.0.0' },
    })

    await executeInjection(
      planFor('@molecule/api-test-runtime', [
        { name: 'ms', version: '2.1.3', type: 'dependency' },
        { name: 'left-pad', version: '^1.3.0', type: 'peerDependency' },
        { name: '@molecule/api-test-runtime', version: '1.0.0', type: 'dependency' },
      ]),
      dir,
      { autoInstall: false },
    )

    const pkg = await readManifest(dir)
    expect(pkg.dependencies).toEqual({
      '@molecule/api-test-runtime': '1.0.0',
      'left-pad': '1.3.0',
      ms: '2.1.3',
    })
    expect(pkg.devDependencies).toBeUndefined()
  })
})
