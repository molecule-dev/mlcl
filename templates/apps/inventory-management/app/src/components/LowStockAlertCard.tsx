import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Low-stock alert card — DESIGN.md "Low Stock Alert Card" component.
 *
 * Border-left amber accent, pale yellow background, mono "current/threshold"
 * stock display, ghost-styled "Restock" button on the right. Severity escalates
 * to red when `quantity === 0` per the Stock Level Badge palette.
 *
 * Translated from online-store/AdminDashboardLowStockAlerts.tsx — same
 * pulse-dot + uppercase action grammar, unified into a per-row card so the
 * Dashboard / Inventory / Notifications screens can reuse a single component.
 */

export interface LowStockAlertItem {
  id: string
  productName: string
  sku: string
  warehouse?: string
  quantity: number
  threshold: number
  href?: string
}

interface LowStockAlertCardProps {
  alert: LowStockAlertItem
  onAction?: (alert: LowStockAlertItem) => void
  actionLabel?: string
  busy?: boolean
}

export function LowStockAlertCard({ alert, onAction, actionLabel, busy }: LowStockAlertCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const isCritical = alert.quantity === 0
  const accent = isCritical ? 'var(--color-stock-out)' : 'var(--color-stock-low)'
  const accentBg = isCritical
    ? 'color-mix(in srgb, var(--color-stock-out-bg) 75%, var(--color-surface))'
    : 'color-mix(in srgb, var(--color-stock-low-bg) 70%, var(--color-surface))'
  const dotPulse = isCritical ? cm.animation('pulse') : ''
  const stateLabel = isCritical
    ? t('lowStockAlertCard.outOfStock', {}, { defaultValue: 'Out of stock' })
    : t(
        'lowStockAlertCard.lowStock',
        { quantity: alert.quantity, threshold: alert.threshold },
        { defaultValue: 'Only {{quantity}} of {{threshold}} units left' },
      )

  const href = alert.href ?? `/products/${alert.id}`

  return (
    <article
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
        cm.sp('pr', 4),
        cm.sp('py', 3),
        cm.cornerRadius('lg'),
        cm.transition('shadow'),
        cm.when({ on: 'hover' }).shadow('sm'),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{ ['--mol-accent' as string]: accent, backgroundColor: accentBg }}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0), cm.flexFactor(1))}>
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.display('inline-block'),
            cm.h(2),
            cm.w(2),
            cm.cornerRadius('full'),
            dotPulse,
          )}
          style={{ backgroundColor: accent }}
        />
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <Link
            to={href}
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.display('block'),
              cm.textTruncate,
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {alert.productName}
          </Link>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('mt', 1),
              // min-w-0 + overflow-hidden: the nowrap meta must clip instead of
              // sliding under the quantity cluster on narrow screens.
              cm.minW(0),
              cm.overflow('hidden'),
              cm.textSize({ px: 11 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(cm.flexShrink(0), cm.fontFamily('mono'), cm.letterSpacing('wide'))}
              style={{ color: 'var(--color-sku)' }}
            >
              {alert.sku}
            </span>
            {alert.warehouse && (
              <>
                <span aria-hidden="true">·</span>
                <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.minW(0))}>
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.flexShrink(0), cm.textSize({ px: 12 }))}
                    data-icon="location_on"
                  >
                    location_on
                  </span>
                  <span className={cm.cn(cm.textTruncate)}>{alert.warehouse}</span>
                </span>
              </>
            )}
          </div>
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.flexShrink(0))}>
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 12 }),
            cm.fontWeight('bold'),
            cm.tabularNumbers,
          )}
          style={{ color: accent }}
        >
          {alert.quantity}
          <span className={cm.cn(cm.textColor('on-surface-variant'))}> / {alert.threshold}</span>
        </span>
        <button
          type="button"
          onClick={() => onAction?.(alert)}
          disabled={busy}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.cornerRadius('md'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.16 }),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
          style={{ color: accent, backgroundColor: 'transparent' }}
          aria-label={t(
            'lowStockAlertCard.actionAria',
            { name: alert.productName },
            { defaultValue: 'Reorder {{name}}' },
          )}
          title={stateLabel}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} data-icon="redo">
            redo
          </span>
          {actionLabel ?? t('lowStockAlertCard.action', {}, { defaultValue: 'Reorder' })}
        </button>
      </div>
    </article>
  )
}

export default LowStockAlertCard
