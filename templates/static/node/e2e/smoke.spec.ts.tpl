/**
 * Smoke tests for the built static site (`npm run test:e2e`).
 *
 * `playwright.config.ts` builds `dist/` and serves it under `BASE_PATH`.
 * Use relative paths (`./`) so tests pass at both root (`/`) and mounted
 * subpaths (`/blog/`).
 *
 * Prefer accessible role locators (for example
 * `page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Posts' })`)
 * over broad selectors like `header a[href="/"]`, which collide in strict mode
 * when both the brand link and a primary navigation link point to the home page.
 *
 * For phone touch specs that call `page.tap()`, create a touch-enabled browser
 * context (`browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })`)
 * or enable `test.use({ hasTouch: true })`.
 */
import './bonds.js'

import { expect, test } from '@molecule/app-e2e-fixtures-default'

test('the home page renders visible content and accessible navigation', async ({ page }) => {
  const response = await page.goto('./')
  expect(response?.status() ?? 200).toBeLessThan(400)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const primaryNav = page.getByRole('navigation', { name: 'Primary' })
  await expect(primaryNav).toBeVisible()
  await expect(primaryNav.getByRole('link', { name: 'Posts' })).toBeVisible()
})

test('the home page fits phone width without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }).catch(() => undefined)
  const response = await page.goto('./')
  expect(response?.status() ?? 200).toBeLessThan(400)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)
})
