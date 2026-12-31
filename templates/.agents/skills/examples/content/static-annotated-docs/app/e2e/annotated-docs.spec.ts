import { expect, test } from '@molecule/app-e2e-fixtures-default'
import {
  assertMarginNotesDesktopGeometry,
  assertMarginNotesPhonePanel,
  assertMarginNotesPlainDocument,
  assertMarginNotesSwitchToggle,
  assertMarginNotesTapTargets,
} from '@molecule/app-margin-notes-html/testing'

import { createPhoneTouchContext } from './margin-notes-assertions.js'

test.describe('annotated technical docs margin notes', () => {
  test('verifies desktop geometry, switch toggles, tap targets, and plain-document rendering', async ({
    page,
  }) => {
    const response = await page.goto('./')
    expect(response?.status() ?? 200).toBeLessThan(400)

    // Scope link lookups to the named navigation landmark so brand and nav links never collide.
    const primaryNav = page.getByRole('navigation', { name: 'Primary' })
    await expect(primaryNav).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    const firstDocLink = page.getByRole('article').first().getByRole('link').first()
    await firstDocLink.click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    const root = page.locator('[data-mn-root]').first()
    if ((await root.count()) > 0) {
      if ((await root.getAttribute('data-mn-has-notes')) !== null) {
        const geometry = await assertMarginNotesDesktopGeometry(page)
        expect(geometry.checkedNoteCount).toBeGreaterThan(0)
        expect(geometry.horizontalOverflowPx).toBeLessThanOrEqual(1)

        const firstKind = await page
          .locator('[data-mn-switches="side"] [data-mn-switch]')
          .first()
          .getAttribute('data-mn-kind')
        if (firstKind) {
          const toggled = await assertMarginNotesSwitchToggle(page, firstKind)
          expect(toggled.noteCount).toBeGreaterThan(0)
        }
        await assertMarginNotesTapTargets(page)
      } else {
        const plain = await assertMarginNotesPlainDocument(page)
        expect(plain.horizontalOverflowPx).toBeLessThanOrEqual(1)
      }
    }
  })

  test('verifies phone touch bottom panel, tap dismissal, and touch target sizes', async ({
    browser,
    baseURL,
  }) => {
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
        const phone = await assertMarginNotesPhonePanel(page)
        expect(phone.horizontalOverflowPx).toBeLessThanOrEqual(1)
        const targets = await assertMarginNotesTapTargets(page)
        expect(targets.checkedCount).toBeGreaterThan(0)
      } else {
        const plainRoot = page.locator('[data-mn-root]').first()
        if ((await plainRoot.count()) > 0) {
          await assertMarginNotesPlainDocument(page)
        }
      }
    } finally {
      await context.close()
    }
  })
})
