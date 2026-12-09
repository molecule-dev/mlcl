import { getClassMap } from '@molecule/app-ui'

/**
 * Small status / permission pill — used everywhere a page state, role,
 * or category needs a one-glance affordance. Mirrors DESIGN.md
 * "Page Status Badge" + "Permission Badge" specs (rounded-full,
 * 10px font-black, uppercase, tracking-widest).
 *
 * Translated from personal-finance/StatusPill + blog/TagsTableRow row
 * pill — same anatomy with the Cairn semantic token list (draft/
 * published/archived/locked + owner/editor/viewer/public).
 */

export type StatPillTone =
  | 'draft'
  | 'published'
  | 'archived'
  | 'locked'
  | 'owner'
  | 'editor'
  | 'viewer'
  | 'public'
  | 'mention'
  | 'neutral'

export interface StatPillProps {
  tone: StatPillTone
  icon?: string
  children: React.ReactNode
  /** Optional test id forwarded to the rendered span. */
  'data-testid'?: string
}

const TONE_TO_TAILWIND: Record<StatPillTone, string> = {
  get draft() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-container'),
      getClassMap().textColor('on-warning-container'),
    )
  },
  get published() {
    return getClassMap().cn(
      getClassMap().bgColor('success-container'),
      getClassMap().textColor('on-success-container'),
    )
  },
  get archived() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get locked() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('on-error-container'),
    )
  },
  get owner() {
    return getClassMap().cn(getClassMap().bgColor('primary'), getClassMap().textColor('on-primary'))
  },
  get editor() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary-container'),
      getClassMap().textColor('on-secondary-container'),
    )
  },
  get viewer() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get public() {
    return getClassMap().cn(
      getClassMap().bgColor('success-container'),
      getClassMap().textColor('on-success-container'),
    )
  },
  get mention() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container'),
      getClassMap().textColor('on-tertiary-container'),
    )
  },
  get neutral() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

export function StatPill({ tone, icon, children, ...rest }: StatPillProps) {
  const cm = getClassMap()
  return (
    <span
      data-testid={rest['data-testid']}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        cm.sp('px', 3),
        cm.sp('py', 1),
        cm.cornerRadius('full'),
        cm.textSize({ px: 10 }),
        cm.fontWeight('black'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        TONE_TO_TAILWIND[tone],
      )}
    >
      {icon ? (
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {children}
    </span>
  )
}
