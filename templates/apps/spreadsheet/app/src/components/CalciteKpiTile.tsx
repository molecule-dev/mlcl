import { getClassMap } from '@molecule/app-ui'

export interface CalciteKpiTileProps {
  /** Material Symbol glyph name (e.g. `grid_on`, `bolt`, `function`). */
  icon: string
  /** Color accent — drives top-border + icon background. */
  accent?: 'primary' | 'success' | 'warning' | 'error' | 'info'
  /** Tile label (small uppercase tracking-widest). */
  label: string
  /** Big metric value. */
  value: string | number
  /** Status pill copy (right-aligned, top-right). */
  status?: string
  /** Status pill tint. Defaults to `accent`. */
  statusAccent?: CalciteKpiTileProps['accent']
  /** Optional supporting line under the value. */
  hint?: string
}

const ACCENT_BORDER: Record<NonNullable<CalciteKpiTileProps['accent']>, string> = {
  get primary() {
    return getClassMap().borderColor('primary')
  },
  get success() {
    return getClassMap().borderColor('emerald-500')
  },
  get warning() {
    return getClassMap().borderColor('amber-500')
  },
  get error() {
    return getClassMap().borderColor('error')
  },
  get info() {
    return getClassMap().borderColor('violet-500')
  },
}

const ACCENT_BG: Record<NonNullable<CalciteKpiTileProps['accent']>, string> = {
  get primary() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-fixed'),
      getClassMap().textColor('primary'),
    )
  },
  get success() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get warning() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get error() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('error'),
    )
  },
  get info() {
    return getClassMap().cn(
      getClassMap().bgColor('violet-100'),
      getClassMap().when({ dark: true }).bgColor('violet-500', 15),
      getClassMap().textColor('violet-600'),
      getClassMap().when({ dark: true }).textColor('violet-300'),
    )
  },
}

const STATUS_TEXT: Record<NonNullable<CalciteKpiTileProps['accent']>, string> = {
  get primary() {
    return getClassMap().textColor('primary')
  },
  get success() {
    return getClassMap().textColor('success')
  },
  get warning() {
    return getClassMap().textColor('warning')
  },
  get error() {
    return getClassMap().textColor('error')
  },
  get info() {
    return getClassMap().cn(
      getClassMap().textColor('violet-600'),
      getClassMap().when({ dark: true }).textColor('violet-300'),
    )
  },
}

/**
 * Calcite dashboard KPI tile — left-bordered card with type icon chip,
 * uppercase 10px label, extrabold value, hover lift.
 *
 * Translated from project-management's KpiCard.tsx but adapted to the
 * Calcite blue/emerald palette and the data-grid icon vocabulary.
 */
export function CalciteKpiTile({
  icon,
  accent = 'primary',
  label,
  value,
  status,
  statusAccent,
  hint,
}: CalciteKpiTileProps) {
  const cm = getClassMap()
  const statusColor = STATUS_TEXT[statusAccent ?? accent]
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.borderWidth(4, 'top'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
        cm.duration(300),
        ACCENT_BORDER[accent],
      )}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
        <span
          className={cm.cn(
            cm.sp('p', 2),
            cm.iconGlyphFont,
            cm.cornerRadius('lg'),
            ACCENT_BG[accent],
          )}
          style={{ fontVariationSettings: "'FILL' 1" }}
          aria-hidden="true"
        >
          {icon}
        </span>
        {status && (
          <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), statusColor)}>
            {status}
          </span>
        )}
      </div>
      <p
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
          cm.sp('mb', 2),
        )}
      >
        {label}
      </p>
      <p
        className={cm.cn(
          cm.textSize('4xl'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
          cm.tabularNumbers,
        )}
      >
        {value}
      </p>
      {hint && (
        <p className={cm.cn(cm.sp('mt', 2), cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {hint}
        </p>
      )}
    </div>
  )
}
