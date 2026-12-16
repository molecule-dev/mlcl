import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  type InjectionPlan,
  orderAndLinkPlannedMigrations,
  synthesizeProjectFiles,
} from '../injector.js'
import {
  copySqlSetupScripts,
  createApiProject,
  createFullStackProject,
  generateEnvFile,
} from '../scaffold.js'
import type { InferredPackage } from '../schema.js'

const makePlan = (molecule: string, migrations: InjectionPlan['migrations']): InjectionPlan => ({
  molecule,
  moleculePackage: {
    name: molecule,
    version: '1.0.0',
    path: `/fake/${molecule}`,
    type: 'resource',
    exports: [],
    hasRequestHandlerMap: false,
    hasRoutes: false,
    hasResource: false,
    tables: [],
    dependencies: {},
    peerDependencies: {},
  },
  dependencies: {},
  devDependencies: {},
  files: [],
  migrations,
  conflicts: [],
  warnings: [],
})

describe('orderAndLinkPlannedMigrations', () => {
  it('links authorId/userId foreign keys to users and topologically sorts users before dependents', () => {
    const articlesPlan = makePlan('@molecule/api-resource-article', [
      {
        name: '1000_create_articles_table.sql',
        tableName: 'articles',
        tables: ['articles', 'article_tags'],
        content: [
          'CREATE TABLE IF NOT EXISTS "articles" (',
          '  "id" UUID PRIMARY KEY,',
          '  "authorId" UUID NOT NULL,',
          '  "title" TEXT NOT NULL',
          ');',
        ].join('\n'),
      },
      {
        name: '1001_create_articles_status_table.sql',
        tableName: 'articles',
        tables: ['articles'],
        content: 'ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20);',
      },
    ])
    const commentsPlan = makePlan('@molecule/api-resource-comment', [
      {
        name: '1002_create_comments_table.sql',
        tableName: 'comments',
        tables: ['comments'],
        content: [
          'CREATE TABLE IF NOT EXISTS "comments" (',
          '  "id" UUID PRIMARY KEY,',
          '  "userId" UUID NOT NULL,',
          '  "parentId" UUID REFERENCES "comments"("id") ON DELETE CASCADE',
          ');',
        ].join('\n'),
      },
    ])
    const userPlan = makePlan('@molecule/api-resource-user', [
      {
        name: '1005_create_users_table.sql',
        tableName: 'users',
        tables: ['users'],
        content: 'CREATE TABLE IF NOT EXISTS "users" (\n  "id" UUID PRIMARY KEY\n);',
      },
      {
        name: '1006_create_usersSecrets_table.sql',
        tableName: 'usersSecrets',
        tables: ['usersSecrets'],
        content:
          'CREATE TABLE IF NOT EXISTS "usersSecrets" (\n  "id" uuid UNIQUE PRIMARY KEY NOT NULL,\n  "passwordHash" text\n);',
      },
    ])

    const plans = [articlesPlan, commentsPlan, userPlan]
    orderAndLinkPlannedMigrations(plans)

    expect(userPlan.migrations[1].content).toContain(
      '"id" uuid UNIQUE PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,',
    )

    expect(articlesPlan.migrations[0].content).toContain(
      '"authorId" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,',
    )
    expect(commentsPlan.migrations[0].content).toContain(
      '"userId" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,',
    )
    // Self-FK must not be double-annotated
    expect(commentsPlan.migrations[0].content.match(/REFERENCES "comments"/g)).toHaveLength(1)

    // Lexical order of filenames must put users FIRST, before articles/comments/usersSecrets,
    // and keep articles.sql before articles_status.sql.
    const sortedNames = plans.flatMap((p) => p.migrations.map((m) => m.name)).sort()
    expect(sortedNames[0]).toMatch(/_create_users_table\.sql$/)
    expect(sortedNames.findIndex((n) => n.endsWith('_create_articles_table.sql'))).toBeLessThan(
      sortedNames.findIndex((n) => n.endsWith('_create_articles_status_table.sql')),
    )
    expect(sortedNames.findIndex((n) => n.endsWith('_create_users_table.sql'))).toBeLessThan(
      sortedNames.findIndex((n) => n.endsWith('_create_usersSecrets_table.sql')),
    )
    expect(sortedNames.findIndex((n) => n.endsWith('_create_users_table.sql'))).toBeLessThan(
      sortedNames.findIndex((n) => n.endsWith('_create_comments_table.sql')),
    )
  })

  it('skips cascading FK injection when allowForeignKeyCascade is false', () => {
    const articlesPlan = makePlan('@molecule/api-resource-article', [
      {
        name: '1000_create_articles_table.sql',
        tableName: 'articles',
        tables: ['articles'],
        content: 'CREATE TABLE IF NOT EXISTS "articles" (\n  "authorId" UUID NOT NULL\n);',
      },
    ])
    const userPlan = makePlan('@molecule/api-resource-user', [
      {
        name: '1001_create_users_table.sql',
        tableName: 'users',
        tables: ['users'],
        content: 'CREATE TABLE IF NOT EXISTS "users" (\n  "id" UUID PRIMARY KEY\n);',
      },
    ])

    orderAndLinkPlannedMigrations([articlesPlan, userPlan], { allowForeignKeyCascade: false })
    expect(articlesPlan.migrations[0].content).not.toContain('ON DELETE CASCADE')
  })
})

describe('5/5 scaffold hardening (root start, express.d.ts, server.ts, no __setup__ SQL duplication)', () => {
  let workdir: string

  beforeEach(async () => {
    workdir = await mkdtemp(join(tmpdir(), 'mlcl-five-star-'))
  })

  afterEach(async () => {
    await rm(workdir, { recursive: true, force: true })
  })

  it('adds root npm start and emits api/src/types/express.d.ts for Express scaffolds', async () => {
    await createFullStackProject(workdir, 'demo-app', 'react', '', {}, [
      '@molecule/api-resource-user',
    ])
    const rootPkg = JSON.parse(await readFile(join(workdir, 'package.json'), 'utf-8')) as {
      scripts?: Record<string, string>
    }
    expect(rootPkg.scripts?.start).toBe('npm run start --workspace=api')

    const dtsPath = join(workdir, 'api', 'src', 'types', 'express.d.ts')
    expect(existsSync(dtsPath)).toBe(true)
    const dts = await readFile(dtsPath, 'utf-8')
    expect(dts).toContain("declare module 'express-serve-static-core'")
    expect(dts).toContain('session?:')

    const contractsPath = join(workdir, 'api', 'src', 'types', 'contracts.ts')
    const appApiTypesPath = join(workdir, 'app', 'src', 'types', 'api.d.ts')
    expect(existsSync(contractsPath)).toBe(true)
    expect(existsSync(appApiTypesPath)).toBe(true)
    expect(await readFile(appApiTypesPath, 'utf-8')).toContain(
      '../../../api/src/types/contracts.js',
    )

    const appTsx = await readFile(join(workdir, 'app', 'src', 'App.tsx'), 'utf-8')
    expect(appTsx).toContain("{ path: '*', access: 'public', element: <NotFound /> }")

    const authGuardTsx = await readFile(
      join(workdir, 'app', 'src', 'components', 'AuthGuard.tsx'),
      'utf-8',
    )
    expect(authGuardTsx).toContain('export function getSafeRedirectFrom(')
    expect(authGuardTsx).toContain("!rawFrom.startsWith('//')")
    expect(authGuardTsx).toContain("!rawFrom.includes('\\\\')")

    const loginTsx = await readFile(join(workdir, 'app', 'src', 'pages', 'Login.tsx'), 'utf-8')
    expect(loginTsx).toContain('getSafeRedirectFrom(location.state)')
    expect(loginTsx).not.toContain('function readRedirectFrom(')
    expect(loginTsx).not.toContain('location.state as ')
    expect(loginTsx).not.toContain('<h1 className={cm.srOnly}>')
    expect(loginTsx).toContain('<h1 className={cm.cn(cm.pageHeaderTitle, cm.authField)}>')
    expect(loginTsx).toContain('state={location.state}')
    expect(loginTsx).toContain('<Link')

    const signupTsx = await readFile(join(workdir, 'app', 'src', 'pages', 'Signup.tsx'), 'utf-8')
    expect(signupTsx).toContain('minLength={8}')
    expect(signupTsx).toContain('aria-describedby="signup-password-hint"')
    expect(signupTsx).toContain('getSafeRedirectFrom(location.state)')
    expect(signupTsx).not.toContain('function readRedirectFrom(')
    expect(signupTsx).not.toContain('<h1 className={cm.srOnly}>')
    expect(signupTsx).toContain('<h1 className={cm.cn(cm.pageHeaderTitle, cm.authField)}>')
    expect(signupTsx).toContain('state={location.state}')
    expect(signupTsx).toContain('<Link')

    const userMenuTsx = await readFile(
      join(workdir, 'app', 'src', 'components', 'UserMenu.tsx'),
      'utf-8',
    )
    expect(userMenuTsx).toContain('<Link')
    expect(userMenuTsx).not.toContain("navigate('/login')")
    expect(userMenuTsx).toContain('data-mol-id="user-display-name"')
    expect(userMenuTsx).toContain('useAuth<UserProfile & { username?: string }>()')

    const brandingTs = await readFile(join(workdir, 'app', 'src', 'branding.ts'), 'utf-8')
    expect(brandingTs).toContain("export const APP_NAME = 'Demo App'")
    expect(brandingTs).toContain("export const APP_DESCRIPTION = 'Demo App'")
    expect(brandingTs).not.toContain('Built with Molecule.dev')

    const indexHtml = await readFile(join(workdir, 'app', 'index.html'), 'utf-8')
    expect(indexHtml).toContain('<title>Demo App</title>')
    expect(indexHtml).not.toContain('Built with Molecule.dev')

    const apiTsconfig = JSON.parse(
      await readFile(join(workdir, 'api', 'tsconfig.json'), 'utf-8'),
    ) as { compilerOptions?: Record<string, unknown> }
    const appTsconfig = JSON.parse(
      await readFile(join(workdir, 'app', 'tsconfig.json'), 'utf-8'),
    ) as { compilerOptions?: Record<string, unknown> }
    expect(apiTsconfig.compilerOptions?.noUncheckedIndexedAccess).toBe(true)
    expect(appTsconfig.compilerOptions?.noUncheckedIndexedAccess).toBe(true)

    const rnDir = join(workdir, 'rn-app')
    await createFullStackProject(rnDir, 'rn-app', 'react-native')
    const rnApiTypes = await readFile(join(rnDir, 'app', 'src', 'types', 'api.d.ts'), 'utf-8')
    expect(rnApiTypes).toContain('export interface PaginatedResponse<T>')
    expect(rnApiTypes).not.toContain('../../../api/')
  })

  it('drops same-plan upgrade migrations already subsumed by the base CREATE TABLE migration', () => {
    const articlesPlan = makePlan('@molecule/api-resource-article', [
      {
        name: '1000_create_articles_table.sql',
        tableName: 'articles',
        tables: ['articles'],
        content: [
          'CREATE TABLE IF NOT EXISTS "articles" (',
          '  "id" UUID PRIMARY KEY,',
          '  "status" VARCHAR(20) NOT NULL,',
          '  "metadata" TEXT NOT NULL DEFAULT \'{}\'',
          ');',
          'CREATE INDEX IF NOT EXISTS "idx_articles_status" ON "articles" ("status");',
        ].join('\n'),
      },
      {
        name: '1001_create_articles_table.sql',
        tableName: 'articles',
        tables: ['articles'],
        content: [
          'CREATE TABLE IF NOT EXISTS "articles" ("id" UUID PRIMARY KEY);',
          'ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20);',
          'ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "metadata" TEXT;',
          'CREATE INDEX IF NOT EXISTS "idx_articles_status" ON "articles" ("status");',
        ].join('\n'),
      },
    ])

    orderAndLinkPlannedMigrations([articlesPlan])
    expect(articlesPlan.migrations).toHaveLength(1)
    expect(articlesPlan.migrations[0].name).toBe('1000_create_articles_table.sql')
  })

  it('skips copying SQL into __setup__/ when migrations/ already covers the table', async () => {
    const pkgDir = join(workdir, 'pkg')
    await mkdir(join(pkgDir, 'src', '__setup__'), { recursive: true })
    await writeFile(
      join(pkgDir, 'package.json'),
      JSON.stringify({ name: '@molecule/api-resource-demo', version: '1.0.0' }),
    )
    const demoSql = 'CREATE TABLE IF NOT EXISTS "demo" (\n  "id" UUID PRIMARY KEY\n);\n'
    const extraSql = 'CREATE TABLE IF NOT EXISTS "extra" (\n  "id" UUID PRIMARY KEY\n);\n'
    await writeFile(join(pkgDir, 'src', '__setup__', 'demo.sql'), demoSql)
    await writeFile(join(pkgDir, 'src', '__setup__', 'extra.sql'), extraSql)

    const pkg: InferredPackage = {
      name: '@molecule/api-resource-demo',
      version: '1.0.0',
      description: 'demo',
      path: pkgDir,
      type: 'resource',
      dependencies: {},
      peerDependencies: {},
      tables: [
        { name: 'demo', sqlFile: 'src/__setup__/demo.sql' },
        { name: 'extra', sqlFile: 'src/__setup__/extra.sql' },
      ],
    }

    const apiDir = join(workdir, 'api')
    await createApiProject(apiDir, 'demo-api')
    await mkdir(join(apiDir, 'migrations'), { recursive: true })
    await writeFile(join(apiDir, 'migrations', '1000_create_demo_table.sql'), demoSql)

    await copySqlSetupScripts(
      apiDir,
      [pkg.name, '@molecule/api-database-sqlite'],
      [pkg],
      { [pkg.name]: '1.0.0' },
      { skipCoveredByMigrations: true },
    )

    const setupFiles = await readdir(join(apiDir, '__setup__'))
    expect(setupFiles).toEqual(['extra.sql'])
  })

  it('synthesizes server.ts with structured request logging, X-Request-Id, DB readiness probe, strict CSP, and production app/dist SPA serving', async () => {
    const files = await synthesizeProjectFiles(
      [],
      [
        '@molecule/api-logger',
        '@molecule/api-database-sqlite',
        '@molecule/api-process-lifecycle-express',
      ],
      workdir,
      [
        {
          name: '@molecule/api-logger',
          version: '1.0.0',
          description: 'logger',
          path: '/fake/logger',
          type: 'core',
          molecule: { category: 'logger' },
          dependencies: {},
          peerDependencies: {},
          tables: [],
        },
        {
          name: '@molecule/api-database-sqlite',
          version: '1.0.0',
          description: 'sqlite',
          path: '/fake/sqlite',
          type: 'bond',
          molecule: { category: 'database' },
          dependencies: {},
          peerDependencies: {},
          tables: [],
        },
        {
          name: '@molecule/api-process-lifecycle-express',
          version: '1.0.0',
          description: 'lifecycle',
          path: '/fake/lifecycle',
          type: 'bond',
          molecule: { category: 'process-lifecycle' },
          dependencies: {},
          peerDependencies: {},
          tables: [],
        },
      ],
      'express',
    )
    const serverFile = files.find((f) => f.targetPath.endsWith('server.ts'))
    expect(serverFile).toBeDefined()
    expect(serverFile!.content).toContain("res.setHeader('X-Request-Id', requestId)")
    expect(serverFile!.content).toContain('/^[A-Za-z0-9._-]{1,128}$/.test(rawRequestId)')
    expect(serverFile!.content).toContain("res.on('finish'")
    expect(serverFile!.content).toContain('logger.info(')
    expect(serverFile!.content).toContain("event: 'http_request'")
    expect(serverFile!.content).toContain('JSON.stringify({')
    expect(serverFile!.content).toContain('registerReadinessCheck({')
    expect(serverFile!.content).toContain("await query('SELECT 1')")
    expect(serverFile!.content).toContain("createHash('sha256').update(css).digest('base64')")
    expect(serverFile!.content).toContain("style-src ${styleSrc}; style-src-attr 'unsafe-inline'")
    expect(serverFile!.content).toContain("res.setHeader('Content-Security-Policy', spaCsp)")
    expect(serverFile!.content).toContain('../../app/dist')
    expect(serverFile!.content).toContain("endsWith('.map')")
    expect(serverFile!.content.indexOf("endsWith('.map')")).toBeLessThan(
      serverFile!.content.indexOf('express.static(appDist)'),
    )
    expect(serverFile!.content).toContain('express.static(appDist)')
    const serverTpl = await readFile(
      join(import.meta.dirname, '..', '..', '..', 'templates', 'api', 'server.ts.tpl'),
      'utf-8',
    )
    expect(serverTpl).toContain("endsWith('.map')")
    expect(serverTpl.indexOf("endsWith('.map')")).toBeLessThan(
      serverTpl.indexOf('express.static(appDist)'),
    )
    expect(serverFile!.content).toContain("res.sendFile(join(appDist, 'index.html'))")
    expect(serverFile!.content).toContain(
      "secFetchSite === 'cross-site' || secFetchSite === 'same-site'",
    )
    expect(serverFile!.content).toContain('parsedOrigin.origin !== expectedOrigin')

    const contractsFile = files.find((f) => f.targetPath.endsWith('types/contracts.ts'))
    expect(contractsFile).toBeDefined()
    expect(contractsFile!.content).toContain('export interface PaginatedResponse<T>')
  })

  it('keeps SERVE_STATIC commented out in api/.env.example so copying .env.example never disables production SPA serving', async () => {
    await generateEnvFile(workdir, [], 'api', 'demo-spa-env')
    const envExample = await readFile(join(workdir, '.env.example'), 'utf-8')
    expect(envExample).not.toMatch(/^\s*SERVE_STATIC=0\b/m)
    expect(envExample).toContain('# SERVE_STATIC=1')
  })

  it('appends dialect-matched parent-delete trigger hooks from sql/<dialect>/*.sql when every referenced table exists', async () => {
    const commentPkgDir = join(workdir, 'pkg-comment')
    await mkdir(join(commentPkgDir, 'sql', 'sqlite'), { recursive: true })
    await mkdir(join(commentPkgDir, 'sql', 'mysql'), { recursive: true })
    await writeFile(
      join(commentPkgDir, 'sql', 'sqlite', 'article.sql'),
      'CREATE TRIGGER IF NOT EXISTS "delete_article_comment_threads" AFTER DELETE ON "articles" FOR EACH ROW BEGIN DELETE FROM "comments" WHERE "resourceId" = OLD."id"; END;',
    )
    await writeFile(
      join(commentPkgDir, 'sql', 'sqlite', 'user.sql'),
      'CREATE TRIGGER IF NOT EXISTS "delete_user_comment_threads" AFTER DELETE ON "users" FOR EACH ROW BEGIN DELETE FROM "comments" WHERE "resourceId" = OLD."id"; END;',
    )
    await writeFile(
      join(commentPkgDir, 'sql', 'sqlite', 'ticket.sql'),
      'CREATE TRIGGER IF NOT EXISTS "delete_ticket_comment_threads" AFTER DELETE ON "tickets" FOR EACH ROW BEGIN DELETE FROM "comments" WHERE "resourceId" = OLD."id"; END;',
    )
    await writeFile(
      join(commentPkgDir, 'sql', 'mysql', 'user-article-cascade.sql'),
      'CREATE TRIGGER IF NOT EXISTS `comments_delete_cascading_article_threads` BEFORE DELETE ON `users` FOR EACH ROW DELETE FROM `comments` WHERE `resourceId` IN (SELECT `id` FROM `articles` WHERE `authorId` = OLD.`id`);',
    )

    const userPlan = makePlan('@molecule/api-resource-user', [
      {
        name: '1000_create_users_table.sql',
        tableName: 'users',
        tables: ['users'],
        content: 'CREATE TABLE IF NOT EXISTS "users" ("id" UUID PRIMARY KEY);',
      },
    ])
    const articlePlan = makePlan('@molecule/api-resource-article', [
      {
        name: '1001_create_articles_table.sql',
        tableName: 'articles',
        tables: ['articles'],
        content:
          'CREATE TABLE IF NOT EXISTS "articles" ("id" UUID PRIMARY KEY, "authorId" UUID NOT NULL);',
      },
    ])
    const commentPlan = makePlan('@molecule/api-resource-comment', [
      {
        name: '1002_create_comments_table.sql',
        tableName: 'comments',
        tables: ['comments'],
        content: 'CREATE TABLE IF NOT EXISTS "comments" ("id" UUID PRIMARY KEY, "userId" UUID);',
      },
    ])
    commentPlan.moleculePackage = {
      name: '@molecule/api-resource-comment',
      version: '1.6.1',
      description: 'comments',
      path: commentPkgDir,
      type: 'resource',
      dependencies: {},
      peerDependencies: {},
      tables: [],
    }

    const migrationsDir = join(workdir, 'migrations')
    await mkdir(migrationsDir, { recursive: true })
    orderAndLinkPlannedMigrations([commentPlan, articlePlan, userPlan], {
      dialect: 'sqlite',
      migrationsDir,
    })

    // Triggers for `articles` and `users` are attached AFTER all CREATE TABLE migrations,
    // while `ticket.sql` is skipped because no `tickets` table exists in the project.
    const triggerMigrations = commentPlan.migrations.filter((m) => m.name.endsWith('_triggers.sql'))
    expect(triggerMigrations.map((m) => m.name)).toEqual([
      '1003_comment_article_triggers.sql',
      '1004_comment_user_triggers.sql',
    ])
    expect(triggerMigrations[0].content).toContain('AFTER DELETE ON "articles"')
    expect(triggerMigrations[1].content).toContain('AFTER DELETE ON "users"')

    // Re-running with an existing trigger file in migrationsDir stays idempotent.
    await writeFile(
      join(migrationsDir, '1003_comment_article_triggers.sql'),
      triggerMigrations[0].content,
    )
    const commentPlan2 = makePlan('@molecule/api-resource-comment', [
      {
        name: '1002_create_comments_table.sql',
        tableName: 'comments',
        tables: ['comments'],
        content: 'CREATE TABLE IF NOT EXISTS "comments" ("id" UUID PRIMARY KEY, "userId" UUID);',
      },
    ])
    commentPlan2.moleculePackage = commentPlan.moleculePackage
    orderAndLinkPlannedMigrations([commentPlan2, articlePlan, userPlan], {
      dialect: 'sqlite',
      migrationsDir,
    })
    expect(
      commentPlan2.migrations.filter((m) => m.name.endsWith('_triggers.sql')).map((m) => m.name),
    ).toEqual(['1003_comment_user_triggers.sql'])

    // MySQL `-cascade.sql` is skipped when allowForeignKeyCascade is false and included when true.
    const mysqlCommentPlan = makePlan('@molecule/api-resource-comment', [
      {
        name: '1002_create_comments_table.sql',
        tableName: 'comments',
        tables: ['comments'],
        content: 'CREATE TABLE IF NOT EXISTS "comments" ("id" UUID PRIMARY KEY);',
      },
    ])
    mysqlCommentPlan.moleculePackage = commentPlan.moleculePackage
    orderAndLinkPlannedMigrations([mysqlCommentPlan, articlePlan, userPlan], {
      dialect: 'mysql',
      allowForeignKeyCascade: false,
    })
    expect(
      mysqlCommentPlan.migrations.filter((m) => m.name.endsWith('_triggers.sql')),
    ).toHaveLength(0)

    orderAndLinkPlannedMigrations([mysqlCommentPlan, articlePlan, userPlan], {
      dialect: 'mysql',
      allowForeignKeyCascade: true,
    })
    expect(
      mysqlCommentPlan.migrations
        .filter((m) => m.name.endsWith('_triggers.sql'))
        .map((m) => m.name),
    ).toEqual(['1003_comment_user-article-cascade_triggers.sql'])
  })
})
