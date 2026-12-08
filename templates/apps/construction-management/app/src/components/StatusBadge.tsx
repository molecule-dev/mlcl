import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/** Visual tone for a chip, keyed by semantic state. */
export type ChipTone = 'neutral' | 'info' | 'progress' | 'success' | 'warning' | 'danger'

const TONE_CLASS: Record<ChipTone, string> = {
  get neutral() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get info() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary-container'),
      getClassMap().textColor('on-secondary-container'),
    )
  },
  get progress() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container'),
      getClassMap().textColor('on-primary-container'),
    )
  },
  get success() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container'),
      getClassMap().textColor('on-tertiary-container'),
    )
  },
  get warning() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container'),
      getClassMap().textColor('on-tertiary-container'),
    )
  },
  get danger() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('on-error-container'),
    )
  },
}

/** Tone lookup for punch-item severities. */
export const SEVERITY_TONE: Record<string, ChipTone> = {
  low: 'neutral',
  medium: 'warning',
  high: 'danger',
}

/** Tone lookup for workflow statuses (punch items, RFIs, subs). */
export const STATUS_TONE: Record<string, ChipTone> = {
  open: 'info',
  in_progress: 'progress',
  closed: 'neutral',
  answered: 'success',
  invited: 'info',
  active: 'success',
  terminated: 'danger',
}

export function StatusBadge({
  value,
  tone,
  translationKeyPrefix,
}: {
  value: string
  tone: ChipTone
  translationKeyPrefix: string
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const label = value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  return (
    <span
      data-mol-id={`badge-${value}`}
      className={cm.cn(
        cm.sp('px', 2),
        cm.sp('py', 1),
        cm.textSize('xs'),
        cm.fontWeight('medium'),
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.cornerRadius('full'),
        cm.whiteSpace('nowrap'),
        TONE_CLASS[tone] ?? TONE_CLASS.neutral,
      )}
    >
      {t(`${translationKeyPrefix}.${value}`, {}, { defaultValue: label })}
    </span>
  )
}
