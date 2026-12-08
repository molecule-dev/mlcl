import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface TranslationStatsQuadProps {
  activeProjects: number
  wordsTranslated: number
  qualityScore: number
  teamMembers: number
}

function fmtCompactNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return String(n)
}

interface Stat {
  key: 'activeProjects' | 'words' | 'quality' | 'team'
  defaultLabel: string
  value: string
  icon: string
  tone: string
  trend?: string
}

/**
 * Four-up KPI grid — surface-container-lowest cards with corner orb
 * accent, mono-tabular value, uppercase label.
 *
 * Pattern translated from personal-finance's DashboardAccountOverview
 * triad and the dashboard fixture's `bg-gradient-to-br from-primary/5`
 * decorative corner shape.
 */
export function TranslationStatsQuad({
  activeProjects,
  wordsTranslated,
  qualityScore,
  teamMembers,
}: TranslationStatsQuadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const stats: ReadonlyArray<Stat> = [
    {
      key: 'activeProjects',
      defaultLabel: 'Active projects',
      value: String(activeProjects),
      icon: 'folder_copy',
      tone: cm.textColor('primary'),
    },
    {
      key: 'words',
      defaultLabel: 'Words translated',
      value: fmtCompactNumber(wordsTranslated),
      icon: 'translate',
      tone: cm.textColor('secondary'),
    },
    {
      key: 'quality',
      defaultLabel: 'Avg quality score',
      value: `${qualityScore}%`,
      icon: 'verified',
      tone: cm.textColor('tertiary'),
      trend: t('translationStatsQuad.qualityTrend', {}, { defaultValue: '+2.4 vs last month' }),
    },
    {
      key: 'team',
      defaultLabel: 'Team members',
      value: String(teamMembers),
      icon: 'group',
      tone: cm.textColor('on-secondary-container'),
    },
  ]

  return (
    <section
      className={cm.cn(
        cm.grid({ gap: 'md' }),
        cm.gridColumns(1),
        cm.when({ from: 'sm' }).gridColumns(2),
        cm.when({ from: 'lg' }).gridColumns(4),
      )}
    >
      {stats.map((s) => (
        <div
          key={s.key}
          className={cm.cn(
            cm.sp('p', 5),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('xl'),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('surface-container', undefined, 50),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.transition('transform'),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', 0),
              cm.offset('top', 0),
              cm.w(24),
              cm.h(24),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary', 5),
              cm.gradientTo('transparent'),
              cm.cornerRadius('full'),
              cm.sp('mr', -8),
              cm.sp('mt', -8),
            )}
          />
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('mb', 3),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(`translationStatsQuad.${s.key}`, {}, { defaultValue: s.defaultLabel })}
            </span>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }), s.tone)}
              aria-hidden="true"
            >
              {s.icon}
            </span>
          </div>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.textColor('on-background'),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            {s.value}
          </p>
          {s.trend && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
                cm.position('relative'),
                cm.zIndex(10),
                cm.fontFamily('mono'),
              )}
            >
              {s.trend}
            </p>
          )}
        </div>
      ))}
    </section>
  )
}
