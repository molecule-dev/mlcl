import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { fmtCount, fmtRelative } from '../lib/format.js'
import { DeliverySparkline } from './DeliverySparkline.js'
import { type DeliveryStatus, StatusPill } from './StatusPill.js'

/**
 * Endpoint summary card — left-accent border keyed to live/paused
 * /failing status, mono URL with method-prefix dot, success-rate
 * sparkline (24h), counts (deliveries/failures), event subscriptions
 * preview, last-delivery relative timestamp.
 *
 * Designed for the Endpoints list and Dashboard "Top endpoints"
 * stripe. Shape mirrors DESIGN.md "Endpoint Card" rules: 8px radius,
 * 1px outline (no shadow), 3px-equivalent left accent, mono URL.
 *
 * Adapted from log-viewer's ServiceCard treatment + status-page's
 * ServiceRow accent pattern; recoloured to Pylon's emerald/amber/red
 * delivery semantics.
 */

export interface EndpointCardData {
  id: string
  url: string
  description?: string
  status: DeliveryStatus
  success_rate_24h: number
  deliveries_24h: number
  failures_24h: number
  events: readonly string[]
  last_delivered_at?: string
  sparkline?: readonly number[]
}

interface EndpointCardProps {
  endpoint: EndpointCardData
  /** Optional override; default links to /endpoints/:id. */
  to?: string
  /** Disable hover interactions for landing-page demos. */
  interactive?: boolean
}

const STATUS_ACCENT: Record<DeliveryStatus, string> = {
  delivered: 'var(--mol-color-success)',
  failed: 'var(--mol-color-error)',
  retrying: 'var(--mol-color-warning)',
  pending: 'var(--mol-color-secondary)',
  disabled: 'var(--mol-color-text-tertiary)',
  success: 'var(--mol-color-success)',
  redirect: 'var(--mol-color-info)',
  clientError: 'var(--mol-color-warning)',
  serverError: 'var(--mol-color-error)',
  timeout: 'var(--mol-color-secondary)',
  live: 'var(--mol-color-success)',
  paused: 'var(--mol-color-text-tertiary)',
}

export function EndpointCard({ endpoint, to, interactive = true }: EndpointCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const accent = STATUS_ACCENT[endpoint.status] ?? 'var(--mol-color-success)'
  const sparkStroke =
    endpoint.success_rate_24h >= 0.99
      ? 'var(--mol-color-success)'
      : endpoint.success_rate_24h >= 0.95
        ? 'var(--mol-color-warning)'
        : 'var(--mol-color-error)'
  const ratePct = Math.round(endpoint.success_rate_24h * 1000) / 10

  const inner = (
    <>
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('start'),
          cm.justifyContent('between'),
          cm.gap(4),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.flexWrap('wrap'),
            )}
          >
            <StatusPill status={endpoint.status} />
            {endpoint.description ? (
              <span
                className={cm.cn(cm.textSize({ px: 11 }), cm.fontWeight('medium'))}
                style={{ color: 'var(--mol-color-text-secondary)' }}
              >
                {endpoint.description}
              </span>
            ) : null}
          </div>
          <p
            className={cm.cn(
              cm.sp('mt', 2),
              cm.fontFamily('mono'),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textTruncate,
            )}
            style={{ color: 'var(--mol-color-text)' }}
            title={endpoint.url}
          >
            {endpoint.url}
          </p>
          <div
            className={cm.cn(
              cm.sp('mt', 2),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(3),
              cm.flexWrap('wrap'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
            )}
            style={{ color: 'var(--mol-color-text-tertiary)' }}
          >
            <span className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1))}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
                schedule
              </span>
              {endpoint.last_delivered_at
                ? fmtRelative(endpoint.last_delivered_at)
                : t('endpointCard.never', {}, { defaultValue: 'no deliveries yet' })}
            </span>
            {endpoint.events.length > 0 ? (
              <span
                className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1))}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  bolt
                </span>
                {t(
                  'endpointCard.eventsCount',
                  { count: endpoint.events.length },
                  { defaultValue: '{{count}} events' },
                )}
              </span>
            ) : null}
          </div>
        </div>

        <div
          className={cm.cn(cm.display('flex'), cm.alignItems('end'), cm.gap(4), cm.flexShrink(0))}
        >
          <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.alignItems('end'))}>
            <span
              className={cm.cn(
                cm.textSize({ px: 9 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{ color: 'var(--mol-color-text-tertiary)' }}
            >
              {t('endpointCard.successRate', {}, { defaultValue: 'Success 24h' })}
            </span>
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
              )}
              style={{ color: sparkStroke }}
            >
              {ratePct}%
            </span>
          </div>
          {endpoint.sparkline && endpoint.sparkline.length > 1 ? (
            <DeliverySparkline
              values={endpoint.sparkline}
              width={88}
              height={32}
              stroke={sparkStroke}
              ariaLabel={`Success rate trend for ${endpoint.url}`}
            />
          ) : null}
        </div>
      </div>

      <div
        className={cm.cn(
          cm.sp('mt', 3),
          cm.sp('pt', 3),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.gap(2),
          cm.flexWrap('wrap'),
          cm.fontFamily('mono'),
          cm.textSize({ px: 11 }),
        )}
        style={{
          borderTop: '1px solid var(--mol-color-border)',
          color: 'var(--mol-color-text-secondary)',
        }}
      >
        <span>
          <span style={{ color: 'var(--mol-color-success)' }}>
            {fmtCount(endpoint.deliveries_24h)}
          </span>{' '}
          {t('endpointCard.delivered', {}, { defaultValue: 'delivered' })}
          {endpoint.failures_24h > 0 ? (
            <>
              {' · '}
              <span style={{ color: 'var(--mol-color-error)' }}>
                {fmtCount(endpoint.failures_24h)}
              </span>{' '}
              {t('endpointCard.failed', {}, { defaultValue: 'failed' })}
            </>
          ) : null}
        </span>
        {interactive ? (
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.transition('all'),
              cm.opacity(60),
              cm.when({ group: 'hover' }).opacity(100),
              cm.when({ group: 'hover' }).translateX(0.5),
            )}
            style={{ color: 'var(--mol-color-text-secondary)' }}
          >
            {t('common.open', {}, { defaultValue: 'Open' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              arrow_forward
            </span>
          </span>
        ) : null}
      </div>
    </>
  )

  const className = cm.cn(
    cm.accentCard({ tone: 'custom' }),
    'group',
    cm.display('block'),
    cm.cornerRadius('xl'),
    cm.sp('px', 5),
    cm.sp('py', 4),
    cm.transition('all'),
    interactive &&
      cm.cn(cm.when({ on: 'hover' }).translateY(-0.5), cm.when({ on: 'hover' }).shadow('lg')),
  )
  const style = {
    backgroundColor: 'var(--mol-color-surface)',
    border: '1px solid var(--mol-color-border)',
    ['--mol-accent' as string]: accent,
  } as const

  const href = to ?? `/endpoints/${endpoint.id}`
  return (
    <Link
      to={href}
      className={className}
      style={style}
      data-mol-id={`endpoint-card-${endpoint.id}`}
    >
      {inner}
    </Link>
  )
}
