import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import type { TranslateFunction } from '@molecule/app-i18n'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface NearbyDeal {
  id: string
  title: string
  merchant: string
  discount_pct: number
  deal_price_cents: number
  distance_km: number
  expires_at: string
  lat: number
  lng: number
  hot: boolean
}

function fmtUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

function fmtDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)}m`
  return `${km.toFixed(1)}km`
}

function expiresIn(iso: string, t: TranslateFunction): string {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms < 0) return t('expiry.expired', {}, { defaultValue: 'Expired' })
  const h = Math.floor(ms / (1000 * 60 * 60))
  if (h < 24) return t('expiry.hoursLeft', { hours: h }, { defaultValue: '{{hours}}h left' })
  return t('expiry.daysLeft', { days: Math.floor(h / 24) }, { defaultValue: '{{days}}d left' })
}

export function NearMe() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [deals, setDeals] = useState<NearbyDeal[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/nearby_deals')
      .then((res) => {
        if (!cancelled) setDeals(unwrapList<NearbyDeal>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('nearMe.loadError', {}, { defaultValue: 'Failed to load nearby deals.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <header>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
          {t('nearMe.heading', {}, { defaultValue: 'Near me' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t('nearMe.subheading', {}, { defaultValue: 'Deals within 5km of your location.' })}
        </p>
      </header>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'md' }))}>
        <section
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(6),
            cm.card(),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(cm.h(96), cm.bgColor('surface-container'), cm.position('relative'))}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.display('grid'),
                cm.placeItems('center'),
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
              )}
            >
              <div className={cm.textAlign('center')}>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.display('block'))}
                  aria-hidden="true"
                >
                  map
                </span>
                <p className={cm.sp('mt', 2)}>
                  {t(
                    'nearMe.mapPlaceholder',
                    {},
                    { defaultValue: 'Interactive map (Google/Mapbox via @molecule/app-maps)' },
                  )}
                </p>
              </div>
            </div>
            {!loading &&
              deals.slice(0, 5).map((d, i) => (
                <span
                  key={d.id}
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.h(6),
                    cm.w(6),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.display('grid'),
                    cm.placeItems('center'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                  )}
                  style={{ left: `${20 + i * 15}%`, top: `${30 + (i % 3) * 18}%` }}
                  title={d.title}
                >
                  {i + 1}
                </span>
              ))}
          </div>
        </section>

        <section className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(6))}>
          {error ? (
            <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
          ) : loading ? (
            <p
              className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}
            >
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </p>
          ) : deals.length === 0 ? (
            <p
              className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}
            >
              {t('nearMe.empty', {}, { defaultValue: 'No nearby deals.' })}
            </p>
          ) : (
            <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
              {deals.map((d, i) => (
                <li
                  key={d.id}
                  className={cm.cn(
                    cm.card(),
                    cm.sp('p', 4),
                    cm.flex({ align: 'center', gap: 'md' }),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.h(8),
                      cm.w(8),
                      cm.roundedFull,
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.display('grid'),
                      cm.placeItems('center'),
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                    )}
                  >
                    {i + 1}
                  </span>
                  <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                    <Link
                      to={`/deals/${d.id}`}
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                        cm.textTruncate,
                        cm.display('block'),
                        cm.sp('py', 1),
                      )}
                    >
                      {d.title}
                    </Link>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {d.merchant} ·{' '}
                      {t(
                        'nearMe.distanceAway',
                        { distance: fmtDistance(d.distance_km) },
                        { defaultValue: '{{distance}} away' },
                      )}
                    </p>
                  </div>
                  <div className={cm.cn(cm.textAlign('right'), cm.flexShrink(0))}>
                    <p
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('bold'),
                        cm.textPrimary,
                        cm.tabularNumbers,
                      )}
                    >
                      {fmtUsd(d.deal_price_cents)}
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('warning'))}>
                      {expiresIn(d.expires_at, t)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
