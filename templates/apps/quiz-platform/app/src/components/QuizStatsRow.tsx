/**
 * Triad of KPI cards with a coloured left accent — quizzes played,
 * accuracy, current streak. Mirrors the polished triad used on Discover
 * and Profile.
 *
 * Translated from lms/KpiCard.tsx and crm-style left-accent KPI cards
 * (the shared inset accent bar + label in its color + extrabold value + hover lift).
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type QuizStat = {
  key: string
  label: string
  value: string
  delta?: string
  glyph: string
  accent: 'primary' | 'amber' | 'emerald'
}

export type QuizStatsRowProps = {
  stats: QuizStat[]
}

/** The color the card's accent bar and label take (`--mol-accent`). */
const ACCENT_TO_VAR: Record<QuizStat['accent'], string> = {
  primary: 'var(--color-primary)',
  amber: 'var(--color-amber-500)',
  emerald: 'var(--color-emerald-500)',
}

const ACCENT_TO_TEXT: Record<QuizStat['accent'], string> = {
  get primary() {
    return getClassMap().textColor('primary')
  },
  get amber() {
    return getClassMap().textColor('warning')
  },
  get emerald() {
    return getClassMap().textColor('success')
  },
}

const ACCENT_TO_BG: Record<QuizStat['accent'], string> = {
  get primary() {
    return getClassMap().bgColor('primary-container', 40)
  },
  get amber() {
    return getClassMap().bgColor('warning-light')
  },
  get emerald() {
    return getClassMap().bgColor('success-light')
  },
}

export function QuizStatsRow({ stats }: QuizStatsRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <section
      className={cm.cn(
        cm.grid({ cols: 1, gap: 'lg' }),
        cm.when({ from: 'sm' }).gridColumns(2),
        cm.when({ from: 'lg' }).gridColumns(3),
      )}
    >
      {stats.map((stat) => (
        <div
          key={stat.key}
          className={cm.cn(
            cm.sp('p', 6),
            cm.accentCard({ tone: 'custom' }),
            'group',
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 10),
            cm.transition('transform'),
            cm.when({ on: 'hover' }).translateY(-0.5),
          )}
          style={{ ['--mol-accent' as string]: ACCENT_TO_VAR[stat.accent] }}
        >
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
            <span
              className={cm.cn(
                cm.w(10),
                cm.h(10),
                cm.cornerRadius('xl'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                ACCENT_TO_BG[stat.accent],
                ACCENT_TO_TEXT[stat.accent],
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">{stat.glyph}</span>
            </span>
            {stat.delta ? (
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  ACCENT_TO_BG[stat.accent],
                  ACCENT_TO_TEXT[stat.accent],
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  trending_up
                </span>
                {stat.delta}
              </span>
            ) : null}
          </div>
          <p className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.sp('mb', 1))}>
            {t(`quizStatsRow.${stat.key}.label`, {}, { defaultValue: stat.label })}
          </p>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('3xl'),
              cm.letterSpacing('tight'),
              cm.fontWeight('extrabold'),
            )}
          >
            {t(
              `quizStatsRow.${stat.key}.value`,
              { value: stat.value },
              { defaultValue: '{{value}}' },
            )}
          </p>
        </div>
      ))}
    </section>
  )
}

export default QuizStatsRow
