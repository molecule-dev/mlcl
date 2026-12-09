import { useTranslation } from '@molecule/app-react'
import type { AccentTone } from '@molecule/app-ui'
import { getClassMap } from '@molecule/app-ui'

/**
 * Quad of summary KPI cards — uppercase 10px label, extrabold value, accent
 * an inset accent bar, hover lift. Sits below the RevenueHeroCard on the seller
 * dashboard.
 *
 * Translated from personal-finance/DashboardAccountOverview.tsx + the §2.3
 * KPI grid recipe from POLISHED-PATTERN-CATALOG.md.
 */

export interface CreatorStat {
  /** Stable key used for translation namespace. */
  key: string
  label: string
  value: string
  delta?: string
  deltaPositive?: boolean
  icon: string
  /** Tailwind border + icon accent color (one of: primary, accent, success, info). */
  accent?: 'primary' | 'accent' | 'success' | 'info'
}

/** The card's accent-bar tone; `accent` is the theme's accent color, which has no semantic tone. */
const ACCENT_TONE: Record<NonNullable<CreatorStat['accent']>, AccentTone> = {
  primary: 'primary',
  accent: 'custom',
  success: 'success',
  info: 'info',
}

const ACCENT_ICON: Record<NonNullable<CreatorStat['accent']>, string> = {
  get primary() {
    return getClassMap().cn(
      getClassMap().textColor('primary'),
      getClassMap().bgColor('primary-light'),
    )
  },
  get accent() {
    return getClassMap().cn(
      getClassMap().textColor('accent'),
      getClassMap().bgColor('accent-light'),
    )
  },
  get success() {
    return getClassMap().cn(
      getClassMap().textColor('success'),
      getClassMap().bgColor('success-light'),
    )
  },
  get info() {
    return getClassMap().cn(getClassMap().textColor('info'), getClassMap().bgColor('info-light'))
  },
}

interface CreatorStatGridProps {
  stats: CreatorStat[]
}

export default function CreatorStatGrid({ stats }: CreatorStatGridProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'sm' }).gridColumns(2),
        cm.when({ from: 'lg' }).gridColumns(4),
      )}
      aria-label={t('creatorStatGrid.label', {}, { defaultValue: 'Creator highlights' })}
    >
      {stats.map((stat) => {
        const accent = stat.accent ?? 'primary'
        return (
          <div
            key={stat.key}
            className={cm.cn(
              cm.sp('p', 6),
              cm.accentCard({ tone: ACCENT_TONE[accent] }),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.when({ on: 'hover' }).shadow('md'),
              cm.when({ on: 'hover' }).translateY(-0.5),
              cm.transition('all'),
              cm.duration(300),
            )}
            style={
              accent === 'accent'
                ? { ['--mol-accent' as string]: 'var(--color-accent)' }
                : undefined
            }
          >
            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 2),
                  cm.roundedFull,
                  cm.flex({ align: 'center', justify: 'center' }),
                  ACCENT_ICON[accent],
                )}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                  {stat.icon}
                </span>
              </div>
              {stat.delta && (
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('xs'),
                    stat.deltaPositive ? cm.textColor('success') : cm.textColor('error'),
                  )}
                >
                  {stat.delta}
                </span>
              )}
            </div>
            <p className={cm.accentCardLabel({ tone: ACCENT_TONE[accent] })}>{stat.label}</p>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.sp('mt', 1),
                cm.textColor('on-surface'),
              )}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {stat.value}
            </p>
          </div>
        )
      })}
    </section>
  )
}

export { CreatorStatGrid }
