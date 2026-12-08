import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface HostListing {
  id: string
  title: string
  city: string
  country: string
  thumbnail_url?: string | null
  status: string
  rating: number
  review_count: number
  price_per_night_cents: number
  total_bookings: number
  instant_book: boolean
  max_guests: number
}

const STATUS_THEME: Record<string, { className: string; label: string; icon: string }> = {
  active: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().textColor('success'),
      )
    },
    label: 'Live',
    icon: 'check_circle',
  },
  paused: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
    label: 'Paused',
    icon: 'pause_circle',
  },
  archived: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-secondary'),
        getClassMap().textColor('foreground-secondary'),
      )
    },
    label: 'Archived',
    icon: 'archive',
  },
  draft: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-secondary'),
        getClassMap().textColor('foreground-secondary'),
      )
    },
    label: 'Draft',
    icon: 'draft',
  },
}

const FALLBACK_STATUS_THEME = STATUS_THEME.active

function fmtPrice(cents: number) {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

export function HostListings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [listings, setListings] = useState<HostListing[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/host-listings')
      .then((res) => {
        if (!cancelled) setListings(unwrapList<HostListing>(res.data))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  return (
    <div className={cm.cn(cm.maxW('6xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      <header
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }),
          cm.sp('mb', 6),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.25 }),
              cm.textColor('primary-dark'),
            )}
          >
            {t('hostListings.eyebrow', {}, { defaultValue: 'Your portfolio' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.sp('mt', 2),
              cm.lineHeight('tight'),
              cm.letterSpacing('tight'),
            )}
            style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
          >
            {t('hostListings.heading', {}, { defaultValue: 'Listings' })}
          </h1>
        </div>
        <Link
          to="/host/listings/new"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-container'),
            cm.shadow('sm'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            add
          </span>
          {t('hostListings.create', {}, { defaultValue: 'Create new listing' })}
        </Link>
      </header>

      {loading ? (
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className={cm.cn(
                cm.h(32),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container'),
                cm.animation('pulse'),
              )}
            />
          ))}
        </div>
      ) : (
        <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          {listings.map((l) => {
            const theme = STATUS_THEME[l.status] ?? FALLBACK_STATUS_THEME
            return (
              <li key={l.id}>
                <Link
                  to={`/host/listings/${l.id}`}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.flex({ align: 'center', gap: 'md' }),
                    'group',
                    cm.display('block'),
                    cm.bgColor('surface'),
                    cm.cornerRadius('2xl'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.transition('all'),
                    cm.accentCard({ tone: 'primary' }),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(32),
                      cm.aspectRatio([4, 3]),
                      cm.flexShrink(0),
                      cm.bgColor('surface-variant'),
                      cm.cornerRadius('xl'),
                      cm.overflow('hidden'),
                    )}
                  >
                    {l.thumbnail_url ? (
                      <img
                        src={l.thumbnail_url}
                        alt=""
                        className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                      />
                    ) : null}
                  </div>
                  <div
                    className={cm.cn(cm.flexFactor(1), cm.minW(0), cm.spaceBetween(1, 'vertical'))}
                  >
                    <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
                      <h3
                        className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}
                        style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
                      >
                        {l.title}
                      </h3>
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.flex({ align: 'center', gap: 'xs' }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.cornerRadius('full'),
                          theme.className,
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                          aria-hidden="true"
                        >
                          {theme.icon}
                        </span>
                        {t(`hostListings.status.${l.status}`, {}, { defaultValue: theme.label })}
                      </span>
                    </div>
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {l.city}, {l.country} · {l.max_guests} guests ·{' '}
                      {fmtPrice(l.price_per_night_cents)}/night
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {l.review_count > 0 ? (
                        <span className={cm.flex({ align: 'center', gap: 'xs' })}>
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize('sm'),
                              cm.textColor('warning'),
                            )}
                            aria-hidden="true"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                          >
                            star
                          </span>
                          {l.rating.toFixed(2)} · {l.review_count} reviews
                        </span>
                      ) : (
                        <span>
                          {t('hostListings.noReviews', {}, { defaultValue: 'No reviews yet' })}
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        {l.total_bookings}{' '}
                        {t('hostListings.tripsLabel', {}, { defaultValue: 'trips' })}
                      </span>
                    </p>
                  </div>
                  <div className={cm.cn(cm.textAlign('right'), cm.flexShrink(0))}>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('hostListings.nightlyRate', {}, { defaultValue: 'Nightly' })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xl'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                      )}
                    >
                      {fmtPrice(l.price_per_night_cents)}
                    </p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
