import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { type MuscleGroup, MuscleGroupBadge } from './MuscleGroupBadge.js'

export interface WorkoutHistoryEntry {
  id: string
  /** Workout title, e.g. "Push Day A" or "Heavy Squats". */
  name: string
  /** Human-readable date — already formatted upstream. */
  date: string
  /** Total volume in kg or lbs. */
  totalVolume: number
  /** Display unit. */
  unit?: string
  /** Duration in minutes. */
  durationMin: number
  /** Sets logged. */
  sets: number
  /** Number of personal records set in this workout. */
  newPRs?: number
  /** Primary muscle groups trained. */
  muscleGroups: MuscleGroup[]
}

interface WorkoutHistoryRowProps {
  entry: WorkoutHistoryEntry
}

/**
 * Editorial workout-history row — workout name + date on the left, total
 * volume (extrabold tabular-num), duration pill, sets count, optional PR
 * pill, and a row of muscle-group pills. Hover lifts the whole row to the
 * surface-container-low surface.
 *
 * Translated from crm/blog ActivityRow.tsx + personal-finance
 * AccountRecentTransactions.tsx editorial table style.
 */
export function WorkoutHistoryRow({ entry }: WorkoutHistoryRowProps) {
  const cm = getClassMap()
  const unit = entry.unit ?? 'kg'

  return (
    <Link
      to={`/history/${entry.id}`}
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'sm' }),
        cm.sp('p', 5),
        cm.cornerRadius('xl'),
        cm.bgColor('surface'),
        cm.borderWidth(),
        cm.borderColor('outline', undefined, 40),
        cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
        cm.when({ on: 'hover' }).bgColor('surface-variant', 40),
        cm.transition('colors'),
        'group',
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'start', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.flex({ direction: 'col', gap: 'xs' })}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            {entry.date}
          </span>
          <h3
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {entry.name}
          </h3>
        </div>
        <div className={cm.cn(cm.flex({ direction: 'col', align: 'end' }))}>
          <span
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
              cm.tabularNumbers,
              cm.lineHeight('none'),
            )}
          >
            {entry.totalVolume.toLocaleString()}{' '}
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('bold'),
              )}
            >
              {unit}
            </span>
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 1),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('bold'),
            )}
          >
            Total volume
          </span>
        </div>
      </header>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.cornerRadius('full'),
            cm.bgColor('surface-variant'),
            cm.textColor('on-surface-variant'),
            cm.fontWeight('semibold'),
            cm.tabularNumbers,
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
            schedule
          </span>
          {entry.durationMin} min
        </span>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.cornerRadius('full'),
            cm.bgColor('surface-variant'),
            cm.textColor('on-surface-variant'),
            cm.fontWeight('semibold'),
            cm.tabularNumbers,
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
            fitness_center
          </span>
          {entry.sets} sets
        </span>
        {entry.newPRs && entry.newPRs > 0 ? (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.cornerRadius('full'),
              cm.bgColor('pr-light'),
              cm.textColor('pr-text'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.tabularNumbers,
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              local_fire_department
            </span>
            {entry.newPRs} PR{entry.newPRs === 1 ? '' : 's'}
          </span>
        ) : null}
        <span className={cm.cn(cm.flexFactor(1))} />
        <div className={cm.flex({ gap: 'xs' })}>
          {entry.muscleGroups.map((g) => (
            <MuscleGroupBadge key={g} group={g} compact />
          ))}
        </div>
      </div>
    </Link>
  )
}
