import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Three summary cards — today's completion, active habits, best-ever streak.
 * Each card has a colored icon chip, uppercase 10px label, and font-extrabold
 * value with hover-lift transition.
 *
 * Translated from personal-finance/DashboardAccountOverview.tsx (icon chip
 * pattern) plus project-management/KpiCard.tsx (border accent + lift).
 */

interface HabitStatsTriadProps {
  todayDone: number
  todayTotal: number
  activeHabits: number
  bestEverStreak: number
  bestEverHabit: string
  completionRate: number
}

interface StatProps {
  icon: string
  label: string
  value: string
  caption: string
  accentVar: string
  iconColor: string
}

function StatCard({ icon, label, value, caption, accentVar, iconColor }: StatProps) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.accentCard({ tone: 'custom' }),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
        'group',
      )}
      style={{ ['--mol-accent' as string]: `var(${accentVar})` }}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
        <div
          className={cm.cn(
            cm.sp('p', 3),
            cm.bgColor('surface'),
            cm.cornerRadius('xl'),
            cm.shadow('sm'),
            cm.when({ group: 'hover' }).scale(110),
            cm.transition('transform'),
          )}
          style={{ color: `var(${iconColor})` }}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            {icon}
          </span>
        </div>
        <span className={cm.accentCardLabel({ tone: 'custom' })}>{label}</span>
      </div>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.sp('mb', 1),
          cm.textColor('on-surface-variant'),
        )}
      >
        {caption}
      </p>
      <p
        className={cm.cn(
          cm.textSize('4xl'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
        )}
      >
        {value}
      </p>
    </div>
  )
}

export function HabitStatsTriad({
  todayDone,
  todayTotal,
  activeHabits,
  bestEverStreak,
  bestEverHabit,
  completionRate,
}: HabitStatsTriadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const completionPct = Math.round(completionRate * 100)
  return (
    <section
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'md' }).gridColumns(3),
      )}
    >
      <StatCard
        icon="check_circle"
        accentVar="--mol-color-secondary"
        iconColor="--mol-color-secondary"
        label={t('status.today', {}, { defaultValue: 'Today' })}
        caption={t(
          'habitStatsTriad.todayCaption',
          { pct: completionPct },
          { defaultValue: '{{pct}}% completion this week' },
        )}
        value={t(
          'habitStatsTriad.todayValue',
          { done: todayDone, total: todayTotal },
          { defaultValue: '{{done}}/{{total}}' },
        )}
      />
      <StatCard
        icon="self_improvement"
        accentVar="--mol-color-primary"
        iconColor="--mol-color-primary"
        label={t('status.active', {}, { defaultValue: 'Active' })}
        caption={t(
          'habitStatsTriad.activeCaption',
          {},
          { defaultValue: 'Habits running concurrently' },
        )}
        value={String(activeHabits)}
      />
      <StatCard
        icon="local_fire_department"
        accentVar="--color-flame"
        iconColor="--color-flame"
        label={t('habitStatsTriad.bestLabel', {}, { defaultValue: 'Best ever' })}
        caption={bestEverHabit}
        value={t(
          'habitStatsTriad.bestValue',
          { days: bestEverStreak },
          { defaultValue: '{{days}}d' },
        )}
      />
    </section>
  )
}
