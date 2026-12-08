import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type TableStatus = 'available' | 'occupied' | 'reserved' | 'cleaning'

export interface TableTileData {
  id: string
  /** Display label (e.g. '7' or 'B-3'). */
  label: string
  /** Maximum seat count. */
  seats: number
  /** Current guest count (0 if empty). */
  guests?: number
  status: TableStatus
  /** Optional server name (assigned waiter). */
  server?: string
  /** Optional ticket time in minutes (active dining duration). */
  ticketMinutes?: number
}

interface TableTileProps {
  table: TableTileData
}

const STATUS_THEME: Record<
  TableStatus,
  {
    border: string
    bg: string
    dot: string
    defaultLabel: string
  }
> = {
  available: {
    get border() {
      return getClassMap().borderColor('success')
    },
    get bg() {
      return getClassMap().bgColor('success', 10)
    },
    get dot() {
      return getClassMap().bgColor('success')
    },
    defaultLabel: 'Available',
  },
  occupied: {
    get border() {
      return getClassMap().borderColor('primary')
    },
    get bg() {
      return getClassMap().bgColor('primary', 10)
    },
    get dot() {
      return getClassMap().bgColor('primary')
    },
    defaultLabel: 'Occupied',
  },
  reserved: {
    get border() {
      return getClassMap().borderColor('tertiary')
    },
    get bg() {
      return getClassMap().bgColor('tertiary', 10)
    },
    get dot() {
      return getClassMap().bgColor('tertiary')
    },
    defaultLabel: 'Reserved',
  },
  cleaning: {
    get border() {
      return getClassMap().borderColor('warning')
    },
    get bg() {
      return getClassMap().bgColor('warning', 10)
    },
    get dot() {
      return getClassMap().bgColor('warning')
    },
    defaultLabel: 'Cleaning',
  },
}

/**
 * Bespoke floor-plan tile — rounded square, status-color 2px border,
 * 10%-opacity tinted bg, big bold label, top-right seat badge, bottom
 * server line. Active orders show a primary dot in the top-left.
 *
 * Pattern source: KPI accent recipe (rounded-xl + colored border +
 * tinted bg) from POLISHED-PATTERN-CATALOG §2.3, adapted for a square
 * floor-plan tile.
 */
export function TableTile({ table }: TableTileProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const theme = STATUS_THEME[table.status]
  const occupied = table.status === 'occupied' && (table.guests ?? 0) > 0

  return (
    <Link
      to={`/tables/${table.id}`}
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 4),
        cm.position('relative'),
        cm.aspectRatio('square'),
        cm.minH({ px: 112 }),
        cm.cornerRadius('xl'),
        cm.borderWidth(2),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        theme.border,
        theme.bg,
      )}
    >
      <div className={cm.flex({ align: 'center', justify: 'between' })}>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          <span
            className={cm.cn(cm.w(2), cm.h(2), cm.cornerRadius('full'), theme.dot)}
            aria-hidden="true"
          />
          {t(`tableTile.status.${table.status}`, {}, { defaultValue: theme.defaultLabel })}
        </span>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.tabularNumbers,
            cm.textColor('on-surface-variant'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'), cm.verticalAlign('middle'))}
            aria-hidden="true"
          >
            group
          </span>{' '}
          {t(
            'tableTile.seats',
            { guests: table.guests ?? 0, seats: table.seats },
            { defaultValue: '{{guests}}/{{seats}}' },
          )}
        </span>
      </div>
      <div className={cm.flex({ align: 'baseline', justify: 'center' })}>
        <span
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.fontFamily('display'),
            cm.tabularNumbers,
          )}
        >
          {table.label}
        </span>
      </div>
      <div className={cm.flex({ align: 'center', justify: 'between' })}>
        {table.server ? (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.textTruncate,
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'), cm.verticalAlign('middle'))}
              aria-hidden="true"
            >
              badge
            </span>{' '}
            {table.server}
          </span>
        ) : (
          <span aria-hidden="true">&nbsp;</span>
        )}
        {occupied && typeof table.ticketMinutes === 'number' && (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.fontWeight('bold'),
              cm.tabularNumbers,
              cm.textColor('primary'),
            )}
          >
            {t(
              'tableTile.ticketTime',
              { minutes: table.ticketMinutes },
              { defaultValue: '{{minutes}}m' },
            )}
          </span>
        )}
      </div>
    </Link>
  )
}
