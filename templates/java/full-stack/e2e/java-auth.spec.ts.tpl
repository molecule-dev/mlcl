import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

import { expect as playwrightExpect, test } from '@playwright/test'

const expect = playwrightExpect.configure({ timeout: 15_000 })

// Use Chromium directly, including when another suite uses the IDE preview bond.
test.use({ browserName: 'chromium', screenshot: 'off', trace: 'off', video: 'off' })

test('Java auth and profile survive a browser reload', async ({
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
  const fixture = `java-${randomUUID()}`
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

    if (process.env.MOL_JAVA_E2E_SESSION_RENEWAL === '1') {
      await test.step('Renew an aged session through Chromium cookies', async () => {
        const claims = (token: string) => {
          const [header, payload] = token.split('.')
          if (!header) throw new Error('The session cookie did not contain a JWT header.')
          expect(JSON.parse(Buffer.from(header, 'base64url').toString('utf8')).alg).toBe(
            process.env.MOL_JAVA_E2E_ALGORITHM ?? 'RS256',
          )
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

    if (process.env.MOL_JAVA_E2E_REALTIME === '1') {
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
                  data: { room: string; presence?: { clientId: string }[] }
                }
                if (frame.data.room !== room) return
                if (frame.event === 'molecule:join-denied') {
                  finish(new Error('Realtime room rejected a public join.'))
                }
                if (frame.event === 'molecule:joined') joined.add(socket)
                if (frame.event === 'molecule:presence') {
                  const ids = frame.data.presence?.map((member) => member.clientId) ?? []
                  if (
                    ids.some((id) => typeof id !== 'string' || !id) ||
                    new Set(ids).size !== ids.length
                  ) {
                    finish(new Error('Realtime presence requires unique client IDs.'))
                    return
                  }
                  members = ids.length
                }
                if (joined.size === sockets.length && members === sockets.length) finish()
              })
            }
          })
        }, fixture)
        expect(members).toBe(2)
      })
    }

    if (process.env.MOL_JAVA_E2E_COMMENTS === '1') {
      await test.step('Exercise injected comment CRUD and rate limiting from Chromium', async () => {
        // The default React scaffold has no comments page. Send the requests from its
        // live origin so Chromium authenticates them with the same HttpOnly session cookie.
        const config = JSON.parse(
          await readFile(new URL('../../api/molecule.java.json', import.meta.url), 'utf8'),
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
              const reply = await fetch(target, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ parentId: firstItem.id, body: `${id}-reply` }),
              })
              const replies = await (await fetch(`${firstPath}/replies`)).json()
              const roots = await (await fetch(`${target}?order=asc&limit=1`)).json()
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
                threaded:
                  reply.status === 201 &&
                  replies.total === 1 &&
                  replies.data[0].parentId === firstItem.id &&
                  replies.data[0].body === `${id}-reply` &&
                  roots.total === 2 &&
                  roots.data.length === 1 &&
                  roots.data[0].id === firstItem.id &&
                  replies.data[0].number > roots.data[0].number,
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
            threaded: true,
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

    if (process.env.MOL_JAVA_E2E_SOCIAL === '1') {
      await test.step('Persist bookmarks and reactions through a reload', async () => {
        const saved = await page.evaluate(async (id) => {
          const post = async (path: string, body: Record<string, string>) => {
            const response = await fetch(path, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(body),
            })
            const row = await response.json()
            return { status: response.status, id: row.id }
          }
          const bookmark = { resourceType: 'post', resourceId: id, folder: 'Reading' }
          const reaction = '/api/post/' + encodeURIComponent(id) + '/reactions'
          const first = await post('/api/bookmarks', bookmark)
          const duplicate = await post('/api/bookmarks', bookmark)
          const like = await post(reaction, { type: 'like' })
          return { first, duplicate, like }
        }, fixture)
        expect(saved.first.status).toBe(201)
        expect(saved.first.id).toBeTruthy()
        expect(saved.first).toEqual(saved.duplicate)
        expect(saved.like.status).toBe(201)
        expect(saved.like.id).toBeTruthy()
        await page.reload()
        await expect(accountMenu).toBeVisible()
        const result = await page.evaluate(async (id) => {
          const path = 'post/' + encodeURIComponent(id)
          const reactions = '/api/' + path + '/reactions'
          const get = async (url: string) => (await fetch(url)).json()
          const check = () => get('/api/bookmarks/check/' + path)
          const marked = await check()
          const folders = await get('/api/bookmarks/folders')
          const summary = await get(reactions)
          const removed = await Promise.all(
            ['/api/bookmarks/' + path, reactions + '?type=like'].map(
              async (url) => (await fetch(url, { method: 'DELETE' })).status,
            ),
          )
          return {
            marked,
            folders,
            summary,
            removed,
            cleared: await check(),
            empty: await get(reactions),
          }
        }, fixture)
        expect(result).toEqual({
          marked: { bookmarked: true },
          folders: { folders: ['Reading'] },
          summary: { total: 1, counts: { like: 1 }, userReactions: ['like'] },
          removed: [204, 204],
          cleared: { bookmarked: false },
          empty: { total: 0, counts: {}, userReactions: [] },
        })
      })
    }
    if (process.env.MOL_JAVA_E2E_PERSONAL === '1') {
      await test.step('Persist address defaults and completed tasks across a reload', async () => {
        const created = await page.evaluate(async () => {
          async function send(path: string, method: string, body: Record<string, unknown>) {
            const response = await fetch('/api/' + path, {
              method,
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(body),
            })
            return {
              status: response.status,
              data: response.status === 204 ? null : await response.json(),
            }
          }
          const address = {
            recipientName: 'Ada',
            line1: 'Example Road',
            city: 'London',
            countryIso: 'gb',
            postalCode: 'SW1A 1AA',
            isDefaultShipping: true,
          }
          const first = await send('addresses', 'POST', address)
          const second = await send('addresses', 'POST', { ...address, label: 'Work' })
          const billing = await send('addresses/' + first.data.id + '/default', 'POST', {
            kind: 'billing',
          })
          const task = await send('tasks', 'POST', {
            title: 'Review addresses',
            priority: 2,
            recurrence_rule: 'every 1 week',
          })
          const done = await send('tasks/' + task.data.id, 'PUT', { is_completed: true })
          return {
            statuses: [first.status, second.status, billing.status, task.status, done.status],
            first: first.data.id,
            second: second.data.id,
            task: task.data.id,
            completedAt: done.data.completed_at,
          }
        })
        expect(created.statuses).toEqual([201, 201, 204, 201, 200])
        expect(created.completedAt).toMatch(/^\d{4}-\d\d-\d\dT/)
        await page.reload()
        await expect(accountMenu).toBeVisible()
        const result = await page.evaluate(async (ids) => {
          const addresses = await (await fetch('/api/addresses')).json()
          const tasks = await (await fetch('/api/tasks?completed=true')).json()
          const statuses = []
          for (const path of [
            'tasks/' + ids.task,
            'addresses/' + ids.second,
            'addresses/' + ids.first,
          ])
            statuses.push((await fetch('/api/' + path, { method: 'DELETE' })).status)
          return { addresses: addresses.data, tasks, statuses }
        }, created)
        expect(result.addresses).toMatchObject([
          {
            id: created.second,
            countryIso: 'GB',
            isDefaultShipping: true,
            isDefaultBilling: false,
          },
          { id: created.first, isDefaultShipping: false, isDefaultBilling: true },
        ])
        expect(result.tasks).toMatchObject([
          {
            id: created.task,
            completed: true,
            completed_at: created.completedAt,
            recurring: 'weekly',
          },
        ])
        expect(result.statuses).toEqual([204, 204, 204])
      })
    }
    if (process.env.MOL_JAVA_E2E_PERSONAL === '1') {
      await test.step('Read and export an encrypted journal after reload', async () => {
        const created = await page.evaluate(async () => {
          const response = await fetch('/api/journal/entries', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              title: 'Weekly record',
              body: 'Today I reviewed my tasks.',
              tags: ['review'],
              mood: 'good',
            }),
          })
          return { status: response.status, entry: await response.json() }
        })
        expect(created.status).toBe(201)
        expect(created.entry).toMatchObject({
          title: 'Weekly record',
          body: 'Today I reviewed my tasks.',
          tags: ['review'],
          mood: 'good',
          word_count: 5,
        })
        await page.reload()
        await expect(accountMenu).toBeVisible()
        const result = await page.evaluate(async (id) => {
          const path = '/api/journal/entries/' + id
          const entry = await (await fetch(path)).json()
          const snapshot = await fetch('/api/journal/export/json')
          const exported = await snapshot.json()
          const status = (await fetch(path, { method: 'DELETE' })).status
          const missing = (await fetch(path)).status
          return {
            entry,
            exported,
            status,
            missing,
            disposition: snapshot.headers.get('content-disposition'),
          }
        }, created.entry.id)
        expect(result.entry).toEqual(created.entry)
        expect(result.exported.records).toMatchObject([
          { id: created.entry.id, body: created.entry.body, word_count: 5 },
        ])
        expect(result.disposition).toMatch(/^attachment; filename="journal-\d{4}-\d\d-\d\d\.json"$/)
        expect([result.status, result.missing]).toEqual([204, 404])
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
    if (process.env.MOL_JAVA_E2E_TOTP === '1') {
      await test.step('Enroll a second factor and reject replayed codes', async () => {
        const outcomes = await page.evaluate(
          async ({ email, password }) => {
            const post = (path: string, body: unknown) =>
              fetch(path, {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
              })
            const me = async () => (await fetch('/api/users/me')).json()
            const { props } = await me()
            const path = '/api/users/' + encodeURIComponent(props.id) + '/verify-two-factor'
            const setup = await post(path, { action: 'setup' })
            if (setup.status !== 200 || setup.headers.get('cache-control') !== 'no-store')
              throw new Error('Second factor enrollment failed')
            const { secret, keyUrl, QRImageUrl } = await setup.json()
            if (
              !/^[A-Z2-7]{32}$/.test(secret) ||
              new URL(keyUrl).searchParams.get('secret') !== secret ||
              !QRImageUrl.startsWith('data:image/png;base64,') ||
              !(await me()).hasPendingTwoFactor
            )
              throw new Error('Unexpected enrollment response')
            const bits = Array.from(secret as string, (ch) =>
              'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch).toString(2).padStart(5, '0'),
            ).join('')
            const bytes = Uint8Array.from(bits.match(/.{8}/g)!, (part) => parseInt(part, 2))
            const key = await crypto.subtle.importKey(
              'raw',
              bytes,
              { name: 'HMAC', hash: 'SHA-1' },
              false,
              ['sign'],
            )
            bytes.fill(0)
            const code = async (step: number) => {
              const counter = new DataView(new ArrayBuffer(8))
              counter.setBigUint64(0, BigInt(step))
              const digest = new DataView(await crypto.subtle.sign('HMAC', key, counter))
              return String(
                (digest.getUint32(digest.getUint8(19) & 15) & 0x7fffffff) % 1000000,
              ).padStart(6, '0')
            }
            const previous = await code(Math.floor(Date.now() / 30000) - 1)
            const enable = await post(path, { action: 'enable', token: previous })
            if (enable.status !== 200 || !(await me()).twoFactorEnabled)
              throw new Error('Second factor was not enabled')
            const logout = await post('/api/users/logout', {})
            const login = (twoFactorToken?: string) =>
              post('/api/users/log-in', { email, password, twoFactorToken })
            const challenge = await login()
            const replay = await login(previous)
            const anonymous = await fetch('/api/users/me')
            const step = Math.floor(Date.now() / 30000)
            const accepted = await login(await code(step))
            const disabled = await post(path, { action: 'disable', token: await code(step + 1) })
            return [
              logout.status,
              challenge.status,
              (await challenge.json()).twoFactorRequired,
              replay.status,
              (await replay.json()).errorKey,
              anonymous.status,
              accepted.status,
              disabled.status,
              (await me()).twoFactorEnabled,
            ]
          },
          { email, password: updatedPassword },
        )
        expect(outcomes).toEqual([
          200,
          206,
          true,
          403,
          'user.error.invalidTwoFactorToken',
          401,
          200,
          200,
          false,
        ])
        await expect.poll(hasSessionCookie).toBe(true)
      })
    }
    if (process.env.MOL_JAVA_E2E_OAUTH === '1') {
      await test.step('Exchange an OAuth code through a local PKCE provider', async () => {
        await page.goto('/api/users/oauth/gitlab?redirect_to=%2F')
        const params = new URL(page.url()).searchParams
        const state = params.get('testState')
        const code = params.get('testCode')
        expect(state).toMatch(/^[a-f0-9]{64}$/)
        expect(code).toMatch(/^[a-f0-9]{32}$/)
        const cookies = (await page.context().cookies(origin)).filter((c) =>
          c.name.startsWith('oauth_'),
        )
        expect(cookies).toHaveLength(3)
        expect(cookies.every((c) => c.httpOnly && c.sameSite === 'Lax')).toBe(true)
        const login = await page.evaluate(
          async (body) => {
            const response = await fetch('/api/users/log-in/oauth', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            })
            return { status: response.status, name: (await response.json()).props?.name }
          },
          { server: 'gitlab', state, code },
        )
        expect(login).toEqual({ status: 200, name: 'OAuth Visitor' })
        expect(
          (await page.context().cookies(origin)).some((c) => c.name.startsWith('oauth_')),
        ).toBe(false)
        await page.goto('/')
        await expect(homeHeading('OAuth Visitor')).toBeVisible()
        expect(await hasSessionCookie()).toBe(true)
      })
    }
  } finally {
    expect.soft(pageErrors, 'Uncaught browser errors').toBe(0)
    expect.soft(serverErrors, 'Unexpected API server errors').toEqual([])
  }
  if (testInfo.errors.length === 0) {
    await testInfo.attach('browser-errors', {
      body: JSON.stringify({
        uncaughtPageErrors: pageErrors,
        unexpectedApiServerErrors: serverErrors.length,
      }),
      contentType: 'application/json',
    })
    const version = browser.version()
    if (!/^\d+(?:\.\d+){1,3}$/.test(version)) throw new Error('Unexpected Chromium version format.')
    await testInfo.attach('chromium-version', { body: version, contentType: 'text/plain' })
  }
})
