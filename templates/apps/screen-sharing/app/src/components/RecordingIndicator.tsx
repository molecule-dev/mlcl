/**
 * Pulsing red recording-status pill — the brand's signature element per
 * DESIGN.md ("Recording indicator pulses red with rgba(239,68,68,0.25) glow").
 *
 * Translated from team-chat's StatusPill but recolored for the broadcast-
 * indicator role and tweaked with an expanding-ring animation built from
 * stacked spans (no extra CSS file required).
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type RecordingIndicatorState = 'live' | 'processing' | 'ready' | 'idle' | 'paused'

interface RecordingIndicatorProps {
  state: RecordingIndicatorState
  label?: string
  size?: 'sm' | 'md' | 'lg'
}

const dotColor: Record<RecordingIndicatorState, string> = {
  get live() {
    return getClassMap().bgColor('red-500')
  },
  get processing() {
    return getClassMap().bgColor('amber-500')
  },
  get ready() {
    return getClassMap().bgColor('emerald-500')
  },
  get idle() {
    return getClassMap().bgColor('slate-400')
  },
  get paused() {
    return getClassMap().bgColor('cyan-400')
  },
}

const ringColor: Record<RecordingIndicatorState, string> = {
  get live() {
    return getClassMap().bgColor('red-500', 30)
  },
  get processing() {
    return getClassMap().bgColor('amber-500', 30)
  },
  get ready() {
    return getClassMap().bgColor('emerald-500', 30)
  },
  get idle() {
    return getClassMap().bgColor('slate-400', 30)
  },
  get paused() {
    return getClassMap().bgColor('cyan-400', 30)
  },
}

const tintBg: Record<RecordingIndicatorState, string> = {
  get live() {
    return getClassMap().cn(
      getClassMap().bgColor('error-light'),
      getClassMap().textColor('error'),
      getClassMap().ringColor('red-100'),
    )
  },
  get processing() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
      getClassMap().ringColor('amber-100'),
    )
  },
  get ready() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
      getClassMap().ringColor('emerald-100'),
    )
  },
  get idle() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-secondary'),
      getClassMap().textColor('foreground-secondary'),
      getClassMap().ringColor('border'),
    )
  },
  get paused() {
    return getClassMap().cn(
      getClassMap().bgColor('cyan-50'),
      getClassMap().textColor('cyan-700'),
      getClassMap().ringColor('cyan-100'),
    )
  },
}

export function RecordingIndicator({ state, label, size = 'md' }: RecordingIndicatorProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const text =
    label ??
    t(
      `recording.indicator.${state}`,
      {},
      {
        defaultValue:
          state === 'live'
            ? 'Recording'
            : state === 'processing'
              ? 'Processing'
              : state === 'paused'
                ? 'Paused'
                : state === 'idle'
                  ? 'Ready to record'
                  : 'Ready',
      },
    )

  const padX = size === 'sm' ? 2 : size === 'lg' ? 4 : 3
  const fontSize =
    size === 'sm' ? cm.textSize({ px: 10 }) : size === 'lg' ? cm.textSize('sm') : cm.textSize('xs')
  const dot =
    size === 'sm'
      ? cm.cn(cm.w(1.5), cm.h(1.5))
      : size === 'lg'
        ? cm.cn(cm.w(3), cm.h(3))
        : cm.cn(cm.w(2), cm.h(2))

  return (
    <span
      className={cm.cn(
        cm.flex({ align: 'center', gap: 2 }),
        cm.sp('px', padX),
        cm.sp('py', 1),
        cm.fontWeight('bold'),
        cm.cornerRadius('full'),
        cm.textTransform('uppercase'),
        cm.letterSpacing({ em: 0.2 }),
        cm.ring(1),
        cm.transition('colors'),
        fontSize,
        tintBg[state],
      )}
    >
      <span className={cm.cn(cm.position('relative'), cm.display('inline-flex'), dot)}>
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.display('inline-flex'),
            cm.h('full'),
            cm.w('full'),
            cm.cornerRadius('full'),
            cm.opacity(75),
            ringColor[state],
            state === 'live' && cm.animation('ping'),
          )}
        />
        <span
          className={cm.cn(
            cm.position('relative'),
            cm.display('inline-flex'),
            cm.cornerRadius('full'),
            dot,
            dotColor[state],
          )}
        />
      </span>
      <span>{text}</span>
    </span>
  )
}
