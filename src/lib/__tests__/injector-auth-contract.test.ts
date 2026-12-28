import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { authorization } from '@molecule/api-resource-user'

import { disableAI } from '../ai.js'
import type { AuthContract } from '../auth-contract.js'
import { renderAuthContract } from '../auth-contract.js'
import type { InjectionPlan } from '../injector.js'
import { synthesizeProjectFiles } from '../injector.js'
import { loadRegistry } from '../registry.js'

const RESOURCE = '@molecule/api-resource-user'

interface TestRequest {
  body?: unknown
  params?: Record<string, string>
}
interface TestResponse {
  statusCode: number
  body: unknown
}
type TestResponseLocals = { locals?: { session?: { userId?: unknown } } }
type TestHandler = (req: TestRequest, res: TestResponseLocals) => Promise<TestResponse>
type TestMiddleware = (
  req: TestRequest,
  res: TestResponseLocals,
  next: () => Promise<void>,
) => Promise<void>

function plan(): InjectionPlan {
  const pkg = loadRegistry().find((entry) => entry.name === RESOURCE)!
  return {
    molecule: RESOURCE,
    moleculePackage: pkg,
    files: [],
    dependencies: [],
    migrations: [],
    bondSetup: null,
    conflicts: [],
  }
}

function contract(): AuthContract {
  const route = (
    method: 'get' | 'post' | 'put',
    path: string,
    handler: string,
  ): AuthContract['routes'][number] => ({
    method,
    path,
    handler,
    middlewares: [],
  })
  return {
    origin: 'openapi',
    resourcePackage: RESOURCE,
    scheme: 'Session',
    tokenKey: 'accounts.session.v1',
    routes: [
      route('post', '/accounts', 'create'),
      route('post', '/sessions', 'logIn'),
      route('get', '/sessions/current', 'readSelf'),
      route('put', '/accounts/:id', 'update'),
      route('post', '/password/forgot', 'forgotPassword'),
      route('post', '/password/reset', 'resetPassword'),
      route('post', '/password/change', 'updatePassword'),
    ],
    requestEnvelopes: { login: 'credentials', register: 'account', profile: 'profile' },
    response: { envelope: 'session', accessTokenField: 'sessionToken' },
  }
}

describe('injector consumes the same auth contract as the app', () => {
  let root: string
  beforeEach(async () => {
    disableAI()
    root = await mkdtemp(join(tmpdir(), 'mlcl-inject-auth-contract-'))
  })
  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('changes the actual router and wraps the package handlers with working transport adapters', async () => {
    await writeFile(join(root, 'auth-contract.json'), JSON.stringify(contract()))
    const files = await synthesizeProjectFiles([plan()], [RESOURCE], root, undefined, 'express')
    const router = String(
      files.find((file) => file.targetPath.endsWith(join('App', 'router.ts')))!.content,
    )
    expect(router).toContain("verifyMiddleware({ scheme: 'Session' })")
    expect(router).toContain('router.post(`/sessions`')
    expect(router).toContain('router.get(`/sessions/current`')
    expect(router).toContain('router.put(`/accounts/:id`')
    // The emitter writes a route mount on one line when it fits the scaffold's
    // prettier print width and breaks it otherwise — match either shape.
    expect(router).toMatch(/router\.post\(`\/password\/change`, User\.auth,/)
    expect(router).not.toContain('router.post(`/users/log-in`')

    const wrapper = String(
      files.find((file) => file.targetPath.endsWith(join('Resource', 'User', 'index.ts')))!.content,
    )
    expect(wrapper).toContain('contractHandlers.logIn(contractResource)')
    expect(wrapper).toContain('sessionToken: value.accessToken')

    // Execute the generated wrapper against package-shaped raw handlers. The
    // adapter must unwrap credentials and remove the token from the wire user.
    let receivedBody: unknown
    let rateLimitedBody: unknown
    let receivedParams: Record<string, string> | undefined
    const success = async (req: TestRequest): Promise<TestResponse> => {
      receivedBody = req.body
      receivedParams = req.params
      return {
        statusCode: 200,
        body: {
          props: { id: 'u1', email: 'a@b.c' },
          user: { id: 'u1', email: 'a@b.c' },
          accessToken: 'access',
        },
      }
    }
    const handlers = {
      logIn: () => success,
      create: () => success,
      readSelf: () => success,
      update: () => success,
      updatePassword: () => success,
    }
    const js = ts.transpileModule(wrapper, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText
    const module = {
      exports: {} as {
        requestHandlerMap: Record<string, TestHandler | TestMiddleware>
      },
    }
    const require = (name: string): unknown => {
      if (name === '@molecule/api-resource') {
        return { createRequestHandler: (handler: TestHandler): TestHandler => handler }
      }
      if (name === RESOURCE) {
        return {
          authorization: {},
          createRequestHandlerMap: () => ({
            rateLimitAuth: async (
              req: TestRequest,
              _res: TestResponseLocals,
              next: () => Promise<void>,
            ) => {
              rateLimitedBody = req.body
              await next()
            },
          }),
          handlers,
          resource: {},
        }
      }
      throw new Error(`Unexpected import ${name}`)
    }
    new Function('require', 'module', 'exports', js)(require, module, module.exports)
    const result = await (module.exports.requestHandlerMap.logIn as TestHandler)(
      { body: { credentials: { email: 'a@b.c', password: 'pw' } } },
      {},
    )
    expect(receivedBody).toEqual({ email: 'a@b.c', password: 'pw' })
    expect(result.body).toEqual({
      session: { id: 'u1', email: 'a@b.c', sessionToken: 'access' },
    })
    await (module.exports.requestHandlerMap.updatePassword as TestHandler)(
      { body: {}, params: {} },
      { locals: { session: { userId: 'u1' } } },
    )
    expect(receivedParams).toEqual({ id: 'u1' })

    const enveloped = { credentials: { email: 'a@b.c', password: 'pw' } }
    const request = { body: enveloped }
    await (module.exports.requestHandlerMap.rateLimitAuth as TestMiddleware)(
      request,
      {},
      async () => undefined,
    )
    expect(rateLimitedBody).toEqual(enveloped.credentials)
    expect(request.body).toBe(enveloped)
  })

  it('preserves app middleware on repeated and contract-changed injection', async () => {
    await mkdir(join(root, 'src', 'App'), { recursive: true })
    const routerPath = join(root, 'src', 'App', 'router.ts')
    await writeFile(join(root, 'auth-contract.json'), JSON.stringify(contract()))
    const initial = await synthesizeProjectFiles([plan()], [RESOURCE], root, undefined, 'express')
    const generated = String(initial.find((file) => file.targetPath === routerPath)!.content)
    await writeFile(routerPath, generated)

    const unchanged = await synthesizeProjectFiles([plan()], [RESOURCE], root, undefined, 'express')
    expect(unchanged.some((file) => file.targetPath === routerPath)).toBe(false)
    const middleware = `\n// app middleware beside generated mounts\nrouter.use((_req, res, next) => { res.setHeader('X-App-Header', 'present'); next() })\n`
    await writeFile(routerPath, generated + middleware)
    const repeated = await synthesizeProjectFiles([plan()], [RESOURCE], root, undefined, 'express')
    expect(repeated.some((file) => file.targetPath === routerPath)).toBe(false)

    const changed = contract()
    changed.routes = changed.routes.map((route) =>
      route.handler === 'logIn' ? { ...route, path: '/v2/sessions' } : route,
    )
    await writeFile(join(root, 'auth-contract.json'), JSON.stringify(changed))
    const updated = await synthesizeProjectFiles([plan()], [RESOURCE], root, undefined, 'express')
    const replacement = updated.find((file) => file.targetPath === routerPath)
    expect(String(replacement?.content)).toContain('router.post(`/v2/sessions`')
    expect(String(replacement?.content)).toContain('X-App-Header')
  })

  it('updates multiline authorization gates while preserving app-owned call text', async () => {
    await mkdir(join(root, 'src', 'App'), { recursive: true })
    const routerPath = join(root, 'src', 'App', 'router.ts')
    const selected = contract()
    selected.scheme = 'PartnerSession'.repeat(12)
    await writeFile(join(root, 'auth-contract.json'), JSON.stringify(selected))
    const initial = await synthesizeProjectFiles([plan()], [RESOURCE], root, undefined, 'express')
    const generated = String(initial.find((file) => file.targetPath === routerPath)!.content)
    const app =
      '\nconst documentation = "router.post(`/sessions`, User.logIn)"\n' +
      "router.post('/app-alias', User.logIn)\nrouter.use(customAuth)\n"
    await writeFile(routerPath, generated + app)

    for (const scheme of ['SessionV2', "Partner')Session".repeat(12)]) {
      selected.scheme = scheme
      await writeFile(join(root, 'auth-contract.json'), JSON.stringify(selected))
      const files = await synthesizeProjectFiles([plan()], [RESOURCE], root, undefined, 'express')
      const updated = String(files.find((file) => file.targetPath === routerPath)!.content)
      expect(updated).toContain(app)
      const parsed = ts.createSourceFile('router.ts', updated, ts.ScriptTarget.ES2022, true)
      const gate = parsed.statements.find(
        (statement): statement is ts.ExpressionStatement =>
          ts.isExpressionStatement(statement) &&
          ts.isCallExpression(statement.expression) &&
          statement.expression.arguments[0]?.getText(parsed).startsWith('userAuthorization.'),
      )!
      const inner = (gate.expression as ts.CallExpression).arguments[0] as ts.CallExpression
      const options = inner.arguments[0] as ts.ObjectLiteralExpression
      const property = options.properties[0] as ts.PropertyAssignment
      expect((property.initializer as ts.StringLiteral).text).toBe(scheme)
      expect(updated.match(/userAuthorization\.verifyMiddleware/g)).toHaveLength(1)
      await writeFile(routerPath, updated)
      const repeated = await synthesizeProjectFiles(
        [plan()],
        [RESOURCE],
        root,
        undefined,
        'express',
      )
      expect(repeated.some((file) => file.targetPath === routerPath)).toBe(false)
    }
  })

  it('shows how a header-only API selects authorization at the generated mount', async () => {
    const files = await synthesizeProjectFiles([plan()], [RESOURCE], root, undefined, 'express')
    const router = String(
      files.find((file) => file.targetPath.endsWith(join('App', 'router.ts')))!.content,
    )
    const example = router
      .split('\n')
      .find((line) => line.startsWith('// router.use(userAuthorization.verifyMiddleware('))
    expect(example, 'the generated router exposes an executable header-only mount').toBeDefined()
    const liveMount = router
      .split('\n')
      .find((line) => line.startsWith('router.use(userAuthorization.'))!
    const exercise = async (mount: string): Promise<boolean> => {
      const use = vi.fn()
      new Function('router', 'userAuthorization', mount)({ use }, authorization)
      const middleware = use.mock.calls[0]![0] as ReturnType<typeof authorization.verifyMiddleware>
      const res = { locals: { session: { userId: 'account' }, authSessionSource: 'cookie' } }
      const next = vi.fn()
      await middleware({ headers: {} } as never, res as never, next)
      expect(next).toHaveBeenCalledOnce()
      return Boolean(res.locals.session)
    }
    expect(await exercise(example!.slice(3))).toBe(false)
    expect(await exercise(liveMount)).toBe(true)
  })

  it('keeps the native routes and session gate when no project contract exists', async () => {
    const files = await synthesizeProjectFiles([plan()], [RESOURCE], root, undefined, 'express')
    const router = String(
      files.find((file) => file.targetPath.endsWith(join('App', 'router.ts')))!.content,
    )
    const auth = String(
      files.find((file) => file.targetPath.endsWith(join('handlers', 'auth.ts')))!.content,
    )
    expect(router).toContain('userAuthorization.verifyMiddleware()')
    expect(router).toContain('router.use(resourceUserRouter)')
    expect(auth).toContain("router.post('/users/log-in', rateLimitAuth, async")
    expect(auth).not.toContain('adaptAuthHandler')
  })

  it.each([
    ['legacy multiline', false],
    ['one line', false],
    ['prettier multiline', true],
  ] as const)('updates %s mounts in place across line-length changes', async (layout, longPath) => {
    await mkdir(join(root, 'src', 'App'), { recursive: true })
    const routerPath = join(root, 'src', 'App', 'router.ts')
    await writeFile(join(root, 'auth-contract.json'), JSON.stringify(contract()))
    const initial = await synthesizeProjectFiles([plan()], [RESOURCE], root, undefined, 'express')
    const generated = String(initial.find((file) => file.targetPath === routerPath)!.content)
    const oldPath = longPath ? `/sessions/${'old-segment/'.repeat(10)}` : '/sessions'
    const source = ts.createSourceFile('router.ts', generated, ts.ScriptTarget.ES2022, true)
    const login = source.statements.find(
      (statement): statement is ts.ExpressionStatement =>
        ts.isExpressionStatement(statement) &&
        ts.isCallExpression(statement.expression) &&
        statement.expression.arguments.at(-1)?.getText(source) === 'User.logIn',
    )!
    const call = login.expression as ts.CallExpression
    const args = [`\`${oldPath}\``, ...call.arguments.slice(1).map((arg) => arg.getText(source))]
    const mount =
      layout === 'legacy multiline'
        ? `router.post(${args[0]},\n${args
            .slice(1)
            .map((arg) => `  ${arg}`)
            .join(',\n')}\n)`
        : layout === 'one line'
          ? `router.post(${args.join(', ')})`
          : `router.post(\n${args.map((arg) => `  ${arg},`).join('\n')}\n)`
    const before = 'router.use(beforeLogin)'
    const after = 'router.use(afterLogin)'
    const existing = generated.replace(call.getText(source), `${before}\n${mount}\n${after}`)
    expect(existing).toContain(mount)
    await writeFile(routerPath, existing)

    // Exercise both directions: a compact mount becomes long, then short again.
    for (const path of [`/v2/sessions/${'new-segment/'.repeat(10)}`, '/v3/sessions']) {
      const changed = contract()
      changed.routes = changed.routes.map((route) =>
        route.handler === 'logIn' ? { ...route, path } : route,
      )
      await writeFile(join(root, 'auth-contract.json'), JSON.stringify(changed))
      const files = await synthesizeProjectFiles([plan()], [RESOURCE], root, undefined, 'express')
      const replacement = files.find((file) => file.targetPath === routerPath)
      expect(replacement, 'changed mount must be recognized').toBeDefined()
      const updated = String(replacement!.content)
      expect(updated.match(/User\.logIn\b/g)).toHaveLength(1)
      expect(updated).toContain(`\`${path}\``)
      expect(updated).not.toContain(`\`${oldPath}\``)
      expect(updated.indexOf(before)).toBeLessThan(updated.indexOf(`\`${path}\``))
      expect(updated.indexOf(after)).toBeGreaterThan(updated.indexOf(`\`${path}\``))
      await writeFile(routerPath, updated)
      const repeated = await synthesizeProjectFiles(
        [plan()],
        [RESOURCE],
        root,
        undefined,
        'express',
      )
      expect(repeated.some((file) => file.targetPath === routerPath)).toBe(false)
    }
  })

  it('strips a leading /api prefix on both Express /api router and app auth config, while preserving /api-keys', async () => {
    const apiPrefixed = contract()
    apiPrefixed.routes = apiPrefixed.routes.map((route) => ({
      ...route,
      path: `/api${route.path}`,
    }))
    await writeFile(join(root, 'auth-contract.json'), JSON.stringify(apiPrefixed))
    const files = await synthesizeProjectFiles([plan()], [RESOURCE], root, undefined, 'express')
    const router = String(
      files.find((file) => file.targetPath.endsWith(join('App', 'router.ts')))!.content,
    )
    expect(router).toContain('router.post(`/accounts`')
    expect(router).toContain('router.post(`/sessions`')
    expect(router).toContain('router.get(`/sessions/current`')
    expect(router).toContain('router.put(`/accounts/:id`')
    expect(router).not.toContain('`/api/')

    // App auth config (baseURL = '/api') must emit the exact matching relative endpoints so
    // both client and server resolve to `/api/accounts`, `/api/sessions`, and `/api/accounts/:id`.
    const renderedAppAuth = renderAuthContract(apiPrefixed)
    expect(renderedAppAuth.routeFields).toContain("registerEndpoint: '/accounts'")
    expect(renderedAppAuth.routeFields).toContain("loginEndpoint: '/sessions'")
    expect(renderedAppAuth.currentUserField).toContain("currentUserEndpoint: '/sessions/current'")
    expect(renderedAppAuth.profileFields).toContain("'/accounts/' + encodeURIComponent(user.id)")
    expect(renderedAppAuth.routeFields).not.toContain("'/api/")

    // Counterexample: `/api-keys/...` is NOT an `/api` mount prefix and stays untouched on both sides.
    const apiKeysContract = contract()
    apiKeysContract.routes = apiKeysContract.routes.map((route) => ({
      ...route,
      path: `/api-keys${route.path}`,
    }))
    await writeFile(join(root, 'auth-contract.json'), JSON.stringify(apiKeysContract))
    const apiKeysFiles = await synthesizeProjectFiles(
      [plan()],
      [RESOURCE],
      root,
      undefined,
      'express',
    )
    const apiKeysRouter = String(
      apiKeysFiles.find((file) => file.targetPath.endsWith(join('App', 'router.ts')))!.content,
    )
    const renderedApiKeys = renderAuthContract(apiKeysContract)
    expect(apiKeysRouter).toContain('router.post(`/api-keys/accounts`')
    expect(apiKeysRouter).toContain('router.post(`/api-keys/sessions`')
    expect(renderedApiKeys.routeFields).toContain("registerEndpoint: '/api-keys/accounts'")
    expect(renderedApiKeys.routeFields).toContain("loginEndpoint: '/api-keys/sessions'")

    // Round-31 MEDIUM 1: Repeated prefix `/api/api/sessions` and `/api/api/accounts` MUST strip
    // ONLY ONE `/api` mount prefix on BOTH Express and app auth config so client and server match
    // identically at `/api/api/sessions` and `/api/api/accounts`!
    const doubleApiContract = contract()
    doubleApiContract.routes = doubleApiContract.routes.map((route) => ({
      ...route,
      path: `/api/api${route.path}`,
    }))
    await writeFile(join(root, 'auth-contract.json'), JSON.stringify(doubleApiContract))
    const doubleApiFiles = await synthesizeProjectFiles(
      [plan()],
      [RESOURCE],
      root,
      undefined,
      'express',
    )
    const doubleApiRouter = String(
      doubleApiFiles.find((file) => file.targetPath.endsWith(join('App', 'router.ts')))!.content,
    )
    const renderedDoubleApi = renderAuthContract(doubleApiContract)
    expect(doubleApiRouter).toContain('router.post(`/api/accounts`')
    expect(doubleApiRouter).toContain('router.post(`/api/sessions`')
    expect(doubleApiRouter).toContain('router.get(`/api/sessions/current`')
    expect(renderedDoubleApi.routeFields).toContain("registerEndpoint: '/api/accounts'")
    expect(renderedDoubleApi.routeFields).toContain("loginEndpoint: '/api/sessions'")
    expect(renderedDoubleApi.currentUserField).toContain(
      "currentUserEndpoint: '/api/sessions/current'",
    )
  })

  it('mounts fallback reactionsFeatureRouter in api/src/App/router.ts when articles.ts has type-only import of reactionsRouter', async () => {
    const registry = loadRegistry()
    const articlePkg = registry.find((p) => p.name === '@molecule/api-resource-article')!
    const reactionPkg = registry.find((p) => p.name === '@molecule/api-resource-reaction')!
    const makePlan = (pkg: typeof articlePkg): InjectionPlan => ({
      molecule: pkg.name,
      moleculePackage: pkg,
      files: [],
      dependencies: [],
      migrations: [],
      bondSetup: null,
      conflicts: [],
    })
    // Initial scaffold with article only, then edit `handlers/articles.ts` to add a type-only
    // `import type { reactionsRouter }`, then add `@molecule/api-resource-reaction`.
    await mkdir(join(root, 'src', 'App'), { recursive: true })
    await mkdir(join(root, 'src', 'handlers'), { recursive: true })
    const initial = await synthesizeProjectFiles(
      [makePlan(articlePkg)],
      [articlePkg.name],
      root,
      registry,
      'express',
    )
    const routerPath = join(root, 'src', 'App', 'router.ts')
    const articlesPath = join(root, 'src', 'handlers', 'articles.ts')
    await writeFile(routerPath, String(initial.find((f) => f.targetPath === routerPath)!.content))
    await writeFile(
      articlesPath,
      [
        "import { createArticleRouter } from '@molecule/api-resource-article/express'",
        "import type { reactionsRouter } from './reactions.js'",
        'export type T = typeof reactionsRouter',
        'export default createArticleRouter({})',
        '',
      ].join('\n'),
    )
    const files = await synthesizeProjectFiles(
      [makePlan(articlePkg), makePlan(reactionPkg)],
      [articlePkg.name, reactionPkg.name],
      root,
      registry,
      'express',
      { optionalFeatures: new Set(['reactions']) },
    )
    const updatedArticles = String(files.find((f) => f.targetPath === articlesPath)?.content ?? '')
    expect(updatedArticles).toContain('enableFavoritesFilter: true')
    expect(updatedArticles).toContain(
      'export const reactionsFeatureRouter = createArticleRouter.reactions()',
    )
    const router = String(
      files.find((f) => f.targetPath.endsWith(join('App', 'router.ts')))?.content ?? '',
    )
    expect(router).toContain('reactionsFeatureRouter as resourceArticleReactionsRouter')
    expect(router).toContain('router.use(resourceArticleReactionsRouter)')
  })
})
