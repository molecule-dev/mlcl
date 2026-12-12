#!/usr/bin/env node
/** Verify opt-in SMTP password recovery and Web Push on an isolated Go scaffold. */
import { createECDH, randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath, URLSearchParams } from 'node:url'

import { execa } from 'execa'

import { createJWTAuthClient } from '@molecule/app-auth'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const providers = ['@molecule/api-smtp', '@molecule/api-push-notifications-web-push']
const pushPath = '/api/devices/push/public-key'
const forgotPath = '/api/users/forgot-password'

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

async function run(command, args, cwd, env, label) {
  const result = await execa(command, args, {
    cwd,
    env: { ...env, GOWORK: 'off', MOLECULE_TELEMETRY: '0' },
    reject: false,
    timeout: 180_000,
  })
  verify(!result.failed, `${label} failed (exit ${result.exitCode ?? 'unknown'}).`)
  return result.stdout
}

function runCLI(args, cwd, env, label) {
  return run(process.execPath, [cli, ...args], cwd, env, label)
}

async function check(project, env, steps) {
  const output = await runCLI(
    ['check', '--steps', steps.join(','), '--json'],
    project,
    env,
    'Generated Go check',
  )
  const report = JSON.parse(output)
  for (const kind of steps) {
    const results = report.results?.filter((result) => result.kind === kind)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `Go ${kind} failed.`,
    )
  }
  const build = join(project, '.mlcl-build')
  const files = (await readdir(build, { withFileTypes: true })).filter((entry) => entry.isFile())
  verify(files.length === 1, 'Expected one generated API executable.')
  return join(build, files[0].name)
}

async function verifyPin(project, env, { module, version }) {
  const output = await run('go', ['mod', 'edit', '-json'], project, env, 'Read the Go module pin')
  const manifest = JSON.parse(output)
  verify(
    !manifest.Replace?.length &&
      manifest.Require?.some((entry) => entry.Path === module && entry.Version === version),
    'The generated API must use the CLI runtime pin with no module replacements.',
  )
}

async function loopbackOrigin() {
  const listener = createServer()
  await new Promise((resolve, reject) => {
    listener.once('error', reject).listen(0, '127.0.0.1', resolve)
  })
  const { port } = listener.address()
  await new Promise((resolve, reject) =>
    listener.close((error) => (error ? reject(error) : resolve())),
  )
  return new URL(`http://127.0.0.1:${port}`)
}

async function withServer(binary, project, env, origin, exercise) {
  const service = execa(binary, [], {
    cwd: project,
    env,
    extendEnv: false,
    stdio: 'ignore',
    reject: false,
    timeout: 45_000,
  })
  try {
    let ready = false
    let lastReadinessError
    for (let attempt = 0; attempt < 60; attempt++) {
      if (Number.isInteger(service.exitCode) || service.signalCode) break
      try {
        const response = await fetch(new URL('/health/ready', origin), {
          signal: AbortSignal.timeout(300),
        })
        ready = response.ok
        if (ready) break
      } catch (error) {
        // A newly spawned server may need a moment to bind its listener.
        lastReadinessError = error
      }
      await delay(100)
    }
    if (!ready) {
      throw new VerificationError('The generated Go API did not become ready.', {
        cause: lastReadinessError,
      })
    }
    await exercise()
  } finally {
    service.kill('SIGTERM')
    await service
  }
}

async function startupMustFail(binary, project, env, name, value, diagnostic) {
  const result = await execa(binary, [], {
    cwd: project,
    env: { ...env, [name]: value },
    extendEnv: false,
    reject: false,
    timeout: 3_000,
  })
  verify(
    result.failed && !result.timedOut && diagnostic.test(result.stderr),
    `The Go scaffold did not reject the invalid ${name} setting at startup.`,
  )
}

function loopbackMailpit() {
  const address = process.env.MOLECULE_TEST_MAILPIT_URL
  verify(address, 'Set MOLECULE_TEST_MAILPIT_URL to a local Mailpit API origin.')
  let url
  try {
    url = new URL(address)
  } catch (error) {
    throw new VerificationError('The Mailpit test origin is invalid.', { cause: error })
  }
  verify(
    ['http:', 'https:'].includes(url.protocol) &&
      url.hostname === '127.0.0.1' &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname === '/',
    'The Mailpit fixture requires a 127.0.0.1 origin with no credentials.',
  )
  return url
}

function mailpitFetch(origin, path, options = {}) {
  return fetch(new URL(path, origin), {
    ...options,
    signal: AbortSignal.timeout(3_000),
    redirect: 'error',
  })
}

async function findRecipientMail(mailpit, email) {
  const query = new URLSearchParams({ query: `to:${email}` })
  const response = await mailpitFetch(mailpit, `/api/v1/search?${query}`)
  verify(response.ok, 'Mailpit could not search for the fixture recipient.')
  const listing = await response.json()
  const messages = listing.messages ?? listing.Messages
  verify(Array.isArray(messages), 'Mailpit returned an invalid search result.')
  return messages.filter((message) =>
    (message.To ?? message.to)?.some(
      (recipient) => (recipient.Address ?? recipient.address) === email,
    ),
  )
}

async function readResetCredential(mailpit, email, appOrigin) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const [message] = await findRecipientMail(mailpit, email)
    if (message) {
      verify(typeof message.ID === 'string' && message.ID.length, 'Mailpit omitted the message ID.')
      const response = await mailpitFetch(
        mailpit,
        `/api/v1/message/${encodeURIComponent(message.ID)}`,
      )
      verify(response.ok, 'Mailpit could not read the fixture reset email.')
      const emailBody = await response.json()
      const plain = emailBody.Text ?? emailBody.text
      const html = emailBody.HTML ?? emailBody.html
      const link =
        typeof plain === 'string' && plain.match(/https?:\/\/\S+\/reset-password\?\S+/)?.[0]
      verify(link, 'The reset message omitted its plain-text link.')
      const resetURL = new URL(link)
      const token = resetURL.searchParams.get('token')
      verify(
        resetURL.origin === appOrigin.origin &&
          resetURL.pathname === '/reset-password' &&
          resetURL.searchParams.get('email') === email &&
          /^[a-f0-9]{64}$/.test(token ?? ''),
        'The reset message did not target the configured app and recipient.',
      )
      verify(
        typeof html === 'string' && html.includes('/reset-password?') && html.includes(token),
        'The reset message omitted its HTML link.',
      )
      return token
    }
    await delay(150)
  }
  throw new VerificationError('The isolated password reset email did not reach Mailpit.')
}

async function removeFixtureMail(mailpit, recipients) {
  const messages = (
    await Promise.all(recipients.map((email) => findRecipientMail(mailpit, email)))
  ).flat()
  const ids = messages
    .map((message) => message.ID)
    .filter((id) => typeof id === 'string' && id.length)
  if (!ids.length) return
  const response = await mailpitFetch(mailpit, '/api/v1/messages', {
    method: 'DELETE',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ IDs: ids }),
  })
  verify(response.ok, 'Mailpit could not remove the isolated fixture messages.')
}

function post(origin, path, body) {
  return fetch(new URL(path, origin), {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function verifyDelivery(origin, mailpit, publicKey) {
  const key = await fetch(new URL(pushPath, origin), { signal: AbortSignal.timeout(3_000) })
  verify(key.ok, 'The configured Device route did not publish a key.')
  const body = await key.json()
  verify(
    Object.keys(body).length === 1 && body.publicKey === publicKey,
    'The Device route must expose only the configured public key.',
  )

  const username = `go-delivery-${randomUUID()}`
  const email = `${username}@example.test`
  const unknown = `go-delivery-${randomUUID()}@example.test`
  const password = randomBytes(24).toString('hex')
  const replacement = randomBytes(24).toString('hex')
  const client = createJWTAuthClient({
    baseURL: new URL('/api', origin).href,
    registerEndpoint: '/users',
    loginEndpoint: '/users/log-in',
    logoutEndpoint: '/users/logout',
    currentUserEndpoint: '/users/me',
    resetPasswordEndpoint: '/users/reset-password',
    sessionStorage: 'memory',
  })
  try {
    const registered = await client.register({ username, email, password })
    verify(
      registered.user.email === email,
      'The published client did not register the fixture user.',
    )
    await client.logout()
    for (const recipient of [email, unknown]) {
      const response = await post(origin, forgotPath, { email: recipient })
      verify(response.status === 200, 'Password recovery must succeed for both recipient cases.')
      const result = await response.json()
      verify(
        result.success === true && Object.keys(result).length === 1,
        'Password recovery must return the same public response for both recipient cases.',
      )
    }
    const token = await readResetCredential(mailpit, email, origin)
    verify(
      !(await findRecipientMail(mailpit, unknown)).length,
      'Password recovery emailed an unknown account.',
    )
    await client.confirmPasswordReset({ token, password: replacement })
    const replay = await post(origin, '/api/users/reset-password', { token, password })
    verify(replay.status === 401, 'A used reset credential remained valid.')
    verify(
      (await replay.json()).errorKey === 'user.error.invalidToken',
      'Reset replay returned the wrong error.',
    )
    const oldLogin = await post(origin, '/api/users/log-in', { email, password })
    verify(oldLogin.status === 403, 'The old password still signs in.')
    const loggedIn = await client.login({ email, password: replacement })
    verify(
      loggedIn.user.id === registered.user.id,
      'The published client did not sign in with the replacement password.',
    )
  } finally {
    client.destroy()
    await removeFixtureMail(mailpit, [email, unknown])
  }
}

async function main() {
  verify(
    !process.env.MLCL_GO_RUNTIME_DIR,
    'Clear MLCL_GO_RUNTIME_DIR to verify the signed runtime pin.',
  )
  const mailpit = loopbackMailpit()
  const port = process.env.MOLECULE_TEST_MAILPIT_SMTP_PORT ?? '1025'
  verify(
    /^\d+$/.test(port) && Number(port) > 0 && Number(port) <= 65535,
    'Mailpit SMTP requires a valid port.',
  )
  const registry = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-delivery-'))
  const project = join(root, 'go-api')
  try {
    const origin = await loopbackOrigin()
    const vapid = createECDH('prime256v1')
    vapid.generateKeys()
    const publicKey = vapid.getPublicKey().toString('base64url')
    const env = {
      HOST: '127.0.0.1',
      PORT: origin.port,
      DATABASE_PATH: join(project, 'go-delivery.sqlite'),
      DATABASE_URL: '',
      JWT_SECRET: randomBytes(32).toString('hex'),
      SECURE_COOKIES: 'false',
      PARTITIONED_COOKIES: 'false',
      APP_ORIGIN: origin.origin,
      EMAIL_FROM: `go-delivery-${randomUUID()}@example.test`,
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: port,
      SMTP_TLS: 'plain',
      SMTP_USER: '',
      SMTP_PASSWORD: '',
      SMTP_ACCESS_TOKEN: '',
      VAPID_EMAIL: `go-delivery-${randomUUID()}@example.test`,
      VAPID_PUBLIC_KEY: publicKey,
      VAPID_PRIVATE_KEY: vapid.getPrivateKey().toString('base64url'),
    }
    await runCLI(
      ['create', project, '--type', 'api', '--backend', 'go', '--skip-install', '--no-verify'],
      root,
      env,
      'Create the Go scaffold',
    )
    await verifyPin(project, env, registry.goApi)
    await run('go', ['mod', 'tidy'], project, env, 'Prepare the default Go scaffold')
    const baseline = await check(project, env, ['build'])
    await withServer(baseline, project, env, origin, async () => {
      const unconfigured = await fetch(new URL(pushPath, origin), {
        signal: AbortSignal.timeout(3_000),
      })
      verify(
        unconfigured.status === 404 &&
          (await unconfigured.json()).errorKey === 'device.error.pushNotConfigured',
        'The default Device route must keep Web Push disabled.',
      )
      const absent = await post(origin, forgotPath, { email: 'go-unconfigured@example.test' })
      verify(
        absent.status === 405,
        `The default user routes should leave password recovery POSTs unavailable (got ${absent.status}).`,
      )
    })
    await runCLI(
      ['add', ...providers, '--inject', '--no-install'],
      project,
      env,
      'Inject SMTP and Web Push',
    )
    await verifyPin(project, env, registry.goApi)
    const selection = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
    verify(
      providers.every((provider) => selection.injected.includes(provider)),
      'The Go providers were not injected.',
    )
    await run('go', ['mod', 'tidy'], project, env, 'Prepare the injected Go scaffold')
    const binary = await check(project, env, ['typecheck', 'lint', 'build', 'unit'])
    await startupMustFail(binary, project, env, 'SMTP_HOST', '', /SMTP_HOST/)
    await startupMustFail(binary, project, env, 'VAPID_PRIVATE_KEY', 'invalid', /VAPID|Web Push/i)
    await withServer(binary, project, env, origin, () => verifyDelivery(origin, mailpit, publicKey))
    console.log(
      'Go SQLite delivery passed with scoped Mailpit, one-use password resets and Web Push public key.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await main()
} catch (error) {
  // Process output, response bodies and URLs can contain credentials.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go delivery verifier failed.',
  )
  process.exitCode = 1
}
