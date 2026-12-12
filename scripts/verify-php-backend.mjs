/** Exercise the installed CLI, generated Laravel API, and unmodified React application together. */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import { chromium, expect as playwrightExpect } from '@playwright/test'
import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const expect = playwrightExpect.configure({ timeout: 15_000 })
const host = '127.0.0.1'
const fixtureEnv = Object.fromEntries(
  Object.entries(process.env).filter(([name]) =>
    /^(?:PATH|HOME|USER|LANG|TMPDIR|CI|PHP_INI_SCAN_DIR|PHPRC|LD_LIBRARY_PATH|MOLECULE_PHP_PATH|NODE_EXTRA_CA_CERTS|SSL_CERT_FILE|COMPOSER_HOME|COMPOSER_CACHE_DIR|HTTPS?_PROXY|NO_PROXY|NPM_CONFIG_CACHE|npm_config_cache)$/.test(
      name,
    ),
  ),
)

function service(name, protocols) {
  const value = process.env[`MOLECULE_TEST_${name}`]
  assert.ok(value, `Set MOLECULE_TEST_${name} to the local test service.`)
  const url = URL.parse(value)
  assert.ok(
    url && protocols.includes(url.protocol) && [host, 'localhost'].includes(url.hostname),
    `Use a loopback ${name} test service.`,
  )
  return url
}

function environment(database, api) {
  const pg = service('POSTGRESQL_URL', ['postgres:', 'postgresql:'])
  const redis = service('REDIS_URL', ['redis:'])
  const memcached = process.env.MOLECULE_TEST_MEMCACHED_SERVERS
  assert.ok(
    /^(?:127\.0\.0\.1|localhost):\d+$/.test(memcached),
    'Set MOLECULE_TEST_MEMCACHED_SERVERS to a loopback address.',
  )
  const [memcachedHost, memcachedPort] = memcached.split(':')
  return {
    ...fixtureEnv,
    APP_ENV: 'testing',
    APP_DEBUG: 'false',
    REDIS_HOST: redis.hostname,
    REDIS_PORT: redis.port || '6379',
    REDIS_URL: redis.href,
    MEMCACHED_HOST: memcachedHost,
    MEMCACHED_PORT: memcachedPort,
    MEMCACHED_SERVERS: memcached,
    ...(database === 'sqlite'
      ? { DB_DATABASE: join(api, 'database.sqlite') }
      : {
          DB_HOST: pg.hostname,
          DB_PORT: pg.port || '5432',
          DB_DATABASE: decodeURIComponent(pg.pathname.slice(1)),
          DB_USERNAME: decodeURIComponent(pg.username),
          DB_PASSWORD: decodeURIComponent(pg.password),
        }),
  }
}

async function run(cwd, args, env = fixtureEnv) {
  console.log(`mlcl ${args.join(' ')}`)
  const result = await execa(process.execPath, [cli, ...args], {
    cwd,
    env,
    extendEnv: false,
    reject: false,
  })
  if (result.failed) {
    // Report CLI selection and rebuild errors without printing scaffold setup or check output.
    const diagnostic =
      args[0] === 'swap'
        ? result.stderr
            .split('\n')
            .filter((line) =>
              /(?:rebuild|matching active provider|already active|not a PHP provider|unavailable on this PHP backend|not a registered API package|project lock)/i.test(
                line,
              ),
            )
            .join(' ')
            .slice(0, 500)
        : ''
    throw new Error(`mlcl ${args[0]} exited with code ${result.exitCode}. ${diagnostic}`.trim())
  }
  return result.stdout
}

async function port() {
  const server = createServer()
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, host, resolve)
  })
  const { port } = server.address()
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  )
  return port
}

async function ready(url, failures) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (failures.length) throw new Error(failures[0])
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) }).catch(() => undefined)
    await response?.body?.cancel()
    if (response?.ok) return
    await sleep(250)
  }
  throw new Error(`Readiness check failed for ${url}.`)
}

async function verifyServers(project, api, env, database) {
  const [apiPort, realtimePort, vitePort] = await Promise.all([port(), port(), port()])
  const apiAddress = `${host}:${apiPort}`
  const origin = `http://${host}:${vitePort}`
  const addresses = {
    MOLECULE_LISTEN_ADDR: apiAddress,
    MOLECULE_REALTIME_ADDR: `${host}:${realtimePort}`,
  }
  const services = []
  const failures = []
  function start(name, command, args, cwd, environment) {
    const child = execa(command, args, {
      cwd,
      env: { ...environment, ...addresses },
      extendEnv: false,
      reject: false,
      stdio: 'ignore',
    })
    child.then(({ exitCode, signal }) =>
      failures.push(`${name} exited prematurely (${signal ?? exitCode}).`),
    )
    services.push(child)
  }
  try {
    start('Laravel', 'php', ['-S', apiAddress, '-t', 'public', 'public/index.php'], api, env)
    await ready(`http://${apiAddress}/health/ready`, failures)
    if (project === api) return
    start('Realtime', 'php', ['bin/realtime.php'], api, env)
    const vite = join(project, 'node_modules', '.bin', 'vite')
    start(
      'Vite',
      vite,
      ['--host', host, '--port', String(vitePort), '--strictPort'],
      join(project, 'app'),
      fixtureEnv,
    )
    await ready(origin, failures)
    await ready(`${origin}/health/ready`, failures)
    const browser = await chromium.launch({ env: fixtureEnv })
    try {
      const context = await browser.newContext({ baseURL: origin })
      const steps = await verifyJourney(context, origin)
      return { database, browser: 'chromium', browserVersion: browser.version(), steps }
    } finally {
      await browser.close()
    }
  } finally {
    for (const child of services) child.kill('SIGTERM')
    await Promise.all(services)
  }
}

async function verifyJourney(context, origin) {
  const steps = []
  async function step(name, perform) {
    console.log(`Chromium: ${name}`)
    await perform()
    steps.push(name)
  }
  const page = await context.newPage()
  const devtools = await context.newCDPSession(page)
  await devtools.send('Network.setCacheDisabled', { cacheDisabled: true })
  const fixture = `php-${randomUUID()}`
  const email = `${fixture}@example.test`
  const password = randomUUID()
  const updatedPassword = randomUUID()
  const changedName = `${fixture}-updated`
  const submit = page.locator('form button[type="submit"]')
  const homeHeading = (name) => page.getByRole('heading', { name: new RegExp(name) })
  const loginEmail = page.locator('#login-email')
  const loginPassword = page.locator('#login-password')
  const accountMenu = page.locator('[data-mol-id="user-menu"]')
  const responseFor = (method, pathname) =>
    page.waitForResponse((response) => {
      const requestURL = new URL(response.url())
      return (
        requestURL.origin === origin &&
        response.request().method() === method &&
        (typeof pathname === 'string'
          ? requestURL.pathname === pathname
          : pathname.test(requestURL.pathname))
      )
    })
  const sessionCookie = async () =>
    (await context.cookies(origin)).find(
      (cookie) => ['token', '__Host-token'].includes(cookie.name) && cookie.httpOnly,
    )
  const hasSessionCookie = async () => Boolean(await sessionCookie())
  let pageErrors = 0
  const serverErrors = []
  page.on('pageerror', () => pageErrors++)
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.origin === origin && url.pathname.startsWith('/api/') && response.status() >= 500) {
      serverErrors.push(response.status())
    }
  })

  await step('Register through the signup page', async () => {
    await page.goto('/signup')
    await page.locator('#signup-email').fill(email)
    await page.locator('#signup-password').fill(password)
    await page.locator('#signup-name').fill(fixture)
    const registration = responseFor('POST', '/api/users')
    await submit.click()
    const registered = await registration
    expect(registered.status()).toBe(201)
    const { accessToken, props, user } = await registered.json()
    expect(typeof accessToken === 'string' && accessToken.split('.').length === 3).toBe(true)
    expect((await registered.headerValue('authorization')) === `Bearer ${accessToken}`).toBe(true)
    expect((await sessionCookie())?.value === accessToken).toBe(true)
    expect(user.name === fixture && props.id === user.id).toBe(true)
    await expect(page).toHaveURL(`${origin}/`)
    await expect(homeHeading(fixture)).toBeVisible()
    expect(await hasSessionCookie()).toBe(true)
  })

  await step('Restore the live session on a document reload', async () => {
    const currentUser = responseFor('GET', '/api/users/me')
    await page.reload()
    const restored = await currentUser
    expect(restored.status()).toBe(200)
    expect(Boolean(await restored.headerValue('authorization'))).toBe(false)
    expect(Object.hasOwn(await restored.json(), 'accessToken')).toBe(false)
    const cookieHeader = await restored.request().headerValue('cookie')
    expect(/(?:^|;\s*)(?:__Host-)?token=/.test(cookieHeader ?? '')).toBe(true)
    expect(await hasSessionCookie()).toBe(true)
    expect(Boolean(await restored.request().headerValue('authorization'))).toBe(false)
    await expect(page).toHaveURL(`${origin}/`)
    await expect(homeHeading(fixture)).toBeVisible()
  })

  await step('Edit and reload the profile settings', async () => {
    await accountMenu.click()
    const accountLink = page.locator('[data-mol-id="settings-page-link"]')
    await accountLink.click()
    await expect(page).toHaveURL(`${origin}/settings`)
    const profileName = page.locator('[data-mol-id="settings-name"]')
    await expect(profileName).toHaveValue(fixture)
    await profileName.fill(changedName)
    const update = responseFor('PATCH', /^\/api\/users\/[^/]+$/)
    await page.locator('[data-mol-id="settings-save"]').click()
    expect((await update).status()).toBe(200)
    const currentUser = responseFor('GET', '/api/users/me')
    await page.reload()
    expect((await currentUser).status()).toBe(200)
    await expect(profileName).toHaveValue(changedName)
  })

  await step('Change the password and keep the active browser session', async () => {
    await accountMenu.click()
    await page.getByRole('button', { name: /change password/i }).click()
    const dialog = page.getByRole('dialog', { name: /change password/i })
    await dialog.locator('#current-pw').fill(password)
    await dialog.locator('#new-pw').fill(updatedPassword)
    const update = responseFor('PATCH', /^\/api\/users\/[^/]+\/password$/)
    await dialog.getByRole('button', { name: /change password/i }).click()
    expect((await update).status()).toBe(200)
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(`${origin}/settings`)
    expect(await hasSessionCookie()).toBe(true)
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-mol-id="settings-page-link"]')).toBeHidden()
  })

  await step('Observe shared realtime presence through the Vite WebSocket', async () => {
    const members = await page.evaluate((room) => {
      const endpoint = new URL('/api/realtime', globalThis.location.origin)
      endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:'
      return new Promise((resolve, reject) => {
        const sockets = [new globalThis.WebSocket(endpoint), new globalThis.WebSocket(endpoint)]
        const joined = new Set()
        let members = 0
        let finished = false
        const finish = (error) => {
          if (finished) return
          finished = true
          clearTimeout(timer)
          sockets.forEach((socket) => socket.close())
          if (error) reject(error)
          else resolve(members)
        }
        const timer = setTimeout(() => finish(new Error('Realtime presence timed out.')), 10_000)
        for (const socket of sockets) {
          socket.addEventListener('error', () => finish(new Error('Realtime socket failed.')))
          socket.addEventListener('open', () => {
            socket.send(JSON.stringify({ event: 'molecule:join', data: { room } }))
          })
          socket.addEventListener('message', ({ data }) => {
            const frame = JSON.parse(data)
            if (frame.data.room !== room) return
            if (frame.event === 'molecule:join-denied') {
              finish(new Error('Realtime room rejected a public join.'))
            }
            if (frame.event === 'molecule:joined') joined.add(socket)
            if (frame.event === 'molecule:presence') members = frame.data.presence?.length ?? 0
            if (joined.size === sockets.length && members === sockets.length) finish()
          })
        }
      })
    }, fixture)
    expect(members).toBe(2)
  })

  await step('Create, update, read and delete a comment from the React origin', async () => {
    // The default React application has no comments page. Keep requests in Chromium
    // so the same HttpOnly session authenticates every request through Vite.
    const result = await page.evaluate(async (id) => {
      const target = `/api/project/${id}/comments`
      const write = (path, method, body) =>
        fetch(path, {
          method,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ body }),
        })
      const created = await write(target, 'POST', id)
      if (created.status !== 201) return { created: created.status }
      const item = await created.json()
      const path = `/api/comments/${encodeURIComponent(item.id)}`
      const edited = await write(path, 'PUT', `${id}-edited`)
      const read = await fetch(path)
      const persisted = read.ok && (await read.json()).body === `${id}-edited`
      const deleted = await fetch(path, { method: 'DELETE' })
      const count = await fetch(`${target}/count`)
      return {
        created: created.status,
        edited: edited.status,
        read: read.status,
        persisted,
        deleted: deleted.status,
        empty: count.ok && (await count.json()).count === 0,
      }
    }, fixture)
    assert.deepEqual(result, {
      created: 201,
      edited: 200,
      read: 200,
      persisted: true,
      deleted: 204,
      empty: true,
    })
  })

  await step('Reorder and complete an owned task through the React origin', async () => {
    const result = await page.evaluate(async (title) => {
      const write = (path, method, data) =>
        fetch(path, {
          method,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(data),
        })
      const created = await write('/api/tasks', 'POST', { title, recurrence_rule: 'every 2 weeks' })
      if (created.status !== 201) return { created: created.status }
      const task = await created.json()
      const path = `/api/tasks/${encodeURIComponent(task.id)}`
      const reorder = await write('/api/tasks/reorder', 'POST', {
        tasks: [{ id: task.id, position: 2.5 }],
      })
      const update = await write(path, 'PUT', { is_completed: true })
      const list = await fetch('/api/tasks?completed=true')
      const row = list.ok && (await list.json()).find((item) => item.id === task.id)
      const deleted = await fetch(path, { method: 'DELETE' })
      return {
        created: created.status,
        recurring: task.recurring,
        updated: update.status,
        moved: reorder.ok && (await reorder.json()).updated,
        completed: Boolean(row?.completed && row.completed_at && row.title === title),
        position: row?.position,
        deleted: deleted.status,
        missing: (await fetch(path)).status,
      }
    }, fixture)
    assert.deepEqual(result, {
      created: 201,
      recurring: 'weekly',
      updated: 200,
      moved: 1,
      completed: true,
      position: 2.5,
      deleted: 204,
      missing: 404,
    })
  })

  await step('Bookmark, follow and react to an article through the React origin', async () => {
    const result = await page.evaluate(async (id) => {
      const post = (path, data) =>
        fetch('/api/' + path, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(data),
        })
      const read = async (path) => {
        const response = await fetch('/api/' + path)
        if (!response.ok) throw new Error('Read failed for ' + path)
        return response.json()
      }
      const target = 'article/' + id
      const bookmark = { resourceType: 'article', resourceId: id, folder: 'Later' }
      const first = await post('bookmarks', bookmark)
      const duplicate = await post('bookmarks', bookmark)
      const followed = await post('follow/' + target, {})
      const reacted = await post(target + '/reactions', { type: 'star' })
      const reaction = await read(target + '/reactions')
      const active = [
        (await read('bookmarks/check/' + target)).bookmarked,
        (await read('follow/check/' + target)).following,
        (await read(target + '/followers')).total,
      ]
      const removed = []
      for (const path of ['bookmarks/' + target, 'follow/' + target, target + '/reactions']) {
        const response = await fetch('/api/' + path, { method: 'DELETE' })
        removed.push(response.status)
      }
      return {
        created: [first.status, duplicate.status, followed.status, reacted.status],
        same: first.ok && duplicate.ok && (await first.json()).id === (await duplicate.json()).id,
        reaction,
        active,
        removed,
        cleared: [
          (await read('bookmarks/check/' + target)).bookmarked,
          (await read('follow/check/' + target)).following,
          (await read(target + '/reactions')).total,
        ],
      }
    }, randomUUID())
    assert.deepEqual(result, {
      created: [201, 201, 201, 201],
      same: true,
      reaction: { total: 1, counts: { star: 1 }, userReactions: ['star'] },
      active: [true, true, 1],
      removed: [204, 204, 204],
      cleared: [false, false, 0],
    })
  })

  await step('Update inbox and per-topic notification preferences', async () => {
    const state = await page.evaluate(async () => {
      const put = async (path, body) =>
        fetch('/api/' + path, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      const read = async (path) => (await fetch('/api/' + path)).json()
      const inbox = 'notifications/preferences'
      const topic = 'me/notification-preferences'
      const initial = await read(inbox)
      const saved = await put(inbox, { email: false, channels: { release: true } })
      const updated = await read(inbox)
      const perTopic = await put(topic, { release: { push: false } })
      return [
        initial,
        saved.status,
        updated,
        perTopic.status,
        await read(topic),
        await read('notifications/unread-count'),
      ]
    })
    assert.deepEqual(state, [
      { email: true, push: true, sms: false, channels: {} },
      204,
      { email: false, push: true, sms: false, channels: { release: true } },
      200,
      { preferences: { release: { email: true, sms: true, push: false, inApp: true } } },
      { count: 0 },
    ])
  })

  await step('Create a feature flag, manage targeting and remove the flag', async () => {
    const state = await page.evaluate(async (key) => {
      const call = async (method, path, body) =>
        fetch('/api/flags' + path, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      const create = await call('POST', '', { key, name: 'Checkout' })
      const flag = await create.json()
      const path = '/' + flag.id
      const rule = await call('POST', path + '/rules', {
        attribute: 'tier',
        operator: 'eq',
        value: 'pro',
      })
      const target = await rule.json()
      const updated = await (
        await call('PUT', path, { state: 'on', rollout_percentage: 40 })
      ).json()
      const list = await (await call('GET', path + '/rules')).json()
      const removed = await call('DELETE', path + '/rules/' + target.id)
      const deleted = await call('DELETE', path)
      const missing = await call('GET', path)
      return [
        create.status,
        flag.key,
        flag.state,
        rule.status,
        updated.state,
        updated.rollout_percentage,
        list.length,
        list[0].value,
        removed.status,
        deleted.status,
        missing.status,
      ]
    }, fixture)
    assert.deepEqual(state, [201, fixture, 'off', 201, 'on', 40, 1, 'pro', 204, 204, 404])
  })

  await step('Manage an owned project and reject a non-admin catalog write', async () => {
    const state = await page.evaluate(async (name) => {
      const call = async (method, path, body) =>
        fetch('/api/' + path, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      const created = await call('POST', 'projects', { name, projectType: 'full-stack' })
      const project = await created.json()
      const path = 'projects/' + project.id
      const updated = await (await call('PATCH', path, { settings: { theme: 'warm' } })).json()
      const denied = await call('POST', 'products', { name, price: 250, isAdmin: true })
      const deleted = await call('DELETE', path)
      const after = await call('GET', path)
      return [
        created.status,
        project.name,
        project.projectType,
        JSON.parse(updated.settings),
        denied.status,
        (await denied.json()).errorKey,
        deleted.status,
        after.status,
      ]
    }, fixture)
    assert.deepEqual(state, [
      201,
      fixture,
      'full-stack',
      { theme: 'warm' },
      403,
      'product.error.forbidden',
      204,
      403,
    ])
  })

  await step('Publish a property and select a default shipping address', async () => {
    const state = await page.evaluate(async (name) => {
      const call = async (method, path, body) =>
        fetch('/api/' + path, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      const home = await (
        await call('POST', 'properties', {
          name,
          addressLine1: '1 Plaza',
          city: 'Porto',
          countryCode: 'pt',
        })
      ).json()
      const path = 'properties/' + home.id
      const unit = await call('POST', path + '/units', { name: 'Unit A', maxOccupancy: 2 })
      const published = await (await call('PATCH', path, { status: 'active' })).json()
      const guest = await fetch('/api/' + path, { credentials: 'omit' })
      const address = await (
        await call('POST', 'addresses', {
          recipientName: 'Sample',
          line1: '1 Plaza',
          city: 'Porto',
          countryIso: 'pt',
          postalCode: '4000',
        })
      ).json()
      const target = 'addresses/' + address.id
      const selected = await call('POST', target + '/default', { kind: 'shipping' })
      const saved = await (await call('GET', target)).json()
      const a = await call('DELETE', target)
      const p = await call('DELETE', path)
      return [
        home.status,
        unit.status,
        published.unitCount,
        guest.status,
        selected.status,
        saved.countryIso,
        saved.isDefaultShipping,
        saved.isDefaultBilling,
        a.status,
        p.status,
      ]
    }, fixture)
    assert.deepEqual(state, ['draft', 201, 1, 200, 204, 'PT', true, false, 204, 204])
  })

  await step('Sign out and clear the browser session', async () => {
    await accountMenu.click()
    const logout = responseFor('POST', '/api/users/logout')
    await page.locator('[data-mol-id="user-menu-logout"]').click()
    const response = await logout
    expect(response.status(), 'Sign-out response').toBe(200)
    expect(
      (await response.headerValues('set-cookie')).some(
        (cookie) => /^(?:__Host-)?token=/.test(cookie) && /;\s*Max-Age=0(?:;|$)/i.test(cookie),
      ),
      'Sign-out clears the session cookie',
    ).toBe(true)
    await expect(page, 'Redirect after sign-out').toHaveURL(`${origin}/login`)
    await expect.poll(hasSessionCookie, { message: 'No cookie after sign-out' }).toBe(false)
  })

  await step('Require sign-in after browsing to private routes', async () => {
    await page.goto('/settings')
    await expect(page, 'Private settings redirect').toHaveURL(`${origin}/login`)
    await expect(loginEmail, 'Settings redirect renders login').toBeVisible()
    await page.goto('/')
    await expect(page, 'Private home redirect').toHaveURL(`${origin}/login`)
    await expect(loginEmail, 'Home redirect renders login').toBeVisible()
  })

  await step('Reject an incorrect password on the login page', async () => {
    await loginEmail.fill(email)
    await loginPassword.fill(password)
    const rejected = responseFor('POST', '/api/users/log-in')
    await submit.click()
    expect((await rejected).status(), 'Incorrect password response').toBe(403)
    await expect(page.locator('form').getByRole('alert'), 'Incorrect password alert').toBeVisible()
    await expect(page).toHaveURL(`${origin}/login`)
    await expect
      .poll(hasSessionCookie, { message: 'No cookie after incorrect password' })
      .toBe(false)
  })
  await step('Sign in with the updated password', async () => {
    await loginPassword.fill(updatedPassword)
    const login = responseFor('POST', '/api/users/log-in')
    await submit.click()
    expect((await login).status(), 'Correct password response').toBe(200)
    await expect(page, 'Redirect after correct password').toHaveURL(`${origin}/`)
    await expect(homeHeading(changedName), 'Profile after correct password').toBeVisible()
    await expect.poll(hasSessionCookie, { message: 'Cookie after correct password' }).toBe(true)
  })

  await step('Enroll an authenticator and reject a reused code', async () => {
    // Keep the secret and one-time code inside Chromium. Only statuses enter the receipt.
    const result = await page.evaluate(async () => {
      const current = await (await fetch('/api/users/me')).json()
      const path = '/api/users/' + encodeURIComponent(current.user.id) + '/verify-two-factor'
      const post = (body) =>
        fetch(path, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
      const setup = await post({ action: 'setup' })
      if (!setup.ok) return { setup: setup.status }
      const { secret, QRImageUrl, keyUrl } = await setup.json()
      const qr =
        QRImageUrl.startsWith('data:image/png;base64,') &&
        new URL(keyUrl).searchParams.get('secret') === secret
      const bits = Array.from(secret, (c) =>
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'),
      ).join('')
      const bytes = Uint8Array.from(bits.match(/.{8}/g), (b) => parseInt(b, 2))
      const key = await globalThis.crypto.subtle.importKey(
        'raw',
        bytes,
        { name: 'HMAC', hash: 'SHA-1' },
        false,
        ['sign'],
      )
      const counter = new DataView(new ArrayBuffer(8))
      counter.setBigUint64(0, BigInt(Math.floor(Date.now() / 30000)))
      const digest = new DataView(await globalThis.crypto.subtle.sign('HMAC', key, counter))
      const token = String(
        (digest.getUint32(digest.getUint8(19) & 15) & 0x7fffffff) % 1000000,
      ).padStart(6, '0')
      const enabled = await post({ action: 'enable', token })
      const replay = await post({ action: 'disable', token })
      const state = await (await fetch('/api/users/me')).json()
      return {
        setup: setup.status,
        qr,
        enabled: enabled.status,
        replay: replay.status,
        active: state.twoFactorEnabled,
        pending: state.hasPendingTwoFactor,
      }
    })
    assert.deepEqual(result, {
      setup: 200,
      qr: true,
      enabled: 200,
      replay: 403,
      active: true,
      pending: false,
    })
  })

  assert.equal(pageErrors, 0, 'Uncaught browser errors')
  assert.deepEqual(serverErrors, [], 'Unexpected API server errors')
  return steps
}

async function inspectBindings(api, env, database) {
  const script = String.raw`
    $app = require 'bootstrap/app.php';
    $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
    $registry = $app->make(Molecule\Bonds::class);
    $active = ['database' => $app->make('db')->connection()->getDriverName()];
    $active['datastore'] = class_basename($app->make(Molecule\Core\DataStore::class));
    foreach ([
        'cache','queue','email','analytics','secrets','uploads','jwt','fx-rates','crypto-prices',
        'two-factor','http-client','logger','error-tracking','ai-embeddings','sms','audit','geolocation','ai-translation','permissions','web-search','ocr','content-classifier','search','feature-flags','notification-center','monitoring','upstream-balancer','scheduler','instance-leadership','pdf','image','templating',
    ] as $name) {
        $binding = $app->make('molecule.'.$name);
        if ($binding !== $registry->get($name)) exit(1);
        $active[$name] = class_basename($binding);
    }
    foreach (['oauth','notifications','git-provider'] as $category) {
        foreach ($registry->getAll($category) as $name => $binding) {
            if ($binding !== $app->make('molecule.'.$category.'.'.$name)) exit(1);
            $active[$category][$name] = class_basename($binding);
        }
    }
    echo json_encode($active, JSON_THROW_ON_ERROR);
  `
  const probe = await execa('php', ['-r', script], {
    cwd: api,
    env,
    extendEnv: false,
    reject: false,
  })
  assert.ok(!probe.failed, 'Laravel could not resolve the selected providers')
  const bindings = JSON.parse(probe.stdout)
  const sqlite = database === 'sqlite'
  assert.deepEqual(bindings, {
    database: sqlite ? 'sqlite' : 'pgsql',
    datastore: sqlite ? 'SqliteStore' : 'PostgresStore',
    cache: sqlite ? 'MemcachedCache' : 'RedisCache',
    queue: sqlite ? 'QueueProvider' : 'RedisQueueProvider',
    email: sqlite ? 'Mailgun' : 'SendGrid',
    analytics: sqlite ? 'Axiom' : 'Mixpanel',
    secrets: sqlite ? 'Environment' : 'Doppler',
    uploads: sqlite ? 'FilesystemUploads' : 'S3Uploads',
    jwt: sqlite ? 'JsonWebToken' : 'WebCryptoJwt',
    'fx-rates': sqlite ? 'Ecb' : 'OpenExchange',
    'crypto-prices': sqlite ? 'CoinGecko' : 'CoinMarketCap',
    'two-factor': 'Totp',
    'http-client': sqlite ? 'FetchClient' : 'AxiosClient',
    logger: sqlite ? 'ConsoleLogger' : 'Loglevel',
    'error-tracking': 'ConsoleTracker',
    permissions: sqlite ? 'CustomPermissions' : 'CasbinPermissions',
    scheduler: sqlite ? 'DefaultScheduler' : 'PostgresScheduler',
    'instance-leadership': 'PostgresLeadership',
    pdf: 'HostedPdf',
    image: 'HostedImage',
    templating: 'Handlebars',
    search: sqlite ? 'SqliteSearch' : 'PostgresSearch',
    'feature-flags': 'DatabaseFlags',
    'notification-center': 'DatabaseNotificationCenter',
    monitoring: 'DefaultMonitoring',
    'upstream-balancer': 'DefaultBalancer',
    ocr: sqlite ? 'TextractOcr' : 'HostedOcr',
    'content-classifier': sqlite ? 'OpenaiClassifier' : 'HostedClassifier',
    'web-search': sqlite ? 'BraveWebSearch' : 'HostedWebSearch',
    sms: sqlite ? 'Twilio' : 'Vonage',
    audit: sqlite ? 'FileAudit' : 'DatabaseAudit',
    geolocation: sqlite ? 'Photon' : 'Nominatim',
    'ai-translation': sqlite ? 'GoogleTranslation' : 'DeepLTranslation',
    'ai-embeddings': sqlite ? 'OpenAIEmbeddings' : 'HostedEmbeddings',
    notifications: sqlite ? { webhook: 'WebhookNotifications' } : { slack: 'SlackNotifications' },
    'git-provider': sqlite ? { github: 'GitHubHost' } : { gitlab: 'GitLabHost' },
    oauth: {
      google: 'GoogleOAuth',
      microsoft: 'MicrosoftOAuth',
      apple: 'AppleOAuth',
      ...(sqlite ? { discord: 'DiscordOAuth' } : { slack: 'SlackOAuth' }),
    },
  })
  return bindings
}

async function verifyScaffold(root, shape) {
  const fullStack = shape === 'full-stack'
  const project = join(root, `php-${shape}`)
  const api = fullStack ? join(project, 'api') : project
  const manifest = async () => JSON.parse(await readFile(join(api, 'molecule.php.json'), 'utf8'))
  await run(root, [
    'create',
    project,
    fullStack ? '--backend' : '--language',
    'php',
    '--type',
    shape,
    '--no-interactive',
    '--no-verify',
    '--json',
  ])
  const { runtime, database } = await manifest()
  if (!process.env.MOLECULE_PHP_PATH) assert.match(runtime, /^[a-f0-9]{40}$/)
  assert.equal(database, '@molecule/api-database-sqlite')
  const pairs = [
    ['database-sqlite', 'database-postgresql'],
    ['scheduler-default', 'scheduler-postgresql'],
    ['search-sqlite', 'search-postgres'],
    ['cache-memcached', 'cache-redis'],
    ['queue-memory', 'queue-redis'],
    ['emails-mailgun', 'emails-sendgrid'],
    ['analytics-axiom', 'analytics-mixpanel'],
    ['secrets-env', 'secrets-doppler'],
    ['uploads-filesystem', 'uploads-s3'],
    ['jwt-jsonwebtoken', 'jwt-webcrypto'],
    ['oauth-discord', 'oauth-slack'],
    ['fx-rates-ecb', 'fx-rates-openexchange'],
    ['crypto-prices-coingecko', 'crypto-prices-coinmarketcap'],
    ['http-fetch', 'http-axios'],
    ['logger-console', 'logger-loglevel'],
    ['ocr-textract', 'ocr-molecule'],
    ['content-moderation-openai', 'content-moderation-molecule'],
    ['permissions-custom', 'permissions-casbin'],
    ['web-search-brave', 'web-search-molecule'],
    ['audit-file', 'audit-database'],
    ['sms-twilio', 'sms-vonage'],
    ['geolocation-photon', 'geolocation-nominatim'],
    ['ai-translation-google', 'ai-translation-deepl'],
    ['notifications-webhook', 'notifications-slack'],
    ['git-provider-github', 'git-provider-gitlab'],
    ['ai-embeddings-openai', 'ai-embeddings-molecule'],
  ].map((pair) => pair.map((name) => `@molecule/api-${name}`))
  const comment = '@molecule/api-resource-comment'
  const realtime = '@molecule/api-realtime-ws'
  await run(project, ['add', comment])
  const declaredOnly = await manifest()
  assert.ok(declaredOnly.declared.includes(comment))
  assert.ok(!declaredOnly.injected.includes(comment))
  const additions = [
    comment,
    realtime,
    '@molecule/api-oauth-google',
    '@molecule/api-two-factor-otplib',
    '@molecule/api-resource-task',
    '@molecule/api-resource-bookmark',
    '@molecule/api-resource-follow',
    '@molecule/api-resource-reaction',
    '@molecule/api-resource-notification',
    '@molecule/api-notifications-preferences',
    '@molecule/api-notification-center-database',
    '@molecule/api-resource-feature-flag',
    '@molecule/api-resource-project',
    '@molecule/api-resource-product',
    '@molecule/api-resource-property',
    '@molecule/api-resource-address',
    '@molecule/api-instance-leadership-postgresql',
    '@molecule/api-pdf-molecule',
    '@molecule/api-image-molecule',
    '@molecule/api-templating-handlebars',
    '@molecule/api-feature-flags-database',
    '@molecule/api-monitoring-default',
    '@molecule/api-upstream-balancer-default',
    '@molecule/api-oauth-microsoft',
    '@molecule/api-oauth-apple',
    '@molecule/api-error-tracking-console',
    ...pairs.slice(1).map(([first]) => first),
  ]
  await run(project, ['add', ...additions, '--inject'])
  const initial = await manifest()
  for (const name of additions) assert.ok(initial.injected.includes(name), `Missing ${name}`)

  await assert.rejects(run(project, ['swap', pairs[1][1], '--replace', pairs[0][0]]))
  assert.deepEqual(await manifest(), initial, 'Cross-category swap mutated the project')

  async function swap(from, to) {
    await run(project, ['swap', to, '--replace', from])
    const state = await manifest()
    assert.ok(!state.injected.includes(from), `${from} remained active`)
    assert.ok(state.injected.includes(to) && state.declared.includes(to), `${to} not activated`)
    assert.ok(state.injected.includes(comment) && state.injected.includes(realtime))
  }

  const cases = []
  for (const provider of ['sqlite', 'postgresql']) {
    if (provider === 'postgresql') {
      for (const [from, to] of pairs) await swap(from, to)
    }
    assert.equal((await manifest()).database, `@molecule/api-database-${provider}`)
    const env = environment(provider, api)
    const migration = await execa('php', ['bin/migrate.php'], {
      cwd: api,
      env,
      extendEnv: false,
      reject: false,
    })
    assert.ok(!migration.failed, `Migration failed for ${provider}`)
    const bindings = await inspectBindings(api, env, provider)
    const steps = ['typecheck', 'lint', 'unit']
    const check = JSON.parse(
      await run(project, ['check', '--steps', steps.join(','), '--json'], env),
    )
    const checks = fullStack ? steps.flatMap((name) => [`${name} (api)`, `${name} (app)`]) : steps
    for (const name of checks) {
      const result = check.results.find((item) => item.name === name)
      if (result?.status !== 'passed') {
        // Report affected source files without exposing raw process output or fixture secrets.
        const log = result?.logPath ? await readFile(result.logPath, 'utf8').catch(() => '') : ''
        const files = [...new Set(log.match(/[a-zA-Z0-9_-]+\.(?:php|tsx?)\b/g) ?? [])]
        assert.fail(`mlcl check ${name}: ${result?.status ?? 'missing'} ${files.join(', ')}`)
      }
    }
    assert.equal(check.ok, true)
    const result = await verifyServers(project, api, env, provider)
    if (fullStack) cases.push({ ...result, checks, bindings })
  }
  for (const [from, to] of pairs) await swap(to, from)
  assert.deepEqual(await manifest(), initial, 'Provider round trip changed project state')
  return { runtime, cases }
}

assert.deepEqual(process.argv.slice(2), ['--scaffold', '--browser'], 'Use --scaffold --browser')
const root = await mkdtemp(join(tmpdir(), 'mlcl-php-'))
try {
  const api = await verifyScaffold(root, 'api')
  const fullStack = await verifyScaffold(root, 'full-stack')
  assert.equal(api.runtime, fullStack.runtime)
  assert.deepEqual(
    fullStack.cases.map((item) => item.database),
    ['sqlite', 'postgresql'],
  )
  const receipt = {
    schemaVersion: 1,
    mode: 'client-e2e',
    framework: 'react',
    appServer: 'vite',
    apiServer: 'laravel',
    runtime: fullStack.runtime,
    playwrightVersion: createRequire(import.meta.url)('@playwright/test/package.json').version,
    cases: fullStack.cases,
  }
  const output = process.env.MOLECULE_PHP_BROWSER_RECEIPT
  const json = JSON.stringify(receipt, null, 2)
  if (output) await writeFile(output, json + '\n', { mode: 0o600, flag: 'wx' })
  console.log(json)
} finally {
  await rm(root, { force: true, recursive: true })
}
