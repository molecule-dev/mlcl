import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface VaultHeroCardProps {
  /** Number of items currently sealed in the vault. */
  itemCount: number
  /** Score 0-100 reflecting vault strength. */
  strengthScore: number
  /** When provided, shown in the corner pill (e.g. 'Last sync 2m ago'). */
  syncedLabel?: string
}

/**
 * Hero card surfaced on Vault overview + auth'd dashboards. Indigo →
 * primary-container gradient, "Items Sealed" label, 6xl extrabold
 * count, frosted-glass strength pill with shield glyph, decorative
 * blurred indigo orbs in the corners, inline SVG vault keys arc.
 *
 * Translated from personal-finance's NetWorthCard.tsx (catalog §1.1)
 * with Sigil's diamond/shield iconography.
 */
export function VaultHeroCard({ itemCount, strengthScore, syncedLabel }: VaultHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 6),
        cm.when({ from: 'md' }).sp('p', 10),
        cm.minH({ px: 240 }),
        cm.when({ from: 'md' }).minH({ px: 320 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('indigo-900'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ direction: 'col', gap: 'md' }),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <span
            className={cm.cn(cm.textSize('xl'), cm.iconGlyphFont, cm.textColor('emerald-300'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            diamond
          </span>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 80),
            )}
          >
            {t('vaultHeroCard.title', {}, { defaultValue: 'Items Sealed' })}
          </h2>
        </div>

        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'md' }), cm.flexWrap('wrap'))}>
          <span
            className={cm.cn(
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
          >
            {t('vaultHeroCard.count', { count: itemCount }, { defaultValue: '{{count}}' })}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
            )}
          >
            <span
              className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
              aria-hidden="true"
            >
              shield
            </span>
            {t(
              'vaultHeroCard.strength',
              { score: strengthScore },
              { defaultValue: '{{score}}% strength' },
            )}
          </span>
        </div>
      </div>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ direction: 'col', gap: 'sm' }),
        )}
      >
        <div
          className={cm.cn(
            cm.h(20),
            cm.w('full'),
            cm.flex({ align: 'end', gap: 'xs' }),
            cm.opacity(50),
          )}
        >
          <svg
            className={cm.cn(cm.w('full'), cm.h('full'))}
            viewBox="0 0 400 80"
            preserveAspectRatio="none"
          >
            <path
              d="M0,60 Q40,40 80,55 T160,30 T240,40 T320,15 T400,25 L400,80 L0,80 Z"
              fill="white"
              opacity="0.25"
            />
            <path
              d="M0,60 Q40,40 80,55 T160,30 T240,40 T320,15 T400,25"
              fill="none"
              stroke="white"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
        {syncedLabel && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('white', 70),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              cloud_done
            </span>
            {syncedLabel}
          </span>
        )}
      </div>

      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', 10),
          cm.offset('top', 10),
          cm.bgColor('emerald-300', 30),
          cm.blur('xl'),
        )}
        aria-hidden="true"
      />
    </div>
  )
}

export default VaultHeroCard
