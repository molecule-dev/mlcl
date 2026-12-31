import { expect, test } from '@molecule/app-e2e-fixtures-default'

test('signs up, navigates via accessible role locators, logs out, and logs back in', async ({
  page,
  expectHttpResponse,
}) => {
  const uniqueId = crypto.randomUUID()
  const email = `e2e-${uniqueId}@example.test`
  const password = `Pass1!${uniqueId.slice(0, 8)}`

  // Scope expected unauthenticated session probe instead of disabling console checks globally.
  await expectHttpResponse(
    {
      method: 'GET',
      path: '/api/users/me',
      status: 401,
      phase: 'signed-out-signup-load',
      count: { min: 0, max: 2 },
    },
    async () => {
      await page.goto('/signup')
    },
  )

  await page.locator('#signup-email').fill(email)
  await page.locator('#signup-password').fill(password)
  const nameField = page.locator('#signup-name')
  if ((await nameField.count()) > 0) {
    await nameField.fill('Workspace Member')
  }
  await page.getByRole('button', { name: /sign up|create account|register/i }).click()

  // Wait for primary heading and use landmark-scoped role locators so header brand links
  // and navigation links pointing to "/" never trigger strict-mode collisions.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const primaryNav = page.getByRole('navigation').first()
  await expect(primaryNav).toBeVisible()
  const homeNavLink = primaryNav.getByRole('link').first()
  await expect(homeNavLink).toBeVisible()
  await homeNavLink.click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  // Reload to verify the authenticated session persists from the API.
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  // Sign out through the user menu or logout button.
  const userMenu = page.locator('[data-mol-id="user-menu"]')
  if ((await userMenu.count()) > 0) {
    await userMenu.click()
    await page.locator('[data-mol-id="user-menu-logout"]').click()
  } else {
    await page.locator('[data-mol-id="log-out"]').click()
  }

  await page.goto('/login')
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByRole('button', { name: /log in|sign in/i }).click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})
