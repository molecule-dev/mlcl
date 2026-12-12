import { randomUUID } from 'node:crypto'

import { expect, test } from '@playwright/test'

test('signs up, restores the session, and signs back in through the live API', async ({
  baseURL,
  context,
  page,
}) => {
  test.skip(process.env.MOL_E2E_PROVIDER === 'preview', 'Requires a Chromium browser context')
  const origin = new URL(baseURL!).origin
  const email = `runtime-${randomUUID()}@example.test`
  const initialPassword = `A1!${randomUUID()}`
  let activePassword = initialPassword
  let expected403ConsoleErrors = 0
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const apiErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (expected403ConsoleErrors > 0 && text.includes('status of 403')) {
      expected403ConsoleErrors -= 1
      return
    }
    consoleErrors.push(text)
  })
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.origin === origin && url.pathname.startsWith('/api/') && response.status() >= 500) {
      apiErrors.push(`${response.request().method()} ${url.pathname}: ${response.status()}`)
    }
  })

  const apiResponse = (method: string, pathname: string | RegExp) =>
    page.waitForResponse((response) => {
      const url = new URL(response.url())
      return (
        url.origin === origin &&
        response.request().method() === method &&
        (typeof pathname === 'string' ? url.pathname === pathname : pathname.test(url.pathname))
      )
    })

  await test.step('Register and receive an HTTP-only session cookie', async () => {
    await page.goto('/signup')
    await page.locator('#signup-email').fill(email)
    await page.locator('#signup-password').fill(initialPassword)
    await page.locator('#signup-name').fill('Browser Test')
    const registration = apiResponse('POST', '/api/users')
    await page.locator('form').filter({ has: page.locator('#signup-email') }).locator('button[type="submit"]').click()
    expect((await registration).status()).toBe(201)
    await expect(page).toHaveURL(`${origin}/`)
    expect((await context.cookies(origin)).some((cookie) => cookie.name === 'token' && cookie.httpOnly)).toBe(true)
  })

  await test.step('Reload and restore the same account from the database-backed session', async () => {
    const restored = apiResponse('GET', '/api/users/me')
    await page.reload()
    const response = await restored
    expect(response.status()).toBe(200)
    const { user, props } = await response.json()
    expect(user?.email ?? props?.email).toBe(email)
    await expect(page).toHaveURL(`${origin}/`)
  })

{{#feature settings}}
  await test.step('Save a profile change and read it again after reloading', async () => {
    await page.goto('/settings')
    const name = page.locator('[data-mol-id="settings-name"]')
    await expect(name).toHaveValue('Browser Test')
    await name.fill('Browser Test Updated')
    const saved = apiResponse('PATCH', /^\/api\/users\/[^/]+$/)
    await page.locator('[data-mol-id="settings-save"]').click()
    expect((await saved).status()).toBe(200)
    await page.reload()
    await expect(name).toHaveValue('Browser Test Updated')
  })

  await test.step('Change password through the settings panel', async () => {
    const updatedPassword = `B2@${randomUUID()}`
    await page.locator('[data-mol-id="user-menu"]').click()
    await page.getByRole('button', { name: /change password/i }).click()
    await expect(page.locator('#current-pw')).toBeVisible()
    await page.locator('#current-pw').fill(activePassword)
    await page.locator('#new-pw').fill(updatedPassword)
    const changed = apiResponse('PATCH', /^\/api\/users\/[^/]+\/password$/)
    await page
      .locator('form')
      .filter({ has: page.locator('#new-pw') })
      .locator('button[type="submit"]')
      .click()
    expect((await changed).status()).toBe(200)
    await expect(page.locator('#new-pw')).toBeHidden()
    activePassword = updatedPassword
  })

{{/feature}}
  await test.step('Sign out and confirm that private routes redirect to login', async () => {
    const logout = apiResponse('POST', '/api/users/logout')
{{#feature settings}}
    const logoutButton = page.locator('[data-mol-id="user-menu-logout"]')
    if (!(await logoutButton.isVisible())) {
      await page.locator('[data-mol-id="user-menu"]').click()
    }
    await logoutButton.click()
{{/feature}}
{{^feature settings}}
    await page.locator('[data-mol-id="log-out"]').click()
{{/feature}}
    expect((await logout).ok()).toBe(true)
    await page.goto('/')
    await expect(page).toHaveURL(/\/login(?:\?|$)/)
  })

  await test.step('Reject bad credentials and let the same user sign back in', async () => {
    expect(consoleErrors).toEqual([])
    const submit = page.locator('form').filter({ has: page.locator('#login-email') }).locator('button[type="submit"]')
    await page.locator('#login-email').fill(email)
    const badPassword =
      activePassword === initialPassword ? `${initialPassword}-incorrect` : initialPassword
    await page.locator('#login-password').fill(badPassword)
    expected403ConsoleErrors = 1
    const rejected = apiResponse('POST', '/api/users/log-in')
    await submit.click()
    expect((await rejected).status()).toBe(403)
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page).toHaveURL(/\/login(?:\?|$)/)
    expect((await context.cookies(origin)).some((cookie) => cookie.name === 'token')).toBe(false)

    await page.locator('#login-password').fill(activePassword)
    const loggedIn = apiResponse('POST', '/api/users/log-in')
    await submit.click()
    expect((await loggedIn).status()).toBe(200)
    await expect(page).toHaveURL(`${origin}/`)
  })

  expect(consoleErrors).toEqual([])
  expect(pageErrors).toEqual([])
  expect(apiErrors).toEqual([])
})
