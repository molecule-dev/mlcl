/**
 * Savings-goal card — name, saved/target, percentage chip, progress bar,
 * monthly contribution + target date footnote. Tonal hover lift.
 *
 * Translated from personal-finance's SavingGoalCard / VacationGoalCard
 * treatment — kept the right-aligned percentage chip and 6px-rounded-full
 * progress bar with goal-state color coding (met / partial / unstarted).
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatMoney, getCurrency } from '../lib/format.js'

export interface Goal {
  id: string
  name: string
  target_cents: number
  saved_cents: number
  monthly_contribution_cents: number
  target_date: string | null
  category_name: string
}

interface GoalProgressCardProps {
  goal: Goal
}

function fmt(cents: number): string {
  return formatMoney(cents, getCurrency(), { fractionDigits: 0 })
}

function fmtDate(iso: string | null, t: ReturnType<typeof useTranslation>['t']): string {
  if (!iso) return t('goalProgressCard.openEnded', {}, { defaultValue: 'No deadline' })
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
}

export function GoalProgressCard({ goal }: GoalProgressCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const percent =
    goal.target_cents === 0
      ? 0
      : Math.min(100, Math.round((goal.saved_cents / goal.target_cents) * 100))
  const met = percent >= 100
  const unstarted = goal.saved_cents === 0
  const barColor = met
    ? cm.bgColor('success')
    : unstarted
      ? cm.bgColor('outline-variant')
      : cm.bgColor('secondary')
  const chipColor = met
    ? cm.cn(cm.bgColor('success', 15), cm.textColor('success'))
    : unstarted
      ? cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant'))
      : cm.cn(cm.bgColor('secondary', 15), cm.textColor('secondary'))

  return (
    <Link
      to={`/goals/${goal.id}`}
      className={cm.cn(
        cm.sp('p', 6),
        cm.display('block'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
        'group',
      )}
      data-mol-id={`goal-card-${goal.id}`}
    >
      <div className={cm.flex({ align: 'start', justify: 'between', gap: 'md' })}>
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <p
            className={cm.cn(
              cm.fontWeight('extrabold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {goal.category_name}
          </p>
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.textColor('on-surface'),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {goal.name}
          </h3>
        </div>
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.roundedFull,
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.tabularNumbers,
            chipColor,
          )}
        >
          {t('goalProgressCard.percent', { percent }, { defaultValue: '{{percent}}%' })}
        </span>
      </div>
      <div className={cm.cn(cm.sp('mt', 5), cm.spaceBetween(2, 'vertical'))}>
        <div className={cm.flex({ align: 'baseline', justify: 'between', gap: 'sm' })}>
          <span
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.letterSpacing('tight'),
            )}
          >
            {fmt(goal.saved_cents)}
          </span>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.tabularNumbers,
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'goalProgressCard.of',
              { amount: fmt(goal.target_cents) },
              { defaultValue: 'of {{amount}}' },
            )}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.h(1.5),
            cm.w('full'),
            cm.cornerRadius('full'),
            cm.bgColor('surface-container'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(cm.h('full'), cm.cornerRadius('full'), cm.transition('all'), barColor)}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
      <div
        className={cm.cn(
          cm.sp('mt', 4),
          cm.flex({ align: 'center', justify: 'between' }),
          cm.textSize('xs'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <span className={cm.flex({ align: 'center', gap: 'xs' })}>
          <span
            className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
            aria-hidden="true"
          >
            savings
          </span>
          {t(
            'goalProgressCard.monthly',
            { amount: fmt(goal.monthly_contribution_cents) },
            { defaultValue: '{{amount}}/mo' },
          )}
        </span>
        <span className={cm.flex({ align: 'center', gap: 'xs' })}>
          <span
            className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
            aria-hidden="true"
          >
            event
          </span>
          {fmtDate(goal.target_date, t)}
        </span>
      </div>
    </Link>
  )
}
