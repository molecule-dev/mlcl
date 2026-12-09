import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import type { TranslateFunction } from '@molecule/app-i18n'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Merchant {
  id: string
  name: string
  category: string
  rating: number
  bio: string
  hours: { day: string; open: string; close: string }[]
  address: string
  phone: string
  initial: string
}

interface Deal {
  id: string
  title: string
  discount_pct: number
  deal_price_cents: number
  original_price_cents: number
  expires_at: string
}

function fmtUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

function expiresIn(iso: string, t: TranslateFunction): string {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms < 0) return t('expiry.expired', {}, { defaultValue: 'Expired' })
  const h = Math.floor(ms / (1000 * 60 * 60))
  if (h < 24) return t('expiry.hoursLeft', { hours: h }, { defaultValue: '{{hours}}h left' })
  return t('expiry.daysLeft', { days: Math.floor(h / 24) }, { defaultValue: '{{days}}d left' })
}

export function MerchantDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [merchant, setMerchant] = useState<Merchant | null>(null)
  const [deals, setDeals] = useState<Deal[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get(`/merchants/${id}`).catch(() => null),
      http.get(`/deals?merchant_id=${id}`).catch(() => null),
    ])
      .then(([mRes, dRes]) => {
        if (cancelled) return
        setMerchant(unwrapSingle<Merchant>(mRes))
        setDeals(unwrapList<Deal>(dRes))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('merchantDetail.loadError', {}, { defaultValue: 'Failed to load merchant.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  if (loading)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  if (error || !merchant)
    return (
      <div
        className={cm.cn(cm.sp('p', 8), cm.flex({ direction: 'col', align: 'center', gap: 'md' }))}
      >
        <p role="alert" className={cm.cn(cm.textColor('error'))}>
          {error ??
            t(
              'merchantDetail.unavailable',
              {},
              { defaultValue: 'This merchant is no longer available.' },
            )}
        </p>
        <Link
          to="/merchants"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.transition('colors'),
          )}
        >
          {t('merchantDetail.browseAll', {}, { defaultValue: 'Browse all merchants' })}
        </Link>
      </div>
    )

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <Link
        to="/merchants"
        className={cm.cn(
          cm.textSize('sm'),
          cm.textPrimary,
          cm.when({ on: 'hover' }).textDecoration('underline'),
          cm.display('inline-block'),
          cm.sp('py', 1),
          cm.w('fit'),
        )}
      >
        ← {t('merchantDetail.back', {}, { defaultValue: 'All merchants' })}
      </Link>

      <header
        className={cm.cn(
          cm.card(),
          cm.sp('p', 6),
          cm.flex({ align: 'center', gap: 'lg' }),
          cm.flexDirection('col'),
          cm.textAlign('center'),
          cm.when({ from: 'sm' }).flexDirection('row'),
          cm.when({ from: 'sm' }).textAlign('left'),
        )}
      >
        <span
          className={cm.cn(
            cm.h(20),
            cm.w(20),
            cm.roundedFull,
            cm.bgColor('primary-container'),
            cm.display('grid'),
            cm.placeItems('center'),
            cm.flexShrink(0),
            cm.fontWeight('bold'),
            cm.textPrimary,
            cm.textSize('3xl'),
          )}
        >
          {merchant.initial}
        </span>
        <div className={cm.cn(cm.minW(0))}>
          <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>{merchant.name}</h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {merchant.category} · ★ {merchant.rating.toFixed(1)}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2))}>{merchant.bio}</p>
        </div>
      </header>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'md' }))}>
        <section
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <h2 className={cm.cn(cm.sectionHeading, cm.sp('mb', 3))}>
            {t('merchantDetail.dealsHeading', {}, { defaultValue: 'Active deals' })}
          </h2>
          {deals.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'merchantDetail.noDeals',
                {},
                { defaultValue: 'No active deals from this merchant.' },
              )}
            </p>
          ) : (
            <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
              {deals.map((d) => (
                <li key={d.id} className={cm.cn(cm.card(), cm.sp('p', 4))}>
                  <Link
                    to={`/deals/${d.id}`}
                    className={cm.flex({ align: 'center', justify: 'between' })}
                  >
                    <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                      <p
                        className={cm.cn(
                          cm.fontWeight('semibold'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                        )}
                      >
                        {d.title}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {expiresIn(d.expires_at, t)}
                      </p>
                    </div>
                    <div className={cm.cn(cm.textAlign('right'), cm.flexShrink(0))}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.roundedFull,
                          cm.bgColor('success', 15),
                          cm.textColor('success'),
                        )}
                      >
                        {t(
                          'merchantDetail.discountBadge',
                          { pct: d.discount_pct },
                          { defaultValue: '{{pct}}% OFF' },
                        )}
                      </span>
                      <p
                        className={cm.cn(
                          cm.textSize('lg'),
                          cm.fontWeight('bold'),
                          cm.sp('mt', 1),
                          cm.textPrimary,
                          cm.tabularNumbers,
                        )}
                      >
                        {fmtUsd(d.deal_price_cents)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <section className={cm.cn(cm.card(), cm.sp('p', 5), cm.spaceBetween(2, 'vertical'))}>
            <h2 className={cm.sectionHeading}>
              {t('nav.contact', {}, { defaultValue: 'Contact' })}
            </h2>
            <p className={cm.cn(cm.textSize('sm'))}>{merchant.address}</p>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {merchant.phone}
            </p>
          </section>

          <section className={cm.cn(cm.card(), cm.sp('p', 5))}>
            <h2 className={cm.cn(cm.sectionHeading, cm.sp('mb', 3))}>
              {t('merchantDetail.hoursHeading', {}, { defaultValue: 'Hours' })}
            </h2>
            <ul className={cm.cn(cm.spaceBetween(1, 'vertical'), cm.textSize('sm'))}>
              {merchant.hours.map((h) => (
                <li key={h.day} className={cm.flex({ align: 'center', justify: 'between' })}>
                  <span>{h.day}</span>
                  <span className={cm.cn(cm.tabularNumbers, cm.textColor('on-surface-variant'))}>
                    {h.open} – {h.close}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}
