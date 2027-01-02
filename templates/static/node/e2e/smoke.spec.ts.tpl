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
 * context (`browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })`)
 * or enable `test.use({ hasTouch: true })`.
 */
import './bonds.js'

import { expect, test } from '@molecule/app-e2e-fixtures-default'
{{#feature annotated-summaries}}
import {
  type MarginNotesDesktopPageOptions,
  type MarginNotesDesktopPageResult,
  type MarginNotesPhonePageOptions,
  type MarginNotesPhonePageResult,
  type MarginNotesPlainPageOptions,
  type MarginNotesPlainPageResult,
  verifyMarginNotesDesktopPage,
  verifyMarginNotesPhonePage,
  verifyMarginNotesPlainPage,
} from '@molecule/app-margin-notes-html/testing'

export interface MarginNotesTestResults {
  readonly desktop?: MarginNotesDesktopPageResult
  readonly plain?: MarginNotesPlainPageResult
  readonly phone?: MarginNotesPhonePageResult
}

export interface MarginNotesSharedCaseOptions {
  /** Descriptive test label shown in Playwright output. */
  readonly name: string
  /** Desktop viewport dimensions (defaults to `{ width: 1280, height: 900 }`). */
  readonly desktopViewport?: { readonly width: number; readonly height: number }
  /** Phone viewport dimensions (defaults to `{ width: 390, height: 844 }`). */
  readonly phoneViewport?: { readonly width: number; readonly height: number }
  /** Caller-owned options forwarded to `verifyMarginNotesDesktopPage`. */
  readonly desktop?: Omit<MarginNotesDesktopPageOptions, 'testInfo'>
  /** Caller-owned options forwarded to `verifyMarginNotesPlainPage`. */
  readonly plain?: Omit<MarginNotesPlainPageOptions, 'testInfo'>
  /** Caller-owned options forwarded to `verifyMarginNotesPhonePage`. */
  readonly phone?: Omit<MarginNotesPhonePageOptions, 'testInfo'>
  /** Optional callback for app-specific assertions (copy, links, authorship, disabled JS). */
  readonly afterVerify?: (results: MarginNotesTestResults) => void | Promise<void>
}

export type MarginNotesTestCase =
  | (MarginNotesSharedCaseOptions & {
      /** Relative href to an annotated page (for example `'./posts/guide/'`). */
      readonly annotatedHref: string
      /** Optional relative href to a note-free plain page for prose-scale parity. */
      readonly plainHref?: string
      /** Explicit phone tap expectation: `true` only when a `panel: 'tap'` kind is declared. */
      readonly requireTapKind: boolean
    })
  | (MarginNotesSharedCaseOptions & {
      readonly annotatedHref?: undefined
      /** Relative href to a note-free plain page (for example `'./posts/plain/'`). */
      readonly plainHref: string
      readonly requireTapKind?: false
    })

const RELATIVE_HREF_SENTINEL = 'https://mount.invalid/__mount__/__depth__/'

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code < 0x20 || code === 0x7f) return true
  }
  return false
}

function validateHrefWithinBase(label: string, href: string, base: URL): URL {
  const mountDir = base.pathname.endsWith('/') ? base.pathname : `${base.pathname}/`
  const mountBase = new URL(mountDir, base.origin)
  let resolved: URL
  try {
    resolved = new URL(href, mountBase)
  } catch (error) {
    throw new Error(
      `${label} must be a relative href within "${mountDir}" (for example "./posts/example/"), got "${href}"`,
      { cause: error },
    )
  }
  if (
    resolved.origin !== base.origin ||
    !(resolved.pathname === mountDir || resolved.pathname.startsWith(mountDir))
  ) {
    throw new Error(
      `${label} must be a relative href within "${mountDir}" (for example "./posts/example/"), got "${href}"`,
    )
  }
  return resolved
}

function assertRelativeHref(label: string, href: string): void {
  const trimmed = href.trim()
  if (
    !trimmed ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('\\') ||
    trimmed.includes('\\') ||
    hasControlChars(trimmed) ||
    /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
  ) {
    throw new Error(
      `${label} must be a relative href (for example "./posts/example/"), got "${href}"`,
    )
  }
  const sentinel = new URL(RELATIVE_HREF_SENTINEL)
  validateHrefWithinBase(label, trimmed, sentinel)

  const pathPart = trimmed.split(/[?#]/, 1)[0] ?? ''
  let decoded = pathPart
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string
    try {
      next = decodeURIComponent(decoded)
    } catch (error) {
      throw new Error(
        `${label} must be a valid relative href (for example "./posts/example/"), got "${href}"`,
        { cause: error },
      )
    }
    if (
      next.startsWith('/') ||
      next.includes('\\') ||
      hasControlChars(next) ||
      /^[a-z][a-z0-9+.-]*:/i.test(next)
    ) {
      throw new Error(
        `${label} must be a relative href within the site mount (for example "./posts/example/"), got "${href}"`,
      )
    }
    validateHrefWithinBase(label, next, sentinel)
    if (next === decoded) break
    decoded = next
  }
}

function resolveMountedHref(label: string, href: string, baseURL: string | undefined): string {
  assertRelativeHref(label, href)
  const trimmed = href.trim()
  if (!baseURL) return trimmed
  return validateHrefWithinBase(label, trimmed, new URL(baseURL)).href
}

/**
 * Registers desktop, plain-page, and touch-phone margin-notes verification tests
 * using `@molecule/app-margin-notes-html/testing`. Call this in this file once
 * the site has real routes (do not import a spec from another spec). Keep
 * app-specific assertions (copy, links, authorship, disabled JS) in `afterVerify`
 * or separate tests.
 *
 * @example
 * ```ts
 * registerMarginNotesTests([
 *   {
 *     name: 'annotated guide and plain note',
 *     annotatedHref: './posts/annotated/',
 *     plainHref: './posts/plain/',
 *     requireTapKind: true,
 *     desktop: { scroll: true, checkIds: { geometry: 'CHECK 1', hoverFocus: 'CHECK 2' } },
 *     plain: { checkIds: { plain: 'CHECK 3' } },
 *     phone: { scroll: true, checkIds: { panel: 'CHECK 4' } },
 *   },
 * ])
 * ```
 */
export function registerMarginNotesTests(cases: readonly MarginNotesTestCase[]): void {
  if (cases.length === 0) return
  for (const testCase of cases) {
    if (testCase.annotatedHref !== undefined) {
      assertRelativeHref(`${testCase.name} annotatedHref`, testCase.annotatedHref)
    }
    if (testCase.plainHref !== undefined) {
      assertRelativeHref(`${testCase.name} plainHref`, testCase.plainHref)
    }
    if (testCase.annotatedHref === undefined && testCase.plainHref === undefined) {
      throw new Error(
        `registerMarginNotesTests("${testCase.name}") requires annotatedHref, plainHref, or both`,
      )
    }

    test(testCase.name, async ({ browser, baseURL, page }, testInfo) => {
      const desktopViewport = testCase.desktopViewport ?? { width: 1280, height: 900 }
      const phoneViewport = testCase.phoneViewport ?? { width: 390, height: 844 }
      let desktop: MarginNotesDesktopPageResult | undefined
      let plain: MarginNotesPlainPageResult | undefined
      let phone: MarginNotesPhonePageResult | undefined

      await page.setViewportSize(desktopViewport)

      if (testCase.annotatedHref !== undefined) {
        const annotatedTarget = resolveMountedHref(
          `${testCase.name} annotatedHref`,
          testCase.annotatedHref,
          baseURL,
        )
        const response = await page.goto(annotatedTarget, { waitUntil: 'load' })
        expect(response?.status() ?? 200).toBeLessThan(400)
        const desktopRootSelector = testCase.desktop?.rootSelector ?? '[data-mn-root]'
        await page.locator(desktopRootSelector).and(page.locator('[data-mn-attached]')).waitFor()
        desktop = await verifyMarginNotesDesktopPage(page, {
          ...testCase.desktop,
          testInfo,
        })
        expect(desktop.geometry.typography.notesSmallerThanProse).toBe(true)
        if (desktop.assets) expect(desktop.assets.failedCount).toBe(0)
      }

      if (testCase.plainHref !== undefined) {
        const plainTarget = resolveMountedHref(
          `${testCase.name} plainHref`,
          testCase.plainHref,
          baseURL,
        )
        const response = await page.goto(plainTarget, { waitUntil: 'load' })
        expect(response?.status() ?? 200).toBeLessThan(400)
        const expectedProseFontSizePx =
          testCase.plain?.expectedProseFontSizePx ?? desktop?.geometry.typography.proseFontSizePx
        plain = await verifyMarginNotesPlainPage(page, {
          ...testCase.plain,
          ...(expectedProseFontSizePx !== undefined ? { expectedProseFontSizePx } : {}),
          testInfo,
        })
        expect(plain.plain.gutterCount).toBe(0)
        expect(plain.proseScaleMatched).toBe(true)
      }

      if (testCase.annotatedHref !== undefined) {
        const annotatedTarget = resolveMountedHref(
          `${testCase.name} annotatedHref`,
          testCase.annotatedHref,
          baseURL,
        )
        const phoneCtx = await browser.newContext({
          ...(baseURL ? { baseURL } : {}),
          viewport: phoneViewport,
          hasTouch: true,
          isMobile: true,
        })
        try {
          const phonePage = await phoneCtx.newPage()
          const response = await phonePage.goto(annotatedTarget, { waitUntil: 'load' })
          expect(response?.status() ?? 200).toBeLessThan(400)
          const phoneRootSelector = testCase.phone?.rootSelector ?? '[data-mn-root]'
          await phonePage
            .locator(phoneRootSelector)
            .and(phonePage.locator('[data-mn-attached]'))
            .waitFor()
          phone = await verifyMarginNotesPhonePage(phonePage, {
            ...testCase.phone,
            panel: {
              ...testCase.phone?.panel,
              requireTapKind: testCase.requireTapKind,
            },
            testInfo,
          })
          if (testCase.requireTapKind) {
            expect(phone.panel.dismissVerified).toEqual({
              secondTap: true,
              escape: true,
              dismissButton: true,
            })
          }
        } finally {
          await phoneCtx.close()
        }
      }

      await testCase.afterVerify?.({ desktop, plain, phone })
    })
  }
}
{{/feature}}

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
