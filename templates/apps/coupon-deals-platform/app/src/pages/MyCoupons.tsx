import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface Coupon {
  id: string
  deal_id: string
  title: string
  merchant: string
  redemption_code: string
  discount_pct: number
  deal_price_cents: number
  status: 'active' | 'redeemed' | 'expired'
  saved_at: string
  expires_at: string
  redeemed_at?: string | null
}

const STATUSES = ['active', 'redeemed', 'expired'] as const
type Status = (typeof STATUSES)[number]

function readTabFromHash(): Status {
  if (typeof window === 'undefined') return 'active'
  const h = window.location.hash.replace('#', '')
  return (STATUSES as readonly string[]).includes(h) ? (h as Status) : 'active'
}

const STATUS_COLOR: Record<Status, string> = {
  get active() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get redeemed() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
  get expired() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textDecoration('line-through'),
    )
  },
}

function fmtDate(iso?: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function MyCoupons() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const location = useLocation()
  const [tab, setTab] = useState<Status>(readTabFromHash)

  useEffect(() => {
    setTab(readTabFromHash())
    const onHashChange = () => setTab(readTabFromHash())
    window.addEventListener('hashchange', onHashChange)
    window.addEventListener('popstate', onHashChange)
    return () => {
      window.removeEventListener('hashchange', onHashChange)
      window.removeEventListener('popstate', onHashChange)
    }
  }, [location.pathname, location.hash])

  function selectTab(next: Status) {
    setTab(next)
    if (typeof window !== 'undefined') window.location.hash = next
  }
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/my_coupons')
      .then((res) => {
        if (!cancelled) setCoupons(unwrapList<Coupon>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('myCoupons.loadError', {}, { defaultValue: 'Failed to load coupons.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const filtered = useMemo(() => coupons.filter((c) => c.status === tab), [coupons, tab])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <header>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
          {t('myCoupons.heading', {}, { defaultValue: 'My coupons' })}
        </h1>
      </header>

      <div className={cm.cn(cm.card(), cm.sp('p', 4), cm.flex({ gap: 'sm' }))}>
        {STATUSES.map((s) => {
          const count = coupons.filter((c) => c.status === s).length
          return (
            <button
              key={s}
              type="button"
              onClick={() => selectTab(s)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.roundedFull,
                tab === s
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.bgColor('surface-container'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                    ),
              )}
            >
              {t(
                `myCoupons.tab.${s}`,
                {},
                { defaultValue: s.charAt(0).toUpperCase() + s.slice(1) },
              )}{' '}
              ({count})
            </button>
          )
        })}
      </div>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : filtered.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('myCoupons.empty', {}, { defaultValue: 'No coupons in this tab.' })}
        </p>
      ) : (
        <ul
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
          )}
        >
          {filtered.map((c) => (
            <li
              key={c.id}
              className={cm.cn(cm.card(), cm.sp('p', 5), cm.spaceBetween(3, 'vertical'))}
            >
              <header className={cm.flex({ align: 'center', justify: 'between' })}>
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
                  {c.discount_pct}% OFF
                </span>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.roundedFull,
                    STATUS_COLOR[c.status],
                  )}
                >
                  {t(`myCoupons.status.${c.status}`, {}, { defaultValue: c.status })}
                </span>
              </header>
              <Link
                to={`/deals/${c.deal_id}`}
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('semibold'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.display('block'),
                  cm.sp('py', 1),
                )}
              >
                {c.title}
              </Link>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {c.merchant}
              </p>
              <div
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.bgColor('surface-container'),
                  cm.cornerRadius('md'),
                  cm.textAlign('center'),
                )}
              >
                <code
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.fontFamily('mono'),
                    cm.tabularNumbers,
                    cm.letterSpacing('widest'),
                  )}
                >
                  {c.redemption_code}
                </code>
              </div>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {c.status === 'redeemed'
                  ? t(
                      'myCoupons.redeemedAt',
                      { when: fmtDate(c.redeemed_at) },
                      { defaultValue: 'Redeemed {{when}}' },
                    )
                  : c.status === 'expired'
                    ? t(
                        'myCoupons.expiredAt',
                        { when: fmtDate(c.expires_at) },
                        { defaultValue: 'Expired {{when}}' },
                      )
                    : t(
                        'myCoupons.expires',
                        { when: fmtDate(c.expires_at) },
                        { defaultValue: 'Expires {{when}}' },
                      )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
