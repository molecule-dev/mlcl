/**
 * Derive the frontend auth composition root from the API's declared contract.
 * Registry routes/options serve package-built APIs; OpenAPI 3.1 serves an
 * external contract. The default registry contract retains its legacy bytes.
 *
 * @module
 */

import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { ts } from 'ts-morph'
import { z } from 'zod'

import { AuthContractMetadata, type InferredPackage, InferredRoute } from './schema.js'

/** Serializable response adaptation understood by the generated auth config. */
export interface AuthResponseAdapter {
  /** Object containing both the wire user and its token (for example `session`). */
  envelope?: string
  /** Separate wire-user field when the token is at the response's top level. */
  userField?: string
  accessTokenField?: string
  refreshTokenField?: string
}

/** API auth options that cannot be represented by a route alone. */
export interface AuthContractOptions {
  scheme: string
  /** Cookie-session transport: no bearer is stored or required in the response. */
  cookie?: boolean
  tokenKey?: string
  requestEnvelopes?: {
    login?: string
    register?: string
    profile?: string
  }
  response?: AuthResponseAdapter
}

/** The normalized auth contract consumed by the app template. */
export interface AuthContract extends AuthContractOptions {
  routes: readonly Pick<InferredRoute, 'handler' | 'path' | 'method'>[]
  origin: 'registry' | 'openapi'
  /** Registry resource whose generated server handlers follow this contract. */
  resourcePackage?: string
}

const NormalizedAuthContract = AuthContractMetadata.extend({
  routes: z.array(InferredRoute),
  origin: z.enum(['registry', 'openapi']),
  resourcePackage: z.string().min(1).optional(),
})

/** Validate the normalized contract passed between create and injection. */
export function parseAuthContract(value: unknown): AuthContract {
  return NormalizedAuthContract.parse(value) as AuthContract
}

/** Read the optional project-local contract shared by API and app generation. */
export function readProjectAuthContract(projectPath: string): AuthContract | undefined {
  const path = join(projectPath, 'auth-contract.json')
  try {
    return parseAuthContract(JSON.parse(readFileSync(path, 'utf8')))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw new Error(`Invalid project auth contract ${path}: ${(error as Error).message}`, {
      cause: error,
    })
  }
}

/** Template-ready auth fields, split so the default remains byte-identical. */
export interface RenderedAuthContract {
  routeFields: string
  currentUserField: string
  profileFields: string
  passwordFields: string
  adapterFields: string
  guidance: string
}

export const AUTH_PRECONFIGURATION_GUIDANCE =
  'The auth bond is configured from the declared API contract; keep it and use the shared HTTP client instead of adding another session client.'

/** Canonical HTTP status codes returned by the default `@molecule/api-resource-user` endpoints. */
export const CANONICAL_AUTH_STATUS_SUMMARY =
  'POST /users 201/400/403, POST /users/log-in 200/206/403, session auth 401'

/**
 * Summarize a normalized {@link AuthContract} into a compact single-line integration string
 * (routes, auth scheme, cookie/envelope adapters, and canonical status codes) for scaffold
 * handoffs and agent contracts.
 */
export function summarizeAuthContractForAgent(contract?: AuthContract): string {
  if (!contract || isDefaultAuthContract(contract)) {
    return `POST /users (201/400/403), POST /users/log-in (200/206/403), GET /users/me (200/401), POST /users/logout (200); ${CANONICAL_AUTH_STATUS_SUMMARY}`
  }
  const routes = contract.routes
    .slice(0, 6)
    .map((route) => {
      const normalized = normalizeApiMountedRoutePath(
        route.path.startsWith('/') ? route.path : `/${route.path}`,
      )
      return `${route.method.toUpperCase()} /api${normalized === '/' ? '' : normalized}`
    })
    .join(', ')
  const details: string[] = []
  if (contract.scheme && contract.scheme !== 'Bearer') details.push(`scheme:${contract.scheme}`)
  if (contract.cookie) details.push('cookie:true')
  if (contract.requestEnvelopes) {
    const envs = Object.entries(contract.requestEnvelopes)
      .filter(([, value]) => Boolean(value))
      .map(([kind, value]) => `${kind}:${value}`)
    if (envs.length > 0) details.push(`req:{${envs.join(',')}}`)
  }
  if (contract.response?.envelope) details.push(`env:${contract.response.envelope}`)
  if (contract.response?.accessTokenField)
    details.push(`token:${contract.response.accessTokenField}`)
  if (contract.response?.userField && contract.response.userField !== 'user') {
    details.push(`user:${contract.response.userField}`)
  }
  details.push('auth 401')
  return `${routes} (${details.join('; ')})`
}

const HANDLERS = {
  login: 'logIn',
  logout: 'logout',
  register: 'create',
  currentUser: 'readSelf',
  profile: 'update',
  forgotPassword: 'forgotPassword',
  resetPassword: 'resetPassword',
  changePassword: 'updatePassword',
} as const

type AuthRole = keyof typeof HANDLERS
type Route = AuthContract['routes'][number]

const quote = (value: string): string =>
  `'${value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')}'`

function routeFor(contract: AuthContract, role: AuthRole): Route {
  const matches = contract.routes.filter((route) => route.handler === HANDLERS[role])
  if (matches.length !== 1) {
    throw new Error(`The API auth contract must declare exactly one ${role} route`)
  }
  return matches[0]!
}

function requireMethod(route: Route, role: AuthRole, expected: readonly string[]): void {
  if (!expected.includes(route.method.toLowerCase())) {
    throw new Error(
      `The ${role} auth route must use ${expected.join(' or ')}; app-auth does not support ${route.method.toUpperCase()}`,
    )
  }
}

/**
 * Normalize a contract route path relative to the `/api` mount (`app.use('/api', router)` and
 * `API_BASE_URL = '/api'`) so `/api/accounts` becomes `/accounts` (serving and requesting
 * `/api/accounts`, never `/api/api/accounts`), while preserving `/api-keys` and `/accounts`.
 */
export function normalizeApiMountedRoutePath(rawPath: string): string {
  const normalized = rawPath.replace(/\/{2,}/g, '/')
  if (normalized === '/api') return '/'
  if (normalized.startsWith('/api/')) return normalized.slice(4)
  return normalized
}

function endpoint(route: Route, role: AuthRole): string {
  if (!route.path.startsWith('/') || route.path.includes(':')) {
    throw new Error(`The ${role} auth route must be an absolute path without route parameters`)
  }
  return quote(normalizeApiMountedRoutePath(route.path))
}

/** A route only needs an adapter when it differs from the legacy scaffold value. */
function isLegacyRoute(role: AuthRole, route: Route): boolean {
  const expected: Record<AuthRole, { method: string; path: string }> = {
    login: { method: 'post', path: '/users/log-in' },
    logout: { method: 'post', path: '/users/logout' },
    register: { method: 'post', path: '/users' },
    currentUser: { method: 'get', path: '/users/me' },
    profile: { method: 'patch', path: '/users/:id' },
    forgotPassword: { method: 'post', path: '/users/forgot-password' },
    resetPassword: { method: 'post', path: '/users/reset-password' },
    changePassword: { method: 'patch', path: '/users/:id/password' },
  }
  return (
    route.method.toLowerCase() === expected[role].method &&
    normalizeApiMountedRoutePath(route.path) === expected[role].path
  )
}

/**
 * Profile transport for the standard user resource, from its registered write route.
 * The app resolves only the account id at request time; read and write URLs remain independent.
 * @param routes - The canonical user resource's registered routes.
 * @returns Auth config fields ready for the shared template.
 */
function userIdEndpoint(route: Route, role: AuthRole): string {
  if (
    !route.path.startsWith('/') ||
    (route.path.match(/:id\b/g) ?? []).length !== 1 ||
    /:[A-Za-z_]\w*/.test(route.path.replace(':id', ''))
  )
    throw new Error(`The ${role} auth route must name exactly one :id`)
  const normalizedPath = normalizeApiMountedRoutePath(route.path)
  const pieces = normalizedPath.split(':id').map((part) => quote(part))
  return `(user: { id: string }) => ${pieces.join(' + encodeURIComponent(user.id) + ')}`
}

/** The scaffold's Prettier width: `config.ts` is written formatted, because create runs no formatter. */
const PRINT_WIDTH = 100

/**
 * One `config.ts` field as Prettier prints it. A user-id endpoint that does not fit breaks after its
 * arrow, and its concatenation breaks at each `+` when the body still does not fit, so the user's first
 * format run changes nothing (`scaffold-format-clean.test.ts`).
 * @param field - The config key.
 * @param value - Its rendered value.
 * @returns The field's line or lines, indented for the config object.
 */
export function configField(field: string, value: string): string {
  const line = `  ${field}: ${value},`
  const arrow = value.indexOf(' => ')
  if (line.length <= PRINT_WIDTH || arrow === -1) return line
  const head = `  ${field}: ${value.slice(0, arrow)} =>`
  const body = value.slice(arrow + 4)
  if (`    ${body},`.length <= PRINT_WIDTH) return `${head}\n    ${body},`
  return `${head}\n    ${body.split(' + ').join(' +\n    ')},`
}

export function userProfileUpdateConfig(
  routes: readonly Pick<InferredRoute, 'handler' | 'path' | 'method'>[],
): string {
  const updates = routes.filter((route) => route.handler === 'update')
  if (updates.length !== 1)
    throw new Error('The user resource must declare one profile update route')
  const route = updates[0]!
  const method = route.method.toUpperCase()
  if (!['PATCH', 'PUT', 'POST'].includes(method))
    throw new Error('The user profile update route must use a supported method')
  return `${configField('profileEndpoint', userIdEndpoint(route, 'profile'))}\n  profileUpdateMethod: '${method}' as const,`
}

function profileConfig(contract: AuthContract): string {
  const route = routeFor(contract, 'profile')
  requireMethod(route, 'profile', ['patch', 'put', 'post'])
  if (isLegacyRoute('profile', route)) {
    return userProfileUpdateConfig(contract.routes)
  }
  if (route.path.includes(':id')) return userProfileUpdateConfig(contract.routes)
  if (!route.path.startsWith('/') || route.path.includes(':')) {
    throw new Error('The profile auth route must be absolute and may only bind one :id')
  }
  return `  profileEndpoint: ${quote(normalizeApiMountedRoutePath(route.path))},\n  profileUpdateMethod: '${route.method.toUpperCase()}' as const,`
}

function responseAdapterFields(adapter: AuthResponseAdapter): string {
  const access = adapter.accessTokenField
  const refresh = adapter.refreshTokenField
  const challenge =
    '    if ((data as { twoFactorRequired?: unknown }).twoFactorRequired === true) {\n' +
    '      return { ...(data as Record<string, unknown>), twoFactorRequired: true as const }\n' +
    '    }\n'
  const tokenFields = [
    ...(access
      ? [access === 'accessToken' ? 'accessToken' : `${JSON.stringify(access)}: accessToken`]
      : []),
    ...(refresh
      ? [refresh === 'refreshToken' ? 'refreshToken' : `${JSON.stringify(refresh)}: refreshToken`]
      : []),
  ]
  const result = [
    ...(access ? ['accessToken'] : []),
    ...(refresh ? ['refreshToken'] : []),
    'user',
  ].join(', ')
  if (adapter.envelope) {
    const envelope = adapter.envelope
    const fields = [
      'id: string',
      ...(access ? [`${JSON.stringify(access)}?: string`] : []),
      ...(refresh ? [`${JSON.stringify(refresh)}?: string`] : []),
    ]
    const destructure = [...tokenFields, '...user'].join(', ')
    return (
      '  mapAuthResponse: (data: unknown) => {\n' +
      challenge +
      `    const { ${destructure} } = (data as { ${JSON.stringify(envelope)}: { ${fields.join('; ')} } })[${JSON.stringify(envelope)}]\n` +
      `    return { ${result} }\n` +
      '  },\n'
    )
  }
  if (adapter.userField) {
    const userField = adapter.userField
    const fields = [
      ...(access ? [`${JSON.stringify(access)}?: string`] : []),
      ...(refresh ? [`${JSON.stringify(refresh)}?: string`] : []),
      `${JSON.stringify(userField)}: { id: string }`,
    ]
    const destructure = [
      ...tokenFields,
      userField === 'user' ? 'user' : `${JSON.stringify(userField)}: user`,
    ].join(', ')
    return (
      '  mapAuthResponse: (data: unknown) => {\n' +
      challenge +
      `    const { ${destructure} } = data as { ${fields.join('; ')} }\n` +
      `    return { ${result} }\n` +
      '  },\n'
    )
  }
  throw new Error('An auth response adapter needs an envelope or a separate user field')
}

function requestAdapterFields(contract: AuthContract): string {
  const requests = contract.requestEnvelopes
  const lines: string[] = []
  if (requests?.login || requests?.register) {
    const body = (kind: 'login' | 'register'): string => {
      const envelope = requests[kind]
      return envelope ? `{ ${JSON.stringify(envelope)}: payload }` : 'payload'
    }
    lines.push(
      "  requestBody: (kind: 'login' | 'register', payload: Record<string, unknown>) =>",
      `    kind === 'login' ? ${body('login')} : kind === 'register' ? ${body('register')} : payload,`,
    )
  }
  if (requests?.profile) {
    lines.push(
      `  profileRequestBody: (data: { id?: string }) => ({ ${JSON.stringify(requests.profile)}: data }),`,
    )
  }
  if (contract.response) lines.push(responseAdapterFields(contract.response).trimEnd())
  return lines.length > 0 ? `${lines.join('\n')}\n` : ''
}

/** Whether the contract needs no change to today's generated project files. */
export function isDefaultAuthContract(contract: AuthContract): boolean {
  return (
    contract.scheme === 'Bearer' &&
    !contract.cookie &&
    !contract.tokenKey &&
    !contract.response &&
    !Object.values(contract.requestEnvelopes ?? {}).some(Boolean) &&
    (Object.keys(HANDLERS) as AuthRole[]).every((role) => {
      if (role === 'logout' && !contract.routes.some((route) => route.handler === 'logout'))
        return true
      return isLegacyRoute(role, routeFor(contract, role))
    })
  )
}

/** Render the existing app-auth config without introducing a parallel client. */
export function renderAuthContract(
  contract: AuthContract,
  features?: ReadonlySet<string>,
): RenderedAuthContract {
  if (!contract.scheme.trim()) throw new Error('The API auth scheme must not be empty')
  const login = routeFor(contract, 'login')
  const register = routeFor(contract, 'register')
  const currentUser = routeFor(contract, 'currentUser')
  requireMethod(login, 'login', ['post'])
  requireMethod(register, 'register', ['post'])
  requireMethod(currentUser, 'currentUser', ['get'])
  const logout = contract.routes.find((route) => route.handler === HANDLERS.logout)
  if (logout) requireMethod(logout, 'logout', ['post'])

  const routeFields = [
    `  authScheme: ${quote(contract.scheme)},`,
    ...(contract.tokenKey ? [`  tokenKey: ${quote(contract.tokenKey)},`] : []),
    ...(contract.cookie
      ? [`  storage: 'memory' as const,`, `  cookieRestore: 'always' as const,`]
      : []),
    // The Molecule user resource sets an httpOnly session cookie and the readable `mol_auth`
    // hint on every sign-in, so the client restores the session from the cookie and needs no
    // script-readable bearer copy (the flagships pin the same line). An external contract keeps
    // the factory's Web Storage default: it may have no cookie to restore from.
    ...(contract.origin === 'registry' && !contract.cookie && !contract.tokenKey
      ? [`  storage: 'memory' as const,`]
      : []),
    `  loginEndpoint: ${endpoint(login, 'login')},`,
    `  registerEndpoint: ${endpoint(register, 'register')},`,
    ...(logout ? [`  logoutEndpoint: ${endpoint(logout, 'logout')},`] : []),
  ].join('\n')
  const currentUserField = `  currentUserEndpoint: ${endpoint(currentUser, 'currentUser')},`

  const includeResetRoutes = contract.origin !== 'registry' || !features || features.has('emails')
  const passwordRoles = [
    ...(includeResetRoutes
      ? ([
          ['forgotPassword', 'forgotPasswordEndpoint'],
          ['resetPassword', 'resetPasswordEndpoint'],
        ] as const)
      : []),
    ['changePassword', 'changePasswordEndpoint'],
  ] as const
  const passwordFields = passwordRoles
    .map(([role, field]) => {
      const route = routeFor(contract, role)
      requireMethod(route, role, ['post', 'patch'])
      // The Molecule user resource changes a password at `PATCH /users/:id/password`, so that
      // route is written like any other: a user-id endpoint sent with PATCH. (The starter once
      // wrote `/users/password`, which no route serves, and the client POSTs by default.)
      const legacyPaths: Record<string, string> = {
        forgotPassword: '/users/forgot-password',
        resetPassword: '/users/reset-password',
      }
      const legacy = role in legacyPaths && isLegacyRoute(role, route)
      const value = legacy
        ? quote(legacyPaths[role]!)
        : role === 'changePassword' && route.path.includes(':id')
          ? userIdEndpoint(route, role)
          : endpoint(route, role)
      const lines = [configField(field, value)]
      if (role === 'changePassword' && !legacy && route.method.toLowerCase() === 'patch') {
        lines.push(`  changePasswordMethod: 'PATCH' as const,`)
      }
      return lines.join('\n')
    })
    .join('\n')

  const guidance = !isDefaultAuthContract(contract)
    ? `/*\n * ${AUTH_PRECONFIGURATION_GUIDANCE}\n * Update this configuration when that contract changes; do not replace the bond.\n */\n`
    : ''

  return {
    routeFields,
    currentUserField,
    profileFields: profileConfig(contract),
    passwordFields,
    adapterFields: requestAdapterFields(contract),
    guidance,
  }
}

/** Read the package-authored auth options and the same routes the injector mounts. */
export function authContractFromRegistry(pkg: InferredPackage): AuthContract {
  const options = pkg.molecule?.authContract
  if (!options) throw new Error(`${pkg.name} does not declare its API auth contract options`)
  return { ...options, routes: pkg.routes, origin: 'registry', resourcePackage: pkg.name }
}

/**
 * Server-side counterpart to the app adapters. It wraps the package's raw
 * handlers, preserving their credential storage, authorization and errors.
 * Returns undefined when the standard handler transport already matches.
 */
export function renderApiAuthContractWrapper(
  contract: AuthContract,
  resourcePackage: string,
  handlerPackage: string,
  extraExports: readonly string[],
): string | undefined {
  const response = contract.response
  const requests = contract.requestEnvelopes
  const needsSessionIdentity = (handler: string): boolean => {
    const route = contract.routes.find((candidate) => candidate.handler === handler)
    return Boolean(route && !route.path.includes(':id'))
  }
  const operations = [
    ['logIn', requests?.login, false],
    ['create', requests?.register, false],
    ['readSelf', undefined, false],
    ['update', requests?.profile, needsSessionIdentity('update')],
    ['updatePassword', undefined, needsSessionIdentity('updatePassword')],
  ] as const
  const adapted = operations.filter(([handler, envelope, sessionIdentity]) =>
    handler === 'readSelf' ? Boolean(response) : Boolean(response || envelope || sessionIdentity),
  )
  if (adapted.length === 0) return undefined

  const extraImports = extraExports.length > 0 ? `, ${extraExports.join(', ')}` : ''
  const extraReExports =
    extraExports.length > 0
      ? extraExports.map((name) => `export { ${name} }`).join('\n') + '\n\n'
      : ''
  const responseMapper = response
    ? `
const adaptAuthResponse = (body: unknown): unknown => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body
  const value = body as Record<string, unknown>
  const wireUser = value.user ?? value.props
  if (!wireUser || typeof wireUser !== 'object' || Array.isArray(wireUser)) return body
  const rest = { ...value }
  delete rest.props
  delete rest.user
  delete rest.accessToken
  delete rest.refreshToken
  const tokens = {
    ${response.accessTokenField ? `...(value.accessToken !== undefined\n      ? { ${JSON.stringify(response.accessTokenField)}: value.accessToken }\n      : {}),` : ''}
    ${response.refreshTokenField ? `...(value.refreshToken !== undefined\n      ? { ${JSON.stringify(response.refreshTokenField)}: value.refreshToken }\n      : {}),` : ''}
  }
  return {
    ...rest,
    ${response.envelope ? `[${JSON.stringify(response.envelope)}]: { ...wireUser, ...tokens }` : `[${JSON.stringify(response.userField)}]: wireUser, ...tokens`}
  }
}
`
    : ''
  const responseAdapter = response ? 'adaptAuthResponse' : 'undefined'
  const overrides = adapted
    .map(([handler, envelope, sessionIdentity]) => {
      const request = envelope ? JSON.stringify(envelope) : 'undefined'
      return `  ${handler}: createRequestHandler(adaptAuthHandler(contractHandlers.${handler}(contractResource), ${request}, ${responseAdapter}, ${sessionIdentity})),`
    })
    .join('\n')

  return `import { createRequestHandler, type Handler } from '${handlerPackage}'
import { createRequestHandlerMap${extraImports}, handlers as contractHandlers, resource as contractResource } from '${resourcePackage}'

${extraReExports}const adaptAuthHandler = (
  handler: Handler,
  requestEnvelope?: string,
  mapResponse?: (body: unknown) => unknown,
  sessionIdentity = false,
): Handler => {
  return async (req, res) => {
    let request = requestEnvelope
      ? { ...req, body: req.body?.[requestEnvelope] ?? req.body ?? {} }
      : req
    if (sessionIdentity) {
      const session = res.locals?.session as { userId?: unknown } | undefined
      const id = req.params?.id ?? session?.userId
      request = {
        ...request,
        params: { ...request.params, ...(id === undefined ? {} : { id: String(id) }) },
      }
    }
    const result = await handler(
      request,
      res,
    )
    if (!result || !mapResponse) return result
    return { ...result, body: mapResponse(result.body) }
  }
}
${responseMapper}
const defaultRequestHandlerMap = createRequestHandlerMap(createRequestHandler)
${
  requests?.login
    ? `
const contractRateLimitAuth = defaultRequestHandlerMap.rateLimitAuth
const normalizeAuthRateLimit: typeof contractRateLimitAuth = async (req, res, next) => {
  const originalBody = req.body
  req.body = originalBody?.[${JSON.stringify(requests.login)}] ?? originalBody
  try {
    await contractRateLimitAuth(req, res, next)
  } finally {
    req.body = originalBody
  }
}
`
    : ''
}
export const requestHandlerMap = {
  ...defaultRequestHandlerMap,
${requests?.login ? '  rateLimitAuth: normalizeAuthRateLimit,\n' : ''}${overrides}
}
`
}

/**
 * Rewrite a flagship template's Express `api/src/App/router.ts` to mount the declared
 * `AuthContract` routes and auth scheme instead of stock `/users` and `/users/log-in` routes.
 * Handles both `mountDefaultUser*Routes(...)` helper calls and direct `router.<verb>(..., User.<handler>)`
 * mounts while leaving template content handlers, device routes, billing, and payment routes intact.
 */
export function applyAuthContractToExpressRouter(
  routerSource: string,
  contract: AuthContract,
): string {
  const sf = ts.createSourceFile('router.ts', routerSource, ts.ScriptTarget.Latest, true)
  const routeByHandler = new Map<
    string,
    { method: string; path: string; middlewares: readonly string[] }
  >()
  for (const r of contract.routes) {
    const path = normalizeApiMountedRoutePath(r.path.startsWith('/') ? r.path : `/${r.path}`)
    const method = r.method.toLowerCase()
    const middlewares =
      r.handler === 'create'
        ? []
        : r.handler === 'logIn' || r.handler === 'forgotPassword' || r.handler === 'resetPassword'
          ? ['rateLimitAuth']
          : r.handler === 'logout' || r.handler === 'readSelf'
            ? ['auth']
            : r.handler === 'update' || r.handler === 'updatePassword'
              ? [path.includes(':id') ? 'authSelf' : 'auth']
              : []
    routeByHandler.set(r.handler, { method, path, middlewares })
  }
  const emitRoute = (
    routerIdent: string,
    userIdent: string,
    handler: string,
    fallback: { method: string; path: string; middlewares: readonly string[] },
  ): string => {
    const spec = routeByHandler.get(handler) ?? fallback
    const args = [
      quote(spec.path),
      ...spec.middlewares.map((mw) => `${userIdent}.${mw}`),
      `${userIdent}.${handler}`,
    ]
    return `${routerIdent}.${spec.method}(${args.join(', ')})`
  }

  const edits: Array<{ start: number; end: number; text: string }> = []
  const replacedHelpers = new Set<string>()
  const handledDirectHandlers = new Set<string>()
  let directRouterIdent = 'router'
  let directUserIdent = 'User'
  let firstUserReadRouteStart: number | null = null

  // 1. Update `userAuthorization.verifyMiddleware(...)` when the contract uses a non-Bearer scheme.
  if (contract.scheme && contract.scheme !== 'Bearer') {
    const visitAuthGate = (node: ts.Node): void => {
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'verifyMiddleware'
      ) {
        const schemeLit = JSON.stringify(contract.scheme)
        if (node.arguments.length === 0) {
          const closeParen = node.getEnd() - 1
          edits.push({ start: closeParen, end: closeParen, text: `{ scheme: ${schemeLit} }` })
        } else if (ts.isObjectLiteralExpression(node.arguments[0]!)) {
          const obj = node.arguments[0]!
          const existingScheme = obj.properties.find(
            (p): p is ts.PropertyAssignment =>
              ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && p.name.text === 'scheme',
          )
          if (existingScheme) {
            edits.push({
              start: existingScheme.initializer.getStart(sf),
              end: existingScheme.initializer.getEnd(),
              text: schemeLit,
            })
          } else {
            const closeBrace = obj.getEnd() - 1
            const prefix = obj.properties.length > 0 ? ', ' : ' '
            edits.push({
              start: closeBrace,
              end: closeBrace,
              text: `${prefix}scheme: ${schemeLit} `,
            })
          }
        }
        return
      }
      ts.forEachChild(node, visitAuthGate)
    }
    visitAuthGate(sf)
  }

  // 2. Replace `mountDefaultUserAuthRoutes`, `mountDefaultUserResetPasswordRoute`,
  //    `mountDefaultUserCrudRoutes`, and `mountDefaultUserSecurityRoutes` statements.
  let hasMountHelper = false
  let crudBindingIndex = 0
  for (const stmt of sf.statements) {
    if (!ts.isExpressionStatement(stmt) || !ts.isCallExpression(stmt.expression)) continue
    const call = stmt.expression
    if (ts.isIdentifier(call.expression) && call.arguments.length >= 2) {
      const helperName = call.expression.text
      const routerArg = call.arguments[0]!.getText(sf)
      const userArgNode = call.arguments[1]!
      const userArgText = userArgNode.getText(sf)
      if (helperName === 'mountDefaultUserAuthRoutes') {
        hasMountHelper = true
        replacedHelpers.add(helperName)
        const lines = [
          emitRoute(routerArg, userArgText, 'create', {
            method: 'post',
            path: '/users',
            middlewares: [],
          }),
          emitRoute(routerArg, userArgText, 'logIn', {
            method: 'post',
            path: '/users/log-in',
            middlewares: ['rateLimitAuth'],
          }),
          emitRoute(routerArg, userArgText, 'logout', {
            method: 'post',
            path: '/users/logout',
            middlewares: ['auth'],
          }),
          emitRoute(routerArg, userArgText, 'forgotPassword', {
            method: 'post',
            path: '/users/forgot-password',
            middlewares: ['rateLimitAuth'],
          }),
        ]
        edits.push({ start: stmt.getStart(sf), end: stmt.getEnd(), text: lines.join('\n') })
      } else if (helperName === 'mountDefaultUserResetPasswordRoute') {
        hasMountHelper = true
        replacedHelpers.add(helperName)
        const line = emitRoute(routerArg, userArgText, 'resetPassword', {
          method: 'post',
          path: '/users/reset-password',
          middlewares: ['rateLimitAuth'],
        })
        edits.push({ start: stmt.getStart(sf), end: stmt.getEnd(), text: line })
      } else if (helperName === 'mountDefaultUserCrudRoutes') {
        hasMountHelper = true
        replacedHelpers.add(helperName)
        const isIdent = ts.isIdentifier(userArgNode)
        const uIdent = isIdent
          ? userArgText
          : crudBindingIndex++ === 0
            ? 'contractUserHandlers'
            : `contractUserHandlers${crudBindingIndex}`
        const lines = [
          ...(!isIdent ? [`const ${uIdent} = ${userArgText}`] : []),
          emitRoute(routerArg, uIdent, 'readSelf', {
            method: 'get',
            path: '/users/me',
            middlewares: ['auth'],
          }),
          `${routerArg}.get('/users/:id', ${uIdent}.authSelf, ${uIdent}.read)`,
          emitRoute(routerArg, uIdent, 'update', {
            method: 'patch',
            path: '/users/:id',
            middlewares: ['authSelf'],
          }),
          `${routerArg}.delete('/users/:id', ${uIdent}.authSelf, ${uIdent}.del)`,
        ]
        edits.push({ start: stmt.getStart(sf), end: stmt.getEnd(), text: lines.join('\n') })
      } else if (helperName === 'mountDefaultUserSecurityRoutes') {
        hasMountHelper = true
        replacedHelpers.add(helperName)
        const lines = [
          emitRoute(routerArg, userArgText, 'updatePassword', {
            method: 'patch',
            path: '/users/:id/password',
            middlewares: ['authSelf'],
          }),
          `${routerArg}.post('/users/:id/verify-two-factor', ${userArgText}.authSelf, ${userArgText}.rateLimitTwoFactor, ${userArgText}.verifyTwoFactor)`,
        ]
        edits.push({ start: stmt.getStart(sf), end: stmt.getEnd(), text: lines.join('\n') })
      }
    }
  }

  // 3. Remove now-unused replaced `mountDefaultUser*` imports from `@molecule/api-bonds-default-express`.
  if (replacedHelpers.size > 0) {
    for (const stmt of sf.statements) {
      if (
        !ts.isImportDeclaration(stmt) ||
        !ts.isStringLiteral(stmt.moduleSpecifier) ||
        stmt.moduleSpecifier.text !== '@molecule/api-bonds-default-express' ||
        !stmt.importClause?.namedBindings ||
        !ts.isNamedImports(stmt.importClause.namedBindings)
      ) {
        continue
      }
      const remaining = stmt.importClause.namedBindings.elements.filter(
        (el) => !replacedHelpers.has(el.name.text),
      )
      if (remaining.length === stmt.importClause.namedBindings.elements.length) continue
      if (remaining.length === 0) {
        edits.push({ start: stmt.getStart(sf), end: stmt.getEnd(), text: '' })
      } else {
        const specText = remaining.map((el) => el.getText(sf)).join(', ')
        edits.push({
          start: stmt.importClause.namedBindings.getStart(sf),
          end: stmt.importClause.namedBindings.getEnd(),
          text: `{ ${specText} }`,
        })
      }
    }
  }

  // 4. Fallback for templates with direct `router.<verb>(..., User.<handler>)` mounts (e.g. auction-platform).
  if (!hasMountHelper) {
    for (const stmt of sf.statements) {
      if (!ts.isExpressionStatement(stmt) || !ts.isCallExpression(stmt.expression)) continue
      const call = stmt.expression
      if (
        !ts.isPropertyAccessExpression(call.expression) ||
        !ts.isIdentifier(call.expression.expression) ||
        call.arguments.length < 2
      ) {
        continue
      }
      const method = call.expression.name.text
      if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue
      const lastArg = call.arguments.at(-1)!
      if (
        !ts.isPropertyAccessExpression(lastArg) ||
        !ts.isIdentifier(lastArg.expression) ||
        !/^User$/i.test(lastArg.expression.text)
      ) {
        continue
      }
      directRouterIdent = call.expression.expression.text
      directUserIdent = lastArg.expression.text
      const handler = lastArg.name.text
      if (handler === 'read' && firstUserReadRouteStart === null) {
        firstUserReadRouteStart = stmt.getStart(sf)
      }
      const replacement = routeByHandler.get(handler)
      if (!replacement) continue
      handledDirectHandlers.add(handler)
      const middleArgs = call.arguments.slice(1, -1).map((arg) => {
        const text = arg.getText(sf)
        if (!replacement.path.includes(':id') && text === `${directUserIdent}.authSelf`) {
          return `${directUserIdent}.auth`
        }
        return text
      })
      const renderedArgs = [quote(replacement.path), ...middleArgs, lastArg.getText(sf)]
      edits.push({
        start: stmt.getStart(sf),
        end: stmt.getEnd(),
        text: `${directRouterIdent}.${replacement.method}(${renderedArgs.join(', ')})`,
      })
    }
    const missingDirect = [...routeByHandler.keys()].filter((h) => !handledDirectHandlers.has(h))
    const missingReadSelf = missingDirect.filter((h) => h === 'readSelf')
    const missingOther = missingDirect.filter((h) => h !== 'readSelf')
    if (missingReadSelf.length > 0 && firstUserReadRouteStart !== null) {
      const line = emitRoute(directRouterIdent, directUserIdent, 'readSelf', {
        method: 'get',
        path: '/users/me',
        middlewares: ['auth'],
      })
      edits.push({
        start: firstUserReadRouteStart,
        end: firstUserReadRouteStart,
        text: `${line}\n\n`,
      })
    }
    const appendHandlers =
      firstUserReadRouteStart === null ? [...missingReadSelf, ...missingOther] : missingOther
    if (appendHandlers.length > 0) {
      const lines = appendHandlers.map((h) =>
        emitRoute(directRouterIdent, directUserIdent, h, routeByHandler.get(h)!),
      )
      edits.push({
        start: routerSource.length,
        end: routerSource.length,
        text: `\n${lines.join('\n')}\n`,
      })
    }
  }

  if (edits.length === 0) return routerSource
  let out = routerSource
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end)
  }
  return out
}

// ---------------------------------------------------------------------------
// OpenAPI 3.1 input
// ---------------------------------------------------------------------------

type JsonObject = Record<string, unknown>

const object = (value: unknown): JsonObject | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : undefined

const ROLE_BY_OPERATION: Record<string, AuthRole> = {
  login: 'login',
  signin: 'login',
  createsession: 'login',
  logout: 'logout',
  signout: 'logout',
  destroysession: 'logout',
  register: 'register',
  signup: 'register',
  createuser: 'register',
  currentuser: 'currentUser',
  getcurrentuser: 'currentUser',
  readself: 'currentUser',
  getsession: 'currentUser',
  updateprofile: 'profile',
  updatecurrentuser: 'profile',
  updateuser: 'profile',
  forgotpassword: 'forgotPassword',
  requestpasswordreset: 'forgotPassword',
  resetpassword: 'resetPassword',
  confirmpasswordreset: 'resetPassword',
  changepassword: 'changePassword',
  updatepassword: 'changePassword',
}

function roleOf(operation: JsonObject): AuthRole | undefined {
  const extension = operation['x-molecule-auth']
  const explicit = typeof extension === 'string' ? extension : object(extension)?.role
  const operationId = typeof operation.operationId === 'string' ? operation.operationId : ''
  const key = String(explicit ?? operationId)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
  return ROLE_BY_OPERATION[key]
}

function dereference(schema: unknown, document: JsonObject): JsonObject | undefined {
  const value = object(schema)
  const ref = value?.$ref
  if (typeof ref !== 'string') return value
  if (!ref.startsWith('#/'))
    throw new Error(`OpenAPI auth schemas must use local $refs; got ${ref}`)
  const target = ref
    .slice(2)
    .split('/')
    .reduce<unknown>(
      (current, part) => object(current)?.[part.replace(/~1/g, '/').replace(/~0/g, '~')],
      document,
    )
  return object(target)
}

function jsonSchema(container: unknown, document: JsonObject): JsonObject | undefined {
  const content = object(object(container)?.content)
  const entry = Object.entries(content ?? {}).find(
    ([media]) => media === 'application/json' || media.endsWith('+json'),
  )
  return dereference(object(entry?.[1])?.schema, document)
}

function requestSchema(operation: JsonObject, document: JsonObject): JsonObject | undefined {
  return jsonSchema(operation.requestBody, document)
}

function responseSchema(operation: JsonObject, document: JsonObject): JsonObject | undefined {
  const responses = object(operation.responses) ?? {}
  const key = Object.keys(responses)
    .filter((status) => /^2\d\d$/.test(status))
    .sort()[0]
  if (!key) throw new Error('An OpenAPI auth operation needs a 2xx JSON response')
  return jsonSchema(responses[key], document)
}

function requestEnvelope(operation: JsonObject, document: JsonObject): string | undefined {
  const schema = requestSchema(operation, document)
  const properties = object(schema?.properties) ?? {}
  if (properties.email && properties.password) return undefined
  const nested = Object.entries(properties).find(([, value]) => {
    const fields = object(dereference(value, document)?.properties) ?? {}
    return Boolean(fields.email && fields.password)
  })
  if (!nested) throw new Error('OpenAPI login/registration must declare email and password fields')
  return nested[0]
}

function profileRequestEnvelope(operation: JsonObject, document: JsonObject): string | undefined {
  const properties = object(requestSchema(operation, document)?.properties) ?? {}
  const entries = Object.entries(properties)
  if (entries.length === 1) {
    const [key, value] = entries[0]!
    if (dereference(value, document)?.type === 'object') return key
  }
  return undefined
}

function responseAdapter(
  operation: JsonObject,
  document: JsonObject,
  tokenless = false,
): AuthResponseAdapter | undefined {
  const properties = object(responseSchema(operation, document)?.properties) ?? {}
  const names = Object.keys(properties)
  const token = [
    'accessToken',
    'token',
    'jwt',
    'sessionToken',
    ...names.filter((name) => /token$/i.test(name) && !/refresh/i.test(name)),
  ].find((name) => names.includes(name))
  const refresh = names.find((name) => /^refreshToken$/i.test(name))
  if (token && object(dereference(properties.user, document)?.properties)) {
    return token === 'accessToken'
      ? undefined
      : { userField: 'user', accessTokenField: token, refreshTokenField: refresh }
  }
  if (tokenless && object(dereference(properties.user, document)?.properties)) {
    return { userField: 'user' }
  }
  const nested = Object.entries(properties).find(([, value]) => {
    const fields = object(dereference(value, document)?.properties) ?? {}
    return (
      Object.keys(fields).some((name) => /token$/i.test(name) && !/refresh/i.test(name)) ||
      (tokenless && Boolean(fields.id))
    )
  })
  if (!nested)
    throw new Error('Could not locate the access token and user in the OpenAPI login response')
  const fields = object(dereference(nested[1], document)?.properties) ?? {}
  const nestedNames = Object.keys(fields)
  if (!nestedNames.includes('id')) {
    throw new Error(
      'The generated auth mapper requires an id on the OpenAPI user; type a custom profile in the app otherwise',
    )
  }
  const nestedToken = ['accessToken', 'token', 'jwt', 'sessionToken', ...nestedNames].find(
    (name) => nestedNames.includes(name) && /token$/i.test(name) && !/refresh/i.test(name),
  )
  if (!nestedToken && !tokenless)
    throw new Error('Could not locate the access token in the OpenAPI user envelope')
  return {
    envelope: nested[0],
    accessTokenField: nestedToken,
    refreshTokenField: nestedNames.find((name) => /^refreshToken$/i.test(name)),
  }
}

function securityScheme(
  document: JsonObject,
  operations: JsonObject[],
): { scheme: string; tokenKey?: string; cookie?: boolean } {
  const extension = object(document['x-molecule-auth'])
  const tokenKey = extension?.tokenKey
  if (tokenKey !== undefined && (typeof tokenKey !== 'string' || !tokenKey)) {
    throw new Error('x-molecule-auth.tokenKey must be a nonempty string')
  }
  const components = object(object(document.components)?.securitySchemes) ?? {}
  const requirements = [
    ...operations.flatMap((operation) => {
      const security = operation.security ?? document.security
      return Array.isArray(security) ? security : []
    }),
    ...(Array.isArray(document.security) ? document.security : []),
  ]
  const names = requirements.flatMap((requirement) => Object.keys(object(requirement) ?? {}))
  const name =
    names[0] ?? (Object.keys(components).length === 1 ? Object.keys(components)[0] : undefined)
  if (!name)
    throw new Error('OpenAPI auth needs one HTTP security scheme or a security requirement')
  const scheme = object(components[name])
  if (scheme?.type === 'apiKey' && scheme.in === 'cookie') {
    return { scheme: 'Bearer', cookie: true }
  }
  if (scheme?.type !== 'http' || typeof scheme.scheme !== 'string') {
    throw new Error(`OpenAPI security scheme ${name} must be an HTTP scheme or cookie apiKey`)
  }
  return {
    scheme: scheme.scheme.toLowerCase() === 'bearer' ? 'Bearer' : scheme.scheme,
    ...(typeof tokenKey === 'string' ? { tokenKey } : {}),
  }
}

/** Normalize an OpenAPI 3.1 document into the app's serializable auth contract. */
export function authContractFromOpenApi(value: unknown): AuthContract {
  const document = object(value)
  if (!document || typeof document.openapi !== 'string' || !document.openapi.startsWith('3.1.')) {
    throw new Error('The API auth contract must be an OpenAPI 3.1 JSON document')
  }
  const routes: Route[] = []
  const operations = new Map<AuthRole, JsonObject>()
  for (const [rawPath, itemValue] of Object.entries(object(document.paths) ?? {})) {
    const item = object(itemValue) ?? {}
    for (const [method, operationValue] of Object.entries(item)) {
      const operation = object(operationValue)
      if (!operation) continue
      const role = roleOf(operation)
      if (!role) continue
      if (operations.has(role)) throw new Error(`OpenAPI declares more than one ${role} operation`)
      operations.set(role, operation)
      routes.push({
        handler: HANDLERS[role],
        method: method as InferredRoute['method'],
        path: rawPath.replace(/\{([^}]+)\}/g, ':$1'),
      })
    }
  }
  for (const role of Object.keys(HANDLERS) as AuthRole[]) {
    if (role !== 'logout' && !operations.has(role))
      throw new Error(`OpenAPI is missing the ${role} auth operation`)
  }
  const ordered = [...operations.values()]
  const security = securityScheme(document, ordered)
  const login = operations.get('login')!
  const register = operations.get('register')!
  const profile = operations.get('profile')!
  const response = responseAdapter(login, document, security.cookie === true)
  return {
    ...security,
    routes,
    origin: 'openapi',
    requestEnvelopes: {
      login: requestEnvelope(login, document),
      register: requestEnvelope(register, document),
      profile: profileRequestEnvelope(profile, document),
    },
    ...(response ? { response } : {}),
  }
}

/** Read and normalize a user-supplied OpenAPI 3.1 JSON document. */
export async function readOpenApiAuthContract(path: string): Promise<AuthContract> {
  let source: string
  try {
    source = await readFile(path, 'utf8')
  } catch (error) {
    throw new Error(`Could not read API auth contract ${path}: ${(error as Error).message}`, {
      cause: error,
    })
  }
  try {
    return authContractFromOpenApi(JSON.parse(source))
  } catch (error) {
    throw new Error(`Invalid API auth contract ${path}: ${(error as Error).message}`, {
      cause: error,
    })
  }
}
