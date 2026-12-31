import type { Browser, BrowserContext, BrowserContextOptions } from '@playwright/test'

export {
  assertMarginNotesDesktopGeometry,
  assertMarginNotesPhonePanel,
  assertMarginNotesPlainDocument,
  assertMarginNotesSwitchToggle,
  assertMarginNotesTapTargets,
  type MarginNotesDesktopGeometryOptions,
  type MarginNotesDesktopGeometryResult,
  type MarginNotesPhonePanelOptions,
  type MarginNotesPhonePanelResult,
  type MarginNotesPlainDocumentOptions,
  type MarginNotesPlainDocumentResult,
  type MarginNotesSwitchToggleOptions,
  type MarginNotesSwitchToggleResult,
  type MarginNotesTapTargetsOptions,
  type MarginNotesTapTargetsResult,
} from '@molecule/app-margin-notes-html/testing'

export const PHONE_TOUCH_VIEWPORT = { width: 390, height: 844 } as const

/**
 * Create a touch-enabled mobile Playwright context (`390x844`, `hasTouch: true`,
 * `isMobile: true`) for exercising phone margin-notes panel and tap interactions.
 */
export async function createPhoneTouchContext(
  browser: Browser,
  options: BrowserContextOptions = {},
): Promise<BrowserContext> {
  return browser.newContext({
    viewport: PHONE_TOUCH_VIEWPORT,
    hasTouch: true,
    isMobile: true,
    ...options,
  })
}
