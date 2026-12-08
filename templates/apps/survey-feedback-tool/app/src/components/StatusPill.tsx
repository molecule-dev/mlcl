/**
 * Pill-shaped status badge — uppercase 10px-black tracking-widest. Maps
 * Gauge's response/survey lifecycle (active / draft / closed / complete
 * / partial / abandoned / promoter / passive / detractor) onto the
 * catalog "Status pills" recipe.
 *
 * Translated from customer-support-chat StatusPill; palette aligned with
 * DESIGN.md "Semantic" colors.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type StatusVariant =
  | 'active'
  | 'draft'
  | 'closed'
  | 'complete'
  | 'partial'
  | 'abandoned'
  | 'promoter'
  | 'passive'
  | 'detractor'
  | 'unread'

interface StatusPillProps {
  variant: StatusVariant
  /** Override the default localized label. */
  label?: string
}

const VARIANT_CLASSES: Record<StatusVariant, string> = {
  get active() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor({ var: '--color-on-success' }),
    )
  },
  get draft() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-bg-tertiary' }),
      getClassMap().textColor({ var: '--color-text-neutral' }),
    )
  },
  get closed() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 15),
      getClassMap().textColor('primary'),
    )
  },
  get complete() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor({ var: '--color-on-success' }),
    )
  },
  get partial() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor({ var: '--color-on-warning' }),
    )
  },
  get abandoned() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-bg-tertiary' }),
      getClassMap().textColor({ var: '--color-text-neutral' }),
    )
  },
  get promoter() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor({ var: '--color-on-success' }),
    )
  },
  get passive() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor({ var: '--color-on-warning' }),
    )
  },
  get detractor() {
    return getClassMap().cn(
      getClassMap().bgColor('error-light'),
      getClassMap().textColor({ var: '--color-on-error' }),
    )
  },
  get unread() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 15),
      getClassMap().textColor('secondary'),
    )
  },
}

const DEFAULT_KEYS: Record<StatusVariant, { key: string; fallback: string }> = {
  active: { key: 'statusPill.active', fallback: 'Active' },
  draft: { key: 'statusPill.draft', fallback: 'Draft' },
  closed: { key: 'statusPill.closed', fallback: 'Closed' },
  complete: { key: 'statusPill.complete', fallback: 'Complete' },
  partial: { key: 'statusPill.partial', fallback: 'Partial' },
  abandoned: { key: 'statusPill.abandoned', fallback: 'Abandoned' },
  promoter: { key: 'statusPill.promoter', fallback: 'Promoter' },
  passive: { key: 'statusPill.passive', fallback: 'Passive' },
  detractor: { key: 'statusPill.detractor', fallback: 'Detractor' },
  unread: { key: 'statusPill.unread', fallback: 'New' },
}

function StatusPill({ variant, label }: StatusPillProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { key, fallback } = DEFAULT_KEYS[variant]
  const text = label ?? t(key, {}, { defaultValue: fallback })
  return (
    <span
      className={cm.cn(
        cm.sp('px', 3),
        cm.fontWeight('bold'),
        cm.roundedFull,
        cm.sp('py', 1),
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.textSize({ px: 10 }),
        cm.letterSpacing('widest'),
        cm.textTransform('uppercase'),
        VARIANT_CLASSES[variant],
      )}
    >
      {text}
    </span>
  )
}

export default StatusPill
export { StatusPill }
