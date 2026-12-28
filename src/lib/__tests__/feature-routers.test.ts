/**
 * A resource's editable router carries a feature router's code only with its feature, and a later
 * inject that brings the feature adds it to the project's file.
 *
 * In the r18 scaffold eval (2026-11-24) every custom stack without an email transport, two-factor,
 * payments or OAuth provider still carried all four routers in `handlers/auth.ts` as exported,
 * unmounted code, and Codex rewrote the file to delete them. Read against the user resource's real
 * router source; every output is checked against Prettier, which the scaffold lints with.
 *
 * @module
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import {
  featureRouterName,
  packageExportsSubpath,
  routerWithAddedFeatures,
  routerWithFeatures,
} from '../feature-routers.js'
import { formatGeneratedSource } from '../format.js'
import { getRawRegistry } from '../registry.js'

const user = getRawRegistry().packages['@molecule/api-resource-user']!
const SOURCE = user.expressRouter!
const FEATURES = [
  ...new Set(user.routes!.flatMap((route) => (route.optional ? [route.optional] : []))),
]
const ROUTERS = FEATURES.map(featureRouterName)

/** The exported feature routers a router file declares. */
const exported = (text: string): string[] =>
  ROUTERS.filter((name) => new RegExp(`export const ${name} = Router\\(\\)`).test(text))

/** Whether Prettier leaves the text as it is. */
const formatted = async (text: string): Promise<boolean> =>
  (await formatGeneratedSource(text, join('src', 'handlers', 'auth.ts'))) === text

describe("the user resource's feature routers", () => {
  it('are the four its routes mark', () => {
    expect(ROUTERS.sort()).toEqual([
      'emailsRouter',
      'oauthRouter',
      'paymentsRouter',
      'twoFactorRouter',
    ])
    expect(exported(SOURCE).sort()).toEqual([...ROUTERS].sort())
  })

  it('are left out, with what only they use, when the stack has none (OLD MUSTFAIL)', async () => {
    const none = routerWithFeatures(SOURCE, FEATURES, new Set())
    expect(exported(none)).toEqual([])
    // Two-factor's own rate limit is read by its router alone.
    expect(none).not.toContain('rateLimitTwoFactor')
    expect(none).not.toContain('requireWebhookAuthenticity')
    // The account routes stay.
    for (const path of ["'/users'", "'/users/log-in'", "'/users/:id/password'"])
      expect(none).toContain(path)
    expect(none).toContain('export default router')
    expect(await formatted(none)).toBe(true)
  })

  it('keep exactly the features the stack has', async () => {
    const emails = routerWithFeatures(SOURCE, FEATURES, new Set(['emails']))
    expect(exported(emails)).toEqual(['emailsRouter'])
    expect(await formatted(emails)).toBe(true)
    expect(routerWithFeatures(SOURCE, FEATURES, new Set(FEATURES))).toBe(SOURCE)
  })

  it("are added to the project's own file when a later inject brings their feature", async () => {
    const none = routerWithFeatures(SOURCE, FEATURES, new Set())
    // The project edited its copy; the edit stays.
    const edited = none.replace(
      "router.post('/users/logout'",
      "// Our note.\nrouter.post('/users/logout'",
    )
    const added = routerWithAddedFeatures(edited, SOURCE, FEATURES, new Set(['two-factor']))!
    expect(exported(added)).toEqual(['twoFactorRouter'])
    expect(added).toContain('// Our note.')
    expect(added).toContain('const rateLimitTwoFactor = authorizers.rateLimit(')
    expect(added.indexOf('twoFactorRouter = Router()')).toBeLessThan(
      added.indexOf('export default router'),
    )
    expect(await formatted(added)).toBe(true)
    // Nothing is added twice.
    expect(
      routerWithAddedFeatures(added, SOURCE, FEATURES, new Set(['two-factor'])),
    ).toBeUndefined()
  })

  it('counterexample: a router without feature routers is written as it is', () => {
    const plain =
      "import { Router } from 'express'\n\nconst router = Router()\n\nexport default router\n"
    expect(routerWithFeatures(plain, FEATURES, new Set())).toBe(plain)
    expect(routerWithAddedFeatures(plain, plain, FEATURES, new Set(FEATURES))).toBeUndefined()
  })

  it('strips and reinjects article follows/reactions cleanly across both legacy inline and factory routers', async () => {
    const article = getRawRegistry().packages['@molecule/api-resource-article']!
    const articleSource = article.expressRouter!
    const articleFeatures = [
      ...new Set(article.routes!.flatMap((route) => (route.optional ? [route.optional] : []))),
    ]
    expect(articleFeatures.sort()).toEqual(['follows', 'reactions'])
    const isFactoryRouter = articleSource.includes('createArticleRouter')
    const reactionOptionToken = isFactoryRouter
      ? 'enableFavoritesFilter: true'
      : 'favoritedBy: queryString(req.query.favoritedBy)'

    const standalone = routerWithFeatures(articleSource, articleFeatures, new Set())
    expect(standalone).not.toContain('followsRouter')
    expect(standalone).not.toContain('reactionsRouter')
    expect(standalone).not.toContain('favoritedBy')
    expect(standalone).not.toContain('enableFavoritesFilter')
    expect(standalone).not.toContain('getFeed')
    expect(standalone).not.toContain('setFavorite')
    expect(standalone).toContain('export default router')
    if (isFactoryRouter) {
      expect(standalone).toContain('createArticleRouter(')
    } else {
      expect(standalone).not.toContain('type Response')
      expect(standalone).toContain("router.post('/articles'")
      expect(standalone).toContain("router.delete('/articles/:slug'")
    }
    expect(await formatted(standalone)).toBe(true)

    const withReactions = routerWithFeatures(articleSource, articleFeatures, new Set(['reactions']))
    expect(withReactions).toContain('reactionsRouter')
    expect(withReactions).toContain(reactionOptionToken)
    expect(await formatted(withReactions)).toBe(true)

    const readded = routerWithAddedFeatures(
      standalone,
      articleSource,
      articleFeatures,
      new Set(['reactions']),
    )!
    expect(readded).toContain('reactionsRouter')
    expect(readded).toContain(reactionOptionToken)
    if (!isFactoryRouter) expect(readded).toContain('setFavorite')
    expect(await formatted(readded)).toBe(true)
    // Repeating injection is idempotent.
    expect(
      routerWithAddedFeatures(readded, articleSource, articleFeatures, new Set(['reactions'])),
    ).toBeUndefined()
  })

  it('splices restored options inside single-line edited factory calls (e.g. createArticleRouter({ rateLimit: false })) with 0 TS diagnostics', async () => {
    const factorySource = [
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

    const editedSingleLine = [
      "import { createArticleRouter } from '@molecule/api-resource-article/express'",
      '',
      'const router = createArticleRouter({ rateLimit: false })',
      '',
      'export default router',
      '',
    ].join('\n')

    const reinjected = routerWithAddedFeatures(
      editedSingleLine,
      factorySource,
      ['follows', 'reactions'],
      new Set(['reactions']),
    )!
    expect(reinjected).toContain(
      'createArticleRouter({\n  rateLimit: false,\n  // optional: reactions\n  enableFavoritesFilter: true,\n})',
    )
    expect(reinjected).toContain('export const reactionsRouter = createArticleRouter.reactions()')
    expect(await formatted(reinjected)).toBe(true)

    // Verify valid TypeScript syntax (0 parse diagnostics) and idempotency on repeat.
    const transpile = ts.transpileModule(reinjected, {
      reportDiagnostics: true,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    })
    expect(transpile.diagnostics ?? []).toEqual([])
    expect(
      routerWithAddedFeatures(
        reinjected,
        factorySource,
        ['follows', 'reactions'],
        new Set(['reactions']),
      ),
    ).toBeUndefined()

    // Also verify zero-arg edited call `createArticleRouter()` gets `{ ... }` inserted cleanly.
    const editedZeroArg = editedSingleLine.replace(
      'createArticleRouter({ rateLimit: false })',
      'createArticleRouter()',
    )
    const reinjectedZeroArg = routerWithAddedFeatures(
      editedZeroArg,
      factorySource,
      ['follows', 'reactions'],
      new Set(['reactions']),
    )!
    expect(reinjectedZeroArg).toContain(
      'createArticleRouter({\n  // optional: reactions\n  enableFavoritesFilter: true,\n})',
    )
    expect(await formatted(reinjectedZeroArg)).toBe(true)
    const zeroArgTranspile = ts.transpileModule(reinjectedZeroArg, {
      reportDiagnostics: true,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    })
    expect(zeroArgTranspile.diagnostics ?? []).toEqual([])
  })

  const siblingArticleStub = join(
    import.meta.dirname,
    '../../../../molecule/packages/api/resources/article/src/scaffold-router.ts',
  )
  it.runIf(existsSync(siblingArticleStub))(
    'strips and reinjects the real thin article scaffold-router.ts factory stub cleanly',
    async () => {
      const stub = readFileSync(siblingArticleStub, 'utf8')
      const standalone = routerWithFeatures(stub, ['follows', 'reactions'], new Set())
      expect(standalone).toContain('createArticleRouter({})')
      expect(standalone).not.toContain('followsRouter')
      expect(standalone).not.toContain('reactionsRouter')
      expect(standalone).not.toContain('enableFavoritesFilter')
      expect(await formatted(standalone)).toBe(true)

      const reinjected = routerWithAddedFeatures(
        standalone,
        stub,
        ['follows', 'reactions'],
        new Set(['reactions']),
      )!
      expect(reinjected).toContain('enableFavoritesFilter: true')
      expect(reinjected).toContain('export const reactionsRouter = createArticleRouter.reactions()')
      expect(reinjected).not.toContain('followsRouter')
      expect(await formatted(reinjected)).toBe(true)
      expect(
        routerWithAddedFeatures(reinjected, stub, ['follows', 'reactions'], new Set(['reactions'])),
      ).toBeUndefined()
    },
  )

  it('strips and reinjects leading and trailing // optional: <feature> config properties on factory routers cleanly and idempotently', async () => {
    const leadingFactorySource = [
      "import { createArticleRouter } from '@molecule/api-resource-article'",
      '',
      'const router = createArticleRouter({',
      '  enableFeed: false,',
      '  enableFavorites: false,',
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

    const standalone = routerWithFeatures(leadingFactorySource, ['follows', 'reactions'], new Set())
    expect(standalone).not.toContain('enableFavoritesFilter')
    expect(standalone).not.toContain('reactionsRouter')
    expect(standalone).not.toContain('followsRouter')
    expect(await formatted(standalone)).toBe(true)

    const reinjected = routerWithAddedFeatures(
      standalone,
      leadingFactorySource,
      ['follows', 'reactions'],
      new Set(['reactions']),
    )!
    expect(reinjected).toContain('enableFavoritesFilter: true,')
    expect(reinjected).toContain('export const reactionsRouter = createArticleRouter.reactions()')
    expect(reinjected).not.toContain('followsRouter')
    expect(await formatted(reinjected)).toBe(true)

    // Repeat injection returns undefined (no duplicate properties or routers).
    expect(
      routerWithAddedFeatures(
        reinjected,
        leadingFactorySource,
        ['follows', 'reactions'],
        new Set(['reactions']),
      ),
    ).toBeUndefined()

    // User-customized property value is preserved on reinjection.
    const userEdited = standalone.replace(
      'enableFavorites: false,',
      'enableFavorites: false,\n  enableFavoritesFilter: false,',
    )
    const reinjectedEdited = routerWithAddedFeatures(
      userEdited,
      leadingFactorySource,
      ['follows', 'reactions'],
      new Set(['reactions']),
    )!
    expect(reinjectedEdited).toContain('enableFavoritesFilter: false,')
    expect(reinjectedEdited.match(/enableFavoritesFilter/g)?.length).toBe(1)
    expect(reinjectedEdited).toContain('export const reactionsRouter')

    // Trailing same-line `// optional: <feature>` markers also strip and reinject cleanly.
    const trailingFactorySource = [
      "import { createArticleRouter } from '@molecule/api-resource-article'",
      '',
      'const router = createArticleRouter({',
      '  enableFeed: true, // optional: follows',
      '  enableFavorites: true, // optional: reactions',
      '  enableFavoritesFilter: true, // optional: reactions',
      '})',
      '',
      'export const followsRouter = createArticleRouter.follows()',
      '',
      'export const reactionsRouter = createArticleRouter.reactions()',
      '',
      'export default router',
      '',
    ].join('\n')

    const strippedTrailing = routerWithFeatures(
      trailingFactorySource,
      ['follows', 'reactions'],
      new Set(),
    )
    expect(strippedTrailing).toContain('createArticleRouter({})')
    expect(strippedTrailing).not.toContain('enableFeed')
    expect(strippedTrailing).not.toContain('enableFavorites')
    expect(strippedTrailing).not.toContain('enableFavoritesFilter')
    expect(await formatted(strippedTrailing)).toBe(true)

    const restoredTrailing = routerWithAddedFeatures(
      strippedTrailing,
      trailingFactorySource,
      ['follows', 'reactions'],
      new Set(['reactions']),
    )!
    expect(restoredTrailing).toContain('enableFavorites: true, // optional: reactions')
    expect(restoredTrailing).toContain('enableFavoritesFilter: true, // optional: reactions')
    expect(restoredTrailing).not.toContain('enableFeed')
    expect(restoredTrailing).toContain('export const reactionsRouter')
    expect(await formatted(restoredTrailing)).toBe(true)
    expect(
      routerWithAddedFeatures(
        restoredTrailing,
        trailingFactorySource,
        ['follows', 'reactions'],
        new Set(['reactions']),
      ),
    ).toBeUndefined()
  })

  it('does not insert a duplicate comma when reinjecting into a multiline factory with a trailing comment before comma', async () => {
    const factorySource = [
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

    const editedWithCommentComma = [
      "import { createArticleRouter } from '@molecule/api-resource-article/express'",
      '',
      'const router = createArticleRouter({',
      '  rateLimit: false /* intentional */,',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')

    const reinjected = routerWithAddedFeatures(
      editedWithCommentComma,
      factorySource,
      ['follows', 'reactions'],
      new Set(['reactions']),
    )!
    expect(reinjected).not.toContain(',,')
    expect(reinjected).not.toContain('false, /* intentional */,')
    expect(reinjected).toContain('rateLimit: false /* intentional */,')
    expect(reinjected).toContain('enableFavoritesFilter: true,')
    expect(reinjected).toContain('export const reactionsRouter = createArticleRouter.reactions()')
    const transpile = ts.transpileModule(reinjected, {
      reportDiagnostics: true,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    })
    expect(transpile.diagnostics ?? []).toEqual([])
    expect(
      routerWithAddedFeatures(
        reinjected,
        factorySource,
        ['follows', 'reactions'],
        new Set(['reactions']),
      ),
    ).toBeUndefined()

    // Also handle trailing block comment WITHOUT a trailing comma cleanly.
    const editedNoComma = editedWithCommentComma.replace(
      'rateLimit: false /* intentional */,',
      'rateLimit: false /* intentional */',
    )
    const reinjectedNoComma = routerWithAddedFeatures(
      editedNoComma,
      factorySource,
      ['follows', 'reactions'],
      new Set(['reactions']),
    )!
    expect(reinjectedNoComma).not.toContain(',,')
    expect(reinjectedNoComma).toContain('rateLimit: false, /* intentional */')
    expect(reinjectedNoComma).toContain('enableFavoritesFilter: true,')
    const transpileNoComma = ts.transpileModule(reinjectedNoComma, {
      reportDiagnostics: true,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    })
    expect(transpileNoComma.diagnostics ?? []).toEqual([])
  })

  it('generically preserves query filtering across renamed request parameters and router declarations with zero hardcoded resource names', async () => {
    const featureRoutersSrc = readFileSync(
      join(import.meta.dirname, '..', 'feature-routers.ts'),
      'utf8',
    )
    expect(featureRoutersSrc).not.toContain('listArticles')
    expect(featureRoutersSrc).not.toContain('createArticleRouter')
    expect(featureRoutersSrc).not.toContain('enableFavoritesFilter')
    expect(featureRoutersSrc).not.toContain('favoritedBy')

    // 1. Legacy-to-legacy reinjection with renamed `(request, response)` handler parameters
    //    rewrites `req.query.*` -> `request.query.*` cleanly (no TS2304), while the live
    //    registry now uses the compact `createArticleRouter` factory template.
    expect(getRawRegistry().packages['@molecule/api-resource-article']!.expressRouter!).toContain(
      'createArticleRouter(',
    )
    const legacyArticle = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listArticles } from '@molecule/api-resource-article'",
      '',
      'const router = Router()',
      '',
      "router.get('/articles', async (req, res): Promise<void> => {",
      '  const page = await listArticles({',
      '    tag: queryString(req.query.tag),',
      '    // optional: reactions',
      '    favoritedBy: queryString(req.query.favoritedBy),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const legacyStandalone = routerWithFeatures(legacyArticle, ['follows', 'reactions'], new Set())
    const renamedLegacy = legacyStandalone
      .replace(
        /router\.get\('\/articles', async \(req, res\)/,
        "router.get('/articles', async (request, response)",
      )
      .replace(
        /router\.get\('\/articles', async \(request, response\): Promise<void> => \{[\s\S]*?\n\}\)/,
        (block) => block.replace(/\breq\./g, 'request.').replace(/\bres\b/g, 'response'),
      )
    expect(renamedLegacy).toContain('request.query.tag')
    expect(renamedLegacy).not.toContain('favoritedBy')

    const legacyReinjected = routerWithAddedFeatures(
      renamedLegacy,
      legacyArticle,
      ['follows', 'reactions'],
      new Set(['reactions']),
    )!
    expect(legacyReinjected).toContain('favoritedBy: queryString(request.query.favoritedBy),')
    expect(legacyReinjected).not.toContain('favoritedBy: queryString(req.query.favoritedBy)')
    expect(
      ts.transpileModule(legacyReinjected, {
        reportDiagnostics: true,
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
      }).diagnostics ?? [],
    ).toEqual([])

    // 2. Declaration-driven legacy-to-factory reinjection works for ANY resource and respects
    //    renamed `request` parameter names from the target handler AST.
    const factorySource = [
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const router = createWidgetRouter({',
      '  // optional: bookmarks',
      '  enableBookmarksFilter: true,',
      '})',
      '',
      'export const bookmarksRouter = createWidgetRouter.bookmarks()',
      '',
      'export default router',
      '',
    ].join('\n')
    const routerDeclarations = [
      'export interface CreateWidgetRouterOptions {',
      '  /** Allow `?bookmarkedBy=` query filtering on `GET /widgets`. */',
      '  enableBookmarksFilter?: boolean',
      '}',
    ].join('\n')
    const renamedInlineWidget = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (request, response) => {",
      '  const page = await listWidgets({',
      '    tag: queryString(request.query.tag),',
      '  })',
      '  response.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')

    // Without declarations, unplaceable required options do not silently emit a half-wired feature router.
    expect(
      routerWithAddedFeatures(
        renamedInlineWidget,
        factorySource,
        ['bookmarks'],
        new Set(['bookmarks']),
      ),
    ).toBeUndefined()

    // With declarations, both the query filter (using `request.query.bookmarkedBy`) and router are added.
    const upgraded = routerWithAddedFeatures(
      renamedInlineWidget,
      factorySource,
      ['bookmarks'],
      new Set(['bookmarks']),
      { routerDeclarations },
    )!
    expect(upgraded).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    expect(upgraded).not.toContain('req.query.bookmarkedBy')
    expect(upgraded).toContain('export const bookmarksRouter = createWidgetRouter.bookmarks()')
    expect(
      ts.transpileModule(upgraded, {
        reportDiagnostics: true,
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
      }).diagnostics ?? [],
    ).toEqual([])
    expect(
      routerWithAddedFeatures(upgraded, factorySource, ['bookmarks'], new Set(['bookmarks']), {
        routerDeclarations,
      }),
    ).toBeUndefined()
  })

  it('renames handler parameters when restoring into an empty list() call, matches the documented route path, and preserves same-line sibling properties', async () => {
    // 1. Empty `list()` call inside a renamed `(request, response)` handler rewrites `req` -> `request`.
    const inlineSource = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (req, res) => {",
      '  const page = await listWidgets({',
      '    // optional: bookmarks',
      '    bookmarkedBy: queryString(req.query.bookmarkedBy),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const emptyCallRenamed = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (request, response) => {",
      '  const page = await listWidgets()',
      '  response.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredEmpty = routerWithAddedFeatures(
      emptyCallRenamed,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(restoredEmpty).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    expect(restoredEmpty).not.toContain('req.query')
    expect(restoredEmpty).toContain("import { queryString } from '@molecule/api-resource'")
    expect(
      ts.transpileModule(restoredEmpty, {
        reportDiagnostics: true,
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
      }).diagnostics ?? [],
    ).toEqual([])

    // 2. Declaration-driven bridging selects the documented `GET /widgets` handler even when
    //    `GET /widgets/:id` has more `.query.*` reads.
    const factorySource = [
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const router = createWidgetRouter({',
      '  // optional: bookmarks',
      '  enableBookmarksFilter: true,',
      '})',
      '',
      'export const bookmarksRouter = createWidgetRouter.bookmarks()',
      '',
      'export default router',
      '',
    ].join('\n')
    const routerDeclarations = [
      'export interface CreateWidgetRouterOptions {',
      '  /** Allow `?bookmarkedBy=` query filtering on `GET /widgets`. */',
      '  enableBookmarksFilter?: boolean',
      '}',
    ].join('\n')
    const multiRouteInline = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { getWidget, listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets/:id', async (request, response) => {",
      '  const item = await getWidget({',
      '    include: queryString(request.query.include),',
      '    fields: queryString(request.query.fields),',
      '    locale: queryString(request.query.locale),',
      '    format: queryString(request.query.format),',
      '  })',
      '  response.json(item)',
      '})',
      "router.get('/widgets', async (request, response) => {",
      '  const page = await listWidgets({',
      '    tag: queryString(request.query.tag),',
      '  })',
      '  response.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const bridged = routerWithAddedFeatures(
      multiRouteInline,
      factorySource,
      ['bookmarks'],
      new Set(['bookmarks']),
      { routerDeclarations },
    )!
    const listSection = bridged.slice(bridged.indexOf("router.get('/widgets',"))
    const itemSection = bridged.slice(0, bridged.indexOf("router.get('/widgets',"))
    expect(listSection).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    expect(itemSection).not.toContain('bookmarkedBy')

    // 3. Same-line trailing optional marker after two properties removes ONLY the second property
    //    and reinjects it cleanly without duplicating either property.
    const sameLineSource = [
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const router = createWidgetRouter({',
      '  a: 1, b: 2, // optional: bookmarks',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const strippedSameLine = routerWithFeatures(sameLineSource, ['bookmarks'], new Set())
    expect(strippedSameLine).toContain('a: 1,')
    expect(strippedSameLine).not.toContain('b: 2')
    const restoredSameLine = routerWithAddedFeatures(
      strippedSameLine,
      sameLineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(restoredSameLine.match(/\ba:\s*1\b/g)?.length).toBe(1)
    expect(restoredSameLine.match(/\bb:\s*2\b/g)?.length).toBe(1)
    expect(
      routerWithAddedFeatures(
        restoredSameLine,
        sameLineSource,
        ['bookmarks'],
        new Set(['bookmarks']),
      ),
    ).toBeUndefined()
  })

  it('ignores unrelated helper calls outside route handlers, coalesces nested optional deletions, and prefers exact documented route paths over GET /', () => {
    // 1. Unrelated helper `listWidgets({ limit: 1 })` MUST NOT outrank the renamed handler's empty `listWidgets()`.
    const inlineSource = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (req, res) => {",
      '  const page = await listWidgets({',
      '    limit: 20,',
      '    // optional: bookmarks',
      '    bookmarkedBy: queryString(req.query.bookmarkedBy),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const withUnrelatedHelper = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'async function warmup() {',
      '  return listWidgets({ limit: 1 })',
      '}',
      '',
      'const router = Router()',
      "router.get('/widgets', async (request, response) => {",
      '  const page = await listWidgets()',
      '  response.json(page)',
      '})',
      '',
      'export { warmup }',
      'export default router',
      '',
    ].join('\n')
    const restored = routerWithAddedFeatures(
      withUnrelatedHelper,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(restored).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    expect(restored).not.toContain('req.query')
    const warmupSlice = restored.slice(0, restored.indexOf('const router = Router()'))
    expect(warmupSlice).not.toContain('bookmarkedBy')
    expect(
      ts.transpileModule(restored, {
        reportDiagnostics: true,
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
      }).diagnostics ?? [],
    ).toEqual([])

    // 2. Disabling nested optional properties coalesces overlapping deletions and emits valid TS.
    const nestedOptionalSource = [
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const router = createWidgetRouter({',
      '  rateLimit: false,',
      '  // optional: bookmarks',
      '  bookmarks: {',
      '    // optional: bookmarks',
      '    enableFilter: true,',
      '  },',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const strippedNested = routerWithFeatures(nestedOptionalSource, ['bookmarks'], new Set())
    expect(strippedNested).toContain('rateLimit: false,')
    expect(strippedNested).not.toContain('bookmarks:')
    expect(strippedNested).not.toContain('enableFilter')
    const parsedNested = ts.createSourceFile(
      'nested.ts',
      strippedNested,
      ts.ScriptTarget.Latest,
      true,
    )
    expect(
      (parsedNested as unknown as { parseDiagnostics?: ts.Diagnostic[] }).parseDiagnostics ?? [],
    ).toEqual([])
    const restoredNested = routerWithAddedFeatures(
      strippedNested,
      nestedOptionalSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(restoredNested).toContain('bookmarks:')
    expect(restoredNested).toContain('enableFilter: true,')

    // 3. Explicit documented `GET /widgets` outranks `GET /` even when `GET /` has more `.query.*` reads.
    const factorySource = [
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const router = createWidgetRouter({',
      '  // optional: bookmarks',
      '  enableBookmarksFilter: true,',
      '})',
      '',
      'export const bookmarksRouter = createWidgetRouter.bookmarks()',
      'export default router',
      '',
    ].join('\n')
    const routerDeclarations = [
      'export interface CreateWidgetRouterOptions {',
      '  /** Allow `?bookmarkedBy=` query filtering on `GET /widgets`. */',
      '  enableBookmarksFilter?: boolean',
      '}',
    ].join('\n')
    const rootVsExact = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listRoot, listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/', async (request, response) => {",
      '  const root = await listRoot({',
      '    a: queryString(request.query.a),',
      '    b: queryString(request.query.b),',
      '    c: queryString(request.query.c),',
      '    d: queryString(request.query.d),',
      '  })',
      '  response.json(root)',
      '})',
      "router.get('/widgets', async (request, response) => {",
      '  const items = await listWidgets({',
      '    tag: queryString(request.query.tag),',
      '  })',
      '  response.json(items)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const bridgedExact = routerWithAddedFeatures(
      rootVsExact,
      factorySource,
      ['bookmarks'],
      new Set(['bookmarks']),
      { routerDeclarations },
    )!
    const rootPart = bridgedExact.slice(0, bridgedExact.indexOf("router.get('/widgets',"))
    const widgetsPart = bridgedExact.slice(bridgedExact.indexOf("router.get('/widgets',"))
    expect(rootPart).not.toContain('bookmarkedBy')
    expect(widgetsPart).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
  })

  it('enforces NodeNext ESM conditional exports resolution (rejecting require-only and null-excluded wildcards)', () => {
    // Reject require-only, types-only, explicit null, and more-specific wildcard null overrides.
    expect(
      packageExportsSubpath({ './express': { require: './dist/router.cjs' } }, './express'),
    ).toBe(false)
    expect(
      packageExportsSubpath({ './express': { types: './dist/router.d.ts' } }, './express'),
    ).toBe(false)
    expect(
      packageExportsSubpath(
        { './express': { import: null, default: './dist/router.js' } },
        './express',
      ),
    ).toBe(false)
    expect(packageExportsSubpath({ './*': './dist/*.js', './express': null }, './express')).toBe(
      false,
    )
    expect(packageExportsSubpath({ './*': './dist/*.js', './ex*': null }, './express')).toBe(false)
    expect(packageExportsSubpath({ './*': { require: './dist/*.cjs' } }, './express')).toBe(false)
    expect(packageExportsSubpath({ import: './dist/index.js' }, './express')).toBe(false)

    // Accept valid ESM targets (import, default, nested node.import, wildcard without null override).
    expect(
      packageExportsSubpath(
        { './express': { types: './dist/router.d.ts', import: './dist/router.js' } },
        './express',
      ),
    ).toBe(true)
    expect(
      packageExportsSubpath(
        { './express': { node: { import: './dist/router.mjs', require: './dist/router.cjs' } } },
        './express',
      ),
    ).toBe(true)
    expect(
      packageExportsSubpath(
        { './express': { node: { require: './dist/router.cjs' }, default: './dist/router.js' } },
        './express',
      ),
    ).toBe(true)
    expect(packageExportsSubpath({ './*': './dist/*.js', './other*': null }, './express')).toBe(
      true,
    )

    // Round-7 Node ESM parity: empty wildcard matches MUST fail (strict `>`), and nested `[null]`
    // / `[]` array targets MUST stop condition fallthrough just like real Node.js ESM.
    expect(packageExportsSubpath({ './express*': './dist/express*.js' }, './express')).toBe(false)
    expect(packageExportsSubpath({ './*express': './dist/*express.js' }, './express')).toBe(false)
    expect(packageExportsSubpath({ './ex*press': './dist/ex*press.js' }, './express')).toBe(false)
    expect(
      packageExportsSubpath(
        { './express': { import: [null], default: './dist/router.js' } },
        './express',
      ),
    ).toBe(false)
    expect(
      packageExportsSubpath(
        { './express': { import: [], default: './dist/router.js' } },
        './express',
      ),
    ).toBe(false)
    expect(packageExportsSubpath({ './*': './dist/*.js', './ex*': [null] }, './express')).toBe(
      false,
    )
    expect(packageExportsSubpath({ './express': [null, './dist/router.js'] }, './express')).toBe(
      true,
    )
    expect(
      packageExportsSubpath({ './express': [{ import: null }, './dist/router.js'] }, './express'),
    ).toBe(true)

    // Round-8 Node 26 ESM parity: unmatched condition objects inside arrays fall through to
    // outer `default`, while `module-sync` is an active ESM condition (so `module-sync: null`
    // excludes and `module-sync: './...'` matches).
    expect(
      packageExportsSubpath(
        { './express': { import: [{ require: './dist/a.cjs' }], default: './dist/router.js' } },
        './express',
      ),
    ).toBe(true)
    expect(
      packageExportsSubpath(
        { './express': { 'module-sync': null, default: './dist/router.js' } },
        './express',
      ),
    ).toBe(false)
    expect(
      packageExportsSubpath({ './express': { 'module-sync': './dist/router.js' } }, './express'),
    ).toBe(true)
    expect(
      packageExportsSubpath({ './express': ['invalid-no-dot', './dist/router.js'] }, './express'),
    ).toBe(true)

    // Round-9 Node 26 ESM parity: `node-addons` is an active ESM condition, invalid target
    // segments (`node_modules`, `.`, `..`, percent-encoded slashes/dots) are rejected (with
    // array fallback continuing), and mixed subpath/condition keys fail as invalid config.
    expect(
      packageExportsSubpath({ './express': { 'node-addons': './dist/router.js' } }, './express'),
    ).toBe(true)
    expect(
      packageExportsSubpath(
        { './express': { 'node-addons': null, default: './dist/router.js' } },
        './express',
      ),
    ).toBe(false)
    expect(packageExportsSubpath({ './express': './node_modules/x/router.js' }, './express')).toBe(
      false,
    )
    expect(
      packageExportsSubpath({ './express': './dist/Node_Modules/router.js' }, './express'),
    ).toBe(false)
    expect(
      packageExportsSubpath({ './express': './dist/%6eode_modules/router.js' }, './express'),
    ).toBe(false)
    expect(
      packageExportsSubpath(
        { './express': ['./node_modules/x/router.js', './dist/router.js'] },
        './express',
      ),
    ).toBe(true)
    expect(packageExportsSubpath({ './express': './dist%2frouter.js' }, './express')).toBe(false)
    expect(packageExportsSubpath({ './express': './dist%5crouter.js' }, './express')).toBe(false)
    expect(packageExportsSubpath({ './express': './dist/%2e%2e/router.js' }, './express')).toBe(
      false,
    )
    expect(packageExportsSubpath({ './*': './node_modules/*.js' }, './express')).toBe(false)
    expect(
      packageExportsSubpath(
        { './express': './dist/router.js', default: './dist/index.js' },
        './express',
      ),
    ).toBe(false)

    // Round-10 Node 26 ESM parity: reject integer-index condition keys (even inside array
    // fallbacks), invalid primitive targets on active conditions, and prohibited wildcard capture
    // segments (`node_modules`, `%4EoDE_Modules`, `.`, `..`, `%2f`) before target substitution.
    expect(
      packageExportsSubpath(
        { './express': { '0': './dist/alternate.js', default: './dist/express.js' } },
        './express',
      ),
    ).toBe(false)
    expect(
      packageExportsSubpath(
        {
          './express': [
            { '0': './dist/alternate.js', default: './dist/express.js' },
            './dist/express.js',
          ],
        },
        './express',
      ),
    ).toBe(false)
    expect(
      packageExportsSubpath(
        { './express': { '01': './dist/alternate.js', default: './dist/express.js' } },
        './express',
      ),
    ).toBe(true)
    expect(
      packageExportsSubpath(
        { './express': { node: false, default: './dist/express.js' } },
        './express',
      ),
    ).toBe(false)
    expect(
      packageExportsSubpath(
        { './express': { require: false, default: './dist/express.js' } },
        './express',
      ),
    ).toBe(true)
    expect(
      packageExportsSubpath({ './express': [{ node: false }, './dist/express.js'] }, './express'),
    ).toBe(true)
    expect(packageExportsSubpath({ './*': './dist/*.js' }, './node_modules')).toBe(false)
    expect(packageExportsSubpath({ './*': './dist/*.js' }, './%4EoDE_Modules')).toBe(false)
    expect(packageExportsSubpath({ './*': './dist/*.js' }, './..')).toBe(false)
    expect(packageExportsSubpath({ './*': './dist/*.js' }, './.')).toBe(false)
    expect(packageExportsSubpath({ './*': './dist/prefix-*.js' }, './node_modules')).toBe(false)
    expect(packageExportsSubpath({ './*': './dist/express.js' }, './node_modules')).toBe(false)
    expect(
      packageExportsSubpath({ './*': ['./dist/*.js', './dist/ok.js'] }, './node_modules'),
    ).toBe(false)
    expect(packageExportsSubpath({ './node_modules': './dist/nm.js' }, './node_modules')).toBe(true)

    // Round-11 Node 26 ESM parity: non-integer canonical numeric keys (`1.5`, `0.5`, `4294967294.5`)
    // fail as `ERR_INVALID_PACKAGE_CONFIG` while `1.0` and `4294967295` pass; encoded separators
    // (`%2f` / `%5c`) in valid-segment relative array targets fail fatally (`ERR_INVALID_MODULE_SPECIFIER`)
    // without falling back, whereas missing `./` or `..` segments still fall back in arrays.
    expect(
      packageExportsSubpath(
        { './express': { '1.5': './dist/a.js', default: './dist/express.js' } },
        './express',
      ),
    ).toBe(false)
    expect(
      packageExportsSubpath(
        { './express': { '0.5': './dist/a.js', default: './dist/express.js' } },
        './express',
      ),
    ).toBe(false)
    expect(
      packageExportsSubpath(
        { './express': { '1.0': './dist/a.js', default: './dist/express.js' } },
        './express',
      ),
    ).toBe(true)
    expect(
      packageExportsSubpath(
        { './express': { '4294967295': './dist/a.js', default: './dist/express.js' } },
        './express',
      ),
    ).toBe(true)
    expect(
      packageExportsSubpath({ './express': ['./%2fbad.js', './dist/express.js'] }, './express'),
    ).toBe(false)
    expect(
      packageExportsSubpath({ './express': ['./%5cbad.js', './dist/express.js'] }, './express'),
    ).toBe(false)
    expect(
      packageExportsSubpath(
        { './express': [{ import: './%2fbad.js' }, './dist/express.js'] },
        './express',
      ),
    ).toBe(false)
    expect(
      packageExportsSubpath({ './express': ['bad%2f.js', './dist/express.js'] }, './express'),
    ).toBe(true)
    expect(
      packageExportsSubpath({ './express': ['./../%2fbad.js', './dist/express.js'] }, './express'),
    ).toBe(true)

    // Round-12 Node 26 ESM parity: `%2f` / `%5c` inside query/hash (`?q=%2f`, `#%2f`) is valid
    // because Node checks encoded separators on the URL pathname only, whereas path-segment
    // validation still rejects `/node_modules/` anywhere in the target string.
    expect(packageExportsSubpath({ './express': './dist/index.js?q=%2f' }, './express')).toBe(true)
    expect(packageExportsSubpath({ './express': './dist/index.js#%2f' }, './express')).toBe(true)
    expect(packageExportsSubpath({ './express': './dist/%2findex.js?q=1' }, './express')).toBe(
      false,
    )
    expect(
      packageExportsSubpath({ './express': './dist/index.js?q=/node_modules/a' }, './express'),
    ).toBe(false)

    // Round-13 Node 26 ESM parity: wildcard captures carrying `?query=%2f` or `#%2f` pass just
    // like Node 26, while pathname `%2f` or `/node_modules/` in wildcard captures still fail.
    expect(packageExportsSubpath({ './*': './dist/*' }, './express.js?q=%2f')).toBe(true)
    expect(packageExportsSubpath({ './*': './dist/*' }, './express.js#%2f')).toBe(true)
    expect(packageExportsSubpath({ './*': './dist/*.js?q=%2f' }, './express')).toBe(true)
    expect(packageExportsSubpath({ './*': './dist/*' }, './a%2fexpress.js')).toBe(false)
    expect(packageExportsSubpath({ './*': './dist/*' }, './express.js?q=/node_modules/a')).toBe(
      false,
    )

    // Round-14 LOW 1 Node 26 ESM parity: wildcard targets substituting into `?query=*` or `#*`
    // accept `%2f` / `%5c` in the capture (outside pathname), while still rejecting prohibited
    // `.` / `..` / `node_modules` segments and fatal pathname `%2f` earlier in an array fallback.
    expect(packageExportsSubpath({ './*': './dist/index.js?path=*' }, './a%2fb')).toBe(true)
    expect(packageExportsSubpath({ './*': './dist/index.js?path=*' }, './a%5cb')).toBe(true)
    expect(packageExportsSubpath({ './*': './dist/index.js#*' }, './a%2fb')).toBe(true)
    expect(packageExportsSubpath({ './*': './dist/index.js' }, './a%2fb')).toBe(true)
    expect(packageExportsSubpath({ './*': './dist/index.js?path=*' }, './node_modules')).toBe(false)
    expect(packageExportsSubpath({ './*': './dist/index.js?path=*' }, './..')).toBe(false)
    expect(
      packageExportsSubpath({ './*': ['./dist/*.js', './dist/index.js?path=*'] }, './a%2fb'),
    ).toBe(false)

    // Round-15 LOW 3 Node 26 ESM parity: wildcard substitution MUST treat `$'`, `$&`, and `$$`
    // literally (NOT as JS `String.prototype.replace` syntax, which would move `%2f` after `?`!).
    expect(packageExportsSubpath({ './*': './dist/*.js' }, "./a$'b")).toBe(true)
    expect(packageExportsSubpath({ './*': './dist/prefix-*?q=1' }, "./a$'%2fb")).toBe(false)
    expect(packageExportsSubpath({ './*': './dist/*?q=1' }, "./a$'%2f.js")).toBe(false)
  })

  it('handles nested warmup callbacks, destructured request params, multi-property lines without trailing comma, typed/bracket query reads, and disabled nested features', () => {
    const inlineSource = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (req, res) => {",
      '  const page = await listWidgets({',
      '    limit: 20,',
      '    // optional: bookmarks',
      '    bookmarkedBy: queryString(req.query.bookmarkedBy),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')

    // 1. Nested warmup callback `(n) => listWidgets({ limit: n })` inside the route handler MUST NOT
    //    outrank the direct handler's empty `listWidgets()` or receive `n.query` (TS2339).
    const withNestedCallback = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (request, response) => {",
      '  const warm = (n: number) => listWidgets({ limit: n })',
      '  void warm',
      '  const page = await listWidgets()',
      '  response.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredNestedCb = routerWithAddedFeatures(
      withNestedCallback,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(restoredNestedCb).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    expect(restoredNestedCb).not.toContain('n.query')
    expect(restoredNestedCb).not.toContain('req.query')

    // 2. Destructured request parameter `({ query }, res)` MUST NOT inject undefined `req` (TS2304).
    const withDestructuredParam = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async ({ query }, res) => {",
      '  void query',
      '  const page = await listWidgets({ limit: 20 })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const destructuredRes = routerWithAddedFeatures(
      withDestructuredParam,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )
    expect(destructuredRes).toBeUndefined()

    // 3. Multiline object literal with `limit: 20, tag: 'foo'` on one line MUST insert a comma
    //    after `tag: 'foo'` so no TS1005 occurs.
    const multiPropSingleLine = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (request, response) => {",
      '  const page = await listWidgets({',
      "    limit: 20, tag: 'foo'",
      '  })',
      '  response.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredComma = routerWithAddedFeatures(
      multiPropSingleLine,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(restoredComma).toContain("limit: 20, tag: 'foo',")
    expect(restoredComma).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    const parsedComma = ts.createSourceFile('comma.ts', restoredComma, ts.ScriptTarget.Latest, true)
    expect(
      (parsedComma as unknown as { parseDiagnostics?: ts.Diagnostic[] }).parseDiagnostics ?? [],
    ).toEqual([])

    // 4. Exact `/widgets` reading `request.query.tag as string` or `request.query['tag']` MUST beat `GET /`.
    const factorySource = [
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const router = createWidgetRouter({',
      '  // optional: bookmarks',
      '  enableBookmarksFilter: true,',
      '})',
      '',
      'export const bookmarksRouter = createWidgetRouter.bookmarks()',
      'export default router',
      '',
    ].join('\n')
    const routerDeclarations = [
      'export interface CreateWidgetRouterOptions {',
      '  /** Allow `?bookmarkedBy=` query filtering on `GET /widgets`. */',
      '  enableBookmarksFilter?: boolean',
      '}',
    ].join('\n')
    for (const tagExpr of ['request.query.tag as string', "request.query['tag']"]) {
      const typedInline = [
        "import { Router } from 'express'",
        "import { queryString } from '@molecule/api-resource'",
        "import { listRoot, listWidgets } from '@molecule/api-resource-widget'",
        '',
        'const router = Router()',
        "router.get('/', async (request, response) => {",
        '  const root = await listRoot({',
        '    a: queryString(request.query.a),',
        '    b: queryString(request.query.b),',
        '  })',
        '  response.json(root)',
        '})',
        "router.get('/widgets', async (request, response) => {",
        '  const items = await listWidgets({',
        `    tag: ${tagExpr},`,
        '  })',
        '  response.json(items)',
        '})',
        '',
        'export default router',
        '',
      ].join('\n')
      const bridged = routerWithAddedFeatures(
        typedInline,
        factorySource,
        ['bookmarks'],
        new Set(['bookmarks']),
        { routerDeclarations },
      )!
      const rootPart = bridged.slice(0, bridged.indexOf("router.get('/widgets',"))
      const widgetsPart = bridged.slice(bridged.indexOf("router.get('/widgets',"))
      expect(rootPart, tagExpr).not.toContain('bookmarkedBy')
      expect(widgetsPart, tagExpr).toContain('bookmarkedBy:')
    }

    // 5. Disabled nested feature MUST NOT be restored when enabling its parent, and MUST insert
    //    cleanly inside the already-present parent when enabled later.
    const nestedFeaturesSource = [
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const router = createWidgetRouter({',
      '  rateLimit: false,',
      '  // optional: bookmarks',
      '  bookmarks: {',
      '    enabled: true,',
      '    // optional: analytics',
      '    trackAnalytics: true,',
      '  },',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const strippedBoth = routerWithFeatures(
      nestedFeaturesSource,
      ['bookmarks', 'analytics'],
      new Set(),
    )
    expect(strippedBoth).not.toContain('bookmarks:')
    expect(strippedBoth).not.toContain('trackAnalytics')

    // Enable ONLY parent `bookmarks`: disabled child `analytics` MUST NOT be restored.
    const parentOnly = routerWithAddedFeatures(
      strippedBoth,
      nestedFeaturesSource,
      ['bookmarks', 'analytics'],
      new Set(['bookmarks']),
    )!
    expect(parentOnly).toContain('bookmarks:')
    expect(parentOnly).toContain('enabled: true,')
    expect(parentOnly).not.toContain('trackAnalytics')

    // Later enable child `analytics`: inserts cleanly inside existing `bookmarks: { ... }`.
    const withChild = routerWithAddedFeatures(
      parentOnly,
      nestedFeaturesSource,
      ['bookmarks', 'analytics'],
      new Set(['bookmarks', 'analytics']),
    )!
    expect(withChild).toContain('enabled: true,')
    expect(withChild).toContain('trackAnalytics: true,')
    const parsedChild = ts.createSourceFile('child.ts', withChild, ts.ScriptTarget.Latest, true)
    expect(
      (parsedChild as unknown as { parseDiagnostics?: ts.Diagnostic[] }).parseDiagnostics ?? [],
    ).toEqual([])
    expect(
      routerWithAddedFeatures(
        withChild,
        nestedFeaturesSource,
        ['bookmarks', 'analytics'],
        new Set(['bookmarks', 'analytics']),
      ),
    ).toBeUndefined()
  })

  it('rejects non-router receivers like cache.get(), anchors multiline sibling values at AST end, handles simultaneous outer+nested edits, enables child features inside existing exported feature blocks, and refuses destructured exact handlers without redirecting to sibling routes', () => {
    const inlineSource = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (req, res) => {",
      '  const page = await listWidgets({',
      '    limit: 20,',
      '    // optional: bookmarks',
      '    bookmarkedBy: queryString(req.query.bookmarkedBy),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')

    // 1. Nested `cache.get('/widgets', (n: number) => ...)` is NOT an Express router registration
    //    and MUST NOT receive `n.query` (TS2339).
    const withCacheGet = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const cache = { get: (_key: string, fn: (n: number) => unknown) => fn(1) }',
      'const router = Router()',
      "router.get('/widgets', async (request, response) => {",
      "  cache.get('/widgets', (n: number) => listWidgets({ limit: n }))",
      '  const page = await listWidgets()',
      '  response.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredCache = routerWithAddedFeatures(
      withCacheGet,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(restoredCache).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    expect(restoredCache).not.toContain('n.query')

    // 2. Multiline sibling value `limit: 20, tag: String(\n  'foo'\n)` MUST insert after `)` (not inside `String(`).
    const multilineSibling = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (request, response) => {",
      '  const page = await listWidgets({',
      '    limit: 20, tag: String(',
      "      'foo'",
      '    )',
      '  })',
      '  response.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredMultiSibling = routerWithAddedFeatures(
      multilineSibling,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(restoredMultiSibling).toContain("    limit: 20, tag: String(\n      'foo'\n    ),")
    expect(restoredMultiSibling).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    const parsedMultiSibling = ts.createSourceFile(
      'multi-sibling.ts',
      restoredMultiSibling,
      ts.ScriptTarget.Latest,
      true,
    )
    expect(
      (parsedMultiSibling as unknown as { parseDiagnostics?: ts.Diagnostic[] }).parseDiagnostics ??
        [],
    ).toEqual([])

    // 3. Simultaneous outer + nested single-line object literal restorations MUST NOT overlap or corrupt TS.
    const nestedOuterSource = [
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const router = createWidgetRouter({',
      '  rateLimit: false,',
      '  bookmarks: {',
      '    enabled: true,',
      '    // optional: analytics',
      '    trackAnalytics: true,',
      '  },',
      '  // optional: follows',
      '  enableFeed: true,',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const singleLineBoth = [
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const router = createWidgetRouter({ rateLimit: false, bookmarks: { enabled: true } })',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredBoth = routerWithAddedFeatures(
      singleLineBoth,
      nestedOuterSource,
      ['analytics', 'follows'],
      new Set(['analytics', 'follows']),
    )!
    expect(restoredBoth).toContain('trackAnalytics: true,')
    expect(restoredBoth).toContain('enableFeed: true,')
    const parsedBoth = ts.createSourceFile('both.ts', restoredBoth, ts.ScriptTarget.Latest, true)
    expect(
      (parsedBoth as unknown as { parseDiagnostics?: ts.Diagnostic[] }).parseDiagnostics ?? [],
    ).toEqual([])

    // 4. Enabling a child feature later inside an ALREADY-EXISTING exported feature-router block.
    const exportedBlockSource = [
      "import { createBookmarksRouter, createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const router = createWidgetRouter({ rateLimit: false })',
      '',
      'export const bookmarksRouter = createBookmarksRouter({',
      '  enabled: true,',
      '  // optional: analytics',
      '  trackAnalytics: true,',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const existingWithBookmarksBlock = routerWithFeatures(
      exportedBlockSource,
      ['bookmarks', 'analytics'],
      new Set(['bookmarks']),
    )
    expect(existingWithBookmarksBlock).toContain('export const bookmarksRouter =')
    expect(existingWithBookmarksBlock).not.toContain('trackAnalytics')
    const restoredBlockChild = routerWithAddedFeatures(
      existingWithBookmarksBlock,
      exportedBlockSource,
      ['bookmarks', 'analytics'],
      new Set(['bookmarks', 'analytics']),
    )!
    expect(restoredBlockChild).toContain('trackAnalytics: true,')
    const parsedBlockChild = ts.createSourceFile(
      'block-child.ts',
      restoredBlockChild,
      ts.ScriptTarget.Latest,
      true,
    )
    expect(
      (parsedBlockChild as unknown as { parseDiagnostics?: ts.Diagnostic[] }).parseDiagnostics ??
        [],
    ).toEqual([])

    // 5. Destructured exact `/widgets` handler MUST NOT redirect restoration into a sibling route!
    const destructuredExactWithSibling = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async ({ query }, res) => {",
      '  void query',
      '  const page = await listWidgets({ limit: 20 })',
      '  res.json(page)',
      '})',
      "router.get('/other', async (request, response) => {",
      '  const other = await listWidgets({ limit: 10 })',
      '  response.json(other)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    expect(
      routerWithAddedFeatures(
        destructuredExactWithSibling,
        inlineSource,
        ['bookmarks'],
        new Set(['bookmarks']),
      ),
    ).toBeUndefined()
  })

  it('scopes Express router bindings lexically, keeps restored properties outside multiline block comments and leading-comma siblings, and isolates distinct routers registering the same route', () => {
    const inlineSource = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (req, res) => {",
      '  const page = await listWidgets({',
      '    limit: 20,',
      '    // optional: bookmarks',
      '    bookmarkedBy: queryString(req.query.bookmarkedBy),',
      '    tag: queryString(req.query.tag),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')

    const parsedObjectKeys = (source: string, callee: string): string[] => {
      const sf = ts.createSourceFile('check.ts', source, ts.ScriptTarget.Latest, true)
      expect(
        (sf as unknown as { parseDiagnostics?: ts.Diagnostic[] }).parseDiagnostics ?? [],
      ).toEqual([])
      const keys: string[] = []
      const visit = (node: ts.Node): void => {
        if (
          ts.isCallExpression(node) &&
          ts.isIdentifier(node.expression) &&
          node.expression.text === callee &&
          node.arguments[0] &&
          ts.isObjectLiteralExpression(node.arguments[0])
        ) {
          for (const prop of node.arguments[0].properties) {
            if (ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name)) {
              keys.push(prop.name.text)
            }
          }
        }
        ts.forEachChild(node, visit)
      }
      visit(sf)
      return keys
    }

    // 1. An unrelated `function other(cache: Router)` elsewhere in the file MUST NOT mark a
    //    separate `cache` variable as an Express router (nor may destructured shadowing leak).
    const withUnrelatedCacheParam = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'export function other(cache: Router) {',
      '  return cache',
      '}',
      'const cache = { get: (_key: string, fn: (n: number) => unknown) => fn(1) }',
      'const router = Router()',
      'export function shadowed({ router }: { router: typeof cache }) {',
      "  return router.get('/widgets', (n: number) => listWidgets({ limit: n }))",
      '}',
      "router.get('/widgets', async (request, response) => {",
      "  cache.get('/widgets', (n: number) => listWidgets({ limit: n }))",
      '  const page = await listWidgets()',
      '  response.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredLexical = routerWithAddedFeatures(
      withUnrelatedCacheParam,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(restoredLexical).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    expect(restoredLexical).not.toContain('n.query')
    expect(parsedObjectKeys(restoredLexical, 'listWidgets')).toContain('bookmarkedBy')

    // 2. Comma followed by a multiline block comment MUST place the restored property OUTSIDE
    //    the block comment (active AST property, never silently commented out).
    const withBlockComment = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (request, response) => {",
      '  const page = await listWidgets({',
      '    limit: 20, /* multi',
      '      line comment */',
      '  })',
      '  response.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredAfterBlockComment = routerWithAddedFeatures(
      withBlockComment,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(parsedObjectKeys(restoredAfterBlockComment, 'listWidgets')).toEqual([
      'limit',
      'bookmarkedBy',
    ])

    // 3. Leading comma before a multiline sibling (both prevAnchor and nextAnchor paths) MUST
    //    produce 0 parse diagnostics and an active AST property.
    const withLeadingComma = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (request, response) => {",
      '  const page = await listWidgets({',
      '    limit: 20',
      '    , tag: String(',
      "      'foo'",
      '    )',
      '  })',
      '  response.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredLeadingComma = routerWithAddedFeatures(
      withLeadingComma,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(parsedObjectKeys(restoredLeadingComma, 'listWidgets')).toEqual([
      'limit',
      'tag',
      'bookmarkedBy',
    ])

    const withLeadingCommaNextAnchor = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (request, response) => {",
      '  const page = await listWidgets({',
      '    offset: 0',
      '    , tag: String(',
      "      'foo'",
      '    )',
      '  })',
      '  response.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredLeadingCommaNext = routerWithAddedFeatures(
      withLeadingCommaNextAnchor,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(parsedObjectKeys(restoredLeadingCommaNext, 'listWidgets')).toEqual([
      'offset',
      'bookmarkedBy',
      'tag',
    ])

    // 4. Two routers registering `GET /widgets`: when the default router's handler is
    //    destructured, options MUST NOT jump onto `adminRouter` (both inline and bridged paths).
    const twoRoutersDestructuredDefault = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'export const adminRouter = Router()',
      "adminRouter.get('/widgets', async (req, res) => {",
      '  const page = await listWidgets({',
      '    limit: 20,',
      '    tag: queryString(req.query.tag),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'const router = Router()',
      "router.get('/widgets', async ({ query }, res) => {",
      '  void query',
      '  const page = await listWidgets({ limit: 20 })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    expect(
      routerWithAddedFeatures(
        twoRoutersDestructuredDefault,
        inlineSource,
        ['bookmarks'],
        new Set(['bookmarks']),
      ),
    ).toBeUndefined()

    const factorySource = [
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const router = createWidgetRouter({',
      '  // optional: bookmarks',
      '  enableBookmarksFilter: true,',
      '})',
      '',
      'export const bookmarksRouter = createWidgetRouter.bookmarks()',
      'export default router',
      '',
    ].join('\n')
    const routerDeclarations = [
      'export interface CreateWidgetRouterOptions {',
      '  /** Allow `?bookmarkedBy=` query filtering on `GET /widgets`. */',
      '  enableBookmarksFilter?: boolean',
      '}',
    ].join('\n')
    expect(
      routerWithAddedFeatures(
        twoRoutersDestructuredDefault,
        factorySource,
        ['bookmarks'],
        new Set(['bookmarks']),
        { routerDeclarations },
      ),
    ).toBeUndefined()

    // When the default router's handler IS valid, ONLY the default router gets `bookmarkedBy`.
    const twoRoutersValidDefault = twoRoutersDestructuredDefault.replace(
      "router.get('/widgets', async ({ query }, res) => {\n  void query\n  const page = await listWidgets({ limit: 20 })",
      "router.get('/widgets', async (request, res) => {\n  const page = await listWidgets({ limit: 20, tag: queryString(request.query.tag) })",
    )
    const restoredDefaultOnly = routerWithAddedFeatures(
      twoRoutersValidDefault,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    const adminPart = restoredDefaultOnly.slice(0, restoredDefaultOnly.indexOf('const router ='))
    const defaultPart = restoredDefaultOnly.slice(restoredDefaultOnly.indexOf('const router ='))
    expect(adminPart).not.toContain('bookmarkedBy')
    expect(defaultPart).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
  })

  it('shadows outer routers in class constructors and preserves stable local router identities across prepended comments', () => {
    const inlineSource = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      "router.get('/widgets', async (req, res) => {",
      '  const page = await listWidgets({',
      '    limit: 20,',
      '    // optional: bookmarks',
      '    bookmarkedBy: queryString(req.query.bookmarkedBy),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')

    // 1. Constructor parameter `constructor(router: { get: ... })` (or typed `router: number` /
    //    local `function router()`) shadows the outer Express `router`, so its numeric callback
    //    NEVER receives `n.query` (TS2339).
    const withConstructorShadow = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const router = Router()',
      'export class ShadowHolder {',
      '  constructor(router: { get: (k: string, fn: (n: number) => unknown) => unknown }) {',
      "    router.get('/widgets', (n: number) => listWidgets({ limit: n }))",
      '  }',
      '  set handler(router: { get: (k: string, fn: (n: number) => unknown) => unknown }) {',
      "    router.get('/widgets', (n: number) => listWidgets({ limit: n }))",
      '  }',
      '}',
      "router.get('/widgets', async (request, response) => {",
      '  const page = await listWidgets()',
      '  response.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredShadow = routerWithAddedFeatures(
      withConstructorShadow,
      inlineSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    expect(restoredShadow).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    expect(restoredShadow).not.toContain('n.query')

    // 2. Prepending a header comment to a file with TWO local (unexported) routers sharing `GET /`
    //    MUST NOT shift local router identities or redirect `routerB`'s option onto `routerA`.
    const twoLocalRoutersSource = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const routerA = Router()',
      "routerA.get('/', async (req, res) => {",
      '  const page = await listWidgets({ limit: 10 })',
      '  res.json(page)',
      '})',
      '',
      'const routerB = Router()',
      "routerB.get('/', async (req, res) => {",
      '  const page = await listWidgets({',
      '    limit: 20,',
      '    // optional: bookmarks',
      '    bookmarkedBy: queryString(req.query.bookmarkedBy),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export const root = Router()',
      "root.use('/a', routerA)",
      "root.use('/b', routerB)",
      '',
    ].join('\n')
    const strippedLocal = routerWithFeatures(twoLocalRoutersSource, ['bookmarks'], new Set())
    const withPrependedComment = `// Prepended file banner comment shifting every byte offset.\n${strippedLocal}`
    const restoredLocal = routerWithAddedFeatures(
      withPrependedComment,
      twoLocalRoutersSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    const partA = restoredLocal.slice(0, restoredLocal.indexOf('const routerB ='))
    const partB = restoredLocal.slice(restoredLocal.indexOf('const routerB ='))
    expect(partA).not.toContain('bookmarkedBy')
    expect(partB).toContain('bookmarkedBy: queryString(req.query.bookmarkedBy),')

    // Even when `routerB`'s handler is destructured AND a comment is prepended, `routerA` MUST NOT steal it.
    const destructuredBWithComment = withPrependedComment.replace(
      "routerB.get('/', async (req, res) => {",
      "routerB.get('/', async ({ query }, res) => {\n  void query",
    )
    expect(
      routerWithAddedFeatures(
        destructuredBWithComment,
        twoLocalRoutersSource,
        ['bookmarks'],
        new Set(['bookmarks']),
      ),
    ).toBeUndefined()
  })

  it('rejects generic wrapper types like Cache<Router> as Express routers and preserves local factory identity under satisfies Router and reordered fluent chains', () => {
    // 1. `Cache<Router>` MUST NOT qualify as an Express router parameter: use a single-local-router
    //    source AND a target containing ONLY `Cache<Router>` so restoring generic-argument recursion
    //    WOULD match `cache` as the sole local router and inject `n.query` (proving the check fails
    //    on the buggy implementation).
    const singleLocalRouterSource = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'const localRouter = Router()',
      "localRouter.get('/widgets', async (req, res) => {",
      '  const page = await listWidgets({',
      '    limit: 20,',
      '    // optional: bookmarks',
      '    bookmarkedBy: queryString(req.query.bookmarkedBy),',
      '  })',
      '  res.json(page)',
      '})',
      '',
    ].join('\n')
    const onlyGenericCache = [
      "import type { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      'interface Cache<T> { get(k: string, fn: (n: number) => unknown): T }',
      'export function foo(cache: Cache<Router>) {',
      "  return cache.get('/widgets', (n: number) => listWidgets({ limit: n }))",
      '}',
      '',
    ].join('\n')
    expect(
      routerWithAddedFeatures(
        onlyGenericCache,
        singleLocalRouterSource,
        ['bookmarks'],
        new Set(['bookmarks']),
      ),
    ).toBeUndefined()

    // 2. Adding `satisfies Router` and reordering two chained local factory declarations MUST keep
    //    `r2`'s optional feature on `r2` (never redirecting to `r1`).
    const twoLocalFactoriesSource = [
      "import type { Router } from 'express'",
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      "const r1 = createWidgetRouter({ rateLimit: false }).get('/health', () => {})",
      'const r2 = createWidgetRouter({',
      '  rateLimit: true,',
      '  // optional: bookmarks',
      '  enableBookmarksFilter: true,',
      "}).get('/extra', () => {})",
      '',
      'export const routers = [r1, r2]',
      '',
    ].join('\n')
    const reorderedChainedSatisfies = [
      "import type { Router } from 'express'",
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      "const r2 = createWidgetRouter({ rateLimit: true }).get('/extra', () => {}) satisfies Router",
      "const r1 = createWidgetRouter({ rateLimit: false }).get('/health', () => {}) satisfies Router",
      '',
      'export const routers = [r1, r2]',
      '',
    ].join('\n')
    const restoredSatisfies = routerWithAddedFeatures(
      reorderedChainedSatisfies,
      twoLocalFactoriesSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    const r2Part = restoredSatisfies.slice(0, restoredSatisfies.indexOf('const r1 ='))
    const r1Part = restoredSatisfies.slice(restoredSatisfies.indexOf('const r1 ='))
    expect(r2Part).toContain('enableBookmarksFilter: true,')
    expect(r1Part).not.toContain('enableBookmarksFilter')

    // 3. Round-13 MEDIUM 2: Reordering two chained routers that BOTH register `GET /` MUST keep
    //    `r2`'s optional handler property on `r2` (never redirecting into `r1`).
    const chainedSameRouteSource = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      "const r1 = Router().get('/', async (req, res) => {",
      '  const page = await listWidgets({ limit: 10 })',
      '  res.json(page)',
      '})',
      "const r2 = Router().get('/', async (req, res) => {",
      '  const page = await listWidgets({',
      '    limit: 20,',
      '    // optional: bookmarks',
      '    bookmarkedBy: queryString(req.query.bookmarkedBy),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export const routers = [r1, r2]',
      '',
    ].join('\n')
    const reorderedChainedSameRoute = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      "const r2 = Router().get('/', async (request, response) => {",
      '  const page = await listWidgets({ limit: 20 })',
      '  response.json(page)',
      '})',
      "const r1 = Router().get('/', async (request, response) => {",
      '  const page = await listWidgets({ limit: 10 })',
      '  response.json(page)',
      '})',
      '',
      'export const routers = [r1, r2]',
      '',
    ].join('\n')
    const restoredSameRoute = routerWithAddedFeatures(
      reorderedChainedSameRoute,
      chainedSameRouteSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    const r2RoutePart = restoredSameRoute.slice(0, restoredSameRoute.indexOf('const r1 ='))
    const r1RoutePart = restoredSameRoute.slice(restoredSameRoute.indexOf('const r1 ='))
    expect(r2RoutePart).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    expect(r1RoutePart).not.toContain('bookmarkedBy')

    // 4. Round-14 MEDIUM 4 & Round-15 MEDIUM 4 / LOW 2: Reordered fluent chains with trailing
    //    `.head()`, `.options()`, `.link()`, and `.unlink()` AFTER `.get('/')` MUST preserve each
    //    router's variable identity so `r2`'s optional property never redirects into `r1`.
    for (const [m1, m2] of [
      ['head', 'options'],
      ['link', 'unlink'],
    ] as const) {
      const chainedTrailingMethodsSource = [
        "import { Router } from 'express'",
        "import { queryString } from '@molecule/api-resource'",
        "import { listWidgets } from '@molecule/api-resource-widget'",
        '',
        "const r1 = Router().get('/', async (req, res) => {",
        '  const page = await listWidgets({ limit: 10 })',
        '  res.json(page)',
        `}).${m1}('/t1', (_req, res) => res.end())`,
        "const r2 = Router().get('/', async (req, res) => {",
        '  const page = await listWidgets({',
        '    limit: 20,',
        '    // optional: bookmarks',
        '    bookmarkedBy: queryString(req.query.bookmarkedBy),',
        '  })',
        '  res.json(page)',
        `}).${m2}('/t2', (_req, res) => res.end())`,
        '',
        'export const routers = [r1, r2]',
        '',
      ].join('\n')
      const reorderedTrailingMethods = [
        "import { Router } from 'express'",
        "import { listWidgets } from '@molecule/api-resource-widget'",
        '',
        "const r2 = Router().get('/', async (request, response) => {",
        '  const page = await listWidgets({ limit: 20 })',
        '  response.json(page)',
        `}).${m2}('/t2', (_req, res) => res.end())`,
        "const r1 = Router().get('/', async (request, response) => {",
        '  const page = await listWidgets({ limit: 10 })',
        '  response.json(page)',
        `}).${m1}('/t1', (_req, res) => res.end())`,
        '',
        'export const routers = [r1, r2]',
        '',
      ].join('\n')
      const restoredTrailing = routerWithAddedFeatures(
        reorderedTrailingMethods,
        chainedTrailingMethodsSource,
        ['bookmarks'],
        new Set(['bookmarks']),
      )!
      const r2TrailingPart = restoredTrailing.slice(0, restoredTrailing.indexOf('const r1 ='))
      const r1TrailingPart = restoredTrailing.slice(restoredTrailing.indexOf('const r1 ='))
      expect(r2TrailingPart, `${m1}/${m2}`).toContain(
        'bookmarkedBy: queryString(request.query.bookmarkedBy),',
      )
      expect(r1TrailingPart, `${m1}/${m2}`).not.toContain('bookmarkedBy')
    }

    // 5. Round-16 MEDIUM 3: Bracket-form `Router()['get']('/', ...)` MUST preserve route identity
    //    when two routers share `GET /` and are reordered!
    const bracketRouteSource = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      "const r1 = Router()['get']('/', async (req, res) => {",
      '  const page = await listWidgets({ limit: 10 })',
      '  res.json(page)',
      '})',
      "const r2 = Router()['get']('/', async (req, res) => {",
      '  const page = await listWidgets({',
      '    limit: 20,',
      '    // optional: bookmarks',
      '    bookmarkedBy: queryString(req.query.bookmarkedBy),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export const routers = [r1, r2]',
      '',
    ].join('\n')
    const reorderedBracketRoute = [
      "import { Router } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      "const r2 = Router()['get']('/', async (request, response) => {",
      '  const page = await listWidgets({ limit: 20 })',
      '  response.json(page)',
      '})',
      "const r1 = Router()['get']('/', async (request, response) => {",
      '  const page = await listWidgets({ limit: 10 })',
      '  response.json(page)',
      '})',
      '',
      'export const routers = [r1, r2]',
      '',
    ].join('\n')
    const restoredBracket = routerWithAddedFeatures(
      reorderedBracketRoute,
      bracketRouteSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    const r2BracketPart = restoredBracket.slice(0, restoredBracket.indexOf('const r1 ='))
    const r1BracketPart = restoredBracket.slice(restoredBracket.indexOf('const r1 ='))
    expect(r2BracketPart).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    expect(r1BracketPart).not.toContain('bookmarkedBy')

    // 6. Round-17 HIGH 4: Wrapped bracket-form route handlers (`((req, res) => ...) satisfies RequestHandler`)
    //    MUST preserve router identity so reordered `r2` settings never land on `r1`!
    const wrappedBracketSource = [
      "import { Router, type RequestHandler } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      "const r1 = Router()['get']('/', ((req, res) => {",
      '  void listWidgets({ limit: 10 })',
      '  res.end()',
      '}) satisfies RequestHandler)',
      "const r2 = Router()['get']('/', ((req, res) => {",
      '  void listWidgets({',
      '    limit: 20,',
      '    // optional: bookmarks',
      '    bookmarkedBy: queryString(req.query.bookmarkedBy),',
      '  })',
      '  res.end()',
      '}) satisfies RequestHandler)',
      '',
      'export const routers = [r1, r2]',
      '',
    ].join('\n')
    const reorderedWrappedBracket = [
      "import { Router, type RequestHandler } from 'express'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      "const r2 = Router()['get']('/', ((request, response) => {",
      '  void listWidgets({ limit: 20 })',
      '  response.end()',
      '}) satisfies RequestHandler)',
      "const r1 = Router()['get']('/', ((request, response) => {",
      '  void listWidgets({ limit: 10 })',
      '  response.end()',
      '}) satisfies RequestHandler)',
      '',
      'export const routers = [r1, r2]',
      '',
    ].join('\n')
    const restoredWrappedBracket = routerWithAddedFeatures(
      reorderedWrappedBracket,
      wrappedBracketSource,
      ['bookmarks'],
      new Set(['bookmarks']),
    )!
    const r2WrappedPart = restoredWrappedBracket.slice(
      0,
      restoredWrappedBracket.indexOf('const r1 ='),
    )
    const r1WrappedPart = restoredWrappedBracket.slice(restoredWrappedBracket.indexOf('const r1 ='))
    expect(r2WrappedPart).toContain('bookmarkedBy: queryString(request.query.bookmarkedBy),')
    expect(r1WrappedPart).not.toContain('bookmarkedBy')

    // 7. Round-17 HIGH 5: Factory-to-inline declaration-driven bridging MUST preserve local router
    //    ownership (`r2` vs default `r1`) so an option enabled ONLY on local `r2` never lands on `r1`!
    const factoryWithDefaultAndLocal = [
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const r1 = createWidgetRouter({ rateLimit: false })',
      'const r2 = createWidgetRouter({',
      '  rateLimit: true,',
      '  // optional: tags',
      '  enableTagFilter: true,',
      '})',
      '',
      'export { r2 }',
      'export default r1',
      '',
    ].join('\n')
    // Also test unexported local `r2` (not in `export { r2 }`, e.g. `export const all = [r1, r2]`).
    const factoryWithUnexportedLocal = factoryWithDefaultAndLocal.replace(
      'export { r2 }\nexport default r1',
      'export const all = [r1, r2]\nexport default r1',
    )
    const tagDecls = [
      'export interface CreateWidgetRouterOptions {',
      '  /** Allow `?tag=` query filtering on `GET /`. */',
      '  enableTagFilter?: boolean',
      '}',
    ].join('\n')
    const inlineDefaultAndLocalTarget = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listWidgets } from '@molecule/api-resource-widget'",
      '',
      "const r1 = Router()['get']('/', async (req, res) => {",
      '  const page = await listWidgets({ limit: queryString(req.query.limit) })',
      '  res.json(page)',
      '})',
      "const r2 = Router()['get']('/', async (req, res) => {",
      '  const page = await listWidgets({ limit: queryString(req.query.limit) })',
      '  res.json(page)',
      '})',
      '',
      'export const all = [r1, r2]',
      'export default r1',
      '',
    ].join('\n')
    const bridgedLocalOnly = routerWithAddedFeatures(
      inlineDefaultAndLocalTarget,
      factoryWithUnexportedLocal,
      ['tags'],
      new Set(['tags']),
      { routerDeclarations: tagDecls },
    )!
    const r1BridgePart = bridgedLocalOnly.slice(0, bridgedLocalOnly.indexOf('const r2 ='))
    const r2BridgePart = bridgedLocalOnly.slice(bridgedLocalOnly.indexOf('const r2 ='))
    expect(r1BridgePart).not.toContain('tag:')
    expect(r2BridgePart).toContain('tag: queryString(req.query.tag),')

    // 8. Round-17 MEDIUM 3: Documented `HEAD /sizes` query option MUST NOT insert into unrelated
    //    `GET /all` (and MUST insert into `HEAD /sizes` when that route exists).
    const headFactorySource = [
      "import { createSizeRouter } from '@molecule/api-resource-size/express'",
      '',
      'export default createSizeRouter({',
      '  // optional: tags',
      '  enableHeadTagFilter: true,',
      '})',
      '',
    ].join('\n')
    const headDecls = [
      'export interface CreateSizeRouterOptions {',
      '  /** Allow `?tag=` on `HEAD /sizes`. */',
      '  enableHeadTagFilter?: boolean',
      '}',
    ].join('\n')
    const onlyGetAllTarget = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listSizes } from '@molecule/api-resource-size'",
      '',
      'const router = Router()',
      "router.get('/all', async (req, res) => {",
      '  const page = await listSizes({ q: queryString(req.query.q) })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    expect(
      routerWithAddedFeatures(onlyGetAllTarget, headFactorySource, ['tags'], new Set(['tags']), {
        routerDeclarations: headDecls,
      }),
    ).toBeUndefined()

    const getAllAndHeadSizesTarget = onlyGetAllTarget.replace(
      'export default router',
      [
        "router.head('/sizes', async (req, res) => {",
        '  await listSizes({ q: queryString(req.query.q) })',
        '  res.end()',
        '})',
        '',
        'export default router',
      ].join('\n'),
    )
    const bridgedHeadSizes = routerWithAddedFeatures(
      getAllAndHeadSizesTarget,
      headFactorySource,
      ['tags'],
      new Set(['tags']),
      { routerDeclarations: headDecls },
    )!
    const getAllPart = bridgedHeadSizes.slice(0, bridgedHeadSizes.indexOf("router.head('/sizes'"))
    const headSizesPart = bridgedHeadSizes.slice(bridgedHeadSizes.indexOf("router.head('/sizes'"))
    expect(getAllPart).not.toContain('tag:')
    expect(headSizesPart).toContain('tag: queryString(req.query.tag),')

    // 9. Round-18 HIGH 4: Aliased factory import (`import { createWidgetRouter as make }`) MUST
    //    preserve local router ownership (`r2` vs default `r1`) during factory-to-inline migration!
    const aliasedFactorySource = factoryWithUnexportedLocal
      .replace(
        "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
        "import { createWidgetRouter as make } from '@molecule/api-resource-widget/express'",
      )
      .replaceAll('createWidgetRouter(', 'make(')
    const bridgedAliasedFactory = routerWithAddedFeatures(
      inlineDefaultAndLocalTarget,
      aliasedFactorySource,
      ['tags'],
      new Set(['tags']),
      { routerDeclarations: tagDecls },
    )!
    const r1AliasedPart = bridgedAliasedFactory.slice(
      0,
      bridgedAliasedFactory.indexOf('const r2 ='),
    )
    const r2AliasedPart = bridgedAliasedFactory.slice(bridgedAliasedFactory.indexOf('const r2 ='))
    expect(r1AliasedPart).not.toContain('tag:')
    expect(r2AliasedPart).toContain('tag: queryString(req.query.tag),')

    // 10. Round-18 HIGH 5: Wrapped route paths (`'/sizes' as const`) MUST match `/sizes` instead
    //     of landing on an earlier `/all` route!
    const wrappedPathSource = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listSizes } from '@molecule/api-resource-size'",
      '',
      'const router = Router()',
      "router.get('/sizes' as const, async (req, res) => {",
      '  const page = await listSizes({',
      '    q: queryString(req.query.q),',
      '    // optional: tags',
      '    tag: queryString(req.query.tag),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const allBeforeSizesTarget = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listSizes } from '@molecule/api-resource-size'",
      '',
      'const router = Router()',
      "router.get('/all', async (req, res) => {",
      '  const page = await listSizes({ q: queryString(req.query.q) })',
      '  res.json(page)',
      '})',
      "router.get('/sizes' as const, async (req, res) => {",
      '  const page = await listSizes({ q: queryString(req.query.q) })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredWrappedPath = routerWithAddedFeatures(
      allBeforeSizesTarget,
      wrappedPathSource,
      ['tags'],
      new Set(['tags']),
    )!
    const allPart = restoredWrappedPath.slice(0, restoredWrappedPath.indexOf("router.get('/sizes'"))
    const sizesPart = restoredWrappedPath.slice(restoredWrappedPath.indexOf("router.get('/sizes'"))
    expect(allPart).not.toContain('tag:')
    expect(sizesPart).toContain('tag: queryString(req.query.tag),')

    // 11. Round-18 MEDIUM 3: JSDoc trailing punctuation (`/** Allow ?tag= on HEAD /sizes. */`)
    //     MUST route to `HEAD /sizes` and NOT fall back to `HEAD /`!
    const headRootAndSizesTarget = [
      "import { Router } from 'express'",
      "import { queryString } from '@molecule/api-resource'",
      "import { listSizes } from '@molecule/api-resource-size'",
      '',
      'const router = Router()',
      "router.head('/', async (req, res) => {",
      '  await listSizes({ q: queryString(req.query.q) })',
      '  res.end()',
      '})',
      "router.head('/sizes', async (req, res) => {",
      '  await listSizes({ q: queryString(req.query.q) })',
      '  res.end()',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const headPunctDecls = [
      'export interface CreateSizeRouterOptions {',
      '  /** Allow ?tag= on HEAD /sizes. */',
      '  enableHeadTagFilter?: boolean',
      '}',
    ].join('\n')
    const bridgedHeadPunct = routerWithAddedFeatures(
      headRootAndSizesTarget,
      headFactorySource,
      ['tags'],
      new Set(['tags']),
      { routerDeclarations: headPunctDecls },
    )!
    const headRootPart = bridgedHeadPunct.slice(0, bridgedHeadPunct.indexOf("router.head('/sizes'"))
    const headExactPart = bridgedHeadPunct.slice(bridgedHeadPunct.indexOf("router.head('/sizes'"))
    expect(headRootPart).not.toContain('tag:')
    expect(headExactPart).toContain('tag: queryString(req.query.tag),')

    // 12. Round-19 HIGH 5: Aliasing an existing factory import (`createArticleRouter as make`)
    //     MUST still allow feature reinjection of BOTH the filter option AND companion router!
    const articleFactoryTemplate = [
      "import { createArticleRouter } from '@molecule/api-resource-article/express'",
      "import { createReactionRouter } from '@molecule/api-resource-reaction/express'",
      '',
      'export default createArticleRouter({',
      '  rateLimit: false,',
      '  // optional: reactions',
      '  enableFavoritesFilter: true,',
      '})',
      '',
      '// optional: reactions',
      "export const reactionsRouter = createReactionRouter({ resourceTypes: ['article'] })",
      '',
    ].join('\n')
    const aliasedArticleExisting = [
      "import { createArticleRouter as make } from '@molecule/api-resource-article/express'",
      '',
      'export default make({',
      '  rateLimit: false,',
      '})',
      '',
    ].join('\n')
    const reinjectedAliasedArticle = routerWithAddedFeatures(
      aliasedArticleExisting,
      articleFactoryTemplate,
      ['reactions'],
      new Set(['reactions']),
    )
    expect(reinjectedAliasedArticle).toBeDefined()
    expect(reinjectedAliasedArticle).toContain('enableFavoritesFilter: true,')
    expect(reinjectedAliasedArticle).toContain('export const reactionsRouter =')

    // 13. Round-19 HIGH 6: Local `const make = createWidgetRouter` alias MUST preserve local
    //     router ownership (`r2` vs default `r1`) during factory-to-inline migration!
    const localAliasFactorySource = [
      "import { createWidgetRouter } from '@molecule/api-resource-widget/express'",
      '',
      'const make = createWidgetRouter',
      'const r1 = make({ rateLimit: false })',
      'const r2 = make({',
      '  rateLimit: true,',
      '  // optional: tags',
      '  enableTagFilter: true,',
      '})',
      '',
      'export const all = [r1, r2]',
      'export default r1',
      '',
    ].join('\n')
    const bridgedLocalAlias = routerWithAddedFeatures(
      inlineDefaultAndLocalTarget,
      localAliasFactorySource,
      ['tags'],
      new Set(['tags']),
      { routerDeclarations: tagDecls },
    )!
    const r1LocalAliasPart = bridgedLocalAlias.slice(0, bridgedLocalAlias.indexOf('const r2 ='))
    const r2LocalAliasPart = bridgedLocalAlias.slice(bridgedLocalAlias.indexOf('const r2 ='))
    expect(r1LocalAliasPart).not.toContain('tag:')
    expect(r2LocalAliasPart).toContain('tag: queryString(req.query.tag),')

    // 14. Round-20 HIGH 4: Wrapper function shadowing an aliased factory import
    //     (`import { createArticleRouter as make } ...; const createArticleRouter = () => make({ rateLimit: false }); export default createArticleRouter()`)
    //     MUST inject the option into `make(...)`, emit `make.reactions()`, avoid duplicate imports,
    //     and compile with 0 TypeScript diagnostics (zero TS2440 / TS2339 / TS2554)!
    const articleRegistryTemplate = [
      "import { createArticleRouter } from '@molecule/api-resource-article/express'",
      '',
      'const router = createArticleRouter({',
      '  // optional: reactions',
      '  enableFavoritesFilter: true,',
      '})',
      '',
      '/** Favorite routes, mounted when `@molecule/api-resource-reaction` is installed. */',
      'export const reactionsRouter = createArticleRouter.reactions()',
      '',
      'export default router',
      '',
    ].join('\n')
    const wrapperShadowingAliasedExisting = [
      "import { createArticleRouter as make } from '@molecule/api-resource-article/express'",
      'const createArticleRouter = () => make({ rateLimit: false })',
      'export default createArticleRouter()',
      '',
    ].join('\n')
    const reinjectedWrapperShadow = routerWithAddedFeatures(
      wrapperShadowingAliasedExisting,
      articleRegistryTemplate,
      ['reactions'],
      new Set(['reactions']),
    )
    expect(reinjectedWrapperShadow).toBeDefined()
    expect(reinjectedWrapperShadow).toContain('enableFavoritesFilter: true,')
    expect(reinjectedWrapperShadow).toContain('export const reactionsRouter = make.reactions()')
    expect(reinjectedWrapperShadow).not.toContain('createArticleRouter.reactions()')
    expect(reinjectedWrapperShadow).not.toContain('createArticleRouter({')
    expect(reinjectedWrapperShadow).not.toMatch(/import\s*\{[^}]*\bcreateArticleRouter\s*[,}]/)
    // Compile the reinjected TypeScript with real `ts.createProgram` and assert 0 diagnostics!
    {
      const compilerOpts: ts.CompilerOptions = {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
        strict: true,
        noEmit: true,
        skipLibCheck: true,
      }
      const stubDecl = [
        "declare module '@molecule/api-resource-article/express' {",
        '  export interface RouterStub { __router: true }',
        '  export interface CreateArticleRouterOptions {',
        '    rateLimit?: boolean',
        '    enableFavoritesFilter?: boolean',
        '  }',
        '  export interface CreateArticleRouterFn {',
        '    (options?: CreateArticleRouterOptions): RouterStub',
        '    reactions(): RouterStub',
        '  }',
        '  export const createArticleRouter: CreateArticleRouterFn',
        '}',
      ].join('\n')
      const files = new Map<string, string>([
        ['/virtual/article.ts', reinjectedWrapperShadow!],
        ['/virtual/stubs.d.ts', stubDecl],
      ])
      const host = ts.createCompilerHost(compilerOpts)
      const origGetSourceFile = host.getSourceFile.bind(host)
      const origFileExists = host.fileExists.bind(host)
      const origReadFile = host.readFile.bind(host)
      host.fileExists = (f) => files.has(f) || origFileExists(f)
      host.readFile = (f) => files.get(f) ?? origReadFile(f)
      host.getSourceFile = (f, langVersion, onError, shouldCreate) => {
        const text = files.get(f)
        if (text !== undefined) return ts.createSourceFile(f, text, langVersion, true)
        return origGetSourceFile(f, langVersion, onError, shouldCreate)
      }
      const prog = ts.createProgram(
        ['/virtual/article.ts', '/virtual/stubs.d.ts'],
        compilerOpts,
        host,
      )
      const diags = ts
        .getPreEmitDiagnostics(prog, prog.getSourceFile('/virtual/article.ts'))
        .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
      expect(diags).toEqual([])
    }

    // 15. Round-20 HIGH 5: Multiple `.list(...)` calls in one handler (`orders.list` before
    //     `products.list`) MUST restore the product `tag` filter ONLY into `products.list`,
    //     leaving `orders.list` untouched (both template matching and declaration bridging)!
    const productListTemplate = [
      "import { Router } from 'express'",
      "import { queryLimit, queryString } from '@molecule/api-resource'",
      "import { products } from '@molecule/api-resource-product'",
      '',
      'const router = Router()',
      "router.get('/products', async (req, res) => {",
      '  const page = await products.list({',
      '    limit: queryLimit(req.query.limit),',
      '    // optional: tags',
      '    tag: queryString(req.query.tag),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const ordersBeforeProductsExisting = [
      "import { Router } from 'express'",
      "import { queryLimit, queryString } from '@molecule/api-resource'",
      "import { orders } from '@molecule/api-resource-order'",
      "import { products } from '@molecule/api-resource-product'",
      '',
      'const router = Router()',
      "router.get('/products', async (req, res) => {",
      '  const recentOrders = await orders.list({',
      '    q: queryString(req.query.q),',
      '    limit: queryLimit(req.query.limit),',
      '  })',
      '  const page = await products.list({',
      '    q: queryString(req.query.q),',
      '    limit: queryLimit(req.query.limit),',
      '  })',
      '  res.json({ recentOrders, page })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredProductsDirect = routerWithAddedFeatures(
      ordersBeforeProductsExisting,
      productListTemplate,
      ['tags'],
      new Set(['tags']),
    )!
    const ordersCallIdx = restoredProductsDirect.indexOf('orders.list(')
    const productsCallIdx = restoredProductsDirect.indexOf('products.list(')
    expect(ordersCallIdx).toBeGreaterThan(-1)
    expect(productsCallIdx).toBeGreaterThan(ordersCallIdx)
    const ordersSlice = restoredProductsDirect.slice(ordersCallIdx, productsCallIdx)
    const productsSlice = restoredProductsDirect.slice(productsCallIdx)
    expect(ordersSlice).not.toContain('tag:')
    expect(productsSlice).toContain('tag: queryString(req.query.tag),')

    // Also verify declaration-driven bridging (without legacySource) picks `products.list` over `orders.list`!
    const productFactorySource = [
      "import { createProductRouter } from '@molecule/api-resource-product/express'",
      'export default createProductRouter({',
      '  // optional: tags',
      '  enableTagFilter: true,',
      '})',
      '',
    ].join('\n')
    const productDecls = [
      'export interface CreateProductRouterOptions {',
      '  /** Allow ?tag= filtering on GET /products. */',
      '  enableTagFilter?: boolean',
      '}',
    ].join('\n')
    const restoredProductsBridged = routerWithAddedFeatures(
      ordersBeforeProductsExisting,
      productFactorySource,
      ['tags'],
      new Set(['tags']),
      { routerDeclarations: productDecls },
    )!
    const bridgedOrdersSlice = restoredProductsBridged.slice(
      restoredProductsBridged.indexOf('orders.list('),
      restoredProductsBridged.indexOf('products.list('),
    )
    const bridgedProductsSlice = restoredProductsBridged.slice(
      restoredProductsBridged.indexOf('products.list('),
    )
    expect(bridgedOrdersSlice).not.toContain('tag:')
    expect(bridgedProductsSlice).toContain('tag: queryString(req.query.tag),')

    // 16. Round-21 HIGH 5: Separate-module namespace imports (`import * as orders from './orders.js'`
    //     and `import * as products from './products.js'`) MUST NOT cross-match on `.list` ->
    //     product `tag` filter MUST land ONLY on `products.list` (and aliased `catalog.list` from
    //     `./products.js`), leaving `orders.list` completely untouched!
    const nsProductsTemplate = [
      "import { Router } from 'express'",
      "import { queryLimit, queryString } from '@molecule/api-resource'",
      "import * as products from './products.js'",
      '',
      'const router = Router()',
      "router.get('/products', async (req, res) => {",
      '  const page = await products.list({',
      '    limit: queryLimit(req.query.limit),',
      '    // optional: tags',
      '    tag: queryString(req.query.tag),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const nsOrdersBeforeProductsExisting = [
      "import { Router } from 'express'",
      "import { queryLimit, queryString } from '@molecule/api-resource'",
      "import * as orders from './orders.js'",
      "import * as products from './products.js'",
      '',
      'const router = Router()',
      "router.get('/products', async (req, res) => {",
      '  const recentOrders = await orders.list({ limit: queryLimit(req.query.limit) })',
      '  const page = await products.list({ limit: queryLimit(req.query.limit) })',
      '  res.json({ recentOrders, page })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredNsProducts = routerWithAddedFeatures(
      nsOrdersBeforeProductsExisting,
      nsProductsTemplate,
      ['tags'],
      new Set(['tags']),
    )!
    const nsOrdersSlice = restoredNsProducts.slice(
      restoredNsProducts.indexOf('orders.list('),
      restoredNsProducts.indexOf('products.list('),
    )
    const nsProductsSlice = restoredNsProducts.slice(restoredNsProducts.indexOf('products.list('))
    expect(nsOrdersSlice).not.toContain('tag:')
    expect(nsProductsSlice).toContain('tag: queryString(req.query.tag),')

    // Also verify aliased namespace import of `./products.js` (`import * as catalog from './products.js'`)
    const nsAliasedProductsExisting = nsOrdersBeforeProductsExisting
      .replace(
        "import * as products from './products.js'",
        "import * as catalog from './products.js'",
      )
      .replace('products.list(', 'catalog.list(')
    const restoredNsAliased = routerWithAddedFeatures(
      nsAliasedProductsExisting,
      nsProductsTemplate,
      ['tags'],
      new Set(['tags']),
    )!
    const nsAliasedOrdersSlice = restoredNsAliased.slice(
      restoredNsAliased.indexOf('orders.list('),
      restoredNsAliased.indexOf('catalog.list('),
    )
    const nsAliasedCatalogSlice = restoredNsAliased.slice(
      restoredNsAliased.indexOf('catalog.list('),
    )
    expect(nsAliasedOrdersSlice).not.toContain('tag:')
    expect(nsAliasedCatalogSlice).toContain('tag: queryString(req.query.tag),')

    // 17. Round-22 HIGH 2: Aliased named imports (`import { list as ordersList } from './orders.js'`
    //     vs `import { list as productsList } from './products.js'`) MUST NOT cross-match on bare
    //     original export name `list`: product `tag` filter MUST land ONLY on `productsList` (both
    //     direct template matching and declaration-driven bridging)!
    const namedListTemplate = [
      "import { Router } from 'express'",
      "import { queryLimit, queryString } from '@molecule/api-resource'",
      "import { list } from './products.js'",
      '',
      'const router = Router()',
      "router.get('/products', async (req, res) => {",
      '  const page = await list({',
      '    limit: queryLimit(req.query.limit),',
      '    // optional: tags',
      '    tag: queryString(req.query.tag),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const aliasedNamedOrdersBeforeProducts = [
      "import { Router } from 'express'",
      "import { queryLimit, queryString } from '@molecule/api-resource'",
      "import { list as ordersList } from './orders.js'",
      "import { list as productsList } from './products.js'",
      '',
      'const router = Router()',
      "router.get('/products', async (req, res) => {",
      '  const recentOrders = await ordersList({',
      '    q: queryString(req.query.q),',
      '    limit: queryLimit(req.query.limit),',
      '  })',
      '  const page = await productsList({',
      '    q: queryString(req.query.q),',
      '    limit: queryLimit(req.query.limit),',
      '  })',
      '  res.json({ recentOrders, page })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredNamedAliasedDirect = routerWithAddedFeatures(
      aliasedNamedOrdersBeforeProducts,
      namedListTemplate,
      ['tags'],
      new Set(['tags']),
    )!
    expect(
      restoredNamedAliasedDirect.slice(
        restoredNamedAliasedDirect.indexOf('ordersList('),
        restoredNamedAliasedDirect.indexOf('productsList('),
      ),
    ).not.toContain('tag:')
    expect(
      restoredNamedAliasedDirect.slice(restoredNamedAliasedDirect.indexOf('productsList(')),
    ).toContain('tag: queryString(req.query.tag),')

    const restoredNamedAliasedBridged = routerWithAddedFeatures(
      aliasedNamedOrdersBeforeProducts,
      productFactorySource,
      ['tags'],
      new Set(['tags']),
      { routerDeclarations: productDecls },
    )!
    expect(
      restoredNamedAliasedBridged.slice(
        restoredNamedAliasedBridged.indexOf('ordersList('),
        restoredNamedAliasedBridged.indexOf('productsList('),
      ),
    ).not.toContain('tag:')
    expect(
      restoredNamedAliasedBridged.slice(restoredNamedAliasedBridged.indexOf('productsList(')),
    ).toContain('tag: queryString(req.query.tag),')

    // 18. Round-23 HIGH 3: Separate-directory same-filename aliased imports (`./orders/service.js`
    //     vs `./products/service.js`) share generic filename `service`, so stem matching MUST inspect
    //     full directory segments (`orders` vs `products`) and land `tag` ONLY on `productsList`!
    const nestedDirProductsTemplate = [
      "import { Router } from 'express'",
      "import { queryLimit, queryString } from '@molecule/api-resource'",
      "import { list } from './products/service.js'",
      '',
      'const router = Router()',
      "router.get('/products', async (req, res) => {",
      '  const page = await list({',
      '    limit: queryLimit(req.query.limit),',
      '    // optional: tags',
      '    tag: queryString(req.query.tag),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const nestedDirOrdersBeforeProducts = [
      "import { Router } from 'express'",
      "import { queryLimit, queryString } from '@molecule/api-resource'",
      "import { list as ordersList } from './orders/service.js'",
      "import { list as productsList } from './products/service.js'",
      '',
      'const router = Router()',
      "router.get('/products', async (req, res) => {",
      '  const recentOrders = await ordersList({',
      '    q: queryString(req.query.q),',
      '    limit: queryLimit(req.query.limit),',
      '  })',
      '  const page = await productsList({',
      '    q: queryString(req.query.q),',
      '    limit: queryLimit(req.query.limit),',
      '  })',
      '  res.json({ recentOrders, page })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    for (const [label, template] of [
      ['nested-dir-relative', nestedDirProductsTemplate],
      [
        'package-spec',
        nestedDirProductsTemplate.replace(
          './products/service.js',
          '@molecule/api-resource-product',
        ),
      ],
    ] as const) {
      const restoredNested = routerWithAddedFeatures(
        nestedDirOrdersBeforeProducts,
        template,
        ['tags'],
        new Set(['tags']),
      )!
      expect(
        restoredNested.slice(
          restoredNested.indexOf('ordersList('),
          restoredNested.indexOf('productsList('),
        ),
        label,
      ).not.toContain('tag:')
      expect(restoredNested.slice(restoredNested.indexOf('productsList(')), label).toContain(
        'tag: queryString(req.query.tag),',
      )
    }

    // 19. Round-23 HIGH 4: Restoring an optional property referencing a namespace import
    //     (`import * as qs from '@molecule/api-resource'` -> `tag: qs.queryString(req.query.tag)`)
    //     MUST copy the missing namespace import (and rename cleanly if locally shadowed) with 0 TS2304!
    const nsHelperTemplate = [
      "import { Router } from 'express'",
      "import * as qs from '@molecule/api-resource'",
      "import { list } from './products/service.js'",
      '',
      'const router = Router()',
      "router.get('/products', async (req, res) => {",
      '  const page = await list({',
      '    limit: 20,',
      '    // optional: tags',
      '    tag: qs.queryString(req.query.tag),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const nsHelperExisting = routerWithFeatures(nsHelperTemplate, ['tags'], new Set())
    expect(nsHelperExisting).not.toContain("import * as qs from '@molecule/api-resource'")
    const restoredNsHelper = routerWithAddedFeatures(
      nsHelperExisting,
      nsHelperTemplate,
      ['tags'],
      new Set(['tags']),
    )!
    expect(restoredNsHelper).toContain("import * as qs from '@molecule/api-resource'")
    expect(restoredNsHelper).toContain('tag: qs.queryString(req.query.tag),')

    // Also test local shadowing of `qs`: emits aliased `import * as __mlclQs from '@molecule/api-resource'`!
    const shadowedQsExisting = `${nsHelperExisting}\nexport const qs = 'local'\n`
    const restoredShadowedQs = routerWithAddedFeatures(
      shadowedQsExisting,
      nsHelperTemplate,
      ['tags'],
      new Set(['tags']),
    )!
    expect(restoredShadowedQs).toContain("import * as __mlclQs from '@molecule/api-resource'")
    expect(restoredShadowedQs).toContain('tag: __mlclQs.queryString(req.query.tag),')

    // Compile BOTH restored outputs with real TypeScript (`ts.createProgram`) asserting 0 diagnostics!
    for (const [label, code] of [
      ['restored-ns-helper.ts', restoredNsHelper],
      ['restored-shadowed-ns-helper.ts', restoredShadowedQs],
    ] as const) {
      const ambientPath = '/virtual/ambient.d.ts'
      const servicePath = '/virtual/products/service.ts'
      const routerPath = `/virtual/${label}`
      const ambient = [
        "declare module 'express' {",
        '  export interface Req { query: Record<string, unknown> }',
        '  export interface Res { json: (v: unknown) => void }',
        '  export interface RouterInstance { get: (p: string, h: (req: Req, res: Res) => unknown) => void }',
        '  export function Router(): RouterInstance',
        '}',
        "declare module '@molecule/api-resource' {",
        '  export function queryString(v: unknown): string | undefined',
        '}',
      ].join('\n')
      const serviceSrc =
        'export declare function list(opts: { limit?: number; tag?: string }): Promise<unknown>\n'
      const files = new Map([
        ['/virtual/package.json', '{"type":"module"}'],
        [ambientPath, ambient],
        [servicePath, serviceSrc],
        [routerPath, code],
      ])
      const host = ts.createCompilerHost({
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
        strict: true,
        noEmit: true,
        skipLibCheck: true,
      })
      const origGetSourceFile = host.getSourceFile.bind(host)
      const origFileExists = host.fileExists.bind(host)
      const origReadFile = host.readFile.bind(host)
      const origDirectoryExists = host.directoryExists?.bind(host)
      host.fileExists = (f) => files.has(f) || origFileExists(f)
      host.readFile = (f) => files.get(f) ?? origReadFile(f)
      host.directoryExists = (d) =>
        d === '/virtual' || d === '/virtual/products' || Boolean(origDirectoryExists?.(d))
      host.getSourceFile = (f, v) =>
        files.has(f) ? ts.createSourceFile(f, files.get(f)!, v, true) : origGetSourceFile(f, v)
      const prog = ts.createProgram(
        [ambientPath, servicePath, routerPath],
        {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.NodeNext,
          moduleResolution: ts.ModuleResolutionKind.NodeNext,
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
        host,
      )
      const diags = ts
        .getPreEmitDiagnostics(prog, prog.getSourceFile(routerPath))
        .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
      expect(diags, label).toEqual([])
    }

    // 20. Round-24 HIGH 3: Exclude Express response calls (`res.json(...)`) in
    //     `findInlineQueryListTarget` so `list({ limit })` receives `favoritedBy` and `res.json`
    //     NEVER receives a query filter!
    const articleFactoryStub = [
      "import { createArticleRouter } from '@molecule/api-resource-article/express'",
      'export default createArticleRouter({',
      '  // optional: reactions',
      '  enableFavoritesFilter: true,',
      '})',
      '',
      '// optional: reactions',
      'export const reactionsRouter = createArticleRouter.reactions()',
      '',
    ].join('\n')
    const articleFactoryDecls = [
      'export interface CreateArticleRouterOptions {',
      '  /** Allow ?favoritedBy= filtering on GET /articles. */',
      '  enableFavoritesFilter?: boolean',
      '}',
    ].join('\n')
    const listBeforeResJsonExisting = [
      "import { Router } from 'express'",
      "import { list } from './articles/service.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const limit = Number(req.query.limit ?? 20)',
      '  const items = await list({ limit })',
      '  res.json({ items, page: Number(req.query.page ?? 1) })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredListNotResJson = routerWithAddedFeatures(
      listBeforeResJsonExisting,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    const listCallSlice = restoredListNotResJson.slice(
      restoredListNotResJson.indexOf('list({'),
      restoredListNotResJson.indexOf('res.json('),
    )
    const resJsonSlice = restoredListNotResJson.slice(restoredListNotResJson.indexOf('res.json('))
    expect(listCallSlice).toContain('favoritedBy:')
    expect(resJsonSlice).not.toContain('favoritedBy:')

    // 21. Round-24 HIGH 4: Nested child service path `./articles/comments/service.js` called
    //     before `./articles/service.js` MUST NOT steal the parent `articles` filter (prioritize
    //     the deepest non-generic segment `comments` vs `articles`)!
    const nestedChildBeforeParentExisting = [
      "import { Router } from 'express'",
      "import { queryLimit, queryString } from '@molecule/api-resource'",
      "import { list as listComments } from './articles/comments/service.js'",
      "import { list as listArticles } from './articles/service.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const comments = await listComments({',
      '    q: queryString(req.query.q),',
      '    limit: queryLimit(req.query.limit),',
      '  })',
      '  const articles = await listArticles({',
      '    q: queryString(req.query.q),',
      '    limit: queryLimit(req.query.limit),',
      '  })',
      '  res.json({ comments, articles })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const directArticlesTemplate = [
      "import { Router } from 'express'",
      "import { queryLimit, queryString } from '@molecule/api-resource'",
      "import { list } from './articles/service.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const articles = await list({',
      '    limit: queryLimit(req.query.limit),',
      '    // optional: reactions',
      '    favoritedBy: queryString(req.query.favoritedBy),',
      '  })',
      '  res.json(articles)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    for (const [label, restoredNestedParent] of [
      [
        'direct',
        routerWithAddedFeatures(
          nestedChildBeforeParentExisting,
          directArticlesTemplate,
          ['reactions'],
          new Set(['reactions']),
        )!,
      ],
      [
        'bridged',
        routerWithAddedFeatures(
          nestedChildBeforeParentExisting,
          articleFactoryStub,
          ['reactions'],
          new Set(['reactions']),
          { routerDeclarations: articleFactoryDecls },
        )!,
      ],
    ] as const) {
      const commentsSlice = restoredNestedParent.slice(
        restoredNestedParent.indexOf('listComments('),
        restoredNestedParent.indexOf('listArticles('),
      )
      const articlesSlice = restoredNestedParent.slice(
        restoredNestedParent.indexOf('listArticles('),
      )
      expect(commentsSlice, label).not.toContain('favoritedBy:')
      expect(articlesSlice, label).toContain('favoritedBy:')
    }

    // 22. Round-24 HIGH 5: Existing `import type { createArticleRouter }` MUST NOT suppress
    //     adding a runtime value import when injecting `reactionsRouter` (0 TS1361 / TS2300)!
    const typeOnlyExisting = [
      "import type { createArticleRouter } from '@molecule/api-resource-article/express'",
      "import { Router } from 'express'",
      "import { queryLimit, queryString } from '@molecule/api-resource'",
      "import { list } from './articles/service.js'",
      '',
      'export type ArticleRouterFn = typeof createArticleRouter',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const items = await list({ q: queryString(req.query.q), limit: queryLimit(req.query.limit) })',
      '  res.json(items)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredWithTypeOnly = routerWithAddedFeatures(
      typeOnlyExisting,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(restoredWithTypeOnly).toContain(
      "import type { createArticleRouter } from '@molecule/api-resource-article/express'",
    )
    expect(restoredWithTypeOnly).toContain(
      "import { createArticleRouter as __mlclCreateArticleRouter } from '@molecule/api-resource-article/express'",
    )
    expect(restoredWithTypeOnly).toContain('__mlclCreateArticleRouter.reactions()')

    // 23. Round-24 HIGH 6: Handler-local `const qs = req.query` shadowing restored namespace
    //     `import * as qs from '@molecule/api-resource'` MUST alias to `__mlclQs` (0 TS errors +
    //     runtime invokes `@molecule/api-resource`, never `req.query.queryString`)!
    const handlerLocalShadowExisting = [
      "import { Router } from 'express'",
      "import { list } from './products/service.js'",
      '',
      'const router = Router()',
      "router.get('/products', async (req, res) => {",
      '  const qs = req.query',
      '  const page = await list({',
      '    limit: Number(qs.limit ?? 20),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredHandlerShadow = routerWithAddedFeatures(
      handlerLocalShadowExisting,
      nsHelperTemplate,
      ['tags'],
      new Set(['tags']),
    )!
    expect(restoredHandlerShadow).toContain("import * as __mlclQs from '@molecule/api-resource'")
    expect(restoredHandlerShadow).toContain('tag: __mlclQs.queryString(req.query.tag),')

    // 24. Round-24 MEDIUM 1: Legacy router restoration when `legacySource` imports `* as qs`
    //     while existing target already imports `* as helpers` MUST rewrite `qs.` -> `helpers.`!
    const existingWithHelpersNs = [
      "import { Router } from 'express'",
      "import * as helpers from '@molecule/api-resource'",
      "import { list } from './products/service.js'",
      '',
      'const router = Router()',
      "router.get('/products', async (req, res) => {",
      '  const page = await list({',
      '    limit: helpers.queryLimit(req.query.limit),',
      '  })',
      '  res.json(page)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredLegacyNsAlias = routerWithAddedFeatures(
      existingWithHelpersNs,
      productFactorySource,
      ['tags'],
      new Set(['tags']),
      { legacySource: nsHelperTemplate },
    )!
    expect(restoredLegacyNsAlias).toContain('tag: helpers.queryString(req.query.tag),')
    expect(restoredLegacyNsAlias).not.toMatch(/\bqs\.queryString\b/)

    // 25. Round-25 HIGH 3: Existing top-level `import { queryString } from '@molecule/api-resource'`
    //     shadowed inside the handler by `const queryString = String(req.query.q ?? '')` MUST add
    //     a non-colliding aliased import `queryString as __mlclQueryString` and call
    //     `__mlclQueryString(req.query.favoritedBy)` while keeping top-level `export const x = queryString`
    //     intact (0 TS diagnostics)!
    const topLevelImportShadowedInHandler = [
      "import { Router } from 'express'",
      "import { queryLimit, queryString } from '@molecule/api-resource'",
      "import { list } from './articles/service.js'",
      '',
      'export const x = queryString',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      "  const queryString = String(req.query.q ?? '')",
      '  const articles = await list({',
      '    q: queryString,',
      '    limit: queryLimit(req.query.limit),',
      '  })',
      '  res.json(articles)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredTopImportShadowed = routerWithAddedFeatures(
      topLevelImportShadowedInHandler,
      directArticlesTemplate,
      ['reactions'],
      new Set(['reactions']),
    )!
    expect(restoredTopImportShadowed).toContain('export const x = queryString')
    expect(restoredTopImportShadowed).toContain('queryString as __mlclQueryString')
    expect(restoredTopImportShadowed).toContain(
      'favoritedBy: __mlclQueryString(req.query.favoritedBy),',
    )

    // 26. Round-25 HIGH 4: In `GET /articles`, `listComments({ limit: Number(req.query.n) })`
    //     MUST NOT outrank `listArticles({ limit: 20 })`: `favoritedBy` MUST land on `listArticles`!
    const commentsQueryBeforeArticlesConst = [
      "import { Router } from 'express'",
      "import { listArticles, listComments } from './articles/db.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const comments = await listComments({ limit: Number(req.query.n) })',
      '  const articles = await listArticles({ limit: 20 })',
      '  res.json({ comments, articles })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredArticlesOverComments = routerWithAddedFeatures(
      commentsQueryBeforeArticlesConst,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(
      restoredArticlesOverComments.slice(
        restoredArticlesOverComments.indexOf('listComments('),
        restoredArticlesOverComments.indexOf('listArticles('),
      ),
    ).not.toContain('favoritedBy:')
    expect(
      restoredArticlesOverComments.slice(restoredArticlesOverComments.indexOf('listArticles(')),
    ).toContain('favoritedBy:')

    // 27. Round-25 HIGH 5: `listArticles({ q: String(req.query.q) })` MUST NOT synthesize
    //     `favoritedBy: String(req.query.favoritedBy)` (which turns omitted `undefined` into `"undefined"`!)
    const builtinStringQueryExisting = [
      "import { Router } from 'express'",
      "import { listArticles } from './articles/db.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const articles = await listArticles({ q: String(req.query.q) })',
      '  res.json(articles)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredNoStringCoercion = routerWithAddedFeatures(
      builtinStringQueryExisting,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(restoredNoStringCoercion).not.toContain('String(req.query.favoritedBy)')
    expect(restoredNoStringCoercion).toContain("typeof req.query.favoritedBy === 'string'")
    // Evaluate the synthesized filter expression for omitted `favoritedBy` -> MUST be `undefined`, NEVER `"undefined"`!
    const synthMatch = /favoritedBy:\s*([^,\n]+)/.exec(restoredNoStringCoercion)
    expect(synthMatch?.[1]).toBeDefined()
    const evalFilter = new Function('req', `return (${synthMatch![1]})`) as (req: {
      query: Record<string, unknown>
    }) => unknown
    expect(evalFilter({ query: {} })).toBeUndefined()
    expect(evalFilter({ query: { favoritedBy: '' } })).toBeUndefined()
    expect(evalFilter({ query: { favoritedBy: 'alice' } })).toBe('alice')

    // 28. Round-25 MEDIUM 3: Bracket-access Express response `res['json'](...)` MUST be excluded
    //     so `favoritedBy` lands on `listArticles({ limit: 20 })` inside it and NEVER in `res['json']`!
    const bracketResJsonExisting = [
      "import { Router } from 'express'",
      "import { listArticles } from './articles/db.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      "  res['json']({ items: await listArticles({ limit: 20 }), page: req.query.page })",
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredBracketResJson = routerWithAddedFeatures(
      bracketResJsonExisting,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    const listInsideBracketStart = restoredBracketResJson.indexOf('listArticles({')
    const pageInsideBracketStart = restoredBracketResJson.indexOf('page: req.query.page')
    expect(restoredBracketResJson.slice(listInsideBracketStart, pageInsideBracketStart)).toContain(
      'favoritedBy:',
    )
    expect(restoredBracketResJson.slice(pageInsideBracketStart)).not.toContain('favoritedBy:')

    // 29. Round-25 HIGH 6: Top-level dynamic `const { createArticleRouter } = await import(...)`
    //     MUST be reused cleanly without inserting a duplicate static import (0 TS2440 diagnostics)!
    const dynamicImportFactoryExisting = [
      "const { createArticleRouter } = await import('@molecule/api-resource-article/express')",
      'export default createArticleRouter({})',
      '',
    ].join('\n')
    const restoredDynamicImportFactory = routerWithAddedFeatures(
      dynamicImportFactoryExisting,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
    )!
    expect(restoredDynamicImportFactory).toContain('enableFavoritesFilter: true')
    expect(restoredDynamicImportFactory).toContain(
      'export const reactionsRouter = createArticleRouter.reactions()',
    )
    expect(restoredDynamicImportFactory).not.toMatch(/^import\s+\{[^}]*createArticleRouter/m)

    // 30. Round-26 HIGH 5b: Single-line `import ...; const ...` receiving a newly inserted import
    //     MUST terminate the inserted import cleanly (0 TS1005 diagnostics)!
    const singleLineImportTarget =
      "import { Router } from 'express'; import { list } from './articles/service.js'; const router = Router(); router.get('/articles', async (req, res) => { res.json(await list({ limit: 20 })) }); export default router"
    const restoredSingleLineImport = routerWithAddedFeatures(
      singleLineImportTarget,
      directArticlesTemplate,
      ['reactions'],
      new Set(['reactions']),
    )!
    expect(restoredSingleLineImport).toContain(
      "import { queryString } from '@molecule/api-resource'",
    )
    expect(restoredSingleLineImport).toContain('favoritedBy: queryString(req.query.favoritedBy),')

    // 31. Round-26 HIGH 6: Neutral barrel `./catalog.js` exporting BOTH `listComments` and
    //     `listArticles` MUST match `listArticles({ limit: 20 })` over `listComments({ limit: Number(req.query.n) })`!
    const neutralBarrelExisting = [
      "import { Router } from 'express'",
      "import { listArticles, listComments } from './catalog.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const comments = await listComments({ limit: Number(req.query.n) })',
      '  const articles = await listArticles({ limit: 20 })',
      '  res.json({ comments, articles })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredNeutralBarrel = routerWithAddedFeatures(
      neutralBarrelExisting,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(
      restoredNeutralBarrel.slice(
        restoredNeutralBarrel.indexOf('listComments('),
        restoredNeutralBarrel.indexOf('listArticles('),
      ),
    ).not.toContain('favoritedBy:')
    expect(restoredNeutralBarrel.slice(restoredNeutralBarrel.indexOf('listArticles('))).toContain(
      'favoritedBy:',
    )

    // 32. Round-26 HIGH 7: Un-awaited `const p = import(spec); const { createArticleRouter } = await p`
    //     MUST NEVER treat `p` (a Promise) as a module namespace (`p.createReactionRouter` -> TS2339)!
    const twoStepDynamicTemplate = [
      "import { createArticleRouter, createReactionSubRouter } from '@molecule/api-resource-article/express'",
      '',
      'export const reactionsRouter = createReactionSubRouter()',
      '',
      'export default createArticleRouter({',
      '  // optional: reactions',
      '  enableFavoritesFilter: true,',
      '})',
      '',
    ].join('\n')
    const twoStepPromiseExisting = [
      "const p = import('@molecule/api-resource-article/express')",
      'const { createArticleRouter } = await p',
      'export default createArticleRouter({})',
      '',
    ].join('\n')
    const restoredTwoStepPromise = routerWithAddedFeatures(
      twoStepPromiseExisting,
      twoStepDynamicTemplate,
      ['reactions'],
      new Set(['reactions']),
    )!
    expect(restoredTwoStepPromise).toContain('enableFavoritesFilter: true')
    expect(restoredTwoStepPromise).not.toContain('p.createReactionSubRouter')
    expect(restoredTwoStepPromise).toContain(
      "import { createReactionSubRouter } from '@molecule/api-resource-article/express'",
    )

    // 33. Round-26 HIGH 8: Computed string-literal router option `['enableFavoritesFilter']: false`
    //     MUST be recognized as already present (0 TS1117 duplicate property errors)!
    const computedOptionExisting = [
      "import { createArticleRouter } from '@molecule/api-resource-article/express'",
      "export default createArticleRouter({ ['enableFavoritesFilter']: false })",
      '',
    ].join('\n')
    const restoredComputedOption = routerWithAddedFeatures(
      computedOptionExisting,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
    )!
    expect(restoredComputedOption).toContain("['enableFavoritesFilter']: false")
    expect(restoredComputedOption).not.toContain('enableFavoritesFilter: true')
    expect(restoredComputedOption).toContain(
      'export const reactionsRouter = createArticleRouter.reactions()',
    )

    // 34. Round-26 HIGH 9: Arbitrary helper alias `const asString = String` with
    //     `listArticles({ q: asString(req.query.q) })` MUST NOT synthesize `asString(req.query.favoritedBy)`!
    const aliasStringExisting = [
      "import { Router } from 'express'",
      "import { listArticles } from './articles/db.js'",
      'const asString = String',
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const articles = await listArticles({ q: asString(req.query.q) })',
      '  res.json(articles)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredAliasString = routerWithAddedFeatures(
      aliasStringExisting,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(restoredAliasString).not.toContain('asString(req.query.favoritedBy)')
    expect(restoredAliasString).toContain("typeof req.query.favoritedBy === 'string'")
    const aliasSynthMatch = /favoritedBy:\s*([^,\n]+)/.exec(restoredAliasString)
    expect(aliasSynthMatch?.[1]).toBeDefined()
    const evalAliasFilter = new Function('req', `return (${aliasSynthMatch![1]})`) as (req: {
      query: Record<string, unknown>
    }) => unknown
    expect(evalAliasFilter({ query: {} })).toBeUndefined()
    expect(evalAliasFilter({ query: { favoritedBy: 'bob' } })).toBe('bob')

    // 35. Round-26 MEDIUM 1: Aliased dynamic factory `const { createArticleRouter: build } = await import(spec)`
    //     MUST reinject `enableFavoritesFilter: true` AND `build.reactions()` cleanly (0 TS diagnostics)!
    const aliasedDynamicFactoryExisting = [
      "const { createArticleRouter: build } = await import('@molecule/api-resource-article/express')",
      'export default build({})',
      '',
    ].join('\n')
    const restoredAliasedDynamicFactory = routerWithAddedFeatures(
      aliasedDynamicFactoryExisting,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
    )!
    expect(restoredAliasedDynamicFactory).toContain('enableFavoritesFilter: true')
    expect(restoredAliasedDynamicFactory).toContain(
      'export const reactionsRouter = build.reactions()',
    )
    expect(restoredAliasedDynamicFactory).not.toMatch(/^import\s+\{[^}]*createArticleRouter/m)

    // 36. Round-27 HIGH 6: Neutral barrel `./catalog.js` with EMPTY `listArticles({})` MUST STILL
    //     beat `listComments({ limit: Number(req.query.n) })` and receive `favoritedBy`!
    const neutralBarrelEmptyObjExisting = [
      "import { Router } from 'express'",
      "import { listArticles, listComments } from './catalog.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const comments = await listComments({ limit: Number(req.query.n) })',
      '  const articles = await listArticles({})',
      '  res.json({ comments, articles })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredNeutralBarrelEmptyObj = routerWithAddedFeatures(
      neutralBarrelEmptyObjExisting,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(
      restoredNeutralBarrelEmptyObj.slice(
        restoredNeutralBarrelEmptyObj.indexOf('listComments('),
        restoredNeutralBarrelEmptyObj.indexOf('listArticles('),
      ),
    ).not.toContain('favoritedBy:')
    expect(
      restoredNeutralBarrelEmptyObj.slice(restoredNeutralBarrelEmptyObj.indexOf('listArticles(')),
    ).toContain('favoritedBy:')

    // 37. Round-27 HIGH 7: Aliased dynamic factory `build` with BOTH `export const adminRouter = build({})`
    //     and `export default build({})` MUST enable `enableFavoritesFilter: true` on `export default build(...)`
    //     and NEVER on `adminRouter`!
    const dynamicAliasNamedAndDefault = [
      "const { createArticleRouter: build } = await import('@molecule/api-resource-article/express')",
      'export const adminRouter = build({})',
      'export default build({})',
      '',
    ].join('\n')
    const restoredDynamicNamedAndDefault = routerWithAddedFeatures(
      dynamicAliasNamedAndDefault,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
    )!
    const defaultExportStart = restoredDynamicNamedAndDefault.indexOf('export default build(')
    expect(defaultExportStart).toBeGreaterThan(-1)
    expect(restoredDynamicNamedAndDefault.slice(0, defaultExportStart)).not.toContain(
      'enableFavoritesFilter',
    )
    expect(restoredDynamicNamedAndDefault.slice(defaultExportStart)).toContain(
      'enableFavoritesFilter: true',
    )

    // 38. Round-27 HIGH 8: Existing aliased export `const reactions = createArticleRouter.reactions();
    //     export { reactions as reactionsRouter }` MUST NOT emit a duplicate `export const reactionsRouter`
    //     (0 TS2323 / TS2484 diagnostics), while STILL enabling `enableFavoritesFilter: true`!
    const aliasedFeatureExportExisting = [
      "import { createArticleRouter } from '@molecule/api-resource-article/express'",
      'const reactions = createArticleRouter.reactions()',
      'export { reactions as reactionsRouter }',
      'export default createArticleRouter({})',
      '',
    ].join('\n')
    const restoredAliasedFeatureExport = routerWithAddedFeatures(
      aliasedFeatureExportExisting,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
    )!
    expect(restoredAliasedFeatureExport).toContain('enableFavoritesFilter: true')
    expect(restoredAliasedFeatureExport).not.toContain('export const reactionsRouter')

    // 39. Round-28 HIGH 2: Zero-arg `listArticles()` beside `listComments({ limit: Number(req.query.n) })`
    //     MUST inject `favoritedBy` into `listArticles(...)` and NEVER touch `listComments(...)` (0 TS2353)!
    const zeroArgArticlesBesideComments = [
      "import { Router } from 'express'",
      "import { listArticles, listComments } from './catalog.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const comments = await listComments({ limit: Number(req.query.n) })',
      '  const articles = await listArticles()',
      '  res.json({ comments, articles })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredZeroArgArticles = routerWithAddedFeatures(
      zeroArgArticlesBesideComments,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(
      restoredZeroArgArticles.slice(
        restoredZeroArgArticles.indexOf('listComments('),
        restoredZeroArgArticles.indexOf('listArticles('),
      ),
    ).not.toContain('favoritedBy:')
    expect(
      restoredZeroArgArticles.slice(restoredZeroArgArticles.indexOf('listArticles(')),
    ).toContain('favoritedBy:')

    // Counterexample: if ONLY `listComments(...)` exists inside `GET /articles` (no articles list
    // call at all), `listComments` is a resource mismatch and MUST NEVER be modified!
    const onlyMismatchedComments = [
      "import { Router } from 'express'",
      "import { listComments } from './catalog.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const comments = await listComments({ limit: Number(req.query.n) })',
      '  res.json({ comments })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    expect(
      routerWithAddedFeatures(
        onlyMismatchedComments,
        articleFactoryStub,
        ['reactions'],
        new Set(['reactions']),
        { routerDeclarations: articleFactoryDecls },
      ),
    ).toBeUndefined()

    // 40. Round-28 MEDIUM 1: Const string variable specifier in dynamic `import(spec)`:
    //     `const spec = '@molecule/api-resource-article/express'; const { createArticleRouter: build } = await import(spec)`
    //     MUST reinject `enableFavoritesFilter: true` AND `build.reactions()` cleanly (0 TS diagnostics)!
    const constSpecDynamicImport = [
      "const spec = '@molecule/api-resource-article/express'",
      'const { createArticleRouter: build } = await import(spec)',
      'export default build({})',
      '',
    ].join('\n')
    const restoredConstSpecDynamic = routerWithAddedFeatures(
      constSpecDynamicImport,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
    )!
    expect(restoredConstSpecDynamic).toContain('enableFavoritesFilter: true')
    expect(restoredConstSpecDynamic).toContain('export const reactionsRouter = build.reactions()')
    expect(restoredConstSpecDynamic).not.toMatch(/^import\s+\{[^}]*createArticleRouter/m)

    // 41. Round-29 HIGH 1: Non-list helper `resolveArticleResourceId({ resourceId: String(req.query.slug) })`
    //     beside `listArticles()` MUST NOT receive `favoritedBy`; `listArticles()` receives it (0 TS2353)!
    const nonListHelperBesideZeroArg = [
      "import { Router } from 'express'",
      "import { listArticles, resolveArticleResourceId } from './catalog.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const targetId = await resolveArticleResourceId({ resourceId: String(req.query.slug) })',
      '  const articles = await listArticles()',
      '  res.json({ targetId, articles })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredOverNonListHelper = routerWithAddedFeatures(
      nonListHelperBesideZeroArg,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(
      restoredOverNonListHelper.slice(
        restoredOverNonListHelper.indexOf('resolveArticleResourceId('),
        restoredOverNonListHelper.indexOf('listArticles('),
      ),
    ).not.toContain('favoritedBy:')
    expect(
      restoredOverNonListHelper.slice(restoredOverNonListHelper.indexOf('listArticles(')),
    ).toContain('favoritedBy:')

    // 42. Round-29 HIGH 2: Existing `import { reactionsRouter } from './reactions.js'` MUST NOT
    //     collide with an appended `export const reactionsRouter = ...` (0 TS2440 / TS2448)!
    const importedFeatureRouterExisting = [
      "import { createArticleRouter } from '@molecule/api-resource-article/express'",
      "import { reactionsRouter } from './reactions.js'",
      'export { reactionsRouter }',
      'export default createArticleRouter({})',
      '',
    ].join('\n')
    const restoredWithImportedFeatureRouter = routerWithAddedFeatures(
      importedFeatureRouterExisting,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
    )!
    expect(restoredWithImportedFeatureRouter).toContain('enableFavoritesFilter: true')
    expect(restoredWithImportedFeatureRouter).not.toContain('export const reactionsRouter')

    // 43. Round-29 MEDIUM 1: Zero-argument member call `articles.listArticles()` AND aliased
    //     import `import { listArticles as loadArticles } from './catalog.js'; loadArticles()`
    //     MUST BOTH receive `{ favoritedBy: ... }` cleanly (0 TS diagnostics)!
    const zeroArgMemberCall = [
      "import { Router } from 'express'",
      "import * as articles from './catalog.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const items = await articles.listArticles()',
      '  res.json(items)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredZeroArgMember = routerWithAddedFeatures(
      zeroArgMemberCall,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(restoredZeroArgMember).toContain('articles.listArticles({')
    expect(restoredZeroArgMember).toContain('favoritedBy:')

    const zeroArgAliasedCall = [
      "import { Router } from 'express'",
      "import { listArticles as loadArticles } from './catalog.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const items = await loadArticles()',
      '  res.json(items)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredZeroArgAliased = routerWithAddedFeatures(
      zeroArgAliasedCall,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(restoredZeroArgAliased).toContain('loadArticles({')
    expect(restoredZeroArgAliased).toContain('favoritedBy:')

    // 44. Round-30 HIGH 3: Aliased non-list helper `import { resolveArticleResourceId as loadArticle }`
    //     beside `listArticles()` MUST reject `loadArticle` based on its original imported name
    //     `resolveArticleResourceId`, landing `favoritedBy` ONLY on `listArticles()` (0 TS2353)!
    const aliasedNonListHelper = [
      "import { Router } from 'express'",
      "import { listArticles, resolveArticleResourceId as loadArticle } from './catalog.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const targetId = await loadArticle({ resourceId: String(req.query.slug) })',
      '  const articles = await listArticles()',
      '  res.json({ targetId, articles })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredOverAliasedNonList = routerWithAddedFeatures(
      aliasedNonListHelper,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(
      restoredOverAliasedNonList.slice(
        restoredOverAliasedNonList.indexOf('loadArticle('),
        restoredOverAliasedNonList.indexOf('listArticles('),
      ),
    ).not.toContain('favoritedBy:')
    expect(
      restoredOverAliasedNonList.slice(restoredOverAliasedNonList.indexOf('listArticles(')),
    ).toContain('favoritedBy:')

    // 45. Round-30 HIGH 5 & Round-31 HIGH 3: Type-only `import type { reactionsRouter } from './reactions.js'`
    //     MUST emit a non-colliding runtime export (`reactionsFeatureRouter`) so BOTH filtering AND
    //     runtime favorite mutation routes survive with 0 TS2440/TS2395 diagnostics (and pass 2 is idempotent)!
    const typeOnlyImportedFeatureRouter = [
      "import { createArticleRouter } from '@molecule/api-resource-article/express'",
      "import type { reactionsRouter } from './reactions.js'",
      'export type T = typeof reactionsRouter',
      'export default createArticleRouter({})',
      '',
    ].join('\n')
    const restoredWithTypeOnlyFeatureRouter = routerWithAddedFeatures(
      typeOnlyImportedFeatureRouter,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
    )!
    expect(restoredWithTypeOnlyFeatureRouter).toContain('enableFavoritesFilter: true')
    expect(restoredWithTypeOnlyFeatureRouter).not.toContain('export const reactionsRouter')
    expect(restoredWithTypeOnlyFeatureRouter).toContain(
      'export const reactionsFeatureRouter = createArticleRouter.reactions()',
    )
    expect(
      routerWithAddedFeatures(
        restoredWithTypeOnlyFeatureRouter,
        articleFactoryStub,
        ['reactions'],
        new Set(['reactions']),
      ),
    ).toBeUndefined()

    // 46. Round-30 MEDIUM 1: ORM/repository member call `articles.findMany({ limit: ... })`
    //     MUST resolve its resource stem from receiver `articles` and receive `favoritedBy`!
    const findManyMemberCall = [
      "import { Router } from 'express'",
      "import * as articles from './catalog.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const items = await articles.findMany({ limit: Number(req.query.limit) })',
      '  res.json(items)',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredFindManyMember = routerWithAddedFeatures(
      findManyMemberCall,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(restoredFindManyMember).toContain('articles.findMany({')
    expect(restoredFindManyMember).toContain('favoritedBy:')

    // 47. Round-31 HIGH 4: Singular lookup `import { findUnique as loadArticle }` called with
    //     `{ where: { slug: String(req.query.slug) } }` beside `listArticles()` MUST NOT receive
    //     `favoritedBy` (0 TS2353); `listArticles()` receives it!
    const aliasedFindUniqueHelper = [
      "import { Router } from 'express'",
      "import { findUnique as loadArticle, listArticles } from './catalog.js'",
      '',
      'const router = Router()',
      "router.get('/articles', async (req, res) => {",
      '  const current = await loadArticle({ where: { slug: String(req.query.slug) } })',
      '  const items = await listArticles()',
      '  res.json({ current, items })',
      '})',
      '',
      'export default router',
      '',
    ].join('\n')
    const restoredOverFindUnique = routerWithAddedFeatures(
      aliasedFindUniqueHelper,
      articleFactoryStub,
      ['reactions'],
      new Set(['reactions']),
      { routerDeclarations: articleFactoryDecls },
    )!
    expect(
      restoredOverFindUnique.slice(
        restoredOverFindUnique.indexOf('loadArticle('),
        restoredOverFindUnique.indexOf('listArticles('),
      ),
    ).not.toContain('favoritedBy:')
    expect(restoredOverFindUnique.slice(restoredOverFindUnique.indexOf('listArticles('))).toContain(
      'favoritedBy:',
    )

    // Compile Round-24/25/26/27/28/29 outputs via real `ts.createProgram` (0 diags)!
    const r24Ambient = [
      "declare module 'express' {",
      '  export interface Req { query: Record<string, unknown> }',
      '  export interface Res { json: (v: unknown) => void }',
      '  export interface RouterInstance { get: (p: string, h: (req: Req, res: Res) => unknown) => void }',
      '  export function Router(): RouterInstance',
      '}',
      "declare module '@molecule/api-resource' {",
      '  export function queryString(v: unknown): string | undefined',
      '  export function queryLimit(v: unknown): number',
      '}',
      "declare module '@molecule/api-resource-article/express' {",
      '  export interface ArticleFactory { (opts?: { enableFavoritesFilter?: boolean }): unknown; reactions: () => unknown }',
      '  export const createArticleRouter: ArticleFactory',
      '  export function createReactionSubRouter(): unknown',
      '}',
    ].join('\n')
    for (const [label, code] of [
      ['r24-type-only.ts', restoredWithTypeOnly],
      ['r24-handler-shadow.ts', restoredHandlerShadow],
      ['r24-legacy-ns-alias.ts', restoredLegacyNsAlias],
      ['r25-top-import-shadowed.ts', restoredTopImportShadowed],
      ['r25-dynamic-import-factory.ts', restoredDynamicImportFactory],
      ['r26-single-line-import.ts', restoredSingleLineImport],
      ['r26-two-step-promise.ts', restoredTwoStepPromise],
      ['r26-computed-option.ts', restoredComputedOption],
      ['r26-aliased-dynamic-factory.ts', restoredAliasedDynamicFactory],
      ['r27-dynamic-named-and-default.ts', restoredDynamicNamedAndDefault],
      ['r27-aliased-feature-export.ts', restoredAliasedFeatureExport],
      ['r28-zero-arg-articles.ts', restoredZeroArgArticles],
      ['r28-const-spec-dynamic.ts', restoredConstSpecDynamic],
      ['r29-non-list-helper.ts', restoredOverNonListHelper],
      ['r29-imported-feature-router.ts', restoredWithImportedFeatureRouter],
      ['r29-zero-arg-member.ts', restoredZeroArgMember],
      ['r29-zero-arg-aliased.ts', restoredZeroArgAliased],
      ['r30-aliased-non-list.ts', restoredOverAliasedNonList],
      ['r30-type-only-feature-router.ts', restoredWithTypeOnlyFeatureRouter],
      ['r30-find-many-member.ts', restoredFindManyMember],
      ['r31-aliased-find-unique.ts', restoredOverFindUnique],
    ] as const) {
      const files = new Map([
        ['/virtual/package.json', '{"type":"module"}'],
        ['/virtual/ambient.d.ts', r24Ambient],
        [
          '/virtual/products/service.ts',
          'export declare function list(opts: { limit?: number; tag?: string }): Promise<unknown>\n',
        ],
        [
          '/virtual/articles/service.ts',
          'export declare function list(opts: { q?: string; limit?: number; favoritedBy?: string }): Promise<unknown>\n',
        ],
        [
          '/virtual/catalog.ts',
          [
            'export declare function listComments(opts: { limit?: number }): Promise<unknown>',
            'export declare function resolveArticleResourceId(opts: { resourceId: string }): Promise<string>',
            'export declare function listArticles(opts?: { limit?: number; favoritedBy?: string }): Promise<unknown>',
            'export declare function findMany(opts?: { limit?: number; favoritedBy?: string }): Promise<unknown>',
            'export declare function findUnique(opts: { where: { slug: string } }): Promise<unknown>',
            '',
          ].join('\n'),
        ],
        ['/virtual/reactions.ts', 'export declare const reactionsRouter: unknown\n'],
        [`/virtual/${label}`, code],
      ])
      const host = ts.createCompilerHost({
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
        strict: true,
        noEmit: true,
        skipLibCheck: true,
      })
      const origGetSourceFile = host.getSourceFile.bind(host)
      const origFileExists = host.fileExists.bind(host)
      const origReadFile = host.readFile.bind(host)
      const origDirectoryExists = host.directoryExists?.bind(host)
      host.fileExists = (f) => files.has(f) || origFileExists(f)
      host.readFile = (f) => files.get(f) ?? origReadFile(f)
      host.directoryExists = (d) =>
        d === '/virtual' ||
        d === '/virtual/products' ||
        d === '/virtual/articles' ||
        Boolean(origDirectoryExists?.(d))
      host.getSourceFile = (f, v) =>
        files.has(f) ? ts.createSourceFile(f, files.get(f)!, v, true) : origGetSourceFile(f, v)
      const prog = ts.createProgram(
        [
          '/virtual/ambient.d.ts',
          '/virtual/products/service.ts',
          '/virtual/articles/service.ts',
          '/virtual/catalog.ts',
          '/virtual/reactions.ts',
          `/virtual/${label}`,
        ],
        {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.NodeNext,
          moduleResolution: ts.ModuleResolutionKind.NodeNext,
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
        host,
      )
      const diags = ts
        .getPreEmitDiagnostics(prog, prog.getSourceFile(`/virtual/${label}`))
        .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
      expect(diags, label).toEqual([])
    }
  })
})
