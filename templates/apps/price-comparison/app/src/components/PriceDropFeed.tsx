/**
 * Activity feed of price drops / back-in-stock / alert-fired events with
 * an icon pill, title, retailer caption, time-ago, and an inline drop
 * pill showing the new vs old price. Used on Dashboard ("Recent drops")
 * and Notifications ("Activity").
 *
 * Pattern source: crm/ActivityFeed.tsx + personal-finance/ActivityRow.tsx —
 * uppercase eyebrow, divide-y rows with leading icon pill, primary-muted
 * meta row, and a right-aligned numeric column. Tone-coded backgrounds
 * differentiate drop vs rise vs alert per DESIGN.md's "Notification Toast"
 * spec.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { fmtRelative, fmtUsd } from '../lib/unwrap.js'

export interface PriceDropEvent {
  id: string
  /** Required so we can deep-link back to the product. */
  product_id: string
  product_name: string
  retailer: string
  /** 'drop' | 'rise' | 'restock' | 'alert' */
  kind: 'drop' | 'rise' | 'restock' | 'alert'
  old_price_cents: number
  new_price_cents: number
  ts: string
}

export interface PriceDropFeedProps {
  events: PriceDropEvent[]
  eyebrow?: string
  heading?: string
  /** "View all" link target. */
  viewAllTo?: string
  /** Empty-state message. */
  emptyLabel?: string
}

const KIND_GLYPH: Record<PriceDropEvent['kind'], string> = {
  drop: 'trending_down',
  rise: 'trending_up',
  restock: 'inventory',
  alert: 'notifications_active',
}

const KIND_TONE: Record<PriceDropEvent['kind'], string> = {
  get drop() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 15),
      getClassMap().textColor('secondary'),
    )
  },
  get rise() {
    return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
  },
  get restock() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 15),
      getClassMap().textColor('primary'),
    )
  },
  get alert() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary', 15),
      getClassMap().textColor('tertiary'),
    )
  },
}

export function PriceDropFeed({
  events,
  eyebrow,
  heading,
  viewAllTo,
  emptyLabel,
}: PriceDropFeedProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <section
      data-mol-id="price-drop-feed"
      className={cm.cn(
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
        cm.shadow('sm'),
        cm.overflow('hidden'),
      )}
    >
      {(eyebrow || heading || viewAllTo) && (
        <header
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 5),
            cm.flex({ align: 'baseline', justify: 'between' }),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div>
            {eyebrow && (
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('secondary'),
                )}
              >
                {eyebrow}
              </p>
            )}
            {heading && (
              <h2
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {heading}
              </h2>
            )}
          </div>
          {viewAllTo && (
            <Link
              to={viewAllTo}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('common.viewAll', {}, { defaultValue: 'View all' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          )}
        </header>
      )}
      {events.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.textAlign('center'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {emptyLabel ?? t('priceDropFeed.empty', {}, { defaultValue: 'No activity yet.' })}
        </div>
      ) : (
        <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 30))}>
          {events.map((e) => {
            const delta = e.old_price_cents - e.new_price_cents
            const pct = e.old_price_cents > 0 ? Math.round((delta / e.old_price_cents) * 100) : 0
            return (
              <li key={e.id}>
                <Link
                  to={`/products/${e.product_id}`}
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 4),
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(10),
                      cm.w(10),
                      cm.flexShrink(0),
                      cm.cornerRadius('full'),
                      KIND_TONE[e.kind],
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>
                      {KIND_GLYPH[e.kind]}
                    </span>
                  </span>
                  <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textTruncate,
                        cm.textColor('on-surface'),
                      )}
                    >
                      {e.product_name}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.sp('mt', 0.5),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      <span className={cm.cn(cm.fontWeight('medium'))}>{e.retailer}</span>
                      <span aria-hidden="true">•</span>
                      <span>{fmtRelative(e.ts)}</span>
                    </p>
                  </div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.alignItems('end'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                        e.kind === 'rise' ? cm.textColor('error') : cm.textColor('on-surface'),
                      )}
                    >
                      {fmtUsd(e.new_price_cents)}
                    </span>
                    {e.old_price_cents !== e.new_price_cents && (
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.flex({ align: 'center', gap: 'xs' }),
                          cm.sp('mt', 0.5),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          e.kind === 'rise' ? cm.textColor('error') : cm.textColor('secondary'),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                          aria-hidden="true"
                        >
                          {e.kind === 'rise' ? 'trending_up' : 'trending_down'}
                        </span>
                        {e.kind === 'rise' ? `+${Math.abs(pct)}%` : `-${pct}%`}
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
