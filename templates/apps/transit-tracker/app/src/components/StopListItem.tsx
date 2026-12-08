import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { LineBadge, type LineBadgeLine } from './LineBadge.js'

export interface StopSummary {
  code: string
  name: string
  hub?: boolean
  lines?: LineBadgeLine[]
}

/**
 * Stop list card used by Nearby, SavedStops, and pickers: name + code chip
 * (+ hub chip) + the lines serving it, linking through to the stop's live
 * board.
 */
export function StopListItem({ stop }: { stop: StopSummary }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <li>
      <Link
        to={`/stops/${stop.code}`}
        data-mol-id={`stop-item-${stop.code}`}
        className={cm.cn(
          cm.display('block'),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.bgColor('surface'),
          cm.cornerRadius('xl'),
          cm.ring(1),
          cm.ringColor('outline-variant', 40),
          cm.when({ on: 'hover' }).ringColor('primary', 50),
          cm.when({ on: 'hover' }).bgColor('surface-hover'),
          cm.transition('colors'),
        )}
      >
        <div className={cm.flex({ align: 'center', justify: 'between', gap: 'md', wrap: 'wrap' })}>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              aria-hidden="true"
            >
              {stop.hub ? 'transfer_within_a_station' : 'directions_bus'}
            </span>
            <div>
              <p className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>{stop.name}</p>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.tabularNumbers,
                )}
              >
                {stop.code}
              </p>
            </div>
          </div>
          <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
            {stop.hub ? (
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.cornerRadius('full'),
                  cm.sp('px', 2.5),
                  cm.sp('py', 0.5),
                )}
                style={{ backgroundColor: 'var(--color-hub-light)', color: 'var(--color-hub)' }}
              >
                {t('stop.hubChip', {}, { defaultValue: 'Interchange' })}
              </span>
            ) : null}
            {stop.lines && stop.lines.length > 0
              ? stop.lines.map((line) => <LineBadge key={line.code} line={line} size="sm" />)
              : null}
          </div>
        </div>
      </Link>
    </li>
  )
}
