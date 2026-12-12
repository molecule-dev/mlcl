import { randomUUID } from 'node:crypto'

import { expect as playwrightExpect, test } from '@playwright/test'

const expect = playwrightExpect.configure({ timeout: 15_000 })

test.use({ browserName: 'chromium', screenshot: 'off', trace: 'off', video: 'off' })

test('Desktop Tauri loopback API auth, profile, and password survive reload', async ({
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
  const fixture = `desktop-${randomUUID()}`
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
  const consoleErrors: string[] = []
  let pageErrors = 0
  const serverErrors: number[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') {
      const text = message.text()
      // Ignore the expected browser network log from the intentional 403 invalid-password check.
      if (!text.includes('403 (Forbidden)')) consoleErrors.push(text)
    }
  })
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
  } finally {
    expect.soft(consoleErrors, 'Browser console errors').toEqual([])
    expect.soft(pageErrors, 'Uncaught browser errors').toBe(0)
    expect.soft(serverErrors, 'Unexpected API server errors').toEqual([])
  }

  if (testInfo.errors.length === 0) {
    const version = browser.version()
    if (!/^\d+(?:\.\d+){1,3}$/.test(version)) throw new Error('Unexpected Chromium version format.')
    await testInfo.attach('chromium-version', { body: version, contentType: 'text/plain' })
  }
})
