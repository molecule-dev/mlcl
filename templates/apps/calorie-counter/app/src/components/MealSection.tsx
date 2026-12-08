import { getClassMap } from '@molecule/app-ui'

export type MealKey = 'breakfast' | 'lunch' | 'dinner' | 'snacks'

export interface FoodEntry {
  id: string
  name: string
  calories: number
}

interface MealSectionProps {
  meal: MealKey
  /** Translated meal title (Breakfast/Lunch/Dinner/Snacks). */
  title: string
  /** Material-symbols icon name for the meal. */
  icon: string
  /** Logged entries — empty array renders the "What's for X?" empty state. */
  entries: FoodEntry[]
  /** Total calories label suffix (defaults to 'cal'). */
  unit?: string
  /** Optional click handler for the empty/Add slot. */
  onAdd?: () => void
  /** Translated empty-state CTA. Falls back to "What's next?" */
  emptyLabel?: string
  /** Translated "tap to log" subtitle. */
  emptyHint?: string
}

/** Per-meal accent: the bar color (read by `cm.accentCard({ tone: 'custom' })`) and the icon tint. */
const ACCENT: Record<MealKey, { bar: string; text: string }> = {
  breakfast: {
    bar: 'var(--color-breakfast)',
    get text() {
      return getClassMap().textColor('breakfast')
    },
  },
  lunch: {
    bar: 'var(--color-lunch)',
    get text() {
      return getClassMap().textColor('lunch')
    },
  },
  dinner: {
    bar: 'var(--color-dinner)',
    get text() {
      return getClassMap().textColor('dinner')
    },
  },
  snacks: {
    bar: 'var(--color-snacks)',
    get text() {
      return getClassMap().textColor('snacks')
    },
  },
}

/**
 * One meal column on the Today grid — header (icon + name + total) plus a
 * vertical stack of logged FoodEntry pills, or an empty "tap to add" state.
 *
 * 3px left-border accent in the meal's brand color, per DESIGN.md
 * "Meal Section Card" recipe.
 */
export function MealSection({
  meal,
  title,
  icon,
  entries,
  unit = 'cal',
  onAdd,
  emptyLabel = "What's next?",
  emptyHint = 'Tap to log',
}: MealSectionProps) {
  const cm = getClassMap()
  const total = entries.reduce((sum, e) => sum + e.calories, 0)
  const isEmpty = entries.length === 0
  const accent = ACCENT[meal]

  if (isEmpty) {
    return (
      <button
        type="button"
        onClick={onAdd}
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.sp('p', 5),
          cm.accentCard({ tone: 'custom' }),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderStyle('dashed'),
          cm.borderColor('outline', undefined, 50),
          cm.minH({ px: 160 }),
          cm.cursor('pointer'),
          cm.when({ on: 'hover' }).bgColor('surface-variant', 30),
          cm.transition('colors'),
          'group',
        )}
        style={{ ['--mol-accent' as string]: accent.bar }}
      >
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('4xl'),
            cm.sp('mb', 2),
            cm.opacity(50),
            cm.when({ group: 'hover' }).scale(110),
            cm.transition('transform'),
            accent.text,
          )}
        >
          {icon}
        </span>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {emptyLabel}
        </span>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-surface-variant', 60),
            cm.sp('mt', 1),
          )}
        >
          {emptyHint}
        </span>
      </button>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.sp('p', 5),
        cm.accentCard({ tone: 'custom' }),
        cm.bgColor('surface'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.h('full'),
      )}
      style={{ ['--mol-accent' as string]: accent.bar }}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
        <div className={cm.flex({ align: 'center', gap: 'xs' })}>
          <span aria-hidden="true" className={cm.cn('material-symbols-outlined', accent.text)}>
            {icon}
          </span>
          <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>{title}</h3>
        </div>
        <span
          className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'), cm.tabularNumbers)}
        >
          {total}{' '}
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.fontWeight('normal'),
            )}
          >
            {unit}
          </span>
        </span>
      </div>
      <ul
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'xs' }),
          cm.listStyle('none'),
          cm.flexFactor(1),
        )}
      >
        {entries.map((e) => (
          <li
            key={e.id}
            className={cm.cn(
              cm.flex({ justify: 'between' }),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.bgColor('surface-variant', 50),
              cm.cornerRadius('lg'),
            )}
          >
            <span>{e.name}</span>
            <span className={cm.cn(cm.textSize('xs'), cm.tabularNumbers)}>
              {e.calories} {unit}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
