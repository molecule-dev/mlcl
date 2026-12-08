import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface AlertCardItem {
  id: string
  /** Alert type — drives the icon and severity. */
  type:
    'high_usage' | 'low_production' | 'unusual_pattern' | 'cost_threshold' | 'peak_demand' | string
  /** Already-translated message body. */
  message: string
  /** ISO timestamp. */
  createdAt?: string | null
  /** Active / acknowledged / dismissed. */
  status?: 'active' | 'acknowledged' | 'dismissed' | string
  /** Numeric value that triggered the rule (kWh, $, W). */
  value?: number | null
  threshold?: number | null
}

interface AlertCardProps {
  alert: AlertCardItem
  onAcknowledge?: (id: string) => void
  onDismiss?: (id: string) => void
}

const TYPE_META: Record<
  string,
  { icon: string; tint: string; accent: string; severity: 'critical' | 'warn' | 'info' }
> = {
  high_usage: {
    icon: 'warning',
    get tint() {
      return getClassMap().textColor('error')
    },
    accent: 'var(--color-error)',
    severity: 'critical',
  },
  cost_threshold: {
    icon: 'payments',
    get tint() {
      return getClassMap().textColor('error')
    },
    accent: 'var(--color-error)',
    severity: 'critical',
  },
  peak_demand: {
    icon: 'bolt',
    get tint() {
      return getClassMap().textColor('warning')
    },
    accent: 'var(--color-warning)',
    severity: 'warn',
  },
  low_production: {
    icon: 'wb_sunny',
    get tint() {
      return getClassMap().textColor('warning')
    },
    accent: 'var(--color-warning)',
    severity: 'warn',
  },
  unusual_pattern: {
    icon: 'insights',
    get tint() {
      return getClassMap().textColor('info')
    },
    accent: 'var(--color-info)',
    severity: 'info',
  },
}

function fmtAbsoluteAndRelative(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const diffMs = Math.max(0, Date.now() - d.getTime())
  const mins = Math.round(diffMs / 60000)
  const rel =
    mins < 60
      ? `${mins}m ago`
      : mins < 1440
        ? `${Math.round(mins / 60)}h ago`
        : `${Math.round(mins / 1440)}d ago`
  return `${d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · ${rel}`
}

/**
 * Editorial alert card — the shared inset accent bar tinted by severity, type chip
 * with material-symbol, message body, optional triggered-value summary,
 * and ack/dismiss action buttons.
 *
 * Translated from smart-home-dashboard's AutomationRow (accent bar +
 * meta-row + trailing actions) and personal-finance's ActivityRow
 * (timestamp + status pill).
 */
export function AlertCard({ alert, onAcknowledge, onDismiss }: AlertCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const meta = TYPE_META[alert.type] ?? TYPE_META.unusual_pattern
  const isActive = (alert.status ?? 'active') === 'active'

  return (
    <div
      data-mol-id={`alert-card-${alert.id}`}
      className={cm.cn(
        cm.flex({ align: 'start', gap: 'md' }),
        cm.sp('p', 5),
        cm.accentCard({ tone: 'custom' }),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.transition('all'),
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        isActive ? '' : cm.opacity(70),
      )}
      style={{ ['--mol-accent' as string]: meta.accent }}
    >
      <div
        className={cm.cn(
          cm.w(10),
          cm.h(10),
          cm.roundedFull,
          cm.flex({ align: 'center', justify: 'center' }),
          cm.bgColor('surface-container'),
          cm.flexShrink(0),
          meta.tint,
        )}
        aria-hidden="true"
      >
        <span className="material-symbols-outlined">{meta.icon}</span>
      </div>
      <div className={cm.cn(cm.flexFactor(1), cm.minW(0), cm.stack(2))}>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.roundedFull,
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.sp('py', 0.5),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface-container'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(`alertCard.type.${alert.type}`, {}, { defaultValue: alert.type.replace(/_/g, ' ') })}
          </span>
          {alert.status ? (
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.roundedFull,
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.sp('py', 0.5),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                isActive
                  ? meta.severity === 'critical'
                    ? cm.cn(cm.bgColor('error-container'), cm.textColor('on-error-container'))
                    : meta.severity === 'warn'
                      ? cm.cn(cm.bgColor('warning-container'), cm.textColor('on-warning-container'))
                      : cm.cn(cm.bgColor('info-container'), cm.textColor('on-info-container'))
                  : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
              )}
            >
              {t(`alertCard.status.${alert.status}`, {}, { defaultValue: alert.status })}
            </span>
          ) : null}
        </div>
        <p className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>{alert.message}</p>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
          {alert.value != null && alert.threshold != null ? (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
                cm.tabularNumbers,
              )}
            >
              {t(
                'alertCard.threshold',
                {
                  value: Number(alert.value).toFixed(1),
                  threshold: Number(alert.threshold).toFixed(1),
                },
                { defaultValue: '{{value}} vs {{threshold}}' },
              )}
            </span>
          ) : null}
          {alert.createdAt ? (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.tabularNumbers,
              )}
            >
              {fmtAbsoluteAndRelative(alert.createdAt)}
            </span>
          ) : null}
        </div>
      </div>
      {isActive && (onAcknowledge || onDismiss) ? (
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexShrink(0))}>
          {onAcknowledge ? (
            <button
              type="button"
              data-mol-id={`alert-ack-${alert.id}`}
              onClick={() => onAcknowledge(alert.id)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.roundedFull,
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.transition('colors'),
              )}
            >
              {t('alertCard.acknowledge', {}, { defaultValue: 'Ack' })}
            </button>
          ) : null}
          {onDismiss ? (
            <button
              type="button"
              data-mol-id={`alert-dismiss-${alert.id}`}
              onClick={() => onDismiss(alert.id)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.roundedFull,
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('surface-container'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                cm.transition('colors'),
              )}
            >
              {t('alertCard.dismiss', {}, { defaultValue: 'Dismiss' })}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
