import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type VoiceState = 'idle' | 'listening' | 'processing' | 'speaking'

interface VoiceOrbProps {
  state?: VoiceState
  size?: 'sm' | 'md' | 'lg'
  label?: string
}

/**
 * VoiceOrb — the signature Wayfarer recording orb.
 *
 * Renders a glowing radial-gradient circle (violet → cyan) sized for the
 * conversation hero, with a state-driven pulsing shadow ring. State maps
 * 1:1 to the colors documented in DESIGN.md (`Listening`, `Processing`,
 * `Speaking`, `Idle`). `aria-live="polite"` so screen readers announce
 * transitions.
 */
/** Ring glow as boxShadow string — uses color-mix() so the hue adapts with theme tokens. */
const RING_SHADOW: Record<VoiceState, string> = {
  idle: '0 0 30px color-mix(in srgb, var(--mol-color-primary) 30%, transparent)',
  listening: '0 0 60px color-mix(in srgb, var(--mol-color-error) 45%, transparent)',
  processing: '0 0 60px color-mix(in srgb, var(--color-primary-container) 45%, transparent)',
  speaking: '0 0 60px color-mix(in srgb, var(--mol-color-secondary) 45%, transparent)',
}

export function VoiceOrb({ state = 'idle', size = 'md', label }: VoiceOrbProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const sizes: Record<NonNullable<VoiceOrbProps['size']>, string> = {
    sm: cm.cn(cm.w({ px: 120 }), cm.h({ px: 120 })),
    md: cm.cn(cm.w({ px: 160 }), cm.h({ px: 160 })),
    lg: cm.cn(cm.w({ px: 200 }), cm.h({ px: 200 })),
  }
  const innerColor: Record<VoiceState, string> = {
    idle: cm.cn(cm.gradientFrom('primary'), cm.gradientTo('primary-dark')),
    listening: cm.cn(cm.gradientFrom('error'), cm.gradientTo('primary')),
    processing: cm.cn(cm.gradientFrom('primary-container'), cm.gradientTo('primary')),
    speaking: cm.cn(cm.gradientFrom('secondary'), cm.gradientTo('primary')),
  }
  const isPulsing = state === 'listening' || state === 'processing' || state === 'speaking'
  const stateLabel =
    label ??
    t(
      `voiceOrb.state.${state}`,
      {},
      { defaultValue: state.charAt(0).toUpperCase() + state.slice(1) },
    )
  return (
    <div
      aria-live="polite"
      className={cm.cn(
        cm.position('relative'),
        cm.flex({ align: 'center', justify: 'center' }),
        sizes[size],
      )}
    >
      {/* Glow ring — inline boxShadow so color-mix() CSS vars are respected */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset0,
          cm.roundedFull,
          cm.pointerEvents('none'),
          isPulsing ? cm.animation('pulse') : '',
        )}
        style={{ boxShadow: RING_SHADOW[state] }}
      />
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.flex({ align: 'center', justify: 'center' }),
          [cm.gradientDirection('br'), innerColor[state]].join(' '),
          cm.h('full'),
          cm.w('full'),
          cm.backdropBlur('md'),
        )}
      >
        <span
          aria-hidden="true"
          className={cm.cn(cm.iconGlyphFont, cm.textColor('white'), cm.textSize('5xl'))}
          style={{
            fontVariationSettings: "'FILL' 1",
            filter: 'drop-shadow(0 0 12px color-mix(in srgb, white 40%, transparent))',
          }}
        >
          mic
        </span>
      </div>
      <span className={cm.srOnly}>{stateLabel}</span>
    </div>
  )
}
