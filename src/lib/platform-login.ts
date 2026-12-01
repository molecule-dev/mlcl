import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

import { CLI_COMMAND } from '#cli-command'

import {
  AuthorizationPendingError,
  credentialsFile,
  LOGIN_REQUIRED_EXIT,
  PlatformApiError,
  pollDeviceToken,
  rejectedEnvToken,
  requestDeviceCode,
  sessionToken,
  siteBaseUrl,
  verifyAccount,
  writeCredentials,
} from './platform-session.js'

type Report = (message: string) => void

function openBrowser(url: string): void {
  const command =
    process.platform === 'darwin'
      ? 'open'
      : process.platform === 'win32'
        ? 'rundll32.exe'
        : 'xdg-open'
  const args = process.platform === 'win32' ? ['url.dll,FileProtocolHandler', url] : [url]
  const child = spawn(command, args, { stdio: 'ignore', detached: true })
  child.on('error', () => {
    /* The URL is also printed for remote terminals. */
  })
  child.unref()
}

export async function storeVerified(token: string, report: Report): Promise<void> {
  const me = await verifyAccount(token)
  writeCredentials({ token, email: me.email, savedAt: new Date().toISOString() })
  report(`Logged in as ${me.email ?? me.id}. Credentials saved to ${credentialsFile()}.`)
  if (process.env.MOLECULE_TOKEN && process.env.MOLECULE_TOKEN !== token) {
    report('MOLECULE_TOKEN takes precedence. Unset it to use this login.')
  }
}

export async function browserLogin(open: boolean, report: Report): Promise<string> {
  const session = await requestDeviceCode().catch((error: unknown) => {
    if (error instanceof PlatformApiError && error.status === 404) {
      throw new Error(
        'This API does not support browser login. Check MOLECULE_API_URL or use MOLECULE_ENV=local for the local dev stack.',
      )
    }
    throw error
  })
  const url = `${siteBaseUrl()}${session.verificationPath}`
  report(`Open ${url}, enter ${session.userCode}, and approve the login. Waiting for approval…`)
  if (open) openBrowser(url)

  const deadline = Date.now() + session.expiresIn * 1000
  let failures = 0
  while (Date.now() < deadline) {
    await delay(Math.min(session.interval * 1000, deadline - Date.now()))
    if (Date.now() >= deadline) break
    let token: string
    try {
      token = await pollDeviceToken(session.deviceCode)
    } catch (error) {
      if (error instanceof AuthorizationPendingError) {
        failures = 0
        continue
      }
      if (error instanceof PlatformApiError && [400, 403, 404, 410].includes(error.status)) {
        throw new Error(
          `Login approval ended (${error.message}). Run the command again for a new code.`,
          { cause: error },
        )
      }
      if (
        (error instanceof TypeError ||
          (error as Error).name === 'TimeoutError' ||
          (error instanceof PlatformApiError && (error.status === 429 || error.status >= 500))) &&
        ++failures <= 10
      )
        continue
      throw error
    }
    // Approval tokens are delivered once. Never poll again after delivery.
    await storeVerified(token, report)
    return token
  }
  throw new Error('Login approval expired. Run the command again for a new code.')
}

export class LoginRequiredError extends Error {
  readonly oclif = { exit: LOGIN_REQUIRED_EXIT }
}

let pending: Promise<string> | undefined

export async function recoverSession(rejected?: string): Promise<string> {
  const current = sessionToken()
  if (current && current !== rejected) return current
  if (process.env.MOLECULE_TOKEN) throw new LoginRequiredError(rejectedEnvToken)
  const reason = rejected ? 'Your saved login was rejected.' : 'Login required.'
  if (
    !process.stdin.isTTY ||
    !process.stderr.isTTY ||
    (process.env.CI && process.env.CI !== 'false')
  ) {
    throw new LoginRequiredError(
      `${reason} Run \`${CLI_COMMAND} login --no-browser\` for a link you can open on any device, or set MOLECULE_TOKEN to a token from \`${CLI_COMMAND} token create <name>\` for CI and scripts.`,
    )
  }
  if (!pending) process.stderr.write(`${reason}\n`)
  pending ??= browserLogin(true, (line) => process.stderr.write(line + '\n'))
    .catch((cause: unknown) => {
      throw new LoginRequiredError(cause instanceof Error ? cause.message : 'Login failed.', {
        cause,
      })
    })
    .finally(() => {
      pending = undefined
    })
  return pending
}
