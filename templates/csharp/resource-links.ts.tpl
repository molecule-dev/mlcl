    if (process.env.MOL_CSHARP_E2E_PROJECTS === '1') {
      await test.step('Manage projects and tasks from the signed-in browser', async () => {
        const observed = await page.evaluate(async () => {
          async function call(path: string, method = 'GET', body?: object, status = 200) {
            const response = await fetch('/api/' + path, {
              method,
              ...(body && {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
              }),
            })
            if (response.status !== status) throw new Error(method + ' ' + path + ' returned ' + response.status)
            return status === 204 ? null : (await response.json()) as unknown
          }
          const project = (await call('projects', 'POST', { name: 'Browser project', projectType: 'app' }, 201)) as {id: string}
          const path = 'projects/' + project.id
          await call(path, 'PATCH', { settings: { theme: 'dark' } })
          await call(path, 'PATCH', { name: 'Renamed', settings: { language: 'en' } })
          const saved = await call(path)
          await call('tasks', 'POST', { title: '' }, 400)
          const item = (await call('tasks', 'POST', { title: 'Review', recurrence_rule: 'every 1 week' }, 201)) as { id: string }
          const taskPath = 'tasks/' + item.id
          const reordered = await call('tasks/reorder', 'POST', { tasks: [{ id: item.id, position: 3 }] })
          await call(taskPath, 'PUT', { is_completed: true })
          const completed = await call('tasks?completed=true')
          const remaining = await call('tasks?completed=false')
          await call(taskPath, 'DELETE', undefined, 204)
          const missing = await call(taskPath, 'GET', undefined, 404)
          await call(path, 'DELETE', undefined, 204)
          return { saved, reordered, completed, remaining, missing, projects: await call('projects') }
        })
        expect(observed.saved).toMatchObject({
          name: 'Renamed',
          slug: 'browser-project',
          settings: { theme: 'dark', language: 'en' },
        })
        expect(observed.reordered).toEqual({ updated: 1 })
        expect(observed.completed).toMatchObject([
          { title: 'Review', position: 3, completed: true, recurring: 'weekly' },
        ])
        expect(observed.remaining).toEqual([])
        expect(observed.missing).toEqual({ error: 'Task not found' })
        expect(observed.projects).toEqual([])
      })
    }
    if (process.env.MOL_CSHARP_E2E_LINKS === '1') {
      await test.step('Save bookmarks, follow a post, and toggle reactions', async () => {
        const observed = await page.evaluate(async () => {
          const id = crypto.randomUUID()
          const changes: number[] = []
          async function mutate(path: string, method: string, body?: object): Promise<void> {
            const response = await fetch('/api/' + path, {
              method,
              ...(body && {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
              }),
            })
            changes.push(response.status)
          }
          async function lookup(path: string): Promise<unknown> {
            const response = await fetch('/api/' + path)
            if (!response.ok) throw new Error('Lookup failed for ' + path)
            return response.json()
          }
          const target = 'post/' + id
          const reactions = target + '/reactions'
          async function state() {
            return Promise.all([
              lookup('bookmarks/check/' + target),
              lookup('follow/check/' + target),
              lookup(reactions),
            ])
          }
          await mutate('bookmarks', 'POST', { resourceType: 'post', resourceId: id })
          await mutate('follow/' + target, 'POST')
          await mutate(reactions, 'POST', { type: 'like' })
          const active = await state()
          await mutate('bookmarks/' + target, 'DELETE')
          await mutate('follow/' + target, 'DELETE')
          await mutate(reactions, 'DELETE')
          return { changes, active, cleared: await state() }
        })
        expect(observed.changes).toEqual([201, 201, 201, 204, 204, 204])
        expect(observed.active).toEqual([
          { bookmarked: true },
          { following: true },
          { total: 1, counts: { like: 1 }, userReactions: ['like'] },
        ])
        expect(observed.cleared).toEqual([
          { bookmarked: false },
          { following: false },
          { total: 0, counts: {}, userReactions: [] },
        ])
      })
    }
    if (process.env.MOL_CSHARP_E2E_FACTORS === '1') {
      await test.step('Enroll a TOTP factor and reject code reuse', async () => {
        const observed = await page.evaluate(async () => {
          const session = await fetch('/api/users/me')
          const { user } = (await session.json()) as { user: { id: string } }
          const path = '/api/users/' + user.id + '/verify-two-factor'
          const submitFactor = (action: string, token?: string) =>
            fetch(path, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action, token }),
            })
          const setup = await submitFactor('setup')
          if (!setup.ok) throw new Error('Factor enrollment failed')
          const enrollment = (await setup.json()) as { secret: string; QRImageUrl: string }
          const bits = Array.from(enrollment.secret, (character) =>
            'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(character).toString(2).padStart(5, '0'),
          ).join('')
          const bytes = Uint8Array.from(bits.match(/.{8}/g) ?? [], (octet) => parseInt(octet, 2))
          const key = await crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
          async function code(step: number): Promise<string> {
            const counter = new DataView(new ArrayBuffer(8))
            counter.setBigUint64(0, BigInt(step))
            const digest = new DataView(await crypto.subtle.sign('HMAC', key, counter))
            const offset = digest.getUint8(19) & 15
            return String((digest.getUint32(offset) & 0x7fffffff) % 1000000).padStart(6, '0')
          }
          const step = Math.floor(Date.now() / 30000)
          const first = await code(step - 1)
          const enabled = await submitFactor('enable', first)
          const replay = await submitFactor('disable', first)
          const disabled = await submitFactor('disable', await code(step))
          return {
            qr: enrollment.QRImageUrl.startsWith('data:image/png;base64,'),
            status: [enabled.status, replay.status, disabled.status],
            enabled: (await enabled.json()) as unknown,
            disabled: (await disabled.json()) as unknown,
          }
        })
        expect(observed).toEqual({
          qr: true,
          status: [200, 403, 200],
          enabled: { twoFactorEnabled: true },
          disabled: { twoFactorEnabled: false },
        })
      })
      await test.step('Check OAuth state and reject mismatched callbacks', async () => {
        const start = await context.request.get('/api/users/oauth/google?redirect_to=/login', {
          maxRedirects: 0,
        })
        expect(start.status()).toBe(302)
        const cookies = await context.cookies(origin)
        for (const key of ['oauth_state', 'oauth_verifier', 'oauth_redirect']) {
          expect(cookies.find((cookie) => cookie.name === key)?.httpOnly).toBe(true)
        }
        const callback = await context.request.post('/api/users/log-in/oauth', {
          data: { server: 'google', code: 'fixture', state: 'not-the-issued-state' },
        })
        expect(callback.status()).toBe(403)
        expect(await callback.json()).toMatchObject({ errorKey: 'user.error.oauthStateMismatch' })
        expect((await context.cookies(origin)).some((c) => c.name === 'oauth_state')).toBe(false)
      })
    }
    if (process.env.MOL_CSHARP_E2E_PAYMENTS === '1') {
      await test.step('Verify captured checkout and cancel renewal', async () => {
        const observed = await page.evaluate(async () => {
          async function profile() {
            const response = await fetch('/api/users/me')
            const { user } = (await response.json()) as {
              user: { id: string; planKey?: string; planAutoRenews?: boolean }
            }
            return user
          }
          const prefix = '/api/users/' + (await profile()).id
          const change = (planKey: string) =>
            fetch(prefix + '/plan', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ planKey }),
            })
          const checkout = await change('pro')
          const { checkoutUrl } = (await checkout.json()) as { checkoutUrl: string }
          const session = new URL(checkoutUrl).searchParams.get('sessionId')
          if (!session) throw new Error('Missing capture session')
          const before = await profile()
          const verify = await fetch(
            prefix + '/verify-payment/stripe?token=' + encodeURIComponent(session),
          )
          const active = await profile()
          const cancel = await change('')
          const final = await profile()
          return {
            statuses: [checkout.status, verify.status, cancel.status],
            pending: !before.planKey,
            active: [active.planKey, active.planAutoRenews],
            remaining: [final.planKey, final.planAutoRenews],
          }
        })
        expect(observed).toEqual({
          statuses: [201, 200, 200],
          pending: true,
          active: ['pro', true],
          remaining: ['pro', false],
        })
      })
    }
    if (process.env.MOL_CSHARP_E2E_DEVICE === '1') {
      await test.step('Rename the active device and read its saved name', async () => {
        const observed = await page.evaluate(async () => {
          const devices = (await (await fetch('/api/devices')).json()) as {
            id: string
            isCurrent?: boolean
          }[]
          const current = devices.filter((entry) => entry.isCurrent)
          if (current.length !== 1) throw new Error('Expected exactly one current device')
          const path = '/api/devices/' + current[0].id
          const changed = await fetch(path, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'Chromium' }),
          })
          const details = (await (await fetch(path)).json()) as { props: { name: string } }
          return [changed.status, details.props.name]
        })
        expect(observed).toEqual([200, 'Chromium'])
      })
    }
    if (process.env.MOL_CSHARP_E2E_NOTIFICATIONS === '1') {
      await test.step('Persist notification preferences and check unread count', async () => {
        const observed = await page.evaluate(async () => {
          const path = '/api/me/notification-preferences'
          const changed = await fetch(path, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ comment: { sms: false } }),
          })
          const preferences: unknown = await (await fetch(path)).json()
          const unread: unknown = await (await fetch('/api/notifications/unread-count')).json()
          return { status: changed.status, preferences, unread }
        })
        expect(observed).toEqual({
          status: 200,
          preferences: {
            preferences: { comment: { email: true, push: true, sms: false, inApp: true } },
          },
          unread: { count: 0 },
        })
      })
    }
