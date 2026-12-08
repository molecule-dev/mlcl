import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Colored status pill shared by the Jobs / Quotes / Invoices surfaces.
 *
 * `tone` picks the container pair; `label` falls back to the raw status
 * with underscores replaced, so a new backend status still renders
 * readably before it gets a translation.
 */
const TONE_CLASS: Record<string, string> = {
  get neutral() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get info() {
    return getClassMap().cn(
      getClassMap().bgColor('info-container'),
      getClassMap().textColor('on-info-container'),
    )
  },
  get progress() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container'),
      getClassMap().textColor('on-primary-container'),
    )
  },
  get warning() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-container'),
      getClassMap().textColor('on-warning-container'),
    )
  },
  get success() {
    return getClassMap().cn(
      getClassMap().bgColor('success-container'),
      getClassMap().textColor('on-success-container'),
    )
  },
  get error() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('on-error-container'),
    )
  },
}

export const QUOTE_TONE: Record<string, string> = {
  draft: 'neutral',
  sent: 'info',
  accepted: 'success',
  declined: 'error',
}

export const JOB_TONE: Record<string, string> = {
  scheduled: 'info',
  en_route: 'warning',
  in_progress: 'progress',
  completed: 'success',
  cancelled: 'neutral',
}

export const INVOICE_TONE: Record<string, string> = {
  draft: 'neutral',
  sent: 'info',
  paid: 'success',
}

export function StatusBadge({
  status,
  tone,
  translationKeyPrefix = 'status',
}: {
  status: string
  tone: string
  translationKeyPrefix?: string
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <span
      className={cm.cn(
        cm.sp('px', 2),
        cm.sp('py', 1),
        cm.textSize('xs'),
        cm.fontWeight('medium'),
        cm.cornerRadius('full'),
        cm.display('inline-block'),
        cm.whiteSpace('nowrap'),
        TONE_CLASS[tone] ?? TONE_CLASS['neutral']!,
      )}
    >
      {t(
        `${translationKeyPrefix}.${status}`,
        {},
        {
          defaultValue: status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        },
      )}
    </span>
  )
}
