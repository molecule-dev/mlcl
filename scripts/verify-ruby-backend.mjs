/** Build fresh CLI projects, exercise provider changes and collect one live Chromium result. */
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

import { execa } from 'execa'

// Fixture device events must never be attributed to a developer analytics project.
delete process.env.MIXPANEL_TOKEN
delete process.env.POSTHOG_API_KEY
delete process.env.AXIOM_TOKEN

const cli = resolve(import.meta.dirname, '../bin/run.js')
const root = await mkdtemp(join(tmpdir(), 'ruby-conformance-'))
const standalone = join(root, 'ruby-api')
const stack = join(root, 'ruby-stack')
const api = join(stack, 'api')
const app = join(stack, 'app')
const receipt = resolve(process.env.MOLECULE_RUBY_BROWSER_RECEIPT ?? 'ruby-browser-e2e.json')
const run = (cwd, ...args) =>
  execa(process.execPath, [cli, ...args], { cwd, stdout: 'inherit', stderr: 'inherit' })
const manifest = async (dir) => JSON.parse(await readFile(join(dir, 'molecule.ruby.json'), 'utf8'))
const prefix = '@molecule/api-'

async function port() {
  const server = createServer()
  await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok))
  const number = server.address().port
  await new Promise((ok) => server.close(ok))
  return number
}

async function ready(url, server) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (typeof server.exitCode === 'number')
      throw new Error('Server exited before readiness: ' + url)
    if (
      await fetch(url, { signal: AbortSignal.timeout(2000) }).then(
        (r) => r.ok,
        () => false,
      )
    )
      return
    await delay(500)
  }
  throw new Error('Server did not answer: ' + url)
}

async function swap(cwd, dir, previous, next) {
  await run(cwd, 'swap', prefix + next, '--replace', prefix + previous)
  const { injected } = await manifest(dir)
  assert(injected.includes(prefix + next))
  assert(!injected.includes(prefix + previous))
}

async function verifyBonds(dir, expected) {
  const script = `
    require './config/environment'
    JSON.parse(ARGV.fetch(0)).each do |slot, expected|
      provider = Molecule::Bond.require(slot)
      namespace = slot == 'password' ? Molecule : Molecule::Providers
      namespace = Molecule::Providers::Sms if slot == 'sms' && expected != 'SmsCapture'
      abort "Wrong provider for #{slot}" unless provider.class == namespace.const_get(expected, false)
    end
    http_class = ARGV.fetch(2) == 'http-axios' ? Molecule::Providers::HttpAxios : Molecule::Providers::HttpFetch
    abort 'HTTP selection failed' unless Molecule::HTTP.client.is_a?(http_class)
    abort 'Missing factor provider' unless Molecule::Bond.require('two-factor').is_a?(Molecule::Providers::Totp)
    oauth = ARGV.fetch(3)
    adapter = Molecule::Bond.require(:oauth, oauth)
    abort 'Wrong OAuth provider' unless adapter.server_name == oauth
    ENV["OAUTH_#{oauth.upcase}_CLIENT_ID"] = 'scaffold-test'
    uri = URI(Molecule::OAuth.authorize(oauth, state: 'scaffold state', code_challenge: 'fixture'))
    query = URI.decode_www_form(uri.query).to_h
    abort 'Invalid OAuth URL' unless uri.host == "#{oauth}.com" && query['state'] == 'scaffold state' && query['code_challenge_method'] == 'S256'
    reader = Molecule::Bond.require('agent-transcript')
    abort 'Wrong transcript provider' unless reader.format == ARGV.fetch(4)
    parsed = reader.read(text: "## User\\nQuestion\\n## Assistant\\nAnswer")
    abort 'Failed transcript' unless parsed[:turns].map { |turn| turn[:text] } == %w[Question Answer]
    geo = Molecule::Bond.require(:geolocation)
    abort 'Wrong geolocation provider' unless geo.class.name.split('::').last.downcase == ARGV.fetch(5)
    distance = geo.distance({lat: 0, lng: 0}, {lat: 1, lng: 0})
    abort 'Invalid geodesic distance' unless (distance - 111.195).abs < 0.001
    abort 'Wrong search provider' unless Molecule::Bond.require('web-search').name == ARGV.fetch(6)
    i18n = Molecule::Bond.require(:i18n)
    i18n.add_translations('en', { 'greeting' => 'Hello' })
    abort 'Translation failed' unless i18n.t('greeting') == 'Hello'
    uptime = Molecule::Bond.require(:uptime)
    expected_uptime = ARGV.fetch(11) == 'fetch' ? Molecule::Providers::UptimeFetch : Molecule::Providers::Hosted::Monitor
    abort 'Wrong uptime transport' unless uptime.instance_of?(expected_uptime)
    classifier = Molecule::Bond.require('content-classifier')
    abort 'Wrong classifier' unless classifier.name == ARGV.fetch(12)
    push = Molecule::Bond.require('push-notifications')
    expected_push = ARGV.fetch(13) == 'capture' ? Molecule::Providers::PushCapture : Molecule::Providers::Hosted::Push
    abort 'Wrong push transport' unless push.instance_of?(expected_push)
    decisions = Molecule::Bond.require('ai-decisions')
    abort 'Wrong decision model' unless decisions.name == ARGV.fetch(9)
    permissions = Molecule::Bond.require(:permissions)
    custom = ARGV.fetch(10) == 'custom'
    expected_permissions = custom ? Molecule::Providers::Permissions::Custom : Molecule::Providers::Permissions::CasbinProvider
    abort 'Wrong permission engine' unless permissions.instance_of?(expected_permissions)
    permissions.create_role(name: 'editor', permissions: [{action: 'edit', resource: 'article'}])
    scope = 'news' if custom
    permissions.assign('reader', 'editor', scope)
    abort 'Missing grant' unless permissions.can('reader', 'edit', 'article', scope: scope)
    abort 'Cross-scope grant' if custom && permissions.can('reader', 'edit', 'article', scope: 'other')
    permissions.revoke('reader', 'editor', scope)
    abort 'Grant retained' if permissions.can('reader', 'edit', 'article', scope: scope)
    JSON.parse(ARGV.fetch(14)).each do |slot, name|
      selected = Molecule::Bond.require(slot).class.name.split('::').last.downcase
      abort "Wrong market data provider for #{slot}" unless selected == name.delete('-')
    end
    JSON.parse(ARGV.fetch(15)).each do |slot, name|
      abort "Wrong media provider for #{slot}" unless Molecule::Bond.require(slot).name == name
    end
    group = [{host: 'example.test', port: 80}, {host: 'example.test', port: 81}]
    balancer = Molecule::Bond.require('upstream-balancer')
    first = balancer.pick('site', group)
    abort 'Upstream retry selected the failed endpoint' if balancer.pick_retry('site', first, group) == first
    weather = Molecule::Bond.require(:weather)
    abort 'Wrong weather provider' unless weather.class.name.split('::').last.downcase == ARGV.fetch(7).delete('-')
    hook = Molecule::Bond.require(:webhook)
    expected_hook = ARGV.fetch(8) == 'http' ? Molecule::Providers::Hooks::Provider : Molecule::Providers::Hooks::Queued
    abort 'Wrong webhook provider' unless hook.instance_of?(expected_hook)
    registration = hook.register('https://hooks.example.org/orders', ['order.created'])
    abort 'Webhook registration failed' unless hook.list == [registration]
    hook.unregister(registration[:id])
    abort 'Webhook removal failed' unless hook.list.empty?
    payments = Molecule::Bond.require(:payments)
    abort 'Expected simulator' unless payments.is_a?(Molecule::Providers::PaymentsCapture)
    payments.update_subscription(userId: 'sample', newProductId: 'monthly')
    session = payments.captured.fetch(:checkoutSessions).first
    sub = payments.verify_subscription(session.fetch(:id))
    abort 'Invalid payment' unless sub.fetch(:productId) == 'monthly'
    hook = payments.build_webhook_request(type: 'customer.subscription.created', subscriptionId: sub.fetch(:transactionId))
    abort 'Event verification failed' unless payments.handle_webhook_event(hook).fetch(:type) == 'created'
    git = ARGV.fetch(1)
    abort 'Git provider mismatch' unless Molecule::GitProvider.providers.map(&:id) == [git]
    cache = Molecule::Bond.require(:cache)
    key = SecureRandom.uuid
    cache.set(key, false, ttl: 30)
    abort 'Cache round trip failed' unless cache.get(key) == false && cache.delete(key)
    limiter = Molecule::Bond.require('rate-limit')
    begin
      abort 'Rate limit failed to admit' unless limiter.consume(key, 1, { max: 1 })[:allowed]
      abort 'Rate limit overrun' if limiter.consume(key, 1, { max: 1 })[:allowed]
      limiter.refund(key)
      abort 'Rate limit refund failed' unless limiter.consume(key, 1, { max: 1 })[:allowed]
    ensure
      limiter.reset(key)
    end
    queue = Molecule::Bond.require(:queue)
    begin
      channel = queue.queue(key)
      id = channel.send_message(body: 'test')
      delivery = channel.receive.first
      abort 'Queue round trip failed' unless delivery.id == id && delivery.body == 'test'
      delivery.ack
      abort 'Acknowledgement failed' unless channel.receive.empty?
    ensure
      queue.delete_queue(key)
      queue.close
    end
  `
  const { injected } = await manifest(dir)
  const http = injected.find((name) => name.startsWith(prefix + 'http-')).slice(prefix.length)
  const git = injected
    .find((name) => name.startsWith(prefix + 'git-provider-'))
    .slice((prefix + 'git-provider-').length)
  const selected = (slot) =>
    injected
      .find((name) => name.startsWith(prefix + slot + '-'))
      .slice((prefix + slot + '-').length)
  await execa(
    'bundle',
    [
      'exec',
      'ruby',
      '-e',
      script,
      JSON.stringify(expected),
      git,
      http,
      selected('oauth'),
      selected('agent-transcript'),
      selected('geolocation'),
      selected('web-search'),
      selected('weather'),
      selected('webhook'),
      selected('ai-decisions'),
      selected('permissions'),
      selected('uptime'),
      selected('content-moderation'),
      selected('push'),
      JSON.stringify(
        Object.fromEntries(
          ['fx-rates', 'equity-prices', 'crypto-prices'].map((slot) => [slot, selected(slot)]),
        ),
      ),
      JSON.stringify(
        Object.fromEntries(['ai-embeddings', 'ai-speech'].map((slot) => [slot, selected(slot)])),
      ),
    ],
    {
      cwd: dir,
      env: { RAILS_ENV: 'test' },
    },
  )
}

async function verifyEncryption(cwd, dir) {
  await run(cwd, 'add', prefix + 'encryption-aes', '--inject')
  for (const [current, next, expected] of [
    ['encryption-aes', 'encryption-webcrypto', 'WebCrypto'],
    ['encryption-webcrypto', 'encryption-aes', 'Aes'],
  ]) {
    await swap(cwd, dir, current, next)
    const script = `
      require 'securerandom'
      ENV['ENCRYPTION_KEY'] = SecureRandom.hex(32)
      require './config/environment'
      cipher = Molecule::Bond.require(:encryption)
      abort 'Wrong encryption provider' unless cipher.class == Molecule::Providers.const_get(ARGV.fetch(0), false)
      ciphertext = cipher.encrypt('test', 'tenant')
      abort 'Encryption failed' unless cipher.decrypt(ciphertext, 'tenant') == 'test'
    `
    await execa('bundle', ['exec', 'ruby', '-e', script, expected], { cwd: dir })
  }
}

async function verifyUploads(cwd, dir) {
  await run(cwd, 'add', prefix + 'uploads-filesystem', '--inject')
  for (const [current, next, expected] of [
    ['uploads-filesystem', 'uploads-encrypted', 'EncryptedUploads'],
    ['uploads-encrypted', 'uploads-mirror', 'MirrorUploads'],
    ['uploads-mirror', 'uploads-filesystem', 'FilesystemUploads'],
  ]) {
    await swap(cwd, dir, current, next)
    const script = `
      require 'securerandom'
      require 'stringio'
      ENV['ENCRYPTION_KEY'] = SecureRandom.hex(32)
      require './config/environment'
      store = Molecule::Bond.require(:uploads)
      abort 'Unexpected storage provider' unless store.class == Molecule::Providers.const_get(ARGV.fetch(0), false)
      content = SecureRandom.random_bytes(8193)
      file = store.upload('file', StringIO.new(content), { mimeType: 'application/octet-stream', encoding: '7bit' })
      begin
        io = store.get_file(file.fetch(:id))
        abort 'Upload round trip failed' unless io.read == content
      ensure
        io&.close
        store.delete_file(file.fetch(:id))
      end
      abort 'Uploaded file survived deletion' if store.get_file(file.fetch(:id))
    `
    await execa('bundle', ['exec', 'ruby', '-e', script, expected], {
      cwd: dir,
      env: {
        FILE_UPLOAD_PATH: join(dir, 'uploads'),
        FILE_UPLOAD_MIRROR_PATH: join(dir, 'replica'),
      },
    })
  }
}

async function exercise(cwd, dir) {
  await run(cwd, 'add', prefix + 'resource-device')
  const project = await manifest(dir)
  assert(project.packages.includes(prefix + 'resource-device'))
  assert(!project.injected.includes(prefix + 'resource-device'))
  await execa('bundle', ['exec', 'rspec'], { cwd: dir, stdout: 'inherit', stderr: 'inherit' })
  await run(cwd, 'add', prefix + 'resource-comment', '--inject')
  const additions = [
    'resource-comment',
    'resource-wiki-page',
    'reputation',
    'notifications-preferences',
    'streak',
    'upstream-balancer-default',
    'ai-embeddings-molecule',
    'ai-speech-molecule',
    'resource-article',
    'resource-tag',
    'resource-address',
    'resource-task',
    'sms-capture',
    'content-moderation-molecule',
    'uptime-fetch',
    'push-capture',
    'permissions-custom',
    'ai-decisions-jeff',
    'resource-device',
    'weather-open-meteo',
    'fx-rates-ecb',
    'equity-prices-alpha-vantage',
    'crypto-prices-coingecko',
    'webhook-http',
    'i18n-simple',
    'geolocation-photon',
    'web-search-brave',
    'analytics-mixpanel',
    'payments-capture',
    'http-fetch',
    'two-factor-otplib',
    'git-provider-github',
    'oauth-github',
    'agent-transcript-autodetect',
  ].map((name) => prefix + name)
  await run(cwd, 'add', ...additions, '--inject')
  const updated = await manifest(dir)
  for (const name of additions) assert(updated.injected.includes(name))
  const swaps = [
    ['ai-embeddings-molecule', 'ai-embeddings-openai'],
    ['ai-embeddings-openai', 'ai-embeddings-gemini'],
    ['ai-speech-molecule', 'ai-speech-openai'],
    ['ai-speech-openai', 'ai-speech-elevenlabs'],
    ['uptime-fetch', 'uptime-molecule'],
    ['content-moderation-molecule', 'content-moderation-openai'],
    ['push-capture', 'push-notifications-molecule'],
    ['permissions-custom', 'permissions-casbin'],
    ['ai-decisions-jeff', 'ai-decisions-intern-decision'],
    ['weather-open-meteo', 'weather-openweather'],
    ['fx-rates-ecb', 'fx-rates-openexchange'],
    ['equity-prices-alpha-vantage', 'equity-prices-polygon'],
    ['crypto-prices-coingecko', 'crypto-prices-coinmarketcap'],
    ['webhook-http', 'webhook-queue'],
    ['geolocation-photon', 'geolocation-nominatim'],
    ['web-search-brave', 'web-search-molecule'],
    ['password-bcrypt', 'password-scrypt'],
    ['database-sqlite', 'database-postgresql'],
    ['rate-limit-memory', 'rate-limit-redis'],
    ['cache-memory', 'cache-memcached'],
    ['cache-memcached', 'cache-redis'],
    ['emails-capture', 'emails-sendmail'],
    ['emails-sendmail', 'emails-sendgrid'],
    ['emails-sendgrid', 'emails-mailgun'],
    ['emails-mailgun', 'emails-resend'],
    ['emails-resend', 'emails-ses'],
    ['sms-capture', 'sms-twilio'],
    ['sms-twilio', 'sms-vonage'],
    ['git-provider-github', 'git-provider-gitlab'],
    ['http-fetch', 'http-axios'],
    ['oauth-github', 'oauth-gitlab'],
    ['agent-transcript-autodetect', 'agent-transcript-markdown-chat'],
    ['analytics-mixpanel', 'analytics-posthog'],
    ['secrets-env', 'secrets-molecule'],
    ['secrets-molecule', 'secrets-doppler'],
    ['queue-memory', 'queue-redis'],
    ['queue-redis', 'queue-rabbitmq'],
  ]
  for (const [oldName, newName] of swaps) {
    await swap(cwd, dir, oldName, newName)
    if (newName === 'ai-embeddings-openai' || newName === 'ai-speech-openai')
      await verifyBonds(dir, {})
    if (newName === 'secrets-molecule') await verifyBonds(dir, { secrets: 'Vault' })
    if (newName === 'emails-sendgrid') await verifyBonds(dir, { email: 'SendGrid' })
    if (newName === 'emails-mailgun') await verifyBonds(dir, { email: 'Mailgun' })
    if (newName === 'emails-resend') await verifyBonds(dir, { email: 'Resend' })
    if (newName === 'sms-twilio') await verifyBonds(dir, { sms: 'Twilio' })
    if (newName === 'emails-sendmail') await verifyBonds(dir, { email: 'Sendmail' })
    if (newName === 'queue-redis') await verifyBonds(dir, { queue: 'RedisQueue' })
    if (newName === 'cache-memcached') await verifyBonds(dir, { cache: 'MemcachedCache' })
  }
  await verifyBonds(dir, {
    password: 'Scrypt',
    'rate-limit': 'RedisRateLimit',
    cache: 'RedisCache',
    email: 'Ses',
    sms: 'Vonage',
    queue: 'RabbitQueue',
    analytics: 'PostHog',
    secrets: 'Doppler',
  })
  await execa('bundle', ['exec', 'rspec'], { cwd: dir, stdout: 'inherit', stderr: 'inherit' })
  for (const [oldName, newName] of swaps.reverse()) await swap(cwd, dir, newName, oldName)
  await verifyBonds(dir, {
    password: 'Passwords',
    'rate-limit': 'MemoryRateLimit',
    cache: 'MemoryCache',
    email: 'Capture',
    sms: 'SmsCapture',
    queue: 'MemoryQueue',
    analytics: 'Mixpanel',
    secrets: 'Environment',
  })
  await run(cwd, 'check', '--steps', 'typecheck,lint,build,unit')
}

async function browser() {
  const session = { JWT_REFRESH_TIME: '1800', JWT_EXPIRES_TIME: '604800' }
  const backend = '127.0.0.1:' + (await port())
  const puma = execa('bundle', ['exec', 'puma', '-b', 'tcp://' + backend, 'config.ru'], {
    cwd: api,
    reject: false,
    stderr: 'inherit',
    env: { APP_ORIGIN: frontend, ...session },
  })
  let vite
  try {
    await ready('http://' + backend + '/health', puma)
    vite = execa(
      join(stack, 'node_modules/.bin/vite'),
      ['--host', '127.0.0.1', '--port', frontendPort, '--strictPort'],
      {
        cwd: app,
        reject: false,
        stderr: 'inherit',
        env: { MOLECULE_LISTEN_ADDR: backend, VITE_OPEN: 'false', VITE_PORT: frontendPort },
      },
    )
    await ready(frontend + '/', vite)
    await ready(frontend + '/health', vite)
    const report = join(root, 'report.json')
    await execa(
      join(stack, 'node_modules/.bin/playwright'),
      [
        'test',
        'e2e/ruby-auth.spec.ts',
        '--project=chromium',
        '--workers=1',
        '--retries=0',
        '--reporter=list,json',
      ],
      {
        cwd: app,
        stdout: 'inherit',
        stderr: 'inherit',
        env: {
          ...session,
          APP_BASE: frontend,
          MOL_RUBY_E2E_SESSION_RENEWAL: '1',
          MOL_E2E_PROVIDER: 'playwright',
          MOL_RUBY_E2E_REALTIME: '1',
          MOL_RUBY_E2E_COMMENTS: '1',
          MOL_RUBY_E2E_FACTOR: '1',
          PLAYWRIGHT_JSON_OUTPUT_FILE: report,
        },
      },
    )
    const data = JSON.parse(await readFile(report, 'utf8'))
    const results = data.suites.flatMap((s) => s.specs.flatMap((spec) => spec.tests))
    assert.equal(results.length, 1)
    assert.equal(results[0].projectName, 'chromium')
    const [result] = results[0].results
    assert.equal(result.status, 'passed')
    assert.deepEqual(
      result.steps.map((step) => step.title),
      [
        'Register through the signup page',
        'Restore the live session on a document reload',
        'Renew an aged session through Chromium cookies',
        'Rename the active device and verify ownership',
        'Edit and reload the profile settings',
        'Change the password and keep the active browser session',
        'Observe shared realtime presence through the Vite WebSocket',
        'Exercise injected comment CRUD and rate limiting from Chromium',
        'Sign out and clear the browser session',
        'Require sign-in after browsing to private routes',
        'Reject an incorrect password on the login page',
        'Sign in with the updated password',
        'Verify the authenticator challenge and reject a reused code',
      ],
    )
    const version = Buffer.from(
      result.attachments.find((item) => item.name === 'chromium-version').body,
      'base64',
    ).toString()
    assert.match(version, /^\d+(?:\.\d+){1,3}$/)
    const runtime = (await manifest(api)).runtime
    assert((await readFile(join(api, 'Gemfile.lock'), 'utf8')).includes('revision: ' + runtime))
    await writeFile(
      receipt,
      JSON.stringify(
        {
          runtime,
          cli: process.env.GITHUB_SHA,
          run: process.env.GITHUB_RUN_ID,
          chromium: version,
          status: result.status,
          duration: result.duration,
          steps: result.steps.map((step) => step.title),
          completedAt: new Date().toISOString(),
        },
        null,
        2,
      ) + '\n',
    )
  } finally {
    vite?.kill()
    puma.kill()
    await Promise.allSettled([vite, puma])
  }
}

const frontendPort = String(await port())
const frontend = 'http://127.0.0.1:' + frontendPort
try {
  assert(process.env.DATABASE_URL, 'Set DATABASE_URL to a disposable PostgreSQL database')
  await run(
    root,
    'create',
    'ruby-api',
    '--type',
    'api',
    '--language',
    'ruby',
    '--no-interactive',
    '--no-verify',
  )
  await exercise(standalone, standalone)
  await verifyEncryption(standalone, standalone)
  await verifyUploads(standalone, standalone)
  await run(
    root,
    'create',
    'ruby-stack',
    '--type',
    'full-stack',
    '--backend',
    'ruby',
    '--no-interactive',
    '--no-verify',
  )
  await exercise(stack, api)
  await browser()
} finally {
  await rm(root, { recursive: true, force: true })
}
