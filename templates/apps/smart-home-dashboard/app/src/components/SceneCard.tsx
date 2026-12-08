import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface SceneSummary {
  id: string
  name: string
  description?: string
  /** Material symbol name for the scene icon. */
  icon?: string
  /** Number of devices the scene controls. */
  deviceCount: number
  /** ISO timestamp of last activation. */
  last_activated?: string | null
  active?: boolean
}

interface SceneCardProps {
  scene: SceneSummary
  onActivate?: (id: string) => void
  /** Optional accent colour token name (defaults to 'primary'). */
  tone?: 'primary' | 'secondary' | 'tertiary' | 'info' | 'warning'
}

const TONE_GRADIENT: Record<NonNullable<SceneCardProps['tone']>, string> = {
  get primary() {
    return getClassMap().cn(
      getClassMap().gradientFrom('primary'),
      getClassMap().gradientTo('primary-container'),
    )
  },
  get secondary() {
    return getClassMap().cn(
      getClassMap().gradientFrom('secondary'),
      getClassMap().gradientTo('secondary-container'),
    )
  },
  get tertiary() {
    return getClassMap().cn(
      getClassMap().gradientFrom('tertiary'),
      getClassMap().gradientTo('tertiary-container'),
    )
  },
  get info() {
    return getClassMap().cn(
      getClassMap().gradientFrom('info'),
      getClassMap().gradientTo('info-container'),
    )
  },
  get warning() {
    return getClassMap().cn(
      getClassMap().gradientFrom('warning'),
      getClassMap().gradientTo('warning-container'),
    )
  },
}

function fmtDate(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/**
 * Scene preset card — large rounded-3xl panel with a tinted gradient
 * mood, big scene icon, name + description, and an Activate pill. Active
 * scene gets a glow ring (matches DESIGN.md "Active device rings pulse
 * with glow cyan" principle).
 *
 * Translated from project-management's StatsRow icon-chip pattern + lms's
 * lesson-card hover treatment. Bigger and more decorative than the
 * editorial DeviceStatusRow because scenes are the user's most expressive
 * control surface.
 */
export function SceneCard({ scene, onActivate, tone = 'primary' }: SceneCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 6),
        cm.minH({ px: 220 }),
        cm.bgColor('surface-container-low'),
        cm.cornerRadius('3xl'),
        cm.when({ on: 'hover' }).shadow('xl'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.position('relative'),
        cm.overflow('hidden'),
        'group',
        scene.active ? cm.cn(cm.ring(2), cm.ringColor('primary', 60), cm.shadow('lg')) : '',
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -16),
          cm.offset('bottom', -16),
          cm.w(48),
          cm.h(48),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.opacity(30),
          cm.gradientDirection('br'),
          TONE_GRADIENT[tone],
        )}
        aria-hidden="true"
      />

      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <div
          className={cm.cn(
            cm.w(12),
            cm.h(12),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.sp('mb', 4),
            cm.gradientDirection('br'),
            cm.shadow('md'),
            cm.textColor('on-primary'),
            cm.when({ group: 'hover' }).scale(110),
            cm.transition('transform'),
            TONE_GRADIENT[tone],
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
            {scene.icon || 'auto_awesome'}
          </span>
        </div>
        <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 1))}>
          {scene.name}
        </h3>
        {scene.description ? (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {scene.description}
          </p>
        ) : null}
      </div>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('mt', 6),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'sceneCard.deviceCount',
            { count: scene.deviceCount },
            { defaultValue: '{{count}} devices' },
          )}
          {scene.last_activated ? ` · ${fmtDate(scene.last_activated)}` : ''}
        </span>
        {onActivate ? (
          <button
            type="button"
            onClick={() => onActivate(scene.id)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              scene.active
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('surface'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  ),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.shadow('sm'),
              cm.transition('all'),
            )}
          >
            {scene.active
              ? t('status.active', {}, { defaultValue: 'Active' })
              : t('sceneCard.activate', {}, { defaultValue: 'Activate' })}
          </button>
        ) : null}
      </div>
    </div>
  )
}
