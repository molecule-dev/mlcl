import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface GridPreviewCell {
  /** Display value (already formatted). */
  display: string
  /** Type-aware visual treatment. */
  type?: 'text' | 'number' | 'currency' | 'percent' | 'select' | 'formula' | 'date'
  /** Optional tint for select/category cells. */
  tint?: 'emerald' | 'rose' | 'amber' | 'violet' | 'primary'
  /** Whether this cell is the currently selected one (blue 2px border). */
  selected?: boolean
  /** Right-align numerically? Defaults true for number/currency/percent. */
  numeric?: boolean
}

export interface GridPreviewProps {
  /** Column headers — first column shown blank for row numbers. */
  columns: { id: string; label: string; type?: GridPreviewCell['type']; width?: number }[]
  /** 2D array of cells, columns × rows. */
  rows: GridPreviewCell[][]
  /** Optional formula bar text (mono, with =SUM(... syntax-highlighted). */
  formula?: string
  /** Currently selected cell coordinate, e.g. "C7". */
  selectedCellRef?: string
}

const SELECT_TINT: Record<NonNullable<GridPreviewCell['tint']>, { bg: string; text: string }> = {
  emerald: {
    get bg() {
      return getClassMap().bgColor('success-light')
    },
    get text() {
      return getClassMap().textColor('success')
    },
  },
  rose: {
    get bg() {
      return getClassMap().bgColor('rose-100')
    },
    get text() {
      return getClassMap().textColor('error')
    },
  },
  amber: {
    get bg() {
      return getClassMap().bgColor('warning-light')
    },
    get text() {
      return getClassMap().textColor('warning')
    },
  },
  violet: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('violet-100'),
        getClassMap().when({ dark: true }).bgColor('violet-500', 15),
      )
    },
    get text() {
      return getClassMap().cn(
        getClassMap().textColor('violet-700'),
        getClassMap().when({ dark: true }).textColor('violet-300'),
      )
    },
  },
  primary: {
    get bg() {
      return getClassMap().bgColor('primary-fixed')
    },
    get text() {
      return getClassMap().textColor('primary')
    },
  },
}

/**
 * Calcite signature visual — a polished mini-spreadsheet preview with
 * formula bar, type-aware column headers, blue-tinted selected cell, and
 * tabular-nums numeric columns.
 *
 * Bespoke to spreadsheet/Calcite — there is no polished sibling for a
 * spreadsheet grid, so this synthesizes the editorial-table treatment from
 * personal-finance/AccountRecentTransactions.tsx with the formula bar /
 * cell-ref language called out in DESIGN.md.
 */
export function GridPreview({ columns, rows, formula, selectedCellRef }: GridPreviewProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.w('full'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.shadow('sm'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 4),
          cm.sp('py', 2),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-low'),
        )}
      >
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(7),
            cm.h(7),
            cm.cornerRadius('lg'),
            cm.bgColor('formula-light'),
            cm.textColor('formula'),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.flexShrink(0),
          )}
          style={{ backgroundColor: 'var(--color-formula-light)', color: 'var(--color-formula)' }}
          aria-hidden="true"
        >
          fx
        </span>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.fontFamily('mono'),
            cm.textColor('on-surface-variant'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.borderWidth(undefined, 'right'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.sp('pr', 3),
          )}
        >
          {selectedCellRef || 'A1'}
        </span>
        <code
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 13 }),
            cm.textColor('on-surface'),
            cm.flexFactor(1),
            cm.textTruncate,
          )}
        >
          {formula
            ? formula
            : t(
                'gridPreview.emptyFormula',
                {},
                { defaultValue: '— select a cell to view its formula' },
              )}
        </code>
      </div>
      {/* tabIndex: scrollable-region-focusable (axe serious) — a scroll-only
          region must be keyboard-reachable */}
      <div
        className={cm.overflow('auto', 'x')}
        tabIndex={0}
        role="region"
        aria-label={t('gridPreview.region', undefined, { defaultValue: 'Grid preview' })}
      >
        <table
          className={cm.cn(
            cm.w('full'),
            cm.textSize({ px: 13 }),
            cm.fontFamily('mono'),
            cm.tabularNumbers,
            cm.tableBorders('collapse'),
          )}
        >
          <thead>
            <tr className={cm.bgColor('surface-container-low')}>
              <th
                className={cm.cn(
                  cm.position('sticky'),
                  cm.offset('left', 0),
                  cm.zIndex(10),
                  cm.bgColor('surface-container-low'),
                  cm.w(12),
                  cm.h(8),
                  cm.textAlign('center'),
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('outline-variant'),
                )}
              >
                #
              </th>
              {columns.map((col) => (
                <th
                  key={col.id}
                  className={cm.cn(
                    cm.h(8),
                    cm.sp('px', 3),
                    cm.textAlign('left'),
                    cm.fontWeight('semibold'),
                    cm.textSize({ px: 12 }),
                    cm.textColor('on-surface'),
                    cm.borderWidth(2, 'bottom'),
                    cm.borderColor('outline-variant'),
                    cm.borderWidth(undefined, 'right'),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.when({ last: true }).borderWidth(0, 'right'),
                    cm.whiteSpace('nowrap'),
                  )}
                  style={{ width: col.width || 160, minWidth: col.width || 120 }}
                >
                  <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 14 }),
                        cm.textColor('on-surface-variant'),
                      )}
                      aria-hidden="true"
                    >
                      {col.type === 'number' || col.type === 'currency' || col.type === 'percent'
                        ? 'pin'
                        : col.type === 'date'
                          ? 'calendar_today'
                          : col.type === 'formula'
                            ? 'function'
                            : col.type === 'select'
                              ? 'arrow_drop_down_circle'
                              : 'short_text'}
                    </span>
                    {col.label}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className={cm.cn(
                  cm.when({ on: 'hover' }).bgColor('cell-selected', 40),
                  cm.transition('colors'),
                  'group',
                )}
              >
                <td
                  className={cm.cn(
                    cm.position('sticky'),
                    cm.offset('left', 0),
                    cm.zIndex(10),
                    cm.bgColor('surface-container-low', 80),
                    cm.when({ group: 'hover' }).bgColor('cell-selected', 40),
                    cm.w(12),
                    cm.h(8),
                    cm.textAlign('center'),
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.borderWidth(undefined, 'right'),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  {rIdx + 1}
                </td>
                {row.map((cell, cIdx) => {
                  const numeric =
                    cell.numeric ??
                    (cell.type === 'number' || cell.type === 'currency' || cell.type === 'percent')
                  const isFormula = cell.type === 'formula'
                  const isSelect = cell.type === 'select' && cell.tint
                  return (
                    <td
                      key={cIdx}
                      className={cm.cn(
                        cm.h(8),
                        cm.sp('px', 3),
                        cm.borderWidth(undefined, 'right'),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.borderWidth(undefined, 'bottom'),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.when({ last: true }).borderWidth(0, 'right'),
                        cm.whiteSpace('nowrap'),
                        numeric ? cm.textAlign('right') : cm.textAlign('left'),
                        cell.selected
                          ? [
                              cm.outline(),
                              cm.outline(2),
                              cm.outlineColor('primary'),
                              cm.outlineOffset(-2),
                              cm.bgColor('cell-editing'),
                            ].join(' ')
                          : '',
                        isFormula
                          ? cm.cn(cm.textColor('formula'), cm.fontWeight('bold'))
                          : cm.textColor('on-surface'),
                      )}
                      style={
                        cell.selected
                          ? { backgroundColor: 'var(--color-cell-editing)' }
                          : isFormula
                            ? { color: 'var(--color-formula)' }
                            : undefined
                      }
                    >
                      {isSelect ? (
                        <span
                          className={cm.cn(
                            cm.sp('px', 2),
                            cm.sp('py', 0),
                            cm.roundedFull,
                            cm.textSize({ px: 11 }),
                            cm.fontWeight('bold'),
                            cm.display('inline-flex'),
                            cm.alignItems('center'),
                            SELECT_TINT[cell.tint!].bg,
                            SELECT_TINT[cell.tint!].text,
                          )}
                        >
                          {cell.display}
                        </span>
                      ) : (
                        cell.display
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
