/** Verify the generated React app against its own Go API with real Chromium. */
import { randomBytes } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import process from 'node:process'

import { expect, test } from '@playwright/test'

test.use({ screenshot: 'off', trace: 'off', video: 'off', locale: 'en-US' })
test.describe.configure({ retries: 0 })

function localAppBase(): URL {
  let base: URL
  try {
    base = new URL(process.env.APP_BASE ?? '')
  } catch (_error) {
    // URL parsing errors can contain the supplied environment value.
    throw new Error('The browser probe requires a local APP_BASE origin.')
  }
  if (
    base.protocol !== 'http:' ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname) ||
    base.pathname !== '/' ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  ) {
    throw new Error('The browser probe requires a local APP_BASE origin.')
  }
  return base
}

async function journeyStep(label: string, run: () => Promise<void>): Promise<void> {
  await test.step(label, async () => {
    try {
      await run()
    } catch (_error) {
      // Playwright diagnostics can include form input and navigation details.
      throw new Error(`${label} failed.`)
    }
  })
}

test('Go backend browser journey', async ({ browser, page }) => {
  test.setTimeout(60_000)
  const base = localAppBase()
  const database = process.env.MOLECULE_GO_E2E_DATABASE
  const receiptPath = process.env.MOLECULE_GO_E2E_RECEIPT
  if ((database !== 'sqlite' && database !== 'postgresql') || !receiptPath) {
    throw new Error('The browser probe requires a database mode and receipt path.')
  }
  if (
    process.env.MOL_E2E_PROVIDER !== 'playwright' ||
    browser.browserType().name() !== 'chromium'
  ) {
    throw new Error('The browser probe requires Playwright Chromium.')
  }
  const browserVersion = browser.version()
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(browserVersion)) {
    throw new Error('The browser probe could not verify the Chromium version.')
  }
  const cdp = await page.context().newCDPSession(page)

  let pageErrors = 0
  let unexpectedApi5xx = 0
  page.on('pageerror', () => {
    pageErrors++
  })
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (
      url.origin === base.origin &&
      (url.pathname === '/api' || url.pathname.startsWith('/api/')) &&
      response.status() >= 500 &&
      response.status() < 600
    ) {
      unexpectedApi5xx++
    }
  })

  const identity = randomBytes(8).toString('hex')
  const email = `go-browser-${identity}@example.test`
  const password = `gO!${randomBytes(16).toString('hex')}9`
  const wrongPassword = `gO?${randomBytes(16).toString('hex')}7`
  const initialName = `Go browser ${identity}`
  const editedName = `Go profile ${identity}`
  const atRoute = (pathname: string) =>
    page.waitForURL((url) => url.origin === base.origin && url.pathname === pathname)
  const loadRoute = (pathname: string) =>
    page.goto(new URL(pathname, base).href, { waitUntil: 'domcontentloaded' })
  const waitForAPI = (method: string, path: string | RegExp, status?: number) =>
    page.waitForResponse((response) => {
      const url = new URL(response.url())
      return (
        url.origin === base.origin &&
        response.request().method() === method &&
        (typeof path === 'string' ? url.pathname === path : path.test(url.pathname)) &&
        (status === undefined || response.status() === status)
      )
    })
  const reloadSession = async (): Promise<void> => {
    await Promise.all([
      waitForAPI('GET', '/api/users/me', 200),
      cdp.send('Page.reload', { ignoreCache: true }),
    ])
  }
  const expectHome = async (): Promise<void> => {
    await atRoute('/')
    await expect
      .poll(async () =>
        (await page.getByRole('heading', { level: 1 }).allTextContents()).some((text) =>
          text.includes(initialName),
        ),
      )
      .toBe(true)
  }
  const settingsForm = page.locator('[data-mol-id="settings-form"]')
  const settingsName = settingsForm.locator('[data-mol-id="settings-name"]')
  const expectSettingsName = async (name: string): Promise<void> => {
    await atRoute('/settings')
    await expect(settingsName).toBeVisible()
    await expect.poll(async () => (await settingsName.inputValue()) === name).toBe(true)
  }
  const loginForm = page.locator('form').filter({ has: page.locator('#login-email') })
  const submitLogin = async (input: string, status: number): Promise<void> => {
    await loginForm.locator('#login-email').fill(email)
    await loginForm.locator('#login-password').fill(input)
    const [response] = await Promise.all([
      waitForAPI('POST', '/api/users/log-in'),
      loginForm.locator('button[type="submit"]').click(),
    ])
    expect(response.status()).toBe(status)
  }

  await journeyStep('Sign up and reach private home', async () => {
    await loadRoute('/signup')
    const signupForm = page.locator('form').filter({ has: page.locator('#signup-email') })
    await signupForm.locator('#signup-email').fill(email)
    await signupForm.locator('#signup-password').fill(password)
    await signupForm.locator('#signup-name').fill(initialName)
    const [response] = await Promise.all([
      waitForAPI('POST', '/api/users'),
      signupForm.locator('button[type="submit"]').click(),
    ])
    expect(response.status()).toBe(201)
    await expectHome()
  })

  await journeyStep('Restore the session after a hard reload', async () => {
    await reloadSession()
    await expectHome()
  })

  await journeyStep('Save a Settings profile edit and reload', async () => {
    await page.locator('[data-mol-id="user-menu"]').click()
    await page.locator('[data-mol-id="settings-page-link"]').click()
    await expectSettingsName(initialName)
    await settingsName.fill(editedName)
    const [response] = await Promise.all([
      waitForAPI('PATCH', /^\/api\/users\/[a-f0-9-]+$/i),
      settingsForm.locator('[data-mol-id="settings-save"]').click(),
    ])
    expect(response.status()).toBe(200)
    await reloadSession()
    await expectSettingsName(editedName)
  })

  await journeyStep('Sign out through the account menu', async () => {
    await page.locator('[data-mol-id="user-menu"]').click()
    const [response] = await Promise.all([
      waitForAPI('POST', '/api/users/logout'),
      page.locator('[data-mol-id="user-menu-logout"]').click(),
    ])
    expect(response.status()).toBe(200)
    await atRoute('/login')
    await expect(loginForm.locator('#login-email')).toBeVisible()
  })

  await journeyStep('Redirect signed-out Settings access', async () => {
    await loadRoute('/settings')
    await atRoute('/login')
    await expect(loginForm.locator('#login-email')).toBeVisible()
    await expect(settingsForm).toHaveCount(0)
  })

  await journeyStep('Show an error for invalid credentials', async () => {
    await submitLogin(wrongPassword, 403)
    await atRoute('/login')
    const error = loginForm.getByRole('alert')
    await expect(error).toBeVisible()
    await expect(error).toHaveText(/\S/)
    await loadRoute('/settings')
    await atRoute('/login')
    await expect(loginForm.locator('#login-email')).toBeVisible()
    await expect(settingsForm).toHaveCount(0)
  })

  await journeyStep('Sign in and return to Settings', async () => {
    await submitLogin(password, 200)
    await expectSettingsName(editedName)
  })

  await journeyStep('Write browser verification receipt', async () => {
    expect(pageErrors).toBe(0)
    expect(unexpectedApi5xx).toBe(0)
    const receipt = {
      schemaVersion: 1,
      database,
      browser: 'chromium',
      browserVersion,
      checks: {
        signupRedirect: true,
        hardReloadSession: true,
        profilePersistence: true,
        uiLogout: true,
        privateRedirect: true,
        invalidCredentials: true,
        validLogin: true,
      },
      pageErrors,
      unexpectedApi5xx,
    }
    await writeFile(receiptPath, `${JSON.stringify(receipt)}\n`, { flag: 'wx', mode: 0o600 })
  })
})
