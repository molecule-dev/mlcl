/**
 * molecule.dev platform API client — the CLI's authenticated window onto the
 * IDE's own routes (projects, deployments, env). Token-based: `mlcl login`
 * stores a JWT at ~/.mlcl/credentials.json (0600); every call here attaches
 * it as the session bearer. Override the target with MOLECULE_API_URL
 * (default: the production API) — tests point it at a local mock.
 */
import { readFileSync } from 'node:fs'

import { recoverSession } from './platform-login.js'
import { apiBaseUrl, PlatformApiError, sessionRejected, sessionToken } from './platform-session.js'

export * from './platform-session.js'

/** The "try again" hint for a 429/503: the `Retry-After` seconds, or a minute for `service.busy`. */
function retryHint(retryAfterSeconds: number | undefined, errorKey: string | undefined): string {
  if (retryAfterSeconds !== undefined) {
    return ` Try again in ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'}.`
  }
  return errorKey === 'service.busy' ? ' Try again in a minute.' : ''
}

/** Retry only the request refused for invalid credentials. Commands can make
 * earlier successful writes (e.g. creating a deploy before following its logs). */
export async function platformFetch(
  path: string,
  init: RequestInit,
  timeoutMs: number,
  explicitToken?: string,
): Promise<Response> {
  const send = async (token?: string): Promise<Response> => {
    const headers = new Headers(init.headers)
    if (token) headers.set('authorization', `Bearer ${token}`)
    try {
      return await fetch(`${apiBaseUrl()}${path}`, {
        ...init,
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (error) {
      const name = (error as Error)?.name
      if (name === 'TimeoutError' || name === 'AbortError') throw error
      throw new Error(
        `Cannot reach ${apiBaseUrl()}. Check your network connection, or MOLECULE_API_URL if you set it.`,
        { cause: error },
      )
    }
  }

  const token = explicitToken ?? sessionToken()
  const response = await send(token)
  if (response.status !== 401 || explicitToken !== undefined || !token) return response
  // A route may reject another credential (e.g. an account password).
  // Preserve its error if the session itself still works.
  if (path !== '/users/me' && !(await sessionRejected(token))) return response
  await response.body?.cancel()
  return send(await recoverSession(token))
}

async function request<T>(
  path: string,
  init: { method?: string; body?: unknown; token?: string; timeoutMs?: number } = {},
): Promise<T> {
  const response = await platformFetch(
    path,
    {
      method: init.method ?? 'GET',
      headers: init.body !== undefined ? { 'content-type': 'application/json' } : {},
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    },
    init.timeoutMs ?? 30_000,
    init.token,
  )
  return readResponse<T>(response)
}

/**
 * Parse a platform response, throwing a {@link PlatformApiError} that carries the server's own
 * `error` text and `errorKey` (plus Retry-After) for a non-2xx status. Every call reads its
 * response here, so a refusal says why ("File upload is not available here — connect a
 * repository instead.") rather than only its status code.
 *
 * @param response - The fetch response.
 * @returns The parsed JSON body (null when empty).
 */
async function readResponse<T>(response: Response): Promise<T> {
  const text = await response.text()
  const header = Number(response.headers.get('retry-after'))
  const retryAfter = Number.isFinite(header) && header > 0 ? Math.ceil(header) : undefined
  let data: unknown
  try {
    data = text ? JSON.parse(text) : null
  } catch (_error) {
    // A proxy error page (Fly 502/503/504) is not JSON: report the status, not a SyntaxError.
    if (!response.ok) {
      throw new PlatformApiError(
        response.status,
        `molecule.dev returned ${response.status} (not JSON).${retryHint(retryAfter, undefined)}`,
        undefined,
        retryAfter,
      )
    }
    throw new PlatformApiError(
      response.status,
      'molecule.dev returned a response that is not JSON.',
    )
  }
  if (!response.ok) {
    const body = data as { error?: string; errorKey?: string } | null
    const message = body?.error ?? `API responded ${response.status}`
    throw new PlatformApiError(
      response.status,
      `${message.replace(/\s+$/, '')}${retryHint(retryAfter, body?.errorKey)}`,
      body?.errorKey,
      retryAfter,
    )
  }
  return data as T
}

/** GET /users/me — verifies the token and returns the account. */
export async function whoami(
  token?: string,
): Promise<{ id: string; email?: string; name?: string }> {
  const raw = await request<{
    props?: { id?: string; email?: string; name?: string }
    id?: string
    email?: string
    name?: string
  }>('/users/me', { token })
  // The platform wraps user payloads as { props: { ... } }.
  return {
    id: raw.props?.id ?? raw.id ?? 'unknown',
    email: raw.props?.email ?? raw.email,
    name: raw.props?.name ?? raw.name,
  }
}

export interface PlatformProject {
  id: string
  name: string
  slug?: string
  role?: string
  previewUrl?: string
  liveUrl?: string
  updatedAt?: string
}

/** GET /projects — owned + team projects with the caller's role. */
export function listProjects(token?: string): Promise<PlatformProject[]> {
  return request('/projects', { token })
}

export type PlatformEnvScope = 'all' | 'dev' | 'staging' | 'prod' | (string & {})

const ENV_NAME_RE = /^[a-z][a-z0-9-]{0,31}$/
const FORBIDDEN_ENV_NAMES = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'valueof',
])

/** Whether `value` is a valid environment scope name (`all`, `dev`, `staging`, `prod`, or custom lowercase label). */
export function isValidEnvironmentName(value: string): boolean {
  if (!ENV_NAME_RE.test(value)) return false
  if (value.endsWith('-')) return false
  if (FORBIDDEN_ENV_NAMES.has(value)) return false
  return true
}

/** Whether `value` is a valid runtime environment (`dev`, `staging`, `prod`, or custom — not `all`). */
export function isValidRuntimeEnvironment(value: string): boolean {
  return isValidEnvironmentName(value) && value !== 'all'
}

/** Whether `value` is a valid deploy environment (`prod`, `staging`, or custom — not `all` or `dev`). */
export function isValidDeployEnvironment(value: string): boolean {
  return isValidEnvironmentName(value) && value !== 'all' && value !== 'dev'
}

export interface PlatformEnvVar {
  key: string
  value?: string
  scope?: PlatformEnvScope
  masked?: boolean
}

function parseProjectEnvPayload(
  raw: unknown,
  defaultScope: PlatformEnvScope,
  defaultMasked: boolean,
): PlatformEnvVar[] {
  const payload = raw as {
    envVars?: Record<string, string | { value?: string; masked?: boolean; scope?: string }>
    environment?: PlatformEnvScope
  }
  const scope = payload?.environment ?? defaultScope
  return Object.entries(payload?.envVars ?? {}).map(([key, v]) => {
    if (typeof v === 'string') {
      return { key, value: v, masked: defaultMasked, scope }
    }
    return {
      key,
      value: v?.value,
      masked: v?.masked ?? defaultMasked,
      scope: (v?.scope as PlatformEnvScope | undefined) ?? scope,
    }
  })
}

/**
 * GET /projects/:id/env (or /env/raw when `raw: true`, falling back cleanly to
 * the masked route on 403 for non-admin editors).
 */
export async function getProjectEnv(
  projectId: string,
  token?: string,
  options: { environment?: PlatformEnvScope; raw?: boolean } = {},
): Promise<PlatformEnvVar[]> {
  const scope = options.environment ?? 'all'
  const query = options.environment ? `?environment=${encodeURIComponent(options.environment)}` : ''
  if (options.raw) {
    try {
      const data = await request<unknown>(`/projects/${projectId}/env/raw${query}`, { token })
      return parseProjectEnvPayload(data, scope, false)
    } catch (error) {
      // Non-admin editors receive 403 on /env/raw — degrade to masked /env so
      // `env pull` can still report which keys exist and were skipped.
      if (!(error instanceof PlatformApiError) || error.status !== 403) throw error
    }
  }
  const data = await request<unknown>(`/projects/${projectId}/env${query}`, { token })
  return parseProjectEnvPayload(data, scope, true)
}

/**
 * PUT /projects/:id/env — upsert values (same `{ envVars, environment }` route
 * the IDE editor saves through).
 */
export function putProjectEnv(
  projectId: string,
  values: Record<string, string>,
  token?: string,
  options: { environment?: PlatformEnvScope } = {},
): Promise<unknown> {
  const body: { envVars: Record<string, string>; environment?: PlatformEnvScope } = {
    envVars: values,
  }
  if (options.environment) body.environment = options.environment
  return request(`/projects/${projectId}/env`, { method: 'PUT', body, token })
}

export interface PlatformDeployment {
  id: string
  status: string
  environment?: string
  createdAt?: string
  /** The deployment's public address, set by the platform once it is ready. */
  url?: string | null
  /** @deprecated Older platform builds; read `url` first. */
  liveUrl?: string
}

/** POST /projects/:id/deployments — trigger a production/staging deploy (builds in the sandbox, launches the runtime container). */
export function createDeployment(
  projectId: string,
  token?: string,
  options: { hosting?: 'auto' | 'static' | 'machine'; environment?: string } = {},
): Promise<PlatformDeployment> {
  const body: { hosting?: 'auto' | 'static' | 'machine'; environment?: string } = {}
  if (options.hosting !== undefined) body.hosting = options.hosting
  if (options.environment !== undefined) body.environment = options.environment
  // The platform wraps the row in `{ data }`; older builds returned it bare.
  return request<{ data?: PlatformDeployment } & PlatformDeployment>(
    `/projects/${projectId}/deployments`,
    { method: 'POST', body, token },
  ).then((r) => r.data ?? r)
}

/** GET /projects/:id/deployments/:depId — poll a deploy (buildLog included for editor+). */
export function getDeployment(
  projectId: string,
  deploymentId: string,
  token?: string,
): Promise<PlatformDeployment & { buildLog?: string }> {
  return request<{ data?: PlatformDeployment & { buildLog?: string } } & PlatformDeployment>(
    `/projects/${projectId}/deployments/${deploymentId}`,
    { token },
  ).then((r) => r.data ?? r)
}

export interface PlatformDevice {
  id: string
  name?: string
  createdAt?: string
  updatedAt?: string
  /** True when this row is the session the list was requested from. */
  current?: boolean
  props?: Omit<PlatformDevice, 'props'>
}

/** GET /devices — the caller's device rows (list marks the current session's row). */
export async function listDevices(token?: string): Promise<PlatformDevice[]> {
  const raw = await request<unknown>('/devices', { token })
  const rows = Array.isArray(raw) ? raw : ((raw as { devices?: unknown[] })?.devices ?? [])
  return rows.map((row) => {
    const r = row as PlatformDevice & { props?: Omit<PlatformDevice, 'props'> }
    return r.props ? { ...r.props, current: r.current } : r
  })
}

/** PATCH /devices/:id — rename a device. */
export function renameDevice(deviceId: string, name: string, token?: string): Promise<unknown> {
  return request(`/devices/${deviceId}`, { method: 'PATCH', body: { name }, token })
}

/** DELETE /devices/:id — revoke a device (kills every session bound to it, incl. CLI tokens). */
export function revokeDevice(deviceId: string, token?: string): Promise<unknown> {
  return request(`/devices/${deviceId}`, { method: 'DELETE', token })
}

/** A personal API token as the platform lists it. The token value itself is never listed. */
export interface PlatformApiToken {
  id: string
  name: string
  createdAt: string
  expiresAt: string
  /** Null until the token is first used. */
  lastUsedAt: string | null
}

/** The create response: the listed fields plus the token value, which is returned this once. */
export interface CreatedApiToken extends PlatformApiToken {
  token: string
}

/** Copy only the listed fields, so a token value can never travel through a list result. */
function apiTokenRow(row: PlatformApiToken): PlatformApiToken {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    lastUsedAt: row.lastUsedAt ?? null,
  }
}

/** GET /account/api-tokens — the caller's personal API tokens. */
export async function listApiTokens(token?: string): Promise<PlatformApiToken[]> {
  const raw = await request<{ data?: PlatformApiToken[] }>('/account/api-tokens', { token })
  return (raw?.data ?? []).map(apiTokenRow)
}

/** POST /account/api-tokens — mint a named token; the response carries the token value once. */
export async function createApiToken(
  input: { name: string; expiresInDays?: number },
  token?: string,
): Promise<CreatedApiToken> {
  const raw = await request<{ data: CreatedApiToken }>('/account/api-tokens', {
    method: 'POST',
    body: input,
    token,
  })
  return raw.data
}

/** DELETE /account/api-tokens/:id — revoke a token; it stops authenticating. */
export async function revokeApiToken(id: string, token?: string): Promise<{ revoked: boolean }> {
  const raw = await request<{ data?: { revoked?: boolean } }>(
    `/account/api-tokens/${encodeURIComponent(id)}`,
    { method: 'DELETE', token },
  )
  return { revoked: raw?.data?.revoked === true }
}

/** Decode the LOCAL token's deviceId claim (no network) — which row is this machine. */
export function localDeviceId(): string | null {
  const token = sessionToken()
  if (!token) return null
  const part = token.split('.')[1]
  if (!part) return null
  try {
    const payload = JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as {
      deviceId?: string
    }
    return payload.deviceId ?? null
  } catch (_error) {
    // A malformed local token just means we cannot identify the current
    // device offline — the network calls will surface the real problem.
    return null
  }
}

/** Platform list endpoints wrap rows in various envelopes — unwrap any of them. */
function unwrapRows<T>(raw: unknown, ...keys: string[]): T[] {
  if (Array.isArray(raw)) return raw as T[]
  const obj = raw as Record<string, unknown>
  if (obj && typeof obj === 'object') {
    for (const key of keys) {
      if (Array.isArray(obj[key])) return obj[key] as T[]
    }
    if (Array.isArray(obj.data)) return obj.data as T[]
  }
  return []
}

// ── Sandbox ──────────────────────────────────────────────────────────────────

export interface SandboxStatus {
  status?: string
  previewUrl?: string
  [k: string]: unknown
}

/**
 * How long the CLI waits for `sandbox start` / `sandbox restart`. Unlike a
 * read or a stop, the platform answers these two only once the sandbox has
 * booted, and it gives one boot up to `SANDBOX_START_DEADLINE_MS` of work
 * (5 minutes by default on the server). The generic 30 s request budget
 * aborted valid cold boots while they were still running. Twice the server's
 * own deadline lets the platform's answer — or its own deadline error — arrive
 * before the client gives up, while keeping the wait bounded.
 */
export const SANDBOX_LIFECYCLE_TIMEOUT_MS = 10 * 60_000

export function sandboxAction(
  projectId: string,
  action: 'start' | 'stop' | 'restart',
  token?: string,
): Promise<SandboxStatus> {
  return request(`/projects/${projectId}/sandbox/${action}`, {
    method: 'POST',
    body: {},
    token,
    // Only the booting actions hold the request open; a stop answers at once
    // and keeps the short default budget.
    ...(action === 'stop' ? {} : { timeoutMs: SANDBOX_LIFECYCLE_TIMEOUT_MS }),
  })
}

export function getSandboxStatus(projectId: string, token?: string): Promise<SandboxStatus> {
  return request(`/projects/${projectId}/sandbox/status`, { token })
}

export function sandboxExec(
  projectId: string,
  command: string,
  token?: string,
): Promise<{ stdout?: string; stderr?: string; exitCode?: number }> {
  return request(`/projects/${projectId}/sandbox/exec`, {
    method: 'POST',
    body: { command },
    token,
  })
}

export function getProjectApiRoutes(
  projectId: string,
  token?: string,
): Promise<{
  source: 'openapi' | 'routes' | 'default'
  specPath?: string
  title?: string
  version?: string
  endpoints: Array<{
    method: string
    path: string
    summary?: string
    tag?: string
    sampleBody?: string
  }>
}> {
  return request(`/projects/${projectId}/ops/routes`, { token })
}

export function sendProjectApiRequest(
  projectId: string,
  input: {
    method?: string
    path: string
    query?: Record<string, string>
    headers?: Record<string, string>
    body?: string
    port?: number
    mirror?: boolean
  },
  token?: string,
): Promise<{
  ok: boolean
  status: number
  statusText: string
  durationMs: number
  headers: Record<string, string>
  body: string
  truncated: boolean
  url: string
  error?: string
}> {
  return request(`/projects/${projectId}/ops/request`, {
    method: 'POST',
    body: input,
    token,
  })
}

// ── Snapshots ────────────────────────────────────────────────────────────────

export interface Snapshot {
  id: string
  createdAt?: string
  label?: string
}

export async function listSnapshots(projectId: string, token?: string): Promise<Snapshot[]> {
  return unwrapRows<Snapshot>(await request<unknown>(`/projects/${projectId}/snapshots`, { token }))
}

export function createSnapshot(projectId: string, token?: string): Promise<Snapshot> {
  return request(`/projects/${projectId}/snapshots`, { method: 'POST', body: {}, token })
}

export function restoreSnapshot(
  projectId: string,
  snapshotId: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/snapshots/${snapshotId}/restore`, {
    method: 'POST',
    body: {},
    token,
  })
}

export function deleteSnapshot(
  projectId: string,
  snapshotId: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/snapshots/${snapshotId}`, { method: 'DELETE', token })
}

// ── Git (platform-mediated push/pull) ────────────────────────────────────────

export function gitPush(projectId: string, token?: string): Promise<unknown> {
  return request(`/projects/${projectId}/git-push`, { method: 'POST', body: {}, token })
}

export function gitPull(projectId: string, token?: string): Promise<unknown> {
  return request(`/projects/${projectId}/git-pull`, { method: 'POST', body: {}, token })
}

// ── Deployments (list/detail/cancel) + CI workflows ──────────────────────────

export async function listDeployments(
  projectId: string,
  token?: string,
  options: { environment?: string } = {},
): Promise<PlatformDeployment[]> {
  const query = options.environment ? `?environment=${encodeURIComponent(options.environment)}` : ''
  return unwrapRows<PlatformDeployment>(
    await request<unknown>(`/projects/${projectId}/deployments${query}`, { token }),
  )
}

export function cancelDeployment(
  projectId: string,
  deploymentId: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/deployments/${deploymentId}`, { method: 'DELETE', token })
}

export function getWorkflowYaml(
  projectId: string,
  platform: 'github' | 'gitlab',
  token?: string,
): Promise<string> {
  return request<string>(`/projects/${projectId}/workflows/${platform}`, { token })
}

export function applyWorkflow(
  projectId: string,
  platform: 'github' | 'gitlab',
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/workflows/${platform}/apply`, {
    method: 'POST',
    body: {},
    token,
  })
}

// ── Domains ──────────────────────────────────────────────────────────────────

export interface CustomDomain {
  id: string
  domain: string
  environment?: string
  verified?: boolean
  status?: string
}

export async function listDomains(projectId: string, token?: string): Promise<CustomDomain[]> {
  return unwrapRows<CustomDomain>(
    await request<unknown>(`/projects/${projectId}/domains`, { token }),
    'domains',
  )
}

export async function addDomain(
  projectId: string,
  domain: string,
  token?: string,
  options: { environment?: string } = {},
): Promise<CustomDomain> {
  const body: { domain: string; environment?: string } = { domain }
  if (options.environment) body.environment = options.environment
  const raw = await request<{ domain?: CustomDomain | string } & Partial<CustomDomain>>(
    `/projects/${projectId}/domains`,
    { method: 'POST', body, token },
  )
  if (raw && typeof raw.domain === 'object' && raw.domain !== null) {
    return raw.domain as CustomDomain
  }
  return raw as CustomDomain
}

export function verifyDomain(
  projectId: string,
  domainId: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/domains/${domainId}/verify`, {
    method: 'POST',
    body: {},
    token,
  })
}

export function removeDomain(
  projectId: string,
  domainId: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/domains/${domainId}`, { method: 'DELETE', token })
}

// ── API keys ─────────────────────────────────────────────────────────────────

export interface ProjectApiKey {
  id: string
  name?: string
  /** Masked display form, e.g. `mk_…a1b2`. */
  masked?: string
  /** The plaintext key — present ONLY in the mint response, exactly once. */
  token?: string
  scopes?: string[]
  createdAt?: string
}

export async function listApiKeys(projectId: string, token?: string): Promise<ProjectApiKey[]> {
  return unwrapRows<ProjectApiKey>(
    await request<unknown>(`/projects/${projectId}/api-keys`, { token }),
    'apiKeys',
  )
}

export function createApiKey(
  projectId: string,
  name: string,
  token?: string,
): Promise<ProjectApiKey> {
  return request(`/projects/${projectId}/api-keys`, { method: 'POST', body: { name }, token })
}

export function revokeApiKey(projectId: string, keyId: string, token?: string): Promise<unknown> {
  return request(`/projects/${projectId}/api-keys/${keyId}`, { method: 'DELETE', token })
}

// ── Team ─────────────────────────────────────────────────────────────────────

export interface TeamMember {
  userId: string
  email?: string
  role: string
}
export interface TeamInvite {
  id: string
  email?: string
  role: string
}

export async function listTeam(
  projectId: string,
  token?: string,
): Promise<{ members?: TeamMember[]; invites?: TeamInvite[] }> {
  const raw = (await request<unknown>(`/projects/${projectId}/team`, { token })) as {
    data?: { members?: TeamMember[]; invites?: TeamInvite[] }
    members?: TeamMember[]
    invites?: TeamInvite[]
  }
  return raw.data ?? { members: raw.members, invites: raw.invites }
}

export function inviteMember(
  projectId: string,
  email: string,
  role: string,
  token?: string,
): Promise<TeamInvite> {
  return request(`/projects/${projectId}/team/invite`, {
    method: 'POST',
    body: { email, role },
    token,
  })
}

export function revokeInvite(
  projectId: string,
  inviteId: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/team/invites/${inviteId}`, { method: 'DELETE', token })
}

export function setMemberRole(
  projectId: string,
  memberId: string,
  role: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/team/${memberId}`, {
    method: 'PATCH',
    body: { role },
    token,
  })
}

export function removeMember(
  projectId: string,
  memberId: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/team/${memberId}`, { method: 'DELETE', token })
}

// ── Shares ───────────────────────────────────────────────────────────────────

export interface ShareLink {
  id: string
  slug: string
  url?: string
  createdAt?: string
}

export async function listShares(projectId: string, token?: string): Promise<ShareLink[]> {
  return unwrapRows<ShareLink>(await request<unknown>(`/projects/${projectId}/shares`, { token }))
}

export function createShare(projectId: string, token?: string): Promise<ShareLink> {
  return request(`/projects/${projectId}/shares`, { method: 'POST', body: {}, token })
}

export function removeShare(projectId: string, shareId: string, token?: string): Promise<unknown> {
  return request(`/projects/${projectId}/shares/${shareId}`, { method: 'DELETE', token })
}

// ── Builds ───────────────────────────────────────────────────────────────────

export interface ProjectBuild {
  id: string
  status: string
  platform?: string
  createdAt?: string
}

export function startBuild(
  projectId: string,
  platform: 'mobile' | 'desktop',
  token?: string,
): Promise<ProjectBuild> {
  return request(`/projects/${projectId}/builds/${platform}`, { method: 'POST', body: {}, token })
}

export async function listBuilds(projectId: string, token?: string): Promise<ProjectBuild[]> {
  return unwrapRows<ProjectBuild>(
    await request<unknown>(`/projects/${projectId}/builds`, { token }),
  )
}

export function getBuild(
  projectId: string,
  buildId: string,
  token?: string,
): Promise<ProjectBuild> {
  return request(`/projects/${projectId}/builds/${buildId}`, { token })
}

// ── Usage ────────────────────────────────────────────────────────────────────

export function getUsage(
  scope: 'account' | 'project',
  projectId: string | undefined,
  token?: string,
): Promise<unknown> {
  return request(
    scope === 'project' && projectId ? `/projects/${projectId}/usage` : '/account/usage',
    { token },
  )
}

export async function getTiers(token?: string): Promise<unknown[]> {
  return unwrapRows<unknown>(
    await request<unknown>('/tiers', { token: token ?? sessionToken() ?? '' }),
    'data',
  )
}

// ── DB backups + export ──────────────────────────────────────────────────────

export interface DbBackup {
  id: string
  createdAt?: string
  status?: string
}

export async function listBackups(projectId: string, token?: string): Promise<DbBackup[]> {
  return unwrapRows<DbBackup>(
    await request<unknown>(`/projects/${projectId}/database/backups`, { token }),
  )
}

export async function createBackup(
  projectId: string,
  token?: string,
  options: { env?: string } = {},
): Promise<DbBackup> {
  const body: { env?: string } = {}
  if (options.env) body.env = options.env
  const raw = await request<{ data?: DbBackup } & DbBackup>(
    `/projects/${projectId}/database/backups`,
    { method: 'POST', body, token },
  )
  return raw.data ?? raw
}

export function restoreBackup(
  projectId: string,
  backupId: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/database/backups/${backupId}/restore`, {
    method: 'POST',
    body: {},
    token,
  })
}

// ── Invitations ──────────────────────────────────────────────────────────────

export interface Invitation {
  id: string
  email?: string
  role: string
  projectId?: string
  projectName?: string
}

export async function listInvitations(token?: string): Promise<Invitation[]> {
  return unwrapRows<Invitation>(await request<unknown>('/invitations', { token }))
}

export function acceptInvitation(inviteId: string, token?: string): Promise<unknown> {
  return request(`/invitations/${inviteId}/accept`, { method: 'POST', body: {}, token })
}

export function declineInvitation(inviteId: string, token?: string): Promise<unknown> {
  return request(`/invitations/${inviteId}/decline`, { method: 'POST', body: {}, token })
}

// ── Profile ──────────────────────────────────────────────────────────────────

export async function getProfile(token?: string): Promise<{
  id: string
  email?: string
  name?: string
  username?: string
  avatar?: string
  bio?: string
}> {
  const me = await whoami(token)
  const raw = await request<unknown>(`/users/${me.id}`, { token })
  const props =
    (raw as { props?: Record<string, unknown> }).props ?? (raw as Record<string, unknown>)
  return {
    id: me.id,
    email: (props.email as string) ?? me.email,
    name: props.name as string | undefined,
    username: props.username as string | undefined,
    avatar: props.avatar as string | undefined,
    bio: props.bio as string | undefined,
  }
}

export function updateProfile(
  fields: { name?: string; username?: string; bio?: string; avatar?: string },
  token?: string,
): Promise<unknown> {
  return whoami(token).then((me) =>
    request(`/users/${me.id}`, { method: 'PATCH', body: fields, token }),
  )
}

// ── Status ───────────────────────────────────────────────────────────────────

export interface StatusEvent {
  date: string
  status: string
  components?: Record<string, string>
}

export async function getStatusHistory(token?: string): Promise<StatusEvent[]> {
  return unwrapRows<StatusEvent>(await request<unknown>('/status/history', { token }))
}

// ── Activities ───────────────────────────────────────────────────────────────

export interface Activity {
  id: string
  type: string
  status: string
  recipient?: string
  summary?: string
  createdAt?: string
}

export async function listActivities(projectId: string, token?: string): Promise<Activity[]> {
  return unwrapRows<Activity>(
    await request<unknown>(`/projects/${projectId}/activities`, { token }),
  )
}

// ── Vault ────────────────────────────────────────────────────────────────────

export interface VaultSecret {
  key: string
  description?: string
  environment?: string
  createdAt?: string
}

export async function listVault(
  projectId: string,
  token?: string,
  options: { environment?: PlatformEnvScope } = {},
): Promise<VaultSecret[]> {
  const query = options.environment ? `?environment=${encodeURIComponent(options.environment)}` : ''
  const raw = (await request<unknown>(`/projects/${projectId}/vault${query}`, { token })) as {
    secrets?: VaultSecret[]
    data?: VaultSecret[]
  }
  return raw.secrets ?? raw.data ?? []
}

export function setVaultSecret(
  projectId: string,
  key: string,
  value: string,
  token?: string,
  options: { environment?: PlatformEnvScope } = {},
): Promise<unknown> {
  const body: { value: string; environment?: PlatformEnvScope } = { value }
  if (options.environment) body.environment = options.environment
  return request(`/projects/${projectId}/vault/${encodeURIComponent(key)}`, {
    method: 'PUT',
    body,
    token,
  })
}

export function deleteVaultSecret(
  projectId: string,
  key: string,
  token?: string,
  options: { environment?: PlatformEnvScope } = {},
): Promise<unknown> {
  const query = options.environment ? `?environment=${encodeURIComponent(options.environment)}` : ''
  return request(`/projects/${projectId}/vault/${encodeURIComponent(key)}${query}`, {
    method: 'DELETE',
    token,
  })
}

export function mintVaultToken(projectId: string, token?: string): Promise<{ token: string }> {
  return request(`/projects/${projectId}/vault/token`, { method: 'POST', body: {}, token })
}

export function revokeVaultToken(projectId: string, token?: string): Promise<unknown> {
  return request(`/projects/${projectId}/vault/token`, { method: 'DELETE', token })
}

// ── Project CRUD completion ──────────────────────────────────────────────────

export async function getProject(projectId: string, token?: string): Promise<PlatformProject> {
  const raw = await request<unknown>(`/projects/${projectId}`, { token })
  const props = (raw as { props?: PlatformProject }).props ?? (raw as PlatformProject)
  return props
}

/** The input `POST /projects` takes — the same shape the IDE's Dashboard sends. */
export interface CreateProjectInput {
  name: string
  projectType: string
  framework?: string
  packages?: string[]
}

/** Create a project (no sandbox yet — `sandboxAction(id, 'start')` boots one). */
export async function createProject(
  input: CreateProjectInput,
  token?: string,
): Promise<PlatformProject> {
  // The web route can provision a guest when a bearer has expired. Verify
  // this account operation before sending any project data to that route.
  await whoami(token)
  return request<{ data?: PlatformProject } & PlatformProject>('/projects', {
    method: 'POST',
    body: input,
    token,
  }).then((r) => r.data ?? r)
}

/**
 * Write one text file into the project sandbox (`PUT /projects/:id/files/*`).
 * `path` is workspace-relative (`app/src/App.tsx`); the API rejects paths
 * outside /workspace and bodies over 10 MB.
 */
export function writeProjectFile(
  projectId: string,
  path: string,
  content: string,
  token?: string,
): Promise<unknown> {
  const rel = path.replace(/^\/+/, '')
  return request(
    `/projects/${projectId}/files/${rel.split('/').map(encodeURIComponent).join('/')}`,
    {
      method: 'PUT',
      body: { content },
      token,
    },
  )
}

export function updateProject(
  projectId: string,
  settings: Record<string, unknown>,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}`, { method: 'PATCH', body: settings, token })
}

/** How long `deleteProject` waits for the server to finish tearing a project down. */
export const DELETE_PROJECT_TIMEOUT_MS = 5 * 60_000

export function deleteProject(projectId: string, token?: string): Promise<unknown> {
  // The server aborts running turns/agent runs and tears down production before it answers.
  return request(`/projects/${projectId}`, {
    method: 'DELETE',
    token,
    timeoutMs: DELETE_PROJECT_TIMEOUT_MS,
  })
}

/**
 * PUT /projects/:id/protection — refuse deletion of the project until an
 * owner removes protection. For named, irreplaceable projects that a cleanup
 * of disposable run projects must never sweep up.
 */
export function putProjectProtection(
  projectId: string,
  enabled: boolean,
  token?: string,
): Promise<{ enabled: boolean }> {
  return request(`/projects/${projectId}/protection`, {
    method: 'PUT',
    body: { enabled },
    token,
  })
}

/** PUT /admin/production-routing-canary/:projectId — select a protected live Fly project. */
export function putProductionRoutingCanary(projectId: string): Promise<{ projectId: string }> {
  return request(`/admin/production-routing-canary/${encodeURIComponent(projectId)}`, {
    method: 'PUT',
  })
}

// ── Cloud DB inspection ──────────────────────────────────────────────────────

export interface DatabaseInfo {
  env?: string
  host?: string
  port?: number
  database?: string
  username?: string
  user?: string
  passwordMasked?: string
  maskedUrl?: string
}

export async function getDatabaseInfo(
  projectId: string,
  token?: string,
  options: { env?: string } = {},
): Promise<DatabaseInfo> {
  const query = options.env ? `?env=${encodeURIComponent(options.env)}` : ''
  const raw = await request<unknown>(`/projects/${projectId}/database${query}`, { token })
  return (raw as { props?: DatabaseInfo }).props ?? (raw as DatabaseInfo)
}

export interface DatabaseTable {
  name: string
  columns?: Array<{ name: string; type: string }>
}

export async function getDatabaseTables(
  projectId: string,
  token?: string,
  options: { env?: string } = {},
): Promise<DatabaseTable[]> {
  const query = options.env ? `?env=${encodeURIComponent(options.env)}` : ''
  return unwrapRows<DatabaseTable>(
    await request<unknown>(`/projects/${projectId}/database/tables${query}`, { token }),
    'tables',
  )
}

export function queryDatabase(
  projectId: string,
  sql: string,
  token?: string,
  options: { env?: string } = {},
): Promise<{ rows?: unknown[]; error?: string }> {
  const body: { sql: string; env?: string } = { sql }
  if (options.env) body.env = options.env
  return request(`/projects/${projectId}/database/query`, { method: 'POST', body, token })
}

// ── Account deletion + GDPR export ──────────────────────────────────────────

/**
 * DELETE /users/:id. Accounts with a password must send it; OAuth-only
 * accounts omit it.
 */
export function deleteAccount(password?: string, token?: string): Promise<unknown> {
  return whoami(token).then((me) =>
    request(`/users/${me.id}`, {
      method: 'DELETE',
      // The server reads req.body.password; the IDE http client wraps its own
      // DELETE payload as { data } on the wire, this fetch client does not.
      body: password ? { password } : undefined,
      token,
    }),
  )
}

/** The export bundle's `meta` block (see the platform's DataExport resource). */
export interface AccountExportMeta {
  notice?: string
  sectionLimits?: Record<string, number>
  truncatedSections?: Record<string, { truncated: boolean; limit: number }>
}

export function exportAccountData(
  token?: string,
): Promise<Record<string, unknown> & { meta?: AccountExportMeta }> {
  return whoami(token).then((me) => request(`/users/${me.id}/data-export`, { token }))
}

// ── Agent session transcripts ───────────────────────────────────────────────

/** A stored session, as the platform lists it (never its turns). */
export interface TranscriptSummary {
  id: string
  /** `molecule-ide` = the project's own chat; `import` = a file someone imported. */
  source: 'molecule-ide' | 'import'
  format: string
  harness: string
  /** The first thing the person asked, trimmed. */
  title: string
  model?: string
  startedAt?: string
  turns: number
  importedAt?: string
}

/** The platform's import limit for one transcript file. */
export const TRANSCRIPT_MAX_BYTES = 20 * 1024 * 1024

/** Pull a transcript summary out of whichever envelope the platform used. */
function unwrapTranscript(raw: unknown): TranscriptSummary {
  const obj = (raw ?? {}) as Record<string, unknown>
  const inner = (obj.transcript ?? obj.data ?? obj.props ?? obj) as Record<string, unknown>
  return ((inner.props as TranscriptSummary | undefined) ?? inner) as unknown as TranscriptSummary
}

/**
 * Import one agent session (Claude Code, Codex, … — the platform recognizes the
 * format) into a project. The same text imported twice returns the stored row.
 * Throws {@link PlatformApiError} with status 422 when no reader recognizes the
 * file and 413 when it is too large.
 */
export async function importTranscript(
  projectId: string,
  input: { fileName: string; text: string },
  token?: string,
): Promise<TranscriptSummary & { existing?: boolean }> {
  const raw = await request<unknown>(`/projects/${projectId}/transcripts`, {
    method: 'POST',
    body: input,
    token,
    // A 20 MB body over a slow link needs longer than the default 30 s.
    timeoutMs: 5 * 60_000,
  })
  // The platform answers a repeat import with the stored row and `existing: true`.
  const existing = Boolean(
    raw && typeof raw === 'object' && (raw as Record<string, unknown>).existing === true,
  )
  return { ...unwrapTranscript(raw), ...(existing ? { existing } : {}) }
}

/** The project's stored sessions: its own chat plus every imported one. */
export async function listTranscripts(
  projectId: string,
  token?: string,
): Promise<TranscriptSummary[]> {
  return unwrapRows<TranscriptSummary>(
    await request<unknown>(`/projects/${projectId}/transcripts`, { token }),
    'transcripts',
  )
}

/** Remove one imported session. */
export function removeTranscript(
  projectId: string,
  transcriptId: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/transcripts/${encodeURIComponent(transcriptId)}`, {
    method: 'DELETE',
    token,
  })
}

/** What a project's share links show beyond the preview. */
export interface ShareVisibility {
  /** Session transcripts (the project's chat and imported ones). */
  transcripts: boolean
  /** A read-only view of the workspace files. */
  workspace: boolean
}

/** Publish (or unpublish) the project's session transcripts behind its share links. Admin+. */
export async function setPublicTranscripts(
  projectId: string,
  enabled: boolean,
  token?: string,
): Promise<boolean> {
  const raw = await request<{ enabled?: boolean }>(`/projects/${projectId}/public-transcript`, {
    method: 'PUT',
    body: { enabled },
    token,
  })
  return raw?.enabled ?? enabled
}

/** What turning the public workspace on or off did. */
export interface PublicWorkspaceResult {
  enabled: boolean
  /** Files copied for the public view (0 when turned off). */
  files: number
  /** When the files were copied; null when turned off. */
  capturedAt: string | null
}

/**
 * Publish (or unpublish) a read-only view of the workspace files behind its
 * share links. Admin+. Turning it on copies the files from the running
 * sandbox at that moment, and turning it on again re-copies them. Throws
 * {@link PlatformApiError} with status 409 and errorKey `workspace.sleeping`
 * when the sandbox is not running.
 */
export async function setPublicWorkspace(
  projectId: string,
  enabled: boolean,
  token?: string,
): Promise<PublicWorkspaceResult> {
  const raw = await request<Partial<PublicWorkspaceResult> | null>(
    `/projects/${projectId}/public-workspace`,
    { method: 'PUT', body: { enabled }, token },
  )
  return {
    enabled: raw?.enabled ?? enabled,
    files: raw?.files ?? 0,
    capturedAt: raw?.capturedAt ?? null,
  }
}

/** The current share visibility, read from the project's settings. */
export async function getShareVisibility(
  projectId: string,
  token?: string,
): Promise<ShareVisibility> {
  const raw = await request<unknown>(`/projects/${projectId}`, { token })
  const obj = (raw ?? {}) as Record<string, unknown>
  const project = (obj.props ?? obj.data ?? obj) as { settings?: Record<string, unknown> | null }
  const settings = project.settings ?? {}
  return {
    transcripts: settings.publicTranscript === true,
    workspace: settings.publicWorkspace === true,
  }
}

// ── Clone shared project ────────────────────────────────────────────────────

export function cloneSharedProject(slug: string, token?: string): Promise<PlatformProject> {
  return request(`/share/${slug}/clone`, { method: 'POST', body: {}, token })
}

// ── Repo import ─────────────────────────────────────────────────────────────

export interface ImportRepo {
  name: string
  url: string
  owner?: string
  private?: boolean
}

export async function listImportRepos(projectId: string, token?: string): Promise<ImportRepo[]> {
  return unwrapRows<ImportRepo>(
    await request<unknown>(`/projects/${projectId}/git-repos`, { token }),
    'repos',
  )
}

export async function getImportSource(
  projectId: string,
  token?: string,
): Promise<{ source?: string; repo?: string }> {
  const raw = await request<unknown>(`/projects/${projectId}/git-import-source`, { token })
  return (
    (raw as { props?: { source?: string; repo?: string } }).props ??
    (raw as { source?: string; repo?: string })
  )
}

export function setImportSource(
  projectId: string,
  source: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/git-import-source`, {
    method: 'POST',
    body: { source },
    token,
  })
}

export function clearImportSource(projectId: string, token?: string): Promise<unknown> {
  return request(`/projects/${projectId}/git-import-source`, { method: 'DELETE', token })
}

export function uploadImportTarball(
  projectId: string,
  tarballPath: string,
  token?: string,
): Promise<unknown> {
  const body = readFileSync(tarballPath)
  return platformFetch(
    `/projects/${projectId}/git-import-upload`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/gzip',
      },
      body,
    },
    120_000,
    token,
  ).then(async (r) => (await readResponse<unknown>(r)) ?? {})
}

// ── SSH key store ───────────────────────────────────────────────────────────

export function setSshKey(projectId: string, key: string, token?: string): Promise<unknown> {
  return request(`/projects/${projectId}/git-ssh-key`, { method: 'PUT', body: { key }, token })
}

// ── Egress policy ───────────────────────────────────────────────────────────

export interface EgressPolicy {
  defaultPolicy?: string
  allowlist?: Array<{ host: string; approvedAt?: string }>
  denials?: Array<{ host: string; deniedAt?: string }>
}

export async function getEgressPolicy(projectId: string, token?: string): Promise<EgressPolicy> {
  const raw = await request<unknown>(`/projects/${projectId}/egress`, { token })
  return (raw as { props?: EgressPolicy }).props ?? (raw as EgressPolicy)
}

export function approveEgressDestination(
  projectId: string,
  host: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/egress/allowlist`, {
    method: 'POST',
    body: { host },
    token,
  })
}

export function revokeEgressDestination(
  projectId: string,
  host: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/egress/allowlist`, {
    method: 'DELETE',
    body: { host },
    token,
  })
}

// ── Logs ────────────────────────────────────────────────────────────────────

export interface LogLine {
  timestamp: string
  level: string
  message: string
  service?: string
}

export async function getLogs(
  projectId: string,
  tail = 100,
  token?: string,
  options: { env?: string } = {},
): Promise<LogLine[]> {
  const envQuery = options.env ? `&env=${encodeURIComponent(options.env)}` : ''
  return unwrapRows<LogLine>(
    await request<unknown>(`/projects/${projectId}/logs?tail=${tail}${envQuery}`, { token }),
    'logs',
  )
}

/** Stream logs via SSE — calls onLine for each log line, resolves when stream ends. */
export async function streamLogs(
  projectId: string,
  onLine: (line: LogLine) => void,
  token?: string,
  options: { env?: string } = {},
): Promise<void> {
  const envQuery = options.env ? `?env=${encodeURIComponent(options.env)}` : ''
  const response = await platformFetch(
    `/projects/${projectId}/logs/stream${envQuery}`,
    {},
    600_000,
    token,
  )
  if (!response.ok) await readResponse<never>(response)
  if (!response.body) throw new PlatformApiError(response.status, 'log stream failed')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop() ?? ''
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        try {
          onLine(JSON.parse(line.slice(6)) as LogLine)
        } catch (_error) {
          // Non-JSON SSE data line — skip it.
        }
      }
    }
  }
}

// ── Env detected keys ───────────────────────────────────────────────────────

export async function getDetectedEnvKeys(projectId: string, token?: string): Promise<string[]> {
  const raw = await request<unknown>(`/projects/${projectId}/env/detected`, { token })
  const props = (raw as { props?: { keys?: string[] } }).props ?? (raw as { keys?: string[] })
  return props.keys ?? []
}

// ── Credential broker ───────────────────────────────────────────────────────

export function enableBroker(projectId: string, token?: string): Promise<unknown> {
  return request(`/projects/${projectId}/vault/broker`, { method: 'POST', body: {}, token })
}

export function disableBroker(projectId: string, token?: string): Promise<unknown> {
  return request(`/projects/${projectId}/vault/broker`, { method: 'DELETE', token })
}

// ── Scheduled tasks ─────────────────────────────────────────────────────────

export interface ScheduledTask {
  id: string
  type: string
  prompt?: string
  status: string
  createdAt?: string
}

export async function listScheduledTasks(
  projectId: string,
  token?: string,
): Promise<ScheduledTask[]> {
  return unwrapRows<ScheduledTask>(
    await request<unknown>(`/projects/${projectId}/scheduled-tasks`, { token }),
    'tasks',
  )
}

export function cancelScheduledTask(
  projectId: string,
  taskId: string,
  token?: string,
): Promise<unknown> {
  return request(`/projects/${projectId}/scheduled-tasks/${taskId}`, { method: 'DELETE', token })
}

// ── Model catalog ───────────────────────────────────────────────────────────

export interface AiModel {
  id: string
  name?: string
  provider?: string
  contextWindow?: number
  isDefault?: boolean
}

export async function getAiModels(token?: string): Promise<AiModel[]> {
  const raw = await request<unknown>('/ai/models', { token })
  return unwrapRows<AiModel>(raw, 'models', 'data')
}

// ── Chat usage ──────────────────────────────────────────────────────────────

export async function getChatUsage(projectId: string, token?: string): Promise<unknown> {
  const raw = await request<unknown>(`/projects/${projectId}/chat-usage`, { token })
  return (raw as { props?: unknown }).props ?? raw
}

// ── Environments ────────────────────────────────────────────────────────────

export interface PlatformEnvironment {
  environment: string
  status: string
  url: string | null
  hostnameLabel?: string | null
  hostingTarget?: string
  servedDeploymentId?: string | null
  updatedAt?: string | null
  domains?: Array<{ domain: string; status: string }>
}

/** GET /projects/:id/environments — list active/deployed environments and their live URLs. */
export async function listEnvironments(
  projectId: string,
  token?: string,
): Promise<PlatformEnvironment[]> {
  return unwrapRows<PlatformEnvironment>(
    await request<unknown>(`/projects/${projectId}/environments`, { token }),
    'environments',
  )
}

// ── Proxy routes & linkable backends ────────────────────────────────────────

export interface ProxyRouteRule {
  pathPrefix: string
  target?: string
  targetProjectId?: string
  targetEnvironment?: string
  stripPrefix?: boolean
  rewriteCookies?: boolean
}

export interface ResolvedProxyRoute {
  pathPrefix: string
  target: string
  stripPrefix: boolean
  rewriteCookies: boolean
}

export interface ProxyRoutesResponse {
  environment: string
  routes: ProxyRouteRule[]
  resolved: ResolvedProxyRoute[]
  scopes: Record<string, ProxyRouteRule[]>
}

export interface LinkableBackendProject {
  id: string
  name: string
  slug: string
  projectType: string | null
  environments: Array<{
    environment: string
    url: string
    status: string
    customDomains: string[]
  }>
}

/** GET /projects/:id/proxy-routes?environment=... — list raw and resolved proxy routes for one scope. */
export function listProxyRoutes(
  projectId: string,
  environment: PlatformEnvScope = 'all',
  token?: string,
): Promise<ProxyRoutesResponse> {
  const query = `?environment=${encodeURIComponent(environment)}`
  return request<ProxyRoutesResponse>(`/projects/${projectId}/proxy-routes${query}`, { token })
}

/** PUT /projects/:id/proxy-routes — replace proxy routes for one environment scope. */
export function putProxyRoutes(
  projectId: string,
  environment: PlatformEnvScope,
  routes: ProxyRouteRule[],
  token?: string,
): Promise<ProxyRoutesResponse & { ok?: boolean }> {
  return request<ProxyRoutesResponse & { ok?: boolean }>(`/projects/${projectId}/proxy-routes`, {
    method: 'PUT',
    body: { environment, routes },
    token,
  })
}

/** GET /projects/:id/linkable-backends — list same-team/org backend projects eligible as proxy targets. */
export async function listLinkableBackends(
  projectId: string,
  token?: string,
): Promise<LinkableBackendProject[]> {
  return unwrapRows<LinkableBackendProject>(
    await request<unknown>(`/projects/${projectId}/linkable-backends`, { token }),
    'backends',
  )
}

// ── One-off production / staging jobs ───────────────────────────────────────

export type ProductionJobStatus = 'running' | 'succeeded' | 'failed' | 'cancelled' | 'timed_out'

export interface ProductionJob {
  id: string
  projectId: string
  userId?: string | null
  environment: string
  command: string
  cwd?: string | null
  status: ProductionJobStatus
  exitCode: number | null
  targetContainerId?: string | null
  outputTail?: string | null
  error?: string | null
  startedAt?: string
  completedAt?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface StartProductionJobInput {
  command: string
  environment?: string
  cwd?: string
  timeoutMs?: number
}

export interface ProductionJobDetail {
  job: ProductionJob
  output: string
}

/** POST /projects/:id/jobs — start a one-off job inside a deployed environment. */
export async function startProductionJob(
  projectId: string,
  body: StartProductionJobInput,
  token?: string,
): Promise<ProductionJob> {
  const raw = await request<{ job?: ProductionJob; data?: ProductionJob } & ProductionJob>(
    `/projects/${projectId}/jobs`,
    { method: 'POST', body, token },
  )
  return raw.job ?? raw.data ?? raw
}

/** GET /projects/:id/jobs — list recent jobs (optionally filtered by environment). */
export async function listProductionJobs(
  projectId: string,
  environment?: string,
  token?: string,
): Promise<ProductionJob[]> {
  const query = environment ? `?environment=${encodeURIComponent(environment)}` : ''
  return unwrapRows<ProductionJob>(
    await request<unknown>(`/projects/${projectId}/jobs${query}`, { token }),
    'jobs',
  )
}

/** GET /projects/:id/jobs/:jobId — poll a job's status and accumulated output. */
export async function getProductionJob(
  projectId: string,
  jobId: string,
  token?: string,
): Promise<ProductionJobDetail> {
  const raw = await request<
    { job?: ProductionJob; data?: ProductionJob; output?: string } & ProductionJob
  >(`/projects/${projectId}/jobs/${encodeURIComponent(jobId)}`, { token })
  const job = raw.job ?? raw.data ?? raw
  const output = typeof raw.output === 'string' ? raw.output : (job.outputTail ?? '')
  return { job, output }
}

/** POST /projects/:id/jobs/:jobId/cancel — cancel a running job. */
export async function cancelProductionJob(
  projectId: string,
  jobId: string,
  token?: string,
): Promise<ProductionJob> {
  const raw = await request<{ job?: ProductionJob; data?: ProductionJob } & ProductionJob>(
    `/projects/${projectId}/jobs/${encodeURIComponent(jobId)}/cancel`,
    { method: 'POST', body: {}, token },
  )
  return raw.job ?? raw.data ?? raw
}

// ── Database dump import ────────────────────────────────────────────────────

export interface ImportDatabaseDumpInput {
  env?: string
  environment?: string
  confirm: true
  dumpBase64: string
}

export interface ImportDatabaseDumpResult {
  imported: boolean
  env: string
  sizeBytes: number
}

/** POST /projects/:id/database/import — restore a PostgreSQL custom-format dump (`pg_dump -Fc`). */
export async function importDatabaseDump(
  projectId: string,
  body: ImportDatabaseDumpInput,
  token?: string,
): Promise<ImportDatabaseDumpResult> {
  const raw = await request<{ data?: ImportDatabaseDumpResult } & ImportDatabaseDumpResult>(
    `/projects/${projectId}/database/import`,
    {
      method: 'POST',
      body,
      token,
      timeoutMs: 5 * 60_000,
    },
  )
  return raw.data ?? raw
}
