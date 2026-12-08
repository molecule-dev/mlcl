import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Today's checklist row — large rounded toggle, emoji + name + category pill,
 * streak counter on the right with flame color when active. Hover lift.
 *
 * Translated from personal-finance/ActivityRow.tsx (left-icon + title + meta
 * + right-amount layout) with toggle interaction inspired by KpiCard hover.
 */

export type HabitCategory = 'health' | 'mind' | 'creativity' | 'social' | 'learning'

interface HabitChecklistRowProps {
  id: string
  name: string
  emoji: string
  category: HabitCategory
  cadence: 'daily' | 'weekly'
  currentStreak: number
  completedToday: boolean
  onToggle: () => void
}

const CATEGORY_PALETTE: Record<HabitCategory, { bg: string; fg: string; label: string }> = {
  health: {
    get bg() {
      return getClassMap().bgColor('success-container')
    },
    get fg() {
      return getClassMap().textColor('on-success-container')
    },
    label: 'Health',
  },
  mind: {
    get bg() {
      return getClassMap().bgColor('primary-container')
    },
    get fg() {
      return getClassMap().textColor('on-primary-container')
    },
    label: 'Mind',
  },
  creativity: {
    get bg() {
      return getClassMap().bgColor('tertiary-container')
    },
    get fg() {
      return getClassMap().textColor('on-tertiary-container')
    },
    label: 'Creativity',
  },
  social: {
    get bg() {
      return getClassMap().bgColor('secondary-container')
    },
    get fg() {
      return getClassMap().textColor('on-secondary-container')
    },
    label: 'Social',
  },
  learning: {
    get bg() {
      return getClassMap().bgColor('warning-container')
    },
    get fg() {
      return getClassMap().textColor('on-warning-container')
    },
    label: 'Learning',
  },
}

export function HabitChecklistRow({
  id,
  name,
  emoji,
  category,
  cadence,
  currentStreak,
  completedToday,
  onToggle,
}: HabitChecklistRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const palette = CATEGORY_PALETTE[category]

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.sp('p', 4),
        cm.bgColor('surface-container-lowest'),
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.cornerRadius('2xl'),
        cm.transition('all'),
        'group',
        cm.shadow('sm'),
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={completedToday}
        data-testid={`habit-toggle-${id}`}
        aria-label={t(
          'habitChecklistRow.toggleAria',
          { name },
          { defaultValue: 'Toggle {{name}}' },
        )}
        className={cm.cn(
          cm.h(10),
          cm.w(10),
          cm.shrink0,
          cm.roundedFull,
          cm.flex({ align: 'center', justify: 'center' }),
          cm.transition('all'),
          completedToday
            ? cm.cn(
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('on-primary'),
                cm.shadow('md'),
                cm.scale(105),
              )
            : cm.cn(
                cm.borderWidth(2),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.when({ on: 'hover' }).borderColor('primary'),
              ),
        )}
      >
        {completedToday ? (
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.fontWeight('bold'))}
            aria-hidden="true"
          >
            check
          </span>
        ) : null}
      </button>

      <Link to={`/habits/${id}`} className={cm.cn(cm.flex1, cm.minW(0))}>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <span aria-hidden="true" className={cm.cn(cm.textSize('xl'))}>
            {emoji}
          </span>
          <span
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('bold'),
              cm.textTruncate,
              cm.textColor('on-surface'),
            )}
          >
            {name}
          </span>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.fontWeight('bold'),
              palette.bg,
              palette.fg,
              cm.textSize({ px: 10 }),
              cm.sp('py', 0.5),
              cm.cornerRadius('full'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t(`category.${category}`, {}, { defaultValue: palette.label })}
          </span>
        </div>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mt', 1),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('habitChecklistRow.cadence', { cadence }, { defaultValue: '{{cadence}}' })}
        </p>
      </Link>

      <div className={cm.cn(cm.shrink0, cm.textCenter, cm.sp('px', 3))}>
        <p
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
          style={
            currentStreak > 0
              ? { color: 'var(--color-flame)' }
              : { color: 'var(--color-foreground-tertiary)' }
          }
        >
          {currentStreak}
        </p>
        <p
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('habitChecklistRow.dayCount', {}, { defaultValue: 'days' })}
        </p>
      </div>
    </div>
  )
}
