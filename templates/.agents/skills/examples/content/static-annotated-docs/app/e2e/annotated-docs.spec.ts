import { expect, test } from '@molecule/app-e2e-fixtures-default'
import {
  getMarginNotesReadingLineTop,
  scrollMarginNotesSectionIntoView,
} from '@molecule/app-margin-notes-html'

test.describe('annotated technical docs margin notes', () => {
  test('navigates with accessible role locators and switches desktop margin notes', async ({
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

    const summarySwitch = page.locator('[data-mol-id="margin-notes-switch-side-summary"]')
    if ((await summarySwitch.count()) > 0) {
      await expect(summarySwitch).toHaveAttribute('aria-checked', 'true')
      await summarySwitch.click()
      await expect(summarySwitch).toHaveAttribute('aria-checked', 'false')
    }
  })

  test('tracks active section on phone viewports using the reading-line contract', async ({
    browser,
    baseURL,
  }) => {
    // Enable touch support explicitly before using tap() in Playwright.
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    try {
      const response = await page.goto('./')
      expect(response?.status() ?? 200).toBeLessThan(400)

      const firstDocLink = page.getByRole('article').first().getByRole('link').first()
      await firstDocLink.tap()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

      const readingState = await page.evaluate(
        ({ readTopSource, scrollIntoViewSource }) => {
          const root = document.querySelector<HTMLElement>('[data-mn-root]')
          const secondRow = document.querySelectorAll<HTMLElement>('[data-mn-row]')[1]
          if (!root || !secondRow) return { hasSecondRow: false, topPad: 0 }

          const readTop = new Function(`return (${readTopSource})`)() as (el: HTMLElement) => number
          const scrollSection = new Function(`return (${scrollIntoViewSource})`)() as (
            target: HTMLElement,
          ) => void

          const topPad = readTop(root)
          scrollSection(secondRow)
          return { hasSecondRow: true, topPad }
        },
        {
          readTopSource: getMarginNotesReadingLineTop.toString(),
          scrollIntoViewSource: scrollMarginNotesSectionIntoView.toString(),
        },
      )

      if (readingState.hasSecondRow) {
        expect(readingState.topPad).toBeGreaterThanOrEqual(0)
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)
    } finally {
      await context.close()
    }
  })
})
