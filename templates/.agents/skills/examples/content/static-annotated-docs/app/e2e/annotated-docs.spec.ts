import { expect, test } from '@molecule/app-e2e-fixtures-default'
import {
  assertMarginNotesDesktopGeometry,
  assertMarginNotesPhonePanel,
  assertMarginNotesPlainDocument,
  assertMarginNotesSwitchToggle,
  assertMarginNotesTapTargets,
} from '@molecule/app-margin-notes-html/testing'

import { createPhoneTouchContext } from './margin-notes-assertions.js'

/**
 * Set these routes to one annotated fixture (with summaries or provenance notes)
 * and one plain note-free fixture in your built site. Assertions below are
 * mandatory for their chosen fixture: never wrap `[data-mn-root]` checks in
 * `if (count > 0)`, because missing markup or missing notes must fail E2E.
 */
const ANNOTATED_DOC_PATH = './posts/annotated/'
const PLAIN_DOC_PATH = './posts/plain/'

test.describe('annotated technical docs margin notes', () => {
  test('verifies desktop geometry, switch toggles, and tap targets on an annotated document', async ({
    page,
  }) => {
    const homeResponse = await page.goto('./')
    expect(homeResponse?.status() ?? 200).toBeLessThan(400)

    // Scope link lookups to the named navigation landmark so brand and nav links never collide.
    const primaryNav = page.getByRole('navigation', { name: 'Primary' })
    await expect(primaryNav).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    const response = await page.goto(ANNOTATED_DOC_PATH)
    expect(response?.status() ?? 200).toBeLessThan(400)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    // Mandatory: the annotated fixture must mount [data-mn-root][data-mn-has-notes].
    await expect(page.locator('[data-mn-root][data-mn-has-notes]')).toHaveCount(1)

    const geometry = await assertMarginNotesDesktopGeometry(page)
    expect(geometry.checkedNoteCount).toBeGreaterThan(0)
    expect(geometry.horizontalOverflowPx).toBeLessThanOrEqual(1)

    const firstSwitch = page.locator('[data-mn-switches="side"] [data-mn-switch]').first()
    await expect(firstSwitch).toBeVisible()
    const firstKind = await firstSwitch.getAttribute('data-mn-kind')
    expect(firstKind).toBeTruthy()
    const toggled = await assertMarginNotesSwitchToggle(page, firstKind!)
    expect(toggled.noteCount).toBeGreaterThan(0)

    const targets = await assertMarginNotesTapTargets(page)
    expect(targets.checkedCount).toBeGreaterThan(0)
  })

  test('verifies a plain note-free document renders centered prose without gutter or switches', async ({
    page,
  }) => {
    const response = await page.goto(PLAIN_DOC_PATH)
    expect(response?.status() ?? 200).toBeLessThan(400)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    // Mandatory: the plain fixture must mount [data-mn-root] with zero gutters or switches.
    await expect(page.locator('[data-mn-root]')).toHaveCount(1)
    const plain = await assertMarginNotesPlainDocument(page)
    expect(plain.gutterCount).toBe(0)
    expect(plain.switchCount).toBe(0)
    expect(plain.horizontalOverflowPx).toBeLessThanOrEqual(1)
  })

  test('verifies phone touch bottom panel, tap dismissal, and touch target sizes', async ({
    browser,
    baseURL,
  }) => {
    const context = await createPhoneTouchContext(browser, { baseURL })
    const page = await context.newPage()
    try {
      const response = await page.goto(ANNOTATED_DOC_PATH)
      expect(response?.status() ?? 200).toBeLessThan(400)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

      // Mandatory: the annotated fixture must pass phone panel and tap-target assertions.
      await expect(page.locator('[data-mn-root][data-mn-has-notes]')).toHaveCount(1)
      const phone = await assertMarginNotesPhonePanel(page)
      expect(phone.horizontalOverflowPx).toBeLessThanOrEqual(1)
      const targets = await assertMarginNotesTapTargets(page)
      expect(targets.checkedCount).toBeGreaterThan(0)
    } finally {
      await context.close()
    }
  })
})
