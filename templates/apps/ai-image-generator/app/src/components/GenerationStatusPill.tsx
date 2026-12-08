import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type GenerationStatus =
  'queued' | 'generating' | 'complete' | 'failed' | 'upscaled' | 'nsfw_blocked'

const STATUS_CONFIG: Record<GenerationStatus, { icon: string; label: string; tone: string }> = {
  queued: {
    icon: 'schedule',
    label: 'Queued',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('on-surface', 10),
        getClassMap().textColor('on-surface-variant'),
      )
    },
  },
  generating: {
    icon: 'progress_activity',
    label: 'Dreaming',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('primary', 15),
        getClassMap().textColor('primary'),
      )
    },
  },
  complete: {
    icon: 'check_circle',
    label: 'Complete',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('success-container', 40),
        getClassMap().textColor('success'),
      )
    },
  },
  failed: {
    icon: 'error',
    label: 'Failed',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('error-container', 30),
        getClassMap().textColor('error'),
      )
    },
  },
  upscaled: {
    icon: 'high_quality',
    label: 'Upscaled',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('info-container', 30),
        getClassMap().textColor('info'),
      )
    },
  },
  nsfw_blocked: {
    icon: 'visibility_off',
    label: 'Blocked',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-container', 30),
        getClassMap().textColor('warning'),
      )
    },
  },
}

export interface GenerationStatusPillProps {
  status: GenerationStatus
  /** Override the visible label (otherwise uses i18n key per status). */
  label?: string
  /** Render in a more compact size for inline placements. */
  size?: 'sm' | 'md'
}

/**
 * Status chip used on image cards, the activity feed and the Generate page —
 * Material symbol + colour-coded background derived from the dreamscape palette.
 */
export function GenerationStatusPill({ status, label, size = 'md' }: GenerationStatusPillProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const cfg = STATUS_CONFIG[status]
  const text = label ?? t(`generation.status.${status}`, {}, { defaultValue: cfg.label })

  return (
    <span
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        cm.fontWeight('bold'),
        size === 'sm'
          ? cm.cn(cm.sp('px', 2), cm.sp('py', 0.5), cm.textSize({ px: 10 }))
          : cm.cn(cm.sp('px', 3), cm.sp('py', 1), cm.textSize('xs')),
        cm.cornerRadius('full'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        cm.borderWidth(),
        cm.borderColor('surface', undefined, 10),
        cfg.tone,
        // Deliberately NOT `animate-pulse` while generating. Tailwind's pulse
        // animates opacity 1 → .5, and this pill is 10px bold text: at the
        // trough it measured 2.99:1 against the card, well under the 4.5:1 WCAG
        // AA floor, so the label became unreadable on every cycle. The spinning
        // icon below already carries the "in progress" signal without touching
        // the text's legibility.
      )}
    >
      <span
        className={cm.cn(
          'material-symbols-outlined',
          status === 'generating' ? cm.animation('spin') : '',
        )}
        style={{ fontSize: size === 'sm' ? 12 : 14 }}
      >
        {cfg.icon}
      </span>
      {text}
    </span>
  )
}
