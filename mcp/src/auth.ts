/**
 * Auth for molecule-mcp — the SAME device-code login dance and the SAME
 * credentials file as the mlcl CLI (~/.mlcl/credentials.json), implemented
 * with plain fetch so the server keeps zero unpublished npm dependencies.
 * One approval covers every surface: CLI, MCP, and any mlcl child process
 * the server spawns.
 *
 * Tool semantics are agent-driven (a tool call must never hang for minutes):
 *   login       → { url, code, deviceCode } — the agent shows the URL and code
 *   login_poll  → pending | logged_in — the agent polls after the user clicks
 *   logout      → clears the stored token
 */
import {
  apiBaseUrl as apiBase,
  AuthorizationPendingError,
  clearCredentials as clearStoredCredentials,
  PlatformApiError,
  pollDeviceToken,
  rejectedEnvToken,
  requestDeviceCode,
  sessionRejected,
  sessionToken,
  siteBaseUrl,
  verifyAccount,
  writeCredentials,
} from './platform-session.js'

export { apiBase, sessionToken }

export interface LoginSession {
  url: string
  code: string
  deviceCode: string
  interval: number
  expiresAt: number
}

let pending: Promise<LoginSession> | undefined
let logoutGeneration = 0

/** Share an outstanding approval between simultaneous platform tool calls. */
export async function startLogin(): Promise<LoginSession> {
  if (process.env.MOLECULE_TOKEN) {
    throw new Error(
      'MOLECULE_TOKEN is set. Unset it in the server environment and restart the server to use browser login.',
    )
  }
  if (pending) {
    const previous = pending
    const current = await previous
    if (Date.now() < current.expiresAt) return current
    if (pending !== previous) return startLogin()
  }
  const request = requestDeviceCode().then((session) => ({
    url: `${siteBaseUrl()}${session.verificationPath}`,
    code: session.userCode,
    deviceCode: session.deviceCode,
    interval: session.interval,
    expiresAt: Date.now() + session.expiresIn * 1000,
  }))
  pending = request
  try {
    return await request
  } catch (error) {
    if (pending === request) pending = undefined
    throw error
  }
}

export function clearCredentials(): void {
  logoutGeneration++
  pending = undefined
  clearStoredCredentials()
}

export async function loginChallenge(
  resume = 'Retry the requested tool after logged_in.',
): Promise<LoginSession & { status: 'login_required'; next: string }> {
  const session = await startLogin()
  return {
    status: 'login_required',
    ...session,
    next: `Show the user the URL and code. Ask them to enter the code and approve. Call login_poll with deviceCode every ${session.interval} seconds. ${resume}`,
  }
}

export async function loginRequired(resume?: string): Promise<never> {
  if (process.env.MOLECULE_TOKEN)
    throw new Error([rejectedEnvToken, resume].filter(Boolean).join(' '))
  const challenge = await loginChallenge(resume)
  throw new Error(JSON.stringify(challenge))
}

/** Status probes never initiate login. */
export async function whoami(): Promise<{ email?: string; id?: string } | null> {
  const token = sessionToken()
  if (!token) return null
  try {
    return await verifyAccount(token)
  } catch (error) {
    if (error instanceof PlatformApiError && error.status === 401) return null
    throw error
  }
}

export async function sessionFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = sessionToken()
  if (!token) return loginRequired()
  const headers = new Headers(init.headers)
  headers.set('authorization', `Bearer ${token}`)
  const response = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers,
    signal: AbortSignal.timeout(15_000),
  })
  if (response.status === 401 && (await sessionRejected(token))) {
    await response.body?.cancel()
    return loginRequired()
  }
  return response
}

export type LoginPollResult =
  | { status: 'pending' }
  | { status: 'logged_in'; email?: string }
  | { status: 'expired'; next: string }

// The API releases an approved token once. Two callers polling together must
// see the same result, including completion of the credentials-file write.
const polls = new Map<string, Promise<LoginPollResult>>()
export function pollLogin(deviceCode: string): Promise<LoginPollResult> {
  const active = polls.get(deviceCode)
  if (active) return active
  const poll = pollOnce(deviceCode).finally(() => polls.delete(deviceCode))
  polls.set(deviceCode, poll)
  return poll
}

async function pollOnce(deviceCode: string): Promise<LoginPollResult> {
  const generation = logoutGeneration
  const previous = pending
  const current = await previous
  const matching = current?.deviceCode === deviceCode
  const expired = { status: 'expired' as const, next: 'Call login for a new approval code.' }
  if (matching && Date.now() >= current.expiresAt) {
    if (pending === previous) pending = undefined
    return expired
  }
  let token: string
  try {
    token = await pollDeviceToken(deviceCode)
  } catch (error) {
    if (error instanceof AuthorizationPendingError) return { status: 'pending' }
    if (error instanceof PlatformApiError && [400, 403, 404, 410].includes(error.status)) {
      if (matching && pending === previous) pending = undefined
      return expired
    }
    throw error
  }
  const me = await verifyAccount(token).catch((cause: unknown) => {
    if (matching && pending === previous) pending = undefined
    throw new Error('Could not verify the approved login. Call login for a new code.', { cause })
  })
  if (matching && pending === previous) pending = undefined
  if (generation !== logoutGeneration) return expired
  writeCredentials({ token, email: me.email, savedAt: new Date().toISOString() })
  return { status: 'logged_in', email: me.email ?? me.id }
}

export interface McpDevice {
  id: string
  name?: string
  current?: boolean
  updatedAt?: string
}

/** GET /devices with the current machine marked. */
export async function listDevices(): Promise<McpDevice[]> {
  const r = await sessionFetch('/devices')
  if (!r.ok) throw new Error(`devices list failed (${r.status})`)
  const raw = (await r.json()) as unknown
  const rows = Array.isArray(raw) ? raw : ((raw as { devices?: unknown[] })?.devices ?? [])
  return rows.map((row) => {
    const d = row as McpDevice & { props?: Omit<McpDevice, 'props'> }
    return d.props ? { ...d.props, current: d.current } : d
  })
}

/** DELETE /devices/:id — revocation kills the bound token. */
export async function revokeDevice(deviceId: string): Promise<void> {
  const r = await sessionFetch(`/devices/${encodeURIComponent(deviceId)}`, { method: 'DELETE' })
  if (!r.ok) throw new Error(`device revoke failed (${r.status})`)
}
