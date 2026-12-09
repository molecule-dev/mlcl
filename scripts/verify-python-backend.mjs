/** Verify the Python API scaffold through core mlcl commands and the published Molecule client. */

import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { TextDecoderStream } from 'node:stream/web'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath, URLSearchParams } from 'node:url'

import { chromium, expect } from '@playwright/test'
import { execa } from 'execa'

import { createJWTAuthClient } from '@molecule/app-auth'

const file = fileURLToPath(import.meta.url)
const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const reapCheck = fileURLToPath(new URL('./reap-python-check.py', import.meta.url))
const user = '@molecule/api-resource-user'
const address = '@molecule/api-resource-address'
const apiKeys = '@molecule/api-resource-api-key'
const device = '@molecule/api-resource-device'
const article = '@molecule/api-resource-article'
const bookmark = '@molecule/api-resource-bookmark'
const comment = '@molecule/api-resource-comment'
const eventType = '@molecule/api-resource-event-type'
const flagResource = '@molecule/api-resource-feature-flag'
const flagDatabase = '@molecule/api-feature-flags-database'
const follow = '@molecule/api-resource-follow'
const projectResource = '@molecule/api-resource-project'
const reaction = '@molecule/api-resource-reaction'
const task = '@molecule/api-resource-task'
const sqlite = '@molecule/api-database-sqlite'
const postgresql = '@molecule/api-database-postgresql'
const sqliteSearch = '@molecule/api-search-sqlite'
const postgresSearch = '@molecule/api-search-postgres'
const meilisearch = '@molecule/api-search-meilisearch'
const typesense = '@molecule/api-search-typesense'
const elasticsearch = '@molecule/api-search-elasticsearch'
const memory = '@molecule/api-cache-memory'
const redis = '@molecule/api-cache-redis'
const memcached = '@molecule/api-cache-memcached'
const envConfig = '@molecule/api-config-env'
const userLocales = '@molecule/api-locales-user'
const requestLogging = '@molecule/api-middleware-request-logging'
const cors = '@molecule/api-middleware-cors-express'
const cookieParser = '@molecule/api-middleware-cookie-parser-express'
const bodyParser = '@molecule/api-middleware-body-parser-express'
const requestValidation = '@molecule/api-middleware-validation'
const filesystemUploads = '@molecule/api-uploads-filesystem'
const markdownContent = '@molecule/api-content-markdown'
const emailTemplates = '@molecule/api-email-templates'
const customPermissions = '@molecule/api-permissions-custom'
const casbinPermissions = '@molecule/api-permissions-casbin'
const httpFetch = '@molecule/api-http-fetch'
const httpAxios = '@molecule/api-http-axios'
const httpRelay = '@molecule/api-http-relay'
const secretsEnv = '@molecule/api-secrets-env'
const secretsDoppler = '@molecule/api-secrets-doppler'
const secretsMolecule = '@molecule/api-secrets-molecule'
const coingecko = '@molecule/api-crypto-prices-coingecko'
const coinmarketcap = '@molecule/api-crypto-prices-coinmarketcap'
const iex = '@molecule/api-equity-prices-iex'
const alphaVantage = '@molecule/api-equity-prices-alpha-vantage'
const polygon = '@molecule/api-equity-prices-polygon'
const ecb = '@molecule/api-fx-rates-ecb'
const openexchange = '@molecule/api-fx-rates-openexchange'
const openMeteo = '@molecule/api-weather-open-meteo'
const openWeather = '@molecule/api-weather-openweather'
const photon = '@molecule/api-geolocation-photon'
const nominatim = '@molecule/api-geolocation-nominatim'
const googleMaps = '@molecule/api-geolocation-google'
const mapbox = '@molecule/api-geolocation-mapbox'
const moleculeGeo = '@molecule/api-geolocation-molecule'
const databaseAudit = '@molecule/api-audit-database'
const fileAudit = '@molecule/api-audit-file'
const memoryQueue = '@molecule/api-queue-memory'
const redisQueue = '@molecule/api-queue-redis'
const rabbitmqQueue = '@molecule/api-queue-rabbitmq'
const sqsQueue = '@molecule/api-queue-sqs'
const processLifecycle = '@molecule/api-process-lifecycle-express'
const captureWebhook = '@molecule/api-webhook-capture'
const httpWebhook = '@molecule/api-webhook-http'
const queueWebhook = '@molecule/api-webhook-queue'
const localCron = '@molecule/api-cron-node-cron'
const bullmqCron = '@molecule/api-cron-bullmq'
const captureSMS = '@molecule/api-sms-capture'
const twilioSMS = '@molecule/api-sms-twilio'
const vonageSMS = '@molecule/api-sms-vonage'
const inbox = '@molecule/api-resource-notification'
const notificationPreferences = '@molecule/api-notifications-preferences'
const slackNotification = '@molecule/api-notifications-slack'
const webhookNotification = '@molecule/api-notifications-webhook'
const aesEncryption = '@molecule/api-encryption-aes'
const githubOAuth = '@molecule/api-oauth-github'
const googleOAuth = '@molecule/api-oauth-google'
const browserOAuthProviders = [
  { name: 'discord', scope: 'identify email', pkce: 'S256' },
  { name: 'facebook', scope: 'email,public_profile', pkce: null },
  { name: 'linkedin', scope: 'openid profile email', pkce: null },
]
const oauthPackage = (name) => `@molecule/api-oauth-${name}`
const entitlementPackage = '@molecule/api-entitlements'
const messagingChannels = ['capture', 'discord', 'messenger', 'slack', 'telegram', 'whatsapp']
const recurringSchedule = '@molecule/api-recurring-schedule'
const mailCapture = '@molecule/api-emails-capture'
const resend = '@molecule/api-emails-resend'
const consoleActivity = '@molecule/api-activity-console'
const httpActivity = '@molecule/api-activity-http'
const kandinsky = '@molecule/api-ai-video-generation-kandinsky'
const totp = '@molecule/api-two-factor-otplib'
const memoryLimit = '@molecule/api-rate-limit-memory'
const redisLimit = '@molecule/api-rate-limit-redis'
const browserOrigin = 'https://app.example.test'

const shellWord = (text) => `'${text.replaceAll("'", "'\\''")}'`

async function encryptionKeyDigest(target) {
  const path = join(target, '.env')
  assert.equal((await stat(path)).mode & 0o777, 0o600)
  const matches = [...(await readFile(path, 'utf8')).matchAll(/^ENCRYPTION_KEY=([0-9a-f]{64})$/gm)]
  assert.equal(matches.length, 1, 'Expected one generated AES key in the private dotenv file.')
  return createHash('sha256').update(matches[0][1], 'hex').digest('hex')
}

/** Follow authorization redirects through the scaffold's proxy in a clean browser context. */
async function exerciseBrowserOAuth(browser, origin) {
  const context = await browser.newContext({ baseURL: origin })
  try {
    const page = await context.newPage()
    for (const { name, scope, pkce } of browserOAuthProviders) {
      await context.clearCookies()
      const response = await page.goto(`/api/users/oauth/${name}?redirect_to=%2Flogin`)
      assert.equal(response?.status(), 200, `${name} must reach the test authorization page.`)
      const redirect = await response.request().redirectedFrom()?.response()
      assert.equal(redirect?.status(), 302, `${name} must redirect from the generated API.`)
      const authorization = new URL(response.url())
      assert.equal(`${authorization.origin}${authorization.pathname}`, `${origin}/login`)
      const params = authorization.searchParams
      assert.equal(params.get('provider'), name)
      assert.equal(params.get('client_id'), `${name}-browser-test`)
      assert.equal(params.get('redirect_uri'), `${origin}/login`)
      assert.equal(params.get('response_type'), 'code')
      assert.equal(params.get('scope'), scope)
      assert.equal(params.get('code_challenge_method'), pkce)
      assert.equal(params.has('code_challenge'), pkce !== null)
      const cookies = await context.cookies(origin)
      for (const key of ['oauth_state', 'oauth_verifier', 'oauth_context']) {
        assert.ok(cookies.some((cookie) => cookie.name === key && cookie.value && cookie.httpOnly))
      }
      assert.equal(
        params.get('state'),
        cookies.find((cookie) => cookie.name === 'oauth_state').value,
      )
    }
  } finally {
    await context.close()
  }
}

/** Drive the generated React UI with the published auth client and real browser cookies. */
async function exerciseBrowser(origin) {
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext({ baseURL: origin, locale: 'en-US' })
    const page = await context.newPage()
    const session = await context.newCDPSession(page)
    await session.send('Network.enable')
    await session.send('Network.setCacheDisabled', { cacheDisabled: true })
    const pageErrors = []
    const serverErrors = []
    page.on('pageerror', (error) => pageErrors.push(error.name))
    page.on('response', (response) => {
      const url = new URL(response.url())
      if (url.origin === origin && response.status() >= 500) {
        serverErrors.push(`${response.request().method()} ${url.pathname} ${response.status()}`)
      }
    })
    const apiResponse = (method, pathname) =>
      page.waitForResponse((response) => {
        const url = new URL(response.url())
        return (
          url.origin === origin &&
          url.pathname === pathname &&
          response.request().method() === method
        )
      })
    const submit = async (method, pathname) => {
      const response = apiResponse(method, pathname)
      await page.locator('form button[type="submit"]').click()
      return await response
    }
    const name = 'Chromium parity user'
    const updatedName = 'Chromium updated user'
    const email = `py-browser-${randomUUID()}@example.test`
    const password = randomUUID()
    await page.goto('/signup')
    await page.locator('input[autocomplete="email"]').fill(email)
    await page.locator('input[autocomplete="new-password"]').fill(password)
    await page.locator('input[autocomplete="name"]').fill(name)
    const signup = await submit('POST', '/api/users')
    assert.equal(signup.status(), 201, 'Signup should create a user through FastAPI.')
    const userId = (await signup.json()).user.id
    await expect(page).toHaveURL(`${origin}/`)
    assert.ok(
      (await context.cookies(origin)).some((cookie) => cookie.httpOnly),
      'Signup should set a browser session cookie.',
    )

    const restored = apiResponse('GET', '/api/users/me')
    await page.reload()
    const currentUser = await restored
    assert.equal(currentUser.status(), 200)
    assert.ok(
      (await currentUser.json()).user.id === userId,
      'The live database should restore the signed-in user.',
    )
    await expect(page).toHaveURL(`${origin}/`)

    const taskRequest = (method, path, body) =>
      page.evaluate(
        async ({ method, path, body }) => {
          const response = await fetch(path, {
            method,
            ...(body && {
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(body),
            }),
          })
          return {
            status: response.status,
            data: response.ok && response.status !== 204 ? await response.json() : null,
          }
        },
        { method, path, body },
      )
    const taskTitle = `py-browser-task-${randomUUID()}`
    const created = await taskRequest('POST', '/api/tasks', { title: taskTitle })
    assert.equal(created.status, 201)
    const taskPath = `/api/tasks/${created.data.id}`
    try {
      const read = await taskRequest('GET', taskPath)
      assert.equal(read.status, 200)
      assert.equal(read.data.title, taskTitle)
      const updatedTitle = `${taskTitle}-updated`
      const updated = await taskRequest('PUT', taskPath, { title: updatedTitle })
      assert.equal(updated.status, 200)
      const reread = await taskRequest('GET', taskPath)
      assert.equal(reread.status, 200)
      assert.equal(reread.data.title, updatedTitle)
    } finally {
      const deleted = await taskRequest('DELETE', taskPath)
      assert.equal(deleted.status, 204)
    }
    assert.equal((await taskRequest('GET', taskPath)).status, 404)

    await page.goto('/settings')
    const profileName = page.locator('[data-mol-id="settings-name"]')
    await expect(profileName).toHaveValue(name)
    await profileName.fill(updatedName)
    const update = apiResponse('PATCH', `/api/users/${userId}`)
    await page.locator('[data-mol-id="settings-save"]').click()
    assert.equal((await update).status(), 200)
    await page.reload()
    await expect(profileName).toHaveValue(updatedName)

    await page.getByRole('button', { name: /user menu/i }).click()
    const signout = apiResponse('POST', '/api/users/logout')
    await page.getByRole('button', { name: /log out|sign out/i }).click()
    assert.equal((await signout).status(), 200)
    await expect(page).toHaveURL(`${origin}/login`)
    assert.ok(
      !(await context.cookies(origin)).some((cookie) => cookie.httpOnly),
      'Sign-out should clear the browser session cookie.',
    )
    await page.goto('/settings')
    await expect(page).toHaveURL(`${origin}/login`)

    const login = async (value) => {
      await page.locator('input[autocomplete="email"]').fill(email)
      await page.locator('input[autocomplete="current-password"]').fill(value)
      return await submit('POST', '/api/users/log-in')
    }
    assert.equal((await login(randomUUID())).status(), 403)
    await expect(page.getByRole('alert')).toContainText(/invalid credentials/i)
    await expect(page).toHaveURL(`${origin}/login`)
    assert.ok(
      !(await context.cookies(origin)).some((cookie) => cookie.httpOnly),
      'Invalid login should not create a session.',
    )

    const signedIn = await login(password)
    assert.equal(signedIn.status(), 200)
    assert.ok((await signedIn.json()).user.id === userId, 'Sign-in should restore the same user.')
    await expect(page).toHaveURL(`${origin}/settings`)
    await expect(profileName).toHaveValue(updatedName)
    assert.deepEqual(pageErrors, [], 'Uncaught Chromium page errors')
    assert.deepEqual(serverErrors, [], 'Unexpected same-origin 5xx responses')
    await exerciseBrowserOAuth(browser, origin)
    return { chromium: browser.version(), pageErrors: 0, api5xx: 0 }
  } finally {
    await browser.close()
  }
}

async function verifyBrowserClient(origin, resultPath) {
  await exerciseClient(`${origin}/api`, true)
  const result = await exerciseBrowser(origin)
  const smoke = await execa('npm', ['run', 'test:e2e'], {
    env: { APP_BASE: origin, MOL_E2E_PROVIDER: 'playwright' },
  })
  assert.match(
    smoke.stdout,
    /\b2 passed\b/,
    'The generated Playwright smoke suite must run both tests.',
  )
  await writeFile(resultPath, JSON.stringify({ ...result, scaffoldPlaywrightPassed: 2 }))
}

/** Use the BullMQ client pinned by the TypeScript backend to exercise both directions. */
async function exerciseQueues(project, databaseURL, redisURL) {
  const queueName = `py-parity-${randomUUID()}`
  const run = (lines) =>
    execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'import asyncio',
          'from app import app',
          'from molecule_api.queue import Queues',
          'async def verify_queue():',
          '    async with app.router.lifespan_context(app):',
          `        queue = Queues(app.state.bonds).queue(${JSON.stringify(queueName)})`,
          ...lines.map((line) => `        ${line}`),
          'asyncio.run(verify_queue())',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: databaseURL, REDIS_URL: redisURL } },
    )

  if (!redisURL) {
    await run([
      'assert type(queue).__name__ == "MemoryQueue"',
      'identifier = await queue.send({"body": {"message": "local"}})',
      '[message] = await queue.receive()',
      'assert message.id == identifier and message.body == {"message": "local"}',
      'await message.ack()',
      'assert await queue.size() == 0',
    ])
    return
  }

  const requireBullMQ = createRequire(new URL(import.meta.resolve('@molecule/api-cron-bullmq')))
  const { Queue, Worker } = requireBullMQ('bullmq')
  const options = { connection: { url: redisURL }, prefix: 'molecule:queue:' }
  const queue = new Queue(queueName, options)
  queue.on('error', () => {})
  try {
    await queue.add(
      'message',
      { __molecule_queue_envelope: 1, body: { producer: 'node' }, attributes: { marked: true } },
      { jobId: 'node-message' },
    )
    await queue.add('message', { legacy: true }, { jobId: 'legacy-message' })
    await run([
      'assert type(queue).__name__ == "RedisQueue"',
      'messages = {item.id: item for item in await queue.receive()}',
      'assert messages["node-message"].body == {"producer": "node"}',
      'assert messages["node-message"].attributes == {"marked": True}',
      'assert messages["legacy-message"].body == {"legacy": True}',
      'assert messages["legacy-message"].attributes is None',
      'for item in messages.values():',
      '    await item.ack()',
      'assert await queue.send({"id": "python-message", "body": {"producer": "python"}, "attributes": {"marked": True}}) == "python-message"',
    ])
    const worker = new Worker(queueName, async () => {}, { ...options, autorun: false })
    const completed = new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('BullMQ worker did not consume the job')),
        10000,
      )
      worker.on('error', () => {
        clearTimeout(timer)
        reject(new Error('BullMQ worker failed its Redis operation'))
      })
      worker.once('completed', (job) => {
        clearTimeout(timer)
        resolve(job)
      })
    })
    const workerRun = worker.run()
    try {
      const job = await Promise.race([completed, workerRun])
      assert.equal(job.id, 'python-message')
      assert.deepEqual(job.data, {
        __molecule_queue_envelope: 1,
        body: { producer: 'python' },
        attributes: { marked: true },
      })
    } finally {
      await worker.close()
      await workerRun
    }
    await queue.add(
      'message',
      { __molecule_queue_envelope: 1, body: { producer: 'node' }, attributes: { marked: true } },
      { jobId: 'node-delivery' },
    )
    await run([
      'delivered = asyncio.Event()',
      'async def process(message):',
      '    if message.id == "node-delivery" and message.body == {"producer": "node"} and message.attributes == {"marked": True}:',
      '        delivered.set()',
      'stop = queue.subscribe(process)',
      'try:',
      '    await asyncio.wait_for(delivered.wait(), timeout=10)',
      'finally:',
      '    stop()',
    ])
    assert.equal(await queue.getJobState('node-delivery'), 'completed')
  } finally {
    try {
      await queue.obliterate({ force: true })
    } finally {
      await queue.close()
    }
  }
}

/** Confirm the generated app can create, deliver, acknowledge, and remove a test queue. */
async function exerciseManagedQueue(project, databaseURL, label, env) {
  const queueName =
    label === 'SQSQueue' ? `codex-test-py-${randomUUID()}` : `py-parity-${randomUUID()}`
  await execa(
    'uv',
    [
      'run',
      '--locked',
      '--env-file',
      '.env',
      'python',
      '-c',
      [
        'import asyncio',
        'from app import app',
        'from molecule_api.queue import Queues',
        'async def verify_queue():',
        '    async with app.router.lifespan_context(app):',
        '        provider = Queues(app.state.bonds).get_provider()',
        `        queue = await provider.create_queue(${JSON.stringify(queueName)})`,
        '        try:',
        `            assert type(queue).__name__ == ${JSON.stringify(label)}`,
        '            identifier = await queue.send({"body": {"message": "local"}})',
        '            [message] = await queue.receive({"maxMessages": 1, "waitTimeSeconds": 1})',
        '            assert message.id == identifier and message.body == {"message": "local"}',
        '            await message.ack()',
        '        finally:',
        '            await provider.delete_queue(queue.name)',
        'asyncio.run(verify_queue())',
      ].join('\n'),
    ],
    { cwd: project, env: { DATABASE_URL: databaseURL, ...env } },
  )
}

/** Use the published auth client with the Molecule resource endpoints. */
async function exerciseClient(baseURL, fullStack = false) {
  if (fullStack) {
    const origin = new URL(baseURL).origin
    // The Vite proxy answering before the API starts is a retryable startup condition.
    let response
    for (let attempt = 0; attempt < 20; attempt++) {
      response = await fetch(`${origin}/health/ready`, {
        signal: AbortSignal.timeout(1000),
      }).catch(() => undefined)
      if (response?.ok) break
      await delay(250)
    }
    assert.ok(response?.ok, 'The generated app proxy did not reach the API.')
    assert.match(await (await fetch(origin)).text(), /<div id="root">/)
  } else {
    const preflight = await fetch(`${baseURL}/users`, {
      method: 'OPTIONS',
      headers: {
        Origin: browserOrigin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    })
    assert.equal(preflight.status, 204)
    assert.equal(preflight.headers.get('access-control-allow-origin'), browserOrigin)
    assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true')
  }

  const config = {
    baseURL,
    loginEndpoint: '/users/log-in',
    registerEndpoint: '/users',
    profileEndpoint: '/users/me',
    currentUserEndpoint: '/users/me',
    logoutEndpoint: '/users/logout',
    sessionStorage: 'memory',
  }
  const client = createJWTAuthClient(config)
  const username = `py-parity-${randomUUID()}`
  const email = `${username}@example.test`
  const password = randomUUID()
  try {
    const registered = await client.register({ username, email, password })
    assert.equal(registered.user.email, email)
    assert.equal(client.isAuthenticated(), true)
    const updated = await client.updateProfile({ name: 'Python compatibility test' })
    assert.equal(updated.name, 'Python compatibility test')
    await client.logout()
    assert.equal(client.isAuthenticated(), false)
    const reloaded = await client.login({ email, password })
    assert.equal(reloaded.user.id, registered.user.id)
    const token = client.getAccessToken()
    assert.ok(typeof token === 'string' && token.length > 0)
    const options = { headers: { authorization: `Bearer ${token}` } }
    const devices = await fetch(`${baseURL}/devices`, options)
    assert.equal(devices.status, 200)
    assert.equal((await devices.json())[0].isCurrent, true)
    const write = (path, body, method = 'POST') =>
      fetch(`${baseURL}${path}`, {
        method,
        headers: { ...options.headers, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
    const written = await write('/articles', {
      title: username,
      body: 'A generated Python API article.',
      tagList: ['orchards'],
    })
    assert.equal(written.status, 201)
    const post = await written.json()
    assert.equal(post.authorId, registered.user.id)
    assert.equal((await fetch(`${baseURL}/articles/${post.slug}`)).status, 200)
    const matches = await fetch(`${baseURL}/articles?q=orchards`)
    assert.equal(matches.status, 200)
    assert.ok((await matches.json()).data.some((article) => article.id === post.id))
    const saved = await write('/bookmarks', {
      resourceType: 'article',
      resourceId: post.id,
      folder: 'Scaffold test',
    })
    assert.equal(saved.status, 201)
    const folders = await fetch(`${baseURL}/bookmarks/folders`, options)
    assert.deepEqual(await folders.json(), { folders: ['Scaffold test'] })
    const flag = await write('/flags', { key: username, name: 'Scaffold test flag' })
    assert.equal(flag.status, 201)
    const flagPath = `${baseURL}/flags/${(await flag.json()).id}`
    assert.equal((await fetch(flagPath, options)).status, 200)
    assert.equal((await fetch(flagPath, { ...options, method: 'DELETE' })).status, 204)
    const newAddress = await write('/addresses', {
      recipientName: 'Scaffold test',
      line1: '42 Sample Street',
      city: 'Example',
      postalCode: '12345',
      countryIso: 'us',
      isDefaultBilling: true,
    })
    assert.equal(newAddress.status, 201)
    const storedAddress = await newAddress.json()
    assert.equal(storedAddress.countryIso, 'US')
    assert.equal(storedAddress.isDefaultBilling, true)
    const addressList = await fetch(`${baseURL}/addresses`, options)
    assert.deepEqual(
      (await addressList.json()).data.map((item) => item.id),
      [storedAddress.id],
    )
    const newTask = await write('/tasks', { title: 'Verify scaffold', position: 2.5 })
    assert.equal(newTask.status, 201)
    const taskID = (await newTask.json()).id
    const reordered = await write('/tasks/reorder', { tasks: [{ id: taskID, position: 0.5 }] })
    assert.deepEqual(await reordered.json(), { updated: 1 })
    const storedTask = await fetch(`${baseURL}/tasks/${taskID}`, options)
    assert.equal((await storedTask.json()).position, 0.5)
    const newProject = await write('/projects', { name: username, projectType: 'api' })
    assert.equal(newProject.status, 201)
    const projectPath = `${baseURL}/projects/${(await newProject.json()).id}`
    const updatedProject = await fetch(projectPath, {
      method: 'PATCH',
      headers: { ...options.headers, 'content-type': 'application/json' },
      body: JSON.stringify({ settings: { theme: 'light' } }),
    })
    assert.deepEqual((await updatedProject.json()).settings, { theme: 'light' })
    const event = await write('/event-types', { name: 'Scaffold demo', slug: username })
    assert.equal(event.status, 201)
    const publicEvent = await fetch(`${baseURL}/event-types/by-slug/${username}`)
    assert.deepEqual((await publicEvent.json()).eventType, await event.json())
    const favoriteURL = `${baseURL}/articles/${post.slug}/favorite`
    const favorite = await fetch(favoriteURL, { ...options, method: 'POST' })
    assert.equal(favorite.status, 200)
    assert.equal((await favorite.json()).favorited, true)
    const reactions = await fetch(`${baseURL}/article/${post.id}/reactions`, options)
    assert.equal(reactions.status, 200)
    assert.deepEqual((await reactions.json()).counts, { favorite: 1 })
    const unfavorite = await fetch(favoriteURL, { ...options, method: 'DELETE' })
    assert.equal(unfavorite.status, 200)
    assert.equal((await unfavorite.json()).favoritesCount, 0)
    const commentsPath = `/article/${post.id}/comments`
    const commented = await write(commentsPath, { body: 'A comment from the generated scaffold.' })
    assert.equal(commented.status, 201)
    const thread = await commented.json()
    assert.ok(thread.number > 0)
    const reply = await write(commentsPath, { body: 'A reply.', parentId: thread.id })
    assert.equal(reply.status, 201)
    const replies = await fetch(`${baseURL}/comments/${thread.id}/replies`, options)
    assert.equal(replies.status, 200)
    assert.equal((await replies.json()).data[0].parentId, thread.id)
    if (fullStack) {
      const notifications = await fetch(`${baseURL}/notifications`, options)
      assert.equal(notifications.status, 200)
      assert.deepEqual(await notifications.json(), { items: [], total: 0, offset: 0, limit: 50 })
      const unseen = await fetch(`${baseURL}/notifications/unread-count`, options)
      assert.deepEqual(await unseen.json(), { count: 0 })
      assert.equal((await write('/notifications/preferences', { email: false }, 'PUT')).status, 204)
      const preferences = await fetch(`${baseURL}/notifications/preferences`, options)
      assert.deepEqual(await preferences.json(), {
        email: false,
        push: true,
        sms: false,
        channels: {},
      })
      const eventPreferences = await write(
        '/me/notification-preferences',
        { 'project.saved': { push: false } },
        'PUT',
      )
      assert.equal(eventPreferences.status, 200)
      assert.deepEqual(await eventPreferences.json(), {
        preferences: { 'project.saved': { email: true, push: false, sms: true, inApp: true } },
      })
      const target = `${baseURL}/follow/user/${registered.user.id}`
      const followed = await fetch(target, { ...options, method: 'POST' })
      assert.equal(followed.status, 201)
      const feed = await fetch(`${baseURL}/articles/feed`, options)
      assert.ok((await feed.json()).data.some((item) => item.slug === post.slug))
      assert.equal((await fetch(target, { ...options, method: 'DELETE' })).status, 204)
    }
    assert.equal(
      (await fetch(`${baseURL}/articles/${post.slug}`, { ...options, method: 'DELETE' })).status,
      204,
    )
    const restored = await client.refresh()
    assert.equal(restored.user.id, registered.user.id)
    await client.logout()
    const revoked = await fetch(`${baseURL}/users/me`, options)
    assert.equal(revoked.status, 401)
  } finally {
    client.destroy()
  }
}

async function exerciseHttpBonds(project, run, databaseURL) {
  const credential = `test-project:${randomUUID()}`
  const expectedAuth = `Basic ${Buffer.from(credential).toString('base64')}`
  const server = createHttpServer((request, response) => {
    response.setHeader('content-type', 'application/json')
    if (request.method === 'POST' && request.url === '/relay') {
      if (request.headers.authorization !== expectedAuth) {
        response.writeHead(401, { 'x-relay-error': '1' }).end('{"error":"Authentication failed"}')
        return
      }
      request.resume()
      response.setHeader('x-relay-status', '200')
    }
    response.end('{"source":"local-stub"}')
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const origin = `http://127.0.0.1:${server.address().port}`
  try {
    await run(['add', httpFetch, '--inject'])
    for (const [provider, command, target] of [
      ['FetchHttp', [], origin],
      ['AxiosHttp', ['swap', httpAxios, '--replace', httpFetch, '--no-interactive'], origin],
      [
        'RelayHttp',
        ['swap', httpRelay, '--replace', httpAxios, '--no-interactive'],
        'https://upstream.example.test',
      ],
    ]) {
      if (command.length) await run(command)
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.http_client import Http',
            'http = Http(app.state.bonds)',
            `assert type(http.get_client()).__name__ == ${JSON.stringify(provider)}`,
            `result = asyncio.run(http.get(${JSON.stringify(target)}))`,
            'assert result["status"] == 200 and result["data"] == {"source": "local-stub"}',
          ].join('\n'),
        ],
        {
          cwd: project,
          env: {
            DATABASE_URL: databaseURL,
            MOLECULE_EGRESS_RELAY_URL: `${origin}/relay`,
            MOLECULE_EGRESS_CREDENTIAL: credential,
          },
        },
      )
    }
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
}

/** Request an ephemeral loopback port for the existing mlcl check serve runner. */
async function availablePort() {
  const server = createServer()
  await new Promise((resolve, reject) =>
    server.once('error', reject).listen(0, '127.0.0.1', resolve),
  )
  const { port } = server.address()
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  )
  return port
}

async function exerciseOAuthClient(baseURL) {
  const initiation = await fetch(`${baseURL}/users/oauth/github?redirect_to=%2Flogin`, {
    redirect: 'manual',
  })
  assert.equal(
    initiation.status,
    302,
    `GitHub OAuth initiation returned HTTP ${initiation.status}, expected a redirect.`,
  )
  const authorizeURL = new URL(initiation.headers.get('location'))
  assert.equal(
    authorizeURL.origin,
    process.env.MOLECULE_TEST_GITHUB_ORIGIN,
    'The authorization URL must use the local provider.',
  )
  assert.equal(
    authorizeURL.searchParams.get('redirect_uri'),
    `${browserOrigin}/login`,
    'The authorization URL must preserve the configured return path.',
  )
  assert.equal(
    authorizeURL.searchParams.get('code_challenge_method'),
    'S256',
    'The authorization URL must require S256.',
  )
  const cookies = initiation.headers
    .getSetCookie()
    .map((entry) => entry.split(';')[0])
    .join('; ')
  assert.ok(cookies.includes('oauth_state=') && cookies.includes('oauth_context='))
  const approval = await fetch(authorizeURL, { redirect: 'manual' })
  assert.equal(
    approval.status,
    302,
    'The local provider must return the registered callback redirect.',
  )
  const redirect = new URL(approval.headers.get('location'))
  assert.equal(
    redirect.origin,
    browserOrigin,
    'The provider redirect must point to the application origin.',
  )
  const response = await fetch(`${baseURL}/users/log-in/oauth`, {
    method: 'POST',
    headers: { cookie: cookies, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      server: 'github',
      code: redirect.searchParams.get('code'),
      state: redirect.searchParams.get('state'),
    }),
  })
  assert.equal(response.status, 200, 'The Python callback must accept the prepared GitHub grant.')
  const { accessToken, user } = await response.json()
  assert.ok(typeof accessToken === 'string' && accessToken.length > 0)
  assert.equal(user.oauthServer, 'github', 'The session profile must identify its OAuth provider.')
  assert.equal(user.emailVerified, true, 'The session profile must use the verified primary email.')
  const client = createJWTAuthClient({
    baseURL,
    currentUserEndpoint: '/users/me',
    logoutEndpoint: '/users/logout',
    sessionStorage: 'memory',
  })
  try {
    client.setSession({ accessToken, user })
    await client.validateSession()
    assert.ok(client.isAuthenticated(), 'The Molecule client rejected the OAuth session.')
    await client.logout()
    assert.ok(!client.isAuthenticated(), 'The client retained a logged-out session.')
  } finally {
    client.destroy()
  }
}

async function exerciseBillingClient(baseURL) {
  const client = createJWTAuthClient({
    baseURL,
    currentUserEndpoint: '/users/me',
    registerEndpoint: '/users',
    logoutEndpoint: '/users/logout',
    sessionStorage: 'memory',
  })
  try {
    const user = await client.register({
      email: `billing-${randomUUID()}@example.test`,
      password: randomUUID(),
    })
    const token = client.getAccessToken()
    const path = `${baseURL}/users/${user.user.id}`
    const write = (route, body, method = 'POST') =>
      fetch(`${path}/${route}`, {
        method,
        headers: { authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    const checkout = await write('plan', { planKey: 'stripeMonthly', quantity: 3 }, 'PATCH')
    assert.equal(checkout.status, 201, 'The payment route must return a captured checkout.')
    const redirect = new URL((await checkout.json()).checkoutUrl)
    assert.equal(redirect.origin, browserOrigin)
    const verified = await write('verify-payment/stripe', {
      subscriptionId: redirect.searchParams.get('sessionId'),
    })
    assert.equal(verified.status, 200, 'The authenticated account must claim its checkout.')
    assert.equal((await verified.json()).props.planKey, 'stripeMonthly')
    const auth = { authorization: `Bearer ${token}` }
    const publicTiers = await fetch(`${baseURL}/billing/tiers`)
    assert.equal(publicTiers.status, 200)
    assert.equal((await publicTiers.json()).data[0].key, 'free')
    const currentTier = await fetch(`${baseURL}/billing/status`, { headers: auth })
    assert.equal(currentTier.status, 200)
    assert.equal((await currentTier.json()).planKey, 'stripeMonthly')
    const portal = await write('billing-portal/stripe', { returnPath: '/account/billing' })
    assert.equal(portal.status, 200, 'The authenticated account must load its billing portal.')
    assert.equal((await portal.json()).url, `${browserOrigin}/account/billing`)
    const cardsPath = `${baseURL}/me/payment-methods`
    const setup = await fetch(`${cardsPath}/setup-intent`, { method: 'POST', headers: auth })
    assert.equal(setup.status, 201, 'The authenticated account must receive a SetupIntent.')
    assert.equal(setup.headers.get('cache-control'), 'no-store')
    const intent = await setup.json()
    assert.equal(intent.provider, 'stripe')
    assert.ok(typeof intent.clientSecret === 'string' && intent.clientSecret.length > 0)
    const cards = await fetch(cardsPath, { headers: auth })
    assert.equal(cards.status, 200)
    assert.deepEqual(await cards.json(), [])
    await client.logout()
  } finally {
    client.destroy()
  }
}

async function verifyBillingCheck(project, run, databaseURL, env = {}) {
  const schema = `"py-billing-${randomUUID()}"`
  const execute = (sql) =>
    execa(
      'uv',
      [
        'run',
        '--locked',
        'python',
        '-c',
        [
          'import asyncio, os, sys',
          'import asyncpg',
          'async def run():',
          '    connection = await asyncpg.connect(os.environ["DATABASE_URL"])',
          '    try: await connection.execute(sys.argv[1])',
          '    finally: await connection.close()',
          'asyncio.run(run())',
        ].join('\n'),
        sql,
      ],
      { cwd: project, env: { DATABASE_URL: databaseURL } },
    )
  const port = await availablePort()
  const origin = `http://127.0.0.1:${port}`
  await execute(`CREATE SCHEMA ${schema}`)
  try {
    const isolated = new URL(databaseURL)
    isolated.searchParams.set('search_path', schema)
    await run(
      [
        'check',
        '--steps',
        'serve',
        '--ready',
        `${origin}/health/ready`,
        '--run',
        [process.execPath, file, '--billing-client', `${origin}/api`].map(shellWord).join(' '),
      ],
      project,
      {
        DATABASE_URL: isolated.href,
        APP_ORIGIN: browserOrigin,
        ...(process.env.MOLECULE_TEST_REDIS_URL && {
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
        }),
        ...env,
      },
    )
  } finally {
    await execute(`DROP SCHEMA ${schema} CASCADE`)
  }
}

async function verifyStripeBilling(project, run, databaseURL) {
  const credential = randomUUID()
  const checkout = `cs_${randomUUID()}`
  const subscription = `sub_${randomUUID()}`
  let purchase
  let portals = 0
  const receiver = createHttpServer((request, response) => {
    const send = (status, body) =>
      response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))
    if (request.headers.authorization !== `Bearer ${credential}`) return send(401, {})
    if (request.method === 'GET') {
      if (purchase && request.url === `/v1/checkout/sessions/${checkout}`) {
        return send(200, {
          mode: 'subscription',
          status: 'complete',
          subscription,
          client_reference_id: purchase.owner,
        })
      }
      if (purchase && request.url === `/v1/subscriptions/${subscription}`) {
        return send(200, {
          id: subscription,
          customer: 'cus_parity',
          status: 'active',
          metadata: { userId: purchase.owner },
          items: {
            data: [
              {
                id: 'si_parity',
                current_period_end: Math.floor(Date.now() / 1000) + 3600,
                price: { id: purchase.price, product: 'prod_parity' },
              },
            ],
          },
        })
      }
      return send(404, {})
    }
    if (request.method !== 'POST') return send(405, {})
    let payload = ''
    request.setEncoding('utf8')
    request.on('data', (part) => (payload += part))
    request.on('end', () => {
      const form = new URLSearchParams(payload)
      if (request.url === '/v1/checkout/sessions') {
        const owner = form.get('client_reference_id')
        const price = form.get('line_items[0][price]')
        const url = form.get('success_url')
        if (
          !owner ||
          !price ||
          !url ||
          form.get('line_items[0][quantity]') !== '3' ||
          form.get('subscription_data[metadata][userId]') !== owner
        )
          return send(400, {})
        purchase = { owner, price }
        return send(200, { id: checkout, url: url.replace('{CHECKOUT_SESSION_ID}', checkout) })
      }
      if (request.url === '/v1/billing_portal/sessions' && form.get('customer') === 'cus_parity') {
        portals += 1
        return send(200, { id: 'bps_parity', url: form.get('return_url') })
      }
      if (
        request.url === '/v1/setup_intents' &&
        form.get('customer') === 'cus_parity' &&
        form.get('usage') === 'off_session' &&
        form.get('metadata[userId]') === purchase?.owner
      ) {
        return send(200, { id: 'seti_parity', client_secret: randomUUID() })
      }
      return send(404, {})
    })
  })
  try {
    await new Promise((resolve) => receiver.listen(0, '127.0.0.1', resolve))
    await verifyBillingCheck(project, run, databaseURL, {
      STRIPE_API_URL: `http://127.0.0.1:${receiver.address().port}/v1`,
      STRIPE_SECRET_KEY: credential,
    })
    assert.equal(portals, 1)
  } finally {
    await new Promise((resolve) => receiver.close(resolve))
  }
}

async function verifyGitHubOAuth(project, run, databaseURL) {
  const clientSecret = randomUUID()
  const accessToken = randomUUID()
  const identity = randomUUID()
  const grants = new Map()
  let delivered = 0
  const receiver = createHttpServer((request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1')
    const json = (status, data) =>
      response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data))
    if (url.pathname === '/authorize' && request.method === 'GET') {
      const code = randomUUID()
      const state = url.searchParams.get('state')
      const challenge = url.searchParams.get('code_challenge')
      const callback = url.searchParams.get('redirect_uri')
      if (!state || !challenge || callback !== `${browserOrigin}/login`) {
        return json(400, { error: 'invalid_authorization' })
      }
      grants.set(code, { callback, challenge })
      const result = new URL(callback)
      result.search = new URLSearchParams({ code, state }).toString()
      return response.writeHead(302, { Location: result.href }).end()
    }
    if (url.pathname === '/token' && request.method === 'POST') {
      let payload = ''
      request.setEncoding('utf8')
      request.on('data', (data) => (payload += data))
      request.on('end', () => {
        const fields = new URLSearchParams(payload)
        const code = fields.get('code')
        const grant = grants.get(code)
        const challenge = createHash('sha256')
          .update(fields.get('code_verifier') ?? '')
          .digest('base64url')
        if (
          !grant ||
          challenge !== grant.challenge ||
          fields.get('redirect_uri') !== grant.callback ||
          fields.get('client_secret') !== clientSecret ||
          fields.get('client_id') !== 'parity-client'
        ) {
          json(200, { error: 'bad_verification_code' })
          return
        }
        grants.delete(code)
        delivered += 1
        json(200, { access_token: accessToken })
      })
      return
    }
    if (request.headers.authorization === `Bearer ${accessToken}`) {
      if (url.pathname === '/profile')
        return json(200, { id: identity, login: `github-${identity}` })
      if (url.pathname === '/emails') {
        return json(200, [{ email: `${identity}@example.test`, primary: true, verified: true }])
      }
    }
    return json(404, { error: 'unknown_route' })
  })
  try {
    await new Promise((resolve) => receiver.listen(0, '127.0.0.1', resolve))
    const providerOrigin = `http://127.0.0.1:${receiver.address().port}`
    const port = await availablePort()
    const origin = `http://127.0.0.1:${port}`
    await run(
      [
        'check',
        '--steps',
        'serve',
        '--ready',
        `${origin}/health/ready`,
        '--run',
        [process.execPath, file, '--oauth-client', `${origin}/api`].map(shellWord).join(' '),
      ],
      project,
      {
        DATABASE_URL: databaseURL,
        ...(process.env.MOLECULE_TEST_REDIS_URL && {
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
        }),
        APP_ORIGIN: browserOrigin,
        MOLECULE_TEST_GITHUB_ORIGIN: providerOrigin,
        OAUTH_GITHUB_CLIENT_ID: 'parity-client',
        OAUTH_GITHUB_CLIENT_SECRET: clientSecret,
        OAUTH_GITHUB_AUTHORIZE_URL: `${providerOrigin}/authorize`,
        OAUTH_GITHUB_TOKEN_URL: `${providerOrigin}/token`,
        OAUTH_GITHUB_USER_URL: `${providerOrigin}/profile`,
        OAUTH_GITHUB_EMAILS_URL: `${providerOrigin}/emails`,
      },
    )
    assert.equal(delivered, 1)
  } finally {
    await new Promise((resolve) => receiver.close(resolve))
  }
}

/** Keep the CLI catalog in sync with the runtime version it installs. */
async function checkCatalog(config) {
  const override = process.env.MLCL_PYTHON_SOURCE
  let manifest
  if (override) {
    manifest = JSON.parse(await readFile(join(override, 'parity.json'), 'utf8'))
  } else {
    const url = `https://raw.githubusercontent.com/molecule-dev/molecule/${config.source.rev}/python/parity.json`
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
    assert.ok(response.ok, 'The pinned Python parity manifest is unavailable.')
    manifest = await response.json()
  }
  const ported = Object.entries(manifest.packages)
    .filter(([, info]) => info.status === 'verified' || info.status === 'partial')
    .map(([name]) => name)
  assert.deepEqual(Object.keys(config.packages).sort(), ported.sort())
  console.log(`The Python CLI catalog matches all ${ported.length} packages with parity evidence.`)
}

/** Verify room join and presence using each transport on the generated API port. */
async function exerciseRealtime(origin, transport) {
  const room = 'cli-realtime-room'
  if (transport === 'ws') {
    const socket = new globalThis.WebSocket(origin.replace(/^http/, 'ws') + '/realtime-test')
    const frames = []
    socket.addEventListener('open', () => {
      socket.send(JSON.stringify({ event: 'molecule:join', data: { room } }))
    })
    socket.addEventListener('message', (event) => frames.push(JSON.parse(event.data)))
    try {
      for (let attempt = 0; attempt < 80 && frames.length < 2; attempt++) await delay(50)
      assert.deepEqual(frames[0], { event: 'molecule:joined', data: { room } })
      assert.equal(frames[1].event, 'molecule:presence')
      assert.equal(frames[1].data.presence.length, 1)
    } finally {
      socket.close()
    }
    return
  }
  if (transport === 'sse') {
    const url = new URL('/sse', origin)
    url.searchParams.set('room', room)
    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) })
    assert.ok(response.ok)
    assert.match(response.headers.get('content-type'), /^text\/event-stream/)
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    let stream = ''
    try {
      while (!stream.includes('event: molecule:presence')) {
        const part = await reader.read()
        assert.ok(!part.done, 'The SSE stream ended before the presence event.')
        stream += part.value
      }
      assert.match(stream, /event: connected/)
      assert.match(stream, /event: molecule:joined/)
      assert.ok(stream.includes(JSON.stringify({ room })))
    } finally {
      await reader.cancel()
    }
    return
  }
  assert.equal(transport, 'socketio')
  const url = new URL('/socket.io/', origin)
  url.search = 'EIO=4&transport=polling'
  const receive = async () => {
    const reply = await fetch(url, { signal: AbortSignal.timeout(5_000) })
    assert.ok(reply.ok)
    return (await reply.text()).split('\x1e')
  }
  const send = async (packet) => {
    const reply = await fetch(url, {
      method: 'POST',
      body: packet,
      signal: AbortSignal.timeout(5_000),
    })
    assert.ok(reply.ok)
    await reply.text()
  }
  const [handshake] = await receive()
  assert.ok(handshake.startsWith('0'))
  url.searchParams.set('sid', JSON.parse(handshake.slice(1)).sid)
  await send('40')
  assert.ok((await receive())[0].startsWith('40'))
  await send('42' + JSON.stringify(['molecule:join', { room }]))
  const packets = await receive()
  while (packets.length < 2) packets.push(...(await receive()))
  const frames = packets.map((packet) => JSON.parse(packet.slice(2)))
  assert.deepEqual(frames[0], ['molecule:joined', { room }])
  assert.equal(frames[1][0], 'molecule:presence')
  await send('41')
}

/** Exercise install, injection, swap, and verification through the public entry points. */
async function verifyAdditionalPythonDatabases(root, run) {
  const project = join(root, 'test-database-bonds')
  let database = '@molecule/api-database-duckdb'
  await run(
    [
      'create',
      'test-database-bonds',
      '--backend',
      'python',
      '--type',
      'api',
      '--packages',
      [database, user].join(','),
      '--no-interactive',
      '--no-verify',
    ],
    root,
  )
  const fixture = `
import asyncio
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from unittest.mock import patch
from uuid import uuid4
from fastapi.testclient import TestClient

def sign_up(app):
    with TestClient(app) as client:
        user = client.post('/api/users', json={'username': 'database-' + uuid4().hex[:12], 'password': 'valid-password'})
        assert user.status_code == 201
        headers = {'Authorization': 'Bearer ' + user.json()['accessToken']}
        assert client.get('/api/users/me', headers=headers).status_code == 200

provider = os.environ['MOLECULE_TEST_DATABASE_BOND']
if provider in {'duckdb', 'mysql'}:
    from app import app
    sign_up(app)
elif provider == 'motherduck':
    import duckdb
    native = duckdb.connect
    def hosted_fixture(path, *, read_only, config):
        assert path == 'md:fixture' and config.get('motherduck_token') == 'fixture-token'
        assert read_only is False
        return native(':memory:')
    with patch.object(duckdb, 'connect', side_effect=hosted_fixture):
        from app import app
        sign_up(app)
elif provider == 'd1':
    class D1Fixture(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_POST(self):
            command = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            authorized = self.headers.get('Authorization') == 'Bearer d1-fixture-token'
            row = {'value': command['params'][0]} if command['params'] else {'ready': 1}
            body = json.dumps({'success': authorized, 'result': [{'success': authorized, 'results': [row], 'meta': {'changes': 0}}]}).encode()
            self.send_response(200 if authorized else 403)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    async def inspect(app):
        async with app.router.lifespan_context(app):
            database = app.state.bonds.require('database')
            assert (await database.query('SELECT $1 AS value', ['fixture'])).rows == [{'value': 'fixture'}]

    with ThreadingHTTPServer(('127.0.0.1', 0), D1Fixture) as server:
        os.environ.update(D1_BASE_URL='http://127.0.0.1:' + str(server.server_port), D1_ACCOUNT_ID='fixture', D1_DATABASE_ID='fixture', D1_API_TOKEN='d1-fixture-token', D1_SCHEMA_PREPARED='1')
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            from app import app
            asyncio.run(inspect(app))
        finally:
            server.shutdown()
            worker.join()
  `.trim()
  await run(['check', '--steps', 'typecheck,lint,build,unit'], project)
  const names = ['duckdb', 'motherduck', 'd1']
  if (process.env.MOLECULE_TEST_MYSQL_URL) names.push('mysql')
  for (const name of names) {
    const target = `@molecule/api-database-${name}`
    if (target !== database) {
      await run(['swap', target, '--replace', database, '--no-interactive'], project)
      database = target
    }
    await execa('uv', ['run', '--locked', '--env-file', '.env', 'python', '-c', fixture], {
      cwd: project,
      env: {
        MOLECULE_TEST_DATABASE_BOND: name,
        MOLECULE_ACTIVITY_URL: '',
        DUCKDB_PATH: ':memory:',
        MOTHERDUCK_DATABASE: 'md:fixture',
        MOTHERDUCK_TOKEN: 'fixture-token',
        MYSQL_URL: process.env.MOLECULE_TEST_MYSQL_URL,
      },
    })
  }
  console.log(
    `The generated Python API verified database provider swaps across ${names.join(', ')}.`,
  )
}

async function exercisePGliteClient(baseURL) {
  const client = createJWTAuthClient({
    baseURL,
    loginEndpoint: '/users/log-in',
    registerEndpoint: '/users',
    currentUserEndpoint: '/users/me',
    logoutEndpoint: '/users/logout',
    sessionStorage: 'memory',
  })
  const email = `${randomUUID()}@example.test`
  const password = randomUUID()
  try {
    const registered = await client.register({ email, password })
    assert.equal(registered.user.email, email)
    await client.logout()
    const signedIn = await client.login({ email, password })
    assert.equal(signedIn.user.id, registered.user.id)
    const response = await fetch(`${baseURL}/devices`, {
      headers: { authorization: `Bearer ${client.getAccessToken()}` },
    })
    assert.equal(response.status, 200)
    assert.ok((await response.json()).some((device) => device.isCurrent))
  } finally {
    client.destroy()
  }
}

async function verifyPGliteAndUtilities(root, run) {
  const project = join(root, 'test-pglite')
  const pglite = '@molecule/api-database-pglite'
  await run(
    [
      'create',
      'test-pglite',
      '--backend',
      'python',
      '--type',
      'api',
      '--packages',
      [pglite, user, device].join(','),
      '--no-interactive',
      '--no-verify',
    ],
    root,
  )
  const state = JSON.parse(await readFile(join(project, 'molecule.python.json'), 'utf8'))
  assert.match(state.nodeRuntime, /^[0-9a-f]{16}$/)
  const runtime = join(project, '.molecule-python-node', state.nodeRuntime)
  const lockfile = await readFile(join(runtime, 'package-lock.json'), 'utf8')
  const installed = join(runtime, 'node_modules', '@electric-sql', 'pglite', 'package.json')
  assert.equal(JSON.parse(await readFile(installed, 'utf8')).version, '0.5.11')
  await run(['swap', sqlite, '--replace', pglite, '--no-interactive'], project)
  await run(['swap', pglite, '--replace', sqlite, '--no-interactive'], project)
  await run(
    [
      'add',
      '@molecule/api-database-remote',
      '@molecule/api-openapi',
      '@molecule/api-wallet-pass',
      '--inject',
    ],
    project,
  )

  await rm(join(runtime, 'node_modules'), { recursive: true, force: true })
  const env = {
    PGLITE_NODE_PACKAGES: '',
    PGLITE_DATA_DIR: './data/pglite',
    MOLECULE_ACTIVITY_URL: '',
  }
  await run(['check', '--steps', 'typecheck,lint,build,unit'], project, env)
  assert.equal(await readFile(join(runtime, 'package-lock.json'), 'utf8'), lockfile)
  assert.equal(JSON.parse(await readFile(installed, 'utf8')).version, '0.5.11')
  const origin = `http://127.0.0.1:${await availablePort()}`
  await run(
    [
      'check',
      '--steps',
      'serve',
      '--ready',
      `${origin}/health/ready`,
      '--run',
      [process.execPath, file, '--pglite-client', `${origin}/api`].map(shellWord).join(' '),
    ],
    project,
    env,
  )
  const fixture = `
import asyncio
import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import Encoding, PrivateFormat, NoEncryption
from pydantic import BaseModel
from molecule_api.database_remote import connect_remote
from molecule_api.openapi import annotate_operation, define_openapi, route_to_operation, validate_request
from molecule_api.wallet_pass import create_google_wallet_jwt

async def inspect_database():
    db = await connect_remote({'url': ':memory:', 'type': 'sqlite'})
    try:
        assert (await db.run_query('SELECT ? as value', [42]))['rows'] == [{'value': 42}]
    finally:
        await db.disconnect()

class Body(BaseModel):
    count: int

doc = define_openapi({'info': {'title': 'Fixture', 'version': '1'}})
assert doc['openapi'] == '3.1.0'
route = {'method': 'POST', 'path': '/demo', 'request': {'body': Body}}
op = annotate_operation(route, route_to_operation(route), doc)
assert validate_request(op, {'body': {'count': '4'}})['data']['body'] == {'count': 4}
key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
account = {'clientEmail': 'fixture@example.test', 'privateKey': key.private_bytes(Encoding.PEM, PrivateFormat.PKCS8, NoEncryption()).decode()}
token = create_google_wallet_jwt({'id': 'fixture.class'}, {'id': 'fixture.object'}, account)
assert jwt.decode(token, key.public_key(), algorithms=['RS256'], audience='google')['payload']['eventTicketObjects'] == [{'id': 'fixture.object'}]
asyncio.run(inspect_database())
  `.trim()
  await execa('uv', ['run', '--locked', '--env-file', '.env', 'python', '-c', fixture], {
    cwd: project,
    env,
  })
  console.log(
    'The generated Python API verified PGlite with the original client, remote database inspection, Wallet, and OpenAPI.',
  )
}

async function verifyImageAndStaging(root, run) {
  const project = join(root, 'test-image-ports')
  const sharp = '@molecule/api-image-sharp'
  const jimp = '@molecule/api-image-jimp'
  const hosted = '@molecule/api-image-molecule'
  await run(
    [
      'create',
      'test-image-ports',
      '--backend',
      'python',
      '--type',
      'api',
      '--packages',
      sharp,
      '--no-interactive',
      '--no-verify',
    ],
    root,
  )
  await run(
    [
      'add',
      '@molecule/api-external-auth-supabase',
      '@molecule/api-staging',
      '@molecule/api-staging-state',
      '--inject',
    ],
    project,
  )
  const python = (code, extra = {}) =>
    execa('uv', ['run', '--locked', '--env-file', '.env', 'python', '-c', code.trim()], {
      cwd: project,
      env: { MOLECULE_ACTIVITY_URL: '', ...extra },
    })
  const native = `
import asyncio
import os
from io import BytesIO
from PIL import Image as Raster
from app import app
from molecule_api.image import Image

async def verify():
    image = Image(app.state.bonds)
    source = BytesIO()
    Raster.new('RGBA', (9, 6), '#20703080').save(source, 'PNG')
    selected = os.environ['IMAGE_CHECK_PROVIDER']
    assert type(image.get_provider()).__name__ == selected
    size = await image.get_metadata(await image.resize(source.getvalue(), {'width': 4, 'height': 4, 'fit': 'inside'}))
    assert (size['width'], size['height']) == ((4, 3) if selected == 'SharpImageProvider' else (4, 4))
    encoded = await image.convert(source.getvalue(), 'png')
    assert (await image.get_metadata(encoded))['hasAlpha']

asyncio.run(verify())
  `
  await python(native, { IMAGE_CHECK_PROVIDER: 'SharpImageProvider' })
  await run(['swap', jimp, '--replace', sharp, '--no-interactive'], project)
  await python(native, { IMAGE_CHECK_PROVIDER: 'JimpImageProvider' })
  await run(['swap', hosted, '--replace', jimp, '--no-interactive'], project)
  await run(['check', '--steps', 'typecheck,lint,build,unit'], project)
  await python(`
import asyncio
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from molecule_api.external_auth import ExternalAuth
from molecule_api.image import Image
from molecule_api.staging import branch_to_slug
from molecule_api.staging_state import add_environment, allocate_port, get_environment

class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass
    def reply(self, body):
        data = json.dumps(body).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def do_GET(self):
        assert self.path == '/auth/v1/user'
        assert self.headers.get('apikey') == 'sb_publishable_fixture'
        assert self.headers.get('Authorization') == 'Bearer fixture-user'
        self.reply({'id': 'issuer-id', 'email': 'fixture@example.test'})
    def do_POST(self):
        assert self.path == '/image/transform'
        assert self.headers.get('Authorization') == 'Bearer image-fixture'
        request = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        assert request == {'image': 'c291cmNl', 'ops': [{'op': 'thumbnail', 'size': 3}]}
        self.reply({'data': 'Zml4dHVyZQ==', 'mimeType': 'image/png', 'format': 'png', 'width': 3, 'height': 3, 'bytes': 7})

async def verify():
    from app import app
    assert await Image(app.state.bonds).thumbnail(b'source', 3) == b'fixture'
    assert await ExternalAuth(app.state.bonds).verify_user_token('fixture-user') == {'userId': 'issuer-id', 'email': 'fixture@example.test'}
    root = Path('staging-fixture')
    slug = branch_to_slug('refs/heads/Feature/Python')
    assert slug == 'feature-python'
    record = {'slug': slug, 'branch': 'Feature/Python', 'driver': 'fixture', 'status': 'running', 'createdAt': '2026-01-01', 'updatedAt': '2026-01-01', 'urls': {}, 'ports': {'api': 4100}}
    await add_environment(root, record)
    assert (await get_environment(root, slug)) == record
    assert await allocate_port(root, {'start': 4100, 'end': 4110}) == {'api': 4101, 'app': 4102, 'db': 4103}

with ThreadingHTTPServer(('127.0.0.1', 0), Fixture) as server:
    url = 'http://127.0.0.1:' + str(server.server_port)
    os.environ.update(MOLECULE_SERVICES_URL=url, MOLECULE_API_KEY='image-fixture', SUPABASE_URL=url, SUPABASE_ANON_KEY='sb_publishable_fixture')
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        asyncio.run(verify())
    finally:
        server.shutdown()
        worker.join()
  `)
  console.log(
    'The generated Python API verified three image provider swaps, Supabase token verification, and shared staging state.',
  )
}

async function verifyWearablesAndFirmware(root, run) {
  const project = join(root, 'test-wearable-firmware')
  const fitbit = '@molecule/api-wearable-fitbit'
  const oura = '@molecule/api-wearable-oura'
  await run(
    [
      'create',
      'test-wearable-firmware',
      '--backend',
      'python',
      '--type',
      'api',
      '--packages',
      '@molecule/api-resource-firmware',
      '--no-interactive',
      '--no-verify',
    ],
    root,
  )
  await run(['add', fitbit, '--inject'], project)
  await run(['swap', oura, '--replace', fitbit, '--no-interactive'], project)
  await run(['add', fitbit, '--inject'], project)
  await run(['check', '--steps', 'typecheck,lint,build,unit'], project)
  const fixture = `
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import parse_qs
from fastapi.testclient import TestClient
from molecule_api.wearable import Wearables

class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass
    def do_POST(self):
        assert self.path in {'/fitbit/token', '/oura/token'}
        form = parse_qs(self.rfile.read(int(self.headers['Content-Length'])).decode())
        assert form['grant_type'] == ['authorization_code']
        if self.path == '/fitbit/token':
            assert form['code_verifier'] == ['fixture-verifier'] and form['client_id'] == ['fixture-fitbit']
        else:
            assert self.headers.get('Authorization', '').startswith('Basic ')
        data = json.dumps({'access_token':'synthetic-session', 'refresh_token':'synthetic-refresh', 'expires_in':900, 'user_id':'fixture-user'}).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

def verify():
    from app import app
    app_providers = Wearables(app.state.bonds)
    assert set(app_providers.list_providers()) == {'fitbit', 'oura'}
    async def connect(user_id):
        fitbit = await app_providers.get_provider('fitbit').connect_with_verifier(user_id, 'fixture-code', 'fixture-verifier')
        oura = await app_providers.get_provider('oura').connect(user_id, 'fixture-code')
        assert fitbit.providerAccountId == 'fixture-user' and oura.providerAccountId == ''
        rows = (await app.state.store.database.query('SELECT payload FROM molecule_wearable_secrets')).rows
        assert len(rows) == 2 and all(row['payload'].startswith('v1:') and 'synthetic' not in row['payload'] for row in rows)
    with TestClient(app) as client:
        identity = client.post('/api/users', json={'username':'firmware-fixture', 'password':'valid-password'})
        assert identity.status_code == 201
        user_id = identity.json()['user']['id']
        headers = {'Authorization':'Bearer ' + identity.json()['accessToken']}
        version = client.post('/api/firmware', json={'version':'1.0','device_type':'fixture'}, headers=headers)
        assert version.status_code == 201 and version.json()['status'] == 'draft'
        released = client.post('/api/firmware/' + version.json()['id'] + '/publish', headers=headers)
        assert released.status_code == 200 and released.json()['status'] == 'published'
        assert client.get('/api/firmware?status=published', headers=headers).json() == [released.json()]
        client.portal.call(connect, user_id)

with ThreadingHTTPServer(('127.0.0.1', 0), Fixture) as server:
    url = 'http://127.0.0.1:' + str(server.server_port)
    os.environ.update(FITBIT_TOKEN_URL=url + '/fitbit/token', OURA_TOKEN_URL=url + '/oura/token',
        OAUTH_FITBIT_CLIENT_ID='fixture-fitbit', OAUTH_FITBIT_CLIENT_SECRET='', OAUTH_OURA_CLIENT_ID='fixture-oura',
        OAUTH_OURA_CLIENT_SECRET='fixture-oura-secret', OAUTH_FITBIT_REDIRECT_URI='https://example.test/fitbit',
        OAUTH_OURA_REDIRECT_URI='https://example.test/oura')
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        verify()
    finally:
        server.shutdown()
        worker.join()
  `.trim()
  await execa('uv', ['run', '--locked', '--env-file', '.env', 'python', '-c', fixture], {
    cwd: project,
    env: { MOLECULE_ACTIVITY_URL: '' },
  })
  console.log(
    'The generated Python API verified named wearable swaps, encrypted connection tokens, and firmware release routes.',
  )
}

async function verifyUploadAndTemplateProviders(root, run) {
  const project = join(root, 'test-upload-templates')
  const filesystem = '@molecule/api-uploads-filesystem'
  const encrypted = '@molecule/api-uploads-encrypted'
  const mirror = '@molecule/api-uploads-mirror'
  const s3 = '@molecule/api-uploads-s3'
  const handlebars = '@molecule/api-templating-handlebars'
  const mjml = '@molecule/api-templating-mjml'
  const expectTemplateRuntime = async (packages) => {
    const state = JSON.parse(await readFile(join(project, 'molecule.python.json'), 'utf8'))
    assert.match(state.nodeRuntime, /^[a-f0-9]{16}$/)
    const runtime = join(project, '.molecule-python-node', state.nodeRuntime, 'node_modules')
    for (const [name, version] of Object.entries(packages)) {
      const manifest = JSON.parse(await readFile(join(runtime, name, 'package.json'), 'utf8'))
      assert.equal(manifest.version, version)
    }
  }
  await run(
    [
      'create',
      'test-upload-templates',
      '--backend',
      'python',
      '--type',
      'api',
      '--packages',
      [filesystem, handlebars].join(','),
      '--no-interactive',
      '--no-verify',
    ],
    root,
  )
  await expectTemplateRuntime({ handlebars: '4.7.10' })
  await run(['add', '@molecule/api-image-compositor', '--inject'], project)
  const fixture = `
import asyncio
import os
from pathlib import Path
from app import app
from molecule_api.bonds.pillow_raster import PillowRasterCodec
from molecule_api.image_compositor import composite_image
from molecule_api.templating import Templates
from molecule_api.uploads import FileInfo, Uploads

async def data():
    yield b'fixture archive'

async def verify():
    uploads = Uploads(app.state.bonds).get_provider()
    provider = os.environ['UPLOAD_VERIFY_PROVIDER']
    assert type(uploads).__name__ == provider
    if provider != 'S3Uploads' or os.getenv('MOLECULE_TEST_S3_ENDPOINT'):
        file = uploads.upload('attachment', data(), FileInfo('fixture.txt', 'utf-8', 'text/plain'))
        try:
            await file.wait()
            assert file.uploaded
            result = await uploads.get_file(file.id)
            assert b''.join([chunk async for chunk in result]) == b'fixture archive'
            if provider == 'EncryptedUploads':
                inner = uploads.parse_id(file.id).inner_id
                assert b'fixture archive' not in (Path(os.environ['FILE_UPLOAD_PATH']) / inner).read_bytes()
            elif provider == 'MirrorUploads':
                copies = uploads.parse_id(file.id)
                assert [copy['target'] for copy in copies] == ['primary', 'replica']
                assert (Path(os.environ['UPLOAD_MIRROR_REPLICA_PATH']) / copies[1]['id']).read_bytes() == b'fixture archive'
            else:
                assert (await uploads.head_file(file.id))['bytes'] == 15
        finally:
            await uploads.delete_file(file.id)
            if provider == 'S3Uploads':
                await uploads.close()
    templates = Templates(app.state.bonds)
    if provider == 'S3Uploads':
        markup = '<mjml><mj-body><mj-section><mj-column><mj-text>Hello {{name}}</mj-text></mj-column></mj-section></mj-body></mjml>'
        compiled = await templates.compile(markup)
        rendered = await templates.render_compiled(compiled, {'name':'Molecule'})
        assert '<!doctype html>' in rendered.lower() and 'Hello Molecule' in rendered
    else:
        assert await templates.render('Hi {{name}}', {'name':'<world>'}) == 'Hi &lt;world&gt;'
    codec = PillowRasterCodec()
    doc = {'width':2,'height':2,'layers':[{'kind':'fill','color':'#f00','position':{'x':0,'y':0,'width':2,'height':2}}]}
    image = await composite_image(doc, raster=codec)
    assert (await codec.decode(image)).data == bytes([255,0,0,255])*4

asyncio.run(verify())
  `.trim()
  const env = {
    MOLECULE_ACTIVITY_URL: '',
    FILE_UPLOAD_PATH: join(project, 'data', 'primary'),
    UPLOAD_MIRROR_REPLICA_PATH: join(project, 'data', 'replica'),
    ...(process.env.MOLECULE_TEST_S3_ENDPOINT && {
      AWS_S3_BUCKET: process.env.MOLECULE_TEST_S3_BUCKET,
      AWS_S3_REGION: 'garage',
      AWS_S3_ENDPOINT: process.env.MOLECULE_TEST_S3_ENDPOINT,
      AWS_S3_FORCE_PATH_STYLE: 'true',
      AWS_ACCESS_KEY_ID: process.env.MOLECULE_TEST_S3_ACCESS_KEY,
      AWS_SECRET_ACCESS_KEY: process.env.MOLECULE_TEST_S3_SECRET_KEY,
      AWS_SESSION_TOKEN: '',
      AWS_REQUEST_CHECKSUM_CALCULATION: 'when_required',
    }),
  }
  let current = filesystem
  for (const [target, provider] of [
    [encrypted, 'EncryptedUploads'],
    [mirror, 'MirrorUploads'],
    [s3, 'S3Uploads'],
  ]) {
    await run(['swap', target, '--replace', current, '--no-interactive'], project)
    current = target
    if (target === s3) {
      await run(['swap', mjml, '--replace', handlebars, '--no-interactive'], project)
      await expectTemplateRuntime({ handlebars: '4.7.10', mjml: '5.4.1' })
    }
    await execa('uv', ['run', '--locked', '--env-file', '.env', 'python', '-c', fixture], {
      cwd: project,
      env: { ...env, UPLOAD_VERIFY_PROVIDER: provider },
    })
  }
  await run(['check', '--steps', 'typecheck,lint,build,unit'], project, env)
  console.log(
    'The generated Python API verified encrypted, mirror, and S3 upload swaps, Handlebars and MJML, and image compositing.',
  )
}

async function verifyDocumentMediaAndGitProviders(root, run) {
  const project = join(root, 'test-document-media')
  const pdfKit = '@molecule/api-pdf-pdfkit'
  const chromiumPdf = '@molecule/api-pdf-puppeteer'
  const hostedPdf = '@molecule/api-pdf-molecule'
  const chromiumScreenshots = '@molecule/api-screenshots-puppeteer'
  const hostedScreenshots = '@molecule/api-screenshots-molecule'
  const gitHosts = ['github', 'gitlab', 'gitea', 'smolforge'].map(
    (vendor) => `@molecule/api-git-provider-${vendor}`,
  )
  await run(
    [
      'create',
      'test-document-media',
      '--backend',
      'python',
      '--type',
      'api',
      '--packages',
      [pdfKit, chromiumScreenshots].join(','),
      '--no-interactive',
      '--no-verify',
    ],
    root,
  )
  await run(
    [
      'add',
      '@molecule/api-media-streaming-hls',
      '@molecule/api-compliance-gdpr',
      ...gitHosts,
      '--inject',
    ],
    project,
  )
  const fixture = `
import asyncio
import base64
import io
import json
import os
import shutil
import subprocess
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from pypdf import PdfWriter
from molecule_api.compliance import Compliance
from molecule_api.git_provider import GitProviders
from molecule_api.media_streaming import MediaStreaming
from molecule_api.pdf import PDFs
from molecule_api.screenshots import Screenshots

class Protocol(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        assert self.headers['Authorization'] == 'Bearer parity-document-fixture'
        received = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        if self.path == '/services/pdf/from-html':
            assert 'Fixture document' in received['html']
            writer = PdfWriter()
            writer.add_blank_page(72, 144)
            buffer = io.BytesIO()
            writer.write(buffer)
            data = buffer.getvalue()
            result = {'mimeType': 'application/pdf', 'pageCount': 1}
        else:
            assert self.path == '/services/screenshots/capture' and received['options']['width'] == 120
            data = b'fixture-image'
            result = {'mimeType': 'image/png', 'width': 120, 'height': 80}
        result.update(data=base64.b64encode(data).decode(), bytes=len(data))
        body = json.dumps(result).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

async def verify():
    from app import app
    mode = os.environ['DOCUMENT_MEDIA_MODE']
    chromium = os.getenv('CHROMIUM_EXECUTABLE_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    async with app.router.lifespan_context(app):
        registry = app.state.bonds
        pdfs = PDFs(registry)
        screenshots = Screenshots(registry)
        if mode != 'chromium' or chromium:
            document = await pdfs.from_html('<h1>Fixture document</h1>')
            assert document.startswith(b'%PDF-') and await pdfs.get_page_count(document) == 1
            if mode == 'chromium':
                assert (await pdfs.to_images(document, {'dpi': 25}))[0].startswith(b'\\x89PNG')
        if mode == 'hosted':
            assert await screenshots.capture({'html': '<p>Fixture</p>'}, {'width': 120, 'height': 80}) == b'fixture-image'
        elif chromium:
            from molecule_api.bonds.puppeteer_screenshots import image_dimensions
            png = await screenshots.capture({'html': '<p>Fixture</p>'}, {'width': 120, 'height': 80})
            assert image_dimensions(png) == (120, 80)
        if mode == 'local':
            assert [provider.id for provider in GitProviders(registry).list_git_providers()] == ['gitea', 'github', 'gitlab', 'smolforge']
            compliance = Compliance(registry)
            await compliance.set_consent('fixture-account', {'purpose': 'updates', 'granted': True})
            assert (await compliance.get_consent('fixture-account'))['consents'][0]['granted']
            assert (await compliance.delete_user_data('fixture-account', {'categories': ['preferences']}))['status'] == 'failed'
            assert (await compliance.get_consent('fixture-account'))['consents'] == []
            streams = MediaStreaming(registry)
            playlist = streams.generate_manifest([{'index': 0, 'uri': 'segment.ts', 'duration': 3}])
            assert '#EXTINF:3.000000,\\nsegment.ts' in playlist
            if ffmpeg := shutil.which('ffmpeg'):
                with TemporaryDirectory() as temp:
                    source = Path(temp) / 'fixture.mp4'
                    command = [ffmpeg, '-nostdin', '-loglevel', 'error', '-f', 'lavfi', '-i',
                        'color=c=navy:s=64x48:r=12:d=1.2', '-an', '-c:v', 'libx264', str(source)]
                    await asyncio.to_thread(subprocess.run, command, check=True, timeout=20)
                    stream = await streams.create_stream(source, {'outputPath': temp})
                    assert stream['protocol'] == 'hls' and (await streams.get_segment(stream['id'], 0)).startswith(b'G')

with ThreadingHTTPServer(('127.0.0.1', 0), Protocol) as server:
    os.environ['MOLECULE_SERVICES_URL'] = f'http://127.0.0.1:{server.server_port}/services'
    os.environ['MOLECULE_API_KEY'] = 'parity-document-fixture'
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        asyncio.run(verify())
    finally:
        server.shutdown()
        worker.join()
  `.trim()
  let current = pdfKit
  for (const [target, mode] of [
    [pdfKit, 'local'],
    [chromiumPdf, 'chromium'],
    [hostedPdf, 'hosted'],
  ]) {
    if (target !== current)
      await run(['swap', target, '--replace', current, '--no-interactive'], project)
    current = target
    if (mode === 'hosted') {
      await run(
        ['swap', hostedScreenshots, '--replace', chromiumScreenshots, '--no-interactive'],
        project,
      )
    }
    await execa('uv', ['run', '--locked', '--env-file', '.env', 'python', '-c', fixture], {
      cwd: project,
      env: { DOCUMENT_MEDIA_MODE: mode, MOLECULE_ACTIVITY_URL: '' },
    })
  }
  await run(['check', '--steps', 'typecheck,lint,build,unit'], project)
  console.log(
    'The generated Python API verified PDF and screenshot swaps, HLS encoding, GDPR consent, and four named Git providers.',
  )
}

async function verifyProjectArchivesAndDeployment(root, run) {
  const project = join(root, 'test-project-archive')
  await run(
    [
      'create',
      'test-project-archive',
      '--backend',
      'python',
      '--type',
      'api',
      '--packages',
      '@molecule/api-uploads-filesystem,@molecule/api-project-archive-object-storage',
      '--no-interactive',
      '--no-verify',
    ],
    root,
  )
  await run(
    [
      'add',
      '@molecule/api-payroll-tax-us',
      '@molecule/api-ci-github-actions',
      '@molecule/api-deploy-target-s3',
      '@molecule/api-reporting-database',
      '@molecule/api-testing',
      '@molecule/api-mock-server',
      '@molecule/api-formula-engine',
      ...['sqlite', 'duckdb', 'postgresql', 'mysql', 'd1', 'motherduck', 'pglite'].map(
        (kind) => `@molecule/api-project-archive-external-state-${kind}`,
      ),
      '--inject',
    ],
    project,
  )
  const fixture = `
import asyncio
import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import uuid4
import httpx
from app import app
from molecule_api.deploy_target import DeployTargets
from molecule_api.formula_engine import Sheet
from molecule_api.github_actions import generate_workflow, workflows
from molecule_api.mock_server import create_mock_server
from molecule_api.payroll_tax_us import calculate_payroll_tax
from molecule_api.project_archive import ProjectArchives
from molecule_api.reporting import Reporting
from molecule_api.testing import create_user_fixture

async def verify():
    async with app.router.lifespan_context(app):
        registry = app.state.bonds
        archives = ProjectArchives(registry)
        provider = archives.require_provider()
        assert sorted(archives.get_external_state_providers()) == ['d1', 'duckdb', 'motherduck', 'mysql', 'pglite', 'postgresql', 'sqlite']
        external = archives.get_external_state_provider('sqlite')
        with TemporaryDirectory() as root:
            scratch = Path(root)
            db_path = scratch / 'example.sqlite'
            with closing(sqlite3.connect(db_path)) as database:
                database.executescript("CREATE TABLE projects (name TEXT); INSERT INTO projects VALUES ('sample');")
            os.environ['MOLECULE_ARCHIVE_SQLITE_DATABASES'] = json.dumps({'fixture': [str(db_path)]})
            snapshot = await external.capture({'projectId': 'fixture', 'workDir': scratch})
            result = await provider.archive({'projectId': 'fixture', 'parts': snapshot['parts']})
            try:
                assert result['verified']
                assert (await provider.status(result['storageId']))['projectId'] == 'fixture'
                restored = await provider.restore({'projectId': 'fixture', 'storageId': result['storageId']})
                [part] = restored['parts']
                output = scratch / 'restore.sql'
                output.write_bytes(part['content'])
                db_path.unlink()
                await external.restore({'projectId': 'fixture', 'records': snapshot['records'], 'partPath': lambda _: output})
                with closing(sqlite3.connect(db_path)) as database:
                    assert database.execute('SELECT name FROM projects').fetchone() == ('sample',)
            finally:
                await provider.remove(result['storageId'])
            user = create_user_fixture(name='Generated fixture user')
            (scratch / 'users.json').write_text(json.dumps([user]), encoding='utf-8')
            mock = await create_mock_server('test', fixtures_path=scratch, port=0, logging=False)
            try:
                async with httpx.AsyncClient(base_url=f'http://127.0.0.1:{mock.port}') as client:
                    assert (await client.get('/api/users')).json() == [user]
            finally:
                await mock.close()
        database = registry.require('database')
        await database.query('CREATE TABLE parity_reports (amount INTEGER)')
        try:
            await database.query('INSERT INTO parity_reports VALUES ($1), ($2)', (4, 5))
            query = {'table': 'parity_reports', 'measures': [{'field': 'amount', 'function': 'sum', 'alias': 'total'}]}
            reports = Reporting(registry)
            assert await reports.aggregate(query) == {'rows': [{'total': 9}], 'total': 2}
            assert await reports.export_report(query, 'csv') == b'total\\n9'
        finally:
            await database.query('DROP TABLE parity_reports')
        target = DeployTargets(registry).require_provider('s3')
        assert target.hosts == 'static-files'
        if os.getenv('MOLECULE_TEST_S3_ENDPOINT'):
            site = 'mlcl-parity-' + uuid4().hex
            try:
                release = await target.deploy({'siteId': site, 'releaseId': 'first', 'routing': {'basePath': None, 'unmatchedPaths': 'not-found'},
                    'files': [{'path': '/index.html', 'body': b'<h1>Molecule</h1>'}]})
                assert release['origin']['manifestUrl'].endswith('/first/manifest.json') and release['fileCount'] == 1
            finally:
                await target.remove(site)
        payroll = calculate_payroll_tax({'year': 2025, 'filingStatus': 'single', 'payPeriod': 'biweekly', 'grossCents': 500000, 'ytdCents': 0})
        assert payroll['ficaCents'] == 31000
        assert 'npm run db:setup' in generate_workflow(workflows.project_ci(database=True))
        sheet = Sheet()
        sheet.set_value('A1', 4)
        sheet.set_formula('B1', '=SUM(A1,5)')
        assert sheet.get_value('B1') == 9

asyncio.run(verify())
  `.trim()
  const env = {
    FILE_UPLOAD_PATH: join(project, 'data', 'project-archives'),
    MOLECULE_ACTIVITY_URL: '',
    ...(process.env.MOLECULE_TEST_S3_ENDPOINT && {
      DEPLOY_TARGET_S3_BUCKET: process.env.MOLECULE_TEST_S3_BUCKET,
      DEPLOY_TARGET_S3_PUBLIC_URL: 'https://files.example.test',
      DEPLOY_TARGET_S3_ENDPOINT: process.env.MOLECULE_TEST_S3_ENDPOINT,
      DEPLOY_TARGET_S3_REGION: 'garage',
      DEPLOY_TARGET_S3_FORCE_PATH_STYLE: 'true',
      DEPLOY_TARGET_S3_ACCESS_KEY_ID: process.env.MOLECULE_TEST_S3_ACCESS_KEY,
      DEPLOY_TARGET_S3_SECRET_ACCESS_KEY: process.env.MOLECULE_TEST_S3_SECRET_KEY,
    }),
  }
  await execa('uv', ['run', '--locked', '--env-file', '.env', 'python', '-c', fixture], {
    cwd: project,
    env,
  })
  await run(['check', '--steps', 'typecheck,lint,build,unit'], project, env)
  console.log(
    'The generated Python API verified project archives, SQLite recovery, S3 deployment, reporting, mock fixtures, payroll, workflows, and formulas.',
  )
}

/** Exercise services through the same generated project used for the PostgreSQL browser runs. */
async function verifyModelHosting(root, run) {
  const project = join(root, 'model-hosting')
  const providers = ['cloud-run', 'docker', 'koyeb', 'modal', 'runpod']
  const hosting = providers.map((name) => `@molecule/api-model-hosting-${name}`)
  const ltx = '@molecule/api-ai-video-generation-ltx'
  const minimax = '@molecule/api-ai-video-generation-minimax'
  await run(
    [
      'create',
      project,
      '--type',
      'api',
      '--backend',
      'python',
      '--packages',
      sqlite,
      '--no-interactive',
      '--no-verify',
    ],
    root,
  )
  await run(['add', ...hosting, ltx, '@molecule/api-proxy-agent', '--inject'], project)
  const inspect = (provider) =>
    execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'import asyncio',
          'from importlib.metadata import version',
          'from app import app',
          'from molecule_api.ai_video_generation import AIVideoGeneration',
          'from molecule_api.model_hosting import ModelHosting',
          'from molecule_api.proxy_agent import get_proxy_url',
          'async def verify():',
          '    async with app.router.lifespan_context(app):',
          '        hosting = ModelHosting(app.state.bonds)',
          `        assert sorted(hosting.get_all_providers()) == ${JSON.stringify(providers)}`,
          '        assert hosting.get_provider_by_name("docker").name == "docker"',
          '        assert hosting.get_provider_by_name("modal").capabilities["platformAuth"]',
          `        assert AIVideoGeneration(app.state.bonds).require_provider().name == ${JSON.stringify(provider)}`,
          '        assert get_proxy_url("https://example.test", environment={"HTTPS_PROXY": "http://proxy.test:8080"}) == "http://proxy.test:8080"',
          '        assert version("modal") == "1.7.0"',
          'asyncio.run(verify())',
        ].join('\n'),
      ],
      { cwd: project },
    )
  await inspect('ltx')
  await run(['swap', minimax, '--replace', ltx, '--no-interactive'], project)
  await inspect('minimax')
  const report = await run(['check', '--steps', 'typecheck,lint,build,unit', '--json'], project)
  assert.ok(JSON.parse(report.stdout).ok, 'Model-hosting project checks should pass.')
  console.log('Generated Python API verified five named hosting bonds and the LTX to MiniMax swap.')
}

async function verifyResourceInfrastructure(root, run) {
  const project = join(root, 'resource-infrastructure')
  await run(
    [
      'create',
      project,
      '--type',
      'api',
      '--backend',
      'python',
      '--packages',
      `${sqlite},@molecule/api-resource-device`,
      '--no-interactive',
      '--no-verify',
    ],
    root,
  )
  await run(
    [
      'add',
      '@molecule/api-bonds-default-express',
      '@molecule/api-paracrine-file',
      '@molecule/api-deploy-rollout-default',
      '@molecule/api-deploy-rollout-fly',
      '@molecule/api-deploy-rollout-sandbox',
      '@molecule/api-code-sandbox-docker',
      '@molecule/api-staging-docker-compose',
      '@molecule/api-canvas-render',
      '@molecule/api-audio-render',
      '@molecule/api-video-render',
      '@molecule/api-animation-renderer',
      '@molecule/api-export-pptx',
      '@molecule/api-git-workspace',
      '@molecule/api-agent-run',
      '@molecule/api-agent-runtime-claude-code',
      '@molecule/api-ai-agents-llm',
      '@molecule/api-ai-tools',
      '@molecule/api-ai-translation-bergamot',
      '@molecule/api-ai-decisions-intern-decision',
      '@molecule/api-ai-decisions-jeff',
      '@molecule/api-ai-decisions-jev',
      '@molecule/api-ai-decisions-kev',
      '@molecule/api-ai-decisions-laya',
      '@molecule/api-ai-decisions-liquid-d1',
      '@molecule/api-ai-decisions-llm',
      '@molecule/api-ai-decisions-molecule',
      '--inject',
    ],
    project,
  )
  const cwd = project
  const env = { PARACRINE_DIR: join(project, 'fixture-mailbox') }
  const uv = (...command) =>
    execa('uv', ['run', '--locked', '--env-file', '.env', ...command], { cwd, env })
  await uv('paracrine', 'send', '--from', 'cli', '--to', 'worker', 'fixture message')
  await uv(
    'python',
    '-c',
    [
      'import asyncio',
      'from app import app',
      'from molecule_api.ai_agents import AIAgents',
      'from molecule_api.ai_decisions import AIDecisions',
      'from molecule_api.ai_translation import AITranslation',
      'from molecule_api.audio_render import build_ffmpeg_args',
      'from molecule_api.bonds.fly_rollout import parse_fly_duration_ms',
      'from molecule_api.bonds.sandbox_rollout import SandboxInstances',
      'from molecule_api.canvas_render import render_canvas_document',
      'from molecule_api.canvas_native import canvas_packages',
      'from molecule_api.code_sandbox import CodeSandbox',
      'from molecule_api.default_bonds import DefaultBonds',
      'from molecule_api.deploy_rollout import DeployRollout',
      'from molecule_api.export_pptx import export_pptx',
      'from molecule_api.git_workspace import GitWorkspace',
      'from molecule_api.paracrine import Paracrine',
      'from molecule_api.resources.device_service import DeviceService',
      'from molecule_api.staging import Staging',
      'class FixtureModel:',
      '    name = "fixture"',
      '    async def chat(self, params):',
      '        assert params["stream"] is False and "temperature" not in params',
      '        yield {"type": "text", "content": \'{"fixture":{"probability":0.75}}\'}',
      'async def verify():',
      '    async with app.router.lifespan_context(app):',
      '        bonds = app.state.bonds',
      '        assert isinstance(bonds.get("device"), DeviceService)',
      '        mailbox = Paracrine(bonds).require_provider()',
      '        [message] = await mailbox.receive({"for": "worker"})',
      '        assert message["body"] == "fixture message"',
      '        await mailbox.ack(message["id"], "worker")',
      '        assert DeployRollout(bonds).get_provider().name == "default"',
      '        sandbox = CodeSandbox(bonds).require_provider()',
      '        assert sandbox.name == "docker"',
      '        async def launch(index):',
      '            raise AssertionError(f"unexpected sandbox launch {index}")',
      '        assert SandboxInstances(sandbox, launch=launch).name == "sandbox:docker"',
      '        assert Staging(bonds).get_provider().name == "docker-compose"',
      '        choices = AIDecisions(bonds)',
      '        assert set(choices.get_all_providers()) == {"intern-decision", "jeff", "jev", "kev", "laya", "liquid-d1", "llm", "molecule"}',
      '        bonds.bond("ai", FixtureModel())',
      '        decisions = await choices.get_provider_by_name("llm").decide({"state": "Example", "questions": {"fixture": {"type": "yesNo", "instructions": "Is this an example?"}}})',
      '        assert decisions["answers"]["fixture"]["probability"] == 0.75',
      '        result = await render_canvas_document({"width": 16, "height": 16, "layers": [], "background": "#123"}, {"format": "png"})',
      '        assert canvas_packages() is not None',
      '        assert result["buffer"].startswith(bytes.fromhex("89504e470d0a1a0a"))',
      '        audio = build_ffmpeg_args({"duration": 0.25, "channels": []}, {"format": "wav"}, "fixture.wav")',
      '        assert audio["outputStreamLabel"] == "silent" and audio["args"][-1] == "fixture.wav"',
      '        assert AIAgents(bonds).require_provider().name == "llm"',
      '        assert isinstance(GitWorkspace(), GitWorkspace)',
      '        translation = AITranslation(bonds).require_provider()',
      '        try:',
      '            assert translation.name == "bergamot"',
      '            result = await translation.translate({"text": "fixture", "sourceLang": "en", "targetLang": "en"})',
      '            assert result["translations"][0]["text"] == "fixture"',
      '        finally:',
      '            await translation.close()',
      '        presentation = await export_pptx({"slides": [{"elements": []}]})',
      '        assert presentation["buffer"].startswith(b"PK")',
      '        assert parse_fly_duration_ms("1m500ms") == 60500',
      '        assert isinstance(DefaultBonds(), DefaultBonds)',
      'asyncio.run(verify())',
    ].join('\n'),
  )
  assert.equal((await uv('paracrine', 'recv', '--for', 'worker', '--unread')).stdout, '[]')
  const state = JSON.parse(await readFile(join(project, 'molecule.python.json'), 'utf8'))
  const nodeRuntime = join(project, '.molecule-python-node', state.nodeRuntime)
  const nodeManifest = JSON.parse(await readFile(join(nodeRuntime, 'package.json'), 'utf8'))
  assert.equal(nodeManifest.dependencies['@molecule/api-ai-translation-bergamot'], '1.1.3')
  assert.equal(nodeManifest.dependencies['@molecule/api-canvas-render'], '1.0.5')
  await rm(join(nodeRuntime, 'node_modules'), { recursive: true, force: true })
  const report = await run(
    ['check', '--steps', 'typecheck,lint,build,unit', '--json'],
    project,
    env,
  )
  assert.ok(JSON.parse(report.stdout).ok, 'Resource infrastructure project checks should pass.')
  assert.ok(
    (
      await stat(join(nodeRuntime, 'node_modules', '@molecule', 'api-ai-translation-bergamot'))
    ).isDirectory(),
  )
  await run(
    [
      'swap',
      '@molecule/api-code-sandbox-e2b',
      '--replace',
      '@molecule/api-code-sandbox-docker',
      '--no-interactive',
    ],
    project,
  )
  await uv(
    'python',
    '-c',
    [
      'from app import app',
      'from molecule_api.code_sandbox import CodeSandbox',
      'assert CodeSandbox(app.state.bonds).require_provider().name == "e2b"',
      'from e2b import AsyncSandbox',
    ].join('\n'),
  )
  await run(
    [
      'swap',
      '@molecule/api-code-sandbox-flyio-sprites',
      '--replace',
      '@molecule/api-code-sandbox-e2b',
      '--no-interactive',
    ],
    project,
  )
  await uv(
    'python',
    '-c',
    [
      'from app import app',
      'from molecule_api.code_sandbox import CodeSandbox',
      'assert CodeSandbox(app.state.bonds).require_provider().name == "flyio-sprites"',
      'from websockets.asyncio.client import connect',
    ].join('\n'),
  )
  await run(
    [
      'swap',
      '@molecule/api-code-sandbox-flyio',
      '--replace',
      '@molecule/api-code-sandbox-flyio-sprites',
      '--no-interactive',
    ],
    project,
  )
  await run(
    [
      'swap',
      '@molecule/api-agent-runtime-pi',
      '--replace',
      '@molecule/api-agent-runtime-claude-code',
      '--no-interactive',
    ],
    project,
  )
  await uv(
    'python',
    '-c',
    [
      'from app import app',
      'from molecule_api.agent_run import AgentRun',
      'from molecule_api.ai_tools import diff_line_count',
      'from molecule_api.ai_tools_native import NativeAiTools',
      'import asyncio',
      'from molecule_api.code_sandbox import CodeSandbox',
      'from molecule_api.bonds.fly_machines_native import FlyMachinesNativeProvider',
      'fly = CodeSandbox(app.state.bonds).require_provider()',
      'assert isinstance(fly, FlyMachinesNativeProvider) and fly.name == "flyio"',
      'assert callable(fly.commit_template) and callable(fly.reconcile_create_attempts)',
      'runtime = AgentRun(app.state.bonds).require_provider()',
      'assert runtime.name == "pi"',
      'assert diff_line_count(["old"], ["new"]) == {"added": 1, "removed": 1}',
      'async def verify_tools():',
      '    tools = NativeAiTools()',
      '    try:',
      '        assert "redactSecrets" in await tools.utilities()',
      '        assert await tools.utility("diffLineCount", ["old"], ["new"]) == {"added": 1, "removed": 1}',
      '        try:',
      '            await runtime.run({"repoUrl": "https://example.test/fixture/repo", "instructions": "Scope check"}, {"env": {}})',
      '        except ValueError as error:',
      '            assert "configured scope" in str(error)',
      '        else:',
      '            raise AssertionError("The generated agent runtime must reject an unconfigured repository")',
      '    finally:',
      '        await tools.close()',
      'asyncio.run(verify_tools())',
    ].join('\n'),
  )
  const finalCheck = await run(['check', '--json'], project, env)
  assert.ok(JSON.parse(finalCheck.stdout).ok, 'Swapped Python providers should pass check.')
  console.log(
    'Generated Python API verified device, Paracrine, sandbox and agent-runtime swaps, staging, decisions, media, and the managed Bergamot runtime.',
  )
}

async function verifyCredentialProviders(root, run) {
  const project = join(root, 'credential-api')
  const manifest = join(project, 'molecule.python.json')
  const legacyJwt = '@molecule/api-jwt-jsonwebtoken'
  const legacyPassword = '@molecule/api-password-bcrypt'
  const portableJwt = '@molecule/api-jwt-webcrypto'
  const portablePassword = '@molecule/api-password-scrypt'
  const readManifest = async () => JSON.parse(await readFile(manifest, 'utf8'))
  const checkBindings = (jwt, password) =>
    execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'from uuid import uuid4',
          'from fastapi.testclient import TestClient',
          'from app import app',
          'bonds = app.state.bonds',
          `assert type(bonds.require("jwt")).__name__ == ${JSON.stringify(jwt)}`,
          `assert type(bonds.require("password")).__name__ == ${JSON.stringify(password)}`,
          'with TestClient(app) as client:',
          '    unique_id = uuid4().hex',
          '    signup = client.post("/api/users", json={"email": f"credential-{unique_id}@example.test", "name": "Credential Fixture", "password": f"Aa1!{unique_id}"})',
          '    assert signup.status_code == 201',
          '    token = signup.json()["accessToken"]',
          '    headers = {"authorization": f"Bearer {token}"}',
          '    assert client.get("/api/users/me", headers=headers).status_code == 200',
        ].join('\n'),
      ],
      { cwd: project },
    )
  await run(
    [
      'create',
      project,
      '--type',
      'api',
      '--backend',
      'python',
      '--packages',
      `${sqlite},${user}`,
      '--no-interactive',
      '--no-verify',
    ],
    root,
  )
  assert.ok(!(await readManifest()).packages.includes(legacyJwt))
  await checkBindings('JwtSessionTokens', 'BcryptPassword')

  await run(['swap', portableJwt, '--replace', legacyJwt], project)
  await run(['add', legacyPassword, '--inject'], project)
  assert.ok((await readManifest()).injected.includes(legacyPassword))
  assert.match(await readFile(join(project, 'molecule_generated.py'), 'utf8'), /BcryptPassword\(\)/)
  await run(['swap', portablePassword], project)
  await checkBindings('WebCryptoJwt', 'ScryptPassword')

  const old = await readManifest()
  await writeFile(
    manifest,
    JSON.stringify({
      ...old,
      version: 1,
      packages: [...old.packages, legacyJwt, legacyPassword],
      injected: [...old.injected, legacyJwt, legacyPassword],
    }),
  )
  await run(['add', '@molecule/api-jwt', '--inject'], project)
  const migrated = await readManifest()
  assert.equal(migrated.version, 2)
  assert.deepEqual(migrated.packages, old.packages)
  assert.deepEqual(migrated.injected, old.injected)

  await run(['swap', legacyJwt], project)
  await run(['swap', legacyPassword], project)
  await checkBindings('JwtSessionTokens', 'BcryptPassword')
  console.log('Generated Python projects passed implicit and explicit credential provider checks.')
}

async function verifyPortablePython(root, run) {
  const project = join(root, 'portable-api')
  await run(
    [
      'create',
      project,
      '--type',
      'api',
      '--backend',
      'python',
      '--packages',
      `${sqlite},${user},${device}`,
      '--no-interactive',
      '--no-verify',
    ],
    root,
  )
  await run(
    [
      'add',
      '@molecule/api-bonds-default-hono',
      '@molecule/api-server-default-hono',
      '@molecule/api-encryption-webcrypto',
      '--inject',
    ],
    project,
  )
  const report = await run(['check', '--steps', 'typecheck,lint,build,unit', '--json'], project)
  const check = JSON.parse(report.stdout)
  const outcomes = check.results?.map(({ name, status }) => `${name} ${status}`).join(', ')
  assert.ok(check.ok, `Portable Python project checks: ${outcomes || 'no step results'}`)
  await execa(
    'uv',
    [
      'run',
      '--locked',
      '--env-file',
      '.env',
      'python',
      '-c',
      [
        'import asyncio',
        'from uuid import uuid4',
        'from fastapi.testclient import TestClient',
        'from app import app',
        'from molecule_api.jwt import Jwt',
        'bonds = app.state.bonds',
        'assert type(bonds.require("password")).__name__ == "ScryptPassword"',
        'assert type(bonds.require("body-parser")).__name__ == "HonoBodyParser"',
        'assert type(bonds.require("cookie-parser")).__name__ == "HonoCookieParser"',
        'assert type(bonds.require("cors")).__name__ == "HonoCorsBinding"',
        'async def check_encryption():',
        '    encryption = bonds.require("encryption")',
        '    assert await encryption.decrypt(await encryption.encrypt("portable fixture")) == "portable fixture"',
        'asyncio.run(check_encryption())',
        'with TestClient(app) as client:',
        '    signup = client.post("/api/users", json={"email": "portable@example.test", "name": "Portable Fixture", "password": f"Aa1!{uuid4().hex}"})',
        '    assert signup.status_code == 201',
        '    token = signup.json()["accessToken"]',
        '    assert asyncio.run(Jwt(bonds).verify_async(token))["userId"]',
        '    headers = {"authorization": f"Bearer {token}"}',
        '    assert client.get("/api/users/me", headers=headers).status_code == 200',
        '    assert client.get("/api/devices", headers=headers).status_code == 200',
      ].join('\n'),
    ],
    { cwd: project },
  )
  console.log(
    'The generated Python API passed portable password, JWT, middleware, and encryption checks.',
  )
}

async function verifyBrowserServices(project, env, services) {
  if (!services.length) return
  const code = [
    'import asyncio',
    'from uuid import uuid4',
    'from app import app',
    'from molecule_api.ai_vector_store import AIVectorStore',
    'from molecule_api.cache import Cache',
    'from molecule_api.search import Search',
    `services = ${JSON.stringify(services)}`,
    'async def verify():',
    '    async with app.router.lifespan_context(app):',
    '        bonds = app.state.bonds',
    '        name = "py-browser-parity-" + uuid4().hex',
    '        if "redis" in services:',
    '            cache = Cache(bonds)',
    '            assert type(cache.get_provider()).__name__ == "RedisCache"',
    '            await cache.set(name, "browser test")',
    '            try:',
    '                assert await cache.get(name) == "browser test"',
    '            finally:',
    '                await cache.delete(name)',
    '        if "meilisearch" in services:',
    '            search = Search(bonds)',
    '            assert type(search.get_provider()).__name__ == "Meilisearch"',
    '            await search.create_index(name)',
    '            try:',
    '                await search.index(name, "test", {"title": "browser test"})',
    '                assert (await search.get_document(name, "test"))["title"] == "browser test"',
    '            finally:',
    '                await search.delete_index(name)',
    '        if "chroma" in services:',
    '            vectors = AIVectorStore(bonds).require_provider()',
    '            assert vectors.name == "chroma"',
    '            await vectors.create_collection({"name": name, "dimension": 2})',
    '            try:',
    '                await vectors.upsert({"collection": name, "records": [{"id": "test", "embedding": [1, 0]}]})',
    '                results = await vectors.query({"collection": name, "embedding": [1, 0]})',
    '                assert results[0]["record"]["id"] == "test"',
    '            finally:',
    '                await vectors.delete_collection(name)',
    'asyncio.run(verify())',
  ].join('\n')
  await execa('uv', ['run', '--locked', '--env-file', '.env', 'python', '-c', code], {
    cwd: project,
    env,
  })
}

async function changeBrowserArticleIndex(project, env, index, operation) {
  const code = [
    'import asyncio',
    'from app import app',
    'from molecule_api.bonds.json_http import VendorError',
    'from molecule_api.resources import article_search',
    'from molecule_api.search import Search',
    'async def run():',
    '    async with app.router.lifespan_context(app):',
    '        search = Search(app.state.bonds)',
    `        index = ${JSON.stringify(index)}`,
    ...(operation === 'create'
      ? ['        await search.create_index(index, article_search._SCHEMA)']
      : [
          '        try:',
          '            await search.delete_index(index)',
          '        except VendorError as error:',
          '            if error.status != 404:',
          '                raise',
        ]),
    'asyncio.run(run())',
  ].join('\n')
  await execa('uv', ['run', '--locked', '--env-file', '.env', 'python', '-c', code], {
    cwd: project,
    env,
  })
}

async function verifyFullStackMatrix(root, run, url, initialKeyDigest) {
  const fullStack = join(root, 'test-stack')
  const apiProject = join(fullStack, 'api')
  const articleIndex = `py-articles-${randomUUID()}`
  const redisURL = process.env.MOLECULE_TEST_REDIS_URL
  const meiliURL = process.env.MOLECULE_TEST_MEILISEARCH_URL
  const meiliKey = process.env.MOLECULE_TEST_MEILISEARCH_KEY
  const chromaURL = process.env.MOLECULE_TEST_CHROMA_URL
  const rabbitmqURL = process.env.MOLECULE_TEST_RABBITMQ_URL
  const sqsEndpoint = process.env.MOLECULE_TEST_SQS_ENDPOINT
  if (process.env.MOLECULE_TEST_REQUIRE_LIVE_SERVICES === '1') {
    assert.ok(
      redisURL && meiliURL && chromaURL && rabbitmqURL && sqsEndpoint,
      'The Chromium matrix requires live Redis, Meilisearch, Chroma, RabbitMQ, and SQS endpoints.',
    )
  }
  await run(
    [
      'create',
      fullStack,
      '--backend',
      'python',
      '--type',
      'full-stack',
      '--framework',
      'react',
      '--activity-capture',
      '--packages',
      [
        article,
        follow,
        aesEncryption,
        '@molecule/app-settings-panel-react',
        ...browserOAuthProviders.map(({ name }) => oauthPackage(name)),
      ].join(','),
      '--no-interactive',
      '--no-verify',
    ],
    root,
  )
  assert.match(
    await readFile(join(fullStack, 'api', 'molecule_generated.py'), 'utf8'),
    /"activity-capture": _activity_capture_provider\.ActivityCapture\(\)/,
  )
  const appPath = join(apiProject, 'app.py')
  const appSource = await readFile(appPath, 'utf8')
  await writeFile(
    appPath,
    `from molecule_api.resources import article_search\n\n${appSource}\n` +
      `# Keep this integration fixture out of the application's default index.\n` +
      `article_search._INDEX = ${JSON.stringify(articleIndex)}\n`,
  )
  const browserKeyDigest = await encryptionKeyDigest(join(fullStack, 'api'))
  assert.ok(
    !initialKeyDigest || browserKeyDigest !== initialKeyDigest,
    'Projects must have independent AES keys.',
  )
  await run(
    [
      'add',
      address,
      device,
      bookmark,
      comment,
      eventType,
      flagResource,
      flagDatabase,
      memory,
      reaction,
      sqliteSearch,
      bodyParser,
      projectResource,
      processLifecycle,
      inbox,
      notificationPreferences,
      task,
      '--inject',
    ],
    fullStack,
  )
  await run(['check', '--steps', 'typecheck,lint,build,unit'], fullStack)
  const browserRuns = []
  let search = postgresSearch
  const verifyFullStack = async (label, env = {}, browserRun) => {
    const apiPort = await availablePort()
    const appPort = await availablePort()
    const origin = `http://127.0.0.1:${appPort}`
    // Redirect within the running scaffold so authorization works without provider credentials.
    const oauthEnv = Object.fromEntries(
      browserOAuthProviders.flatMap(({ name }) => {
        const prefix = `OAUTH_${name.toUpperCase()}`
        return [
          [`${prefix}_AUTHORIZE_URL`, `${origin}/login?provider=${name}`],
          [`${prefix}_CLIENT_ID`, `${name}-browser-test`],
          [`${prefix}_CLIENT_SECRET`, randomUUID()],
        ]
      }),
    )
    const resultPath = join(root, `chromium-${browserRuns.length}.json`)
    const command = browserRun
      ? [process.execPath, file, '--browser-client', origin, resultPath]
      : [process.execPath, file, '--full-client', `${origin}/api`]
    const externalSearch = [meilisearch, typesense, elasticsearch].includes(search)
    try {
      if (externalSearch) await changeBrowserArticleIndex(apiProject, env, articleIndex, 'create')
      await run(
        [
          'check',
          '--steps',
          'serve',
          '--start',
          'dev',
          '--ready',
          `${origin}/health/ready`,
          '--run',
          command.map(shellWord).join(' '),
        ],
        fullStack,
        {
          ...env,
          ...oauthEnv,
          APP_ORIGIN: origin,
          PORT: String(apiPort),
          UVICORN_PORT: String(apiPort),
          VITE_PORT: String(appPort),
          VITE_HOST: '127.0.0.1',
          BROWSER: 'none',
        },
      )
    } finally {
      if (externalSearch) await changeBrowserArticleIndex(apiProject, env, articleIndex, 'delete')
    }
    console.log(
      `Generated React app and original Molecule auth client passed through the Python ${label} proxy.`,
    )
    if (browserRun) {
      const result = JSON.parse(await readFile(resultPath, 'utf8'))
      browserRuns.push({ ...browserRun, ...result })
      console.log(
        `Live Chromium user journey and scaffold Playwright smoke suite passed with ${label}.`,
      )
      console.log(
        `Live Chromium authorization redirects passed for ${browserOAuthProviders.map(({ name }) => name).join(', ')}.`,
      )
    }
  }
  await verifyFullStack(
    'SQLite',
    { SQLITE_PATH: join(root, 'py-browser.sqlite') },
    { database: 'sqlite', services: [] },
  )
  await run(['swap', postgresql, '--replace', sqlite, '--no-interactive'], fullStack)
  const services = []
  const serviceEnv = { DATABASE_URL: url }
  const swapSearch = async (target) => {
    await run(['swap', target, '--replace', search, '--no-interactive'], fullStack)
    search = target
  }
  if (redisURL) {
    await run(['swap', redis, '--replace', memory, '--no-interactive'], fullStack)
    serviceEnv.REDIS_URL = redisURL
    services.push('redis')
  }
  if (meiliURL) {
    await swapSearch(meilisearch)
    serviceEnv.MEILISEARCH_URL = meiliURL
    if (meiliKey !== undefined) serviceEnv.MEILISEARCH_API_KEY = meiliKey
    services.push('meilisearch')
  }
  if (chromaURL) {
    await run(['add', '@molecule/api-ai-vector-store-chroma', '--inject'], fullStack)
    serviceEnv.CHROMA_BASE_URL = chromaURL
    serviceEnv.CHROMA_API_KEY = ''
    services.push('chroma')
  }
  await verifyBrowserServices(apiProject, serviceEnv, services)
  if (rabbitmqURL) {
    await run(['add', rabbitmqQueue, '--inject'], fullStack)
    serviceEnv.RABBITMQ_URL = rabbitmqURL
    await exerciseManagedQueue(apiProject, url, 'RabbitMQQueue', serviceEnv)
  }
  await verifyFullStack(rabbitmqURL ? 'PostgreSQL and RabbitMQ' : 'PostgreSQL', serviceEnv, {
    database: 'postgresql',
    services: [...services, ...(rabbitmqURL ? ['rabbitmq'] : [])],
  })
  if (sqsEndpoint) {
    const queueChange = rabbitmqURL
      ? ['swap', sqsQueue, '--replace', rabbitmqQueue, '--no-interactive']
      : ['add', sqsQueue, '--inject']
    await run(queueChange, fullStack)
    Object.assign(serviceEnv, {
      SQS_ENDPOINT: sqsEndpoint,
      AWS_REGION: 'us-east-1',
      AWS_ACCESS_KEY_ID: randomUUID(),
      AWS_SECRET_ACCESS_KEY: randomUUID(),
      AWS_SESSION_TOKEN: undefined,
      AWS_EC2_METADATA_DISABLED: 'true',
    })
    await exerciseManagedQueue(apiProject, url, 'SQSQueue', serviceEnv)
    await verifyFullStack('PostgreSQL and SQS', serviceEnv, {
      database: 'postgresql',
      services: [...services, 'sqs-emulator'],
    })
  }
  const typesenseURL = process.env.MOLECULE_TEST_TYPESENSE_URL
  const typesenseKey = process.env.MOLECULE_TEST_TYPESENSE_KEY
  if (typesenseURL && typesenseKey) {
    const { protocol, hostname, port } = new URL(typesenseURL)
    await swapSearch(typesense)
    await verifyFullStack('PostgreSQL and Typesense', {
      ...serviceEnv,
      TYPESENSE_PROTOCOL: protocol.slice(0, -1),
      TYPESENSE_HOST: hostname,
      TYPESENSE_PORT: port || (protocol === 'https:' ? '443' : '80'),
      TYPESENSE_API_KEY: typesenseKey,
    })
  }
  const elasticURL = process.env.MOLECULE_TEST_ELASTICSEARCH_URL
  if (elasticURL) {
    await swapSearch(elasticsearch)
    await verifyFullStack('PostgreSQL and Elasticsearch', {
      ...serviceEnv,
      ELASTICSEARCH_URL: elasticURL,
    })
  }
  const receipt = process.env.MOLECULE_BROWSER_E2E_RECEIPT
  if (receipt) {
    const repo = fileURLToPath(new URL('..', import.meta.url))
    const { stdout: cliRevision } = await execa('git', ['rev-parse', 'HEAD'], { cwd: repo })
    const registry = JSON.parse(await readFile(join(repo, 'registry.json'), 'utf8'))
    await mkdir(dirname(receipt), { recursive: true })
    await writeFile(
      receipt,
      JSON.stringify(
        {
          schemaVersion: 1,
          mode: 'browser-e2e',
          backendRevision: registry.pythonApi.source.rev,
          cliRevision,
          checks: [
            'signup',
            'database-backed-session-reload',
            'task-crud',
            'profile-update',
            'signout',
            'private-route-redirect',
            'invalid-login',
            'valid-login',
            'mlcl-check',
            'database-swap',
          ],
          runs: browserRuns,
        },
        null,
        2,
      ) + '\n',
    )
  }
  return browserKeyDigest
}

async function verify(mode) {
  const url = process.env.MOLECULE_TEST_POSTGRESQL_URL
  const standaloneModes = [
    '--model-hosting-only',
    '--infrastructure-only',
    '--portable-only',
    '--credentials-only',
  ]
  if (!url && !standaloneModes.includes(mode))
    throw new Error(
      'Set MOLECULE_TEST_POSTGRESQL_URL to a disposable database before running this verification.',
    )
  const root = await mkdtemp(join(tmpdir(), 'py-mlcl-'))
  const project = join(root, 'test-api')
  const run = (args, cwd = project, env = {}) => {
    // Reap orphaned workers from the check's private process groups here. Some
    // containers leave those workers as zombies when they become children of PID 1.
    return process.platform === 'linux' && args[0] === 'check'
      ? execa('python3', [reapCheck, process.execPath, cli, ...args], { cwd, env })
      : execa(process.execPath, [cli, ...args], { cwd, env })
  }
  const check = async (database, env = {}) => {
    const report = await run(
      ['check', '--steps', 'typecheck,lint,build,unit', '--json'],
      project,
      env,
    )
    const result = JSON.parse(report.stdout)
    assert.ok(
      result.ok,
      `${database}: ${result.results
        .filter((step) => step.status !== 'passed')
        .map((step) => step.kind)
        .join(', ')}`,
    )
    assert.deepEqual(
      result.results.map((step) => step.status),
      ['passed', 'passed', 'passed', 'passed'],
    )
    const port = await availablePort()
    const origin = `http://127.0.0.1:${port}`
    await run(
      [
        'check',
        '--steps',
        'serve',
        '--ready',
        `${origin}/health/ready`,
        '--run',
        [process.execPath, file, '--client', `${origin}/api`].map(shellWord).join(' '),
      ],
      project,
      { ...env, APP_ORIGIN: browserOrigin },
    )
    console.log(`Generated Python API and original Molecule auth client passed with ${database}.`)
  }
  try {
    const browserKeyProof = process.env.MOLECULE_BROWSER_E2E_KEY_PROOF
    if (mode === '--browser-only') {
      const digest = await verifyFullStackMatrix(root, run, url)
      if (browserKeyProof) {
        // Keep the cross-project key comparison private between the CI steps.
        await writeFile(browserKeyProof, `${digest}\n`, { flag: 'wx', mode: 0o600 })
      }
      return
    }
    let browserKeyDigest
    if (mode === '--browser-first') {
      browserKeyDigest = await verifyFullStackMatrix(root, run, url)
    } else if (mode === '--contracts-only') {
      assert.ok(browserKeyProof, 'Run --browser-only with MOLECULE_BROWSER_E2E_KEY_PROOF first.')
      browserKeyDigest = (await readFile(browserKeyProof, 'utf8')).trim()
      assert.ok(/^[a-f0-9]{64}$/.test(browserKeyDigest), 'Invalid browser AES key fingerprint.')
    }
    const registry = JSON.parse(
      await readFile(new URL('../registry.json', import.meta.url), 'utf8'),
    )
    await checkCatalog(registry.pythonApi)
    if (mode === '--portable-only') {
      await verifyPortablePython(root, run)
      return
    }
    if (mode === '--credentials-only') {
      await verifyCredentialProviders(root, run)
      return
    }
    if (mode === '--model-hosting-only') {
      await verifyModelHosting(root, run)
      return
    }
    if (mode === '--infrastructure-only') {
      await verifyResourceInfrastructure(root, run)
      return
    }
    await verifyPortablePython(root, run)
    await verifyCredentialProviders(root, run)
    const currentRevision = registry.pythonApi.source.rev
    const previousRevision = '1f7e4d1f816a5422e61e06abe4665222c9ecdc72'
    registry.pythonApi.source.rev = previousRevision
    const previousRegistry = join(root, 'registry.json')
    await writeFile(previousRegistry, JSON.stringify(registry))
    await run(
      [
        'create',
        project,
        '--type',
        'api',
        '--backend',
        'python',
        '--packages',
        `${sqlite},${user}`,
        '--no-interactive',
        '--no-verify',
      ],
      root,
      { MLCL_REGISTRY_PATH: previousRegistry },
    )
    const assertRevision = async (revision) => {
      if (!process.env.MLCL_PYTHON_SOURCE) {
        assert.ok((await readFile(join(project, 'pyproject.toml'), 'utf8')).includes(revision))
        assert.ok((await readFile(join(project, 'uv.lock'), 'utf8')).includes(revision))
      }
    }
    await assertRevision(previousRevision)
    const app = await readFile(join(project, 'app.py'), 'utf8')
    await run([
      'add',
      address,
      device,
      article,
      bookmark,
      comment,
      eventType,
      flagResource,
      flagDatabase,
      reaction,
      sqliteSearch,
      apiKeys,
      requestLogging,
      cookieParser,
      bodyParser,
      requestValidation,
      filesystemUploads,
      projectResource,
      task,
      '--inject',
    ])
    await assertRevision(currentRevision)
    assert.equal(await readFile(join(project, 'app.py'), 'utf8'), app)
    await check('SQLite')
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'from fastapi import Depends',
          'from fastapi.testclient import TestClient',
          'from app import app',
          'from molecule_api.request_validation import success',
          'from molecule_api.uploads import ReceiveUploadsOptions, receive_uploads',
          '@app.post("/attachments")',
          'async def upload(files=Depends(receive_uploads(ReceiveUploadsOptions(field="file")))):',
          '    return success(files[0].metadata())',
          'with TestClient(app) as client:',
          '    response = client.post("/attachments", files={"file": ("sample.txt", b"verified upload", "text/plain")})',
          '    assert response.status_code == 200 and response.json()["data"]["size"] == 15',
        ].join('\n'),
      ],
      { cwd: project, env: { FILE_UPLOAD_PATH: join(project, 'data', 'test-uploads') } },
    )
    await run(['swap', postgresql, '--replace', sqlite, '--no-interactive'])
    assert.equal(await readFile(join(project, 'app.py'), 'utf8'), app)
    const swapped = JSON.parse(await readFile(join(project, 'molecule.python.json'), 'utf8'))
    assert.ok(swapped.injected.includes(postgresSearch))
    assert.ok(swapped.injected.includes(flagDatabase))
    assert.ok(!swapped.packages.includes(sqliteSearch))
    await check('PostgreSQL', { DATABASE_URL: url })
    await run([
      'add',
      memory,
      envConfig,
      userLocales,
      coingecko,
      recurringSchedule,
      cors,
      '--inject',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'from app import app',
          'from molecule_api.cookie_parser import CookieParser',
          'from molecule_api.resources.api_keys import ApiKeys',
          'from molecule_api.crypto_prices import CryptoPrices',
          'from molecule_api.feature_flags import FeatureFlags',
          'from molecule_api.locales import translations',
          'from molecule_api.recurring_schedule import next_occurrence',
          'import asyncio',
          'assert app.state.bonds.require("cache").__class__.__name__ == "MemoryCache"',
          'assert app.state.bonds.require("config").__class__.__name__ == "EnvConfig"',
          'assert isinstance(app.state.bonds.require("cookie-parser"), CookieParser)',
          'assert isinstance(app.state.bonds.require("api-key"), ApiKeys)',
          'assert CryptoPrices(app.state.bonds).get_provider().__class__.__name__ == "CoinGeckoCryptoPrices"',
          'assert next_occurrence({"frequency": "DAILY", "startDate": "2026-01-01"}) == "2026-01-01T00:00:00.000Z"',
          'assert translations("@molecule/api-locales-user", "en")["user.error.invalidCredentials"]',
          'async def verify_flag():',
          '    async with app.router.lifespan_context(app):',
          '        flags = FeatureFlags(app.state.bonds)',
          '        await flags.set_flag({"name": "cli-created", "enabled": True})',
          '        assert await flags.is_enabled("cli-created")',
          '        await flags.delete_flag("cli-created")',
          'asyncio.run(verify_flag())',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: url } },
    )
    await run(['swap', coinmarketcap, '--replace', coingecko, '--no-interactive'])
    assert.match(
      await readFile(join(project, 'molecule_generated.py'), 'utf8'),
      /"crypto-prices": _crypto_prices_provider\.CoinMarketCapCryptoPrices\.from_environment\(\)/,
    )
    await run(['add', iex, '--inject'])
    for (const [target, previous, provider] of [
      [alphaVantage, iex, 'AlphaVantageEquityPrices'],
      [polygon, alphaVantage, 'PolygonEquityPrices'],
    ]) {
      await run(['swap', target, '--replace', previous, '--no-interactive'])
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'from app import app',
            'from molecule_api.equity_prices import EquityPrices',
            `assert type(EquityPrices(app.state.bonds).get_provider()).__name__ == ${JSON.stringify(provider)}`,
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url } },
      )
    }
    await run(['swap', redis, '--replace', memory, '--no-interactive'])
    const installedRedis = await readFile(join(project, 'pyproject.toml'), 'utf8')
    assert.match(installedRedis, /molecule-api\[postgresql,redis,uploads\]==0\.1\.0/)
    const wiredRedis = await readFile(join(project, 'molecule_generated.py'), 'utf8')
    assert.match(wiredRedis, /RedisCache.from_url/)
    const memcachedServers = process.env.MOLECULE_TEST_MEMCACHED_SERVERS
    if (memcachedServers) {
      await run(['swap', memcached, '--replace', redis, '--no-interactive'])
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.bonds.memcached_cache import MemcachedCache',
            'async def main():',
            '    cache = app.state.bonds.require("cache", as_type=MemcachedCache)',
            '    try:',
            '        await cache.ping()',
            '    finally:',
            '        await cache.close()',
            'asyncio.run(main())',
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url, MEMCACHED_SERVERS: memcachedServers } },
      )
    }
    await run([
      'swap',
      memory,
      '--replace',
      memcachedServers ? memcached : redis,
      '--no-interactive',
    ])
    const restoredMemory = await readFile(join(project, 'molecule_generated.py'), 'utf8')
    assert.match(restoredMemory, /"cache": _cache_provider\.MemoryCache\(\)/)
    await run(['add', ecb, '--inject'])
    await run(['swap', openexchange, '--replace', ecb, '--no-interactive'])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'from app import app',
          'from molecule_api.fx_rates import FxRates',
          'from molecule_api.bonds.openexchange_fx import OpenExchangeFxRates',
          'provider = FxRates(app.state.bonds).get_provider()',
          'assert isinstance(provider, OpenExchangeFxRates)',
          'assert provider.snapshots.cache is app.state.bonds.require("cache")',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: url } },
    )
    await run(['add', mailCapture, totp, consoleActivity, '--inject'])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'from app import app',
          'from molecule_api.activity import Activity',
          'paths = app.openapi()["paths"]',
          'assert "/api/users/forgot-password" in paths',
          'assert "/api/users/{id}/verify-two-factor" in paths',
          'assert Activity(app.state.bonds).get_sink().__class__.__name__ == "ConsoleActivity"',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: url } },
    )
    await run(['swap', httpActivity, '--replace', consoleActivity, '--no-interactive'])
    assert.match(
      await readFile(join(project, 'molecule_generated.py'), 'utf8'),
      /"activity-sink": _activity_sink_provider\.HttpActivity\(\)/,
    )
    await run(['swap', resend, '--replace', mailCapture, '--no-interactive'])
    assert.match(
      await readFile(join(project, 'molecule_generated.py'), 'utf8'),
      /"email": _email_provider\.ResendEmail\(\)/,
    )
    await run(['add', memoryLimit, '--inject'])
    const redisUrl = process.env.MOLECULE_TEST_REDIS_URL
    if (redisUrl) {
      await run(['swap', redisLimit, '--replace', memoryLimit, '--no-interactive'])
      await check('PostgreSQL and Redis rate limiting', { DATABASE_URL: url, REDIS_URL: redisUrl })
    }
    await run(['add', kandinsky, '--inject'])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'from app import app',
          'from molecule_api.ai_video_generation import AIVideoGeneration',
          'assert AIVideoGeneration(app.state.bonds).require_provider().name == "kandinsky"',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: url } },
    )
    await exerciseHttpBonds(project, run, url)
    await run(['add', secretsEnv, '--inject'])
    for (const [command, label, definition] of [
      [[], 'env', 'PORT'],
      [
        ['swap', secretsDoppler, '--replace', secretsEnv, '--no-interactive'],
        'doppler',
        'DOPPLER_TOKEN',
      ],
      [
        ['swap', secretsMolecule, '--replace', secretsDoppler, '--no-interactive'],
        'molecule',
        'MOLECULE_VAULT_TOKEN',
      ],
    ]) {
      if (command.length) await run(command)
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.secrets import Secrets',
            'secrets = Secrets(app.state.bonds)',
            `assert secrets.get_provider().name == ${JSON.stringify(label)}`,
            `assert secrets.get_secret_definition(${JSON.stringify(definition)}) is not None`,
            ...(label === 'env'
              ? [
                  'assert asyncio.run(secrets.get_required("MOLECULE_PARITY_DUMMY")) == "configured"',
                ]
              : []),
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url, MOLECULE_PARITY_DUMMY: 'configured' } },
      )
    }
    await run(['add', markdownContent, emailTemplates, '--inject'])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'from app import app',
          'from molecule_api.content import Content',
          'from molecule_api.email_templates import EmailTemplates, TEMPLATE_KEYS',
          'source = {"path": "notes.md", "source": "---\\ntitle: Notes\\ndate: 2026-03-01\\n---\\n\\n# Example"}',
          'note = Content(app.state.bonds).parse_content(source)',
          'assert note["title"] == "Notes" and note["body"] == "# Example"',
          'emails = EmailTemplates(app.state.bonds)',
          'welcome = emails.get_template(TEMPLATE_KEYS["subscriptionStarted"])',
          'assert emails.render_template(welcome, {"appName": "Test", "planName": "Pro"}).subject == "Welcome to Pro on Test"',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: url } },
    )
    await run(['add', customPermissions, '--inject'])
    for (const [command, label] of [
      [[], 'CustomPermissions'],
      [
        ['swap', casbinPermissions, '--replace', customPermissions, '--no-interactive'],
        'CasbinPermissions',
      ],
    ]) {
      if (command.length) await run(command)
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.permissions import Permissions',
            'async def verify_policy():',
            '    permissions = Permissions(app.state.bonds)',
            `    assert type(permissions.get_provider()).__name__ == ${JSON.stringify(label)}`,
            '    await permissions.create_role({"name": "reader", "permissions": [{"action": "read", "resource": "article"}]})',
            '    await permissions.assign("test-user", "reader")',
            '    assert await permissions.can("test-user", "read", "article")',
            '    assert not await permissions.can("test-user", "write", "article")',
            'asyncio.run(verify_policy())',
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url } },
      )
    }
    await run(['add', openMeteo, '--inject'])
    for (const [command, label] of [
      [[], 'OpenMeteoWeather'],
      [['swap', openWeather, '--replace', openMeteo, '--no-interactive'], 'OpenWeather'],
    ]) {
      if (command.length) await run(command)
      const live = label === 'OpenMeteoWeather' && process.env.MOLECULE_TEST_OPEN_METEO_LIVE === '1'
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.secrets import Secrets',
            'from molecule_api.weather import Weather',
            'weather = Weather(app.state.bonds)',
            `assert type(weather.get_provider()).__name__ == ${JSON.stringify(label)}`,
            ...(label === 'OpenWeather'
              ? [
                  'assert Secrets(app.state.bonds).get_secret_definition("OPENWEATHER_API_KEY") is not None',
                ]
              : []),
            ...(live
              ? [
                  'current = asyncio.run(weather.get_current({"lat": 59.437, "lon": 24.7536, "timezone": "Europe/Tallinn"}))',
                  'assert 0 <= current["humidity"] <= 100',
                ]
              : []),
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url } },
      )
    }
    await run(['add', photon, '--inject'])
    let activeGeo = photon
    for (const [provider, label] of [
      [photon, 'Photon'],
      [nominatim, 'Nominatim'],
      [googleMaps, 'GoogleGeolocation'],
      [mapbox, 'MapboxGeolocation'],
      [moleculeGeo, 'MoleculeGeolocation'],
    ]) {
      if (provider !== activeGeo) {
        await run(['swap', provider, '--replace', activeGeo, '--no-interactive'])
        activeGeo = provider
      }
      const live =
        process.env.MOLECULE_TEST_GEOCODING_LIVE === '1' &&
        (provider === photon || provider === nominatim)
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.geolocation import Geolocation',
            'geo = Geolocation(app.state.bonds)',
            `assert type(geo.get_provider()).__name__ == ${JSON.stringify(label)}`,
            'assert geo.distance({"lat": 0, "lng": 0}, {"lat": 0, "lng": 1}) > 100',
            ...(live ? ['assert asyncio.run(geo.geocode("Tallinn, Estonia"))'] : []),
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url } },
      )
    }
    await run(['add', databaseAudit, '--inject'])
    const auditDirectory = await mkdtemp(join(root, 'audit-'))
    for (const [command, label] of [
      [[], 'DatabaseAudit'],
      [['swap', fileAudit, '--replace', databaseAudit, '--no-interactive'], 'FileAudit'],
    ]) {
      if (command.length) await run(command)
      const actor = `audit-${randomUUID()}`
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio, json',
            'from app import app',
            'from molecule_api.audit import Audit',
            'async def verify_audit():',
            '    async with app.router.lifespan_context(app):',
            '        audit = Audit(app.state.bonds)',
            `        assert type(audit.get_provider()).__name__ == ${JSON.stringify(label)}`,
            `        actor = ${JSON.stringify(actor)}`,
            '        await audit.log({"actor": actor, "action": "create", "resource": "project"})',
            '        assert (await audit.query({"actor": actor}))["total"] == 1',
            '        assert json.loads(await audit.audit_export({"actor": actor}, "json"))[0]["resource"] == "project"',
            'asyncio.run(verify_audit())',
          ].join('\n'),
        ],
        {
          cwd: project,
          env: { DATABASE_URL: url, AUDIT_LOG_DIRECTORY: auditDirectory },
        },
      )
    }
    await run(['add', memoryQueue, '--inject'])
    await exerciseQueues(project, url)
    const queueRedisURL = process.env.MOLECULE_TEST_REDIS_URL
    let activeQueue = memoryQueue
    if (queueRedisURL) {
      await run(['swap', redisQueue, '--replace', activeQueue, '--no-interactive'])
      await exerciseQueues(project, url, queueRedisURL)
      activeQueue = redisQueue
      console.log('Python and TypeScript exchanged BullMQ jobs through live Redis.')
    }
    const rabbitmqURL = process.env.MOLECULE_TEST_RABBITMQ_URL
    if (rabbitmqURL) {
      await run(['swap', rabbitmqQueue, '--replace', activeQueue, '--no-interactive'])
      await exerciseManagedQueue(project, url, 'RabbitMQQueue', { RABBITMQ_URL: rabbitmqURL })
      activeQueue = rabbitmqQueue
      console.log('The generated Python API delivered a message through live RabbitMQ.')
    }
    const sqsEndpoint = process.env.MOLECULE_TEST_SQS_ENDPOINT
    if (sqsEndpoint) {
      await run(['swap', sqsQueue, '--replace', activeQueue, '--no-interactive'])
      await exerciseManagedQueue(project, url, 'SQSQueue', {
        SQS_ENDPOINT: sqsEndpoint,
        AWS_REGION: 'us-east-1',
        AWS_ACCESS_KEY_ID: randomUUID(),
        AWS_SECRET_ACCESS_KEY: randomUUID(),
        AWS_SESSION_TOKEN: undefined,
        AWS_EC2_METADATA_DISABLED: 'true',
      })
      console.log('The generated Python API delivered a message through the SQS emulator.')
    }
    const scaffoldHealthTest = join(project, 'tests', 'test_app.py')
    const generatedHealthTest = await readFile(scaffoldHealthTest, 'utf8')
    const olderHealthTest = generatedHealthTest.replace(
      'assert client.get("/health/live").status_code == 200',
      'assert client.get("/health/ready").json() == {"status": "ok"}',
    )
    assert.notEqual(olderHealthTest, generatedHealthTest)
    await writeFile(scaffoldHealthTest, olderHealthTest)
    await run(['add', processLifecycle, '--inject'])
    assert.equal(await readFile(scaffoldHealthTest, 'utf8'), generatedHealthTest)
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'from app import app',
          'from fastapi.testclient import TestClient',
          'from molecule_api.process_lifecycle import ProcessLifecycle',
          'with TestClient(app) as client:',
          '    first = client.get("/health/ready")',
          '    assert first.status_code == 503',
          '    probe = client.get("/health/ready")',
          '    assert probe.status_code == 200 and probe.json()["status"] == "ready"',
          '    ProcessLifecycle(app.state.bonds).start_draining()',
          '    assert client.get("/health/ready").json()["status"] == "draining"',
          '    assert client.get("/health/live").status_code == 200',
        ].join('\n'),
      ],
      {
        cwd: project,
        env: {
          DATABASE_URL: url,
          REDIS_URL: queueRedisURL,
          RABBITMQ_URL: rabbitmqURL,
          SQS_ENDPOINT: sqsEndpoint,
        },
      },
    )
    console.log('mlcl installed the Python middleware and verified swaps and provider wiring.')

    await run(['add', captureWebhook, '--inject'])
    const deliveries = []
    const receiver = createHttpServer(async (request, response) => {
      const body = []
      for await (const chunk of request) body.push(chunk)
      deliveries.push({ ...request.headers, body: Buffer.concat(body).toString('utf8') })
      response.writeHead(204).end()
    })
    await new Promise((resolve, reject) =>
      receiver.once('error', reject).listen(0, '127.0.0.1', resolve),
    )
    try {
      const endpoint = `http://127.0.0.1:${receiver.address().port}/py-webhook`
      let activeWebhook = captureWebhook
      for (const [provider, label] of [
        [captureWebhook, 'WebhookCapture'],
        [httpWebhook, 'HttpWebhooks'],
        [queueWebhook, 'QueuedWebhooks'],
      ]) {
        if (provider !== activeWebhook) {
          await run(['swap', provider, '--replace', activeWebhook, '--no-interactive'])
          activeWebhook = provider
        }
        await execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio, httpx',
              'from app import app',
              'from molecule_api.webhook import Webhooks',
              'class LocalReceiver:',
              '    def __init__(self):',
              '        self.client = httpx.AsyncClient(trust_env=False)',
              '    async def post(self, url, body, headers, timeout):',
              '        return (await self.client.post(url, content=body, headers=headers, timeout=timeout)).status_code',
              '    async def close(self):',
              '        await self.client.aclose()',
              'async def verify_webhook():',
              '    webhooks = Webhooks(app.state.bonds)',
              '    provider = webhooks.get_provider()',
              `    assert type(provider).__name__ == ${JSON.stringify(label)}`,
              ...(provider === captureWebhook
                ? ['    assert provider._activity is not None']
                : [
                    '    await provider.transport.close()',
                    '    provider.transport = LocalReceiver()',
                  ]),
              '    async with app.router.lifespan_context(app):',
              `        registration = await webhooks.register(${JSON.stringify(endpoint)}, ["py-project.saved"])`,
              '        [receipt] = await webhooks.dispatch("py-project.saved", {"saved": True})',
              `        assert receipt["status"] == ${provider === captureWebhook ? 200 : provider === httpWebhook ? 204 : 202}`,
              ...(provider === queueWebhook
                ? [
                    '        await asyncio.wait_for(provider.drain(), timeout=5)',
                    '        [delivery] = await webhooks.get_delivery_log(registration.id)',
                    '        assert delivery.id == receipt["deliveryId"] and delivery.status == 204',
                  ]
                : []),
              'asyncio.run(verify_webhook())',
            ].join('\n'),
          ],
          { cwd: project, env: { DATABASE_URL: url } },
        )
      }
      assert.equal(deliveries.length, 2)
      for (const delivery of deliveries) {
        assert.equal(delivery['x-webhook-event'], 'py-project.saved')
        assert.match(delivery['x-webhook-signature'], /^[a-f0-9]{64}$/)
        assert.deepEqual(JSON.parse(delivery.body), { saved: true })
      }
      console.log(
        'The generated Python API captured and delivered signed webhooks after provider swaps.',
      )
    } finally {
      await new Promise((resolve, reject) =>
        receiver.close((error) => (error ? reject(error) : resolve())),
      )
    }

    await run(['add', localCron, '--inject'])
    const cronName = `cron-parity-${randomUUID()}`
    const verifyCron = (provider, redisURL) =>
      execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.cron import Cron',
            'async def verify_cron():',
            '    async with app.router.lifespan_context(app):',
            '        cron = Cron(app.state.bonds)',
            `        assert type(cron.get_provider()).__name__ == ${JSON.stringify(provider)}`,
            '        runs = []',
            '        async def handler():',
            '            runs.append("run")',
            `        identifier = await cron.schedule(${JSON.stringify(cronName)}, "0 3 * * *", handler, {"runOnInit": True})`,
            '        await cron.pause(identifier)',
            '        assert (await cron.list())[0].status == "paused"',
            '        await cron.resume(identifier)',
            '        assert (await cron.list())[0].status == "active"',
            '        await cron.run_now(identifier)',
            '        assert runs == ["run", "run"]',
            ...(provider === 'LocalCron' ? ['        await cron.cancel(identifier)'] : []),
            'asyncio.run(verify_cron())',
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url, REDIS_URL: redisURL } },
      )
    await verifyCron('LocalCron')
    if (queueRedisURL) {
      await run(['swap', bullmqCron, '--replace', localCron, '--no-interactive'])
      const requireBullMQ = createRequire(new URL(import.meta.resolve('@molecule/api-cron-bullmq')))
      const { Queue } = requireBullMQ('bullmq')
      const native = new Queue('molecule-cron', { connection: { url: queueRedisURL } })
      native.on('error', () => {})
      try {
        await verifyCron('BullMQCron', queueRedisURL)
        assert.equal((await native.getJobScheduler(cronName)).pattern, '0 3 * * *')
        console.log('The TypeScript BullMQ client read a cron schedule created by Python.')
      } finally {
        try {
          await native.removeJobScheduler(cronName)
        } finally {
          await native.close()
        }
      }
    }

    await run(['add', captureSMS, '--inject'])
    let activeSMS = captureSMS
    for (const [provider, label, setting] of [
      [captureSMS, 'SMSCapture', undefined],
      [twilioSMS, 'TwilioSMS', 'TWILIO_ACCOUNT_SID'],
      [vonageSMS, 'VonageSMS', 'VONAGE_API_KEY'],
    ]) {
      if (provider !== activeSMS) {
        await run(['swap', provider, '--replace', activeSMS, '--no-interactive'])
        activeSMS = provider
      }
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.secrets import Secrets',
            'from molecule_api.sms import SMS',
            'async def verify_sms():',
            '    async with app.router.lifespan_context(app):',
            '        sms = SMS(app.state.bonds)',
            `        assert type(sms.get_provider()).__name__ == ${JSON.stringify(label)}`,
            ...(setting
              ? [
                  `        assert Secrets(app.state.bonds).get_secret_definition(${JSON.stringify(setting)}) is not None`,
                  '        try:',
                  '            await sms.send("+15550100000", "sample")',
                  '        except RuntimeError as error:',
                  `            assert ${JSON.stringify(setting)} in str(error)`,
                  '        else:',
                  '            raise AssertionError("SMS provider attempted an unconfigured delivery")',
                ]
              : [
                  '        result = await sms.send("+15550100000", "sample")',
                  '        assert result["id"].startswith("captured-")',
                  '        assert (await sms.get_status(result["id"]))["status"] == "sent"',
                ]),
            'asyncio.run(verify_sms())',
          ].join('\n'),
        ],
        {
          cwd: project,
          env: { DATABASE_URL: url, TWILIO_ACCOUNT_SID: '', VONAGE_API_KEY: '' },
        },
      )
    }
    console.log('The generated Python API verified SMS capture and credential-safe provider swaps.')

    await run(['add', slackNotification, webhookNotification, '--inject'])
    const verifyNamedChannels = (names) =>
      execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.notifications import Notifications',
            'async def verify_channels():',
            '    async with app.router.lifespan_context(app):',
            '        channels = Notifications(app.state.bonds)',
            `        expected = ${JSON.stringify(names)}`,
            '        assert list(channels.get_all_providers()) == expected',
            '        assert [channels.get_provider(name).name for name in expected] == expected',
            '        outcomes = await channels.notify_all({"subject": "No delivery", "body": "This project has no destination URLs."})',
            '        assert [item["channel"] for item in outcomes] == expected',
            '        assert all(not item["success"] and "URL not configured" in item["error"] for item in outcomes)',
            'asyncio.run(verify_channels())',
          ].join('\n'),
        ],
        {
          cwd: project,
          env: {
            DATABASE_URL: url,
            NOTIFICATIONS_SLACK_WEBHOOK_URL: '',
            NOTIFICATIONS_WEBHOOK_URL: '',
          },
        },
      )
    await verifyNamedChannels(['slack', 'webhook'])
    await run(['swap', webhookNotification, '--replace', slackNotification, '--no-interactive'])
    await verifyNamedChannels(['webhook'])
    await run(['add', slackNotification, '--inject'])
    await verifyNamedChannels(['slack', 'webhook'])
    console.log(
      'The generated Python API verified named notification providers and targeted swaps.',
    )

    const channelPackage = (name) => `@molecule/api-channel-${name}`
    await run(['add', ...messagingChannels.map(channelPackage), '--inject'])
    const verifyMessagingChannels = (names) =>
      execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.channel import Channels',
            'from molecule_api.secrets import Secrets',
            'async def verify_channels():',
            '    async with app.router.lifespan_context(app):',
            '        channels = Channels(app.state.bonds)',
            `        expected = ${JSON.stringify(names)}`,
            '        assert list(channels.get_all_providers()) == expected',
            '        assert channels.require_provider().name == "capture"',
            '        sample = await channels.require_provider().send_message("py-sample", {"kind": "text", "text": "Recorded in development"})',
            '        assert sample["messageId"].startswith("captured-")',
            '        assert Secrets(app.state.bonds).get_secret_definition("SLACK_BOT_TOKEN") is not None',
            '        for name in expected[1:]:',
            '            channel = channels.require_provider_by_name(name)',
            '            assert channel.list_supported_features()["text"]',
            '            assert not channel.verify_webhook_signature({}, b"{}")',
            'asyncio.run(verify_channels())',
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url } },
      )
    await verifyMessagingChannels(messagingChannels)
    await run([
      'swap',
      channelPackage('capture'),
      '--replace',
      channelPackage('telegram'),
      '--no-interactive',
    ])
    await verifyMessagingChannels(messagingChannels.filter((name) => name !== 'telegram'))
    console.log(
      'The generated Python API verified all six named messaging adapters and a targeted swap.',
    )

    const loggerPackage = (name) => `@molecule/api-logger-${name}`
    await run(['add', loggerPackage('console'), '--inject'])
    const verifyLogger = async (className, nodeEnv = 'development') => {
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'import io',
            'import json',
            'from contextlib import redirect_stdout',
            'from molecule_api.logger import Logs',
            'async def verify_logger():',
            '    with redirect_stdout(io.StringIO()) as output:',
            '        from app import app',
            '        async with app.router.lifespan_context(app):',
            '            logs = Logs(app.state.bonds)',
            `            assert type(app.state.bonds.require("logger")).__name__ == ${JSON.stringify(className)}`,
            '            logs.debug("discarded message")',
            '            logs.info("generated message")',
            '    text = output.getvalue()',
            '    assert "discarded message" not in text',
            '    [record] = [line for line in text.splitlines() if "generated message" in line]',
            ...(className !== 'PinoLogger'
              ? []
              : nodeEnv === 'production'
                ? ['    assert json.loads(record)["msg"] == "generated message"']
                : ['    assert "\\x1b[" in record and "INFO" in record']),
            'asyncio.run(verify_logger())',
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url, LOG_LEVEL: 'info', NODE_ENV: nodeEnv } },
      )
    }
    await verifyLogger('ConsoleLogger')
    for (const [provider, className] of [
      ['loglevel', 'LoglevelLogger'],
      ['pino', 'PinoLogger'],
      ['winston', 'WinstonLogger'],
    ]) {
      await run(['swap', loggerPackage(provider), '--no-interactive'])
      await verifyLogger(className)
      if (provider === 'pino') await verifyLogger(className, 'production')
    }
    console.log('The generated Python API verified four logger providers and level filtering.')

    await run(['add', '@molecule/api-analytics-axiom', '--inject'])
    await run(['swap', loggerPackage('axiom'), '--no-interactive'])
    const axiomToken = randomUUID()
    const ingested = []
    const axiomServer = createHttpServer((request, response) => {
      let payload = ''
      request.setEncoding('utf8')
      request.on('data', (chunk) => (payload += chunk))
      request.on('end', () => {
        if (
          request.method !== 'POST' ||
          request.url !== '/v1/ingest/parity' ||
          request.headers.authorization !== `Bearer ${axiomToken}` ||
          request.headers['content-type'] !== 'application/x-ndjson'
        ) {
          response.writeHead(400).end()
          return
        }
        ingested.push(...payload.split('\n').map((line) => JSON.parse(line)))
        response.writeHead(200, { 'Content-Type': 'application/json' }).end('{"failed":0}')
      })
    })
    try {
      await new Promise((resolve) => axiomServer.listen(0, '127.0.0.1', resolve))
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.analytics import Analytics',
            'from molecule_api.logger import Logs',
            'async def verify_axiom():',
            '    async with app.router.lifespan_context(app):',
            '        analytics = Analytics(app.state.bonds)',
            '        assert analytics.get_provider().enabled',
            '        await analytics.track({"name": "scaffold.ready", "userId": "verification"})',
            '        Logs(app.state.bonds).error("Verification record", {"component": "scaffold"})',
            'asyncio.run(verify_axiom())',
          ].join('\n'),
        ],
        {
          cwd: project,
          env: {
            DATABASE_URL: url,
            AXIOM_TOKEN: axiomToken,
            AXIOM_DATASET: 'parity',
            AXIOM_EDGE_URL: `http://127.0.0.1:${axiomServer.address().port}`,
            LOG_LEVEL: 'info',
          },
        },
      )
      assert.equal(ingested.length, 2)
      const event = ingested.find((item) => item.kind === 'track')
      const record = ingested.find((item) => item.kind === 'log')
      assert.equal(event.event, 'scaffold.ready')
      assert.equal(event.userId, 'verification')
      assert.equal(record.message, 'Verification record')
      assert.deepEqual(JSON.parse(record.fields), { component: 'scaffold' })
      console.log('The generated Python API flushed Axiom analytics and logs during shutdown.')
    } finally {
      await new Promise((resolve) => axiomServer.close(resolve))
    }

    for (const [provider, className, setting, sdk] of [
      ['http', 'HttpAnalytics', 'MOLECULE_ANALYTICS_URL'],
      ['mixpanel', 'MixpanelAnalytics', 'MIXPANEL_TOKEN', 'mixpanel'],
      ['posthog', 'PostHogAnalytics', 'POSTHOG_API_KEY', 'posthog'],
    ]) {
      await run(['swap', `@molecule/api-analytics-${provider}`, '--no-interactive'])
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            ...(sdk ? ['from importlib.util import find_spec'] : []),
            'from app import app',
            'from molecule_api.analytics import Analytics',
            'from molecule_api.secrets import Secrets',
            ...(sdk ? [`assert find_spec(${JSON.stringify(sdk)}) is not None`] : []),
            'async def verify_analytics():',
            '    async with app.router.lifespan_context(app):',
            '        analytics = Analytics(app.state.bonds)',
            `        assert type(analytics.get_provider()).__name__ == ${JSON.stringify(className)}`,
            `        assert Secrets(app.state.bonds).get_secret_definition(${JSON.stringify(setting)})`,
            '        await analytics.track({"name": "unconfigured"})',
            '        await analytics.flush()',
            'asyncio.run(verify_analytics())',
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url, [setting]: '', AXIOM_TOKEN: '' } },
      )
    }
    console.log(
      'The generated Python API verified swaps across HTTP, Mixpanel, and PostHog analytics.',
    )

    await run(['swap', '@molecule/api-analytics-http', '--no-interactive'])
    await run([
      'add',
      '@molecule/api-middleware-analytics',
      '@molecule/api-sitemap-xml',
      '@molecule/api-stack-fingerprint',
      '--inject',
    ])
    const requestMetrics = []
    const metricsServer = createHttpServer((request, response) => {
      let payload = ''
      request.setEncoding('utf8')
      request.on('data', (chunk) => (payload += chunk))
      request.on('end', () => {
        if (request.method !== 'POST' || request.url !== '/metrics') {
          response.writeHead(400).end()
          return
        }
        requestMetrics.push(JSON.parse(payload))
        response.writeHead(204).end()
      })
    })
    try {
      await new Promise((resolve) => metricsServer.listen(0, '127.0.0.1', resolve))
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from httpx import ASGITransport, AsyncClient',
            'from app import app',
            'from molecule_api.sitemap import Sitemaps',
            'from molecule_api.stack_fingerprint import fingerprint_error',
            '@app.get("/items/{item}")',
            'async def item(item: str):',
            '    return {"item": item}',
            'async def verify_wiring():',
            '    async with app.router.lifespan_context(app):',
            '        sitemaps = Sitemaps(app.state.bonds)',
            '        sitemaps.add_url({"loc": "https://example.test/?a=1&b=2"})',
            '        assert "a=1&amp;b=2" in await sitemaps.generate()',
            '        rss = {"title": "Updates", "description": "News", "link": "https://example.test", "items": []}',
            '        assert "<rss" in await sitemaps.rss(rss)',
            '        atom = {"title": "Updates", "id": "updates", "link": "https://example.test", "entries": []}',
            '        assert "<feed" in await sitemaps.atom(atom)',
            '        assert len(fingerprint_error({"type": "Error"})) == 40',
            '        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://api.test") as client:',
            '            assert (await client.get("/health")).status_code == 200',
            '            assert (await client.get("/items/fixture?source=sample")).json() == {"item": "fixture"}',
            'asyncio.run(verify_wiring())',
          ].join('\n'),
        ],
        {
          cwd: project,
          env: {
            DATABASE_URL: url,
            MOLECULE_ANALYTICS_URL: `http://127.0.0.1:${metricsServer.address().port}/metrics`,
          },
        },
      )
      assert.equal(requestMetrics.length, 1)
      assert.equal(requestMetrics[0].kind, 'track')
      const { name, properties } = requestMetrics[0].event
      assert.equal(name, 'api.request')
      const { duration_ms: duration, ...fields } = properties
      assert.ok(Number.isInteger(duration) && duration >= 0)
      assert.deepEqual(fields, { method: 'GET', path: '/items/{item}', status: 200 })
      console.log(
        'The generated Python API verified request analytics, XML feeds, and stack grouping.',
      )
    } finally {
      await new Promise((resolve) => metricsServer.close(resolve))
    }

    await run(['add', aesEncryption, '--inject'])
    const initialKeyDigest = await encryptionKeyDigest(project)
    assert.ok(
      !browserKeyDigest || initialKeyDigest !== browserKeyDigest,
      'Projects must have independent AES keys.',
    )
    await run(['inject', '--molecule', aesEncryption])
    assert.ok(
      (await encryptionKeyDigest(project)) === initialKeyDigest,
      'Repeated injection must preserve the AES key.',
    )
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'import asyncio',
          'from app import app',
          'from molecule_api.encryption import Encryption, has_stream_encryption',
          'async def verify_encryption():',
          '    async with app.router.lifespan_context(app):',
          '        encryption = Encryption(app.state.bonds)',
          '        assert has_stream_encryption(encryption.get_provider())',
          '        record = await encryption.encrypt("sample", "test-context")',
          '        assert record.startswith("v1:")',
          '        assert await encryption.decrypt(record, "test-context") == "sample"',
          'asyncio.run(verify_encryption())',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: url } },
    )
    console.log('The generated Python API used its private, persistent AES key for encryption.')

    await run([
      'add',
      '@molecule/api-error-tracking-console',
      '@molecule/api-monitoring-default',
      '--inject',
    ])
    const verifyDiagnostics = async (className, sent) => {
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.error_tracking import ErrorTracking',
            'from molecule_api.monitoring import Monitoring, create_database_check, create_cache_check',
            'async def verify_diagnostics():',
            '    async with app.router.lifespan_context(app):',
            '        tracker = ErrorTracking(app.state.bonds)',
            `        assert type(tracker.get_provider()).__name__ == ${JSON.stringify(className)}`,
            `        assert bool(tracker.capture_message("Generated diagnostic")) is ${sent ? 'True' : 'False'}`,
            '        assert await tracker.flush()',
            '        monitoring = Monitoring(app.state.bonds)',
            '        provider = monitoring.get_provider()',
            '        provider.register(create_database_check(app.state.bonds))',
            '        provider.register(create_cache_check(app.state.bonds))',
            '        health = await monitoring.run_all()',
            '        assert health["status"] == "operational"',
            '        assert list(health["checks"]) == ["database", "cache"]',
            '        assert monitoring.get_latest() == health',
            'asyncio.run(verify_diagnostics())',
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url, AXIOM_TOKEN: '', SENTRY_DSN: '' } },
      )
    }
    await verifyDiagnostics('ConsoleErrorTracking', true)
    await run(['swap', '@molecule/api-error-tracking-sentry', '--no-interactive'])
    await verifyDiagnostics('SentryErrorTracking', false)
    console.log(
      'The generated Python API verified error tracker swaps and database and cache monitoring.',
    )

    await run([
      'add',
      '@molecule/api-instance-leadership-postgresql',
      '@molecule/api-multi-tenancy-schema',
      '--inject',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'import asyncio',
          'from app import app',
          'from molecule_api.leadership import AcquireLeadership, InstanceLeadership',
          'from molecule_api.multi_tenancy import Tenancy',
          'async def verify_coordination():',
          '    async with app.router.lifespan_context(app):',
          '        tenancy = Tenancy(app.state.bonds)',
          '        tenant = await tenancy.create_tenant({"name": "Workspace"})',
          '        assert tenancy.get_tenant() is None',
          '        with tenancy.get_provider().run_with_tenant(tenant.id):',
          '            assert tenancy.get_tenant() == tenant.id',
          '            await tenancy.delete_tenant(tenant.id)',
          '            assert tenancy.get_tenant() is None',
          '        leadership = InstanceLeadership(app.state.bonds)',
          '        assert leadership.has_provider() and leadership.state() == "follower"',
          '        elected = asyncio.Event()',
          '        leadership.acquire_leadership(AcquireLeadership(elected.set))',
          '        await asyncio.wait_for(elected.wait(), timeout=10)',
          '        assert leadership.is_leader()',
          '    assert leadership.state() == "stopped"',
          'asyncio.run(verify_coordination())',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: url } },
    )
    console.log('The generated Python API verified tenant scopes and live PostgreSQL leadership.')

    await run(['add', githubOAuth, '--inject'])
    await verifyGitHubOAuth(project, run, url)
    console.log(
      'The original Molecule auth client accepted a GitHub OAuth session from the generated API.',
    )
    await run(['swap', googleOAuth, '--replace', githubOAuth, '--no-interactive'])
    const verifyNamedOAuth = (names) =>
      execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'from os import environ',
            'from secrets import token_urlsafe',
            'from urllib.parse import parse_qs, urlsplit',
            'from molecule_api.oauth import OAuthAuthorizeParams',
            'names = ' + JSON.stringify(names),
            'for name in names:',
            '    environ[f"OAUTH_{name.upper()}_CLIENT_ID"] = "local-parity-client"',
            '    environ[f"OAUTH_{name.upper()}_CLIENT_SECRET"] = token_urlsafe(24)',
            'from app import app',
            'providers = app.state.bonds.get_all("oauth")',
            'assert set(providers) == set(names)',
            'for name, provider in providers.items():',
            '    assert provider.server_name == name',
            '    url = provider.get_authorize_url(OAuthAuthorizeParams("state", "https://app.example.test/login", "challenge"))',
            '    parts = urlsplit(url)',
            '    assert parts.scheme == "https"',
            '    assert parse_qs(parts.query)["state"] == ["state"]',
            '    if name == "apple": assert parse_qs(parts.query)["response_mode"] == ["form_post"]',
            'from molecule_api.entitlements import Entitlements, Tier, define_tiers',
            'entitlements = Entitlements(app.state.bonds)',
            'entitlements.set_provider(define_tiers({"free": Tier("free", "free", "Free", 3)}, default_plan_key="free", category_order=["free"]))',
            'assert entitlements.get_provider().get_default_tier().limits == 3',
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url } },
      )
    await verifyNamedOAuth(['google'])
    const additionalOAuth = [
      'apple',
      'discord',
      'facebook',
      'gitlab',
      'linkedin',
      'microsoft',
      'twitter',
    ]
    await run([
      'add',
      githubOAuth,
      ...additionalOAuth.map(oauthPackage),
      entitlementPackage,
      '--inject',
    ])
    await verifyNamedOAuth(['github', 'google', ...additionalOAuth])
    console.log(
      'The generated Python API verified nine named OAuth providers and an entitlement registry.',
    )

    await run(['add', '@molecule/api-payments-capture', '--inject'])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'import asyncio',
          'from urllib.parse import parse_qs, urlsplit',
          'from app import app',
          'from molecule_api.payments import Payments',
          'async def verify_payment_capture():',
          '    provider = Payments(app.state.bonds).get_provider("stripe")',
          '    assert provider.is_capture',
          '    checkout = await provider.update_subscription("local-customer", "price_development", quantity=3)',
          '    redirect = urlsplit(checkout["checkoutUrl"])',
          '    assert redirect.netloc == "app.example.test" and redirect.path == "/plan-updated"',
          '    session = parse_qs(redirect.query)["sessionId"][0]',
          '    verified = await provider.verify_subscription(session)',
          '    assert verified["priceId"] == "price_development"',
          '    request = provider.build_webhook_request("customer.subscription.created", subscription_id=verified["transactionId"])',
          '    assert (await provider.handle_webhook_event(request))["subscription"]["isActive"]',
          '    provider.refund(verified["transactionId"])',
          '    assert await provider.verify_subscription(session) is None',
          'asyncio.run(verify_payment_capture())',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: url, APP_ORIGIN: browserOrigin } },
    )
    console.log(
      'The generated Python API verified captured checkout, a signed webhook, and a refund.',
    )
    await run([
      'add',
      '@molecule/api-resource-payment',
      '@molecule/api-resource-payment-method',
      '@molecule/api-billing-routes',
      '--inject',
    ])
    await verifyBillingCheck(project, run, url)
    console.log(
      'The original Molecule auth client completed checkout, opened the portal, and requested card setup.',
    )
    await run([
      'swap',
      '@molecule/api-payments-stripe',
      '--replace',
      '@molecule/api-payments-capture',
      '--no-interactive',
    ])
    await verifyStripeBilling(project, run, url)
    console.log('The generated Python API repeated checkout and billing after swapping to Stripe.')
    await run([
      'add',
      '@molecule/api-payments-paypal',
      '@molecule/api-payments-revenuecat',
      '@molecule/api-payments-apple',
      '@molecule/api-payments-google',
      '--inject',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'import asyncio',
          'from app import app',
          'from molecule_api.http import ApiError',
          'from molecule_api.payments import Payments',
          'async def verify_named_payments():',
          '    providers = Payments(app.state.bonds).get_providers()',
          '    assert set(providers) == {"stripe", "paypal", "revenuecat", "apple", "google"}',
          '    assert await providers["revenuecat"].verify_receipt_for_user("owner", "other", "premium") is None',
          '    checks = ((providers["paypal"].verify_subscription, ("I-LOCAL",)), (providers["revenuecat"].verify_receipt, ("owner", "premium")), (providers["apple"].verify_receipt, ("local-receipt", "premium")), (providers["google"].verify_purchase, ("local-token", "premium")))',
          '    for verify, args in checks:',
          '        try: await verify(*args)',
          '        except ApiError as error: assert error.key == "config.notConfigured" and error.status == 503',
          '        else: raise AssertionError("Expected a payment configuration error")',
          'asyncio.run(verify_named_payments())',
        ].join('\n'),
      ],
      {
        cwd: project,
        env: {
          DATABASE_URL: url,
          PAYPAL_CLIENT_ID: '',
          PAYPAL_CLIENT_SECRET: '',
          REVENUECAT_SECRET_API_KEY: '',
          APPLE_SHARED_SECRET: '',
          GOOGLE_PLAY_PACKAGE_NAME: 'test.molecule.billing',
          GOOGLE_API_SERVICE_KEY_OBJECT: '',
        },
      },
    )
    console.log('The generated Python API loaded all five named payment providers.')

    const transcriptName = (name) => `@molecule/api-agent-transcript-${name}`
    await run([
      'add',
      transcriptName('markdown-chat'),
      '@molecule/api-text-provenance-overlap',
      '@molecule/api-breach-check',
      '--inject',
    ])
    const verifyTranscript = (name, sample, format = name) =>
      execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'from app import app',
            'from molecule_api.agent_transcript import AgentTranscripts',
            'from molecule_api.text_provenance import TextProvenance',
            'from molecule_api.breach_check import sha1_split',
            `document = {"text": ${JSON.stringify(sample)}}`,
            'reader = AgentTranscripts(app.state.bonds)',
            'assert reader.has_provider() and reader.can_read_transcript(document)',
            `assert reader.get_provider().format == ${JSON.stringify(name)}`,
            'session = reader.read_transcript(document)',
            `assert session["format"] == ${JSON.stringify(format)}`,
            'provenance = TextProvenance(app.state.bonds)',
            'result = provenance.attribute_text({"paragraphs": ["The hedgehog explored the orchard."], "sessions": [session]})',
            'assert result["aiShare"] == 1 and result["prompts"] == ["Write a short sentence."]',
            'digest = sha1_split("synthetic parity fixture")',
            'assert len(digest.prefix) == 5 and len(digest.suffix) == 35',
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url } },
      )
    const prompt = 'Write a short sentence.'
    const reply = 'The hedgehog explored the orchard.'
    const markdown = `User: ${prompt}\nAssistant: ${reply}`
    const aider = `# aider chat started at 2026-09-29 10:00:00\n\n#### ${prompt}  \n\n${reply}`
    await verifyTranscript('markdown-chat', markdown)
    let currentReader = transcriptName('markdown-chat')
    const swapReader = async (name) => {
      const target = transcriptName(name)
      await run(['swap', target, '--replace', currentReader, '--no-interactive'])
      currentReader = target
    }
    for (const [name, sample] of [
      ['codex', `# Codex conversation\n\n## User\n${prompt}\n\n## Assistant\n${reply}`],
      ['claude-code', `❯ ${prompt}\n● ${reply}`],
      [
        'cursor',
        `# Short conversation\n_Exported on 12/1/2026 at 12:00 UTC from Cursor (2.3.41)_\n\n---\n\n**User**\n\n${prompt}\n\n---\n\n**Cursor**\n\n${reply}`,
      ],
      [
        'molecule-ide',
        JSON.stringify([
          { role: 'user', content: prompt },
          { role: 'assistant', content: reply, blocks: [] },
        ]),
      ],
      ['aider', aider],
      [
        'cline',
        JSON.stringify([
          { type: 'say', say: 'task', ts: 1, text: prompt },
          { type: 'say', say: 'text', ts: 2, text: reply },
        ]),
      ],
      [
        'copilot-chat',
        JSON.stringify({
          responderUsername: 'GitHub Copilot',
          requests: [{ message: prompt, response: [{ value: reply }] }],
        }),
      ],
      [
        'gemini-cli',
        JSON.stringify({
          sessionId: 'preview-session',
          projectHash: 'preview-project',
          messages: [
            { type: 'user', content: prompt },
            { type: 'gemini', content: reply },
          ],
        }),
      ],
      [
        'opencode',
        JSON.stringify({
          info: { id: 'preview-session', time: { created: 1 } },
          messages: [
            { info: { role: 'user' }, parts: [{ type: 'text', text: prompt }] },
            { info: { role: 'assistant' }, parts: [{ type: 'text', text: reply }] },
          ],
        }),
      ],
      [
        'pi',
        [
          { type: 'session', id: 'preview-session', cwd: '/preview' },
          { type: 'message_end', message: { role: 'user', content: prompt } },
          { type: 'message_end', message: { role: 'assistant', content: reply } },
        ]
          .map((row) => JSON.stringify(row))
          .join('\n'),
      ],
    ]) {
      await swapReader(name)
      await verifyTranscript(name, sample)
    }
    await swapReader('autodetect')
    await verifyTranscript('autodetect', aider, 'aider')
    await verifyTranscript('autodetect', markdown, 'markdown-chat')
    console.log(
      'The generated Python API verified text attribution across every transcript reader and autodetection.',
    )

    const schedulerPackage = (name) => `@molecule/api-scheduler-${name}`
    await run(['add', schedulerPackage('default'), '--inject'])
    let activeScheduler = schedulerPackage('default')
    for (const [name, className] of [
      ['default', 'DefaultScheduler'],
      ['postgresql', 'PostgresScheduler'],
      ['cloudflare', 'CloudflareScheduler'],
    ]) {
      const target = schedulerPackage(name)
      if (target !== activeScheduler) {
        await run(['swap', target, '--replace', activeScheduler, '--no-interactive'])
        activeScheduler = target
      }
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.scheduler import ScheduledTask, Scheduler',
            'async def verify_scheduler():',
            '    async with app.router.lifespan_context(app):',
            '        scheduler = Scheduler(app.state.bonds)',
            '        provider = scheduler.get_provider()',
            `        assert type(provider).__name__ == ${JSON.stringify(className)}`,
            '        async def job():',
            '            scheduler.stop()',
            `        name = ${JSON.stringify(`mlcl-scheduler-${randomUUID()}`)}`,
            '        scheduler.schedule(ScheduledTask(name, 1000, job))',
            '        scheduler.start()',
            '        if hasattr(provider, "run_due_tasks"):',
            '            await provider.run_due_tasks()',
            '        async with asyncio.timeout(5):',
            '            while scheduler.get_status(name)["totalRuns"] == 0:',
            '                await asyncio.sleep(0.01)',
            '        status = scheduler.get_status(name)',
            '        assert status["lastSuccessAt"] and status["nextRunAt"] is None',
            '        assert scheduler.unschedule(name)',
            'asyncio.run(verify_scheduler())',
          ].join('\n'),
        ],
        { cwd: project, env: { DATABASE_URL: url } },
      )
    }
    console.log('The generated Python API verified swaps across all three interval schedulers.')

    await run([
      'add',
      '@molecule/api-oauth-client-generic',
      '@molecule/api-push-capture',
      '@molecule/api-activity-capture',
      '--inject',
    ])
    const activityEvents = []
    const pushCalls = []
    const oauthSecret = randomUUID()
    const hostedKey = randomUUID()
    const pushServer = createHttpServer((request, response) => {
      let body = ''
      request.setEncoding('utf8')
      request.on('data', (chunk) => (body += chunk))
      request.on('end', () => {
        if (request.method !== 'POST') {
          response.writeHead(400).end()
          return
        }
        let payload
        if (request.url === '/oauth/token') {
          const form = new URLSearchParams(body)
          if (
            form.get('client_secret') !== oauthSecret ||
            form.get('code_verifier') !== 'fixture'
          ) {
            response.writeHead(401).end()
            return
          }
          payload = { access_token: 'sample-access', token_type: 'Bearer' }
        } else if (request.url === '/activity') {
          activityEvents.push(JSON.parse(body))
          response.writeHead(202).end()
          return
        } else if (request.headers.authorization === `Bearer ${hostedKey}`) {
          pushCalls.push([request.url, JSON.parse(body)])
          payload =
            request.url === '/push/vapid-key'
              ? { publicKey: 'sample-public' }
              : { statusCode: 201, headers: {}, body: '' }
        } else {
          response.writeHead(401).end()
          return
        }
        response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(payload))
      })
    })
    try {
      await new Promise((resolve) => pushServer.listen(0, '127.0.0.1', resolve))
      const fixtureURL = `http://127.0.0.1:${pushServer.address().port}`
      for (const useHosted of [false, true]) {
        if (useHosted) {
          await run([
            'swap',
            '@molecule/api-push-notifications-molecule',
            '--replace',
            '@molecule/api-push-capture',
            '--no-interactive',
          ])
        }
        await execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio, os',
              'from app import app',
              'from molecule_api.oauth_client import OAuthClients, OAuthConfig, TokenExchangeOptions',
              'from molecule_api.push_notifications import PushNotifications',
              'async def verify_integrations():',
              '    async with app.router.lifespan_context(app):',
              '        base = os.environ["MOLECULE_SERVICES_URL"]',
              '        oauth = OAuthClients(app.state.bonds)',
              '        config = OAuthConfig("fixture", "client", os.environ["PARITY_OAUTH_CLIENT_SECRET"], base + "/authorize", base + "/oauth/token", "https://app.example.test/callback")',
              '        tokens = await oauth.get_token(config, "sample-code", TokenExchangeOptions("fixture"))',
              '        assert tokens.token_type == "Bearer"',
              '        push = PushNotifications(app.state.bonds)',
              `        assert type(push.require_provider()).__name__ == ${JSON.stringify(useHosted ? 'MoleculePush' : 'PushCapture')}`,
              useHosted
                ? '        assert await push.fetch_public_key() == "sample-public"'
                : '        assert not await push.fetch_public_key()',
              '        subscription = {"endpoint": "https://push.example.test/sample-endpoint", "keys": {"p256dh": "fixture", "auth": "local-fixture"}}',
              '        result = await push.send(subscription, {"title": "Updates"}, {"ttl": 0})',
              '        assert result["statusCode"] == 201',
              'asyncio.run(verify_integrations())',
            ].join('\n'),
          ],
          {
            cwd: project,
            env: {
              DATABASE_URL: url,
              PARITY_OAUTH_CLIENT_SECRET: oauthSecret,
              MOLECULE_SERVICES_URL: fixtureURL,
              MOLECULE_API_KEY: hostedKey,
              MOLECULE_VAULT_TOKEN: '',
              MOLECULE_ACTIVITY_URL: useHosted ? '' : `${fixtureURL}/activity`,
              MOLECULE_ACTIVITY_MODE: 'capture',
              VAPID_PUBLIC_KEY: '',
            },
          },
        )
      }
      assert.equal(activityEvents.length, 1)
      assert.equal(activityEvents[0].type, 'push')
      assert.equal(activityEvents[0].status, 'captured')
      assert.equal(activityEvents[0].recipient, 'push.example.test')
      assert.equal(pushCalls.length, 2)
      assert.equal(pushCalls[0][0], '/push/vapid-key')
      assert.equal(pushCalls[1][0], '/push/send')
      assert.deepEqual(pushCalls[1][1].options, { ttl: 0 })
      console.log(
        'The generated Python API verified generic OAuth, push swaps, and activity capture.',
      )
    } finally {
      await new Promise((resolve) => pushServer.close(resolve))
    }
    await run([
      'swap',
      '@molecule/api-push-notifications-web-push',
      '--replace',
      '@molecule/api-push-notifications-molecule',
      '--no-interactive',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'import asyncio',
          'from app import app',
          'from molecule_api.push_notifications import PushNotifications, VapidConfig',
          'async def verify_web_push():',
          '    async with app.router.lifespan_context(app):',
          '        push = PushNotifications(app.state.bonds)',
          '        assert type(push.require_provider()).__name__ == "WebPush"',
          '        keys = push.generate_vapid_keys()',
          '        push.configure(VapidConfig(keys.public_key, keys.private_key, "push@example.test"))',
          '        assert await push.fetch_public_key() == keys.public_key',
          'asyncio.run(verify_web_push())',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: url, MOLECULE_ACTIVITY_URL: '' } },
    )
    console.log('The generated Python API swapped to direct Web Push and configured VAPID keys.')

    await run(['add', '@molecule/api-smtp', '--inject'])
    const mailKey = randomUUID()
    const awsAccess = randomUUID()
    const mailRequests = []
    const mailServer = createHttpServer((request, response) => {
      let body = ''
      request.setEncoding('utf8')
      request.on('data', (chunk) => (body += chunk))
      request.on('end', () => {
        if (request.method !== 'POST') {
          response.writeHead(400).end()
          return
        }
        if (
          request.url === '/v3/mail/send' &&
          request.headers.authorization === `Bearer ${mailKey}` &&
          JSON.parse(body).mail_settings?.sandbox_mode?.enable === true
        ) {
          mailRequests.push('sendgrid')
          response.writeHead(202, { 'X-Message-Id': 'sendgrid-fixture' }).end()
        } else if (
          request.url === '/v3/sandbox-test.mailgun.org/messages' &&
          request.headers.authorization ===
            `Basic ${Buffer.from(`api:${mailKey}`).toString('base64')}` &&
          body.includes('name="o:testmode"')
        ) {
          mailRequests.push('mailgun')
          response
            .writeHead(200, { 'Content-Type': 'application/json' })
            .end('{"id":"mailgun-fixture"}')
        } else if (
          request.url === '/v2/email/outbound-emails' &&
          request.headers.authorization?.startsWith(`AWS4-HMAC-SHA256 Credential=${awsAccess}/`) &&
          JSON.parse(body).Content?.Raw?.Data
        ) {
          mailRequests.push('ses')
          response
            .writeHead(200, { 'Content-Type': 'application/json' })
            .end('{"MessageId":"ses-fixture"}')
        } else {
          response.writeHead(400).end()
        }
      })
    })
    try {
      await new Promise((resolve) => mailServer.listen(0, '127.0.0.1', resolve))
      const relayURL = `http://127.0.0.1:${mailServer.address().port}`
      const sendmail = join(root, 'sendmail-fixture')
      const sentMessage = join(root, 'sendmail-message.eml')
      await writeFile(sendmail, '#!/bin/sh\ncat > "$PARITY_SENT_MAIL"\n', { mode: 0o700 })
      let priorEmail = resend
      for (const [name, className] of [
        ['sendgrid', 'SendGridEmail'],
        ['mailgun', 'MailgunEmail'],
        ['ses', 'SESEmail'],
        ['sendmail', 'SendmailEmail'],
      ]) {
        const target = `@molecule/api-emails-${name}`
        await run(['swap', target, '--replace', priorEmail, '--no-interactive'])
        priorEmail = target
        await execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio',
              'from app import app',
              'from molecule_api.emails import EmailMessage, Emails',
              'from molecule_api.smtp import SmtpConfig, connect_smtp',
              'async def verify_mail():',
              '    async with app.router.lifespan_context(app):',
              '        mail = Emails(app.state.bonds)',
              `        assert type(mail.get_transport()).__name__ == ${JSON.stringify(className)}`,
              '        result = await mail.send_mail(EmailMessage("sender@example.test", "recipient@example.test", "Fixture notice", text="Test content"))',
              '        assert result.accepted == ("recipient@example.test",) and result.message_id',
              '        smtp = await connect_smtp(SmtpConfig("127.0.0.1", 2525))',
              '        await smtp.disconnect()',
              'asyncio.run(verify_mail())',
            ].join('\n'),
          ],
          {
            cwd: project,
            env: {
              DATABASE_URL: url,
              MOLECULE_ACTIVITY_URL: '',
              SENDGRID_BASE_URL: relayURL,
              SENDGRID_API_KEY: mailKey,
              SENDGRID_TEST_MODE: 'true',
              MAILGUN_API_HOST: relayURL,
              MAILGUN_API_KEY: mailKey,
              MAILGUN_DOMAIN: 'sandbox-test.mailgun.org',
              AWS_SES_ENDPOINT: relayURL,
              AWS_ACCESS_KEY_ID: awsAccess,
              AWS_SECRET_ACCESS_KEY: randomUUID(),
              AWS_SESSION_TOKEN: '',
              AWS_EC2_METADATA_DISABLED: 'true',
              SENDMAIL_PATH: sendmail,
              PARITY_SENT_MAIL: sentMessage,
            },
          },
        )
      }
      assert.deepEqual(mailRequests, ['sendgrid', 'mailgun', 'ses'])
      assert.match(await readFile(sentMessage, 'utf8'), /Subject: Fixture notice/)
      console.log(
        'The generated Python API verified four email provider swaps and SMTP availability.',
      )
    } finally {
      await new Promise((resolve) => mailServer.close(resolve))
    }

    await run(['add', '@molecule/api-import-export-csv', '--inject'])
    await run(['add', '@molecule/api-upstream-balancer-default', '--inject'])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'import asyncio',
          'from uuid import uuid4',
          'from app import app',
          'from molecule_api.import_export import ImportExport',
          'from molecule_api.upstream_balancer import UpstreamBalancer',
          'async def verify_registry():',
          '    async with app.router.lifespan_context(app):',
          '        imports = ImportExport(app.state.bonds)',
          '        database = app.state.bonds.require("database")',
          '        table = "parity_import_" + uuid4().hex',
          '        await database.query(f"CREATE TABLE {table} (id TEXT PRIMARY KEY, label TEXT)")',
          '        try:',
          '            result = await imports.import_csv(table, "id,label\\nentry,fixture")',
          '            assert result["importedRows"] == 1',
          '            assert await imports.export_csv(table, {"columns": ["label"]}) == b"label\\nfixture"',
          '            assert (await imports.get_job_status(result["jobId"]))["status"] == "completed"',
          '        finally:',
          '            await database.query(f"DROP TABLE {table}")',
          '        balancer = UpstreamBalancer(app.state.bonds)',
          '        members = [{"host": "upstream.example.test", "port": 3000}, {"host": "upstream.example.test", "port": 3001}]',
          '        assert balancer.pick_upstream("app.example.test", members) is members[0]',
          '        balancer.note_upstream_failure(members[0])',
          '        assert balancer.pick_retry_upstream("app.example.test", members[0], members) is members[1]',
          'asyncio.run(verify_registry())',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: url, MOLECULE_ACTIVITY_URL: '' } },
    )
    console.log('The generated Python API verified CSV database imports and upstream selection.')

    await run(['add', '@molecule/api-uptime-fetch', '--inject'])
    const uptimeKey = randomUUID()
    const uptimeCalls = []
    const uptimeServer = createHttpServer((request, response) => {
      let body = ''
      request.setEncoding('utf8')
      request.on('data', (chunk) => (body += chunk))
      request.on('end', () => {
        if (request.method !== 'POST' || request.headers.authorization !== `Bearer ${uptimeKey}`) {
          response.writeHead(401).end()
          return
        }
        const data = JSON.parse(body)
        uptimeCalls.push([request.url, data])
        const monitor = { id: 'fixture-monitor', intervalSeconds: data.intervalSeconds }
        const routes = {
          '/uptime/probe': {
            status: 'operational',
            checkedAt: '2026-08-01T09:00:00Z',
            url: data.url,
          },
          '/uptime/schedule': { monitor },
          '/uptime/remove': { removed: true, id: data.id },
        }
        response.writeHead(routes[request.url] ? 200 : 404, { 'Content-Type': 'application/json' })
        response.end(JSON.stringify(routes[request.url] ?? {}))
      })
    })
    try {
      await new Promise((resolve) => uptimeServer.listen(0, '127.0.0.1', resolve))
      const uptimeURL = `http://127.0.0.1:${uptimeServer.address().port}`
      for (const hosted of [false, true]) {
        if (hosted)
          await run([
            'swap',
            '@molecule/api-uptime-molecule',
            '--replace',
            '@molecule/api-uptime-fetch',
            '--no-interactive',
          ])
        const checks = hosted
          ? [
              '        spec = {"url": "https://status.example.test/health"}',
              '        assert (await uptime.probe(spec))["status"] == "operational"',
              '        monitor = await uptime.get_provider().schedule_monitor({**spec, "intervalSeconds": 60})',
              '        assert (await uptime.get_provider().remove_monitor(monitor["id"]))["removed"]',
            ]
          : [
              `        verdict = await uptime.probe({"url": ${JSON.stringify(uptimeURL)}, "method": "HEAD"})`,
              '        assert verdict["status"] == "down" and "public address" in verdict["message"]',
            ]
        await execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio',
              'from app import app',
              'from molecule_api.uptime import Uptime',
              'async def verify_uptime():',
              '    async with app.router.lifespan_context(app):',
              '        uptime = Uptime(app.state.bonds)',
              ...checks,
              'asyncio.run(verify_uptime())',
            ].join('\n'),
          ],
          {
            cwd: project,
            env: {
              DATABASE_URL: url,
              MOLECULE_SERVICES_URL: uptimeURL,
              MOLECULE_API_KEY: uptimeKey,
              MOLECULE_ACTIVITY_URL: '',
            },
          },
        )
      }
      assert.deepEqual(
        uptimeCalls.map(([route]) => route),
        ['/uptime/probe', '/uptime/schedule', '/uptime/remove'],
      )
      assert.equal(uptimeCalls[1][1].intervalSeconds, 60)
      assert.equal(uptimeCalls[2][1].id, 'fixture-monitor')
      console.log('The generated Python API verified uptime provider swaps and hosted monitors.')
    } finally {
      await new Promise((resolve) => uptimeServer.close(resolve))
    }

    await run(['add', '@molecule/api-web-search-brave', '--inject'])
    await run(['add', '@molecule/api-web-content-readability', '--inject'])
    const searchKey = randomUUID()
    const webCalls = []
    const webServer = createHttpServer((request, response) => {
      let body = ''
      request.setEncoding('utf8')
      request.on('data', (chunk) => (body += chunk))
      request.on('end', () => {
        const target = new URL(request.url, 'http://127.0.0.1')
        const output = { title: 'Parity fixture', url: 'https://example.test/result' }
        let payload
        if (
          request.method === 'GET' &&
          target.pathname === '/res/v1/web/search' &&
          request.headers['x-subscription-token'] === searchKey &&
          target.searchParams.get('q') === 'Estonia' &&
          target.searchParams.get('count') === '1'
        ) {
          payload = { query: { original: 'Estonia' }, web: { results: [output] } }
        } else if (
          request.method === 'POST' &&
          request.headers.authorization === `Bearer ${searchKey}`
        ) {
          const data = JSON.parse(body)
          if (
            target.pathname === '/web-search/search' &&
            data.query === 'Estonia' &&
            data.count === 1
          )
            payload = { query: data.query, results: [output] }
          if (target.pathname === '/web-content/fetch' && data.options?.mode === 'browser')
            payload = { content: 'Hosted fixture', format: 'text', truncated: false, bytes: 14 }
        }
        if (payload === undefined) {
          response.writeHead(400).end()
          return
        }
        webCalls.push(target.pathname)
        response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(payload))
      })
    })
    try {
      await new Promise((resolve) => webServer.listen(0, '127.0.0.1', resolve))
      const webURL = `http://127.0.0.1:${webServer.address().port}`
      for (const hosted of [false, true]) {
        if (hosted) {
          await run([
            'swap',
            '@molecule/api-web-search-molecule',
            '--replace',
            '@molecule/api-web-search-brave',
            '--no-interactive',
          ])
          await run([
            'swap',
            '@molecule/api-web-content-molecule',
            '--replace',
            '@molecule/api-web-content-readability',
            '--no-interactive',
          ])
        }
        const contentCheck = hosted
          ? [
              '        page = await content.fetch_content({"url": "https://example.test/page"}, {"mode": "browser", "format": "text"})',
              '        assert page["content"] == "Hosted fixture"',
            ]
          : [
              '        page = await content.extract_content({"html": "<article><p>The <strong>local</strong> fixture.</p></article>"})',
              '        assert "**local**" in page["content"]',
            ]
        await execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio',
              'from app import app',
              'from molecule_api.web_search import WebSearch',
              'from molecule_api.web_content import WebContent',
              'async def verify_web():',
              '    async with app.router.lifespan_context(app):',
              '        found = await WebSearch(app.state.bonds).search("Estonia", {"count": 1})',
              '        assert found["results"][0]["title"] == "Parity fixture"',
              '        content = WebContent(app.state.bonds)',
              ...contentCheck,
              'asyncio.run(verify_web())',
            ].join('\n'),
          ],
          {
            cwd: project,
            env: {
              DATABASE_URL: url,
              BRAVE_SEARCH_BASE_URL: webURL,
              BRAVE_SEARCH_API_KEY: searchKey,
              MOLECULE_SERVICES_URL: webURL,
              MOLECULE_API_KEY: searchKey,
              MOLECULE_ACTIVITY_URL: '',
            },
          },
        )
      }
      assert.deepEqual(webCalls, ['/res/v1/web/search', '/web-search/search', '/web-content/fetch'])
      console.log('The generated Python API verified web search and web content provider swaps.')
    } finally {
      await new Promise((resolve) => webServer.close(resolve))
    }

    await run(['add', '@molecule/api-calendar-google', '--inject'])
    const calendarKey = randomUUID()
    const calendarPaths = []
    const calendarServer = createHttpServer((request, response) => {
      if (request.method !== 'GET' || request.headers.authorization !== `Bearer ${calendarKey}`) {
        response.writeHead(401).end()
        return
      }
      const item = { id: 'test-calendar' }
      const routes = {
        '/google/users/me/calendarList': {
          items: [{ ...item, summary: 'Shared calendar', accessRole: 'writer' }],
        },
        '/microsoft/me/calendars': { value: [{ ...item, name: 'Shared calendar', canEdit: true }] },
      }
      if (!routes[request.url]) {
        response.writeHead(404).end()
        return
      }
      calendarPaths.push(request.url)
      response
        .writeHead(200, { 'Content-Type': 'application/json' })
        .end(JSON.stringify(routes[request.url]))
    })
    try {
      await new Promise((resolve) => calendarServer.listen(0, '127.0.0.1', resolve))
      const calendarURL = `http://127.0.0.1:${calendarServer.address().port}`
      for (const microsoft of [false, true]) {
        if (microsoft)
          await run([
            'swap',
            '@molecule/api-calendar-microsoft',
            '--replace',
            '@molecule/api-calendar-google',
            '--no-interactive',
          ])
        await execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio, os',
              'from app import app',
              'from molecule_api.calendar import Calendar',
              'async def verify_calendar():',
              '    async with app.router.lifespan_context(app):',
              '        calendar = Calendar(app.state.bonds)',
              '        result = await calendar.list_calendars({"accessToken": os.environ["PARITY_CALENDAR_ACCESS"], "refreshToken": ""})',
              '        assert result == {"data": [{"id": "test-calendar", "summary": "Shared calendar", "accessRole": "writer"}]}',
              'asyncio.run(verify_calendar())',
            ].join('\n'),
          ],
          {
            cwd: project,
            env: {
              DATABASE_URL: url,
              PARITY_CALENDAR_ACCESS: calendarKey,
              GOOGLE_CALENDAR_API_URL: `${calendarURL}/google`,
              MICROSOFT_CALENDAR_API_URL: `${calendarURL}/microsoft`,
              MOLECULE_ACTIVITY_URL: '',
            },
          },
        )
      }
      assert.deepEqual(calendarPaths, ['/google/users/me/calendarList', '/microsoft/me/calendars'])
      console.log('The generated Python API verified both calendar providers through a swap.')
    } finally {
      await new Promise((resolve) => calendarServer.close(resolve))
    }

    await run(['add', '@molecule/api-ai-translation-deepl', '--inject'])
    const translationKey = randomUUID()
    const translateAwsAccess = randomUUID()
    const translationCalls = []
    const translationServer = createHttpServer((request, response) => {
      let body = ''
      request.setEncoding('utf8')
      request.on('data', (chunk) => (body += chunk))
      request.on('end', () => {
        const data = body ? JSON.parse(body) : {}
        const auth = request.headers.authorization
        let payload
        if (
          request.url === '/v2/translate' &&
          auth === `DeepL-Auth-Key ${translationKey}` &&
          data.text?.[0] === 'Hello <x>0</x>'
        ) {
          payload = {
            translations: [{ text: `DE ${data.text[0]}`, detected_source_language: 'EN' }],
          }
        } else if (
          request.url === '/language/translate/v2' &&
          request.headers['x-goog-api-key'] === translationKey &&
          data.q?.[0] === 'Hello <span translate="no">0</span>'
        ) {
          payload = {
            data: {
              translations: [{ translatedText: `DE ${data.q[0]}`, detectedSourceLanguage: 'en' }],
            },
          }
        } else if (
          ['/amazon', '/amazon/'].includes(request.url) &&
          auth?.startsWith(`AWS4-HMAC-SHA256 Credential=${translateAwsAccess}/`) &&
          request.headers['x-amz-target']?.endsWith('.TranslateText') &&
          data.Text === 'Hello {{0}}'
        ) {
          payload = {
            TranslatedText: `DE ${data.Text}`,
            SourceLanguageCode: 'en',
            TargetLanguageCode: 'de',
          }
        } else if (auth === `Bearer ${translationKey}`) {
          if (request.url === '/translation/translate' && data.protect?.[0] === '{{count}}')
            payload = { translations: [{ text: `DE ${data.text}`, detectedSourceLang: 'en' }] }
          if (request.url === '/madlad/languages') payload = { languages: ['de', 'en'] }
          if (
            request.url === '/madlad/translate' &&
            data.texts?.[0] === 'Hello [0]' &&
            data.target === 'de'
          )
            payload = { translations: [`DE ${data.texts[0]}`] }
        }
        if (payload === undefined) {
          response.writeHead(400).end()
          return
        }
        translationCalls.push(request.url.replace(/\/$/, ''))
        response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(payload))
      })
    })
    try {
      await new Promise((resolve) => translationServer.listen(0, '127.0.0.1', resolve))
      const translationURL = `http://127.0.0.1:${translationServer.address().port}`
      let previous = 'deepl'
      for (const name of ['deepl', 'google', 'amazon', 'molecule', 'madlad']) {
        if (name !== previous)
          await run([
            'swap',
            `@molecule/api-ai-translation-${name}`,
            '--replace',
            `@molecule/api-ai-translation-${previous}`,
            '--no-interactive',
          ])
        previous = name
        await execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio',
              'from app import app',
              'from molecule_api.ai_translation import AITranslation',
              'async def verify_translation():',
              '    async with app.router.lifespan_context(app):',
              '        service = AITranslation(app.state.bonds)',
              `        assert service.require_provider().name == ${JSON.stringify(name)}`,
              '        translated = await service.translate({"text": "Hello {{count}}", "targetLang": "de", "sourceLang": "en", "protect": ["{{count}}"]})',
              '        assert translated["translations"][0]["text"] == "DE Hello {{count}}"',
              'asyncio.run(verify_translation())',
            ].join('\n'),
          ],
          {
            cwd: project,
            env: {
              DATABASE_URL: url,
              DEEPL_BASE_URL: translationURL,
              DEEPL_API_KEY: translationKey,
              GOOGLE_TRANSLATE_BASE_URL: translationURL,
              GOOGLE_TRANSLATE_API_KEY: translationKey,
              AWS_TRANSLATE_ENDPOINT: `${translationURL}/amazon`,
              AWS_ACCESS_KEY_ID: translateAwsAccess,
              AWS_SECRET_ACCESS_KEY: randomUUID(),
              AWS_SESSION_TOKEN: '',
              AWS_EC2_METADATA_DISABLED: 'true',
              MOLECULE_SERVICES_URL: translationURL,
              MOLECULE_API_KEY: translationKey,
              MADLAD_BASE_URL: `${translationURL}/madlad`,
              MADLAD_API_KEY: translationKey,
              MOLECULE_ACTIVITY_URL: '',
            },
          },
        )
      }
      assert.deepEqual(translationCalls, [
        '/v2/translate',
        '/language/translate/v2',
        '/amazon',
        '/translation/translate',
        '/madlad/languages',
        '/madlad/translate',
      ])
      console.log(
        'The generated Python API verified five translation provider swaps and protected placeholders.',
      )
    } finally {
      await new Promise((resolve) => translationServer.close(resolve))
    }

    await run(['add', '@molecule/api-ai-local', '--inject'])
    await run([
      'swap',
      '@molecule/api-ai-translation-llm',
      '--replace',
      '@molecule/api-ai-translation-madlad',
      '--no-interactive',
    ])
    const modelKey = randomUUID()
    const aiCalls = []
    const aiServer = createHttpServer((request, response) => {
      let body = ''
      request.setEncoding('utf8')
      request.on('data', (chunk) => (body += chunk))
      request.on('end', () => {
        if (
          request.method !== 'POST' ||
          request.headers.authorization !== `Bearer ${modelKey}` ||
          !request.headers['x-mol-request-id']
        ) {
          response.writeHead(401).end()
          return
        }
        const data = JSON.parse(body)
        const hosted = request.url === '/v1/responses'
        const messages = hosted ? data.input : data.messages
        if ((!hosted && request.url !== '/v1/chat/completions') || !Array.isArray(messages)) {
          response.writeHead(404).end()
          return
        }
        const prompt = messages.at(-1).content
        const translated = typeof prompt === 'string' && prompt.includes('⟦0⟧')
        aiCalls.push([request.url, translated])
        const resolved = translated
          ? JSON.stringify({ translations: ['Hallo ⟦0⟧'] })
          : 'Model fixture'
        if (!data.stream) {
          const result = hosted
            ? {
                id: 'hosted-result',
                output: [{ type: 'message', content: [{ type: 'output_text', text: resolved }] }],
                usage: { input_tokens: 5, output_tokens: 2 },
              }
            : {
                id: 'local-result',
                choices: [{ message: { content: resolved } }],
                usage: { prompt_tokens: 5, completion_tokens: 2 },
              }
          response
            .writeHead(200, { 'Content-Type': 'application/json' })
            .end(JSON.stringify(result))
          return
        }
        const events = hosted
          ? [
              { type: 'response.output_text.delta', delta: resolved },
              {
                type: 'response.completed',
                response: { id: 'hosted-stream', usage: { input_tokens: 5, output_tokens: 2 } },
              },
            ]
          : [
              {
                choices: [{ delta: { content: resolved }, finish_reason: 'stop' }],
                usage: { prompt_tokens: 5, completion_tokens: 2 },
              },
            ]
        response.writeHead(200, { 'Content-Type': 'text/event-stream' })
        response.end(
          events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('') + 'data: [DONE]\n\n',
        )
      })
    })
    try {
      await new Promise((resolve) => aiServer.listen(0, '127.0.0.1', resolve))
      const aiURL = `http://127.0.0.1:${aiServer.address().port}`
      for (const name of ['local', 'openai']) {
        if (name === 'openai')
          await run([
            'swap',
            '@molecule/api-ai-openai',
            '--replace',
            '@molecule/api-ai-local',
            '--no-interactive',
          ])
        await execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio',
              'from app import app',
              'from molecule_api.ai import AI',
              'from molecule_api.ai_translation import AITranslation',
              'async def verify_models():',
              '    async with app.router.lifespan_context(app):',
              '        provider = AI(app.state.bonds).require_provider()',
              `        assert provider.name == ${JSON.stringify(name)}`,
              '        events = [event async for event in provider.chat({"messages": [{"role": "user", "content": "Example"}], "stream": False})]',
              '        assert events[0]["content"] == "Model fixture" and events[-1]["usage"]["outputTokens"] == 2',
              '        translated = await AITranslation(app.state.bonds).translate({"text": "Hello {{name}}", "targetLang": "de", "protect": ["{{name}}"]})',
              '        assert translated["translations"][0]["text"] == "Hallo {{name}}"',
              'asyncio.run(verify_models())',
            ].join('\n'),
          ],
          {
            cwd: project,
            env: {
              DATABASE_URL: url,
              LOCAL_AI_BASE_URL: `${aiURL}/v1`,
              LOCAL_AI_API_KEY: modelKey,
              OPENAI_BASE_URL: aiURL,
              OPENAI_API_KEY: modelKey,
              OPENAI_API_MODE: 'responses',
              MOLECULE_ACTIVITY_URL: '',
            },
          },
        )
      }
      assert.deepEqual(aiCalls, [
        ['/v1/chat/completions', false],
        ['/v1/chat/completions', true],
        ['/v1/responses', false],
        ['/v1/responses', true],
      ])
      console.log(
        'The generated Python API verified local and OpenAI model swaps and language-model translation.',
      )
    } finally {
      await new Promise((resolve) => aiServer.close(resolve))
    }

    const hostedModels = [
      ['xai', 'XAI'],
      ['alibaba', 'DASHSCOPE'],
      ['minimax', 'MINIMAX'],
      ['zhipu', 'ZHIPU'],
      ['moonshot', 'MOONSHOT'],
      ['deepseek', 'DEEPSEEK'],
      ['google', 'GOOGLE_AI'],
      ['anthropic', 'ANTHROPIC'],
    ]
    for (const [name] of hostedModels) await run(['add', `@molecule/api-ai-${name}`, '--inject'])
    const vendorModelKey = randomUUID()
    const vendorModelCalls = []
    const vendorModelServer = createHttpServer((request, response) => {
      let body = ''
      request.setEncoding('utf8')
      request.on('data', (chunk) => (body += chunk))
      request.on('end', () => {
        const name = request.url.split('/')[1]
        const data = JSON.parse(body)
        if (name === 'google' || name === 'anthropic') {
          const google = name === 'google'
          const nativePath = google
            ? '/google/models/parity-chat:generateContent'
            : '/anthropic/v1/messages'
          if (
            request.url !== nativePath ||
            request.headers[google ? 'x-goog-api-key' : 'x-api-key'] !== vendorModelKey ||
            (google ? data.generationConfig?.maxOutputTokens : data.max_tokens) !== 20
          ) {
            response.writeHead(422).end()
            return
          }
          vendorModelCalls.push(name)
          const packet = google
            ? {
                candidates: [
                  { content: { parts: [{ text: 'Model google' }] }, finishReason: 'STOP' },
                ],
                usageMetadata: { promptTokenCount: 6, candidatesTokenCount: 2 },
              }
            : {
                id: 'fixture-anthropic',
                content: [{ type: 'text', text: 'Model anthropic' }],
                stop_reason: 'end_turn',
                usage: { input_tokens: 6, output_tokens: 2 },
              }
          response
            .writeHead(200, { 'Content-Type': 'application/json' })
            .end(JSON.stringify(packet))
          return
        }
        const path = name === 'zhipu' ? 'v4' : 'v1'
        if (
          !hostedModels.some(([provider]) => provider === name) ||
          request.url !== `/${name}/${path}/chat/completions` ||
          request.headers.authorization !== `Bearer ${vendorModelKey}`
        ) {
          response.writeHead(400).end()
          return
        }
        if (
          data.model !== 'parity-chat' ||
          data[name === 'deepseek' ? 'max_tokens' : 'max_completion_tokens'] !== 20
        ) {
          response.writeHead(422).end()
          return
        }
        vendorModelCalls.push(name)
        const packet = {
          id: `fixture-${name}`,
          choices: [{ message: { content: `Model ${name}` }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 6, completion_tokens: 2 },
        }
        response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(packet))
      })
    })
    try {
      await new Promise((resolve) => vendorModelServer.listen(0, '127.0.0.1', resolve))
      const vendorModelURL = `http://127.0.0.1:${vendorModelServer.address().port}`
      const env = { DATABASE_URL: url, MOLECULE_ACTIVITY_URL: '' }
      for (const [name, prefix] of hostedModels) {
        env[`${prefix}_BASE_URL`] = `${vendorModelURL}/${name}`
        env[`${prefix}_API_KEY`] = vendorModelKey
      }
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.ai import AI',
            'async def verify_vendors():',
            '    async with app.router.lifespan_context(app):',
            '        models = AI(app.state.bonds)',
            '        assert models.get_provider() is None',
            `        names = ${JSON.stringify(hostedModels.map(([name]) => name))}`,
            '        assert set(names + ["openai"]) == set(models.get_all_providers())',
            '        for name in names:',
            '            selected = models.get_provider_by_name(name)',
            '            events = [event async for event in selected.chat({"messages": [{"role": "user", "content": "Fixture"}], "model": "parity-chat", "maxTokens": 20, "stream": False})]',
            '            assert events[-1]["type"] == "done", f"{name} did not complete"',
            '            assert events[0]["content"] == "Model " + name and events[-1]["usage"]["inputTokens"] == 6',
            'asyncio.run(verify_vendors())',
          ].join('\n'),
        ],
        { cwd: project, env },
      )
      assert.deepEqual(
        vendorModelCalls,
        hostedModels.map(([name]) => name),
      )
      console.log('The generated Python API verified eight additional named chat providers.')
    } finally {
      await new Promise((resolve) => vendorModelServer.close(resolve))
    }

    const vectorMemory = '@molecule/api-ai-vector-store-memory'
    const vectorPostgres = '@molecule/api-ai-vector-store-pgvector'
    const vectorChroma = '@molecule/api-ai-vector-store-chroma'
    const vectorPinecone = '@molecule/api-ai-vector-store-pinecone'
    await run(['add', vectorMemory, '--inject'])
    const scenarios = [['memory', vectorMemory, {}]]
    if (process.env.MOLECULE_TEST_PGVECTOR_URL) {
      scenarios.push([
        'pgvector',
        vectorPostgres,
        { PGVECTOR_DATABASE_URL: process.env.MOLECULE_TEST_PGVECTOR_URL },
      ])
    }
    if (process.env.MOLECULE_TEST_CHROMA_URL) {
      scenarios.push([
        'chroma',
        vectorChroma,
        { CHROMA_BASE_URL: process.env.MOLECULE_TEST_CHROMA_URL, CHROMA_API_KEY: '' },
      ])
    }
    let activeVector = vectorMemory
    for (const [name, entry, providerEnv] of scenarios) {
      const env = { DATABASE_URL: url, MOLECULE_ACTIVITY_URL: '', ...providerEnv }
      if (entry !== activeVector) {
        await run(['swap', entry, '--replace', activeVector, '--no-interactive'])
        activeVector = entry
      }
      if (name === 'pgvector') {
        await run(['check', '--steps', 'typecheck,lint,build,unit'], project, {
          ...env,
        })
      }
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from uuid import uuid4',
            'from app import app',
            'from molecule_api.ai_vector_store import AIVectorStore',
            'async def verify_vectors():',
            '    async with app.router.lifespan_context(app):',
            '        provider = AIVectorStore(app.state.bonds).require_provider()',
            `        assert provider.name == ${JSON.stringify(name)}`,
            '        name = "py-cli-vectors-" + uuid4().hex',
            '        await provider.create_collection({"name": name, "dimension": 2})',
            '        try:',
            '            await provider.upsert({"collection": name, "records": [{"id": "document", "embedding": [1, 0], "metadata": {"category": "article"}}]})',
            '            matches = await provider.query({"collection": name, "embedding": [1, 0], "filter": [{"field": "category", "operator": "eq", "value": "article"}]})',
            '            assert len(matches) == 1 and matches[0]["record"]["id"] == "document" and matches[0]["score"] == 1',
            '        finally:',
            '            await provider.delete_collection(name)',
            'asyncio.run(verify_vectors())',
          ].join('\n'),
        ],
        {
          cwd: project,
          env,
        },
      )
    }
    console.log(
      `The generated Python API verified vector collections on ${scenarios.map(([name]) => name).join(' and ')}.`,
    )

    await run(['swap', vectorPinecone, '--replace', activeVector, '--no-interactive'])
    const pineconeKey = randomUUID()
    let pineconeRequests = 0
    const pineconeServer = createHttpServer((request, response) => {
      if (
        request.method !== 'GET' ||
        request.url !== '/indexes' ||
        request.headers['api-key'] !== pineconeKey ||
        request.headers['x-pinecone-api-version'] !== '2026-04'
      ) {
        response.writeHead(400).end()
        return
      }
      pineconeRequests += 1
      response
        .writeHead(200, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ indexes: [{ name: 'mol-parity' }] }))
    })
    try {
      await new Promise((resolve) => pineconeServer.listen(0, '127.0.0.1', resolve))
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.ai_vector_store import AIVectorStore',
            'async def verify_pinecone():',
            '    async with app.router.lifespan_context(app):',
            '        provider = AIVectorStore(app.state.bonds).require_provider()',
            '        assert provider.name == "pinecone" and await provider.list_collections() == ["parity"]',
            'asyncio.run(verify_pinecone())',
          ].join('\n'),
        ],
        {
          cwd: project,
          env: {
            DATABASE_URL: url,
            MOLECULE_ACTIVITY_URL: '',
            PINECONE_BASE_URL: `http://127.0.0.1:${pineconeServer.address().port}`,
            PINECONE_API_KEY: pineconeKey,
          },
        },
      )
      assert.equal(pineconeRequests, 1)
      console.log('The generated Python API verified the Pinecone vector-store swap.')
    } finally {
      await new Promise((resolve) => pineconeServer.close(resolve))
    }

    const embeddingPaths = new Map([
      ['openai', '/v1/embeddings'],
      ['gemini', '/v1beta/models/gemini-embedding-2:batchEmbedContents'],
      ['molecule', '/api/v1/services/embeddings/embed'],
    ])
    const embeddingKey = randomUUID()
    const embeddingCalls = []
    const ragEmbeddingCalls = []
    const ragEmbeddingInputs = [
      'Fixture contains the answer.',
      'Fixture',
      'Fixture excerpt',
      'Fixture',
    ]
    let verifyRagEmbeddings = false
    const structuredCalls = []
    const imageCalls = []
    const imagePaths = new Map([
      ['openai', '/image/openai/v1/images/generations'],
      ['molecule', '/image/molecule/image-generation/generate'],
      ['stability', '/image/stability/v2beta/stable-image/generate/sd3'],
      ['minimax', '/image/minimax/v1/images/generations'],
      ['vllm-omni', '/image/omni/v1/images/generations'],
    ])
    let ragCalls = 0
    const structuredReplies = [
      ['extraction', 'extracting structured data', { data: { total: 12 } }],
      ['email', 'drafting an email', { subject: 'Fixture reply', body: 'Draft only' }],
      [
        'quiz',
        'Generate a quiz',
        { questions: [{ id: 'q1', type: 'short_answer', prompt: 'Question?', answer: 'Answer' }] },
      ],
      [
        'grade',
        'Grade these student responses',
        [{ question_id: 'q1', submitted: 'Answer', correct: true, score: 1 }],
      ],
      [
        'moderation',
        'content moderation classifier',
        { scores: { spam: 0.99 }, reasoning: 'Fixture verdict' },
      ],
    ]
    const embeddingServer = createHttpServer((request, response) => {
      let body = ''
      request.setEncoding('utf8')
      request.on('data', (chunk) => (body += chunk))
      request.on('end', () => {
        if (request.url.startsWith('/image/')) {
          const name = [...imagePaths].find(([, path]) => request.url === path)?.[0]
          const prompt = 'Fixture scene, studio lighting'
          const matches =
            name === 'stability'
              ? request.headers['content-type']?.includes('multipart/form-data') &&
                body.includes(prompt)
              : JSON.parse(body).prompt === prompt
          if (
            !name ||
            request.method !== 'POST' ||
            request.headers.authorization !== `Bearer ${embeddingKey}` ||
            !matches
          ) {
            response.writeHead(422).end()
            return
          }
          imageCalls.push(name)
          const payload =
            name === 'molecule'
              ? { images: [{ base64: 'cG5n' }], model: 'gpt-image-1.5' }
              : name === 'stability'
                ? { image: 'cG5n', seed: 2 }
                : { data: [{ b64_json: 'cG5n' }] }
          response
            .writeHead(200, { 'Content-Type': 'application/json' })
            .end(JSON.stringify(payload))
          return
        }
        if (request.url === '/v1/chat/completions') {
          const chat = JSON.parse(body)
          if (request.headers.authorization !== `Bearer ${embeddingKey}`) {
            response.writeHead(401).end()
            return
          }
          const prompt = chat.messages.find((message) => message.role === 'user')?.content
          const structured = structuredReplies.find(
            ([, marker]) => typeof prompt === 'string' && prompt.includes(marker),
          )
          if (structured && chat.stream) {
            structuredCalls.push(structured[0])
            const packet = {
              choices: [{ index: 0, delta: { content: JSON.stringify(structured[2]) } }],
            }
            const completion = { choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }
            response
              .writeHead(200, { 'Content-Type': 'text/event-stream' })
              .end(
                `data: ${JSON.stringify(packet)}\n\ndata: ${JSON.stringify(completion)}\n\ndata: [DONE]\n\n`,
              )
            return
          }
          if (
            (chat.stream !== undefined && chat.stream !== false) ||
            typeof prompt !== 'string' ||
            !prompt.includes('[1] Fixture')
          ) {
            response.writeHead(422).end()
            return
          }
          ragCalls += 1
          response.writeHead(200, { 'Content-Type': 'application/json' }).end(
            JSON.stringify({
              choices: [{ message: { content: 'See source [1].' }, finish_reason: 'stop' }],
              usage: { prompt_tokens: 12, completion_tokens: 4 },
            }),
          )
          return
        }
        const name = [...embeddingPaths].find(([, path]) => request.url === path)?.[0]
        const auth =
          name === 'gemini' ? request.headers['x-goog-api-key'] : request.headers.authorization
        const expected = name === 'gemini' ? embeddingKey : `Bearer ${embeddingKey}`
        if (!name || request.method !== 'POST' || auth !== expected) {
          response.writeHead(400).end()
          return
        }
        const data = JSON.parse(body)
        const input =
          name === 'gemini' ? data.requests?.[0]?.content?.parts?.[0]?.text : data.input?.[0]
        const isRagEmbedding = name === 'openai' && verifyRagEmbeddings
        const expectedInput = isRagEmbedding
          ? ragEmbeddingInputs[ragEmbeddingCalls.length]
          : name === 'gemini'
            ? 'task: search result | query: Fixture'
            : 'Fixture'
        if (typeof expectedInput !== 'string' || input !== expectedInput) {
          response.writeHead(422).end()
          return
        }
        if (isRagEmbedding) ragEmbeddingCalls.push(input)
        else embeddingCalls.push(name)
        const responses = {
          openai: {
            data: [{ index: 0, embedding: [1, 0] }],
            model: 'fixture',
            usage: { prompt_tokens: 3, total_tokens: 3 },
          },
          gemini: { embeddings: [{ values: [1, 0] }], usageMetadata: { promptTokenCount: 3 } },
          molecule: {
            embeddings: [[1, 0]],
            model: 'fixture',
            usage: { promptTokens: 3, totalTokens: 3 },
          },
        }
        response
          .writeHead(200, { 'Content-Type': 'application/json' })
          .end(JSON.stringify(responses[name]))
      })
    })
    try {
      await new Promise((resolve) => embeddingServer.listen(0, '127.0.0.1', resolve))
      const embeddingURL = `http://127.0.0.1:${embeddingServer.address().port}`
      let activeEmbedding
      for (const name of embeddingPaths.keys()) {
        const entry = `@molecule/api-ai-embeddings-${name}`
        await run(
          activeEmbedding
            ? ['swap', entry, '--replace', activeEmbedding, '--no-interactive']
            : ['add', entry, '--inject'],
        )
        activeEmbedding = entry
        await execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio',
              'from app import app',
              'from molecule_api.ai_embeddings import AIEmbeddings',
              'async def verify_embeddings():',
              '    async with app.router.lifespan_context(app):',
              '        provider = AIEmbeddings(app.state.bonds).require_provider()',
              `        assert provider.name == ${JSON.stringify(name)}`,
              '        result = await provider.embed({"input": "Fixture", "inputType": "query"})',
              '        assert result["embeddings"] == [[1, 0]] and result["usage"]["promptTokens"] == 3',
              'asyncio.run(verify_embeddings())',
            ].join('\n'),
          ],
          {
            cwd: project,
            env: {
              DATABASE_URL: url,
              MOLECULE_ACTIVITY_URL: '',
              OPENAI_API_KEY: embeddingKey,
              OPENAI_BASE_URL: embeddingURL,
              GOOGLE_AI_API_KEY: embeddingKey,
              GOOGLE_AI_BASE_URL: `${embeddingURL}/v1beta`,
              MOLECULE_API_KEY: embeddingKey,
              MOLECULE_SERVICES_URL: `${embeddingURL}/api/v1/services`,
            },
          },
        )
      }
      assert.deepEqual(embeddingCalls, [...embeddingPaths.keys()])
      console.log(
        'The generated Python API verified OpenAI, Gemini, and Molecule embeddings swaps.',
      )
      const embeddingLocal = '@molecule/api-ai-embeddings-local'
      const embeddingOpenai = '@molecule/api-ai-embeddings-openai'
      const bgePath = process.env.MOLECULE_TEST_BGE_MODEL_PATH ?? ''
      const gemmaPath = process.env.MOLECULE_TEST_EMBEDDINGGEMMA_MODEL_PATH ?? ''
      const gemmaMedia =
        gemmaPath &&
        (
          await Promise.all(
            ['vision', 'audio'].flatMap((encoder) =>
              ['.onnx', '.onnx_data'].map((extension) =>
                stat(join(gemmaPath, 'onnx', `${encoder}_encoder_quantized${extension}`)).catch(
                  () => null,
                ),
              ),
            ),
          )
        ).every((file) => file?.isFile())
      for (const [name, modelPath, width, variable] of [
        ['local', bgePath, 384, 'MOL_EMBEDDINGS_LOCAL_MODEL_PATH'],
        ['embeddinggemma', gemmaPath, 768, 'MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODEL_PATH'],
      ]) {
        const entry = `@molecule/api-ai-embeddings-${name}`
        const medium = name === 'embeddinggemma' && gemmaMedia
        await run(['swap', entry, '--replace', activeEmbedding, '--no-interactive'])
        activeEmbedding = entry
        await execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio',
              ...(medium ? ['import wave', 'from io import BytesIO', 'from PIL import Image'] : []),
              'from app import app',
              'from molecule_api.ai_embeddings import AIEmbeddings',
              'async def verify_local():',
              '    async with app.router.lifespan_context(app):',
              '        provider = AIEmbeddings(app.state.bonds).require_provider()',
              `        assert provider.name == ${JSON.stringify(name)}`,
              '        assert (await provider.embed({"input": []}))["embeddings"] == []',
              ...(modelPath
                ? [`        assert len(await provider.embed_query("Fixture")) == ${width}`]
                : []),
              ...(medium
                ? [
                    '        picture = BytesIO()',
                    '        Image.new("RGB", (48, 96), (20, 30, 40)).save(picture, format="PNG")',
                    '        waveform = BytesIO()',
                    '        with wave.open(waveform, "wb") as wav:',
                    '            wav.setparams((1, 2, 16000, 0, "NONE", ""))',
                    '            wav.writeframes(bytes([1, 0]) * 3200)',
                    '        result = await provider.embed_content({"inputs": [{"text": "Test fixture", "image": picture.getvalue(), "audio": waveform.getvalue()}], "dimensions": 128})',
                    '        assert len(result["embeddings"][0]) == 128',
                  ]
                : []),
              'asyncio.run(verify_local())',
            ].join('\n'),
          ],
          {
            cwd: project,
            env: {
              DATABASE_URL: url,
              MOLECULE_ACTIVITY_URL: '',
              [variable]: modelPath,
              ...(medium ? { MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODALITIES: 'text,image,audio' } : {}),
              HF_HUB_OFFLINE: '1',
            },
          },
        )
      }
      console.log('The generated Python API verified BGE and EmbeddingGemma provider swaps.')

      await run([
        'swap',
        bgePath ? embeddingLocal : embeddingOpenai,
        '--replace',
        activeEmbedding,
        '--no-interactive',
      ])
      const pgvectorURL = process.env.MOLECULE_TEST_PGVECTOR_URL ?? ''
      await run([
        'swap',
        pgvectorURL ? vectorPostgres : vectorMemory,
        '--replace',
        vectorPinecone,
        '--no-interactive',
      ])
      await run(['add', '@molecule/api-ai-rag-llm', '--inject'])
      await run(['add', '@molecule/api-ai-rag-qa', '--inject'])
      verifyRagEmbeddings = !bgePath
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from uuid import uuid4',
            'from app import app',
            'from molecule_api.ai_rag import AIRag',
            'from molecule_api.ai_vector_store import AIVectorStore',
            'from molecule_api.rag_qa import RagQA',
            'async def verify_rag():',
            '    async with app.router.lifespan_context(app):',
            '        bonds = app.state.bonds',
            '        rag = AIRag(bonds).require_provider()',
            '        collection = "cli_rag_" + uuid4().hex',
            '        indexed = await rag.ingest({"collection": collection, "documents": [{"id": "source", "text": "Fixture contains the answer."}]})',
            '        assert indexed["indexed"] == 1',
            '        try:',
            '            result = await rag.query({"collection": collection, "query": "Fixture", "provider": "openai"})',
            '            assert result["answer"] == "See source [1]." and result["sources"][0]["id"] == "source"',
            '            await rag.remove({"collection": collection, "ids": ["source"]})',
            '            qa = RagQA(bonds)',
            '            assert await qa.index_document({"collection": collection, "documentId": "article", "text": "Fixture excerpt"}) == ["article::0"]',
            '            assert (await qa.retrieve({"collection": collection, "query": "Fixture"}))[0]["text"] == "Fixture excerpt"',
            '        finally:',
            '            await AIVectorStore(bonds).require_provider().delete_collection(collection)',
            'asyncio.run(verify_rag())',
          ].join('\n'),
        ],
        {
          cwd: project,
          env: {
            DATABASE_URL: url,
            PGVECTOR_DATABASE_URL: pgvectorURL,
            MOLECULE_ACTIVITY_URL: '',
            MOL_EMBEDDINGS_LOCAL_MODEL_PATH: bgePath,
            HF_HUB_OFFLINE: '1',
            OPENAI_API_KEY: embeddingKey,
            OPENAI_BASE_URL: embeddingURL,
            OPENAI_API_MODE: 'chat-completions',
          },
        },
      )
      assert.equal(ragCalls, 1)
      assert.deepEqual(ragEmbeddingCalls, bgePath ? [] : ragEmbeddingInputs)
      verifyRagEmbeddings = false
      console.log(
        'The generated Python API verified grounded retrieval, answers and chunk indexing.',
      )
      for (const id of [
        'document-extraction',
        'email-composer',
        'quiz-generation',
        'moderation-pipeline',
      ]) {
        await run(['add', `@molecule/api-ai-${id}`, '--inject'])
      }
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from uuid import uuid4',
            'from app import app',
            'from molecule_api.ai import AI',
            'from molecule_api.database import DataStore',
            'from molecule_api.document_extraction import DocumentExtraction',
            'from molecule_api.email_composer import EmailComposer',
            'from molecule_api.quiz_generation import QuizGeneration',
            'async def verify_structured_models():',
            '    async with app.router.lifespan_context(app):',
            '        bonds = app.state.bonds',
            '        models = AI(bonds)',
            '        models.set_provider(models.get_provider_by_name("openai"))',
            '        extracted = await DocumentExtraction(bonds).extract_fields({"text": "Fixture invoice", "fields": [{"name": "total", "type": "number", "description": "total"}]})',
            '        assert extracted["data"] == {"total": 12}',
            '        draft = await EmailComposer(bonds).compose_email({"brief": "Fixture reply"})',
            '        assert draft == {"subject": "Fixture reply", "body": "Draft only"}',
            '        quiz = QuizGeneration(bonds)',
            '        questions = await quiz.generate_quiz({"source": "Fixture", "questionCount": 1})',
            '        graded = await quiz.grade_responses({"quiz": questions, "responses": [{"question_id": "q1", "submitted": "Answer"}]})',
            '        assert graded["percentage"] == 100',
            '        moderation = bonds.require("ai-moderation-pipeline")',
            '        reference = "cli-" + uuid4().hex',
            '        decision = await moderation.moderate({"content": "Fixture moderation", "resource": {"type": "parity", "id": reference}})',
            '        store = DataStore(bonds.require("database"))',
            '        assert decision["action"] == "flag" and await store.count("moderation_audit_log", resource_id=reference) == 1',
            '        await store.delete("moderation_audit_log", resource_id=reference)',
            'asyncio.run(verify_structured_models())',
          ].join('\n'),
        ],
        {
          cwd: project,
          env: {
            DATABASE_URL: url,
            MOLECULE_ACTIVITY_URL: '',
            OPENAI_API_KEY: embeddingKey,
            OPENAI_BASE_URL: embeddingURL,
            OPENAI_API_MODE: 'chat-completions',
          },
        },
      )
      assert.deepEqual(
        structuredCalls,
        structuredReplies.map(([name]) => name),
      )
      console.log(
        'The generated Python API verified extraction, drafting, grading and moderation audits.',
      )
      await run(['add', '@molecule/api-ai-image-generation-pipeline', '--inject'])
      let activeImage
      for (const name of imagePaths.keys()) {
        const entry = `@molecule/api-ai-image-generation-${name}`
        await run(
          activeImage
            ? ['swap', entry, '--replace', activeImage, '--no-interactive']
            : ['add', entry, '--inject'],
        )
        activeImage = entry
        await execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio',
              'from app import app',
              'from molecule_api.ai_image_generation import AIImageGeneration',
              'from molecule_api.image_generation_pipeline import ImageGenerationPipeline',
              'async def verify_images():',
              '    async with app.router.lifespan_context(app):',
              '        bonds = app.state.bonds',
              `        assert AIImageGeneration(bonds).require_provider().name == ${JSON.stringify(name)}`,
              '        result = await ImageGenerationPipeline(bonds).run_image_generation({"prompt": "Fixture scene", "stylePromptModifier": "studio lighting"})',
              '        assert result["status"] == "succeeded" and result["imageUrl"] == "data:image/png;base64,cG5n"',
              'asyncio.run(verify_images())',
            ].join('\n'),
          ],
          {
            cwd: project,
            env: {
              DATABASE_URL: url,
              MOLECULE_ACTIVITY_URL: '',
              OPENAI_BASE_URL: `${embeddingURL}/image/openai`,
              OPENAI_API_KEY: embeddingKey,
              MOLECULE_SERVICES_URL: `${embeddingURL}/image/molecule`,
              MOLECULE_API_KEY: embeddingKey,
              STABILITY_BASE_URL: `${embeddingURL}/image/stability`,
              STABILITY_API_KEY: embeddingKey,
              MINIMAX_BASE_URL: `${embeddingURL}/image/minimax`,
              MINIMAX_API_KEY: embeddingKey,
              VLLM_OMNI_BASE_URL: `${embeddingURL}/image/omni`,
              VLLM_OMNI_API_KEY: embeddingKey,
            },
          },
        )
      }
      assert.deepEqual(imageCalls, [...imagePaths.keys()])
      console.log('The generated Python API verified five image-generation provider swaps.')
    } finally {
      await new Promise((resolve) => embeddingServer.close(resolve))
    }

    await run([
      'add',
      '@molecule/api-ai-classification-llm',
      '@molecule/api-ai-summarization-llm',
      '@molecule/api-ai-workflow-engine',
      '@molecule/api-reputation',
      '@molecule/api-resource-activity-feed',
      '@molecule/api-resource-ai-conversation',
      '@molecule/api-resource-ai-models',
      '@molecule/api-resource-forum-thread',
      '@molecule/api-resource-journal-entry',
      '@molecule/api-resource-message',
      '@molecule/api-resource-share',
      '@molecule/api-resource-status-page',
      '@molecule/api-resource-subscriber',
      '@molecule/api-resource-tag',
      '@molecule/api-resource-template',
      '@molecule/api-resource-thread',
      '@molecule/api-resource-version-history',
      '@molecule/api-resource-wiki-page',
      '@molecule/api-resource-workspace',
      '@molecule/api-streak',
      '@molecule/api-trash',
      '--inject',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        `
from uuid import uuid4
from fastapi.testclient import TestClient
from app import app
from molecule_api.ai import AI
from molecule_api.ai_text_tasks import AIClassification, AISummarization
from molecule_api.resources.access import OwnershipResolvers
from molecule_api.resources.reputation import Reputation
from molecule_api.resources.shares import ShareRoutes, Shares
from molecule_api.resources.trash import RestoreCallbacks
from molecule_api.resources.wiki_pages import WikiPages
from molecule_api.workflow_engine import create_workflow_engine

bonds = app.state.bonds
share_owners = bonds.require("share-ownership", as_type=OwnershipResolvers)
share_routes = ShareRoutes(bonds.require("share", as_type=Shares), app.state.sessions, share_owners, bonds.get("rate-limit"))
app.include_router(share_routes.router(allow_mutations=True), prefix="/managed")
with TestClient(app) as client:
    parent = str(uuid4())
    suffix = uuid4().hex[:12]
    account = client.post("/api/users", json={"username": "editor-" + suffix, "password": "valid-password"})
    assert account.status_code == 201, (account.status_code, account.json().get("errorKey"))
    token = account.json()["accessToken"]
    provider = app.state.sessions.tokens
    claims = provider.verify(token)
    owner_id = claims["userId"]
    owner = {"Authorization": "Bearer " + token}
    grants = ["tag:manage", "status:manage", "subscriber:manage"]
    admin = {"Authorization": "Bearer " + provider.sign({**claims, "permissions": grants}, 60)}
    client.cookies.clear()

    for kind in ("tag", "version-history", "share"):
        owners = bonds.require(kind + "-ownership", as_type=OwnershipResolvers)
        owners.register("article", lambda context: (context.user_id, context.resource_id) == (owner_id, parent))
    tag = client.post("/api/tags", headers=admin, json={"name": "Release " + suffix})
    assert tag.status_code == 201
    tag_id = tag.json()["id"]
    assert client.post(f"/api/article/{parent}/tags", headers=owner, json={"tagId": tag_id}).status_code == 201
    assert client.get(f"/api/tags/{tag.json()['slug']}/resources").json()["resources"][0]["resourceId"] == parent

    template = client.post("/api/resource-templates", headers=owner, json={
        "resourceType": "article", "name": "Release", "slug": suffix,
        "snapshot": {"title": "{{name}}"}, "variables": [{"name": "name", "required": True}],
    })
    assert template.status_code == 201
    detail = "/api/resource-templates/" + template.json()["id"]
    payload = client.post(detail + "/instantiate", headers=owner, json={"variables": {"name": "Published"}})
    assert payload.json()["payload"] == {"title": "Published"}

    history = f"/api/article/{parent}/versions"
    created = client.post(history, headers=owner, json={"snapshot": payload.json()["payload"]})
    assert created.status_code == 201
    changed = client.post(history, headers=owner, json={"snapshot": {"title": "Updated"}})
    assert changed.status_code == 201
    assert changed.json()["changes"] == {"title": {"before": "Published", "after": "Updated"}}
    restored = client.post("/api/versions/" + created.json()["id"] + "/restore", headers=owner)
    assert restored.status_code == 201 and restored.json()["version"] == 3
    assert restored.json()["snapshot"] == {"title": "Published"}

    engine = create_workflow_engine({
        "triggers": {"restore": lambda _: {"data": restored.json()}},
        "actions": {"capture": lambda data: data["title"]},
    }, bonds=bonds)
    result = client.portal.call(engine.execute, {
        "trigger": "restore",
        "steps": [
            {"type": "condition", "expression": "$.data.version === 3"},
            {"type": "action", "action": "capture", "params": {"title": "\${$.data.snapshot.title}"}, "output": "result"},
        ],
    })
    assert result["ok"] and result["context"]["result"] == "Published"

    restore_calls = []
    async def recover(snapshot, item):
        restore_calls.append((snapshot, item["resourceId"]))
    bonds.require("trash-restore", as_type=RestoreCallbacks).register("article", recover)
    capture = client.post(f"/api/article/{parent}/trash", headers=owner, json={"snapshot": restored.json()["snapshot"]})
    assert capture.status_code == 201
    trash_path = "/api/trash/" + capture.json()["id"]
    recovered = client.post(trash_path + "/restore", headers=owner)
    assert recovered.status_code == 200 and restore_calls == [({"title": "Published"}, parent)]
    assert client.post(trash_path + "/purge", headers=owner).status_code == 200

    activity = client.post("/api/activities", headers=owner, json={
        "resourceType": "article", "resourceId": parent, "action": "restore",
    })
    assert activity.status_code == 201
    timeline = client.get(f"/api/activities/article/{parent}", headers=owner).json()
    assert timeline["data"][0]["actorId"] == owner_id and timeline["total"] == 1
    assert client.post("/api/activities/seen", headers=owner, json={"upToId": activity.json()["id"]}).status_code == 204
    progress = client.post("/api/streaks/restore", headers=owner).json()["state"]
    assert progress["current_streak"] == 1
    assert client.post("/api/streaks/restore/freeze", headers=owner).json()["freezeConsumed"] is False

    reputation = bonds.require("reputation", as_type=Reputation)
    client.portal.call(reputation.record_event, owner_id, "restore", 125)
    client.portal.call(reputation.award_badge, owner_id, "archivist")
    assert client.get(f"/api/users/{owner_id}/reputation").json()["level"] == 1
    assert client.get(f"/api/users/{owner_id}/badges").json()[0]["kind"] == "archivist"

    monitored = client.post("/api/status/services", headers=admin, json={"name": suffix, "url": "https://status.example.test/probe"})
    assert monitored.status_code == 201
    service_id = monitored.json()["props"]["id"]
    public_status = client.get("/api/status").json()
    assert any(service["id"] == service_id and service["status"] == "unknown" for service in public_status["services"])
    assert client.delete("/api/status/services/" + service_id, headers=admin).status_code == 200

    signup = client.post("/api/subscribers", headers=admin, json={
        "channel": "email", "address": suffix + "@example.test", "topic": "release",
    })
    assert signup.status_code == 201 and signup.headers["cache-control"] == "no-store"
    issued = signup.json()
    confirmed = client.get("/api/subscribers/confirm/" + issued["confirmToken"])
    assert confirmed.status_code == 200 and confirmed.json()["status"] == "confirmed"
    stopped = client.post("/api/subscribers/unsubscribe/" + issued["unsubscribeToken"])
    assert stopped.status_code == 200 and stopped.json()["status"] == "unsubscribed"
    assert client.delete("/api/subscribers/" + issued["subscriber"]["id"], headers=admin).status_code == 204

    team = client.post("/api/workspaces", headers=owner, json={"name": "Editors " + suffix})
    assert team.status_code == 201
    workspace = "/api/workspaces/" + team.json()["id"]
    email = "guest-" + suffix + "@example.test"
    invite = client.post(workspace + "/invites", headers=owner, json={"email": email})
    assert invite.status_code == 201
    guest_account = client.post("/api/users", json={"username": "guest-" + suffix, "email": email, "password": "valid-password"})
    assert guest_account.status_code == 201
    guest_token = guest_account.json()["accessToken"]
    guest_id = provider.verify(guest_token)["userId"]
    guest = {"Authorization": "Bearer " + guest_token}
    client.cookies.clear()
    joined = client.post("/api/workspaces/invites/accept", headers=guest, json={"token": invite.json()["token"]})
    assert joined.status_code == 200 and joined.json()["role"] == "member"
    assert client.get(workspace, headers=guest).status_code == 200

    target = {"resourceType": "article", "resourceId": parent, "role": "viewer"}
    acl = {**target, "principalType": "user", "principalId": guest_id}
    assert client.post("/api/resource-shares", headers=owner, json=acl).status_code == 404
    assert client.post("/managed/resource-shares", headers=owner, json=acl).status_code == 201
    role = client.get(f"/api/resource-shares/article/{parent}/role", headers=guest)
    assert role.json() == {"role": "viewer"}
    issued_link = client.post("/managed/resource-share-links", headers=owner, json=target)
    assert issued_link.status_code == 201
    link = issued_link.json()
    resolve_url = "/api/resource-share-links/resolve/" + link["slug"]
    assert client.get(resolve_url).status_code == 200
    assert client.post(f"/managed/resource-share-links/{link['id']}/revoke", headers=owner).status_code == 200
    assert client.get(resolve_url).status_code == 404

    thread = client.post("/api/threads", headers=owner, json={"title": "Release notes"})
    assert thread.status_code == 201
    thread_path = "/api/threads/" + thread.json()["id"]
    note = client.post(thread_path + "/messages", headers=owner, json={"body": "Published"})
    assert note.status_code == 201
    assert client.get(thread_path + "/messages", headers=guest).status_code == 404
    assert client.post(thread_path + "/read", headers=owner, json={"lastReadMessageId": note.json()["id"]}).status_code == 204
    assert client.delete(thread_path, headers=owner).status_code == 204
    assert client.delete(workspace, headers=owner).status_code == 204

    direct = client.post("/api/message-threads", headers=owner, json={"participantId": guest_id})
    assert direct.status_code == 201
    direct_path = "/api/message-threads/" + direct.json()["id"]
    message = client.post(direct_path + "/messages", headers=owner, json={"body": "Direct message"})
    assert message.status_code == 201
    assert client.get("/api/message-threads/unread-count", headers=guest).json() == {"unreadCount": 1}
    assert client.get(direct_path + "/messages", headers=guest).json()["data"][0]["id"] == message.json()["id"]
    assert client.post(direct_path + "/read", headers=guest).status_code == 204
    assert client.get("/api/message-threads/unread-count", headers=guest).json() == {"unreadCount": 0}

    class FixtureChat:
        name = "anthropic"
        async def chat(self, params):
            assert params["messages"][-1]["content"] == "Hello from the CLI"
            yield {"type": "text", "content": "Hello from the Python backend"}
            yield {"type": "done", "usage": {"inputTokens": 7, "outputTokens": 6}}

    fixture_chat = FixtureChat()
    AI(bonds).set_provider(fixture_chat)
    bonds.bond("ai", "anthropic", fixture_chat)
    models = client.get("/api/ai/models", headers=owner)
    assert models.status_code == 200
    assert "anthropic" in {model["provider"] for model in models.json()["models"]}
    project = client.post("/api/projects", headers=owner, json={"name": "Chat " + suffix, "projectType": "api"})
    assert project.status_code == 201
    chat = "/api/projects/" + project.json()["id"] + "/chat"
    assert client.get(chat, headers=guest).status_code == 403
    stream = client.post(chat, headers=owner, json={"message": "Hello from the CLI"})
    assert stream.status_code == 200 and stream.headers["content-type"].startswith("text/event-stream")
    assert "Hello from the Python backend" in stream.text
    assert client.get(chat, headers=owner).json()["messages"][-1]["role"] == "assistant"
    assert client.delete(chat, headers=owner).status_code == 204

    forum = client.post("/api/forum-threads", headers=owner, json={"title": "Release " + suffix, "body": "Public discussion"})
    assert forum.status_code == 201
    forum_path = "/api/forum-threads/" + forum.json()["id"]
    assert client.get(forum_path).json()["is_pinned"] is False
    assert client.put(forum_path, headers=owner, json={"is_pinned": True}).status_code == 404
    assert client.post(forum_path + "/replies", headers=guest, json={"body": "Thanks"}).status_code == 201
    assert client.post(forum_path + "/vote", headers=guest, json={"value": 1}).json() == {"score": 1}
    assert client.delete(forum_path, headers=owner).status_code == 204

    wiki = bonds.require("wiki-page", as_type=WikiPages)
    async def create_wiki_space():
        return await wiki.store.create("wiki_spaces", {
            "id": str(uuid4()), "owner_id": owner_id, "name": "Release docs", "slug": "docs-" + suffix,
        })
    space = client.portal.call(create_wiki_space)
    page = client.post("/api/pages", headers=owner, json={"space_id": space["id"], "title": "Release notes"})
    assert page.status_code == 201
    page_path = "/api/pages/" + page.json()["id"]
    assert client.get(page_path, headers=guest).status_code == 404
    assert client.get(page_path + "/breadcrumbs", headers=owner).json()[0]["slug"] == "release-notes"
    assert client.delete(page_path, headers=owner).status_code == 204

    journal = client.post("/api/journal/entries", headers=owner, json={"body": "Project notes", "mood": "good"})
    assert journal.status_code == 201 and journal.json()["word_count"] == 2
    assert client.get("/api/journal/entries", headers=guest).json() == []
    records = client.get("/api/journal/export/json", headers=owner).json()["records"]
    assert records[0]["body"] == "Project notes" and records[0]["mood"] == "good"
    assert client.delete("/api/journal/entries/" + journal.json()["id"], headers=owner).status_code == 204

    class TextTaskChat:
        name = "text-fixture"
        async def chat(self, params):
            if params["system"].startswith("You are a strict text classifier."):
                yield {"type": "text", "content": '{"scores":{"release":0.9,"draft":0.1}}'}
            else:
                yield {"type": "text", "content": "The release is ready."}
    AI(bonds).set_provider(TextTaskChat())
    async def verify_text_tasks():
        classified = await AIClassification(bonds).classify({"text": "Ready", "labels": ["draft", "release"]})
        summarized = await AISummarization(bonds).summarize({"text": "The notes are prepared.", "format": "tldr"})
        assert classified["top"] == "release"
        assert summarized["withinCap"] is True and summarized["summary"] == "The release is ready."
    client.portal.call(verify_text_tasks)

    assert client.delete(detail, headers=owner).status_code == 204
    assert client.delete("/api/tags/" + tag_id, headers=admin).status_code == 204
        `,
      ],
      {
        cwd: project,
        env: {
          DATABASE_URL: url,
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
          MOLECULE_ACTIVITY_URL: '',
        },
      },
    )
    console.log(
      'The generated Python API verified workflow and resource routes, including direct messages, chat, forums, wiki pages, journals, and AI text tasks.',
    )

    await run([
      'swap',
      '@molecule/api-ai-summarization-molecule',
      '--replace',
      '@molecule/api-ai-summarization-llm',
      '--no-interactive',
    ])
    const summaryKey = 'fixture-summary-key'
    const summaryRequests = []
    const summaryServer = createHttpServer(async (request, response) => {
      const chunks = []
      for await (const chunk of request) chunks.push(chunk)
      if (
        request.url !== '/api/v1/services/summarization/summarize' ||
        request.headers.authorization !== `Bearer ${summaryKey}`
      ) {
        response.writeHead(404).end()
        return
      }
      summaryRequests.push(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      response.writeHead(200, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify({ summary: 'Hosted fixture summary.' }))
    })
    await new Promise((resolve) => summaryServer.listen(0, '127.0.0.1', resolve))
    try {
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          [
            'import asyncio',
            'from app import app',
            'from molecule_api.ai_text_tasks import AISummarization',
            'async def verify_hosted():',
            '    provider = AISummarization(app.state.bonds).require_provider()',
            '    assert provider.name == "molecule"',
            '    assert await provider.summarize({"text": "Generated sample", "maxWords": 12}) == {"summary": "Hosted fixture summary."}',
            'asyncio.run(verify_hosted())',
          ].join('\n'),
        ],
        {
          cwd: project,
          env: {
            DATABASE_URL: url,
            MOLECULE_ACTIVITY_URL: '',
            MOLECULE_API_KEY: summaryKey,
            MOLECULE_SERVICES_URL: `http://127.0.0.1:${summaryServer.address().port}/api/v1/services`,
          },
        },
      )
      assert.deepEqual(summaryRequests, [{ text: 'Generated sample', maxWords: 12 }])
    } finally {
      await new Promise((resolve) => summaryServer.close(resolve))
    }

    const pdfLocal = '@molecule/api-document-text-pdfjs'
    const pdfHosted = '@molecule/api-document-text-molecule'
    const moderationOpenAI = '@molecule/api-content-moderation-openai'
    const moderationHosted = '@molecule/api-content-moderation-molecule'
    const documentKey = 'fixture-document-key'
    const documentRequests = []
    const documentServer = createHttpServer(async (request, response) => {
      const chunks = []
      for await (const chunk of request) chunks.push(chunk)
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      documentRequests.push([request.url, request.headers.authorization, body])
      const replies = {
        '/v1/moderations': {
          results: [{ categories: { harassment: false }, category_scores: { harassment: 0.25 } }],
        },
        '/api/v1/services/moderation/check': { flagged: false, categories: [] },
        '/api/v1/services/pdf/to-text': {
          text: 'Hosted fixture PDF',
          pages: [],
          pageCount: 1,
          pagesOmitted: 1,
          truncated: false,
        },
      }
      if (!replies[request.url]) {
        response.writeHead(404).end()
        return
      }
      response.writeHead(200, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify(replies[request.url]))
    })
    await new Promise((resolve) => documentServer.listen(0, '127.0.0.1', resolve))
    try {
      const origin = `http://127.0.0.1:${documentServer.address().port}`
      const verifyDocuments = (hosted) =>
        execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio',
              'from app import app',
              'from molecule_api.content_moderation import ContentModeration',
              'from molecule_api.document_text import DocumentText',
              'async def verify_documents():',
              '    classifier = ContentModeration(app.state.bonds).require_classifier()',
              '    parser = DocumentText(app.state.bonds)',
              '    moderation = await classifier.check("A neutral document", {"threshold": 0.4})',
              '    assert moderation["flagged"] is False',
              ...(hosted
                ? [
                    '    assert classifier.name == "molecule"',
                    '    result = await parser.extract({"data": b"sample pdf"}, {"includePages": False})',
                    '    assert result["text"] == "Hosted fixture PDF"',
                  ]
                : [
                    '    from io import BytesIO',
                    '    from pypdf import PdfWriter',
                    '    assert classifier.name == "openai"',
                    '    assert moderation["categories"][0]["score"] == 0.25',
                    '    writer = PdfWriter()',
                    '    writer.add_blank_page(width=72, height=72)',
                    '    writer.add_metadata({"/Title": "Generated fixture"})',
                    '    output = BytesIO()',
                    '    writer.write(output)',
                    '    result = await parser.extract({"data": output.getvalue()}, {"includePages": False})',
                    '    assert result["info"]["title"] == "Generated fixture"',
                  ]),
              '    assert result["pageCount"] == result["pagesOmitted"] == 1 and result["pages"] == []',
              'asyncio.run(verify_documents())',
            ].join('\n'),
          ],
          {
            cwd: project,
            env: {
              DATABASE_URL: url,
              MOLECULE_ACTIVITY_URL: '',
              MOLECULE_API_KEY: documentKey,
              MOLECULE_SERVICES_URL: origin + '/api/v1/services',
              OPENAI_API_KEY: documentKey,
              OPENAI_BASE_URL: origin + '/v1',
            },
          },
        )
      await run(['add', pdfLocal, moderationOpenAI, '--inject'])
      await verifyDocuments(false)
      await run(['swap', pdfHosted, '--replace', pdfLocal, '--no-interactive'])
      await run(['swap', moderationHosted, '--replace', moderationOpenAI, '--no-interactive'])
      await verifyDocuments(true)
      assert.deepEqual(documentRequests, [
        [
          '/v1/moderations',
          `Bearer ${documentKey}`,
          {
            model: 'omni-moderation-latest',
            input: [{ type: 'text', text: 'A neutral document' }],
          },
        ],
        [
          '/api/v1/services/moderation/check',
          `Bearer ${documentKey}`,
          {
            content: 'A neutral document',
            threshold: 0.4,
          },
        ],
        [
          '/api/v1/services/pdf/to-text',
          `Bearer ${documentKey}`,
          {
            pdf: Buffer.from('sample pdf').toString('base64'),
            options: { includePages: false },
          },
        ],
      ])
    } finally {
      await new Promise((resolve) => documentServer.close(resolve))
    }
    console.log('The generated Python API verified PDF extraction and moderation provider swaps.')

    const mediaKey = 'fixture-media-key'
    const mediaRequests = []
    const mediaServer = createHttpServer(async (request, response) => {
      const chunks = []
      for await (const chunk of request) chunks.push(chunk)
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      const path = new URL(request.url, 'http://localhost').pathname
      mediaRequests.push([
        path,
        request.headers.authorization ?? request.headers['xi-api-key'],
        body,
      ])
      const jsonReplies = {
        '/api/v1/services/ocr/recognize': {
          text: 'Hosted image transcript',
          pages: [{ pageNumber: 1, text: 'Hosted image transcript' }],
        },
        '/api/v1/services/speech/transcribe': { text: 'Hosted audio transcript' },
      }
      if (path === '/v1/audio/speech' || path === '/v1/text-to-speech/fixture-voice/stream') {
        response.writeHead(200, { 'Content-Type': 'audio/mpeg' }).end('fixture-audio')
      } else if (jsonReplies[path]) {
        response
          .writeHead(200, { 'Content-Type': 'application/json' })
          .end(JSON.stringify(jsonReplies[path]))
      } else {
        response.writeHead(404).end()
      }
    })
    await new Promise((resolve) => mediaServer.listen(0, '127.0.0.1', resolve))
    try {
      const origin = `http://127.0.0.1:${mediaServer.address().port}`
      const verifyMedia = (ocr, speech) =>
        execa(
          'uv',
          [
            'run',
            '--locked',
            '--env-file',
            '.env',
            'python',
            '-c',
            [
              'import asyncio',
              'import os',
              'from app import app',
              'from molecule_api.ai import AI',
              'from molecule_api.ai_speech import AISpeech',
              'from molecule_api.ocr import OCR',
              'class FixtureModel:',
              '    name = "fixture-model"',
              '    async def chat(self, params):',
              '        kind = params["messages"][0]["content"][0]["type"]',
              '        assert kind in {"audio", "image"}',
              '        yield {"type": "text", "content": f"Model {kind} transcript"}',
              'async def verify():',
              '    AI(app.state.bonds).set_provider(FixtureModel())',
              '    ocr = OCR(app.state.bonds).require_provider()',
              '    speech = AISpeech(app.state.bonds).require_provider()',
              '    assert (ocr.name, speech.name) == (os.environ["FIXTURE_OCR"], os.environ["FIXTURE_SPEECH"])',
              '    if ocr.name in {"molecule", "llm", "teleocr"}:',
              '        result = await ocr.recognize({"data": b"fixture-image", "mimeType": "image/png"})',
              '        assert result["text"] == ("Hosted image transcript" if ocr.name == "molecule" else "Model image transcript")',
              '    if ocr.name == "textract":',
              '        import boto3',
              '    if speech.name == "openai":',
              '        result = await speech.synthesize({"input": "Generated audio"})',
              '        assert result["audio"] == b"fixture-audio"',
              '    elif speech.name == "elevenlabs":',
              '        chunks = [chunk async for chunk in speech.synthesize_stream({"voiceId": "fixture-voice", "text": "Generated audio"})]',
              '        assert b"".join(chunks) == b"fixture-audio"',
              '    else:',
              '        result = await speech.transcribe({"audio": b"fixture-sample", "filename": "sample.wav"})',
              '        assert result["text"] == ("Hosted audio transcript" if speech.name == "molecule" else "Model audio transcript")',
              'asyncio.run(verify())',
            ].join('\n'),
          ],
          {
            cwd: project,
            env: {
              DATABASE_URL: url,
              MOLECULE_ACTIVITY_URL: '',
              MOLECULE_API_KEY: mediaKey,
              MOLECULE_SERVICES_URL: origin + '/api/v1/services',
              OPENAI_API_KEY: mediaKey,
              OPENAI_BASE_URL: origin + '/v1',
              ELEVENLABS_API_KEY: mediaKey,
              ELEVENLABS_BASE_URL: origin,
              FIXTURE_OCR: ocr,
              FIXTURE_SPEECH: speech,
            },
          },
        )
      const variants = [
        ['tesseract', 'openai'],
        ['molecule', 'molecule'],
        ['llm', 'elevenlabs'],
        ['teleocr', 'llm'],
        ['textract', 'llm'],
      ]
      const [initialOcr, initialSpeech] = variants[0]
      await run([
        'add',
        `@molecule/api-ocr-${initialOcr}`,
        `@molecule/api-ai-speech-${initialSpeech}`,
        '--inject',
      ])
      const ocrState = JSON.parse(await readFile(join(project, 'molecule.python.json'), 'utf8'))
      assert.match(ocrState.nodeRuntime, /^[a-f0-9]{16}$/)
      const ocrRuntime = join(project, '.molecule-python-node', ocrState.nodeRuntime)
      for (const name of ['tesseract.js', 'tesseract.js-core']) {
        const ocrPackage = join(ocrRuntime, 'node_modules', name, 'package.json')
        assert.equal(JSON.parse(await readFile(ocrPackage, 'utf8')).version, '7.0.0')
      }
      const generated = await readFile(join(project, 'molecule_generated.py'), 'utf8')
      assert.match(generated, /TesseractOCR\(node_packages=/)
      let previousOcr = initialOcr
      let previousSpeech = initialSpeech
      for (const [ocr, speech] of variants) {
        if (ocr !== previousOcr) {
          await run([
            'swap',
            `@molecule/api-ocr-${ocr}`,
            '--replace',
            `@molecule/api-ocr-${previousOcr}`,
            '--no-interactive',
          ])
        }
        if (speech !== previousSpeech) {
          await run([
            'swap',
            `@molecule/api-ai-speech-${speech}`,
            '--replace',
            `@molecule/api-ai-speech-${previousSpeech}`,
            '--no-interactive',
          ])
        }
        await verifyMedia(ocr, speech)
        previousOcr = ocr
        previousSpeech = speech
      }
      assert.ok(
        mediaRequests.some(
          ([path, key, body]) =>
            path === '/v1/audio/speech' &&
            key === `Bearer ${mediaKey}` &&
            body.input === 'Generated audio',
        ),
      )
      assert.ok(
        mediaRequests.some(
          ([path, key, body]) =>
            path === '/api/v1/services/ocr/recognize' &&
            key === `Bearer ${mediaKey}` &&
            body.image === Buffer.from('fixture-image').toString('base64'),
        ),
      )
      assert.ok(
        mediaRequests.some(
          ([path, key, body]) =>
            path === '/api/v1/services/speech/transcribe' &&
            key === `Bearer ${mediaKey}` &&
            body.audio === Buffer.from('fixture-sample').toString('base64'),
        ),
      )
      assert.ok(
        mediaRequests.some(
          ([path, key, body]) =>
            path === '/v1/text-to-speech/fixture-voice/stream' &&
            key === mediaKey &&
            body.text === 'Generated audio',
        ),
      )
    } finally {
      await new Promise((resolve) => mediaServer.close(resolve))
    }
    console.log('The generated Python API verified OCR and speech provider swaps.')

    let previousSpeechProvider = '@molecule/api-ai-speech-llm'
    for (const name of ['audio8', 'confucius4', 'nemo-speech']) {
      const provider = `@molecule/api-ai-speech-${name}`
      await run(['swap', provider, '--replace', previousSpeechProvider, '--no-interactive'])
      previousSpeechProvider = provider
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          `
import asyncio
import json
import os
from websockets.asyncio.server import serve
from app import app
from molecule_api.ai_speech import AISpeech
from molecule_api.bonds.speech_pcm import encode_wav

name = os.environ['FIXTURE_STREAMER']
pcm = bytes((1, 0)) * 500

async def receive(socket):
    if name == 'audio8':
        assert json.loads(await socket.recv())['type'] == 'session.update'
        assert json.loads(await socket.recv())['final'] is False
        assert json.loads(await socket.recv())['type'] == 'input_audio_buffer.append'
        assert json.loads(await socket.recv())['final'] is True
        await socket.send(json.dumps({'type': 'transcription.done', 'text': 'Generated stream'}))
    elif name == 'confucius4':
        assert json.loads(await socket.recv())['secret_key'] == 'fixture-confucius-key'
        assert await socket.recv() == pcm
        assert await socket.recv() == 'YOUDAO_ONETIME_ASR_STREAM_EOS'
        await socket.send(json.dumps({'status': 'ok', 'msg': {'text': 'Generated stream'}}))
    else:
        await socket.send(json.dumps({'type': 'session.created'}))
        assert await socket.recv() == pcm
        assert json.loads(await socket.recv())['type'] == 'input_audio_buffer.commit'
        await socket.send(json.dumps({'type': 'conversation.item.input_audio_transcription.completed', 'transcript': 'Generated stream'}))

async def audio_chunks():
    yield pcm[:13]
    yield pcm[13:]

async def verify():
    provider = AISpeech(app.state.bonds).require_provider()
    assert provider.name == name
    async with serve(receive, '127.0.0.1', 0) as receiver:
        host = '127.0.0.1:' + str(receiver.sockets[0].getsockname()[1])
        os.environ['AUDIO8_REALTIME_URL'] = 'ws://' + host
        os.environ['CONFUCIUS4_WS_URL'] = 'ws://' + host
        os.environ['NEMO_SPEECH_URL'] = 'http://' + host
        if name == 'nemo-speech':
            events = [event async for event in provider.transcribe_stream(audio_chunks())]
            assert events[-1] == {'type': 'final', 'text': 'Generated stream'}
        else:
            assert (await provider.transcribe({'audio': encode_wav(pcm)}))['text'] == 'Generated stream'

asyncio.run(verify())
      `.trim(),
        ],
        {
          cwd: project,
          env: {
            DATABASE_URL: url,
            MOLECULE_ACTIVITY_URL: '',
            FIXTURE_STREAMER: name,
            CONFUCIUS4_SECRET_KEY: 'fixture-confucius-key',
          },
        },
      )
    }
    console.log('The generated Python API verified Audio8, Confucius4, and NeMo WebSocket swaps.')

    await run([
      'add',
      '@molecule/api-feed-rss-parser',
      '@molecule/api-feed-rss',
      '@molecule/api-feed-podcast',
      '--inject',
    ])
    await run([
      'swap',
      '@molecule/api-ai-speech-whistle',
      '--replace',
      previousSpeechProvider,
      '--no-interactive',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        `
import asyncio
import os
from pathlib import Path
from cactus.agent.whistle import Whistle
from fastapi import Request
from fastapi.responses import Response
from fastapi.testclient import TestClient
from app import app
from molecule_api.ai_speech import AISpeech
from molecule_api.bonds.speech_pcm import encode_wav
from molecule_api.feed_parser import parse_feed
from molecule_api.feed_serializers import create_feed_handler
from molecule_api.podcast_feed import create_podcast_feed_handler

article = {'title': 'CLI feed', 'link': 'https://example.test', 'description': 'Sample', 'updatedAt': '2026-05-01T12:00:00Z', 'items': [{'id': 'first', 'title': 'First'}]}
podcast = {'title': 'CLI podcast', 'link': 'https://example.test', 'description': 'Sample', 'lastBuildDate': '2026-05-01T12:00:00Z', 'episodes': []}
feed_handler = create_feed_handler(lambda: article)
podcast_handler = create_podcast_feed_handler(lambda id: podcast if id == 'first' else None)

@app.get('/fixture/feed.{extension}')
async def feed(request: Request, extension: str):
    result = await feed_handler({'extension': extension, 'ifNoneMatch': request.headers.get('If-None-Match')})
    return Response(result['body'], status_code=result['status'], headers=result['headers'])

@app.get('/fixture/podcast/{id}/feed.xml')
async def podcast_feed(id: str):
    result = await podcast_handler({'params': {'id': id}})
    return Response(result['body'], status_code=result['status'], headers=result['headers'])

with TestClient(app) as client:
    for extension, expected in [('rss', 'rss-2.0'), ('atom', 'atom-1.0'), ('json', 'json-feed')]:
        path = '/fixture/feed.' + extension
        response = client.get(path)
        assert response.status_code == 200
        parsed = parse_feed(response.text, {'contentType': response.headers['content-type']})
        assert parsed['feed']['format'] == expected and parsed['items'][0]['id'] == 'first'
        assert client.get(path, headers={'If-None-Match': response.headers['etag']}).status_code == 304
    response = client.get('/fixture/podcast/first/feed.xml')
    assert parse_feed(response.text)['feed']['title'] == 'CLI podcast'
    assert client.get('/fixture/podcast/missing/feed.xml').status_code == 404

class FixtureWhistle:
    def transcribe(self, pcm, language, keywords, want_words):
        assert len(pcm) == 100 and language == 'en' and want_words
        return {'text': 'Generated transcript', 'language': 'en', 'words': [{'word': 'Generated', 'start': 0, 'end': 0.005}]}

async def verify_speech():
    speech = AISpeech(app.state.bonds).require_provider()
    assert speech.name == 'whistle' and speech.streaming_append_only
    assert Whistle.__name__ == 'Whistle'
    if root := os.getenv('MOLECULE_TEST_WHISTLE_ASSETS'):
        audio = (Path(root) / 'jfk.wav').read_bytes()
        transcript = await speech.transcribe({'audio': audio, 'language': 'en', 'timestampGranularity': 'word'})
        assert len(transcript['words']) > 10 and transcript['language'] == 'en'
    else:
        speech._model = FixtureWhistle()
        result = await speech.transcribe({'audio': encode_wav(bytes(200)), 'language': 'en', 'timestampGranularity': 'word'})
        assert result['text'] == 'Generated transcript' and result['words'][0]['word'] == 'Generated'

asyncio.run(verify_speech())
    `.trim(),
      ],
      {
        cwd: project,
        env: {
          DATABASE_URL: url,
          MOLECULE_ACTIVITY_URL: '',
          ...(process.env.MOLECULE_TEST_WHISTLE_ASSETS
            ? {
                NEEDLE_WHISTLE_WEIGHTS: join(
                  process.env.MOLECULE_TEST_WHISTLE_ASSETS,
                  'whistle.cact',
                ),
              }
            : {}),
        },
      },
    )
    console.log(
      'The generated Python API verified Whistle and feed routes with conditional requests.',
    )

    await run([
      'add',
      '@molecule/api-resource-product',
      '@molecule/api-resource-inventory',
      '@molecule/api-link-preview',
      '@molecule/api-oembed',
      '--inject',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        `
import asyncio
from uuid import uuid4
from urllib.parse import urlsplit
import httpx
from fastapi.testclient import TestClient
from app import app
from molecule_api.bonds.credentials import JwtSessionTokens
from molecule_api.link_preview import get_link_preview
from molecule_api.oembed import oembed

with TestClient(app) as client:
    tokens = app.state.bonds.require('jwt', as_type=JwtSessionTokens)
    response = client.post('/api/users', json={'username': 'shop-' + uuid4().hex[:12], 'password': 'valid-password'})
    assert response.status_code == 201, f'Account creation returned HTTP {response.status_code}'
    user_token = response.json()['accessToken']
    client.cookies.clear()
    claimed = tokens.sign({**tokens.verify(user_token), 'permissions': ['product:manage', 'inventory:manage']}, 300)
    buyer = {'Authorization': 'Bearer ' + user_token}
    manager = {'Authorization': 'Bearer ' + claimed}
    payload = {'name': 'Generated catalog item', 'price': 1999, 'status': 'active'}
    assert client.post('/api/products', headers=buyer, json=payload).status_code == 403
    response = client.post('/api/products', headers=manager, json=payload)
    assert response.status_code == 201
    product = response.json()
    assert client.get('/api/products/' + product['id']).json() == product
    url = '/api/inventory/' + product['id']
    assert client.put(url, headers=buyer, json={'type': 'set', 'quantity': 4}).status_code == 403
    assert client.put(url, headers=manager, json={'type': 'set', 'quantity': 4}).json()['total'] == 4
    response = client.post(url + '/reserve', headers=buyer, json={'quantity': 2, 'orderId': 'generated-order'})
    assert response.status_code == 201
    reservation = response.json()
    assert client.post('/api/inventory/reservations/' + reservation['id'] + '/confirm', headers=buyer).status_code == 204
    assert client.get(url, headers=buyer).json()['total'] == 2

async def metadata():
    async def receiver(url, headers):
        if urlsplit(url).path == '/embed':
            return httpx.Response(200, json={'type': 'link', 'title': 'Generated clip', 'width': '200'})
        return httpx.Response(200, headers={'Content-Type': 'text/html'}, text='<head><title>Generated page</title><link type="application/json+oembed" href="/embed"></head>')
    url = 'http://127.0.0.1:10923/page'
    settings = {'fetch': receiver, 'allowPrivateNetworks': True}
    assert (await get_link_preview(url, settings))['title'] == 'Generated page'
    assert (await oembed(url, settings))['width'] == 200

asyncio.run(metadata())
    `.trim(),
      ],
      {
        cwd: project,
        env: {
          DATABASE_URL: url,
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
          MOLECULE_ACTIVITY_URL: '',
        },
      },
    )
    console.log(
      'The generated Python API verified the product catalog, inventory, link previews, and oEmbed.',
    )

    await run([
      'add',
      '@molecule/api-resource-cart',
      '@molecule/api-resource-order',
      '@molecule/api-resource-review',
      '@molecule/api-resource-invoice',
      '--inject',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        `
from decimal import Decimal
from uuid import uuid4
from fastapi.testclient import TestClient
from app import app
from molecule_api.bonds.credentials import JwtSessionTokens
from molecule_api.database import DataStore
from molecule_api.resources.orders import set_order_merchant_authorizer

with TestClient(app) as client:
    tokens = app.state.bonds.require('jwt', as_type=JwtSessionTokens)
    access = []
    for prefix in ('buyer-', 'merchant-'):
        response = client.post('/api/users', json={'username': prefix + uuid4().hex[:12], 'password': 'valid-password'})
        assert response.status_code == 201, f'Account creation returned HTTP {response.status_code}'
        access.append(response.json()['accessToken'])
    client.cookies.clear()
    buyer, merchant = ({'Authorization': 'Bearer ' + token} for token in access)
    claims = tokens.verify(access[1])
    catalog = {'Authorization': 'Bearer ' + tokens.sign({**claims, 'permissions': ['product:manage']}, 300)}
    response = client.post('/api/products', headers=catalog, json={'name': 'Order fixture', 'price': 1995, 'status': 'active'})
    assert response.status_code == 201
    item = {'productId': response.json()['id'], 'name': 'Order fixture', 'price': 1, 'quantity': 2}

    response = client.post('/api/cart/items', headers=buyer, json=item)
    assert response.status_code == 201 and response.json()['subtotal'] == 2
    database = app.state.bonds.require('database')
    code = 'GENERATED' + uuid4().hex[:12].upper()
    value = Decimal(25) if database.provider == 'postgresql' else 25
    client.portal.call(DataStore(database).create, 'coupons', {'code': code, 'type': 'percentage', 'value': value, 'active': True})
    response = client.post('/api/cart/coupon', headers=buyer, json={'code': code})
    assert response.status_code == 200 and response.json()['total'] == 1.5
    assert client.get('/api/cart', headers=merchant).json()['items'] == []

    response = client.post('/api/orders', headers=buyer, json={'items': [item]})
    assert response.status_code == 201 and response.json()['total'] == 3990
    order = '/api/orders/' + response.json()['id']
    status = {'status': 'confirmed'}
    assert client.put(order + '/status', headers=merchant, json=status).status_code == 403
    set_order_merchant_authorizer(app.state.bonds, lambda row, user, request: user == claims['userId'])
    assert client.put(order + '/status', headers=buyer, json=status).status_code == 403
    assert client.put(order + '/status', headers=merchant, json=status).json()['status'] == 'confirmed'
    assert [event['status'] for event in client.get(order + '/history', headers=buyer).json()] == ['pending', 'confirmed']

    reviews = '/api/product/' + item['productId'] + '/reviews'
    response = client.post(reviews, headers=buyer, json={'rating': 5, 'title': 'Generated review', 'body': 'Worked as expected'})
    assert response.status_code == 201
    review = '/api/reviews/' + response.json()['id']
    assert client.get(reviews + '/rating').json()['average'] == 5
    assert client.delete(review, headers=merchant).status_code == 404
    for _ in range(2):
        assert client.post(review + '/helpful', headers=merchant).status_code == 204
    assert client.get(review).json()['helpful'] == 1

    response = client.post('/api/invoices', headers=buyer, json={'client_id': 'generated', 'tax_rate': 20, 'items': [{'description': 'Delivery', 'unit_price': 20, 'quantity': 1.5}]})
    assert response.status_code == 201 and response.json()['total'] == 36
    invoice = '/api/invoices/' + response.json()['id']
    assert client.get(invoice, headers=merchant).status_code == 404
    for amount, expected in ((12, 'partial'), (24, 'paid')):
        assert client.post(invoice + '/payment', headers=buyer, json={'amount': amount}).json()['status'] == expected
    `.trim(),
      ],
      {
        cwd: project,
        env: {
          DATABASE_URL: url,
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
          MOLECULE_ACTIVITY_URL: '',
        },
      },
    )
    console.log('The generated Python API verified carts, orders, reviews, and invoices.')

    await run([
      'add',
      '@molecule/api-resource-booking',
      '@molecule/api-resource-property',
      '@molecule/api-resource-room-type',
      '@molecule/api-quiz-grading',
      '--inject',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        `
from uuid import uuid4
from fastapi.testclient import TestClient
from app import app
from molecule_api.bonds.credentials import JwtSessionTokens
from molecule_api.quiz_grading import grade_answer, question_schema

question = question_schema.validate_python({'kind': 'type-answer', 'payload': {'acceptedAnswers': ['Pärnu'], 'match': {'maxEditDistance': 1}}, 'points': 2, 'timeLimitMs': 100})
assert grade_answer(question, 'Parnu', {'elapsedMs': 0}) == {'is_correct': True, 'points_earned': 3, 'explanation': 'correct'}

with TestClient(app) as client:
    jwt = app.state.bonds.require('jwt', as_type=JwtSessionTokens)
    response = client.post('/api/users', json={'username': 'listing-' + uuid4().hex[:12], 'password': 'valid-password'})
    assert response.status_code == 201, f'Account creation returned HTTP {response.status_code}'
    token = response.json()['accessToken']
    client.cookies.clear()
    owner = {'Authorization': 'Bearer ' + token}
    manager = {'Authorization': 'Bearer ' + jwt.sign({**jwt.verify(token), 'permissions': ['roomType:manage']}, 300)}

    payload = {'name': 'Generated property', 'city': 'Tallinn', 'addressLine1': '42 Test', 'countryCode': 'ee'}
    response = client.post('/api/properties', headers=owner, json=payload)
    assert response.status_code == 201 and response.json()['status'] == 'draft'
    property_id = response.json()['id']
    path = '/api/properties/' + property_id
    assert client.get(path).status_code == 404
    assert client.post(path + '/units', headers=owner, json={'name': '101'}).status_code == 201
    assert client.patch(path, headers=owner, json={'status': 'active'}).json()['unitCount'] == 1
    assert client.get(path + '/units').json()[0]['name'] == '101'

    room = {'propertyId': property_id, 'name': 'Suite', 'currency': 'EUR', 'capacity': 3, 'baseRateCents': 10000, 'totalUnits': 2}
    assert client.post('/api/room-types', headers=owner, json=room).status_code == 403
    response = client.post('/api/room-types', headers=manager, json=room)
    assert response.status_code == 201
    room_id = response.json()['id']
    assert client.get('/api/room-types', params={'propertyId': property_id, 'minCapacity': 3}).json()['total'] == 1

    booking = {'resourceType': 'room', 'resourceId': room_id, 'startTime': '2027-01-05T10:00:00Z', 'duration': 60}
    response = client.post('/api/bookings', headers=owner, json=booking)
    assert response.status_code == 201 and response.json()['status'] == 'pending'
    item = '/api/bookings/' + response.json()['id']
    assert client.post('/api/bookings', headers=owner, json=booking).status_code == 409
    availability = '/api/bookings/availability/room/' + room_id + '?date=2027-01-05'
    assert client.get(availability, headers=owner).json()[2]['available'] is False
    assert client.post(item + '/cancel', headers=owner, json={'reason': 'Generated cancellation'}).json()['status'] == 'cancelled'
    assert client.get(availability, headers=owner).json()[2]['available'] is True
    `.trim(),
      ],
      {
        cwd: project,
        env: {
          DATABASE_URL: url,
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
          MOLECULE_ACTIVITY_URL: '',
        },
      },
    )
    console.log(
      'The generated Python API verified properties, room types, bookings, and quiz grading.',
    )

    await run([
      'add',
      '@molecule/api-resource-course',
      '@molecule/api-resource-grade',
      '@molecule/api-shipping-easypost',
      '--inject',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        `
from uuid import uuid4
from fastapi.testclient import TestClient
from app import app
from molecule_api.bonds.credentials import JwtSessionTokens
from molecule_api.resources.courses import Courses
from molecule_api.shipping import Shipping

with TestClient(app) as client:
    courses = app.state.bonds.require('course', as_type=Courses)
    jwt = app.state.bonds.require('jwt', as_type=JwtSessionTokens)
    response = client.post('/api/users', json={'username': 'student-' + uuid4().hex[:12], 'password': 'valid-password'})
    assert response.status_code == 201, f'Account creation returned HTTP {response.status_code}'
    token = response.json()['accessToken']
    client.cookies.clear()
    claims = jwt.verify(token)
    user = claims['userId']
    student = {'Authorization': 'Bearer ' + token}
    admin = {'Authorization': 'Bearer ' + jwt.sign({**claims, 'permissions': ['grade:manage']}, 300)}
    course = client.portal.call(courses.create_course, {'org_id': str(uuid4()), 'title': 'Generated course', 'created_by': user})
    enrollment = client.portal.call(courses.create_enrollment, {'course_id': course['id'], 'user_id': user, 'role': 'student'})
    payload = {'courseId': course['id'], 'userId': user, 'enrollmentId': enrollment['id'], 'assignmentId': str(uuid4()), 'scorePoints': 93, 'maxPoints': 100}
    assert client.post('/api/grades', headers=student, json=payload).status_code == 403
    assert client.post('/api/grades', headers=admin, json=payload).status_code == 201
    avg = client.get('/api/enrollments/' + enrollment['id'] + '/grade-average', headers=student).json()
    assert avg['averagePercent'] == 93 and avg['letter'] == 'A'
    assert client.get('/api/users/' + user + '/gpa', headers=student).json()['gpa'] == 4
    assert 'amazon_mws' in client.portal.call(Shipping(app.state.bonds).list_supported_carriers)
        `.trim(),
      ],
      {
        cwd: project,
        env: {
          DATABASE_URL: url,
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
          MOLECULE_ACTIVITY_URL: '',
        },
      },
    )
    await run([
      'swap',
      '@molecule/api-shipping-shippo',
      '--replace',
      '@molecule/api-shipping-easypost',
      '--no-interactive',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        "import asyncio; from app import app; from molecule_api.shipping import Shipping; assert 'purolator' in asyncio.run(Shipping(app.state.bonds).list_supported_carriers())",
      ],
      { cwd: project, env: { DATABASE_URL: url, REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL } },
    )
    console.log(
      'The generated Python API verified courses, grades, and the EasyPost to Shippo swap.',
    )

    await run([
      'add',
      '@molecule/api-flights-amadeus',
      '@molecule/api-hotels-amadeus',
      '@molecule/api-travel-amadeus',
      '@molecule/api-esign-hellosign',
      '@molecule/api-kyc-stripe-identity',
      '--inject',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        `
import asyncio
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlsplit
from molecule_api.esign import Esign
from molecule_api.flights import Flights
from molecule_api.hotels import Hotels
from molecule_api.kyc import Kyc
from molecule_api.travel import Travel

class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self):
        path = urlsplit(self.path).path
        self.rfile.read(int(self.headers.get('Content-Length', 0)))
        trip = {'id': 'flight-fixture', 'itineraries': [{'segments': [], 'duration': 'PT1H15M'}], 'price': {'total': '47.50', 'currency': 'EUR'}}
        payloads = {
            '/v1/security/oauth2/token': {'access_token': 'fixture-token', 'expires_in': 120},
            '/v2/shopping/flight-offers': {'data': [trip]},
            '/v1/shopping/flight-offers/pricing': {'data': {'flightOffers': [trip]}},
            '/v1/reference-data/locations/hotels/by-city': {'data': [{'hotelId': 'suite-fixture', 'name': 'Generated hotel'}]},
            '/v3/shopping/hotel-offers': {'data': [{'hotel': {'hotelId': 'suite-fixture', 'name': 'Generated hotel'}, 'offers': [{'id': 'suite-offer', 'checkInDate': '2027-02-01', 'checkOutDate': '2027-02-02', 'price': {'total': '80.00', 'currency': 'EUR'}}]}]},
            '/v1/shopping/activities': {'data': [{'id': 'walk-fixture', 'name': 'Old Town walk', 'price': {'amount': '20', 'currencyCode': 'EUR'}}]},
            '/signature_request/send': {'signature_request': {'signature_request_id': 'signature-fixture', 'signatures': []}},
            '/v1/identity/verification_sessions': {'id': 'verification-fixture', 'url': 'https://example.org/verify'},
        }
        data = json.dumps(payloads.get(path, {})).encode()
        self.send_response(200 if path in payloads else 404)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    do_GET = do_POST = reply

async def verify():
    from app import app
    options = {'origin': 'JFK', 'destination': 'TLL', 'departureDate': '2027-02-01', 'returnDate': '2027-02-02'}
    async with app.router.lifespan_context(app):
        bonds = app.state.bonds
        flights = Flights(bonds)
        quote = (await flights.search_flights(options))[0]
        assert quote['duration'] == 'PT1H15M'
        assert (await flights.price_offer(quote['id']))['price'] == 47.5
        hotel = (await Hotels(bonds).search_hotels({'cityCode': 'TLL', 'checkInDate': '2027-02-01', 'checkOutDate': '2027-02-02'}))[0]
        assert hotel['fromPrice']['total'] == 80
        travel = Travel(bonds)
        assert (await travel.search_trip_options(options))['hotels'][0]['name'] == 'Generated hotel'
        assert (await travel.search_activities({'destination': {'lat': 59.44, 'lon': 24.75}}))[0]['id'] == 'walk-fixture'
        result = await Esign(bonds).create_signature_request({'title': 'Generated form', 'signers': [{'name': 'Example signer', 'email': 'fixture@example.org'}], 'document': {'url': 'https://example.org/document.pdf'}})
        assert result['id'] == 'signature-fixture' and result['status'] == 'awaiting_signatures'
        result = await Kyc(bonds).create_verification_session({'userId': 'fixture-user', 'type': 'document'})
        assert result['sessionId'] == 'verification-fixture'

with ThreadingHTTPServer(('127.0.0.1', 0), Fixture) as server:
    base = 'http://127.0.0.1:' + str(server.server_port)
    os.environ.update(AMADEUS_BASE_URL=base, HELLOSIGN_API_URL=base, STRIPE_IDENTITY_API_URL=base, AMADEUS_CLIENT_ID='fixture', AMADEUS_CLIENT_SECRET='fixture', HELLOSIGN_API_KEY='fixture', STRIPE_SECRET_KEY='fixture')
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        asyncio.run(verify())
    finally:
        server.shutdown()
        worker.join()
        `.trim(),
      ],
      {
        cwd: project,
        env: {
          DATABASE_URL: url,
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
          MOLECULE_ACTIVITY_URL: '',
        },
      },
    )
    console.log('The generated Python API verified Amadeus, Dropbox Sign, and Stripe Identity.')

    await run([
      'add',
      '@molecule/api-drug-database-rxnorm',
      '@molecule/api-nutrition-database-open-food-facts',
      '@molecule/api-emails-inbound-mailgun',
      '--inject',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        `
import asyncio
import hmac
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from time import time
from urllib.parse import urlencode, urlsplit
from molecule_api.bonds.email_capture import EmailCapture
from molecule_api.drug_database import DrugDatabase
from molecule_api.emails_inbound import InboundEmails
from molecule_api.nutrition_database import NutritionDatabase

class ReferenceFixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        routes = {
            '/rxcui/1191/properties.json': {'properties': {'rxcui': '1191', 'name': 'Aspirin', 'tty': 'IN'}},
            '/rxcui/1191/related.json': {'relatedGroup': {'conceptGroup': []}},
            '/api/v2/product/0123.json': {'status': 1, 'product': {'code': '0123', 'product_name': 'Fixture food', 'nutriments': {'energy-kcal_100g': 45}}},
        }
        path = urlsplit(self.path).path
        data = json.dumps(routes.get(path, {})).encode()
        self.send_response(200 if path in routes else 404)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

async def verify_reference():
    from app import app
    bonds = app.state.bonds
    capture = EmailCapture()
    bonds.bond('email', capture)
    async with app.router.lifespan_context(app):
        assert (await DrugDatabase(bonds).get_drug('1191'))['genericName'] == 'Aspirin'
        food = await NutritionDatabase(bonds).get_food_by_barcode('0123')
        assert food['barcode'] == '0123' and food['nutrition']['calories'] == 45
        inbound = InboundEmails(bonds)
        stamp, token = str(int(time())), 'fixture-event'
        signature = hmac.digest(b'mailgun-fixture', (stamp + token).encode(), 'sha256').hex()
        payload = urlencode({'timestamp': stamp, 'token': token, 'signature': signature, 'From': 'fixture@example.org', 'To': 'team@example.org', 'Subject': 'Fixture', 'Message-Id': '<fixture@example.org>'})
        assert await inbound.verify_signature({}, payload)
        message = await inbound.parse_webhook_payload({}, payload)
        assert message['messageId'] == 'fixture@example.org'
        assert (await inbound.reply_to(message, {'textBody': 'Generated reply'}))['id'].startswith('captured-')
        assert capture.messages[-1].headers['In-Reply-To'] == '<fixture@example.org>'

with ThreadingHTTPServer(('127.0.0.1', 0), ReferenceFixture) as server:
    base = 'http://127.0.0.1:' + str(server.server_port)
    os.environ.update(RXNORM_BASE_URL=base, OPEN_FOOD_FACTS_BASE_URL=base, MAILGUN_API_KEY='mailgun-fixture')
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        asyncio.run(verify_reference())
    finally:
        server.shutdown()
        worker.join()
        `.trim(),
      ],
      {
        cwd: project,
        env: {
          DATABASE_URL: url,
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
          MOLECULE_ACTIVITY_URL: '',
        },
      },
    )
    let inboundProvider = '@molecule/api-emails-inbound-mailgun'
    for (const [replacement, fixture, id] of [
      [
        '@molecule/api-emails-inbound-agentmail',
        {
          event_type: 'message.received',
          message: { inbox_id: 'fixture-inbox', message_id: 'agent-fixture', text: 'Mail' },
        },
        'agent-fixture',
      ],
      [
        '@molecule/api-emails-inbound-ses',
        {
          Type: 'SubscriptionConfirmation',
          Message: '{}',
          MessageId: 'sns-fixture',
          Timestamp: '2027-01-01T00:00:00Z',
          Signature: 'fixture',
          SigningCertURL: 'https://sns.us-east-1.amazonaws.com/fixture.pem',
          SignatureVersion: '2',
        },
        'sns-fixture',
      ],
    ]) {
      await run(['swap', replacement, '--replace', inboundProvider, '--no-interactive'])
      await execa(
        'uv',
        [
          'run',
          '--locked',
          '--env-file',
          '.env',
          'python',
          '-c',
          "import asyncio, json, os; from app import app; from molecule_api.emails_inbound import InboundEmails; result = asyncio.run(InboundEmails(app.state.bonds).parse_webhook_payload({}, json.loads(os.environ['MOLECULE_TEST_INBOUND_FIXTURE']))); assert result['id'] == os.environ['MOLECULE_TEST_INBOUND_ID']",
        ],
        {
          cwd: project,
          env: {
            DATABASE_URL: url,
            REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
            AGENTMAIL_INBOX_ID: 'fixture-inbox',
            MOLECULE_TEST_INBOUND_FIXTURE: JSON.stringify(fixture),
            MOLECULE_TEST_INBOUND_ID: id,
          },
        },
      )
      inboundProvider = replacement
    }
    console.log(
      'The generated Python API verified RxNorm, Open Food Facts, and three inbound email providers.',
    )

    for (const capability of ['resource-readings', 'resource-medication', 'imap']) {
      await run(['add', `@molecule/api-${capability}`, '--inject'])
    }
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        `
import asyncio
import os
from unittest.mock import patch
from uuid import uuid4
from app import app
from fastapi.testclient import TestClient
from molecule_api.imap import connect_imap

def sign_up(client, username):
    response = client.post('/api/users', json={'username': username, 'password': 'valid-password'})
    assert response.status_code == 201
    client.cookies.clear()
    return {'Authorization': 'Bearer ' + response.json()['accessToken']}

with TestClient(app) as client:
    owner = sign_up(client, 'sensor-' + uuid4().hex[:12])
    observer = sign_up(client, 'other-' + uuid4().hex[:12])
    reading = {'sensor_id': 'fixture', 'metric': 'temperature', 'unit': 'C', 'value': 22, 'recorded_at': '2027-02-01T09:00:00Z'}
    assert client.post('/api/readings/bulk', headers=owner, json={'readings': [reading]}).json() == {'inserted': 1}
    assert client.get('/api/readings', headers=observer).json() == []
    medication = {'name': 'Fixture schedule', 'dosage': 'Fixture amount', 'unit': 'fixture', 'times_of_day': ['09:00'], 'frequency': 'custom', 'start_date': '2027-02-01'}
    response = client.post('/api/medications', headers=owner, json=medication)
    assert response.status_code == 201
    entry = '/api/medications/' + response.json()['id']
    assert client.get(entry, headers=observer).status_code == 404
    assert client.post(entry + '/logs', headers=owner, json={'taken_at': '2027-02-01T09:00:00Z', 'status': 'taken'}).status_code == 201
    window = {'from': '2027-02-01T00:00:00Z', 'to': '2027-02-02T00:00:00Z'}
    assert client.get('/api/medications/adherence', headers=owner, params=window).json()['taken'] == 1

async def verify_imap():
    port = os.environ.get('MOLECULE_TEST_IMAP_PORT')
    config = {'host': '127.0.0.1', 'port': int(port or 143), 'secure': False, 'auth': {'user': 'fixture', 'pass': 'fixture-password'}}
    if port:
        connection = await connect_imap(config)
        try:
            assert any(folder['path'] == 'INBOX' for folder in await connection.list_folders())
            await connection.select_folder('INBOX')
        finally:
            await connection.disconnect()
    else:
        with patch('imapclient.IMAPClient') as factory:
            driver = factory.return_value
            driver.list_folders.return_value = [((), b'/', 'INBOX')]
            driver.list_sub_folders.return_value = []
            connection = await connect_imap(config)
            try:
                assert (await connection.list_folders())[0]['path'] == 'INBOX'
                await connection.select_folder('INBOX')
            finally:
                await connection.disconnect()
            driver.login.assert_called_once()
            driver.select_folder.assert_called_once()

asyncio.run(verify_imap())
        `.trim(),
      ],
      {
        cwd: project,
        env: {
          DATABASE_URL: url,
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
          MOLECULE_ACTIVITY_URL: '',
        },
      },
    )
    console.log(
      'The generated Python API verified private readings, medication schedules, and IMAP.',
    )

    await run([
      'add',
      '@molecule/api-resource-meeting',
      '@molecule/api-video-meetings-zoom',
      '@molecule/api-leaderboard',
      '@molecule/api-qr-code',
      '--inject',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        `
import asyncio
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from uuid import uuid4
from fastapi.testclient import TestClient
from molecule_api.leaderboard import Leaderboard
from molecule_api.qr_code import generate_qr_code
from molecule_api.video_meetings import VideoMeetings

class ZoomFixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        payload = None
        if self.path.startswith('/oauth/token?') and self.headers.get('Authorization', '').startswith('Basic '):
            payload = {'access_token': 'fixture-oauth', 'expires_in': 3600}
        elif self.path == '/v2/users/me/meetings' and self.headers.get('Authorization') == 'Bearer fixture-oauth':
            options = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            if options == {'topic': 'Generated fixture', 'type': 1}:
                payload = {'id': 10, 'topic': options['topic'], 'join_url': 'https://example.org/room', 'type': 1}
        body = json.dumps(payload or {}).encode()
        self.send_response(200 if payload else 404)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

def verify_routes(app):
    with TestClient(app) as client:
        user = client.post('/api/users', json={'username': 'meeting-' + uuid4().hex[:12], 'password': 'valid-password'})
        assert user.status_code == 201
        headers = {'Authorization': 'Bearer ' + user.json()['accessToken']}
        meeting = client.post('/api/meetings', headers=headers, json={'title': 'Generated fixture'})
        assert meeting.status_code == 201 and meeting.json()['status'] == 'completed'
        items = '/api/meetings/' + meeting.json()['id'] + '/action-items'
        assert client.post(items, headers=headers, json={'description': 'Check generated API'}).status_code == 201
        assert client.get(items, headers=headers).json()[0]['description'] == 'Check generated API'

async def verify_meeting_and_utility_bonds(app):
    async with app.router.lifespan_context(app):
        bonds = app.state.bonds
        board = bonds.require('leaderboard', as_type=Leaderboard)
        person = str(uuid4())
        metric = 'fixture-' + uuid4().hex
        await board.record_metric(person, metric, 10)
        ranks = await board.rollup_leaderboard({'metric': metric, 'window': 'all-time'})
        assert ranks[0] == {'user_id': person, 'rank': 1, 'score': 10}
        svg = await generate_qr_code('https://example.org/ticket')
        assert svg.startswith('<svg') and 'shape-rendering="crispEdges"' in svg
        result = await VideoMeetings(bonds).create_meeting({'topic': 'Generated fixture'})
        assert result['id'] == '10' and result['joinUrl'] == 'https://example.org/room'

with ThreadingHTTPServer(('127.0.0.1', 0), ZoomFixture) as server:
    base = 'http://127.0.0.1:' + str(server.server_port)
    os.environ.update(ZOOM_BASE_URL=base + '/v2', ZOOM_OAUTH_URL=base + '/oauth/token', ZOOM_ACCOUNT_ID='fixture', ZOOM_CLIENT_ID='fixture', ZOOM_CLIENT_SECRET='fixture')
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        from app import app
        verify_routes(app)
        asyncio.run(verify_meeting_and_utility_bonds(app))
    finally:
        server.shutdown()
        worker.join()
        `.trim(),
      ],
      {
        cwd: project,
        env: {
          DATABASE_URL: url,
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
          MOLECULE_ACTIVITY_URL: '',
        },
      },
    )
    console.log(
      'The generated Python API verified meeting records, Zoom, leaderboard, and QR code.',
    )

    const daily = '@molecule/api-video-rooms-daily-co'
    const livekit = '@molecule/api-video-rooms-livekit'
    await run(['add', daily, '@molecule/api-workflow-database', '--inject'])
    const workflowRooms = `
import asyncio
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from molecule_api.video_rooms import VideoRooms
from molecule_api.workflow import Workflows

class DailyFixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        request = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        valid = self.path == '/rooms' and self.headers.get('Authorization') == 'Bearer daily-fixture'
        body = json.dumps({'name': request.get('name'), 'url': 'https://example.org/fixture', 'privacy': 'private'}).encode()
        self.send_response(200 if valid else 403)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

async def verify_workflow():
    from app import app
    async with app.router.lifespan_context(app):
        workflows = Workflows(app.state.bonds)
        provider = workflows.get_provider()
        def audit(context):
            context['data']['reviewer'] = 'fixture'
        provider.handlers.register_action('audit', audit)
        workflow = await workflows.create_workflow({'name': 'Generated contract', 'initialState': 'draft', 'states': {'draft': {'transitions': {'approve': {'target': 'done', 'action': 'audit'}}}, 'done': {'transitions': {}}}})
        instance = await workflows.start_instance(workflow['id'])
        done = await workflows.transition(instance['id'], 'approve', {'accepted': True})
        assert done['state'] == 'done' and done['data'] == {'accepted': True, 'reviewer': 'fixture'}
        assert (await workflows.get_history(instance['id']))[0]['data'] == {'accepted': True}
        room = await VideoRooms(app.state.bonds).create_room({'name': 'generated', 'privacy': 'private'})
        assert room['name'] == 'generated' and room['privacy'] == 'private'

with ThreadingHTTPServer(('127.0.0.1', 0), DailyFixture) as server:
    os.environ.update(DAILY_CO_BASE_URL='http://127.0.0.1:' + str(server.server_port), DAILY_CO_API_KEY='daily-fixture')
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        asyncio.run(verify_workflow())
    finally:
        server.shutdown()
        worker.join()
    `.trim()
    const runWorkflowRooms = (script) =>
      execa('uv', ['run', '--locked', '--env-file', '.env', 'python', '-c', script], {
        cwd: project,
        env: {
          DATABASE_URL: url,
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
          MOLECULE_ACTIVITY_URL: '',
        },
      })
    await runWorkflowRooms(workflowRooms)
    await run(['swap', livekit, '--replace', daily, '--no-interactive'])
    await runWorkflowRooms(
      `
import asyncio
import os
from uuid import uuid4
import jwt
from molecule_api.video_rooms import VideoRooms

port = os.environ.get('MOLECULE_TEST_LIVEKIT_PORT')
key = 'devkey' if port else 'fixture-key'
secret = 'secret' if port else 'fixture-key-for-signing-only-for-testing'
os.environ.update(LIVEKIT_URL='http://127.0.0.1:' + (port or '1'), LIVEKIT_API_KEY=key, LIVEKIT_API_SECRET=secret)

async def verify():
    from app import app
    async with app.router.lifespan_context(app):
        rooms = VideoRooms(app.state.bonds)
        name = 'generated-' + uuid4().hex
        if port:
            room = await rooms.create_room({'name': name})
            assert room['privacy'] == 'private' and (await rooms.get_room(name))['name'] == name
            await rooms.delete_room(name)
        token = await rooms.create_meeting_token(name, {'userName': 'Guest'})
        claims = jwt.decode(token, secret, algorithms=['HS256'], issuer=key)
        assert claims['video']['room'] == name and claims['video']['roomJoin'] and not claims['video']['roomAdmin']

asyncio.run(verify())
    `.trim(),
    )
    console.log(
      'The generated Python API verified database workflows and Daily.co to LiveKit swaps.',
    )
    await verifyAdditionalPythonDatabases(root, run)
    await verifyPGliteAndUtilities(root, run)
    await verifyImageAndStaging(root, run)
    await verifyWearablesAndFirmware(root, run)
    await verifyUploadAndTemplateProviders(root, run)
    await verifyDocumentMediaAndGitProviders(root, run)
    await verifyProjectArchivesAndDeployment(root, run)
    await verifyModelHosting(root, run)
    await verifyResourceInfrastructure(root, run)

    await run(['add', '@molecule/api-realtime-rooms', '--inject'])
    let activeRealtime
    for (const transport of ['ws', 'sse', 'socketio']) {
      const provider = `@molecule/api-realtime-${transport}`
      await run(
        activeRealtime
          ? ['swap', provider, '--replace', activeRealtime, '--no-interactive']
          : ['add', provider, '--inject'],
      )
      activeRealtime = provider
      const port = await availablePort()
      const origin = `http://127.0.0.1:${port}`
      await run(
        [
          'check',
          '--steps',
          'serve',
          '--ready',
          `${origin}/health/ready`,
          '--run',
          [process.execPath, file, '--realtime-client', origin, transport].map(shellWord).join(' '),
        ],
        project,
        {
          DATABASE_URL: url,
          REDIS_URL: process.env.MOLECULE_TEST_REDIS_URL,
          MOLECULE_ACTIVITY_URL: '',
          WS_PATH: '/realtime-test',
        },
      )
    }
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'import asyncio',
          'from uuid import uuid4',
          'from app import app',
          'from molecule_api.realtime_rooms import RealtimeRooms',
          'async def verify_rooms():',
          '    async with app.router.lifespan_context(app):',
          '        rooms = app.state.bonds.require("realtime-rooms", as_type=RealtimeRooms)',
          '        host = str(uuid4())',
          '        room = await rooms.create_room({"ownerId": host, "kind": "cli", "capacity": 2})',
          '        try:',
          '            assert (await rooms.assert_can_act(room["id"], host, "host"))["userId"] == host',
          '            assert (await rooms.join_room(room["id"], str(uuid4())))["role"] == "guest"',
          '        finally:',
          '            await rooms.close_room(room["id"])',
          'asyncio.run(verify_rooms())',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: url, MOLECULE_ACTIVITY_URL: '' } },
    )
    await run([
      'swap',
      '@molecule/api-realtime-yjs',
      '--replace',
      activeRealtime,
      '--no-interactive',
    ])
    await execa(
      'uv',
      [
        'run',
        '--locked',
        '--env-file',
        '.env',
        'python',
        '-c',
        [
          'import asyncio',
          'from pycrdt import Doc, Map',
          'from app import app',
          'from molecule_api.bonds.yjs_realtime import YjsRealtime, YJS_UPDATE_EVENT',
          'async def verify_collaboration():',
          '    async with app.router.lifespan_context(app):',
          '        yjs = app.state.bonds.require("realtime", as_type=YjsRealtime)',
          '        room = (await yjs.create_room("Shared draft"))["id"]',
          '        await yjs.join_room(room, "author")',
          '        yjs.pending()',
          '        peer = Doc({"page": Map({"text": "Shared draft"})})',
          '        await yjs.apply_inbound({"roomId": room, "clientId": "author", "event": YJS_UPDATE_EVENT, "data": peer.get_update()})',
          '        await yjs.join_room(room, "reader")',
          '        [snapshot] = yjs.pending()',
          '        draft = Doc({"page": Map()})',
          '        assert snapshot["clientId"] == "reader" and snapshot["event"] == YJS_UPDATE_EVENT',
          '        draft.apply_update(snapshot["data"])',
          '        assert draft["page"].to_py() == {"text": "Shared draft"}',
          'asyncio.run(verify_collaboration())',
        ].join('\n'),
      ],
      { cwd: project, env: { DATABASE_URL: url, MOLECULE_ACTIVITY_URL: '' } },
    )
    console.log(
      'The generated Python API verified WebSocket, SSE, Socket.IO, and Yjs swaps, plus persistent rooms.',
    )

    if (browserKeyDigest === undefined)
      await verifyFullStackMatrix(root, run, url, initialKeyDigest)
  } finally {
    await rm(root, { force: true, recursive: true })
  }
}

if (process.argv[2] === '--client') await exerciseClient(process.argv[3])
else if (process.argv[2] === '--full-client') await exerciseClient(process.argv[3], true)
else if (process.argv[2] === '--browser-client')
  await verifyBrowserClient(process.argv[3], process.argv[4])
else if (process.argv[2] === '--pglite-client') await exercisePGliteClient(process.argv[3])
else if (process.argv[2] === '--oauth-client') await exerciseOAuthClient(process.argv[3])
else if (process.argv[2] === '--billing-client') await exerciseBillingClient(process.argv[3])
else if (process.argv[2] === '--realtime-client')
  await exerciseRealtime(process.argv[3], process.argv[4])
else await verify(process.argv[2])
