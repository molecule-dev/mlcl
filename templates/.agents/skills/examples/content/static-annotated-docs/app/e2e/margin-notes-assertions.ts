import type {
  Browser,
  BrowserContext,
  BrowserContextOptions,
  Locator,
  Page,
} from '@playwright/test'

import { expect } from '@molecule/app-e2e-fixtures-default'
import {
  getMarginNotesReadingLineTop,
  scrollMarginNotesSectionIntoView,
} from '@molecule/app-margin-notes-html'

export const PHONE_TOUCH_VIEWPORT = { width: 390, height: 844 } as const

export interface MarginNotesAssertionOptions {
  /** CSS selector for the layout root (defaults to `'[data-mn-root]'`). */
  readonly rootSelector?: string
}

export interface DesktopParityOptions extends MarginNotesAssertionOptions {
  /** Neutral non-target element hovered to clear pointer state between assertions. */
  readonly neutralHoverSelector?: string
}

export interface PhoneTrackingOptions extends MarginNotesAssertionOptions {
  /** Explicit 0-based `[data-mn-row]` index to scroll into reading position. */
  readonly targetRowIndex?: number
  /** Fail if fewer than 2 rows exist on the page (defaults to `false`). */
  readonly requireMultiRow?: boolean
  /** Breathing room below `--mn-sticky-top` passed to `scrollMarginNotesSectionIntoView`. */
  readonly margin?: number
}

export interface PhoneTapDismissalOptions extends MarginNotesAssertionOptions {
  /** Fail if the page has no tap-kind target to exercise (defaults to `false`). */
  readonly requireTapNote?: boolean
}

/**
 * Create a touch-enabled phone Playwright context (`390x844`, `hasTouch: true`,
 * `isMobile: true`) so `locator.tap()` and mobile reading-band interactions run
 * cleanly in Chromium.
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

/**
 * Measure the resolved pixel reading-line offset (`--mn-sticky-top`) on the
 * page using `@molecule/app-margin-notes-html`'s `getMarginNotesReadingLineTop`
 * directly via `locator.evaluate` (zero `new Function`, strict-CSP safe).
 */
export async function measureMarginNotesReadingLineTop(
  page: Page,
  rootSelector = '[data-mn-root]',
): Promise<number> {
  const root = page.locator(rootSelector).first()
  await expect(root).toBeVisible()
  return root.evaluate(getMarginNotesReadingLineTop as (el: SVGElement | HTMLElement) => number)
}

/**
 * Scroll a `[data-mn-row]` into the active mobile reading band using the real
 * `getMarginNotesReadingLineTop` and `scrollMarginNotesSectionIntoView`
 * helpers from `@molecule/app-margin-notes-html`, then wait for animation
 * frames so `IntersectionObserver` and panel updates settle.
 */
export async function scrollMarginNotesRowIntoReadingPosition(
  page: Page,
  rowIndex: number,
  options: { readonly rootSelector?: string; readonly margin?: number } = {},
): Promise<{ readonly topPad: number; readonly scrollY: number; readonly rowId: string } | null> {
  const rootSelector = options.rootSelector ?? '[data-mn-root]'
  const safeIndex = Math.max(0, Math.floor(rowIndex))
  const safeMargin = Math.max(0, Math.floor(options.margin ?? 8))
  const expression = `(() => {
    const resolveRowAnchor = (row) =>
      row.querySelector('[data-mn-prose] > [data-mn-block]:first-child > :is(h1,h2,h3,h4,h5,h6)') ??
      row.querySelector('[data-mn-prose]') ??
      row;
    const getMarginNotesReadingLineTop = (${getMarginNotesReadingLineTop.toString()});
    const scrollMarginNotesSectionIntoView = (${scrollMarginNotesSectionIntoView.toString()});
    const root = document.querySelector(${JSON.stringify(rootSelector)});
    if (!root) return null;
    const rows = root.querySelectorAll('[data-mn-row]');
    const row = rows[${safeIndex}];
    if (!row) return null;
    const topPad = getMarginNotesReadingLineTop(root);
    const scrollY = scrollMarginNotesSectionIntoView(row, { margin: ${safeMargin} });
    return {
      topPad,
      scrollY,
      rowId: row.getAttribute('data-mn-row') ?? '',
    };
  })()`

  const result = await page.evaluate<{ topPad: number; scrollY: number; rowId: string } | null>(
    expression,
  )
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  )
  return result
}

async function movePointerAway(page: Page, neutralHoverSelector?: string): Promise<void> {
  if (neutralHoverSelector) {
    const neutral = page.locator(neutralHoverSelector).first()
    if ((await neutral.count()) > 0 && (await neutral.isVisible())) {
      await neutral.hover()
      return
    }
  }
  await page.mouse.move(0, 0)
}

/**
 * Verify desktop switch states: side switches show, phone bar hides, side and
 * bar switches stay synchronized in `aria-checked`, and toggling each switch
 * updates the `hidden` state of all notes of that kind before restoring state.
 */
export async function assertDesktopSwitchStates(
  page: Page,
  options: MarginNotesAssertionOptions = {},
): Promise<void> {
  const rootSelector = options.rootSelector ?? '[data-mn-root]'
  const root = page.locator(rootSelector).first()
  await expect(root).toHaveAttribute('data-mn-has-notes', '')
  await expect(root).toHaveAttribute('data-mn-attached', '')

  const rootId = (await root.getAttribute('id')) ?? 'margin-notes'
  const sideGroup = page.locator(`[data-mn-switches="side"][data-mn-for=${JSON.stringify(rootId)}]`)
  const bar = root.locator('[data-mn-bar]')
  await expect(sideGroup).toBeVisible()
  await expect(bar).toBeHidden()

  const sideSwitches = sideGroup.locator('[data-mn-switch]')
  const count = await sideSwitches.count()
  expect(count).toBeGreaterThan(0)

  for (let i = 0; i < count; i += 1) {
    const sw = sideSwitches.nth(i)
    const kind = await sw.getAttribute('data-mn-kind')
    expect(kind).toBeTruthy()
    const barSwitch = bar.locator(`[data-mn-switch][data-mn-kind=${JSON.stringify(kind!)}]`)
    const kindNotes = root.locator(`[data-mn-note][data-mn-kind=${JSON.stringify(kind!)}]`)
    const initialChecked = (await sw.getAttribute('aria-checked')) === 'true'

    await expect(barSwitch).toHaveAttribute('aria-checked', String(initialChecked))
    const noteCount = await kindNotes.count()
    expect(noteCount).toBeGreaterThan(0)
    for (let n = 0; n < noteCount; n += 1) {
      if (initialChecked) await expect(kindNotes.nth(n)).toBeVisible()
      else await expect(kindNotes.nth(n)).toBeHidden()
    }

    await sw.click()
    await expect(sw).toHaveAttribute('aria-checked', String(!initialChecked))
    await expect(barSwitch).toHaveAttribute('aria-checked', String(!initialChecked))
    for (let n = 0; n < noteCount; n += 1) {
      if (!initialChecked) await expect(kindNotes.nth(n)).toBeVisible()
      else await expect(kindNotes.nth(n)).toBeHidden()
    }

    // Restore initial switch state so later assertions see the default layout.
    await sw.click()
    await expect(sw).toHaveAttribute('aria-checked', String(initialChecked))
  }
}

/**
 * Verify desktop sticky positioning: `[data-mn-row]` uses a 2-column grid,
 * `[data-mn-sticky]` computes `position: sticky` with a valid non-negative
 * `top`, and no ancestor disables sticky scrolling with `overflow-y` clipping.
 */
export async function assertDesktopStickyPositioning(
  page: Page,
  options: MarginNotesAssertionOptions = {},
): Promise<void> {
  const rootSelector = options.rootSelector ?? '[data-mn-root]'
  const root = page.locator(rootSelector).first()
  await expect(root).toHaveAttribute('data-mn-has-notes', '')

  const stickyCheck = await root.evaluate((el) => {
    const row = el.querySelector<HTMLElement>('[data-mn-row]')
    const gutter = el.querySelector<HTMLElement>('[data-mn-gutter]')
    const sticky = el.querySelector<HTMLElement>('[data-mn-sticky]')
    if (!row || !gutter || !sticky) {
      return {
        found: false,
        rowDisplay: '',
        gutterDisplay: '',
        stickyPos: '',
        stickyTopPx: -1,
        blockingAncestors: [] as string[],
      }
    }
    const rowDisplay = getComputedStyle(row).display
    const gutterDisplay = getComputedStyle(gutter).display
    const stickyStyle = getComputedStyle(sticky)
    const stickyTopPx = parseFloat(stickyStyle.top)
    const blockingAncestors: string[] = []
    let cur = sticky.parentElement
    while (cur && cur !== document.documentElement) {
      const ovY = getComputedStyle(cur).overflowY
      if (ovY === 'hidden' || ovY === 'auto' || ovY === 'scroll') {
        blockingAncestors.push(`${cur.tagName.toLowerCase()}(overflow-y:${ovY})`)
      }
      cur = cur.parentElement
    }
    return {
      found: true,
      rowDisplay,
      gutterDisplay,
      stickyPos: stickyStyle.position,
      stickyTopPx,
      blockingAncestors,
    }
  })

  expect(stickyCheck.found).toBe(true)
  expect(stickyCheck.rowDisplay).toBe('grid')
  expect(stickyCheck.gutterDisplay).toBe('block')
  expect(stickyCheck.stickyPos).toBe('sticky')
  expect(stickyCheck.stickyTopPx).toBeGreaterThanOrEqual(0)
  expect(stickyCheck.blockingAncestors).toEqual([])
}

/**
 * Verify desktop two-way hover and keyboard focus parity with independent
 * tracking:
 * - Hovering or focusing a linked prose block/target emphasizes its gutter note (`data-mn-emphasis`).
 * - Hovering or focusing a gutter note tints its linked prose block/target (`data-mn-tint`).
 * - Moving the pointer off a focused element preserves the focus highlight until blur.
 */
export async function assertDesktopTwoWayParity(
  page: Page,
  options: DesktopParityOptions = {},
): Promise<void> {
  const rootSelector = options.rootSelector ?? '[data-mn-root]'
  const root = page.locator(rootSelector).first()
  await expect(root).toHaveAttribute('data-mn-has-notes', '')
  await expect(root).toHaveAttribute('data-mn-attached', '')

  const rootId = (await root.getAttribute('id')) ?? 'margin-notes'
  let toggledSwitch: Locator | null = null
  const visibleNotes = root.locator('[data-mn-note][data-mn-where="gutter"]:not([hidden])')
  if ((await visibleNotes.count()) === 0) {
    const firstSwitch = page
      .locator(`[data-mn-switches="side"][data-mn-for=${JSON.stringify(rootId)}] [data-mn-switch]`)
      .first()
    if ((await firstSwitch.count()) > 0) {
      await firstSwitch.click()
      toggledSwitch = firstSwitch
    }
  }

  try {
    const note = visibleNotes.first()
    await expect(note).toBeVisible()
    const noteId = await note.getAttribute('data-mn-note')
    expect(noteId).toBeTruthy()
    const target = root
      .locator(
        `[data-mn-block][data-mn-notes~=${JSON.stringify(noteId!)}], [data-mn-target][data-mn-notes~=${JSON.stringify(noteId!)}]`,
      )
      .first()
    await expect(target).toBeVisible()

    // 1. Target -> Note: hover, release, focus, hover+release while focused, blur.
    await target.hover()
    await expect(note).toHaveAttribute('data-mn-emphasis', '')
    await movePointerAway(page, options.neutralHoverSelector)
    await expect(note).not.toHaveAttribute('data-mn-emphasis', '')

    await target.focus()
    await expect(note).toHaveAttribute('data-mn-emphasis', '')
    await target.hover()
    await movePointerAway(page, options.neutralHoverSelector)
    await expect(note).toHaveAttribute('data-mn-emphasis', '')
    await target.evaluate((el) => (el as HTMLElement).blur())
    await expect(note).not.toHaveAttribute('data-mn-emphasis', '')

    // 2. Note -> Target: hover, release, focus, hover+release while focused, blur.
    await note.hover()
    await expect(target).toHaveAttribute('data-mn-tint', '')
    await movePointerAway(page, options.neutralHoverSelector)
    await expect(target).not.toHaveAttribute('data-mn-tint', '')

    await note.focus()
    await expect(target).toHaveAttribute('data-mn-tint', '')
    await note.hover()
    await movePointerAway(page, options.neutralHoverSelector)
    await expect(target).toHaveAttribute('data-mn-tint', '')
    await note.evaluate((el) => (el as HTMLElement).blur())
    await expect(target).not.toHaveAttribute('data-mn-tint', '')
  } finally {
    if (toggledSwitch) {
      await toggledSwitch.click()
    }
  }
}

/**
 * Verify empty-gutter behavior on both annotated pages (rows without notes stay
 * empty and turning all switches OFF hides every note cleanly) and note-free
 * pages (zero gutter/bar/switches with centered `--mn-measure` prose).
 */
export async function assertEmptyGutterBehavior(
  page: Page,
  options: MarginNotesAssertionOptions = {},
): Promise<void> {
  const rootSelector = options.rootSelector ?? '[data-mn-root]'
  const root = page.locator(rootSelector).first()
  await expect(root).toBeVisible()

  const hasNotes = (await root.getAttribute('data-mn-has-notes')) !== null
  if (!hasNotes) {
    await expect(root.locator('[data-mn-gutter]')).toHaveCount(0)
    await expect(root.locator('[data-mn-bar]')).toHaveCount(0)
    await expect(page.locator('[data-mn-switch]')).toHaveCount(0)
    const measureResolved = await root.evaluate(
      (el) => getComputedStyle(el).getPropertyValue('--mn-measure').trim().length > 0,
    )
    expect(measureResolved).toBe(true)
    return
  }

  // Empty rows on annotated pages never render visible notes in their gutter.
  const emptyRowVisibleCount = await root.evaluate((el) => {
    let visible = 0
    for (const row of Array.from(el.querySelectorAll<HTMLElement>('[data-mn-row]'))) {
      const rowNotes = (row.getAttribute('data-mn-row-notes') ?? '').trim()
      if (!rowNotes) {
        visible += row.querySelectorAll('[data-mn-gutter] [data-mn-note]:not([hidden])').length
      }
    }
    return visible
  })
  expect(emptyRowVisibleCount).toBe(0)

  // Turning every desktop switch OFF leaves zero visible gutter notes without exposing the phone bar.
  const rootId = (await root.getAttribute('id')) ?? 'margin-notes'
  const sideSwitches = page.locator(
    `[data-mn-switches="side"][data-mn-for=${JSON.stringify(rootId)}] [data-mn-switch]`,
  )
  const toggledIndices: number[] = []
  const count = await sideSwitches.count()
  try {
    for (let i = 0; i < count; i += 1) {
      const sw = sideSwitches.nth(i)
      if ((await sw.getAttribute('aria-checked')) === 'true') {
        await sw.click()
        toggledIndices.push(i)
      }
    }
    await expect(root.locator('[data-mn-note]:not([hidden])')).toHaveCount(0)
    await expect(root.locator('[data-mn-bar]')).toBeHidden()
  } finally {
    for (const idx of toggledIndices) {
      await sideSwitches.nth(idx).click()
    }
  }
}

/**
 * Verify phone (`390px`, `hasTouch: true`) reading-line scroll tracking using
 * `getMarginNotesReadingLineTop` and `scrollMarginNotesSectionIntoView`, plus
 * single-node movement (zero duplicate note IDs) and zero horizontal overflow.
 */
export async function assertPhoneReadingLineTracking(
  page: Page,
  options: PhoneTrackingOptions = {},
): Promise<void> {
  const rootSelector = options.rootSelector ?? '[data-mn-root]'
  const root = page.locator(rootSelector).first()
  await expect(root).toHaveAttribute('data-mn-has-notes', '')
  await expect(root).toHaveAttribute('data-mn-attached', '')

  const rootId = (await root.getAttribute('id')) ?? 'margin-notes'
  await expect(
    page.locator(`[data-mn-switches="side"][data-mn-for=${JSON.stringify(rootId)}]`),
  ).toBeHidden()
  await expect(root.locator('[data-mn-bar]')).toBeVisible()

  const topPad = await measureMarginNotesReadingLineTop(page, rootSelector)
  expect(topPad).toBeGreaterThanOrEqual(0)

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)

  const rows = root.locator('[data-mn-row]')
  const rowCount = await rows.count()
  if (rowCount < 2) {
    if (options.requireMultiRow) {
      expect(rowCount).toBeGreaterThanOrEqual(2)
    }
    return
  }

  // Pick an explicit target row, or the first non-initial row that carries notes.
  let targetIndex = options.targetRowIndex ?? -1
  if (targetIndex < 0) {
    targetIndex = await root.evaluate((el) => {
      const list = Array.from(el.querySelectorAll<HTMLElement>('[data-mn-row]'))
      for (let i = 1; i < list.length; i += 1) {
        if ((list[i]!.getAttribute('data-mn-row-notes') ?? '').trim().length > 0) return i
      }
      return 1
    })
  }

  const scrolled = await scrollMarginNotesRowIntoReadingPosition(page, targetIndex, {
    rootSelector,
    margin: options.margin,
  })
  expect(scrolled).not.toBeNull()
  expect(scrolled!.topPad).toBeGreaterThanOrEqual(0)

  // Verify panel state reflects the scrolled row's active follow notes and never duplicates note DOM nodes.
  const panelState = await root.evaluate(
    (el, { idx }) => {
      const row = el.querySelectorAll<HTMLElement>('[data-mn-row]')[idx]
      const panel = el.querySelector<HTMLElement>('[data-mn-panel]')
      if (!row || !panel) {
        return {
          expectedFollowIds: [] as string[],
          panelNoteIds: [] as string[],
          duplicateIds: [] as string[],
          isOpen: false,
        }
      }
      const declaredKinds = new Set(
        (el.getAttribute('data-mn-kinds') ?? '').split(' ').filter(Boolean),
      )
      const shownKinds = new Set<string>()
      for (const sw of Array.from(
        el.querySelectorAll<HTMLElement>('[data-mn-switches="bar"] [data-mn-switch]'),
      )) {
        if (sw.getAttribute('aria-checked') === 'true') {
          const k = sw.getAttribute('data-mn-kind')
          if (k) shownKinds.add(k)
        }
      }
      const allNoteEls = Array.from(el.querySelectorAll<HTMLElement>('[data-mn-note]'))
      const seen = new Set<string>()
      const duplicateIds: string[] = []
      const kindById = new Map<string, string>()
      for (const noteEl of allNoteEls) {
        const id = noteEl.getAttribute('data-mn-note') ?? ''
        if (seen.has(id)) duplicateIds.push(id)
        seen.add(id)
        kindById.set(id, noteEl.getAttribute('data-mn-kind') ?? '')
      }
      const rowNotes = (row.getAttribute('data-mn-row-notes') ?? '').split(' ').filter(Boolean)
      const expectedFollowIds = rowNotes.filter((id) => {
        if (!kindById.has(id)) return false
        const kind = kindById.get(id) ?? ''
        return !declaredKinds.has(kind) || shownKinds.has(kind)
      })
      const panelNoteIds = Array.from(panel.querySelectorAll<HTMLElement>('[data-mn-note]')).map(
        (noteEl) => noteEl.getAttribute('data-mn-note') ?? '',
      )
      return {
        expectedFollowIds,
        panelNoteIds,
        duplicateIds,
        isOpen: panel.hasAttribute('data-mn-open'),
      }
    },
    { idx: targetIndex },
  )

  expect(panelState.duplicateIds).toEqual([])
  if (panelState.expectedFollowIds.length > 0) {
    expect(panelState.isOpen).toBe(true)
    for (const expectedId of panelState.expectedFollowIds) {
      expect(panelState.panelNoteIds).toContain(expectedId)
    }
  } else {
    expect(panelState.isOpen).toBe(false)
  }
}

/**
 * Verify phone touch tap pinning and all three dismissal paths (second tap on
 * the pinned target, `[data-mn-dismiss]` tap, and `Escape` key), ensuring the
 * single canonical note returns to its gutter slot on dismissal.
 */
export async function assertPhoneTapDismissal(
  page: Page,
  options: PhoneTapDismissalOptions = {},
): Promise<void> {
  const rootSelector = options.rootSelector ?? '[data-mn-root]'
  const root = page.locator(rootSelector).first()
  await expect(root).toHaveAttribute('data-mn-has-notes', '')
  await expect(root).toHaveAttribute('data-mn-attached', '')

  const tapTargetInfo = await root.evaluate((el) => {
    const tapKinds = new Set(
      (el.getAttribute('data-mn-tap-kinds') ?? '').split(' ').filter(Boolean),
    )
    if (tapKinds.size === 0) return null
    const kindByNote = new Map<string, string>()
    for (const n of Array.from(el.querySelectorAll<HTMLElement>('[data-mn-note]'))) {
      const id = n.getAttribute('data-mn-note') ?? ''
      const kind = n.getAttribute('data-mn-kind') ?? ''
      if (id) kindByNote.set(id, kind)
    }
    const rows = Array.from(el.querySelectorAll<HTMLElement>('[data-mn-row]'))
    const targets = Array.from(
      el.querySelectorAll<HTMLElement>(
        '[data-mn-block][data-mn-notes], [data-mn-target][data-mn-notes]',
      ),
    )
    for (const target of targets) {
      const ids = (target.getAttribute('data-mn-notes') ?? '').split(' ').filter(Boolean)
      const tapNoteId = ids.find((id) => tapKinds.has(kindByNote.get(id) ?? ''))
      if (!tapNoteId) continue
      const row = target.closest<HTMLElement>('[data-mn-row]')
      const rowIndex = row ? rows.indexOf(row) : 0
      return {
        noteId: tapNoteId,
        kind: kindByNote.get(tapNoteId) ?? '',
        rowIndex: Math.max(0, rowIndex),
      }
    }
    return null
  })

  if (!tapTargetInfo) {
    if (options.requireTapNote) {
      expect(tapTargetInfo).not.toBeNull()
    }
    return
  }

  await scrollMarginNotesRowIntoReadingPosition(page, tapTargetInfo.rowIndex, { rootSelector })

  const barSwitch = root.locator(
    `[data-mn-switches="bar"] [data-mn-switch][data-mn-kind=${JSON.stringify(tapTargetInfo.kind)}]`,
  )
  const wasChecked =
    (await barSwitch.count()) > 0 && (await barSwitch.getAttribute('aria-checked')) === 'true'
  if (wasChecked) {
    await barSwitch.tap()
    await expect(barSwitch).toHaveAttribute('aria-checked', 'false')
  }

  const target = root
    .locator(
      `[data-mn-block][data-mn-notes~=${JSON.stringify(tapTargetInfo.noteId)}], [data-mn-target][data-mn-notes~=${JSON.stringify(tapTargetInfo.noteId)}]`,
    )
    .first()
  const panel = root.locator('[data-mn-panel]')
  const dismissBtn = root.locator('[data-mn-dismiss]')
  const note = root.locator(`[data-mn-note=${JSON.stringify(tapTargetInfo.noteId)}]`)

  try {
    // 1. Tap target to pin and open panel; second tap dismisses and restores note to gutter.
    await target.tap()
    await expect(target).toHaveAttribute('data-mn-pinned', '')
    await expect(panel).toHaveAttribute('data-mn-open', '')
    await expect(note).toHaveAttribute('data-mn-where', 'panel')
    await expect(note).toBeVisible()
    await expect(dismissBtn).toBeVisible()

    await target.tap()
    await expect(target).not.toHaveAttribute('data-mn-pinned', '')
    await expect(note).toHaveAttribute('data-mn-where', 'gutter')
    await expect(note).toBeHidden()
    await expect(dismissBtn).toBeHidden()

    // 2. Tap target to pin; Escape dismisses.
    await target.tap()
    await expect(target).toHaveAttribute('data-mn-pinned', '')
    await page.keyboard.press('Escape')
    await expect(target).not.toHaveAttribute('data-mn-pinned', '')
    await expect(note).toHaveAttribute('data-mn-where', 'gutter')

    // 3. Tap target to pin; Hide notes button dismisses.
    await target.tap()
    await expect(dismissBtn).toBeVisible()
    await dismissBtn.tap()
    await expect(target).not.toHaveAttribute('data-mn-pinned', '')
    await expect(note).toHaveAttribute('data-mn-where', 'gutter')
  } finally {
    if (wasChecked) {
      await barSwitch.tap()
    }
  }
}
