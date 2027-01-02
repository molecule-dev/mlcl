import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import {
  applyAuthContractToExpressRouter,
  authContractFromOpenApi,
  authContractFromRegistry,
  configField,
  readOpenApiAuthContract,
  renderAuthContract,
} from '../auth-contract.js'
import { formatGeneratedSource } from '../format.js'
import { loadRegistry } from '../registry.js'
import { copyTemplateFiles, copyTemplateInstance, createApiProject } from '../scaffold.js'

const json = (schema: unknown): Record<string, unknown> => ({
  content: { 'application/json': { schema } },
})
const operation = (response: unknown, request?: unknown): Record<string, unknown> => ({
  ...(request ? { requestBody: json(request) } : {}),
  responses: { '200': json(response) },
})
const credentials = { type: 'object', properties: { email: {}, password: {} } }
const wireSession = {
  type: 'object',
  properties: {
    session: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        email: { type: 'string' },
        displayName: { type: 'string' },
        sessionToken: { type: 'string' },
        refreshToken: { type: 'string' },
      },
    },
  },
}
const simpleResponse = { type: 'object', properties: { ok: { type: 'boolean' } } }

/** A generic session/account API; no benchmark routes, names or debug globals. */
function contractDocument(): Record<string, unknown> {
  return {
    openapi: '3.1.0',
    info: { title: 'Accounts API', version: '1.0.0' },
    'x-molecule-auth': { tokenKey: 'accounts.session.v1' },
    components: { securitySchemes: { sessionAuth: { type: 'http', scheme: 'Session' } } },
    security: [{ sessionAuth: [] }],
    paths: {
      '/sessions': {
        post: {
          operationId: 'createSession',
          ...operation(wireSession, {
            type: 'object',
            properties: { credentials },
          }),
        },
      },
      '/accounts': {
        post: {
          operationId: 'register',
          ...operation(wireSession, {
            type: 'object',
            properties: { account: credentials },
          }),
        },
      },
      '/sessions/current': { get: { operationId: 'getSession', ...operation(wireSession) } },
      '/accounts/{id}': {
        put: {
          operationId: 'updateProfile',
          ...operation(wireSession, {
            type: 'object',
            properties: { profile: { type: 'object', properties: { displayName: {} } } },
          }),
        },
      },
      '/password/forgot': {
        post: { operationId: 'forgotPassword', ...operation(simpleResponse) },
      },
      '/password/reset': { post: { operationId: 'resetPassword', ...operation(simpleResponse) } },
      '/password/change': {
        post: { operationId: 'changePassword', ...operation(simpleResponse) },
      },
    },
  }
}

function evaluateConfig(source: string): {
  authScheme: string
  tokenKey: string
  loginEndpoint: string
  registerEndpoint: string
  currentUserEndpoint: string
  profileEndpoint: (user: { id: string }) => string
  profileUpdateMethod: string
  forgotPasswordEndpoint: string
  resetPasswordEndpoint: string
  changePasswordEndpoint: string | ((user: { id: string }) => string)
  requestBody: (kind: 'login' | 'register', payload: Record<string, unknown>) => unknown
  profileRequestBody: (payload: Record<string, unknown>) => unknown
  mapAuthResponse: (data: unknown) => {
    accessToken?: string
    refreshToken?: string
    user: Record<string, unknown>
  }
} {
  const file = ts.createSourceFile('config.ts', source, ts.ScriptTarget.Latest, true)
  const declaration = file.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => [...statement.declarationList.declarations])
    .find((item) => item.name.getText(file) === 'authConfig')
  const fields = declaration!.initializer!.getText(file).slice(1, -1)
  const js = ts.transpileModule(`const config = {${fields}}`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText
  return new Function('API_BASE_URL', `${js}; return config`)('/api') as ReturnType<
    typeof evaluateConfig
  >
}

describe('API-derived app-auth configuration', () => {
  it('writes the default registry contract into the generated config byte for byte', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mlcl-default-auth-'))
    try {
      // With OAuth, footer, and emails in the stack, as the golden was generated; without them
      // `oauthConfig`, `loadContent`, and password-reset endpoints are omitted.
      await copyTemplateFiles(
        root,
        'react',
        'default-contract',
        {},
        new Set(['auth', 'oauth', 'footer', 'emails']),
      )
      const actual = await readFile(join(root, 'src/config.ts'), 'utf8')
      const golden = await readFile(
        new URL('./fixtures/default-auth-config.txt', import.meta.url),
        'utf8',
      )
      expect(actual).toBe(golden)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('omits loadContent and password-reset endpoints when footer and emails are absent', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mlcl-minimal-auth-'))
    try {
      await copyTemplateFiles(root, 'react', 'minimal-contract', {}, new Set())
      const actual = await readFile(join(root, 'src/config.ts'), 'utf8')
      expect(actual).not.toContain('loadContent')
      expect(actual).not.toContain('forgotPasswordEndpoint')
      expect(actual).not.toContain('resetPasswordEndpoint')
      expect(actual).not.toContain('oauthConfig')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  // r18 eval (2026-11-24): the default change-password endpoint was written as one 106-column line,
  // so create's Prettier pass, and the user's first format run after it, rewrote config.ts. (A
  // non-default contract's config.ts is run through Prettier as it is written.)
  it('writes the default config.ts as Prettier prints it', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mlcl-auth-config-format-'))
    try {
      await copyTemplateFiles(root, 'react', 'format-contract', {}, new Set(['auth', 'oauth']))
      const path = join(root, 'src/config.ts')
      const source = await readFile(path, 'utf8')
      expect(source).toBe(await formatGeneratedSource(source, path))
      const config = evaluateConfig(source)
      const changePassword = config.changePasswordEndpoint
      expect(
        typeof changePassword === 'function' ? changePassword({ id: 'a/b' }) : changePassword,
      ).toBe('/users/a%2Fb/password')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it.each([
    ['fits on one line', "(user: { id: string }) => '/users/' + encodeURIComponent(user.id)"],
    [
      'breaks after its arrow',
      "(user: { id: string }) => '/users/' + encodeURIComponent(user.id) + '/password'",
    ],
    [
      'breaks at each + when the body still does not fit',
      "(user: { id: string }) => '/organizations/members/accounts/' + encodeURIComponent(user.id) + '/credentials/password'",
    ],
    ['is a plain string', "'/users/password'"],
  ])('writes a config field Prettier leaves alone when it %s', async (_shape, value) => {
    const source = `export const authConfig = {\n${configField('changePasswordEndpoint', value)}\n}\n`
    expect(source).toBe(await formatGeneratedSource(source, join(tmpdir(), 'config.ts')))
  })

  it('delivers a non-default OpenAPI contract through the real app template and working adapters', async () => {
    const contract = authContractFromOpenApi(contractDocument())
    const root = await mkdtemp(join(tmpdir(), 'mlcl-openapi-auth-'))
    try {
      await copyTemplateFiles(root, 'react', 'session-contract', {
        AUTH_CONTRACT_JSON: JSON.stringify(contract),
      })
      const source = await readFile(join(root, 'src/config.ts'), 'utf8')
      expect(source).toContain('The auth bond is configured from the declared API contract')
      const config = evaluateConfig(source)
      expect(config).toMatchObject({
        authScheme: 'Session',
        tokenKey: 'accounts.session.v1',
        loginEndpoint: '/sessions',
        registerEndpoint: '/accounts',
        currentUserEndpoint: '/sessions/current',
        profileUpdateMethod: 'PUT',
        forgotPasswordEndpoint: '/password/forgot',
        resetPasswordEndpoint: '/password/reset',
        changePasswordEndpoint: '/password/change',
      })
      expect(config.profileEndpoint({ id: 'reader/space ?' })).toBe(
        '/accounts/reader%2Fspace%20%3F',
      )
      expect(config.requestBody('login', { email: 'a@b.c', password: 'pw' })).toEqual({
        credentials: { email: 'a@b.c', password: 'pw' },
      })
      expect(config.requestBody('register', { email: 'a@b.c', password: 'pw' })).toEqual({
        account: { email: 'a@b.c', password: 'pw' },
      })
      expect(config.profileRequestBody({ displayName: 'Reader' })).toEqual({
        profile: { displayName: 'Reader' },
      })
      expect(
        config.mapAuthResponse({
          session: {
            id: 'u1',
            email: 'a@b.c',
            displayName: 'Reader',
            sessionToken: 'access',
            refreshToken: 'refresh',
          },
        }),
      ).toEqual({
        accessToken: 'access',
        refreshToken: 'refresh',
        user: { id: 'u1', email: 'a@b.c', displayName: 'Reader' },
      })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('uses registry auth options together with changed package routes', () => {
    const pkg = loadRegistry().find((entry) => entry.name === '@molecule/api-resource-user')!
    const custom = {
      ...pkg,
      molecule: {
        ...pkg.molecule!,
        authContract: { scheme: 'Session', tokenKey: 'accounts.session.v1' },
      },
      routes: pkg.routes.map((route) =>
        route.handler === 'logIn' ? { ...route, path: '/sessions' } : route,
      ),
    }
    const rendered = renderAuthContract(authContractFromRegistry(custom))
    expect(rendered.routeFields).toContain("authScheme: 'Session'")
    expect(rendered.routeFields).toContain("tokenKey: 'accounts.session.v1'")
    expect(rendered.routeFields).toContain("loginEndpoint: '/sessions'")
    expect(rendered.guidance).toContain('keep it and use the shared HTTP client')
    // A contract that reads the token at its own key keeps the factory's browser storage.
    expect(rendered.routeFields).not.toContain('storage:')
  })

  // 2026-11-22 smoke-test review: a custom build kept the bearer token in script-readable
  // browser storage beside the user resource's httpOnly session cookie.
  it('keeps the Molecule user resource token in memory; an external contract keeps browser storage', () => {
    const pkg = loadRegistry().find((entry) => entry.name === '@molecule/api-resource-user')!
    const registry = renderAuthContract(authContractFromRegistry(pkg)).routeFields
    expect(registry.match(/storage: 'memory' as const/g)).toHaveLength(1)
    const external = renderAuthContract(authContractFromOpenApi(contractDocument())).routeFields
    expect(external).not.toContain('storage:')
  })

  it('reads a JSON document from the caller-supplied path', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mlcl-openapi-file-'))
    try {
      const path = join(root, 'contract.json')
      await writeFile(path, JSON.stringify(contractDocument()))
      const contract = await readOpenApiAuthContract(path)
      expect(contract.origin).toBe('openapi')
      expect(contract.scheme).toBe('Session')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects an incomplete contract instead of silently emitting default auth routes', () => {
    const document = contractDocument()
    delete (document.paths as Record<string, unknown>)['/sessions/current']
    expect(() => authContractFromOpenApi(document)).toThrow(
      'missing the currentUser auth operation',
    )
  })

  it('strips a leading /api prefix in app auth config so API_BASE_URL (/api) never doubles to /api/api/*', async () => {
    const base = contractDocument()
    const prefixedPaths = Object.fromEntries(
      Object.entries(base.paths as Record<string, unknown>).map(([path, item]) => [
        `/api${path}`,
        item,
      ]),
    )
    const contract = authContractFromOpenApi({ ...base, paths: prefixedPaths })
    const root = await mkdtemp(join(tmpdir(), 'mlcl-openapi-api-prefix-'))
    try {
      await copyTemplateFiles(root, 'react', 'api-prefix-contract', {
        AUTH_CONTRACT_JSON: JSON.stringify(contract),
      })
      const source = await readFile(join(root, 'src/config.ts'), 'utf8')
      const config = evaluateConfig(source)
      expect(config).toMatchObject({
        loginEndpoint: '/sessions',
        registerEndpoint: '/accounts',
        currentUserEndpoint: '/sessions/current',
        forgotPasswordEndpoint: '/password/forgot',
        resetPasswordEndpoint: '/password/reset',
        changePasswordEndpoint: '/password/change',
      })
      expect(config.profileEndpoint({ id: 'u1' })).toBe('/accounts/u1')
      // Combined with `API_BASE_URL = '/api'`, the client hits `/api/accounts` and `/api/sessions`.
      expect(`/api${config.registerEndpoint}`).toBe('/api/accounts')
      expect(`/api${config.loginEndpoint}`).toBe('/api/sessions')
    } finally {
      await rm(root, { recursive: true, force: true })
    }

    // Sibling path prefixes like `/api-keys/...` MUST stay intact!
    const apiKeysPaths = Object.fromEntries(
      Object.entries(base.paths as Record<string, unknown>).map(([path, item]) => [
        `/api-keys${path}`,
        item,
      ]),
    )
    const renderedApiKeys = renderAuthContract(
      authContractFromOpenApi({ ...base, paths: apiKeysPaths }),
    )
    expect(renderedApiKeys.routeFields).toContain("loginEndpoint: '/api-keys/sessions'")
    expect(renderedApiKeys.routeFields).toContain("registerEndpoint: '/api-keys/accounts'")
  })

  it('rewires both app auth config and template API router + User wrapper when copyTemplateInstance receives an auth contract', async () => {
    const base = contractDocument()
    const prefixedPaths = Object.fromEntries(
      Object.entries(base.paths as Record<string, unknown>).map(([path, item]) => [
        `/api${path}`,
        item,
      ]),
    )
    const contract = {
      ...authContractFromOpenApi({ ...base, paths: prefixedPaths }),
      resourcePackage: '@molecule/api-resource-user',
    }
    const blogTemplateDir = new URL('../../../templates/apps/blog', import.meta.url).pathname
    const blogApiManifest = JSON.parse(
      await readFile(join(blogTemplateDir, 'api/package.json'), 'utf8'),
    ) as { dependencies?: Record<string, string> }
    const dest = await mkdtemp(join(tmpdir(), 'mlcl-template-blog-auth-'))
    try {
      await copyTemplateInstance(
        blogTemplateDir,
        dest,
        'contract-blog',
        blogApiManifest.dependencies ?? {},
        contract,
      )
      const appConfig = evaluateConfig(await readFile(join(dest, 'app/src/config.ts'), 'utf8'))
      expect(appConfig).toMatchObject({
        authScheme: 'Session',
        registerEndpoint: '/accounts',
        loginEndpoint: '/sessions',
        currentUserEndpoint: '/sessions/current',
        profileUpdateMethod: 'PUT',
        forgotPasswordEndpoint: '/password/forgot',
        resetPasswordEndpoint: '/password/reset',
        changePasswordEndpoint: '/password/change',
      })
      expect(appConfig.profileEndpoint({ id: 'u1' })).toBe('/accounts/u1')

      const apiRouter = await readFile(join(dest, 'api/src/App/router.ts'), 'utf8')
      expect(apiRouter).toContain("verifyMiddleware({ scheme: 'Session' })")
      expect(apiRouter).toContain("router.post('/accounts', User.create)")
      expect(apiRouter).toContain("router.post('/sessions', User.rateLimitAuth, User.logIn)")
      expect(apiRouter).toContain("router.get('/sessions/current', User.auth, User.readSelf)")
      expect(apiRouter).toContain("router.put('/accounts/:id', User.authSelf, User.update)")
      expect(apiRouter).toContain(
        "router.post('/password/forgot', User.rateLimitAuth, User.forgotPassword)",
      )
      expect(apiRouter).toContain(
        "router.post('/password/reset', User.rateLimitAuth, User.resetPassword)",
      )
      expect(apiRouter).toContain("router.post('/password/change', User.auth, User.updatePassword)")
      // Stock auth routes and replaced helper imports must be completely gone.
      expect(apiRouter).not.toContain('mountDefaultUserAuthRoutes')
      expect(apiRouter).not.toContain('mountDefaultUserCrudRoutes')
      expect(apiRouter).not.toContain('mountDefaultUserResetPasswordRoute')
      expect(apiRouter).not.toContain('mountDefaultUserSecurityRoutes')
      expect(apiRouter).not.toContain("'/users/log-in'")
      expect(apiRouter).not.toContain("router.post('/users',")
      // Template handlers and unrelated resource helpers must remain intact.
      expect(apiRouter).toContain('router.use(templateHandlers)')
      expect(apiRouter).toContain('mountDefaultDeviceRoutes(router, Device)')
      expect(apiRouter).toContain('mountDefaultUserBillingRoutes(router, User)')

      const userWrapper = await readFile(join(dest, 'api/src/App/Resource/User/index.ts'), 'utf8')
      expect(userWrapper).toContain('adaptAuthHandler')
      expect(userWrapper).toContain('adaptAuthResponse')
      expect(userWrapper).toContain('export { authorization }')
    } finally {
      await rm(dest, { recursive: true, force: true })
    }

    // Also verify direct-mount template routers (such as auction-platform) rewrite cleanly.
    const directRouter = [
      "import { Router } from 'express'",
      "import { authorization as userAuthorization, requestHandlerMap as User } from './Resource/User/index.js'",
      'export const router = Router()',
      'router.use(userAuthorization.verifyMiddleware())',
      'router.post(`/users`, constantTimeLoginResponse, User.create)',
      'router.post(`/users/log-in`, constantTimeLoginResponse, User.logIn)',
      'router.post(`/users/forgot-password`, User.forgotPassword)',
      'router.get(`/users/:id`, User.authSelf, User.read)',
      'router.patch(`/users/:id`, User.authSelf, User.update)',
      'router.patch(`/users/:id/password`, User.authSelf, User.updatePassword)',
      '',
    ].join('\n')
    const rewrittenDirect = applyAuthContractToExpressRouter(directRouter, contract)
    expect(rewrittenDirect).toContain('verifyMiddleware({ scheme: "Session" })')
    expect(rewrittenDirect).toContain(
      "router.post('/accounts', constantTimeLoginResponse, User.create)",
    )
    expect(rewrittenDirect).toContain(
      "router.post('/sessions', constantTimeLoginResponse, User.logIn)",
    )
    expect(rewrittenDirect).toContain("router.get('/sessions/current', User.auth, User.readSelf)")
    expect(rewrittenDirect).toContain("router.put('/accounts/:id', User.authSelf, User.update)")
    expect(rewrittenDirect).toContain(
      "router.post('/password/change', User.auth, User.updatePassword)",
    )
    expect(rewrittenDirect.indexOf("'/sessions/current'")).toBeLessThan(
      rewrittenDirect.indexOf('`/users/:id`'),
    )
  })
})

describe('W39-10 checked signupAuthenticatedUser helper and starter auth.test.ts', () => {
  it('generates Prettier-clean testServer.ts and auth.test.ts with non-optional user identity and zero optional-chain assertions', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'mlcl-w39-signup-helper-'))
    try {
      await createApiProject(dir, 'checked-signup-api', 'express', {}, ['auth'], undefined, [
        '@molecule/api-database-sqlite',
        '@molecule/api-resource-user',
      ])
      const testServerPath = join(dir, 'src', 'test-utils', 'testServer.ts')
      const authTestPath = join(dir, 'src', '__tests__', 'auth.test.ts')
      const testServerSrc = await readFile(testServerPath, 'utf8')
      const authTestSrc = await readFile(authTestPath, 'utf8')

      expect(testServerSrc).toBe(await formatGeneratedSource(testServerSrc, testServerPath))
      expect(authTestSrc).toBe(await formatGeneratedSource(authTestSrc, authTestPath))
      expect(testServerSrc).not.toContain('\u2014')
      expect(authTestSrc).not.toContain('\u2014')

      expect(testServerSrc).toContain('export interface TestAuthenticatedUser')
      expect(testServerSrc).toContain('signupAuthenticatedUser(')
      expect(testServerSrc).toContain('signupUser(')
      expect(authTestSrc).toContain('api.signupAuthenticatedUser(')
      expect(authTestSrc).toContain('expect(user.id).toBeTruthy()')
      expect(authTestSrc).not.toContain('user?.id')
      expect(authTestSrc).not.toContain('profile?.email')

      // Strict TypeScript check: signupAuthenticatedUser exposes non-optional user.id and accessToken,
      // while signupUser retains optional user for negative status-code tests.
      const checkFile = join(dir, 'src', '__tests__', 'signup-types.check.ts')
      await writeFile(
        checkFile,
        [
          "import type { TestApiHandle } from '../test-utils/testServer.js'",
          'export async function checkTypes(api: TestApiHandle): Promise<{ id: string; token: string; auth: string }> {',
          "  const actor = await api.signupAuthenticatedUser({ email: 'a@example.test', password: 'Password123!' })",
          '  const id: string = actor.user.id',
          '  const token: string = actor.accessToken',
          '  const auth: string = actor.authHeaders.Authorization',
          "  const neg = await api.signupUser({ email: 'a@example.test', password: 'Password123!' })",
          '  const maybeId: string | undefined = neg.user?.id',
          '  void maybeId',
          '  return { id, token, auth }',
          '}',
          '',
        ].join('\n'),
      )

      const workspaceNodeModules = resolve(import.meta.dirname, '../../../../node_modules')
      const localMol = join(dir, 'node_modules', '@molecule')
      mkdirSync(localMol, { recursive: true })
      const apiTestingPkg = join(workspaceNodeModules, '@molecule', 'api-testing')
      if (existsSync(apiTestingPkg)) {
        symlinkSync(apiTestingPkg, join(localMol, 'api-testing'))
      }

      const program = ts.createProgram(
        [join(dir, 'src', 'types', 'contracts.ts'), testServerPath, checkFile],
        {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.NodeNext,
          moduleResolution: ts.ModuleResolutionKind.NodeNext,
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
      )
      const diags = ts
        .getPreEmitDiagnostics(program)
        .filter((d) => d.file?.fileName === checkFile)
        .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
      expect(diags).toEqual([])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('enforces HTTP 201 and non-optional identity in signupAuthenticatedUser while keeping signupUser for negative tests and isolating actor cookies', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'mlcl-w39-signup-live-'))
    try {
      await createApiProject(dir, 'live-signup-api', 'express', {}, ['auth'], undefined, [
        '@molecule/api-database-sqlite',
        '@molecule/api-resource-user',
      ])
      const workspaceNodeModules = resolve(import.meta.dirname, '../../../../node_modules')
      const apiTestingPkg = join(workspaceNodeModules, '@molecule', 'api-testing')
      const localMol = join(dir, 'node_modules', '@molecule')
      mkdirSync(localMol, { recursive: true })
      if (existsSync(apiTestingPkg)) {
        symlinkSync(apiTestingPkg, join(localMol, 'api-testing'))
      }

      // Live HTTP test server supporting signup, duplicate 403, malformed 201 cases, and cross-owner 403 check.
      writeFileSync(
        join(dir, 'src', 'server.ts'),
        [
          "import { createServer } from 'node:http'",
          'export async function create() {',
          '  const users = new Map<string, { id: string; email: string }>()',
          '  const tokens = new Map<string, string>()',
          '  const items = new Map<string, { id: string; ownerId: string; title: string }>()',
          '  let seq = 0',
          '  const readBody = (req: import("node:http").IncomingMessage): Promise<Record<string, string>> =>',
          '    new Promise((res) => {',
          '      const chunks: Buffer[] = []',
          '      req.on("data", (c) => chunks.push(Buffer.from(c)))',
          '      req.on("end", () => {',
          '        try { res(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")) } catch { res({}) }',
          '      })',
          '    })',
          '  const currentUserId = (req: import("node:http").IncomingMessage): string | undefined => {',
          '    const m = /(?:^|;\\s*)sid=([^;]+)/.exec(req.headers.cookie ?? "")',
          '    if (m?.[1] && tokens.has(m[1])) return tokens.get(m[1])',
          '    const auth = req.headers.authorization',
          '    if (auth?.startsWith("Bearer ")) return tokens.get(auth.slice(7))',
          '    return undefined',
          '  }',
          '  return createServer(async (req, res) => {',
          '    const url = req.url ?? "/"',
          '    const method = req.method ?? "GET"',
          '    if (method === "POST" && url === "/api/users") {',
          '      const body = await readBody(req)',
          '      if (body.email === "missing-id@example.test") {',
          '        res.writeHead(201, { "content-type": "application/json" })',
          '        res.end(JSON.stringify({ user: { id: "", email: body.email }, accessToken: "tok" }))',
          '        return',
          '      }',
          '      if (body.email === "missing-token@example.test") {',
          '        res.writeHead(201, { "content-type": "application/json" })',
          '        res.end(JSON.stringify({ user: { id: "u-notok", email: body.email } }))',
          '        return',
          '      }',
          '      if (users.has(body.email)) {',
          '        res.writeHead(403, { "content-type": "application/json" })',
          '        res.end(JSON.stringify({ error: "Duplicate email" }))',
          '        return',
          '      }',
          '      const id = `user-${++seq}`',
          '      const tok = `tok-${seq}`',
          '      users.set(body.email, { id, email: body.email })',
          '      tokens.set(tok, id)',
          '      res.writeHead(201, { "content-type": "application/json", "set-cookie": `sid=${tok}; Path=/; HttpOnly` })',
          '      res.end(JSON.stringify({ user: { id, email: body.email, username: null, name: body.name ?? null, bio: null, avatar: null }, accessToken: tok }))',
          '      return',
          '    }',
          '    if (method === "POST" && url === "/api/items") {',
          '      const uid = currentUserId(req)',
          '      if (!uid) { res.writeHead(401); res.end(); return }',
          '      const body = await readBody(req)',
          '      const item = { id: `item-${++seq}`, ownerId: uid, title: body.title ?? "" }',
          '      items.set(item.id, item)',
          '      res.writeHead(201, { "content-type": "application/json" })',
          '      res.end(JSON.stringify(item))',
          '      return',
          '    }',
          '    if (method === "DELETE" && url.startsWith("/api/items/")) {',
          '      const uid = currentUserId(req)',
          '      if (!uid) { res.writeHead(401); res.end(); return }',
          '      const item = items.get(url.slice("/api/items/".length))',
          '      if (!item) { res.writeHead(404); res.end(); return }',
          '      if (item.ownerId !== uid) { res.writeHead(403); res.end(JSON.stringify({ error: "Forbidden" })); return }',
          '      items.delete(item.id)',
          '      res.writeHead(204); res.end(); return',
          '    }',
          '    res.writeHead(404); res.end()',
          '  })',
          '}',
        ].join('\n'),
      )

      const mod = (await import(
        `${pathToFileURL(join(dir, 'src', 'test-utils', 'testServer.ts')).href}?t=${Date.now()}`
      )) as {
        startTestApi: () => Promise<{
          signupAuthenticatedUser: (input: { email: string; password: string }) => Promise<{
            response: { status: number }
            client: {
              post: <T>(p: string, b: unknown) => Promise<{ status: number; body?: T }>
              delete: (p: string) => Promise<{ status: number }>
            }
            user: { id: string; email?: string | null }
            accessToken: string
            authHeaders: { Authorization: string }
            cookies: Record<string, string>
          }>
          signupUser: (input: { email: string; password: string }) => Promise<{
            response: { status: number }
            user: { id: string } | undefined
            accessToken: string | undefined
          }>
          cleanup: () => Promise<void>
        }>
      }

      const api = await mod.startTestApi()
      try {
        const alice = await api.signupAuthenticatedUser({
          email: 'alice@example.test',
          password: 'Password123!',
        })
        const bob = await api.signupAuthenticatedUser({
          email: 'bob@example.test',
          password: 'Password123!',
        })

        expect(alice.response.status).toBe(201)
        expect(alice.user.id).toBeTruthy()
        expect(alice.accessToken).toBeTruthy()
        expect(alice.authHeaders.Authorization).toBe(`Bearer ${alice.accessToken}`)
        expect(alice.cookies.sid).toBe(alice.accessToken)
        expect(bob.user.id).not.toBe(alice.user.id)

        // Isolated actor clients prove cross-owner 403 rejection without cookie bleed.
        const created = await alice.client.post<{ id: string }>('/api/items', { title: 'Draft' })
        expect(created.status).toBe(201)
        const itemId = created.body?.id
        expect(itemId).toBeTruthy()
        const crossOwnerDelete = await bob.client.delete(`/api/items/${itemId}`)
        expect(crossOwnerDelete.status).toBe(403)
        const ownerDelete = await alice.client.delete(`/api/items/${itemId}`)
        expect(ownerDelete.status).toBe(204)

        // Checked helper rejects non-201 and malformed 201 payloads loudly.
        await expect(
          api.signupAuthenticatedUser({
            email: 'alice@example.test',
            password: 'Password123!',
          }),
        ).rejects.toThrow(/expected HTTP 201.*got 403/)
        await expect(
          api.signupAuthenticatedUser({
            email: 'missing-id@example.test',
            password: 'Password123!',
          }),
        ).rejects.toThrow(/omitted user\.id/)
        await expect(
          api.signupAuthenticatedUser({
            email: 'missing-token@example.test',
            password: 'Password123!',
          }),
        ).rejects.toThrow(/omitted accessToken/)

        // Response-level signupUser stays non-throwing for negative status-code assertions.
        const duplicate = await api.signupUser({
          email: 'alice@example.test',
          password: 'Password123!',
        })
        expect(duplicate.response.status).toBe(403)
        expect(duplicate.user).toBeUndefined()
      } finally {
        await api.cleanup()
      }
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('proves Gates 6 & 7 end-to-end on a real generated full-stack scaffold with persistent SQLite, real Header + UserMenu, and full tsc + eslint + build + vitest', async () => {
    const mlclRoot = resolve(import.meta.dirname, '../../..')
    const workspaceNodeModules = resolve(mlclRoot, '../node_modules')
    const mlclBin = join(mlclRoot, 'bin', 'run.js')
    const tscBin = join(workspaceNodeModules, '.bin', 'tsc')
    const eslintBin = join(workspaceNodeModules, '.bin', 'eslint')
    const viteBin = join(workspaceNodeModules, '.bin', 'vite')
    const vitestBin = join(workspaceNodeModules, '.bin', 'vitest')
    if (
      !existsSync(tscBin) ||
      !existsSync(eslintBin) ||
      !existsSync(viteBin) ||
      !existsSync(vitestBin)
    ) {
      return
    }

    const runBin = (bin: string, args: string[], cwd: string): string => {
      try {
        return execFileSync(bin, args, {
          cwd,
          encoding: 'utf8',
          timeout: 120_000,
          stdio: 'pipe',
          env: { ...process.env, DO_NOT_TRACK: '1', CI: '1' },
        })
      } catch (error) {
        const failed = error as { stdout?: string; stderr?: string }
        throw new Error(
          `Command failed: ${bin} ${args.join(' ')} (cwd: ${cwd})\nSTDOUT:\n${failed.stdout ?? ''}\nSTDERR:\n${failed.stderr ?? ''}`,
          { cause: error },
        )
      }
    }

    const scratch = await mkdtemp(join(tmpdir(), 'mlcl-w39-gates67-proof-'))
    const root = join(scratch, 'notes-fullstack')
    try {
      const packages = [
        '@molecule/api-database-sqlite',
        '@molecule/api-resource-user',
        '@molecule/app-auth',
        '@molecule/app-http',
        '@molecule/app-query',
        '@molecule/app-query-react',
        '@molecule/app-routing-react-router',
        '@molecule/app-ui-react',
        '@molecule/app-header-react',
        '@molecule/app-shell-layout-react',
      ]

      runBin(
        process.execPath,
        [
          mlclBin,
          'create',
          root,
          '--type',
          'full-stack',
          '--framework',
          'react',
          '--packages',
          packages.join(','),
          '--no-interactive',
          '--skip-install',
          '--no-e2e',
          '--json',
        ],
        mlclRoot,
      )
      await symlink(workspaceNodeModules, join(root, 'node_modules'), 'dir')
      runBin(process.execPath, [mlclBin, 'inject', '--force', '-p', join(root, 'api')], mlclRoot)
      runBin(process.execPath, [mlclBin, 'inject', '--force', '-p', join(root, 'app')], mlclRoot)

      // 1. Add a real persistent SQLite table + Express handler using real DB + requireUser.
      await mkdir(join(root, 'api', 'migrations'), { recursive: true })
      await writeFile(
        join(root, 'api', 'migrations', '9999999999999_create_notes_table.sql'),
        [
          'CREATE TABLE IF NOT EXISTS "notes" (',
          '  "id" TEXT PRIMARY KEY,',
          '  "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,',
          '  "title" TEXT NOT NULL,',
          '  "createdAt" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP',
          ');',
          '',
        ].join('\n'),
      )

      await writeFile(
        join(root, 'api', 'src', 'handlers', 'index.ts'),
        [
          "import { randomUUID } from 'node:crypto'",
          '',
          "import { Router } from 'express'",
          '',
          "import { query } from '@molecule/api-database'",
          "import { requireUser } from '@molecule/api-resource'",
          '',
          'interface NoteRow {',
          '  id: string',
          '  userId: string',
          '  title: string',
          '}',
          '',
          'const router = Router()',
          '',
          "router.get('/notes', async (_req, res) => {",
          '  const result = await query<NoteRow>(',
          '    \'SELECT "id", "userId", "title" FROM "notes" ORDER BY "createdAt" ASC\',',
          '  )',
          '  res.json({ data: result.rows })',
          '})',
          '',
          "router.post('/notes', async (req, res) => {",
          '  const userId = requireUser(res)',
          '  if (!userId) return',
          '  const body = (req.body ?? {}) as { title?: unknown }',
          "  const title = typeof body.title === 'string' ? body.title.trim() : ''",
          '  if (!title) {',
          "    res.status(400).json({ error: 'Title is required' })",
          '    return',
          '  }',
          '  const id = randomUUID()',
          '  await query(\'INSERT INTO "notes" ("id", "userId", "title") VALUES ($1, $2, $3)\', [',
          '    id,',
          '    userId,',
          '    title,',
          '  ])',
          '  res.status(201).json({ id, userId, title })',
          '})',
          '',
          "router.delete('/notes/:id', async (req, res) => {",
          '  const userId = requireUser(res)',
          '  if (!userId) return',
          '  const existing = await query<NoteRow>(',
          '    \'SELECT "id", "userId", "title" FROM "notes" WHERE "id" = $1\',',
          '    [req.params.id],',
          '  )',
          '  const row = existing.rows[0]',
          '  if (!row) {',
          "    res.status(404).json({ error: 'Not found' })",
          '    return',
          '  }',
          '  if (row.userId !== userId) {',
          "    res.status(403).json({ error: 'Forbidden' })",
          '    return',
          '  }',
          '  await query(\'DELETE FROM "notes" WHERE "id" = $1\', [req.params.id])',
          '  res.status(204).end()',
          '})',
          '',
          'export default router',
          '',
        ].join('\n'),
      )

      // 2. Real persistence, cross-owner 403, deletion, and server-restart reload proof on real SQLite + Express.
      await writeFile(
        join(root, 'api', 'src', '__tests__', 'persistence.test.ts'),
        [
          "import { afterAll, beforeAll, describe, expect, it } from 'vitest'",
          '',
          "import { startTestApi, type TestApiHandle } from '../test-utils/testServer.js'",
          '',
          "describe('real SQLite persistence, signupAuthenticatedUser, deletion, and reload', () => {",
          '  let api: TestApiHandle',
          '',
          '  beforeAll(async () => {',
          '    api = await startTestApi()',
          '  })',
          '',
          '  afterAll(async () => {',
          '    await api.cleanup()',
          '  })',
          '',
          "  it('persists records across restart, enforces owner deletion, and stays empty after reload', async () => {",
          '    const alice = await api.signupAuthenticatedUser({',
          "      email: 'alice.real@example.test',",
          "      password: 'Password123!',",
          '    })',
          '    const bob = await api.signupAuthenticatedUser({',
          "      email: 'bob.real@example.test',",
          "      password: 'Password123!',",
          '    })',
          '    expect(alice.user.id).toBeTruthy()',
          '    expect(alice.accessToken).toBeTruthy()',
          '',
          '    // Duplicate email rejected cleanly by both checked and response-level helpers.',
          '    const dup = await api.signupUser({',
          "      email: 'alice.real@example.test',",
          "      password: 'Password123!',",
          '    })',
          '    expect(dup.response.status).toBe(403)',
          '    await expect(',
          '      api.signupAuthenticatedUser({',
          "        email: 'alice.real@example.test',",
          "        password: 'Password123!',",
          '      }),',
          '    ).rejects.toThrow(/expected HTTP 201/)',
          '',
          "    const created = await alice.client.post<{ id: string; title: string }>('/api/notes', {",
          "      title: 'Persistent Note',",
          '    })',
          '    expect(created.status).toBe(201)',
          '    const noteId = created.body?.id',
          '    expect(noteId).toBeTruthy()',
          '',
          '    // Real server restart against the same SQLite database file.',
          '    await api.restart()',
          '    const afterRestart = await api',
          '      .client()',
          "      .get<{ data: Array<{ id: string; title: string }> }>('/api/notes')",
          '    expect(afterRestart.status).toBe(200)',
          "    expect(afterRestart.body?.data.map((row) => row.title)).toEqual(['Persistent Note'])",
          '',
          '    // Cross-owner delete is forbidden, then owner deletes and reload stays empty.',
          '    const bobClient = api.createClient({ headers: bob.authHeaders })',
          '    const aliceClient = api.createClient({ headers: alice.authHeaders })',
          '    expect((await bobClient.delete(`/api/notes/${noteId}`)).status).toBe(403)',
          '    expect((await aliceClient.delete(`/api/notes/${noteId}`)).status).toBe(204)',
          '',
          '    await api.restart()',
          '    const afterDeleteRestart = await api',
          '      .client()',
          "      .get<{ data: Array<{ id: string }> }>('/api/notes')",
          '    expect(afterDeleteRestart.status).toBe(200)',
          '    expect(afterDeleteRestart.body?.data).toEqual([])',
          '  })',
          '})',
          '',
        ].join('\n'),
      )

      // 3. Real routes.tsx + navigation.ts customization: `/` is public, `/workspace` is private,
      //    and navigation.ts uses ariaLabel on BOTH items and userMenuActions.
      await writeFile(
        join(root, 'app', 'src', 'routes.tsx'),
        [
          "import type { AppRoute, RouteView } from './components/AuthGuard.js'",
          "import { Home } from './pages/Home.js'",
          '',
          'export const appRoutes: AppRoute[] = [',
          "  { path: '/', access: 'public', element: <Home /> },",
          "  { path: '/workspace', access: 'private', element: <Home /> },",
          ']',
          '',
          'export const appPrivateViews: readonly RouteView[] = []',
          '',
        ].join('\n'),
      )
      await writeFile(
        join(root, 'app', 'src', 'navigation.ts'),
        [
          "import type { ReactNode } from 'react'",
          '',
          "import type { UseTranslationResult } from '@molecule/app-react'",
          '',
          "export type NavVisibility = 'public' | 'auth' | 'unauth'",
          '',
          'export interface AppNavItem {',
          '  to: string',
          '  label: string',
          '  visibility?: NavVisibility',
          '  isActive?: (pathname: string) => boolean',
          '  ariaLabel?: string',
          '  dataMolId?: string',
          '}',
          '',
          'export interface AppNavigationConfig {',
          '  label?: string',
          '  items: readonly AppNavItem[]',
          '  extraAuthPaths?: readonly string[]',
          '  userMenuActions?: readonly AppNavItem[]',
          '  themeToggle?: ReactNode',
          '  extraActions?: ReactNode',
          '}',
          '',
          "export function getAppNavigation(t: UseTranslationResult['t']): AppNavigationConfig {",
          '  return {',
          "    label: t('appShell.primaryNav'),",
          '    items: [',
          '      {',
          "        to: '/',",
          "        label: t('nav.dashboard'),",
          "        visibility: 'public',",
          "        ariaLabel: 'Go to home overview',",
          '      },',
          '      {',
          "        to: '/workspace',",
          "        label: 'Workspace',",
          "        visibility: 'auth',",
          "        ariaLabel: 'Open member workspace',",
          '      },',
          '    ],',
          '    userMenuActions: [',
          '      {',
          "        to: '/drafts',",
          "        label: 'Drafts',",
          "        ariaLabel: 'Manage personal drafts',",
          "        dataMolId: 'nav-drafts',",
          '      },',
          '    ],',
          '  }',
          '}',
          '',
        ].join('\n'),
      )

      // 4. Real Header + real UserMenu + real AppHeader integration test in signed-out and signed-in states.
      await mkdir(join(root, 'app', 'src', '__tests__'), { recursive: true })
      await writeFile(
        join(root, 'app', 'src', '__tests__', 'header-usermenu-auth.test.tsx'),
        [
          `${'// @vitest'}-environment jsdom`,
          "import { act } from 'react'",
          "import { afterEach, expect, it } from 'vitest'",
          '',
          "import { cleanupMountedApps, createTestSession, renderRoute, waitForCondition } from '../test-utils/renderApp.js'",
          '',
          'afterEach(async () => {',
          '  await cleanupMountedApps()',
          '})',
          '',
          "it('renders real Header + UserMenu in signed-out, auth-page, and signed-in states with ariaLabel forwarding and logout transition', async () => {",
          '  // Signed-out on public route: renders guest Log in / Sign up, public nav aria-label, and default theme toggle.',
          "  const guest = await renderRoute('/', { session: null, fetch: {} })",
          "  const guestHeader = guest.container.querySelector('header')",
          '  expect(guestHeader).not.toBeNull()',
          '  expect(guestHeader!.querySelector(\'a[aria-label="Go to home overview"]\')).not.toBeNull()',
          '  expect(guestHeader!.querySelector(\'a[aria-label="Open member workspace"]\')).toBeNull()',
          '  expect(guestHeader!.querySelector(\'a[href="/login"]\')).not.toBeNull()',
          '  expect(guestHeader!.querySelector(\'a[href="/signup"]\')).not.toBeNull()',
          '  await guest.unmount()',
          '',
          '  // Signed-out on /login: omits header Log in / Sign up links.',
          "  const loginRoute = await renderRoute('/login', { session: null, fetch: {} })",
          "  const loginHeader = loginRoute.container.querySelector('header')",
          '  expect(loginHeader).not.toBeNull()',
          '  expect(loginHeader!.querySelector(\'a[href="/login"]\')).toBeNull()',
          '  expect(loginHeader!.querySelector(\'a[href="/signup"]\')).toBeNull()',
          '  await loginRoute.unmount()',
          '',
          '  // Signed-in: shows auth nav link, forwards aria-label on UserMenu action link, and transitions on Log out.',
          '  const session = createTestSession({',
          "    id: 'u-real',",
          "    email: 'real@example.test',",
          "    name: 'Grace Hopper',",
          '  })',
          "  const authed = await renderRoute('/', {",
          '    session,',
          '    fetch: {',
          "      'POST /api/users/logout': { status: 200, body: { ok: true } },",
          '    },',
          '  })',
          "  const authedHeader = authed.container.querySelector('header')",
          '  expect(authedHeader).not.toBeNull()',
          '  expect(authedHeader!.querySelector(\'a[aria-label="Open member workspace"]\')).not.toBeNull()',
          '  const draftsLink = authedHeader!.querySelector<HTMLAnchorElement>(',
          '    \'a[data-mol-id="nav-drafts"]\',',
          '  )',
          '  expect(draftsLink).not.toBeNull()',
          "  expect(draftsLink!.getAttribute('aria-label')).toBe('Manage personal drafts')",
          "  expect(authedHeader!.textContent).toContain('Grace Hopper')",
          '',
          '  const logoutBtn = authedHeader!.querySelector<HTMLButtonElement>(',
          '    \'button[data-mol-id="log-out"]\',',
          '  )',
          '  expect(logoutBtn).not.toBeNull()',
          '  await act(async () => {',
          '    logoutBtn!.click()',
          '  })',
          '  await waitForCondition(() => Boolean(authedHeader!.querySelector(\'a[href="/login"]\')))',
          '  expect(authedHeader!.querySelector(\'a[aria-label="Open member workspace"]\')).toBeNull()',
          '})',
          '',
        ].join('\n'),
      )

      // 5. Execute COMPLETE REAL toolchain on BOTH workspaces (ZERO diagnostic filtering!):
      //    typecheck -> lint -> build -> tests (starter + persistence + real Header/UserMenu).
      runBin(tscBin, ['--noEmit', '-p', join(root, 'api', 'tsconfig.json')], join(root, 'api'))
      runBin(tscBin, ['--noEmit', '-p', join(root, 'app', 'tsconfig.json')], join(root, 'app'))
      runBin(eslintBin, ['src/', '--max-warnings', '0'], join(root, 'api'))
      runBin(eslintBin, ['src/', '--max-warnings', '0'], join(root, 'app'))
      runBin(tscBin, ['-p', join(root, 'api', 'tsconfig.json')], join(root, 'api'))
      runBin(viteBin, ['build'], join(root, 'app'))
      runBin(
        vitestBin,
        [
          'run',
          '--maxWorkers=1',
          'src/__tests__/auth.test.ts',
          'src/__tests__/persistence.test.ts',
        ],
        join(root, 'api'),
      )
      runBin(
        vitestBin,
        [
          'run',
          '--maxWorkers=1',
          'src/components/Header.test.tsx',
          'src/__tests__/header-usermenu-auth.test.tsx',
        ],
        join(root, 'app'),
      )

      // 6. Verify backward compatibility when an existing project's navigation.ts omits `ariaLabel` on AppNavItem.
      await writeFile(
        join(root, 'app', 'src', 'navigation.ts'),
        [
          "import type { ReactNode } from 'react'",
          '',
          "import type { UseTranslationResult } from '@molecule/app-react'",
          '',
          "export type NavVisibility = 'public' | 'auth' | 'unauth'",
          '',
          'export interface AppNavItem {',
          '  to: string',
          '  label: string',
          '  visibility?: NavVisibility',
          '  isActive?: (pathname: string) => boolean',
          '  dataMolId?: string',
          '}',
          '',
          'export interface AppNavigationConfig {',
          '  label?: string',
          '  items: readonly AppNavItem[]',
          '  extraAuthPaths?: readonly string[]',
          '  userMenuActions?: readonly AppNavItem[]',
          '  themeToggle?: ReactNode',
          '  extraActions?: ReactNode',
          '}',
          '',
          "export function getAppNavigation(t: UseTranslationResult['t']): AppNavigationConfig {",
          '  return {',
          "    label: t('appShell.primaryNav'),",
          "    items: [{ to: '/', label: t('nav.dashboard'), visibility: 'public' }],",
          "    userMenuActions: [{ to: '/drafts', label: 'Drafts', dataMolId: 'nav-drafts' }],",
          '  }',
          '}',
          '',
        ].join('\n'),
      )
      runBin(tscBin, ['--noEmit', '-p', join(root, 'app', 'tsconfig.json')], join(root, 'app'))
    } finally {
      await rm(scratch, { recursive: true, force: true })
    }
  }, 180_000)
})
