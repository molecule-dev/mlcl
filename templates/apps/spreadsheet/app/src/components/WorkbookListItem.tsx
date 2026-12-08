import type * as React from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface WorkbookSummary {
  id: string
  name: string
  description: string
  /** Owner avatar initials (2 chars). */
  ownerInitials: string
  /** Display name for the owner. */
  ownerName: string
  /** Total rows across all sheets. */
  rowCount: number
  /** Total sheets in the workbook. */
  sheetCount: number
  /** ISO8601 timestamp. */
  updatedAt: string
  starred: boolean
  /** Optional brand-tinted dot for category. */
  category?: 'finance' | 'ops' | 'marketing' | 'product' | 'people'
}

interface WorkbookListItemProps {
  workbook: WorkbookSummary
  /** Optional handler — when provided, render an inline star toggle. */
  onToggleStar?: (id: string, nextStarred: boolean) => void
}

const CATEGORY_TINT: Record<NonNullable<WorkbookSummary['category']>, string> = {
  get finance() {
    return getClassMap().bgColor('emerald-500')
  },
  get ops() {
    return getClassMap().bgColor('amber-500')
  },
  get marketing() {
    return getClassMap().bgColor('pink-500')
  },
  get product() {
    return getClassMap().bgColor('primary')
  },
  get people() {
    return getClassMap().bgColor('violet-500')
  },
}

function formatRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  if (ms < 60_000) return 'now'
  const min = Math.round(ms / 60_000)
  if (min < 60) return `${min}m`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr}h`
  const d = Math.round(hr / 24)
  if (d < 30) return `${d}d`
  return new Date(iso).toLocaleDateString()
}

/**
 * Editorial workbook list-item-row — category-tinted dot, owner avatar
 * tile, monospaced row-count meta, hover translate-x.
 *
 * Translated from api-documentation's EndpointsList row recipe (catalog
 * §3.1) but recoloured for spreadsheet vocabulary (rows × sheets, owner
 * avatar instead of HTTP method badge).
 */
export function WorkbookListItem({ workbook, onToggleStar }: WorkbookListItemProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tint = workbook.category ? CATEGORY_TINT[workbook.category] : cm.bgColor('primary')

  function handleStarClick(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault()
    e.stopPropagation()
    onToggleStar?.(workbook.id, !workbook.starred)
  }

  return (
    <li className="group">
      <Link
        to={`/workbooks/${workbook.id}`}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md' }),
          cm.sp('px', 5),
          cm.sp('py', 4),
          cm.when({ on: 'hover' }).bgColor('surface-container-low'),
          cm.transition('colors'),
        )}
      >
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(10),
            cm.h(10),
            cm.cornerRadius('xl'),
            cm.bgColor('primary-fixed'),
            cm.textColor('primary'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textSize('sm'),
            cm.flexShrink(0),
          )}
          aria-hidden="true"
        >
          {workbook.ownerInitials.slice(0, 2).toUpperCase()}
        </span>
        <span className={cm.cn(cm.flex1, cm.minW(0))}>
          <span className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <span className={cm.cn(cm.w(2), cm.h(2), cm.roundedFull, tint)} aria-hidden="true" />
            <span
              className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'), cm.textTruncate)}
            >
              {workbook.name}
            </span>
            {onToggleStar ? (
              <button
                type="button"
                onClick={handleStarClick}
                data-testid={`workbook-star-${workbook.id}`}
                aria-pressed={workbook.starred}
                aria-label={
                  workbook.starred
                    ? t(
                        'workbookListItem.unstar',
                        { name: workbook.name },
                        { defaultValue: 'Unstar {{name}}' },
                      )
                    : t(
                        'workbookListItem.star',
                        { name: workbook.name },
                        { defaultValue: 'Star {{name}}' },
                      )
                }
                className={cm.cn(
                  cm.flexShrink(0),
                  cm.cornerRadius('full'),
                  cm.sp('p', 0.5),
                  cm.transition('colors'),
                  workbook.starred
                    ? cm.cn(
                        cm.textColor('amber-400'),
                        cm.when({ on: 'hover' }).textColor('warning'),
                      )
                    : cm.cn(
                        cm.textColor('on-surface-variant', 50),
                        cm.when({ on: 'hover' }).textColor('amber-400'),
                      ),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                  style={workbook.starred ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  star
                </span>
              </button>
            ) : (
              workbook.starred && (
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textColor('amber-400'),
                    cm.textSize({ px: 16 }),
                  )}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-label={t('status.starred', {}, { defaultValue: 'Starred' })}
                >
                  star
                </span>
              )
            )}
          </span>
          <span
            className={cm.cn(
              cm.display('block'),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.textTruncate,
            )}
          >
            {workbook.description}
          </span>
        </span>
        <span
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'end' }),
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.flexShrink(0),
            cm.fontFamily('mono'),
            cm.tabularNumbers,
          )}
        >
          <span
            className={cm.cn(
              cm.textColor('on-surface'),
              cm.textSize('sm'),
              cm.fontWeight('extrabold'),
            )}
          >
            {workbook.rowCount.toLocaleString()}
          </span>
          <span>
            {t(
              'workbookListItem.rowsAndSheets',
              { rows: workbook.rowCount.toLocaleString(), sheets: workbook.sheetCount },
              { defaultValue: '{{sheets}} sheets · rows' },
            )}
          </span>
        </span>
        <span
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.flexShrink(0),
            cm.w(12),
            cm.textAlign('right'),
          )}
        >
          {formatRelative(workbook.updatedAt)}
        </span>
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textColor('on-surface-variant'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.when({ group: 'hover' }).translateX(0.5),
            cm.transition('all'),
            cm.textSize('base'),
            cm.flexShrink(0),
          )}
          aria-hidden="true"
        >
          arrow_forward
        </span>
      </Link>
    </li>
  )
}
