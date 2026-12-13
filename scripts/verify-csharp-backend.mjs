/** Build fresh CLI projects and exercise the generated React browser journey. */
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const root = await mkdtemp(join(tmpdir(), 'mlcl-dotnet-'))
const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const output = resolve(process.env.CSHARP_RECEIPT ?? 'csharp-browser-e2e-receipt.json')
const command = async (cwd, ...args) =>
  (
    await execa(process.execPath, [cli, ...args], {
      cwd,
      stderr: 'inherit',
      env: { DO_NOT_TRACK: '1' },
    })
  ).stdout
const projects = ['api', 'full-stack']
const origin = 'http://127.0.0.1:5187'
const env = {
  MOLECULE_LISTEN_ADDR: '127.0.0.1:4217',
  VITE_HOST: '127.0.0.1',
  VITE_PORT: '5187',
  VITE_API_URL: '',
  VITE_OPEN: 'false',
  BROWSER: 'none',
  APP_BASE: origin,
  MOL_E2E_PROVIDER: 'playwright',
  MOLECULE_REALTIME_PUBLIC_ROOMS: '1',
  MOLECULE_REALTIME_ORIGIN: origin,
  MOL_CSHARP_E2E_REALTIME: '1',
  MOL_CSHARP_E2E_COMMENTS: '1',
  MOL_CSHARP_E2E_LINKS: '1',
  MOL_CSHARP_E2E_PROJECTS: '1',
  MOL_CSHARP_E2E_FACTORS: '1',
  MOL_CSHARP_E2E_PAYMENTS: '1',
  MOL_CSHARP_E2E_DEVICE: '1',
  MOL_CSHARP_E2E_NOTIFICATIONS: '1',
  PaymentPlans__0__PlanKey: '',
  PaymentPlans__1__PlanKey: 'pro',
  PaymentPlans__1__PlatformKey: 'stripe',
  PaymentPlans__1__PlatformProductId: 'price_pro',
  OAUTH_GOOGLE_CLIENT_ID: 'chromium-fixture',
  OAUTH_GOOGLE_AUTHORIZE_URL: 'https://oauth.example.invalid/authorize',
  OAUTH_GOOGLE_TOKEN_URL: 'https://oauth.example.invalid/token',
  OAUTH_REQUIRE_STATE: 'true',
}
const children = []
async function ready(path) {
  for (let attempt = 0; attempt < 120; attempt++) {
    const response = await fetch(origin + path, { signal: AbortSignal.timeout(2000) }).catch(
      () => null,
    )
    if (response?.ok && (path === '/' || (await response.json()).status === 'ok')) return
    await delay(500)
  }
  throw new Error('Vite or ASP.NET Core did not start')
}
try {
  for (const type of projects) {
    const cwd = join(root, type)
    const stack = type === 'full-stack'
    const flags = stack ? ['--language', 'csharp', '--framework', 'react'] : ['--backend', 'csharp']
    const created = JSON.parse(
      await command(
        root,
        'create',
        cwd,
        '--type',
        type,
        ...flags,
        '--no-interactive',
        '--no-verify',
        '--json',
      ),
    )
    assert.equal(created.backend, 'csharp')
    assert.deepEqual(created.pendingSetup, [])
    await command(
      cwd,
      'add',
      '@molecule/api-resource-comment',
      '@molecule/api-resource-project',
      '@molecule/api-resource-task',
      '@molecule/api-resource-course',
      '@molecule/api-resource-device',
      '@molecule/api-resource-notification',
      '@molecule/api-notifications-preferences',
      '@molecule/api-resource-bookmark',
      '@molecule/api-resource-follow',
      '@molecule/api-resource-reaction',
      '@molecule/api-process-lifecycle-express',
      '@molecule/api-git-provider-github',
      '@molecule/api-error-tracking-console',
      '@molecule/api-content-markdown',
      '@molecule/api-upstream-balancer-default',
      '@molecule/api-activity',
      '@molecule/api-activity-console',
      '@molecule/api-logger-console',
      '@molecule/api-middleware-validation',
      '@molecule/api-ai-quiz-generation',
      '@molecule/api-email-templates',
      '@molecule/api-payments-capture',
      '@molecule/api-quiz-grading',
      '@molecule/api-ai-decisions-laya',
      '@molecule/api-geolocation-molecule',
      '@molecule/api-audit-file',
      '@molecule/api-multi-tenancy-schema',
      '@molecule/api-feature-flags-database',
      '@molecule/api-text-provenance-overlap',
      '@molecule/api-web-search-molecule',
      '@molecule/api-web-content-molecule',
      '@molecule/api-image-molecule',
      '@molecule/api-ai-image-generation-molecule',
      '@molecule/api-ai-embeddings-molecule',
      '@molecule/api-ai-classification-llm',
      '@molecule/api-ai-summarization-llm',
      '@molecule/api-ai-translation-llm',
      '@molecule/api-ai-speech-llm',
      '@molecule/api-ocr-llm',
      '@molecule/api-http-fetch',
      '@molecule/api-ai-rag-llm',
      '@molecule/api-uploads-filesystem',
      '@molecule/api-encryption-aes',
      '@molecule/api-jwt-jsonwebtoken',
      '@molecule/api-config-env',
      '@molecule/api-i18n-simple',
      '@molecule/api-permissions-custom',
      '@molecule/api-middleware-cors-express',
      '@molecule/api-middleware-cookie-parser-express',
      '@molecule/api-middleware-body-parser-express',
      '@molecule/api-content-moderation-openai',
      '@molecule/api-emails-inbound-mailgun',
      '@molecule/api-monitoring-default',
      '@molecule/api-notification-center-database',
      '@molecule/api-uptime-molecule',
      '@molecule/api-entitlements',
      '@molecule/api-database',
      '@molecule/api-realtime',
      '@molecule/api-agent-transcript-autodetect',
      '@molecule/api-two-factor-otplib',
      '@molecule/api-oauth-client-generic',
      '@molecule/api-oauth-google',
      '@molecule/api-oauth-github',
      '@molecule/api-channel-capture',
      '@molecule/api-sms-capture',
      '@molecule/api-push-capture',
      '@molecule/api-webhook-capture',
      '@molecule/api-sitemap-xml',
      '@molecule/api-rate-limit',
      '@molecule/api-locales-ai',
      '@molecule/api-slug',
      '@molecule/api-realtime-ws',
      '@molecule/api-cache-memcached',
      '@molecule/api-search-meilisearch',
      '@molecule/api-ai-vector-store-chroma',
      '@molecule/api-queue-memory',
      '@molecule/api-emails-mailgun',
      '@molecule/api-secrets-env',
      '@molecule/api-analytics-posthog',
      '@molecule/api-ai-openai',
      '@molecule/api-password-bcrypt',
      '@molecule/api-middleware-request-logging',
      '--inject',
    )
    const manifest = join(cwd, stack ? 'api' : '', 'molecule.csharp.json')
    for (const [to, from] of [
      ['postgresql', 'sqlite'],
      ['sqlite', 'postgresql'],
    ]) {
      await command(
        cwd,
        'swap',
        '@molecule/api-database-' + to,
        '--replace',
        '@molecule/api-database-' + from,
      )
      assert.equal(JSON.parse(await readFile(manifest, 'utf8')).DatabaseProvider, to)
    }
    for (const [first, second] of [
      ['cache-memcached', 'cache-redis'],
      ['rate-limit-memory', 'rate-limit-redis'],
      ['cache-memcached', 'cache-memory'],
      ['search-meilisearch', 'search-typesense'],
      ['ai-vector-store-chroma', 'ai-vector-store-memory'],
      ['ai-vector-store-chroma', 'ai-vector-store-pgvector'],
      ['queue-memory', 'queue-rabbitmq'],
      ['audit-file', 'audit-database'],
      ['geolocation-molecule', 'geolocation-photon'],
      ['geolocation-molecule', 'geolocation-nominatim'],
      ['geolocation-molecule', 'geolocation-google'],
      ['geolocation-molecule', 'geolocation-mapbox'],
      ['web-search-molecule', 'web-search-brave'],
      ['sms-capture', 'sms-twilio'],
      ['sms-capture', 'sms-vonage'],
      ['ai-translation-llm', 'ai-translation-google'],
      ['ai-translation-llm', 'ai-translation-deepl'],
      ['ai-translation-llm', 'ai-translation-amazon'],
      ['emails-mailgun', 'emails-sendmail'],
      ['emails-mailgun', 'emails-ses'],
      ['ai-image-generation-molecule', 'ai-image-generation-openai'],
      ['ai-image-generation-molecule', 'ai-image-generation-stability'],
      ['ai-image-generation-molecule', 'ai-image-generation-minimax'],
      ['ocr-llm', 'ocr-tesseract'],
      ['ocr-llm', 'ocr-textract'],
      ['queue-memory', 'queue-redis'],
      ['webhook-capture', 'webhook-http'],
      ['webhook-capture', 'webhook-queue'],
      ['emails-mailgun', 'emails-sendgrid'],
      ['emails-mailgun', 'emails-capture'],
      ['analytics-posthog', 'analytics-mixpanel'],
      ['analytics-posthog', 'analytics-http'],
      ['activity-console', 'activity-http'],
      ['logger-console', 'logger-loglevel'],
      ['ai-openai', 'ai-deepseek'],
      ['ai-embeddings-molecule', 'ai-embeddings-openai'],
      ['ai-embeddings-molecule', 'ai-embeddings-gemini'],
      ['ai-decisions-laya', 'ai-decisions-llm'],
      ['http-fetch', 'http-axios'],
      ['ocr-llm', 'ocr-molecule'],
      ['ai-speech-llm', 'ai-speech-molecule'],
      ['ai-translation-llm', 'ai-translation-molecule'],
      ['ai-summarization-llm', 'ai-summarization-molecule'],
      ['ai-decisions-laya', 'ai-decisions-jeff'],
      ['ai-decisions-laya', 'ai-decisions-molecule'],
      ['password-bcrypt', 'password-scrypt'],
      ['uploads-filesystem', 'uploads-s3'],
      ['encryption-aes', 'encryption-webcrypto'],
      ['jwt-jsonwebtoken', 'jwt-webcrypto'],
      ['middleware-cors-express', 'middleware-cors-hono'],
      ['middleware-cookie-parser-express', 'middleware-cookie-parser-hono'],
      ['middleware-body-parser-express', 'middleware-body-parser-hono'],
      ['content-moderation-openai', 'content-moderation-molecule'],
      ['agent-transcript-autodetect', 'agent-transcript-codex'],
      ['secrets-env', 'secrets-doppler'],
    ]) {
      for (const [from, to] of [
        [first, second],
        [second, first],
      ]) {
        const previous = '@molecule/api-' + from
        const current = '@molecule/api-' + to
        await command(cwd, 'swap', current, '--replace', previous)
        const state = JSON.parse(await readFile(manifest, 'utf8'))
        assert.ok(state.injected.includes(current) && !state.injected.includes(previous))
        assert.ok(state.packages.includes(current) && !state.packages.includes(previous))
      }
    }
    const checked = JSON.parse(await command(cwd, 'check', '--steps', 'lint,build,unit', '--json'))
    assert.equal(
      checked.ok,
      true,
      JSON.stringify(checked.results.map(({ name, status, errors }) => ({ name, status, errors }))),
    )
    for (const step of ['lint', 'build', 'unit']) {
      const names = stack ? [`${step} (api)`, `${step} (app)`] : [step]
      for (const name of names)
        assert.ok(
          checked.results.some((item) => item.name === name && item.status === 'passed'),
          name,
        )
    }
  }
  const cwd = join(root, 'full-stack')
  const app = join(cwd, 'app')
  const api = join(cwd, 'api')
  const server = execa(
    'dotnet',
    [
      'Molecule.Api/bin/Release/net10.0/Molecule.Api.dll',
      '--contentRoot',
      join(api, 'Molecule.Api'),
    ],
    { cwd: api, env: { ...env, ASPNETCORE_ENVIRONMENT: 'Development' }, reject: false },
  )
  const vite = execa(
    process.execPath,
    [join(cwd, 'node_modules/vite/bin/vite.js'), '--strictPort'],
    { cwd: app, env, reject: false },
  )
  children.push(server, vite)
  await ready('/')
  await ready('/health')
  const report = join(root, 'report.json')
  await execa(
    'npm',
    [
      'run',
      'test:e2e',
      '--',
      '--project=chromium',
      '--workers=1',
      '--retries=0',
      '--reporter=json',
    ],
    {
      cwd: app,
      env: { ...env, PLAYWRIGHT_JSON_OUTPUT_FILE: report },
      stdout: 'inherit',
      stderr: 'inherit',
    },
  )
  const { suites, stats } = JSON.parse(await readFile(report, 'utf8'))
  const spec = suites
    .find((s) => s.file === 'csharp-auth.spec.ts')
    ?.specs.find((s) => s.title === 'C# auth and profile survive a browser reload')
  const test = spec?.tests.find((t) => t.projectName === 'chromium')
  assert.equal(test?.status, 'expected')
  const result = test.results[0]
  assert.equal(result.status, 'passed')
  assert.equal(stats.unexpected, 0)
  const version = Buffer.from(
    result.attachments.find((a) => a.name === 'chromium-version').body,
    'base64',
  ).toString()
  assert.match(version, /^\d+(?:\.\d+){1,3}$/)
  const { revision, injected } = JSON.parse(
    await readFile(join(api, 'molecule.csharp.json'), 'utf8'),
  )
  assert.ok(
    injected.includes('@molecule/api-resource-comment') &&
      injected.includes('@molecule/api-realtime-ws'),
  )
  const receipt = {
    runtime: revision,
    mlcl: (await execa('git', ['rev-parse', 'HEAD'])).stdout,
    chromium: version,
    project: test.projectName,
    journey: spec.title,
    status: result.status,
    durationMs: result.duration,
    steps: result.steps.map((step) => step.title),
    injected,
  }
  assert.ok(receipt.steps.some((title) => title.includes('realtime presence')))
  assert.ok(receipt.steps.some((title) => title.includes('comment CRUD')))
  assert.ok(receipt.steps.some((title) => title.includes('Save bookmarks')))
  assert.ok(receipt.steps.some((title) => title.includes('Enroll a TOTP factor')))
  assert.ok(receipt.steps.some((title) => title.includes('Check OAuth state')))
  assert.ok(receipt.steps.some((title) => title.includes('Verify captured checkout')))
  assert.ok(receipt.steps.some((title) => title.includes('Rename the active device')))
  assert.ok(receipt.steps.some((title) => title.includes('Persist notification preferences')))
  assert.ok(receipt.steps.some((title) => title.includes('Manage projects and tasks')))
  await writeFile(output, JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx' })
  console.log('Passed Chromium journey on ASP.NET Core', revision)
} finally {
  for (const child of children) child.kill('SIGTERM')
  await Promise.allSettled(children)
  await rm(root, { recursive: true, force: true })
}
