/** Run the generated Mix projects and the real Vite/Chromium application. */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const workspace = await mkdtemp(join(tmpdir(), 'elixir-'))
const env = {
  MOLECULE_ACTIVITY_URL: '',
  MIXPANEL_TOKEN: '',
  POSTHOG_API_KEY: '',
  AXIOM_TOKEN: '',
  DOPPLER_TOKEN: '',
  MOLECULE_VAULT_TOKEN: '',
  MOLECULE_TEST_MINIO: '1',
  AWS_S3_ENDPOINT: 'http://127.0.0.1:9010',
  AWS_S3_FORCE_PATH_STYLE: 'true',
  AWS_S3_REGION: 'us-east-1',
  AWS_S3_BUCKET: 'mlcl-test-' + randomBytes(12).toString('hex'),
  AWS_ACCESS_KEY_ID: 'localtest',
  AWS_SECRET_ACCESS_KEY: 'localtest',
  PGVECTOR_URL: 'postgres://postgres:postgres@127.0.0.1:5432/postgres',
  ENCRYPTION_KEY: randomBytes(32).toString('hex'),
  MOLECULE_TEST_VECTOR: '1',
  CHROMA_URL: 'http://127.0.0.1:8100',
  CHROMA_API_KEY: '',
  MOLECULE_TEST_SEARCH: '1',
  MEILISEARCH_URL: 'http://127.0.0.1:7700',
  MEILISEARCH_API_KEY: '',
  TYPESENSE_HOST: '127.0.0.1',
  TYPESENSE_PORT: '8108',
  TYPESENSE_PROTOCOL: 'http',
  TYPESENSE_API_KEY: 'localtest',
  RABBITMQ_URL: 'amqp://guest:guest@127.0.0.1:5672',
  SALT_ROUNDS: '10',
  JWT_EXPIRES_TIME: '1200',
  JWT_REFRESH_TIME: '1500',
}
const run = (cwd, command, ...args) =>
  execa(command, args, { cwd, env, stdout: 'inherit', stderr: 'inherit' })
const mlcl = (cwd, ...args) => run(cwd, process.execPath, cli, ...args)
async function port() {
  const listener = createServer()
  await new Promise((resolve, reject) =>
    listener.once('error', reject).listen(0, '127.0.0.1', resolve),
  )
  const value = listener.address().port
  await new Promise((resolve) => listener.close(resolve))
  return String(value)
}
async function ready(server, url) {
  for (let n = 0; n < 360; n++) {
    if (server.exitCode != null) throw new Error('Server stopped before ' + url)
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) })
      if (response.ok) return
    } catch (_error) {
      // Connection refused and timeouts are expected while the server starts.
    }
    await delay(500)
  }
  throw new Error('Timed out waiting for ' + url)
}
async function exercise(root, full) {
  const api = full ? join(root, 'api') : root
  await mlcl(
    workspace,
    'create',
    root,
    full ? '--backend' : '--language',
    'elixir',
    '--type',
    full ? 'full-stack' : 'api',
    '--no-interactive',
    '--no-verify',
    '--json',
  )
  const config = async () => JSON.parse(await readFile(join(api, 'molecule.elixir.json'), 'utf8'))
  const { runtime } = await config()
  assert.match(runtime, /^[a-f0-9]{40}$/)
  await execa(
    process.execPath,
    [fileURLToPath(new URL('./sync-elixir-catalog.mjs', import.meta.url)), '--check'],
    { env: { MOLECULE_CHECKOUT: join(api, 'deps', 'molecule_core') } },
  )
  const lock = await readFile(join(api, 'mix.lock'), 'utf8')
  for (const name of ['molecule_web', 'molecule_core'])
    assert(
      lock.split('\n').some((line) => line.includes('"' + name + '":') && line.includes(runtime)),
    )
  await mlcl(root, 'add', '@molecule/api-agent-transcript-autodetect', '--inject')
  await mlcl(root, 'add', '@molecule/api-ai-decisions-jeff', '--inject')
  assert.deepEqual((await config())['ai-decisions'], ['@molecule/api-ai-decisions-jeff'])
  assert((await config()).packages.includes('@molecule/api-agent-transcript'))
  assert((await config()).packages.includes('@molecule/api-ai-decisions'))
  await mlcl(root, 'add', '@molecule/api-oauth-github', '--inject')
  assert.deepEqual((await config()).oauth, ['@molecule/api-oauth-github'])
  assert((await config()).packages.includes('@molecule/api-oauth'))
  await mlcl(root, 'add', '@molecule/api-git-provider-github', '--inject')
  await mlcl(root, 'add', '@molecule/api-git-provider-gitea', '--inject')
  assert.deepEqual((await config())['git-provider'], [
    '@molecule/api-git-provider-gitea',
    '@molecule/api-git-provider-github',
  ])
  await mlcl(root, 'add', '@molecule/api-locales-user', '--inject')
  await mlcl(root, 'add', '@molecule/api-two-factor-otplib', '--inject')
  assert((await config()).packages.includes('@molecule/api-two-factor'))
  await mlcl(root, 'add', '@molecule/api-cache-memcached', '--inject')
  assert.equal((await config()).cache, '@molecule/api-cache-memcached')
  await mlcl(root, 'add', '@molecule/api-ai-openai')
  assert.deepEqual((await config()).ai, [])
  await mlcl(root, 'add', '@molecule/api-ai-openai', '--inject')
  assert.deepEqual((await config()).ai, ['@molecule/api-ai-openai'])
  for (const name of [
    'resource-review',
    'resource-tag',
    'streak',
    'resource-notification',
    'resource-device',
    'notifications-preferences',
    'resource-reaction',
    'geolocation-molecule',
    'web-search-molecule',
    'web-content-molecule',
    'document-text-molecule',
    'screenshots-molecule',
    'ocr-molecule',
    'ai-embeddings-molecule',
    'ai-image-generation-molecule',
    'ai-speech-molecule',
    'ai-rag-llm',
    'ai-document-extraction',
    'ai-classification-llm',
    'ai-email-composer',
    'ai-quiz-generation',
    'ai-image-generation-pipeline',
    'ai-moderation-pipeline',
    'ai-summarization-molecule',
    'ai-translation-molecule',
    'content-moderation-molecule',
    'image-molecule',
    'pdf-molecule',
    'fx-rates-ecb',
    'logger-pino',
    'drug-database-rxnorm',
    'nutrition-database-open-food-facts',
    'equity-prices-alpha-vantage',
    'crypto-prices-coingecko',
    'uploads-filesystem',
    'feed-podcast',
    'feed-rss',
    'feed-rss-parser',
    'uptime-fetch',
    'webhook-capture',
    'i18n-simple',
    'resource-address',
    'resource-bookmark',
    'resource-follow',
    'import-export-csv',
    'feature-flags-database',
    'notification-center-database',
    'sitemap-xml',
    'audit-file',
    'text-provenance-overlap',
    'http-fetch',
    'upstream-balancer-default',
    'activity-http',
    'encryption-aes',
    'ai-vector-store-memory',
    'monitoring-default',
    'sms-capture',
    'channel-capture',
    'push-capture',
  ])
    await mlcl(root, 'add', '@molecule/api-' + name, '--inject')
  await mlcl(root, 'add', '@molecule/api-search-meilisearch', '--inject')
  assert((await config()).packages.includes('@molecule/api-search'))
  await mlcl(root, 'add', '@molecule/api-permissions-custom', '--inject')
  await mlcl(root, 'add', '@molecule/api-weather-open-meteo', '--inject')
  assert((await config()).packages.includes('@molecule/api-permissions'))
  assert((await config()).packages.includes('@molecule/api-weather'))
  await mlcl(root, 'add', '@molecule/api-config-env', '--inject')
  assert.equal((await config()).config, '@molecule/api-config-env')
  for (const resource of ['address', 'bookmark', 'follow', 'reaction', 'review', 'tag']) {
    assert((await config()).packages.includes('@molecule/api-resource-' + resource))
  }
  // Build native dependencies separately so the check budget covers the generated project.
  await execa('mix', ['deps.compile'], {
    cwd: api,
    env: { ...env, MIX_ENV: 'test' },
    stdout: 'inherit',
    stderr: 'inherit',
  })
  await mlcl(root, 'check', '--steps', 'lint,unit')
  async function swap(category, from, to) {
    const prefix = category === 'email' ? 'emails' : category
    await mlcl(
      root,
      'swap',
      '@molecule/api-' + prefix + '-' + to,
      '--replace',
      '@molecule/api-' + prefix + '-' + from,
    )
    assert.equal((await config())[category], '@molecule/api-' + prefix + '-' + to)
  }
  await mlcl(root, 'add', '@molecule/api-ai-moonshot', '--inject')
  await mlcl(root, 'swap', '@molecule/api-ai-deepseek', '--replace', '@molecule/api-ai-moonshot')
  assert.deepEqual((await config()).ai, ['@molecule/api-ai-deepseek', '@molecule/api-ai-openai'])
  await mlcl(
    root,
    'swap',
    '@molecule/api-git-provider-gitlab',
    '--replace',
    '@molecule/api-git-provider-gitea',
  )
  assert.deepEqual((await config())['git-provider'], [
    '@molecule/api-git-provider-github',
    '@molecule/api-git-provider-gitlab',
  ])
  await mlcl(root, 'swap', '@molecule/api-oauth-google', '--replace', '@molecule/api-oauth-github')
  assert.deepEqual((await config()).oauth, ['@molecule/api-oauth-google'])
  assert(!(await config()).packages.includes('@molecule/api-oauth-github'))
  await swap('password', 'bcrypt', 'scrypt')
  await swap('agent-transcript', 'autodetect', 'markdown-chat')
  await mlcl(
    root,
    'swap',
    '@molecule/api-ai-decisions-liquid-d1',
    '--replace',
    '@molecule/api-ai-decisions-jeff',
  )
  assert.deepEqual((await config())['ai-decisions'], ['@molecule/api-ai-decisions-liquid-d1'])
  assert(!(await config()).packages.includes('@molecule/api-ai-decisions-jeff'))
  await swap('ai-embeddings', 'molecule', 'openai')
  await swap('content-moderation', 'molecule', 'openai')
  await mlcl(
    root,
    'swap',
    '@molecule/api-push-notifications-molecule',
    '--replace',
    '@molecule/api-push-capture',
  )
  assert.equal((await config())['push-notifications'], '@molecule/api-push-notifications-molecule')
  await swap('sms', 'capture', 'twilio')
  await swap('fx-rates', 'ecb', 'openexchange')
  await swap('crypto-prices', 'coingecko', 'coinmarketcap')
  await swap('uploads', 'filesystem', 'mirror')
  await swap('webhook', 'capture', 'http')
  await swap('web-search', 'molecule', 'brave')
  await swap('uptime', 'fetch', 'molecule')
  await swap('weather', 'open-meteo', 'openweather')
  await swap('rate-limit', 'memory', 'redis')
  await swap('jwt', 'jsonwebtoken', 'webcrypto')
  await swap('http', 'fetch', 'axios')
  await swap('encryption', 'aes', 'webcrypto')
  await swap('ai-vector-store', 'memory', 'chroma')
  await swap('search', 'meilisearch', 'typesense')
  await swap('geolocation', 'molecule', 'photon')
  await swap('equity-prices', 'alpha-vantage', 'iex')
  await swap('logger', 'pino', 'winston')
  await swap('ai-translation', 'molecule', 'google')
  await mlcl(
    root,
    'swap',
    '@molecule/api-ai-summarization-llm',
    '--replace',
    '@molecule/api-ai-summarization-molecule',
  )
  assert.deepEqual((await config())['ai-summarization'], ['@molecule/api-ai-summarization-llm'])
  await swap('email', 'mailgun', 'sendgrid')
  await swap('analytics', 'mixpanel', 'posthog')
  await swap('secrets', 'env', 'doppler')
  await swap('queue', 'memory', 'rabbitmq')
  await swap('audit', 'file', 'database')
  await swap('cache', 'memcached', 'redis')
  await swap('database', 'sqlite', 'postgresql')
  await run(api, 'mix', 'test')
  await swap('password', 'scrypt', 'bcrypt')
  await swap('agent-transcript', 'markdown-chat', 'codex')
  await swap('ai-embeddings', 'openai', 'molecule')
  await swap('content-moderation', 'openai', 'molecule')
  await swap('secrets', 'doppler', 'molecule')
  await mlcl(
    root,
    'swap',
    '@molecule/api-push-capture',
    '--replace',
    '@molecule/api-push-notifications-molecule',
  )
  assert.equal((await config())['push-notifications'], '@molecule/api-push-capture')
  await swap('sms', 'twilio', 'vonage')
  await swap('fx-rates', 'openexchange', 'ecb')
  await swap('crypto-prices', 'coinmarketcap', 'coingecko')
  await swap('uploads', 'mirror', 'encrypted')
  await swap('webhook', 'http', 'queue')
  await swap('web-search', 'brave', 'molecule')
  await swap('uptime', 'molecule', 'fetch')
  await swap('weather', 'openweather', 'open-meteo')
  await swap('jwt', 'webcrypto', 'jsonwebtoken')
  await swap('http', 'axios', 'fetch')
  await swap('rate-limit', 'redis', 'memory')
  await swap('encryption', 'webcrypto', 'aes')
  await swap('ai-vector-store', 'chroma', 'pgvector')
  await swap('search', 'typesense', 'meilisearch')
  await swap('geolocation', 'photon', 'nominatim')
  await swap('equity-prices', 'iex', 'polygon')
  await swap('logger', 'winston', 'axiom')
  await swap('ai-translation', 'google', 'deepl')
  await swap('email', 'sendgrid', 'capture')
  await swap('analytics', 'posthog', 'http')
  await swap('database', 'postgresql', 'mysql')
  await run(api, 'mix', 'test')
  await swap('ai-vector-store', 'pgvector', 'memory')
  await swap('database', 'mysql', 'postgresql')
  await swap('database', 'postgresql', 'sqlite')
  await swap('geolocation', 'nominatim', 'google')
  await swap('email', 'capture', 'resend')
  await swap('ai-translation', 'deepl', 'llm')
  await swap('analytics', 'http', 'axiom')
  await swap('uploads', 'encrypted', 's3')
  await run(api, 'mix', 'test')
  await swap('uploads', 's3', 'filesystem')
  await swap('sms', 'vonage', 'capture')
  await swap('webhook', 'queue', 'capture')
  await swap('geolocation', 'google', 'mapbox')
  await swap('email', 'resend', 'sendmail')
  await run(api, 'mix', 'test')
  await swap('geolocation', 'mapbox', 'molecule')
  await swap('equity-prices', 'polygon', 'alpha-vantage')
  await swap('email', 'sendmail', 'mailgun')
  await swap('logger', 'axiom', 'pino')
  await swap('ai-translation', 'llm', 'molecule')
  await mlcl(
    root,
    'swap',
    '@molecule/api-ai-summarization-molecule',
    '--replace',
    '@molecule/api-ai-summarization-llm',
  )
  assert.deepEqual((await config())['ai-summarization'], [
    '@molecule/api-ai-summarization-molecule',
  ])
  await swap('analytics', 'axiom', 'mixpanel')
  await swap('secrets', 'molecule', 'env')
  await swap('queue', 'rabbitmq', 'memory')
  await swap('audit', 'database', 'file')
  await swap('cache', 'redis', 'memcached')
  await run(api, 'mix', 'test')
  return runtime
}
async function browser(root, runtime) {
  const api = join(root, 'api')
  const app = join(root, 'app')
  await run(api, 'mix', 'compile', '--warnings-as-errors')
  const apiPort = await port()
  let vitePort = await port()
  while (vitePort === apiPort) vitePort = await port()
  const origin = 'http://127.0.0.1:' + vitePort
  const address = '127.0.0.1:' + apiPort
  const servers = []
  const start = (cwd, command, args, extra) => {
    const child = execa(command, args, {
      cwd,
      env: { ...env, ...extra },
      stdout: 'inherit',
      stderr: 'inherit',
      reject: false,
    })
    servers.push(child)
    return child
  }
  try {
    await ready(
      start(api, 'mix', ['phx.server'], { PORT: apiPort, MOLECULE_APP_ORIGIN: origin }),
      'http://' + address + '/health',
    )
    await ready(
      start(app, process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), '--strictPort'], {
        VITE_PORT: vitePort,
        VITE_HOST: '127.0.0.1',
        VITE_OPEN: 'false',
        VITE_API_URL: '',
        MOLECULE_LISTEN_ADDR: address,
      }),
      origin + '/health',
    )
    const report = join(workspace, 'chromium.json')
    const config = join(app, 'playwright.elixir.config.ts')
    await writeFile(
      config,
      `import {defineConfig} from '@playwright/test'
export default defineConfig({testDir:'./e2e',workers:1,retries:0,use:{baseURL:process.env.APP_BASE,launchOptions:{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}}})\n`,
      { flag: 'wx' },
    )
    await execa(
      process.execPath,
      [
        join(root, 'node_modules/@playwright/test/cli.js'),
        'test',
        '-c',
        config,
        'elixir-auth.spec.ts',
        '--reporter=line,json',
      ],
      {
        cwd: app,
        stdout: 'inherit',
        stderr: 'inherit',
        env: {
          ...env,
          APP_BASE: origin,
          PLAYWRIGHT_JSON_OUTPUT_FILE: report,
          MOL_ELIXIR_E2E_SESSION_RENEWAL: '1',
          MOL_ELIXIR_E2E_REALTIME: '1',
          MOL_ELIXIR_E2E_COMMENTS: '1',
          MOL_ELIXIR_E2E_RESOURCES: '1',
        },
      },
    )
    const result = JSON.parse(await readFile(report, 'utf8'))
    assert.equal(result.stats.expected, 1)
    assert.equal(result.stats.unexpected + result.stats.flaky + result.stats.skipped, 0)
    const test = result.suites[0].specs[0].tests[0].results[0]
    assert.equal(test.status, 'passed')
    const version = Buffer.from(
      test.attachments.find((item) => item.name === 'chromium-version').body,
      'base64',
    ).toString()
    assert.match(version, /^\d+(\.\d+){1,3}$/)
    const steps = test.steps.map((step) => step.title)
    for (const pattern of [
      /Register/,
      /Restore/,
      /Renew/,
      /profile/,
      /password/,
      /realtime/,
      /CRUD/,
      /threaded replies/,
      /bookmarks and follows/,
      /address defaults/,
      /reactions and review votes/,
      /tag administration/,
      /notification preferences/,
      /inbox defaults/,
      /current device/,
      /activity streaks/,
      /Sign out/,
      /private routes/,
    ])
      assert(
        steps.some((title) => pattern.test(title)),
        pattern.source,
      )
    const receipt = {
      runtime,
      commit: process.env.GITHUB_SHA,
      run: process.env.GITHUB_RUN_ID,
      browser: 'chromium',
      version,
      status: test.status,
      durationMs: test.duration,
      steps,
    }
    await writeFile('elixir-browser-e2e-receipt.json', JSON.stringify(receipt, null, 2) + '\n')
  } finally {
    for (const child of servers) child.kill('SIGTERM')
    await Promise.allSettled(servers)
  }
}
try {
  const api = await exercise(join(workspace, 'standalone'), false)
  const full = join(workspace, 'full')
  const runtime = await exercise(full, true)
  assert.equal(runtime, api)
  await browser(full, runtime)
} finally {
  await rm(workspace, { recursive: true, force: true })
}
