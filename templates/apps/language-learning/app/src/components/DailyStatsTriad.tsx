import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface DailyStatsTriadProps {
  hearts: number
  heartsMax: number
  wordsLearned: number
  minutesPracticed: number
}

/**
 * Triad of compact KPI cards — hearts left, words learned, minutes today.
 * Each card uses a colored left-accent bar, uppercase 10px font-black label,
 * 3xl extrabold value, and a Material Symbols icon chip on the right.
 *
 * Translated from the personal-finance KPI-row pattern with the
 * banking-dashboard AccountsTriad icon-chip treatment.
 */
export function DailyStatsTriad({
  hearts,
  heartsMax,
  wordsLearned,
  minutesPracticed,
}: DailyStatsTriadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const items = [
    {
      key: 'hearts',
      label: t('dailyStatsTriad.heartsLabel', {}, { defaultValue: 'Hearts' }),
      value: t(
        'dailyStatsTriad.heartsValue',
        { current: hearts, max: heartsMax },
        { defaultValue: '{{current}}/{{max}}' },
      ),
      hint: t('dailyStatsTriad.heartsHint', {}, { defaultValue: 'Refill at each lesson start' }),
      icon: 'favorite',
      accent: cm.borderColor('red-500', 'left'),
      tint: cm.textColor('error'),
    },
    {
      key: 'words',
      label: t('dailyStatsTriad.wordsLabel', {}, { defaultValue: 'Words mastered' }),
      value: wordsLearned.toLocaleString(),
      hint: t('dailyStatsTriad.wordsMasteryHint', {}, { defaultValue: 'Words at mastery 4+' }),
      icon: 'auto_stories',
      accent: cm.borderColor('primary', 'left'),
      tint: cm.textColor('primary'),
    },
    {
      key: 'minutes',
      label: t('dailyStatsTriad.minutesLabel', {}, { defaultValue: 'Minutes today' }),
      value: t(
        'dailyStatsTriad.minutesValue',
        { count: minutesPracticed },
        { defaultValue: '{{count}} min' },
      ),
      hint: t('dailyStatsTriad.minutesHint', {}, { defaultValue: 'From today’s exercises' }),
      icon: 'schedule',
      accent: cm.borderColor('secondary', 'left'),
      tint: cm.textColor('secondary'),
    },
  ] as const

  return (
    <section
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'sm' }).gridColumns(3),
      )}
    >
      {items.map((item) => (
        <div
          key={item.key}
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.transition('transform'),
            cm.accentCard({ tone: 'custom' }),
          )}
          style={{
            ['--mol-accent' as string]: `var(--color-${item.accent.replace(/^border-l-/, '')})`,
          }}
        >
          <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
            <p className={cm.accentCardLabel({ tone: 'custom' })}>{item.label}</p>
            <div
              className={cm.cn(
                cm.sp('p', 2),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                item.tint,
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                {item.icon}
              </span>
            </div>
          </div>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.tabularNumbers,
            )}
          >
            {item.value}
          </p>
          <p
            className={cm.cn(cm.textSize('xs'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {item.hint}
          </p>
        </div>
      ))}
    </section>
  )
}

export default DailyStatsTriad
