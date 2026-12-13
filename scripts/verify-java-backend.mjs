/** Build clean JVM projects and keep only a receipt from a passing live Chromium run. */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { text } from 'node:stream/consumers'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath, URLSearchParams } from 'node:url'

import { execa } from 'execa'

const bin = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const output = resolve(process.env.MOLECULE_JAVA_BROWSER_RECEIPT ?? 'java-browser-e2e-receipt.json')
const root = await mkdtemp(join(tmpdir(), 'java-scaffolds-'))
const children = []
const jwtSecret = randomBytes(48).toString('hex')
const encryptionKey = randomBytes(32).toString('hex')
const fixtures = []
async function oauthFixture(origin) {
  const secret = randomBytes(32).toString('hex')
  const token = randomBytes(32).toString('hex')
  const codes = new Map()
  const server = createHttpServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    const params = url.searchParams
    const reply = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(data))
    }
    if (
      req.method === 'GET' &&
      url.pathname === '/authorize' &&
      params.get('client_id') === 'java-browser' &&
      params.get('redirect_uri') === origin + '/' &&
      params.get('code_challenge_method') === 'S256' &&
      params.get('code_challenge') &&
      params.get('state')
    ) {
      const code = randomBytes(16).toString('hex')
      codes.set(code, params.get('code_challenge'))
      const target = new URL(origin)
      target.searchParams.set('testCode', code)
      target.searchParams.set('testState', params.get('state'))
      res.writeHead(302, { location: target.href })
      res.end()
      return
    }
    if (req.method === 'POST' && url.pathname === '/token') {
      const form = new URLSearchParams(await text(req))
      const code = form.get('code')
      const expected = codes.get(code)
      codes.delete(code)
      if (
        form.get('client_secret') === secret &&
        form.get('client_id') === 'java-browser' &&
        form.get('redirect_uri') === origin + '/' &&
        expected &&
        createHash('sha256')
          .update(form.get('code_verifier') ?? '')
          .digest('base64url') === expected
      )
        return reply(200, { access_token: token })
    }
    if (
      req.method === 'GET' &&
      url.pathname === '/user' &&
      req.headers.authorization === 'Bearer ' + token
    )
      return reply(200, {
        id: 4123,
        name: 'OAuth Visitor',
        username: 'visitor',
        email: 'oauth@example.invalid',
        confirmed_at: '2025-01-03T00:00:00Z',
      })
    return reply(400, { error: 'invalid_request' })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  fixtures.push(server)
  const base = 'http://127.0.0.1:' + server.address().port
  return {
    APP_ORIGIN: origin,
    OAUTH_GITLAB_CLIENT_ID: 'java-browser',
    OAUTH_GITLAB_CLIENT_SECRET: secret,
    OAUTH_GITLAB_AUTHORIZE_URL: base + '/authorize',
    OAUTH_GITLAB_TOKEN_URL: base + '/token',
    OAUTH_GITLAB_USER_URL: base + '/user',
  }
}
async function port() {
  const listener = createServer()
  listener.listen(0, '127.0.0.1')
  await once(listener, 'listening')
  const number = listener.address().port
  await new Promise((done) => listener.close(done))
  return number
}
async function run(cwd, ...args) {
  const result = await execa(process.execPath, [bin, ...args], {
    cwd,
    stderr: 'inherit',
    env: {
      JWT_SECRET: jwtSecret,
      ENCRYPTION_KEY: encryptionKey,
      OPENAI_BASE_URL: 'https://127.0.0.1:1',
      OPENAI_API_KEY: 'fixture',
      AXIOM_TOKEN: '',
      MOLECULE_ANALYTICS_URL: '',
    },
    reject: false,
  })
  if (result.failed) {
    if (args[0] === 'check') console.error(result.stdout)
    throw new Error(`mlcl ${args[0]} failed with status ${result.exitCode}`)
  }
  return result.stdout
}
async function boot(cwd, command, args, env, url) {
  const child = spawn(command, args, {
    cwd,
    env: {
      ...process.env,
      JWT_SECRET: jwtSecret,
      ENCRYPTION_KEY: encryptionKey,
      OPENAI_BASE_URL: 'https://127.0.0.1:1',
      OPENAI_API_KEY: 'fixture',
      AXIOM_TOKEN: '',
      MOLECULE_ANALYTICS_URL: '',
      ...env,
    },
    stdio: 'inherit',
  })
  children.push(child)
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`${command} exited before readiness`)
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) })
      if (response.ok) return
    } catch (error) {
      if (
        !['ECONNREFUSED', 'ECONNRESET'].includes(error.cause?.code) &&
        error.name !== 'TimeoutError'
      )
        throw error
    }
    await delay(500)
  }
  throw new Error(`Readiness failed for ${url}`)
}
async function verify(type, database) {
  const full = type === 'full-stack'
  const dir = join(root, full ? 'paired-' + database : 'standalone')
  const api = full ? join(dir, 'api') : dir
  const created = JSON.parse(
    await run(
      root,
      'create',
      dir,
      full ? '--backend' : '--language',
      'java',
      '--type',
      type,
      '--no-interactive',
      '--no-verify',
      '--json',
    ),
  )
  assert.equal(created.backend, 'java')
  assert.equal(created.ok, true)
  if (full) assert.equal(created.framework, 'react')
  for (const pkg of ['resource-comment', 'realtime-ws'])
    await run(dir, 'add', '@molecule/api-' + pkg, '--inject')
  const modules = [
    'slug',
    'cache',
    'locales-cache',
    'feature-flags',
    'sms',
    'queue',
    'emails',
    'payments',
    'two-factor',
    'ocr',
    'pdf',
    'document-text',
    'image',
    'screenshots',
    'channel',
    'text-provenance',
    'webhook',
    'geolocation',
    'flights',
    'hotels',
    'travel',
    'web-content',
    'web-search',
    'ai-image-generation',
    'ai-speech',
    'ai-summarization',
    'ai-classification',
    'ai-rag',
    'ai-translation',
    'payroll-tax-us',
    'ai-embeddings',
    'agent-transcript',
    'entitlements',
    'uptime',
    'i18n',
    'ai-decisions',
    'oauth',
    'uploads',
    'audit',
    'permissions',
    'encryption',
    'notifications',
    'sitemap',
    'content',
    'deploy-rollout',
    'monitoring',
    'upstream-balancer',
    'model-hosting',
    'process-lifecycle',
    'push-notifications',
    'database',
    'middleware-validation',
    'search',
    'realtime',
    'email-templates',
    'secrets',
    'error-tracking',
    'feed-podcast',
    'feed-rss',
    'quiz-grading',
    'realtime-rooms',
    'semantic-search',
    'staging-state',
    'crypto-prices',
    'equity-prices',
    'weather',
    'fx-rates',
    'leaderboard',
    'shipping',
    'scheduler',
    'middleware-cors',
    'middleware-cookie-parser',
    'middleware-body-parser',
    'middleware-request-logging',
    'ai-image-generation-pipeline',
  ].map((name) => '@molecule/api-' + name)
  const additions = [
    ...modules,
    ...[
      'notifications-preferences',
      'streak',
      'payments-capture',
      'reputation',
      'resource-address',
      'resource-task',
      'resource-journal-entry',
      'resource-follow',
      'resource-bookmark',
      'resource-reaction',
      'feature-flags-database',
      'audit-file',
      'two-factor-otplib',
      'ocr-molecule',
      'pdf-molecule',
      'document-text-molecule',
      'image-molecule',
      'screenshots-molecule',
      'channel-capture',
      'link-preview',
      'oembed',
      'text-provenance-overlap',
      'webhook-capture',
      'web-search-molecule',
      'web-content-molecule',
      'geolocation-molecule',
      'flights-amadeus',
      'hotels-amadeus',
      'travel-amadeus',
      'search-sqlite',
      'ai-decisions-molecule',
      'ai-summarization-molecule',
      'ai-speech-molecule',
      'ai-image-generation-molecule',
      'i18n-simple',
      'uptime-fetch',
      'agent-transcript-autodetect',
      'ai-decisions-jeff',
      'ai-openai',
      'ai-rag-llm',
      'ai-summarization-llm',
      'ai-decisions-llm',
      'ai-classification-llm',
      'ai-translation-llm',
      'oauth-gitlab',
      'uploads-filesystem',
      'permissions-custom',
      'error-tracking-console',
      'notifications-webhook',
      'notifications-slack',
      'sitemap-xml',
      'content-markdown',
      'deploy-rollout-default',
      'monitoring-default',
      'process-lifecycle-express',
      'upstream-balancer-default',
      'activity-console',
    ].map((name) => '@molecule/api-' + name),
  ]
  await run(dir, 'add', ...additions, '--inject')
  const manifest = join(api, 'molecule.java.json')
  const settings = join(api, 'spring-boot/src/main/resources/molecule.properties')
  const before = await Promise.all([manifest, settings].map((path) => readFile(path, 'utf8')))
  const injected = JSON.parse(before[0]).injected
  for (const name of additions) assert.ok(injected.includes(name), name)
  assert.ok(before[1].includes('molecule.modules=' + modules.join(',')))
  const rejected = await execa(
    process.execPath,
    [bin, 'add', '@molecule/api-unavailable-java-contract', '--inject'],
    { cwd: dir, reject: false },
  )
  assert.ok(rejected.failed)
  assert.match(rejected.stderr, /Unsupported Java package/)
  assert.deepEqual(
    await Promise.all([manifest, settings].map((path) => readFile(path, 'utf8'))),
    before,
  )
  const swap = async (from, to) => {
    await run(dir, 'swap', '@molecule/api-' + to, '--replace', '@molecule/api-' + from)
    const file = JSON.parse(await readFile(join(api, 'molecule.java.json'), 'utf8'))
    assert.ok(file.injected.includes('@molecule/api-' + to))
    assert.ok(!file.packages.includes('@molecule/api-' + from))
  }
  await swap('payments-capture', 'payments-apple')
  await swap('payments-apple', 'payments-google')
  await swap('channel-capture', 'channel-discord')
  await swap('channel-discord', 'channel-slack')
  await swap('channel-slack', 'channel-telegram')
  await swap('channel-telegram', 'channel-messenger')
  await swap('channel-messenger', 'channel-whatsapp')
  await swap('channel-whatsapp', 'channel-capture')
  await swap('payments-google', 'payments-revenuecat')
  await swap('payments-revenuecat', 'payments-stripe')
  await swap('ai-translation-llm', 'ai-translation-molecule')
  await swap('ai-translation-molecule', 'ai-translation-google')
  await swap('search-sqlite', 'search-postgres')
  if (database === 'sqlite') await swap('search-postgres', 'search-sqlite')
  if (database === 'sqlite') await swap('ai-translation-google', 'ai-translation-deepl')
  if (database === 'sqlite') await swap('payments-stripe', 'payments-paypal')
  await swap('geolocation-molecule', 'geolocation-google')
  await swap('geolocation-google', 'geolocation-mapbox')
  await swap('geolocation-mapbox', 'geolocation-nominatim')
  if (database === 'sqlite') await swap('geolocation-nominatim', 'geolocation-photon')
  if (database === 'sqlite') await swap('ocr-molecule', 'ocr-llm')
  await swap('database-sqlite', 'database-mysql')
  await swap('database-mysql', 'database-sqlite')
  await swap('database-sqlite', 'database-postgresql')
  if (database === 'sqlite') await swap('database-postgresql', 'database-sqlite')
  for (const [first, second] of [
    ['ai-embeddings-openai', 'ai-embeddings-molecule'],
    ['push-capture', 'push-notifications-molecule'],
    ['crypto-prices-coingecko', 'crypto-prices-coinmarketcap'],
    [
      'equity-prices-alpha-vantage',
      database === 'sqlite' ? 'equity-prices-iex' : 'equity-prices-polygon',
    ],
    ['weather-open-meteo', 'weather-openweather'],
    ['fx-rates-ecb', 'fx-rates-openexchange'],
    ['jwt-jsonwebtoken', 'jwt-webcrypto'],
    [
      'ai-vector-store-memory',
      database === 'sqlite' ? 'ai-vector-store-chroma' : 'ai-vector-store-pgvector',
    ],
    ['encryption-webcrypto', 'encryption-aes'],
    ['password-bcrypt', 'password-scrypt'],
    ['rate-limit-memory', 'rate-limit-redis'],
    ['sms-capture', 'sms-twilio'],
    ['logger-console', 'logger-loglevel'],
    ['cache-memcached', 'cache-redis'],
    ['emails-resend', 'emails-sendgrid'],
    ['analytics-mixpanel', 'analytics-posthog'],
    ['secrets-env', 'secrets-doppler'],
    ['queue-memory', 'queue-rabbitmq'],
  ]) {
    await run(dir, 'add', '@molecule/api-' + first, '--inject')
    await swap(first, second)
    if (database === 'sqlite') await swap(second, first)
  }
  if (database === 'postgresql') {
    await run(dir, 'add', '@molecule/api-instance-leadership-postgresql', '--inject')
    await swap('analytics-posthog', 'analytics-http')
  } else {
    await swap('analytics-mixpanel', 'analytics-axiom')
    await swap('logger-console', 'logger-axiom')
  }
  const check = JSON.parse(
    await run(dir, 'check', '--steps', 'typecheck,lint,build,unit', '--json'),
  )
  assert.equal(
    check.ok,
    true,
    JSON.stringify(check.results.map(({ name, status }) => ({ name, status }))),
  )
  for (const target of full ? [' (api)', ' (app)'] : ['']) {
    for (const kind of ['typecheck', 'lint', 'build', 'unit']) {
      assert.ok(
        check.results.some((r) => r.name === kind + target && r.status === 'passed'),
        kind + target,
      )
    }
  }
  const config = JSON.parse(await readFile(join(api, 'molecule.java.json'), 'utf8'))
  assert.match(config.revision, /^[0-9a-f]{40}$/)
  assert.ok(config.injected.includes('@molecule/api-database-' + database))
  const vite = await port()
  const origin = `http://127.0.0.1:${vite}`
  const session = {
    ...(full ? await oauthFixture(origin) : {}),
    JWT_EXPIRES_TIME: database === 'sqlite' ? '900' : '1200',
    JWT_REFRESH_TIME: '2500',
  }
  const address = `127.0.0.1:${await port()}`
  await boot(
    api,
    'java',
    ['-jar', 'spring-boot/target/application.jar', '--server.port=' + address.split(':')[1]],
    session,
    `http://${address}/health`,
  )
  const probe = async (path, code, status) => {
    const response = await fetch(`http://${address}/health/${path}`)
    assert.equal(response.status, code)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const body = await response.json()
    assert.equal(body.status, status)
    if (path === 'ready') assert.equal(body.warm, true)
  }
  await probe('live', 200, 'live')
  await probe('ready', 503, 'not_ready')
  await probe('ready', 200, 'ready')
  const receipt = {
    type,
    runtimeCommit: config.revision,
    packages: config.injected,
    checks: check.results.map((item) => item.name),
  }
  if (!full) return receipt
  const app = join(dir, 'app')
  const env = {
    MOLECULE_LISTEN_ADDR: address,
    VITE_API_URL: '',
    VITE_PORT: String(vite),
    BROWSER: 'none',
    APP_BASE: origin,
    MOL_E2E_PROVIDER: 'playwright',
    ...session,
    MOL_JAVA_E2E_ALGORITHM: database === 'sqlite' ? 'RS256' : 'HS256',
    MOL_JAVA_E2E_SESSION_RENEWAL: '1',
    MOL_JAVA_E2E_SOCIAL: '1',
    MOL_JAVA_E2E_PERSONAL: '1',
    MOL_JAVA_E2E_COMMENTS: '1',
    MOL_JAVA_E2E_TOTP: '1',
    MOL_JAVA_E2E_OAUTH: '1',
    MOL_JAVA_E2E_REALTIME: '1',
  }
  await boot(
    app,
    process.execPath,
    [
      join(dir, 'node_modules/vite/bin/vite.js'),
      '--host',
      '127.0.0.1',
      '--port',
      String(vite),
      '--strictPort',
    ],
    env,
    origin,
  )
  const report = join(dir, 'chromium.json')
  await execa(
    join(dir, 'node_modules/.bin/playwright'),
    ['test', 'e2e/java-auth.spec.ts', '--project=chromium', '--reporter=list,json', '--workers=1'],
    { cwd: app, env: { ...env, PLAYWRIGHT_JSON_OUTPUT_FILE: report }, stdio: 'inherit' },
  )
  const parsed = JSON.parse(await readFile(report, 'utf8'))
  assert.equal(parsed.stats.expected, 1)
  assert.equal(parsed.stats.unexpected + parsed.stats.skipped + parsed.stats.flaky, 0)
  const spec = parsed.suites[0].specs[0]
  const test = spec.tests[0]
  assert.equal(test.projectName, 'chromium')
  const result = test.results[0]
  assert.equal(result.status, 'passed')
  const version = Buffer.from(
    result.attachments.find((a) => a.name === 'chromium-version').body,
    'base64',
  ).toString()
  assert.match(version, /^\d+(?:\.\d+){1,3}$/)
  const steps = result.steps.map((step) => step.title)
  for (const title of [
    'Register through the signup page',
    'Restore the live session on a document reload',
    'Edit and reload the profile settings',
    'Renew an aged session through Chromium cookies',
    'Change the password and keep the active browser session',
    'Observe shared realtime presence through the Vite WebSocket',
    'Exercise injected comment CRUD and rate limiting from Chromium',
    'Read and export an encrypted journal after reload',
    'Persist bookmarks and reactions through a reload',
    'Persist address defaults and completed tasks across a reload',
    'Sign out and clear the browser session',
    'Require sign-in after browsing to private routes',
    'Reject an incorrect password on the login page',
    'Sign in with the updated password',
    'Enroll a second factor and reject replayed codes',
    'Exchange an OAuth code through a local PKCE provider',
  ])
    assert.ok(steps.includes(title), title)
  const { version: playwrightVersion } = JSON.parse(
    await readFile(join(dir, 'node_modules/@playwright/test/package.json'), 'utf8'),
  )
  const errors = JSON.parse(
    Buffer.from(
      result.attachments.find((a) => a.name === 'browser-errors').body,
      'base64',
    ).toString(),
  )
  assert.deepEqual(errors, { uncaughtPageErrors: 0, unexpectedApiServerErrors: 0 })
  return {
    ...receipt,
    playwrightVersion,
    journey: {
      database,
      jwtAlgorithm: env.MOL_JAVA_E2E_ALGORITHM,
      browser: test.projectName,
      browserVersion: version,
      passed: parsed.stats.expected,
      failed: parsed.stats.unexpected,
      ...errors,
      authJourney: 'passed',
      twoFactor: 'passed',
      oauthFixture: 'passed',
      sessionRenewal: 'passed',
      realtimePresence: 'passed',
      bookmarkAndReaction: 'passed',
      encryptedJournal: 'passed',
      addressAndTask: 'passed',
      commentCrud: 'passed',
    },
  }
}
try {
  if (!process.env.GITHUB_ACTIONS) {
    const { stdout } = await execa('git', ['status', '--porcelain', '--untracked-files=no'])
    assert.equal(stdout, '', 'Commit tracked changes before recording a local browser receipt')
  }
  await rm(output, { force: true })
  const api = await verify('api', 'postgresql')
  const sqlite = await verify('full-stack', 'sqlite')
  const pg = await verify('full-stack', 'postgresql')
  assert.equal(api.runtimeCommit, sqlite.runtimeCommit)
  assert.equal(api.runtimeCommit, pg.runtimeCommit)
  assert.equal(sqlite.playwrightVersion, pg.playwrightVersion)
  const cliCommit =
    process.env.MOLECULE_CLI_COMMIT || (await execa('git', ['rev-parse', 'HEAD'])).stdout
  assert.match(cliCommit, /^[a-f0-9]{40}$/)
  await writeFile(
    output,
    JSON.stringify(
      {
        schemaVersion: 1,
        mode: 'client-e2e',
        apiServer: 'spring-boot',
        appServer: 'vite',
        framework: 'react',
        cliCommit,
        runtimeCommit: api.runtimeCommit,
        playwrightVersion: sqlite.playwrightVersion,
        run: process.env.GITHUB_RUN_ID
          ? `https://github.com/molecule-dev/mlcl/actions/runs/${process.env.GITHUB_RUN_ID}`
          : null,
        cases: [sqlite.journey, pg.journey],
      },
      null,
      2,
    ) + '\n',
  )
} finally {
  for (const server of fixtures) server.close()
  for (const child of children.reverse()) {
    if (child.exitCode !== null || child.signalCode) continue
    const stopped = once(child, 'exit')
    child.kill('SIGTERM')
    const timeout = setTimeout(() => child.kill('SIGKILL'), 10000)
    try {
      await stopped
    } finally {
      clearTimeout(timeout)
    }
  }
  await rm(root, { recursive: true, force: true })
}
