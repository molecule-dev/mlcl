import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * Quarry brand mark — `> quarry` rendered in mono extrabold italic with a
 * blinking terminal-cursor caret. Used at the top of every auth card and
 * inside the sidebar of `DatabaseAdminLayout`.
 *
 * Translated from the design baseline (`> quarry█`) into a reusable
 * primitive so swap-in alternative names / sizes propagate to all
 * surfaces. Per DESIGN.md the brand is always rendered in primary green.
 */

interface QuarryBrandMarkProps {
  /** `lg` for auth cards, `md` for sidebar headers, `sm` for footers. */
  size?: 'sm' | 'md' | 'lg'
  /** Hide the blinking caret (e.g. inside compact sidebars). */
  caret?: boolean
}

const SIZE_CLASS: Record<NonNullable<QuarryBrandMarkProps['size']>, string> = {
  get sm() {
    return getClassMap().textSize('base')
  },
  get md() {
    return getClassMap().textSize('xl')
  },
  get lg() {
    return getClassMap().textSize('2xl')
  },
}

const CARET_CLASS: Record<NonNullable<QuarryBrandMarkProps['size']>, string> = {
  get sm() {
    return getClassMap().cn(getClassMap().w(2), getClassMap().h(3))
  },
  get md() {
    return getClassMap().cn(getClassMap().w(2.5), getClassMap().h(4))
  },
  get lg() {
    return getClassMap().cn(getClassMap().w(3), getClassMap().h(5))
  },
}

export function QuarryBrandMark({ size = 'lg', caret = true }: QuarryBrandMarkProps) {
  const cm = getClassMap()
  return (
    <span
      className={cm.cn(
        cm.display('inline-flex'),
        cm.alignItems('baseline'),
        cm.fontFamily('mono'),
        cm.fontWeight('extrabold'),
        cm.italic,
        cm.letterSpacing('tight'),
        cm.textColor('primary'),
        SIZE_CLASS[size],
      )}
      data-mol-id="quarry-brand-mark"
      aria-label={APP_NAME}
    >
      <span aria-hidden="true">&gt;&nbsp;</span>
      {APP_NAME.toLowerCase()}
      {caret ? (
        <span
          aria-hidden="true"
          className={cm.cn(
            'cursor-blink',
            cm.sp('ml', 1),
            cm.display('inline-block'),
            cm.bgColor('primary'),
            cm.verticalAlign('middle'),
            cm.opacity(80),
            CARET_CLASS[size],
          )}
        />
      ) : null}
    </span>
  )
}
