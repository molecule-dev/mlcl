/**
 * Editorial trip card — cover photograph in 16:9 aspect, status dot inline
 * with the destination title (per DESIGN.md "Status dot: 8px circle,
 * confirmed/tentative/cancelled color, inline with title"), date-range
 * pill in the top-left, stacked collaborator avatars bottom-right, and a
 * inset primary accent bar on the text block to thread the rhythm of polished-11
 * card grids.
 *
 * Translated from travel-booking's TripItineraryRow.tsx (status pills,
 * tabular-nums totals, hover-lift transitions) and personal-finance's
 * AccountCard treatment (4px primary accent stripe down the left edge
 * for an editorial sidebar feel).
 *
 * Props match the inline `Trip` shape used by Trips/Dashboard pages
 * (no fixtures yet — see TODOs in pages).
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type TripStatus = 'confirmed' | 'tentative' | 'cancelled' | 'in_progress' | 'completed'

export interface TripSummary {
  id: string
  destination: string
  country: string
  cover_url?: string
  start_iso: string
  end_iso: string
  status: TripStatus
  collaborators: Array<{ id: string; name: string; avatar_url?: string }>
  stop_count: number
  budget_used_cents?: number
  budget_total_cents?: number
}

const STATUS_THEME: Record<
  TripStatus,
  { dot: string; label: string; pillBg: string; pillText: string }
> = {
  confirmed: {
    get dot() {
      return getClassMap().bgColor('primary')
    },
    label: 'Confirmed',
    get pillBg() {
      return getClassMap().cn(
        getClassMap().bgColor('cyan-100'),
        getClassMap().when({ dark: true }).bgColor('cyan-900', 40),
      )
    },
    get pillText() {
      return getClassMap().cn(
        getClassMap().textColor('cyan-800'),
        getClassMap().when({ dark: true }).textColor('cyan-200'),
      )
    },
  },
  tentative: {
    get dot() {
      return getClassMap().bgColor('amber-500')
    },
    label: 'Tentative',
    get pillBg() {
      return getClassMap().bgColor('warning-light')
    },
    get pillText() {
      return getClassMap().textColor('warning')
    },
  },
  in_progress: {
    get dot() {
      return getClassMap().bgColor('emerald-500')
    },
    label: 'In progress',
    get pillBg() {
      return getClassMap().bgColor('success-light')
    },
    get pillText() {
      return getClassMap().textColor('success')
    },
  },
  completed: {
    get dot() {
      return getClassMap().bgColor('slate-400')
    },
    label: 'Completed',
    get pillBg() {
      return getClassMap().bgColor('surface-secondary')
    },
    get pillText() {
      return getClassMap().textColor('foreground')
    },
  },
  cancelled: {
    get dot() {
      return getClassMap().bgColor('rose-500')
    },
    label: 'Cancelled',
    get pillBg() {
      return getClassMap().cn(
        getClassMap().bgColor('rose-100'),
        getClassMap().when({ dark: true }).bgColor('rose-900', 40),
      )
    },
    get pillText() {
      return getClassMap().cn(
        getClassMap().textColor('rose-800'),
        getClassMap().when({ dark: true }).textColor('rose-200'),
      )
    },
  },
}

function fmtRange(start: string, end: string): string {
  const a = new Date(start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const b = new Date(end).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const year = new Date(end).getFullYear()
  return `${a} – ${b}, ${year}`
}

function fmtMoney(cents?: number): string {
  if (typeof cents !== 'number') return ''
  return `$${Math.round(cents / 100).toLocaleString()}`
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

export function TripCoverCard({ trip }: { trip: TripSummary }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const theme = STATUS_THEME[trip.status]
  const showBudget = typeof trip.budget_total_cents === 'number' && trip.budget_total_cents > 0

  return (
    <Link
      to={`/trips/${trip.id}`}
      className={cm.cn(
        'group',
        cm.display('block'),
        cm.bgColor('surface'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.aspectRatio([16, 9]),
          cm.bgColor('surface-variant'),
          cm.overflow('hidden'),
        )}
      >
        {trip.cover_url ? (
          <img
            src={trip.cover_url}
            alt={t(
              'common.photographOf',
              { name: trip.destination },
              { defaultValue: 'Photograph of {{name}}' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.h('full'),
              cm.objectFit('cover'),
              cm.transition('transform'),
              cm.duration(500),
              cm.when({ group: 'hover' }).scale(105),
            )}
          />
        ) : null}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('t'),
            cm.gradientFrom('black', 45),
            cm.gradientVia('black', 0),
            cm.gradientTo('black', 0),
          )}
          aria-hidden="true"
        />
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('left', 3),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.cornerRadius('default'),
            cm.bgColor('surface', 95),
            cm.textColor('on-surface'),
            cm.backdropBlur('md'),
          )}
        >
          {fmtRange(trip.start_iso, trip.end_iso)}
        </span>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', 3),
            cm.offset('right', 3),
            cm.flex({ align: 'center' }),
          )}
        >
          {trip.collaborators.slice(0, 4).map((c, i) => (
            <span
              key={c.id}
              className={cm.cn(
                cm.w(7),
                cm.h(7),
                cm.cornerRadius('full'),
                cm.ring(2),
                cm.ringColor('white'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary-container'),
                i > 0 ? cm.sp('ml', -2) : '',
              )}
              title={c.name}
              aria-label={c.name}
            >
              {c.avatar_url ? (
                <img
                  src={c.avatar_url}
                  alt=""
                  className={cm.cn(
                    cm.w('full'),
                    cm.h('full'),
                    cm.roundedFull,
                    cm.objectFit('cover'),
                  )}
                />
              ) : (
                initials(c.name)
              )}
            </span>
          ))}
          {trip.collaborators.length > 4 ? (
            <span
              className={cm.cn(
                cm.sp('ml', -2),
                cm.w(7),
                cm.h(7),
                cm.cornerRadius('full'),
                cm.ring(2),
                cm.ringColor('white'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.letterSpacing('wider'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.bgColor('surface-container'),
                cm.textColor('on-surface'),
              )}
            >
              +{trip.collaborators.length - 4}
            </span>
          ) : null}
        </div>
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 5),
          cm.accentCard({ tone: 'primary' }),
          cm.flex({ direction: 'col', gap: 'sm' }),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <span
            className={cm.cn(cm.w(2), cm.h(2), cm.cornerRadius('full'), theme.dot)}
            aria-hidden="true"
          />
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.lineHeight('tight'),
              cm.letterSpacing('tight'),
            )}
            style={{ fontFamily: 'var(--font-headline)' }}
          >
            {trip.destination}
          </h3>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('py', 0.5),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.sp('ml', 'auto'),
              theme.pillBg,
              theme.pillText,
            )}
          >
            {t(`tripCoverCard.status.${trip.status}`, {}, { defaultValue: theme.label })}
          </span>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {trip.country}
        </p>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.tabularNumbers,
          )}
        >
          {trip.stop_count > 0 ? (
            <span className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                place
              </span>
              {t(
                'tripCoverCard.stops',
                { count: trip.stop_count },
                { defaultValue: '{{count}} stops' },
              )}
            </span>
          ) : null}
          {trip.collaborators.length > 0 ? (
            <span className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                group
              </span>
              {t(
                'tripCoverCard.travelers',
                { count: trip.collaborators.length },
                { defaultValue: '{{count}} travelers' },
              )}
            </span>
          ) : null}
          {showBudget ? (
            <span className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                payments
              </span>
              {fmtMoney(trip.budget_used_cents ?? 0)} / {fmtMoney(trip.budget_total_cents)}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  )
}
