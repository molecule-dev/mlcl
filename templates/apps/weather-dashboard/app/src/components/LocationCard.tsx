import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatTemperature, getUnitPreferences } from '../lib/units.js'

export interface LocationSummary {
  id: string
  /** Location display name (city). */
  name: string
  /** Sub-region (state, country, or coordinates). */
  region?: string | null
  /** Latest current temperature for the location. */
  temperature?: number | null
  /** Free-text condition. */
  condition?: string | null
  /** Material symbol for the condition. */
  icon?: string | null
  /** Active alert count — drives the badge. */
  alertCount?: number
  /** Default-location flag — drives the primary tinted accent. */
  is_default?: boolean
}

interface LocationCardProps {
  location: LocationSummary
  /** When set, navigate to /location/:id; otherwise render as a static card. */
  to?: string
  /** Optional remove handler; when present, renders a trailing menu pip. */
  onRemove?: (id: string) => void
  /** Optional set-default handler; renders a star pip when the location isn't already default. */
  onSetDefault?: (id: string) => void
}

/**
 * Saved-location card for the sidebar / Locations grid — sky-tinted
 * Material Symbols glyph in a glass square, two-line city + region,
 * tabular thin-Inter temperature on the right, and an alert pip when
 * active warnings exist.
 *
 * Translated from smart-home-dashboard's RoomTriad single-card layout
 * + DESIGN.md's "Location Card (Sidebar)" recipe (active state =
 * primary left border, mini condition icon beside temperature).
 */
export function LocationCard({ location, to, onRemove, onSetDefault }: LocationCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tempPref = getUnitPreferences().temperature
  // Two-step inline confirm for the destructive remove: the first click
  // arms the pip (error tint + "confirm" label), the second click within
  // the arm window commits. Clicking elsewhere or waiting disarms.
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    return () => {
      if (confirmTimer.current) clearTimeout(confirmTimer.current)
    }
  }, [])
  const armRemove = () => {
    setConfirmingRemove(true)
    if (confirmTimer.current) clearTimeout(confirmTimer.current)
    confirmTimer.current = setTimeout(() => setConfirmingRemove(false), 4000)
  }
  const handleRemoveClick = () => {
    if (!confirmingRemove) {
      armRemove()
      return
    }
    if (confirmTimer.current) clearTimeout(confirmTimer.current)
    setConfirmingRemove(false)
    onRemove?.(location.id)
  }
  // The default location carries the inset accent bar (transparent otherwise,
  // so every row keeps the same left padding).
  const accent = location.is_default ? cm.bgColor('primary', 8) : ''
  const accentStyle = {
    ['--mol-accent' as string]: location.is_default ? 'var(--color-primary)' : 'transparent',
  }
  const alertCount = location.alertCount ?? 0
  const wrapperClassName = cm.cn(
    cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
    cm.sp('p', 4),
    cm.cornerRadius('xl'),
    cm.bgColor('surface-container-lowest'),
    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
    cm.transition('all'),
    'group',
    cm.accentCard({ tone: 'custom' }),
    accent,
  )

  const inner = (
    <>
      <div className={cm.flex({ align: 'center', gap: 'md' })} style={{ flex: 1, minWidth: 0 }}>
        <div
          className={cm.cn(
            cm.w(11),
            cm.h(11),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.cornerRadius('xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary', 15),
            cm.gradientTo('tertiary', 15),
            cm.textColor('primary'),
            cm.when({ group: 'hover' }).scale(105),
            cm.transition('transform'),
          )}
          aria-hidden="true"
        >
          <span
            className={cm.cn('material-symbols-outlined', cm.textSize('2xl'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            {location.icon || 'location_on'}
          </span>
        </div>
        <div style={{ minWidth: 0 }}>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('base'), cm.textTruncate)}>
              {location.name}
            </p>
            {location.is_default ? (
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('locationCard.default', {}, { defaultValue: 'Default' })}
              </span>
            ) : null}
            {alertCount > 0 ? (
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 2),
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.sp('py', 0.5),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('error', 15),
                  cm.textColor('error'),
                )}
              >
                <span
                  className={cm.cn('material-symbols-outlined', cm.textSize('sm'))}
                  aria-hidden="true"
                >
                  warning
                </span>
                {t('locationCard.alerts', { count: alertCount }, { defaultValue: '{{count}}' })}
              </span>
            ) : null}
          </div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 1),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.textTruncate,
            )}
          >
            {location.region || (location.condition ?? '—')}
          </p>
        </div>
      </div>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
        {location.temperature != null ? (
          <span
            className={cm.cn(cm.tabularNumbers, cm.textColor('on-surface'))}
            style={{ fontSize: '1.5rem', fontWeight: 300, letterSpacing: '-0.02em' }}
          >
            {t(
              'locationCard.temperature',
              {
                degrees: formatTemperature(location.temperature, tempPref).value,
                unit: formatTemperature(location.temperature, tempPref).unit,
              },
              { defaultValue: '{{degrees}}{{unit}}' },
            )}
          </span>
        ) : null}
        {onSetDefault && !location.is_default ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              onSetDefault(location.id)
            }}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(8),
              cm.h(8),
              cm.roundedFull,
              cm.bgColor('surface-container'),
              cm.when({ on: 'hover' }).bgColor('primary', 20),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
            aria-label={t(
              'locationCard.setDefaultAria',
              { name: location.name },
              { defaultValue: 'Set {{name}} as default' },
            )}
          >
            <span
              className={cm.cn('material-symbols-outlined', cm.textSize('base'))}
              aria-hidden="true"
            >
              star
            </span>
          </button>
        ) : null}
        {onRemove ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              handleRemoveClick()
            }}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              confirmingRemove ? cm.sp('px', 3) : cm.w(8),
              cm.h(8),
              cm.roundedFull,
              confirmingRemove
                ? cm.cn(
                    cm.bgColor('error'),
                    cm.textColor('on-error'),
                    cm.fontWeight('bold'),
                    cm.when({ on: 'hover' }).opacity(90),
                  )
                : cm.cn(
                    cm.bgColor('surface-container'),
                    cm.when({ on: 'hover' }).bgColor('error', 20),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('error'),
                    cm.transition('colors'),
                  ),
            )}
            aria-label={
              confirmingRemove
                ? t(
                    'locationCard.confirmRemoveAria',
                    { name: location.name },
                    { defaultValue: 'Confirm removing {{name}}' },
                  )
                : t(
                    'locationCard.removeAria',
                    { name: location.name },
                    { defaultValue: 'Remove {{name}}' },
                  )
            }
          >
            <span
              className={cm.cn('material-symbols-outlined', cm.textSize('base'))}
              aria-hidden="true"
            >
              {confirmingRemove ? 'delete' : 'close'}
            </span>
            {confirmingRemove
              ? t('locationCard.confirmRemove', {}, { defaultValue: 'Sure?' })
              : null}
          </button>
        ) : null}
      </div>
    </>
  )

  if (to) {
    return (
      <Link to={to} className={wrapperClassName} style={accentStyle}>
        {inner}
      </Link>
    )
  }
  return (
    <div className={wrapperClassName} style={accentStyle}>
      {inner}
    </div>
  )
}
