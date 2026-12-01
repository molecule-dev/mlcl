// GENERATED FILE — DO NOT EDIT.
//
// Byte-for-byte copy of `mlcl/src/lib/platform-session.ts`, made standalone so this package keeps its own
// build and deploy closure. Regenerate after ANY edit to the owner:
//   node scripts/generate-mcp-package-docs.mjs
// Drift fails src/lib/__tests__/mcp-doc-owner-drift.test.ts.

import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

// Both npm packages ship this module. A CLI launched from an agent and the MCP
// server must agree on the credential source, the API and the approval site.
export interface StoredCredentials {
  token: string
  email?: string
  savedAt: string
}
export interface DeviceCodeSession {
  deviceCode: string
  userCode: string
  verificationPath: string
  expiresIn: number
  interval: number
}

export const credentialsFile = (): string =>
  process.env.MLCL_CREDENTIALS_FILE || join(homedir(), '.mlcl', 'credentials.json')
export const isLocalEnv = (): boolean => process.env.MOLECULE_ENV === 'local'
export const apiBaseUrl = (): string =>
  process.env.MOLECULE_API_URL ??
  (isLocalEnv() ? 'http://localhost:4000/api' : 'https://api.molecule.dev/api')
export const siteBaseUrl = (): string =>
  process.env.MOLECULE_SITE_URL ??
  (isLocalEnv() ? 'http://localhost:3000' : 'https://www.molecule.dev')

export function readCredentials(): StoredCredentials | null {
  try {
    const creds = JSON.parse(readFileSync(credentialsFile(), 'utf8'))
    return typeof creds?.token === 'string' && creds.token.trim() ? creds : null
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError)
      return null
    throw error
  }
}

export const sessionToken = (): string | undefined =>
  process.env.MOLECULE_TOKEN || readCredentials()?.token

export function writeCredentials(creds: StoredCredentials): void {
  const file = credentialsFile()
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const temp = `${file}.${randomUUID()}`
  try {
    writeFileSync(temp, `${JSON.stringify(creds, null, 2)}\n`, { flag: 'wx', mode: 0o600 })
    renameSync(temp, file)
  } finally {
    rmSync(temp, { force: true })
  }
}

export function clearCredentials(): void {
  rmSync(credentialsFile(), { force: true })
}

// A CLI subprocess can request a device challenge from its MCP parent without
// parsing CLI prose or confusing a project API-key failure with a session 401.
export const LOGIN_REQUIRED_EXIT = 77
/** The write succeeded before a status read needed login. Resume monitoring. */
export const DEPLOY_STATUS_LOGIN_EXIT = 78
export const rejectedEnvToken =
  'MOLECULE_TOKEN was rejected. Replace it with a valid token, or unset it to use browser login.'

export class PlatformApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly errorKey?: string,
    readonly retryAfterSeconds?: number,
  ) {
    super(message)
  }
}

export class AuthorizationPendingError extends Error {}

export async function verifyAccount(token: string): Promise<{ id: string; email?: string }> {
  const response = await fetch(`${apiBaseUrl()}/users/me`, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) {
    await response.body?.cancel()
    throw new PlatformApiError(
      response.status,
      response.status === 401
        ? 'The login token was rejected.'
        : `Could not verify the account (${response.status}).`,
    )
  }
  const raw = await response.json()
  const id = raw?.props?.id ?? raw?.id
  const email = raw?.props?.email ?? raw?.email
  if (typeof id !== 'string' || !id) throw new Error('The login service returned no account ID.')
  return { id, email: typeof email === 'string' ? email : undefined }
}

/** A 401 can also reject a route-specific credential. Only replace the session
 * when its own account endpoint confirms that it is invalid. */
export async function sessionRejected(token: string): Promise<boolean> {
  try {
    await verifyAccount(token)
    return false
  } catch (error) {
    return error instanceof PlatformApiError && error.status === 401
  }
}

async function postDevice(
  path: string,
  body: Record<string, string>,
): Promise<Record<string, unknown>> {
  const response = await fetch(`${apiBaseUrl()}/cli/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  }).catch((cause: unknown) => {
    if (!(cause instanceof TypeError)) throw cause
    throw new TypeError(
      `Cannot reach ${apiBaseUrl()} for login. Check your connection or MOLECULE_API_URL.`,
      { cause },
    )
  })
  const text = await response.text()
  let data
  try {
    data = text ? JSON.parse(text) : {}
  } catch (_error) {
    throw new PlatformApiError(
      response.status,
      `molecule.dev returned ${response.status} (not JSON). Try again in a minute.`,
    )
  }
  if (!response.ok) {
    if (path === 'device-token' && data?.error === 'authorization_pending') {
      throw new AuthorizationPendingError('pending')
    }
    throw new PlatformApiError(
      response.status,
      data?.error ?? `Login request failed (${response.status}).`,
    )
  }
  return data
}

export async function requestDeviceCode(): Promise<DeviceCodeSession> {
  const data = await postDevice('device-code', {})
  if (
    typeof data?.deviceCode !== 'string' ||
    !data.deviceCode ||
    typeof data.userCode !== 'string' ||
    !/^[A-Za-z0-9-]+$/.test(data.userCode)
  ) {
    throw new Error('The login service returned an invalid approval code.')
  }
  const path = data.verificationUrl
  const verificationPath =
    typeof path === 'string' && /^\/(?!\/)[A-Za-z0-9/?&=%._-]*$/.test(path)
      ? path
      : `/cli?code=${data.userCode}`
  return {
    deviceCode: data.deviceCode,
    userCode: data.userCode,
    verificationPath,
    expiresIn:
      typeof data.expiresIn === 'number' && Number.isFinite(data.expiresIn) && data.expiresIn > 0
        ? data.expiresIn
        : 600,
    interval:
      typeof data.interval === 'number' && Number.isFinite(data.interval) && data.interval > 0
        ? data.interval
        : 2,
  }
}

export async function pollDeviceToken(deviceCode: string): Promise<string> {
  const data = await postDevice('device-token', { deviceCode })
  if (typeof data?.token !== 'string' || !data.token.trim()) {
    throw new Error('The login service did not return a token.')
  }
  return data.token
}
