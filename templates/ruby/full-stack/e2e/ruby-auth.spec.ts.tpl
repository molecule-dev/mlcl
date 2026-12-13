import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

import { expect as playwrightExpect, test } from '@playwright/test'

const expect = playwrightExpect.configure({ timeout: 15_000 })

// Use Chromium directly, including when another suite uses the IDE preview bond.
test.use({ browserName: 'chromium', screenshot: 'off', trace: 'off', video: 'off' })

test('Ruby auth and profile survive a browser reload', async ({
  browser,
  page,
  context,
  baseURL,
}, testInfo) => {
  test.slow()
  if (!baseURL) throw new Error('Set APP_BASE to the running Vite frontend.')
  const devtools = await context.newCDPSession(page)
  await devtools.send('Network.setCacheDisabled', { cacheDisabled: true })
  const origin = new URL(baseURL).origin
  const fixture = `ruby-${randomUUID()}`
  const email = `${fixture}@example.test`
  const password = randomUUID()
  const updatedPassword = randomUUID()
  const changedName = `${fixture}-updated`
  const submit = page.locator('form button[type="submit"]')
  const homeHeading = (name: string) => page.getByRole('heading', { name: new RegExp(name) })
  const loginEmail = page.locator('#login-email')
  const loginPassword = page.locator('#login-password')
  const accountMenu = page.locator('[data-mol-id="user-menu"]')
  const responseFor = (method: string, pathname: string | RegExp) =>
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
  const serverErrors: number[] = []
  page.on('pageerror', () => pageErrors++)
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.origin === origin && url.pathname.startsWith('/api/') && response.status() >= 500) {
      serverErrors.push(response.status())
    }
  })

  try {
    await test.step('Register through the signup page', async () => {
      await page.goto('/signup')
      await page.locator('#signup-email').fill(email)
      await page.locator('#signup-password').fill(password)
      await page.locator('#signup-name').fill(fixture)
      const registration = responseFor('POST', '/api/users')
      await submit.click()
      const registered = await registration
      expect(registered.status()).toBe(201)
      const lifetime = Number(process.env.JWT_EXPIRES_TIME)
      if (Number.isInteger(lifetime) && lifetime > 0) {
        const definition = (await registered.headerValues('set-cookie')).find((cookie) =>
          /^(?:__Host-)?token=/.test(cookie),
        )
        const maxAge = definition?.match(/;\s*Max-Age=(\d+)(?:;|$)/i)?.[1]
        expect(Number(maxAge)).toBe(lifetime)
      }
      await expect(page).toHaveURL(`${origin}/`)
      await expect(homeHeading(fixture)).toBeVisible()
      expect(await hasSessionCookie()).toBe(true)
    })

    await test.step('Restore the live session on a document reload', async () => {
      const currentUser = responseFor('GET', '/api/users/me')
      await page.reload()
      const restored = await currentUser
      expect(restored.status()).toBe(200)
      expect(Boolean(await restored.request().headerValue('authorization'))).toBe(false)
      await expect(page).toHaveURL(`${origin}/`)
      await expect(homeHeading(fixture)).toBeVisible()
    })

    if (process.env.MOL_RUBY_E2E_SESSION_RENEWAL === '1') {
      await test.step('Renew an aged session through Chromium cookies', async () => {
        const claims = (token: string) => {
          const [, payload] = token.split('.')
          if (!payload) throw new Error('The session cookie did not contain JWT claims.')
          return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
            iat: number
            exp: number
            id: string
            userId: string
            deviceId: string
          }
        }
        const previous = await sessionCookie()
        if (!previous) throw new Error('The browser had no HttpOnly session cookie to renew.')
        const before = claims(previous.value)
        expect(before.id).toBeTruthy()
        expect(before.id).not.toBe(before.deviceId)
        const sessionId = (await context.cookies(origin)).find(
          (cookie) => ['sessionId', '__Host-sessionId'].includes(cookie.name) && cookie.httpOnly,
        )
        expect(sessionId?.value).toBe(before.id)
        const age = Number(process.env.JWT_REFRESH_TIME)
        expect(Number.isInteger(age) && age > 0).toBe(true)
        await expect.poll(() => Date.now() - before.iat * 1000).toBeGreaterThan(age)

        const currentUser = responseFor('GET', '/api/users/me')
        await page.reload()
        const refreshed = await currentUser
        expect(refreshed.status()).toBe(200)
        expect(Boolean(await refreshed.request().headerValue('authorization'))).toBe(false)
        expect(Boolean(await refreshed.headerValue('authorization'))).toBe(false)
        expect(Object.hasOwn(await refreshed.json(), 'accessToken')).toBe(false)
        expect(
          (await refreshed.headerValues('set-cookie')).some(
            (cookie) => /^(?:__Host-)?token=/.test(cookie) && /;\s*HttpOnly(?:;|$)/i.test(cookie),
          ),
        ).toBe(true)
        await expect(homeHeading(fixture)).toBeVisible()
        const renewed = await sessionCookie()
        if (!renewed) throw new Error('Chromium had no renewed HttpOnly session cookie.')
        const after = claims(renewed.value)
        expect(renewed.value !== previous.value).toBe(true)
        expect(after.iat).toBeGreaterThan(before.iat)
        expect(after.exp - after.iat).toBe(before.exp - before.iat)
        expect(
          after.id === before.id &&
            after.userId === before.userId &&
            after.deviceId === before.deviceId,
        ).toBe(true)
      })
    }

    if (process.env.MOL_RUBY_E2E_SESSION_RENEWAL === '1') {
      await test.step('Rename the active device and verify ownership', async () => {
        const session = await sessionCookie()
        if (!session) throw new Error('Missing device session')
        const payload = session.value.split('.')[1]
        if (!payload) throw new Error('Missing device claims')
        const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
          userId: string
          deviceId: string
        }
        const device = await page.evaluate(async (id) => {
          const path = '/api/devices/' + encodeURIComponent(id)
          const updated = await fetch(path, {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name: 'Chromium', userId: 'foreign' }),
          })
          const read = await fetch(path)
          const list = await fetch('/api/devices')
          return {
            statuses: [updated.status, read.status, list.status],
            props: (await read.json()).props,
            rows: await list.json(),
          }
        }, claims.deviceId)
        expect(device.statuses).toEqual([200, 200, 200])
        const expected = { id: claims.deviceId, userId: claims.userId, name: 'Chromium' }
        expect(device.props).toMatchObject(expected)
        expect(device.rows).toEqual([expect.objectContaining(expected)])
      })
    }

    await test.step('Edit and reload the profile settings', async () => {
      const accountLink = page.locator('[data-mol-id="nav-account"]')
      await accountLink.click()
      await expect(page).toHaveURL(`${origin}/settings`)
      await expect(accountLink).toHaveAttribute('aria-current', 'page')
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

    await test.step('Change the password and keep the active browser session', async () => {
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

    if (process.env.MOL_RUBY_E2E_REALTIME === '1') {
      await test.step('Observe shared realtime presence through the Vite WebSocket', async () => {
        const members = await page.evaluate((room) => {
          const endpoint = new URL('/api/realtime', window.location.origin)
          endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:'
          return new Promise<number>((resolve, reject) => {
            const sockets = [new WebSocket(endpoint), new WebSocket(endpoint)]
            const joined = new Set<WebSocket>()
            let members = 0
            let finished = false
            const finish = (error?: Error) => {
              if (finished) return
              finished = true
              clearTimeout(timer)
              sockets.forEach((socket) => socket.close())
              if (error) reject(error)
              else resolve(members)
            }
            const timer = setTimeout(
              () => finish(new Error('Realtime presence timed out.')),
              10_000,
            )
            for (const socket of sockets) {
              socket.addEventListener('error', () => finish(new Error('Realtime socket failed.')))
              socket.addEventListener('open', () => {
                socket.send(JSON.stringify({ event: 'molecule:join', data: { room } }))
              })
              socket.addEventListener('message', ({ data }) => {
                const frame = JSON.parse(data) as {
                  event: string
                  data: { room: string; presence?: unknown[] }
                }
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
    }

    if (process.env.MOL_RUBY_E2E_COMMENTS === '1') {
      await test.step('Exercise injected comment CRUD and rate limiting from Chromium', async () => {
        // The default React scaffold has no comments page. Send the requests from its
        // live origin so Chromium authenticates them with the same HttpOnly session cookie.
        const config = JSON.parse(
          await readFile(new URL('../../api/molecule.ruby.json', import.meta.url), 'utf8'),
        ) as { injected: string[] }
        let articlePath: string | undefined
        try {
          let target = `/api/project/${fixture}/comments`
          if (config.injected.includes('@molecule/api-resource-article')) {
            const article = await page.evaluate(async (title) => {
              const response = await fetch('/api/articles', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ title, body: title, status: 'published' }),
              })
              if (response.status !== 201) {
                throw new Error(`Article fixture creation returned HTTP ${response.status}.`)
              }
              return (await response.json()) as { id: string; slug: string; status: string }
            }, `${fixture}-article`)
            articlePath = `/api/articles/${encodeURIComponent(article.slug)}`
            expect(article.status).toBe('published')
            target = `/api/article/${encodeURIComponent(article.id)}/comments`
          }
          const summary = await page.evaluate(
            async ({ id, target }) => {
              const write = (path: string, method: 'POST' | 'PUT', body: string) =>
                fetch(path, {
                  method,
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ body }),
                })
              const first = await write(target, 'POST', id)
              if (first.status !== 201) return { created: [first.status] }
              const firstItem = (await first.json()) as { id: string }
              const second = await write(target, 'POST', `${id}-second`)
              if (second.status !== 201) return { created: [first.status, second.status] }
              const secondItem = (await second.json()) as { id: string }
              const firstPath = `/api/comments/${encodeURIComponent(firstItem.id)}`
              const secondPath = `/api/comments/${encodeURIComponent(secondItem.id)}`
              const edited = await write(firstPath, 'PUT', `${id}-edited`)
              const read = await fetch(firstPath)
              const persisted = read.ok && (await read.json()).body === `${id}-edited`
              const removed = await fetch(firstPath, { method: 'DELETE' })
              const removedSecond = await fetch(secondPath, { method: 'DELETE' })
              const count = await fetch(`${target}/count`)
              return {
                created: [first.status, second.status],
                remaining: [first, second].map((response) =>
                  Number(response.headers.get('ratelimit-remaining')),
                ),
                edited: edited.status,
                persisted,
                removed: [removed.status, removedSecond.status],
                empty: count.ok && (await count.json()).count === 0,
              }
            },
            { id: fixture, target },
          )
          expect(summary).toEqual({
            created: [201, 201],
            remaining: [99, 98],
            edited: 200,
            persisted: true,
            removed: [204, 204],
            empty: true,
          })
        } finally {
          if (articlePath) {
            const status = await page.evaluate(
              async (path) => (await fetch(path, { method: 'DELETE' })).status,
              articlePath,
            )
            expect.soft(status, 'Delete the published article fixture').toBe(204)
          }
        }
      })
    }

    await test.step('Sign out and clear the browser session', async () => {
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

    await test.step('Require sign-in after browsing to private routes', async () => {
      await page.goto('/settings')
      await expect(page, 'Private settings redirect').toHaveURL(`${origin}/login`)
      await expect(loginEmail, 'Settings redirect renders login').toBeVisible()
      await page.goto('/')
      await expect(page, 'Private home redirect').toHaveURL(`${origin}/login`)
      await expect(loginEmail, 'Home redirect renders login').toBeVisible()
    })

    await test.step('Reject an incorrect password on the login page', async () => {
      await loginEmail.fill(email)
      await loginPassword.fill(password)
      const rejected = responseFor('POST', '/api/users/log-in')
      await submit.click()
      expect((await rejected).status(), 'Incorrect password response').toBe(403)
      await expect(
        page.locator('form').getByRole('alert'),
        'Incorrect password alert',
      ).toBeVisible()
      await expect(page).toHaveURL(`${origin}/login`)
      await expect
        .poll(hasSessionCookie, { message: 'No cookie after incorrect password' })
        .toBe(false)
    })
    await test.step('Sign in with the updated password', async () => {
      await loginPassword.fill(updatedPassword)
      const login = responseFor('POST', '/api/users/log-in')
      await submit.click()
      expect((await login).status(), 'Correct password response').toBe(200)
      await expect(page, 'Redirect after correct password').toHaveURL(`${origin}/`)
      await expect(homeHeading(changedName), 'Profile after correct password').toBeVisible()
      await expect.poll(hasSessionCookie, { message: 'Cookie after correct password' }).toBe(true)
    })
    if (process.env.MOL_RUBY_E2E_FACTOR === '1') {
      await test.step('Verify the authenticator challenge and reject a reused code', async () => {
        const result = await page.evaluate(
          async ({ email, password }) => {
            const post = (
              url: string,
              body: Record<string, unknown>,
              credentials: RequestCredentials = 'same-origin',
            ) =>
              fetch(url, {
                method: 'POST',
                credentials,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
              })
            const { user } = await (await fetch('/api/users/me')).json()
            const route = '/api/users/' + user.id + '/verify-two-factor'
            const setup = await post(route, { action: 'setup' })
            if (!setup.ok) throw new Error('Could not provision the test authenticator')
            const { secret } = await setup.json()
            // Derive the authenticator code independently from Rails using browser Web Crypto.
            const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
            const bits = Array.from(String(secret), (letter) =>
              alphabet.indexOf(letter).toString(2).padStart(5, '0'),
            ).join('')
            const bytes = Uint8Array.from(bits.match(/.{8}/g) ?? [], (byte) =>
              Number.parseInt(byte, 2),
            )
            const key = await crypto.subtle.importKey(
              'raw',
              bytes,
              { name: 'HMAC', hash: 'SHA-1' },
              false,
              ['sign'],
            )
            const code = async (step: number) => {
              const counter = new DataView(new ArrayBuffer(8))
              counter.setUint32(4, step)
              const mac = new DataView(await crypto.subtle.sign('HMAC', key, counter))
              const offset = mac.getUint8(mac.byteLength - 1) & 15
              return String((mac.getUint32(offset) & 0x7fffffff) % 1000000).padStart(6, '0')
            }
            const step = Math.floor(Date.now() / 30000)
            const token = await code(step - 1)
            const enable = await post(route, { action: 'enable', token })
            const challenge = await post('/api/users/log-in', { email, password }, 'omit')
            const replay = await post(
              '/api/users/log-in',
              { email, password, twoFactorToken: token },
              'omit',
            )
            const disable = await post(route, { action: 'disable', token: await code(step) })
            return [
              enable.status,
              challenge.status,
              (await challenge.json()).twoFactorRequired,
              replay.status,
              (await replay.json()).errorKey,
              disable.status,
              (await disable.json()).twoFactorEnabled,
            ]
          },
          { email, password: updatedPassword },
        )
        expect(result).toEqual([
          200,
          206,
          true,
          403,
          'user.error.invalidTwoFactorToken',
          200,
          false,
        ])
        expect(await hasSessionCookie()).toBe(true)
      })
    }
  } finally {
    expect.soft(pageErrors, 'Uncaught browser errors').toBe(0)
    expect.soft(serverErrors, 'Unexpected API server errors').toEqual([])
  }
  if (testInfo.errors.length === 0) {
    const version = browser.version()
    if (!/^\d+(?:\.\d+){1,3}$/.test(version)) throw new Error('Unexpected Chromium version format.')
    await testInfo.attach('chromium-version', { body: version, contentType: 'text/plain' })
  }
})
