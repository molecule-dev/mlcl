import { expect, test } from '@molecule/app-e2e-fixtures-default'

import {
  assertDesktopStickyPositioning,
  assertDesktopSwitchStates,
  assertDesktopTwoWayParity,
  assertEmptyGutterBehavior,
  assertPhoneReadingLineTracking,
  assertPhoneTapDismissal,
  createPhoneTouchContext,
} from './margin-notes-assertions.js'

test.describe('annotated technical docs margin notes', () => {
  test('verifies desktop sticky layout, switch states, two-way hover/focus parity, and empty-gutter behavior', async ({
    page,
  }) => {
    const response = await page.goto('./')
    expect(response?.status() ?? 200).toBeLessThan(400)

    // Scope link lookups to the named navigation landmark so the brand link and primary
    // nav link pointing to the home route never collide in Playwright strict mode.
    const primaryNav = page.getByRole('navigation', { name: 'Primary' })
    await expect(primaryNav).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    const firstDocLink = page.getByRole('article').first().getByRole('link').first()
    await firstDocLink.click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    const root = page.locator('[data-mn-root]').first()
    if ((await root.count()) > 0) {
      if ((await root.getAttribute('data-mn-has-notes')) !== null) {
        await assertDesktopStickyPositioning(page)
        await assertDesktopSwitchStates(page)
        await assertDesktopTwoWayParity(page, { neutralHoverSelector: 'header' })
      }
      await assertEmptyGutterBehavior(page)
    }
  })

  test('verifies phone touch reading-line scroll tracking and tap dismissal', async ({
    browser,
    baseURL,
  }) => {
    // Enable touch support explicitly before using tap() in Playwright.
    const context = await createPhoneTouchContext(browser, { baseURL })
    const page = await context.newPage()
    try {
      const response = await page.goto('./')
      expect(response?.status() ?? 200).toBeLessThan(400)

      const firstDocLink = page.getByRole('article').first().getByRole('link').first()
      await firstDocLink.tap()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

      const annotatedRoot = page.locator('[data-mn-root][data-mn-has-notes]').first()
      if ((await annotatedRoot.count()) > 0) {
        await assertPhoneReadingLineTracking(page)
        await assertPhoneTapDismissal(page)
      } else {
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        )
        expect(overflow).toBeLessThanOrEqual(1)
      }
    } finally {
      await context.close()
    }
  })
})
