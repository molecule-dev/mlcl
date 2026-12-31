/**
 * Smoke: the app renders. Add browser E2E specs here when browser testing is
 * requested or verifying complex UI flows (`npm run test:e2e`).
 *
 * `npm run test:e2e` runs these against the live preview inside a molecule
 * sandbox and against real browsers on your machine (see `./bonds.ts`).
 *
 * Assert on what the app DOES, never on the sample content it ships with. A
 * spec that names a seeded row ("Acme Corp", a demo post's title, "6 items")
 * fails the day that content is replaced, even on an app that is working.
 * Anchor on an accessible role (`page.getByRole('navigation', { name: ... }).getByRole('link', { name: ... })`),
 * a `data-mol-id`, a route, or a non-empty list; avoid bare `header a[href="/"]`
 * or `a[href="/"]`, which collide in strict mode when both the brand link and a
 * primary navigation link point to `/`. When a test needs a specific record,
 * read it from the same endpoint the page reads, or create it through the UI
 * first.
 *
 * Expected HTTP error responses (console guard):
 * `@molecule/app-e2e-fixtures-default` fails any test that emits browser console
 * errors, including unexpected HTTP 401/403/500 responses. A clean signed-out
 * guest page load (`await page.goto('./')`) produces zero 401 responses, so
 * never wrap anonymous navigation in `expectHttpResponse`. Only wrap a step
 * that deliberately triggers a same-origin HTTP error (for example probing a
 * protected endpoint while signed out or submitting invalid credentials)
 * instead of disabling console checks globally. Unexpected 401s or responses
 * outside that phase still fail:
 *
 * ```ts
 * test('deliberate unauthorized action', async ({ page, expectHttpResponse }) => {
 *   // Clean guest load stays outside expectHttpResponse (zero unexpected 401s).
 *   await page.goto('./')
 *   await expectHttpResponse(
 *     { method: 'GET', path: '/api/users/me', status: 401, phase: 'deliberate-unauth-probe', count: 1 },
 *     async () => {
 *       const status = await page.evaluate(async () => (await fetch('/api/users/me')).status)
 *       expect(status).toBe(401)
 *     },
 *   )
 * })
 * ```
 */
import './bonds.js'

import { expect, test } from '@molecule/app-e2e-fixtures-default'

/**
 * `/` may legitimately redirect before anything renders (an AuthGuard sending
 * a signed-out visit to /login, or a locale or onboarding hop). Playwright's
 * goto resolves on the initial document's `load`, BEFORE the client-side
 * redirect has painted. Poll until the page the router actually landed on has
 * text; reading one frame earlier measures the teardown, not the app.
 */
const settledText = (page: { locator: (selector: string) => { innerText(): Promise<string> } }) =>
  page.locator('body').innerText()

test('the home page renders visible content', async ({ page }) => {
  const response = await page.goto('./')
  expect(response?.status() ?? 200).toBeLessThan(400)
  await expect(page.locator('body')).toBeVisible()
  await expect
    .poll(async () => (await settledText(page)).trim().length, { timeout: 15_000 })
    .toBeGreaterThan(0)
})

test('the home page still renders at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }).catch(() => undefined) // a plain tab cannot resize; the IDE can
  const response = await page.goto('./')
  expect(response?.status() ?? 200).toBeLessThan(400)
  await expect
    .poll(async () => (await settledText(page)).trim().length, { timeout: 15_000 })
    .toBeGreaterThan(0)
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)
})
