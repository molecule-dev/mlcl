import { existsSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import ts from 'typescript'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import {
  createRequestHandler,
  type MoleculeRequest,
  type MoleculeResponse,
  type RequestHandlerOptions,
} from '@molecule/api-resource'

import * as ai from '../ai.js'
import { writeAppResourceModule } from '../app-resource-modules.js'
import { buildCapabilityMap, readDeclaredPackages } from '../capability-map.js'
import type { InjectionPlan } from '../injector.js'
import {
  GENERATED_ROUTER_MARKER,
  synthesizeProjectFiles,
  writeSynthesizedFiles,
} from '../injector.js'
import { getRawRegistry, loadRegistry } from '../registry.js'
import { MoleculeMetadata, RegistryEntry } from '../schema.js'

let directory: string
beforeAll(() => ai.disableAI())
afterEach(async () => {
  vi.restoreAllMocks()
  if (directory) await rm(directory, { recursive: true, force: true })
})

function plan(name: string, factory?: string): InjectionPlan {
  return {
    molecule: name,
    moleculePackage: {
      name,
      version: '1.0.0',
      dependencies: {},
      peerDependencies: {},
      type: 'resource',
      path: '/fixture',
      routes: [{ method: 'post', path: '/entries', handler: 'create', middlewares: [] }],
      tables: [],
      exports: ['requestHandlerMap', 'authorization', 'helper', ...(factory ? [factory] : [])],
      molecule: {
        type: 'resource',
        requestHandlerMapFactory: factory,
        reExports: ['helper'],
      },
    },
    files: [],
    dependencies: [],
    migrations: [],
    bondSetup: null,
    conflicts: [],
  }
}

async function synthesize(resource: InjectionPlan): ReturnType<typeof synthesizeProjectFiles> {
  directory = await mkdtemp(join(tmpdir(), 'mlcl-configurable-resource-'))
  return synthesizeProjectFiles([resource], [resource.molecule], directory, undefined, 'express')
}

function execute(source: string, exports: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  new Function('require', 'exports', js)(() => exports, result)
  return result
}

// Configure the actual generated call's object, as an app does. The old static
// re-export has no call to configure, so it keeps its flat-body response and the
// same HTTP assertion fails. No missing export/import is the regression oracle.
function configure(source: string, factory: string): string {
  const replacement = ts.createSourceFile(
    'options.ts',
    `const options = {
      mapRequest: (req) => ({ body: req.body.record }),
      mapResponse: (result) => ({ ...result, body: { record: result.body } }),
    }`,
    ts.ScriptTarget.Latest,
    true,
  )
  const declaration = replacement.statements[0] as ts.VariableStatement
  const options = declaration.declarationList.declarations[0].initializer!
  const file = ts.createSourceFile('wrapper.ts', source, ts.ScriptTarget.Latest, true)
  const transform = ts.transform(file, [
    (context) => {
      const visit: ts.Visitor = (node) => {
        if (ts.isCallExpression(node) && node.expression.getText(file) === factory)
          return context.factory.updateCallExpression(node, node.expression, node.typeArguments, [
            options,
          ])
        return ts.visitEachChild(node, visit, context)
      }
      return (node) => ts.visitNode(node, visit) as ts.SourceFile
    },
  ])
  try {
    return ts.createPrinter().printFile(transform.transformed[0])
  } finally {
    transform.dispose()
  }
}

function fixtureMap(options: RequestHandlerOptions = {}): {
  create: ReturnType<typeof createRequestHandler>
} {
  return {
    create: createRequestHandler(
      (req) =>
        req.body?.title
          ? { statusCode: 201, body: { title: req.body.title } }
          : { statusCode: 400, body: { error: 'title is required' } },
      options,
    ),
  }
}

async function call(
  map: ReturnType<typeof fixtureMap>,
  body: unknown,
): Promise<{ status: number; body: unknown }> {
  let status = 0
  let payload: unknown
  const res = {
    status: (value: number) => {
      status = value
    },
    send: (value: unknown) => {
      payload = value
    },
  }
  const next = vi.fn()
  await map.create({ body } as MoleculeRequest, res as unknown as MoleculeResponse, next)
  expect(next).not.toHaveBeenCalled()
  return { status, body: payload }
}

describe('resource routes in generated composition roots', () => {
  it('mounts a complete service router and keeps app edits on reinjection', async () => {
    const factory = 'createAnnouncementHandlers'
    const resource = plan('@molecule/api-resource-announcement', factory)
    resource.moleculePackage!.molecule!.category = 'announcements'
    resource.moleculePackage!.molecule!.expressRouter = `import { Router } from 'express'

import { publish } from '@molecule/api-resource-announcement'

const router = Router()
router.post('/entries', async (req, res): Promise<void> => {
  const entry = await publish(req.body)
  res.status(201).json(entry)
})

export default router
`
    const files = await synthesize(resource)
    const wrapper = join(directory, 'src/App/Resource/Announcement/index.ts')
    const handler = join(directory, 'src/handlers/announcements.ts')
    const router = join(directory, 'src/App/router.ts')
    expect(files.some((file) => file.targetPath === wrapper)).toBe(false)
    const written = await writeSynthesizedFiles(
      files.filter((file) => [handler, router].includes(file.targetPath)),
    )
    expect(written.error).toBeNull()
    expect(await readFile(router, 'utf8')).toContain('router.use(resourceAnnouncementRouter)')
    expect(written.written).toContain(handler)

    const source = await readFile(handler, 'utf8')
    const edited = source.replace('json(entry)', 'json({ entry })')
    expect(edited).not.toBe(source)
    await writeFile(handler, edited)

    const reinjected = await synthesizeProjectFiles(
      [resource],
      [resource.molecule],
      directory,
      undefined,
      'express',
    )
    expect(reinjected.some((file) => [handler, wrapper].includes(file.targetPath))).toBe(false)
    expect(await readFile(handler, 'utf8')).toBe(edited)
    expect(reinjected.some((file) => file.targetPath === router)).toBe(false)
  })

  it('keeps existing feature handlers and their legacy inline resource configuration', async () => {
    const factory = 'createAnnouncementHandlers'
    const resource = plan('@molecule/api-resource-announcement', factory)
    directory = await mkdtemp(join(tmpdir(), 'mlcl-configurable-resource-'))
    resource.moleculePackage!.molecule!.category = 'announcements'
    const handler = join(directory, 'src/handlers/announcements.ts')
    const wrapper = join(directory, 'src/App/Resource/Announcement/index.ts')
    const localHandler = 'export const custom = true\n'
    await mkdir(dirname(handler), { recursive: true })
    await writeFile(handler, localHandler)

    const generate = (): ReturnType<typeof synthesizeProjectFiles> =>
      synthesizeProjectFiles([resource], [resource.molecule], directory, undefined, 'express')
    const files = await generate()
    expect(files.some((file) => file.targetPath === handler)).toBe(false)
    const wrapperSource = files.find((file) => file.targetPath === wrapper)!.content!
    const configured = configure(wrapperSource, factory)
    await mkdir(dirname(wrapper), { recursive: true })
    await writeFile(wrapper, configured)

    expect((await generate()).some((file) => file.targetPath === wrapper)).toBe(false)
    expect(await readFile(handler, 'utf8')).toBe(localHandler)
    expect(await readFile(wrapper, 'utf8')).toBe(configured)
  })

  it('does not replace a custom handler created after the scaffold planned its files', async () => {
    const resource = plan('@molecule/api-resource-announcement', 'createAnnouncementHandlers')
    resource.moleculePackage!.molecule!.category = 'announcements'
    resource.moleculePackage!.molecule!.expressRouter = `import { Router } from 'express'
export default Router()
`
    const files = await synthesize(resource)
    const handler = join(directory, 'src/handlers/announcements.ts')
    const wrapper = join(directory, 'src/App/Resource/Announcement/index.ts')
    const localHandler = 'export const custom = true\n'
    await mkdir(dirname(handler), { recursive: true })
    await writeFile(handler, localHandler)

    const result = await writeSynthesizedFiles(
      files.filter((file) => file.targetPath === wrapper || file.targetPath === handler),
    )
    expect(result).toMatchObject({ error: expect.stringContaining('EEXIST'), written: [] })
    expect(await readFile(handler, 'utf8')).toBe(localHandler)
    await expect(readFile(wrapper, 'utf8')).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it.each(['createAnnouncementHandlers', 'buildArchiveEndpoints'])(
    'configures %s without rewriting a handler or depending on an article name',
    async (factory) => {
      const files = await synthesize(plan('@molecule/api-resource-announcement', factory))
      const wrapper = String(
        files.find((f) => f.targetPath.endsWith('/Resource/Announcement/index.ts'))!.content,
      )
      const exports = {
        [factory]: fixtureMap,
        requestHandlerMap: fixtureMap(),
        authorization: {},
        helper: 'helper-value',
      }
      const configured = execute(configure(wrapper, factory), exports)
      expect(
        await call(configured.requestHandlerMap as ReturnType<typeof fixtureMap>, {
          record: { title: 'Quarterly update' },
        }),
      ).toEqual({ status: 201, body: { record: { title: 'Quarterly update' } } })
      expect(configured.authorization).toBe(exports.authorization)
      expect(configured.helper).toBe('helper-value')
      const native = execute(wrapper, exports)
      expect(
        await call(native.requestHandlerMap as ReturnType<typeof fixtureMap>, {
          title: 'Flat contract',
        }),
      ).toEqual({ status: 201, body: { title: 'Flat contract' } })
    },
  )

  it('scaffolds article HTTP code cleanly across legacy inline and thin factory routers', async () => {
    const pkg = loadRegistry().find((entry) => entry.name === '@molecule/api-resource-article')!
    const resource = { ...plan(pkg.name), moleculePackage: pkg }
    const files = await synthesize(resource)
    const handler = files.find((file) =>
      file.targetPath.endsWith('/handlers/articles.ts'),
    )!.content!
    const isFactory = handler.includes('createArticleRouter')
    if (isFactory) {
      expect(handler).toContain('createArticleRouter(')
      expect(handler).not.toContain('enableFavoritesFilter')
    } else {
      expect(handler).toContain("router.post('/articles', rateLimitArticleWrite, async")
      expect(handler).toContain('await createArticle(')
      expect(handler).toContain('await listArticles(')
    }
    expect(handler).not.toContain('followsRouter')
    expect(handler).not.toContain('reactionsRouter')
    expect(handler).not.toContain('await getFeed(')
    expect(handler).not.toContain('await setFavorite(')
    expect(handler).not.toContain('createArticleHandlers')
    expect(files.some((file) => file.targetPath.endsWith('/Resource/Article/index.ts'))).toBe(false)
    expect(files.find((file) => file.targetPath.endsWith('/App/router.ts'))?.content).toContain(
      'edit api/src/handlers/articles.ts',
    )
    // When follows + reactions are enabled, feed and favorite routers are included.
    const withSocial = await synthesizeProjectFiles(
      [resource],
      [resource.molecule],
      await mkdtemp(join(tmpdir(), 'mlcl-configurable-resource-social-')),
      undefined,
      'express',
      { optionalFeatures: new Set(['follows', 'reactions']) },
    )
    const socialHandler = withSocial.find((file) =>
      file.targetPath.endsWith('/handlers/articles.ts'),
    )!.content!
    expect(socialHandler).toContain('followsRouter')
    expect(socialHandler).toContain('reactionsRouter')
    if (isFactory) {
      expect(socialHandler).toContain('enableFavoritesFilter: true')
    } else {
      expect(socialHandler).toContain('await getFeed(')
      expect(socialHandler).toContain('await setFavorite(')
    }
  })

  const siblingArticleStub = join(
    import.meta.dirname,
    '../../../../molecule/packages/api/resources/article/src/scaffold-router.ts',
  )
  const siblingCommentStub = join(
    import.meta.dirname,
    '../../../../molecule/packages/api/resources/comment/src/scaffold-router.ts',
  )
  it.runIf(existsSync(siblingArticleStub) && existsSync(siblingCommentStub))(
    'synthesizes the thin createArticleRouter and createCommentRouter factory stubs cleanly',
    async () => {
      const articlePkg = loadRegistry().find(
        (entry) => entry.name === '@molecule/api-resource-article',
      )!
      const commentPkg = loadRegistry().find(
        (entry) => entry.name === '@molecule/api-resource-comment',
      )!
      const articleFactoryPkg = {
        ...articlePkg,
        molecule: {
          ...articlePkg.molecule,
          expressRouter: readFileSync(siblingArticleStub, 'utf8'),
        },
      }
      const commentFactoryPkg = {
        ...commentPkg,
        molecule: {
          ...commentPkg.molecule,
          expressRouter: readFileSync(siblingCommentStub, 'utf8'),
        },
      }
      const articleResource = { ...plan(articlePkg.name), moleculePackage: articleFactoryPkg }
      const commentResource = { ...plan(commentPkg.name), moleculePackage: commentFactoryPkg }

      const standalone = await synthesizeProjectFiles(
        [articleResource, commentResource],
        [articleResource.molecule, commentResource.molecule],
        await mkdtemp(join(tmpdir(), 'mlcl-factory-stubs-standalone-')),
        undefined,
        'express',
        { optionalFeatures: new Set() },
      )
      const articleHandler = standalone.find((f) =>
        f.targetPath.endsWith('/handlers/articles.ts'),
      )!.content!
      const commentHandler = standalone.find((f) =>
        f.targetPath.endsWith('/handlers/comments.ts'),
      )!.content!
      const resourceOptionsFile = standalone.find((f) =>
        f.targetPath.endsWith('/src/resource-options.ts'),
      )!.content!
      expect(articleHandler).toContain("import { resourceOptions } from '../resource-options.js'")
      expect(articleHandler).toContain('createArticleRouter({ ...resourceOptions.articles })')
      expect(articleHandler).not.toContain('followsRouter')
      expect(articleHandler).not.toContain('reactionsRouter')
      expect(articleHandler).not.toContain('enableFavoritesFilter')
      expect(commentHandler).toContain("import { resourceOptions } from '../resource-options.js'")
      expect(commentHandler).toContain('createCommentRouter({')
      expect(commentHandler).toContain('allowGuestComments: false')
      expect(commentHandler).toContain('...resourceOptions.comments')
      expect(resourceOptionsFile).toContain(
        "import type { createArticleRouter } from '@molecule/api-resource-article/express'",
      )
      expect(resourceOptionsFile).toContain(
        "import type { createCommentRouter } from '@molecule/api-resource-comment/express'",
      )
      expect(resourceOptionsFile).toContain(
        'articles?: NonNullable<Parameters<typeof createArticleRouter>[0]>',
      )
      expect(resourceOptionsFile).toContain(
        'comments?: NonNullable<Parameters<typeof createCommentRouter>[0]>',
      )
      expect(resourceOptionsFile).toContain('export const resourceOptions: ResourceOptions = {}')
      expect(resourceOptionsFile).toContain(
        'export async function registerResourcePolicies(): Promise<void>',
      )

      const social = await synthesizeProjectFiles(
        [articleResource],
        [articleResource.molecule],
        await mkdtemp(join(tmpdir(), 'mlcl-factory-stubs-social-')),
        undefined,
        'express',
        { optionalFeatures: new Set(['follows', 'reactions']) },
      )
      const socialArticle = social.find((f) =>
        f.targetPath.endsWith('/handlers/articles.ts'),
      )!.content!
      expect(socialArticle).toContain('enableFavoritesFilter: true')
      expect(socialArticle).toContain('...resourceOptions.articles')
      expect(socialArticle).toContain('export const followsRouter = createArticleRouter.follows()')
      expect(socialArticle).toContain(
        'export const reactionsRouter = createArticleRouter.reactions()',
      )

      // Re-injecting a newly installed resource preserves user-authored options and policies
      // in an existing src/resource-options.ts while AST-inserting the new ResourceOptions slot.
      const reinjectDir = await mkdtemp(join(tmpdir(), 'mlcl-resource-options-reinject-'))
      try {
        await mkdir(join(reinjectDir, 'src'), { recursive: true })
        await writeFile(
          join(reinjectDir, 'src', 'resource-options.ts'),
          [
            "import type { createArticleRouter } from '@molecule/api-resource-article/express'",
            '',
            'export interface ResourceOptions {',
            '  articles?: NonNullable<Parameters<typeof createArticleRouter>[0]>',
            '}',
            '',
            'export const resourceOptions: ResourceOptions = {',
            '  articles: {',
            '    defaultLimit: 25,',
            '  },',
            '}',
            '',
            'export async function registerResourcePolicies(): Promise<void> {',
            '  // keep custom policy registration',
            '  await Promise.resolve()',
            '}',
            '',
          ].join('\n'),
        )
        const reinjected = await synthesizeProjectFiles(
          [articleResource, commentResource],
          [articleResource.molecule, commentResource.molecule],
          reinjectDir,
          undefined,
          'express',
          { optionalFeatures: new Set() },
        )
        const updatedOptions = reinjected.find((f) =>
          f.targetPath.endsWith('/src/resource-options.ts'),
        )?.content
        expect(updatedOptions).toBeDefined()
        expect(updatedOptions).toContain(
          "import type { createArticleRouter } from '@molecule/api-resource-article/express'",
        )
        expect(updatedOptions).toContain(
          "import type { createCommentRouter } from '@molecule/api-resource-comment/express'",
        )
        expect(updatedOptions).toContain(
          'comments?: NonNullable<Parameters<typeof createCommentRouter>[0]>',
        )
        expect(updatedOptions).toContain('defaultLimit: 25')
        expect(updatedOptions).toContain('// keep custom policy registration')
      } finally {
        await rm(reinjectDir, { recursive: true, force: true })
      }
    },
  )

  it('detects metadataSchema configured in api/src/resource-options.ts when writing app resource clients', async () => {
    const projectDir = await mkdtemp(join(tmpdir(), 'mlcl-meta-resource-options-'))
    try {
      await mkdir(join(projectDir, 'api', 'src', 'handlers'), { recursive: true })
      await mkdir(join(projectDir, 'app', 'src'), { recursive: true })
      await writeFile(
        join(projectDir, 'package.json'),
        JSON.stringify({ name: 'meta-check', workspaces: ['api', 'app'] }),
      )
      await writeFile(
        join(projectDir, 'api', 'package.json'),
        JSON.stringify({
          name: 'api',
          dependencies: { '@molecule/api-resource-article': '1.11.1' },
        }),
      )
      await writeFile(
        join(projectDir, 'app', 'package.json'),
        JSON.stringify({
          name: 'app',
          dependencies: {
            '@molecule/app-http': '1.0.0',
            '@molecule/app-query-react': '1.8.0',
            '@molecule/app-react': '5.0.5',
          },
        }),
      )
      await writeFile(
        join(projectDir, 'api', 'src', 'handlers', 'articles.ts'),
        [
          "import { createArticleRouter } from '@molecule/api-resource-article/express'",
          "import { resourceOptions } from '../resource-options.js'",
          'export default createArticleRouter({ ...resourceOptions.articles })',
          '',
        ].join('\n'),
      )

      // 1. metadataSchema configured inside api/src/resource-options.ts -> metadata enabled in client.
      await writeFile(
        join(projectDir, 'api', 'src', 'resource-options.ts'),
        [
          "import { z } from 'zod'",
          'export const resourceOptions = {',
          '  articles: {',
          '    metadataSchema: z.object({ subtitle: z.string().optional() }),',
          '  },',
          '}',
          '',
        ].join('\n'),
      )
      const extractCreateInput = (src: string): string =>
        src.match(/export interface CreateArticleInput \{[\s\S]*?\}/)?.[0] ?? ''

      const declared = await readDeclaredPackages(projectDir)
      const enabled = await writeAppResourceModule(
        projectDir,
        getRawRegistry(),
        declared,
        '@molecule/api-resource-article',
      )
      const enabledSource = await readFile(join(projectDir, enabled.written[0]!.path), 'utf8')
      expect(extractCreateInput(enabledSource)).toContain('metadata?: Record<string, unknown>')

      // 2. metadataSchema omitted from api/src/resource-options.ts -> metadata stripped from write inputs.
      await rm(join(projectDir, enabled.written[0]!.path))
      await writeFile(
        join(projectDir, 'api', 'src', 'resource-options.ts'),
        'export const resourceOptions = { articles: { defaultLimit: 20 } }\n',
      )
      const omitted = await writeAppResourceModule(
        projectDir,
        getRawRegistry(),
        declared,
        '@molecule/api-resource-article',
      )
      const omittedSource = await readFile(join(projectDir, omitted.written[0]!.path), 'utf8')
      expect(extractCreateInput(omittedSource)).not.toContain('metadata?:')

      // 3. Handler does NOT spread resourceOptions.articles -> resource-options.ts metadataSchema ignored.
      await rm(join(projectDir, omitted.written[0]!.path))
      await writeFile(
        join(projectDir, 'api', 'src', 'handlers', 'articles.ts'),
        "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter({})\n",
      )
      await writeFile(
        join(projectDir, 'api', 'src', 'resource-options.ts'),
        [
          "import { z } from 'zod'",
          'export const resourceOptions = {',
          '  articles: { metadataSchema: z.object({ subtitle: z.string().optional() }) },',
          '}',
          '',
        ].join('\n'),
      )
      const unspread = await writeAppResourceModule(
        projectDir,
        getRawRegistry(),
        declared,
        '@molecule/api-resource-article',
      )
      const unspreadSource = await readFile(join(projectDir, unspread.written[0]!.path), 'utf8')
      expect(extractCreateInput(unspreadSource)).not.toContain('metadata?:')
    } finally {
      await rm(projectDir, { recursive: true, force: true })
    }
  })

  it('points the declared capability map at the editable article routes', () => {
    const pkg = loadRegistry().find((entry) => entry.name === '@molecule/api-resource-article')!
    const entry = buildCapabilityMap(getRawRegistry(), [{ name: pkg.name, workspace: 'api' }])[0]
    expect(entry?.sourceFiles).toContain('src/handlers/articles.ts')
    expect(entry?.configuration.some((line) => line.includes('listArticles'))).toBe(true)
  })

  it('keeps a resource without options metadata on its existing static map', async () => {
    const files = await synthesize(plan('@molecule/api-resource-announcement'))
    const wrapper = String(
      files.find((f) => f.targetPath.endsWith('/Resource/Announcement/index.ts'))!.content,
    )
    const map = fixtureMap()
    const result = execute(wrapper, { requestHandlerMap: map, authorization: {} })
    expect(result.requestHandlerMap).toBe(map)
    expect(await call(map, { title: 'Existing contract' })).toEqual({
      status: 201,
      body: { title: 'Existing contract' },
    })
  })

  it('keeps the declared factory when AI generation is available', async () => {
    vi.spyOn(ai, 'isAIAvailable').mockReturnValue(true)
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.spyOn(ai, 'generateCode').mockImplementation(async () => {
      throw new Error('fixture uses the normal heuristic fallback')
    })
    const factory = 'createAnnouncementHandlers'
    const files = await synthesize(plan('@molecule/api-resource-announcement', factory))
    const wrapper = String(
      files.find((f) => f.targetPath.endsWith('/Resource/Announcement/index.ts'))!.content,
    )
    const make = vi.fn(fixtureMap)
    execute(wrapper, { [factory]: make, authorization: {}, helper: {} })
    expect(make).toHaveBeenCalledExactlyOnceWith({})
  })

  it.each(['notExported', 'factory(); process.exit(1)'])(
    'refuses invalid factory metadata (%s) before emitting a broken wrapper',
    async (factory) => {
      const resource = plan('@molecule/api-resource-announcement', 'createAnnouncementHandlers')
      resource.moleculePackage!.molecule!.requestHandlerMapFactory = factory
      await expect(synthesize(resource)).rejects.toThrow(
        'requestHandlerMapFactory must name an exported function',
      )
    },
  )

  it('preserves the options factory in both public metadata schemas', () => {
    const entry = getRawRegistry().packages['@molecule/api-resource-article']
    const value = { ...entry, requestHandlerMapFactory: 'createArticleHandlers' }
    for (const schema of [RegistryEntry, MoleculeMetadata]) {
      expect(schema.parse(value).requestHandlerMapFactory).toBe('createArticleHandlers')
      expect(schema.safeParse({ ...value, requestHandlerMapFactory: 'factory()' }).success).toBe(
        false,
      )
    }
  })

  it('does not inject an unavailable /express subpath import into apps pinned to an older article package', async () => {
    const articlePkg = loadRegistry().find(
      (entry) => entry.name === '@molecule/api-resource-article',
    )!
    const factoryRouterStub = [
      "import { createArticleRouter } from '@molecule/api-resource-article/express'",
      '',
      'const router = createArticleRouter({',
      '  // optional: reactions',
      '  enableFavoritesFilter: true,',
      '})',
      '',
      'export const followsRouter = createArticleRouter.follows()',
      '',
      'export const reactionsRouter = createArticleRouter.reactions()',
      '',
      'export default router',
      '',
    ].join('\n')
    const factoryPkg = {
      ...articlePkg,
      molecule: {
        ...articlePkg.molecule,
        expressRouter: factoryRouterStub,
      },
    }
    const resource = { ...plan(articlePkg.name), moleculePackage: factoryPkg }

    // 1. Fresh project whose installed node_modules/@molecule/api-resource-article lacks `./express`:
    // falls back to the root-import wrapper instead of writing a broken `/express` import.
    const freshDir = await mkdtemp(join(tmpdir(), 'mlcl-pinned-fresh-'))
    const existingDir = await mkdtemp(join(tmpdir(), 'mlcl-pinned-existing-'))
    const distOnlyDir = await mkdtemp(join(tmpdir(), 'mlcl-dist-only-'))
    try {
      const installedArticleDir = join(
        freshDir,
        'node_modules',
        '@molecule',
        'api-resource-article',
      )
      await mkdir(installedArticleDir, { recursive: true })
      await writeFile(
        join(installedArticleDir, 'package.json'),
        JSON.stringify({
          name: '@molecule/api-resource-article',
          version: '1.10.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
      )
      const freshFiles = await synthesizeProjectFiles(
        [resource],
        [resource.molecule],
        freshDir,
        undefined,
        'express',
        { optionalFeatures: new Set(['reactions']) },
      )
      expect(freshFiles.some((f) => (f.content ?? '').includes('/express'))).toBe(false)
      expect(freshFiles.some((f) => f.targetPath.endsWith('/Resource/Article/index.ts'))).toBe(true)

      // 1b. Without an `exports` map in package.json, `dist/express.js` alone is NOT resolvable
      // under NodeNext as `@molecule/api-resource-article/express` and MUST be rejected.
      const distOnlyPkgDir = join(distOnlyDir, 'node_modules', '@molecule', 'api-resource-article')
      await mkdir(join(distOnlyPkgDir, 'dist'), { recursive: true })
      await writeFile(
        join(distOnlyPkgDir, 'package.json'),
        JSON.stringify({
          name: '@molecule/api-resource-article',
          version: '1.10.0',
          main: 'dist/index.js',
        }),
      )
      await writeFile(
        join(distOnlyPkgDir, 'dist', 'express.js'),
        'export const createArticleRouter = () => ({})\n',
      )
      // Root `express.js` and `express/index.js` without `"exports"` are also unresolvable under
      // NodeNext ESM extensionless subpath imports and MUST be rejected.
      await writeFile(
        join(distOnlyPkgDir, 'express.js'),
        'export const createArticleRouter = () => ({})\n',
      )
      await mkdir(join(distOnlyPkgDir, 'express'), { recursive: true })
      await writeFile(
        join(distOnlyPkgDir, 'express', 'index.js'),
        'export const createArticleRouter = () => ({})\n',
      )
      const distOnlyFiles = await synthesizeProjectFiles(
        [resource],
        [resource.molecule],
        distOnlyDir,
        undefined,
        'express',
        { optionalFeatures: new Set(['reactions']) },
      )
      expect(distOnlyFiles.some((f) => (f.content ?? '').includes('/express'))).toBe(false)
      expect(distOnlyFiles.some((f) => f.targetPath.endsWith('/Resource/Article/index.ts'))).toBe(
        true,
      )

      // 2. Existing project with a legacy inline `src/handlers/articles.ts` pinned to the older
      // package: keeps mounting `handlers/articles.ts` without injecting `/express` or importing
      // a missing `reactionsRouter` (with GENERATED_ROUTER_MARKER so App/router.ts is actually regenerated).
      const existingInstalledDir = join(
        existingDir,
        'node_modules',
        '@molecule',
        'api-resource-article',
      )
      await mkdir(existingInstalledDir, { recursive: true })
      await writeFile(
        join(existingInstalledDir, 'package.json'),
        JSON.stringify({
          name: '@molecule/api-resource-article',
          version: '1.10.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
      )
      await mkdir(join(existingDir, 'src', 'handlers'), { recursive: true })
      await mkdir(join(existingDir, 'src', 'App'), { recursive: true })
      await writeFile(
        join(existingDir, 'src', 'handlers', 'articles.ts'),
        "import { Router } from 'express'\nconst router = Router()\nexport default router\n",
      )
      await writeFile(
        join(existingDir, 'src', 'App', 'router.ts'),
        `${GENERATED_ROUTER_MARKER}\nimport { Router } from 'express'\nimport resourceArticleRouter from '../handlers/articles.js'\nexport const router = Router()\n`,
      )
      const existingFiles = await synthesizeProjectFiles(
        [resource],
        [resource.molecule],
        existingDir,
        undefined,
        'express',
        { optionalFeatures: new Set(['reactions']) },
      )
      expect(existingFiles.some((f) => f.targetPath.endsWith('/handlers/articles.ts'))).toBe(false)
      expect(existingFiles.some((f) => (f.content ?? '').includes('/express'))).toBe(false)
      const appRouter = existingFiles.find((f) => f.targetPath.endsWith('/App/router.ts'))?.content
      expect(appRouter).toBeDefined()
      expect(appRouter).toContain('resourceArticleRouter')
      expect(appRouter).not.toContain('reactionsRouter')

      // 3. When a compatible factory package cannot place a required companion option into a
      // heavily customized existing handler file (so reinjection skips emitting `reactionsRouter`),
      // OR when the handler file only has `export default function reactionsRouter()` (NOT a named
      // export), regenerated App/router.ts MUST NOT emit a named import for `reactionsRouter`.
      const customUnplaceableDir = await mkdtemp(join(tmpdir(), 'mlcl-unplaceable-'))
      try {
        const modernInstalledDir = join(
          customUnplaceableDir,
          'node_modules',
          '@molecule',
          'api-resource-article',
        )
        await mkdir(modernInstalledDir, { recursive: true })
        await writeFile(
          join(modernInstalledDir, 'package.json'),
          JSON.stringify({
            name: '@molecule/api-resource-article',
            version: '1.11.1',
            exports: {
              '.': { types: './dist/index.d.ts', import: './dist/index.js' },
              './express': { types: './dist/router.d.ts', import: './dist/router.js' },
            },
          }),
        )
        await mkdir(join(customUnplaceableDir, 'src', 'handlers'), { recursive: true })
        await mkdir(join(customUnplaceableDir, 'src', 'App'), { recursive: true })
        await writeFile(
          join(customUnplaceableDir, 'src', 'handlers', 'articles.ts'),
          "import { Router } from 'express'\nconst router = Router()\nexport default router\n",
        )
        await writeFile(
          join(customUnplaceableDir, 'src', 'App', 'router.ts'),
          `${GENERATED_ROUTER_MARKER}\nimport { Router } from 'express'\nimport resourceArticleRouter from '../handlers/articles.js'\nexport const router = Router()\n`,
        )
        const unplaceableFiles = await synthesizeProjectFiles(
          [resource],
          [resource.molecule],
          customUnplaceableDir,
          undefined,
          'express',
          { optionalFeatures: new Set(['reactions']) },
        )
        const generatedAppRouter = unplaceableFiles.find((f) =>
          f.targetPath.endsWith('/App/router.ts'),
        )?.content
        expect(generatedAppRouter).toBeDefined()
        expect(generatedAppRouter).toContain('resourceArticleRouter')
        expect(generatedAppRouter).not.toContain('reactionsRouter')

        // Default-exported `export default function reactionsRouter()` is NOT a named export
        // and MUST NOT produce `import resourceArticleRouter, { reactionsRouter as ... }` (TS2614).
        await writeFile(
          join(customUnplaceableDir, 'src', 'handlers', 'articles.ts'),
          "import { Router } from 'express'\nexport default function reactionsRouter() { return Router() }\n",
        )
        const defaultExportFiles = await synthesizeProjectFiles(
          [resource],
          [resource.molecule],
          customUnplaceableDir,
          undefined,
          'express',
          { optionalFeatures: new Set(['reactions']) },
        )
        const defaultExportAppRouter = defaultExportFiles.find((f) =>
          f.targetPath.endsWith('/App/router.ts'),
        )?.content
        expect(defaultExportAppRouter).toBeDefined()
        expect(defaultExportAppRouter).toContain('resourceArticleRouter')
        expect(defaultExportAppRouter).not.toContain('reactionsRouter')
      } finally {
        await rm(customUnplaceableDir, { recursive: true, force: true })
      }

      // 4. Require-only `"./express"` and wildcard null-excluded `"./express"` exports MUST be rejected.
      const requireOnlyDir = await mkdtemp(join(tmpdir(), 'mlcl-require-only-'))
      try {
        const pkgDir = join(requireOnlyDir, 'node_modules', '@molecule', 'api-resource-article')
        await mkdir(pkgDir, { recursive: true })
        await writeFile(
          join(pkgDir, 'package.json'),
          JSON.stringify({
            name: '@molecule/api-resource-article',
            version: '1.11.1',
            exports: {
              '.': { import: './dist/index.js' },
              './express': { require: './dist/router.cjs' },
            },
          }),
        )
        const reqOnlyFiles = await synthesizeProjectFiles(
          [resource],
          [resource.molecule],
          requireOnlyDir,
          undefined,
          'express',
          { optionalFeatures: new Set(['reactions']) },
        )
        expect(reqOnlyFiles.some((f) => (f.content ?? '').includes('/express'))).toBe(false)

        await writeFile(
          join(pkgDir, 'package.json'),
          JSON.stringify({
            name: '@molecule/api-resource-article',
            version: '1.11.1',
            exports: {
              '.': { import: './dist/index.js' },
              './*': './dist/*.js',
              './ex*': null,
            },
          }),
        )
        const excludedWildcardFiles = await synthesizeProjectFiles(
          [resource],
          [resource.molecule],
          requireOnlyDir,
          undefined,
          'express',
          { optionalFeatures: new Set(['reactions']) },
        )
        expect(excludedWildcardFiles.some((f) => (f.content ?? '').includes('/express'))).toBe(
          false,
        )
      } finally {
        await rm(requireOnlyDir, { recursive: true, force: true })
      }
    } finally {
      await rm(freshDir, { recursive: true, force: true })
      await rm(existingDir, { recursive: true, force: true })
      await rm(distOnlyDir, { recursive: true, force: true })
    }
  })

  it('Wave 37 Phase 5: preserves same-line custom fields beside _slot, resolves aliased factory imports, and inserts Day-2 @molecule/* imports in alphabetical order', async () => {
    const articlePkg = loadRegistry().find(
      (entry) => entry.name === '@molecule/api-resource-article',
    )!
    const commentPkg = loadRegistry().find(
      (entry) => entry.name === '@molecule/api-resource-comment',
    )!
    const articleStub = [
      "import { createArticleRouter } from '@molecule/api-resource-article/express'",
      'export default createArticleRouter()',
      '',
    ].join('\n')
    const commentStub = [
      "import { createCommentRouter } from '@molecule/api-resource-comment/express'",
      'export default createCommentRouter()',
      '',
    ].join('\n')
    const articleResource = {
      ...plan(articlePkg.name),
      moleculePackage: {
        ...articlePkg,
        molecule: { ...articlePkg.molecule, expressRouter: articleStub },
      },
    }
    const commentResource = {
      ...plan(commentPkg.name),
      moleculePackage: {
        ...commentPkg,
        molecule: { ...commentPkg.molecule, expressRouter: commentStub },
      },
    }

    const writeExpressPkg = async (rootDir: string, pkgName: string): Promise<void> => {
      const pkgDir = join(rootDir, 'node_modules', ...pkgName.split('/'))
      await mkdir(pkgDir, { recursive: true })
      await writeFile(
        join(pkgDir, 'package.json'),
        JSON.stringify({
          name: pkgName,
          version: '1.12.0',
          exports: {
            '.': { types: './dist/index.d.ts', import: './dist/index.js' },
            './express': { types: './dist/router.d.ts', import: './dist/router.js' },
          },
        }),
      )
    }

    // 1. Single-line `custom?: string; readonly _slot?: never` MUST preserve `custom?: string`
    //    and remove only the exact `_slot` property signature AST span.
    const singleLineDir = await mkdtemp(join(tmpdir(), 'mlcl-slot-single-line-'))
    const aliasedDir = await mkdtemp(join(tmpdir(), 'mlcl-slot-aliased-'))
    const sortedDir = await mkdtemp(join(tmpdir(), 'mlcl-slot-sorted-'))
    try {
      for (const d of [singleLineDir, aliasedDir, sortedDir]) {
        await mkdir(join(d, 'src'), { recursive: true })
        await writeExpressPkg(d, '@molecule/api-resource-article')
        await writeExpressPkg(d, '@molecule/api-resource-comment')
      }

      await writeFile(
        join(singleLineDir, 'src', 'resource-options.ts'),
        [
          'export interface ResourceOptions {',
          '  custom?: string; readonly _slot?: never',
          '}',
          'export const resourceOptions: ResourceOptions = {}',
          '',
        ].join('\n'),
      )
      const singleLineFiles = await synthesizeProjectFiles(
        [articleResource],
        [articleResource.molecule],
        singleLineDir,
        undefined,
        'express',
        { optionalFeatures: new Set() },
      )
      const singleLineOut = singleLineFiles.find((f) =>
        f.targetPath.endsWith('/src/resource-options.ts'),
      )?.content
      expect(singleLineOut).toBeDefined()
      expect(singleLineOut).toContain('custom?: string')
      expect(singleLineOut).not.toContain('_slot')
      expect(singleLineOut).toContain(
        'articles?: NonNullable<Parameters<typeof createArticleRouter>[0]>',
      )
      // Verify the synthesized output parses as valid TypeScript without syntax errors.
      const parsedSingle = ts.createSourceFile(
        'resource-options.ts',
        singleLineOut!,
        ts.ScriptTarget.Latest,
        true,
      )
      expect(
        (parsedSingle as unknown as { parseDiagnostics?: unknown[] }).parseDiagnostics,
      ).toEqual([])

      // 2. Aliased factory import MUST reference the local alias (`articleRouterFactory`) instead
      //    of emitting an unbound `createArticleRouter` identifier or duplicate import.
      await writeFile(
        join(aliasedDir, 'src', 'resource-options.ts'),
        [
          "import type { createArticleRouter as articleRouterFactory } from '@molecule/api-resource-article/express'",
          '',
          'export interface ResourceOptions {',
          '  readonly _slot?: never',
          '}',
          'export const resourceOptions: ResourceOptions = {}',
          '',
        ].join('\n'),
      )
      const aliasedFiles = await synthesizeProjectFiles(
        [articleResource],
        [articleResource.molecule],
        aliasedDir,
        undefined,
        'express',
        { optionalFeatures: new Set() },
      )
      const aliasedOut = aliasedFiles.find((f) =>
        f.targetPath.endsWith('/src/resource-options.ts'),
      )?.content
      expect(aliasedOut).toBeDefined()
      expect(aliasedOut).toContain(
        'articles?: NonNullable<Parameters<typeof articleRouterFactory>[0]>',
      )
      expect(aliasedOut).not.toContain('typeof createArticleRouter')
      expect(aliasedOut!.match(/@molecule\/api-resource-article\/express/g)).toHaveLength(1)

      // 3. Day-2 injection of `@molecule/api-resource-article/express` into a file already importing
      //    `@molecule/api-resource-comment/express` inserts `@molecule/api-resource-article/express`
      //    BEFORE `@molecule/api-resource-comment/express` in alphabetical `simple-import-sort` order.
      await writeFile(
        join(sortedDir, 'src', 'resource-options.ts'),
        [
          "import { z } from 'zod'",
          '',
          "import type { createCommentRouter } from '@molecule/api-resource-comment/express'",
          '',
          "import { helper } from './helper.js'",
          '',
          'export interface ResourceOptions {',
          '  comments?: NonNullable<Parameters<typeof createCommentRouter>[0]>',
          '}',
          'export const resourceOptions: ResourceOptions = {}',
          'void z; void helper',
          '',
        ].join('\n'),
      )
      const sortedFiles = await synthesizeProjectFiles(
        [articleResource, commentResource],
        [articleResource.molecule, commentResource.molecule],
        sortedDir,
        undefined,
        'express',
        { optionalFeatures: new Set() },
      )
      const sortedOut = sortedFiles.find((f) =>
        f.targetPath.endsWith('/src/resource-options.ts'),
      )?.content
      expect(sortedOut).toBeDefined()
      const articleIdx = sortedOut!.indexOf("'@molecule/api-resource-article/express'")
      const commentIdx = sortedOut!.indexOf("'@molecule/api-resource-comment/express'")
      const zodIdx = sortedOut!.indexOf("'zod'")
      const helperIdx = sortedOut!.indexOf("'./helper.js'")
      expect(articleIdx).toBeGreaterThan(zodIdx)
      expect(articleIdx).toBeLessThan(commentIdx)
      expect(commentIdx).toBeLessThan(helperIdx)
    } finally {
      await rm(singleLineDir, { recursive: true, force: true })
      await rm(aliasedDir, { recursive: true, force: true })
      await rm(sortedDir, { recursive: true, force: true })
    }
  })
})
