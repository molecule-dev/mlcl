import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Venue {
  id: string
  name: string
  subtitle?: string
  venue_type?: string
  city: string
  neighborhood?: string
  country?: string
  capacity: number
  rating: number
  review_count: number
  hourly_rate_cents?: number | null
  daily_rate_cents?: number | null
  minimum_hours?: number | null
  thumbnail_url?: string | null
  photos?: string[]
  amenities?: string[]
  badges?: string[]
  instant_book?: boolean
  superhost?: boolean
  host_id?: string
  host_name?: string
  description?: string
}

interface Review {
  id: string
  author_name: string
  author_avatar_url?: string | null
  rating: number
  event_type?: string
  comment: string
  created_at_iso: string
  host_response?: string | null
}

function fmtPrice(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

export function VenueDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()

  const [venue, setVenue] = useState<Venue | null>(null)
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('14:00')
  const [endTime, setEndTime] = useState('20:00')
  const [guestCount, setGuestCount] = useState(20)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get(`/api/venues/${id}`),
      http.get(`/api/reviews?venue_id=${encodeURIComponent(id)}`),
    ])
      .then(([venueRes, reviewsRes]) => {
        if (cancelled) return
        const v = unwrapSingle<Venue>(venueRes)
        if (!v) {
          setError(t('venueDetail.notFound', {}, { defaultValue: 'We could not find that space.' }))
          return
        }
        setVenue(v)
        const list = unwrapList<Review>(reviewsRes)
        setReviews(list)
        // Domain event: the top of the booking funnel.
        track({ name: 'venue.viewed', properties: { venue_id: v.id, venue_name: v.name } })
      })
      .catch(() => {
        if (cancelled) return
        setError(t('venueDetail.loadError', {}, { defaultValue: 'Failed to load venue.' }))
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  const hours = useMemo(() => {
    if (!startTime || !endTime) return 0
    const s = parseInt(startTime.split(':')[0] ?? '0', 10)
    const e = parseInt(endTime.split(':')[0] ?? '0', 10)
    return Math.max(0, e - s)
  }, [startTime, endTime])

  const subtotalCents = useMemo(() => {
    if (!venue) return 0
    if (venue.hourly_rate_cents && hours > 0) return venue.hourly_rate_cents * hours
    if (venue.daily_rate_cents) return venue.daily_rate_cents
    return 0
  }, [venue, hours])
  const serviceFeeCents = Math.round(subtotalCents * 0.1)
  const totalCents = subtotalCents + serviceFeeCents

  if (loading) {
    return (
      <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 12), cm.mxAuto)}>
        <div
          className={cm.cn(
            cm.aspectRatio([2, 1]),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container'),
            cm.animation('pulse'),
          )}
        />
      </div>
    )
  }

  if (error || !venue) {
    return (
      <div
        className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 16), cm.mxAuto, cm.textCenter)}
      >
        <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
          {error ??
            t('venueDetail.notFound', {}, { defaultValue: 'We could not find that space.' })}
        </p>
        <Link
          to="/search"
          className={cm.cn(
            cm.sp('mt', 4),
            cm.display('inline-block'),
            cm.textColor('primary'),
            cm.fontWeight('bold'),
          )}
        >
          {t('venueDetail.backToSearch', {}, { defaultValue: 'Back to search' })}
        </Link>
      </div>
    )
  }

  const photos =
    venue.photos && venue.photos.length > 0
      ? venue.photos
      : venue.thumbnail_url
        ? [venue.thumbnail_url]
        : []

  return (
    <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      {/* Header band */}
      <div className={cm.sp('mb', 6)}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.25 }),
            cm.textColor('primary'),
          )}
        >
          {venue.neighborhood ? `${venue.neighborhood} · ${venue.city}` : venue.city}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.sp('mt', 2),
            cm.lineHeight('tight'),
          )}
          style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
        >
          {venue.name}
        </h1>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
            cm.sp('mt', 3),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.flex({ align: 'center', gap: 'xs' })}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('warning'))}
              aria-hidden="true"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              star
            </span>
            <span className={cm.fontWeight('bold')}>{venue.rating.toFixed(2)}</span>
            <span>
              (
              {t(
                'common.countReviews',
                { count: venue.review_count },
                { defaultValue: '{{count}} reviews' },
              )}
              )
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {t(
              'venueDetail.capacity',
              { count: venue.capacity },
              { defaultValue: 'Up to {{count}} guests' },
            )}
          </span>
          {venue.venue_type ? (
            <>
              <span aria-hidden="true">·</span>
              <span className={cm.textTransform('capitalize')}>{venue.venue_type}</span>
            </>
          ) : null}
          {venue.instant_book ? (
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.bgColor('teal-100'),
                cm.textColor('teal-800'),
                cm.cornerRadius('full'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('venueDetail.instantBook', {}, { defaultValue: 'Instant book' })}
            </span>
          ) : null}
          {venue.superhost ? (
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.bgColor('orange-100'),
                cm.textColor('orange-800'),
                cm.cornerRadius('full'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('venueDetail.superhost', {}, { defaultValue: 'Superhost' })}
            </span>
          ) : null}
        </div>
      </div>

      {/* Photo gallery — 1 large left + 4 small right per DESIGN.md */}
      <section className={cm.sp('mb', 8)}>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.gap(1),
            cm.cornerRadius('2xl'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.aspectRatio([4, 3]),
              cm.bgColor('surface-variant'),
              cm.overflow('hidden'),
            )}
          >
            {photos[0] ? (
              <img
                src={photos[0]}
                alt={venue.name}
                className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
              />
            ) : null}
          </div>
          <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(1))}>
            {photos.slice(1, 5).map((p, i) => (
              <div
                key={i}
                className={cm.cn(
                  cm.position('relative'),
                  cm.aspectRatio('square'),
                  cm.bgColor('surface-variant'),
                  cm.overflow('hidden'),
                )}
              >
                <img
                  src={p}
                  alt={`${venue.name} ${i + 2}`}
                  className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                />
                {i === 3 && photos.length > 5 ? (
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('bottom', 3),
                      cm.offset('right', 3),
                      cm.bgColor('surface'),
                      cm.textColor('primary'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textSize('xs'),
                      cm.cornerRadius('full'),
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                    )}
                  >
                    {t(
                      'venueDetail.showAllPhotos',
                      { count: photos.length },
                      { defaultValue: 'All {{count}} photos' },
                    )}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Content + booking sidebar */}
      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(10),
        )}
      >
        <div
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(7),
            cm.when({ from: 'xl' }).columnSpan(8),
          )}
        >
          {/* About */}
          <section className={cm.sp('mb', 10)}>
            <h2
              className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 3))}
              style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
            >
              {t('venueDetail.about', {}, { defaultValue: 'About this space' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {venue.description ??
                venue.subtitle ??
                t(
                  'venueDetail.aboutFallback',
                  { name: venue.name, appName: APP_NAME },
                  {
                    defaultValue:
                      "A distinctive space hand-vetted by the {{appName}} editors. Reach out to {{name}}'s host for a walkthrough.",
                  },
                )}
            </p>
          </section>

          {/* Amenities */}
          {venue.amenities && venue.amenities.length > 0 ? (
            <section className={cm.sp('mb', 10)}>
              <h2
                className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 4))}
                style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
              >
                {t('venueDetail.amenities', {}, { defaultValue: 'Amenities' })}
              </h2>
              <ul
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                  cm.rowGap(3),
                  cm.columnGap(6),
                )}
              >
                {venue.amenities.map((a) => (
                  <li
                    key={a}
                    className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.textSize('sm'))}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('base'),
                        cm.textColor('primary'),
                      )}
                      aria-hidden="true"
                    >
                      check_circle
                    </span>
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Host card */}
          <section className={cm.sp('mb', 10)}>
            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.flex({ align: 'center', gap: 'md' }),
              )}
            >
              <div
                className={cm.cn(
                  cm.w(16),
                  cm.h(16),
                  cm.cornerRadius('full'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('on-primary'),
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                )}
              >
                {(venue.host_name ?? 'H').charAt(0)}
              </div>
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
                  {t(
                    'venueDetail.hostedBy',
                    { host: venue.host_name ?? 'the host' },
                    { defaultValue: 'Hosted by {{host}}' },
                  )}
                </p>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {venue.superhost
                    ? t(
                        'venueDetail.superhostMeta',
                        {},
                        { defaultValue: 'Superhost · responds within an hour · 96% response rate' },
                      )
                    : t(
                        'venueDetail.hostMeta',
                        {},
                        { defaultValue: 'Verified host · typically responds in a few hours' },
                      )}
                </p>
              </div>
            </div>
          </section>

          {/* Reviews */}
          <section className={cm.sp('mb', 10)}>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.flex({ align: 'center', gap: 'sm' }),
              )}
              style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('warning'))}
                aria-hidden="true"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                star
              </span>
              {t(
                'venueDetail.reviewsHeading',
                { rating: venue.rating.toFixed(2), count: venue.review_count },
                { defaultValue: '{{rating}} · {{count}} reviews' },
              )}
            </h2>
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
              {reviews.length > 0 ? (
                reviews.map((rv) => (
                  <article
                    key={rv.id}
                    className={cm.cn(
                      cm.sp('p', 5),
                      cm.bgColor('surface-container-lowest'),
                      cm.cornerRadius('2xl'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                    )}
                  >
                    <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 2))}>
                      {rv.author_avatar_url ? (
                        <img
                          src={rv.author_avatar_url}
                          alt=""
                          className={cm.cn(
                            cm.w(10),
                            cm.h(10),
                            cm.cornerRadius('full'),
                            cm.objectFit('cover'),
                          )}
                        />
                      ) : (
                        <div
                          className={cm.cn(
                            cm.w(10),
                            cm.h(10),
                            cm.cornerRadius('full'),
                            cm.bgColor('primary', 15),
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.justifyContent('center'),
                            cm.textColor('primary'),
                            cm.fontWeight('bold'),
                          )}
                        >
                          {rv.author_name.charAt(0)}
                        </div>
                      )}
                      <div>
                        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                          {rv.author_name}
                        </p>
                        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                          {new Date(rv.created_at_iso).toLocaleDateString(undefined, {
                            month: 'long',
                            year: 'numeric',
                          })}
                          {rv.event_type ? ` · ${rv.event_type}` : ''}
                        </p>
                      </div>
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'xs' }),
                          cm.sp('ml', 'auto'),
                          cm.textColor('warning'),
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                        )}
                      >
                        {Array.from({ length: 5 }).map((_, i) => (
                          <span
                            key={i}
                            className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                            aria-hidden="true"
                            style={{
                              fontVariationSettings: i < rv.rating ? "'FILL' 1" : "'FILL' 0",
                            }}
                          >
                            star
                          </span>
                        ))}
                      </div>
                    </div>
                    <p className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'))}>
                      {rv.comment}
                    </p>
                    {rv.host_response ? (
                      <div
                        className={cm.cn(
                          cm.sp('mt', 3),
                          cm.sp('p', 4),
                          cm.accentCard({ tone: 'primary' }),
                          cm.cornerRadius('xl'),
                          cm.bgColor('primary', 5),
                        )}
                      >
                        <p className={cm.accentCardLabel({ tone: 'primary' })}>
                          {t(
                            'venueDetail.hostResponse',
                            { host: venue.host_name ?? 'host' },
                            { defaultValue: 'Response from {{host}}' },
                          )}
                        </p>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.sp('mt', 1),
                            cm.lineHeight('relaxed'),
                          )}
                        >
                          {rv.host_response}
                        </p>
                      </div>
                    ) : null}
                  </article>
                ))
              ) : (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'venueDetail.noReviews',
                    {},
                    { defaultValue: 'No reviews yet — be the first to book.' },
                  )}
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Booking sidebar */}
        <aside
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.when({ from: 'xl' }).columnSpan(4),
          )}
        >
          <div
            className={cm.cn(
              cm.position('sticky'),
              cm.offset('top', 24),
              cm.sp('p', 6),
              cm.bgColor('surface'),
              cm.cornerRadius('2xl'),
              cm.shadow('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            {venue.hourly_rate_cents ? (
              <p className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }))}>
                <span
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                  )}
                >
                  {fmtPrice(venue.hourly_rate_cents)}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.textColor('indigo-600'),
                  )}
                >
                  {t('venueDetail.perHour', {}, { defaultValue: '/hr' })}
                </span>
              </p>
            ) : venue.daily_rate_cents ? (
              <p className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }))}>
                <span
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                  )}
                >
                  {fmtPrice(venue.daily_rate_cents)}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.textColor('violet-600'),
                  )}
                >
                  {t('venueDetail.perDay', {}, { defaultValue: '/day' })}
                </span>
              </p>
            ) : null}
            {venue.minimum_hours ? (
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 1),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'venueDetail.minimum',
                  { count: venue.minimum_hours },
                  { defaultValue: '{{count}}-hour minimum' },
                )}
              </p>
            ) : null}

            <div
              className={cm.cn(
                cm.sp('mt', 5),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.overflow('hidden'),
                cm.divider('y'),
                cm.dividerColor('outline-variant'),
              )}
            >
              <label
                className={cm.cn(cm.flex({ direction: 'col' }), cm.sp('px', 4), cm.sp('py', 3))}
              >
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.date', {}, { defaultValue: 'Date' })}
                </span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={cm.cn(
                    cm.bgColor('transparent'),
                    cm.borderWidth(0),
                    cm.outline('none'),
                    cm.fontWeight('semibold'),
                  )}
                />
              </label>
              <div className={cm.cn(cm.display('grid'), cm.gridColumns(2))}>
                <label
                  className={cm.cn(cm.flex({ direction: 'col' }), cm.sp('px', 4), cm.sp('py', 3))}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('common.start', {}, { defaultValue: 'Start' })}
                  </span>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className={cm.cn(
                      cm.bgColor('transparent'),
                      cm.borderWidth(0),
                      cm.outline('none'),
                      cm.fontWeight('semibold'),
                    )}
                  />
                </label>
                <label
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.borderWidth(undefined, 'left'),
                    cm.borderColor('outline-variant'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('venueDetail.endLabel', {}, { defaultValue: 'End' })}
                  </span>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className={cm.cn(
                      cm.bgColor('transparent'),
                      cm.borderWidth(0),
                      cm.outline('none'),
                      cm.fontWeight('semibold'),
                    )}
                  />
                </label>
              </div>
              <label
                className={cm.cn(cm.flex({ direction: 'col' }), cm.sp('px', 4), cm.sp('py', 3))}
              >
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('nav.guests', {}, { defaultValue: 'Guests' })}
                </span>
                <input
                  type="number"
                  min={1}
                  max={venue.capacity}
                  value={guestCount}
                  onChange={(e) => setGuestCount(Math.max(1, Number(e.target.value) || 1))}
                  className={cm.cn(
                    cm.bgColor('transparent'),
                    cm.borderWidth(0),
                    cm.outline('none'),
                    cm.fontWeight('semibold'),
                  )}
                />
              </label>
            </div>

            <div
              className={cm.cn(
                cm.sp('mt', 4),
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.textSize('sm'),
              )}
            >
              {venue.hourly_rate_cents && hours > 0 ? (
                <div className={cm.flex({ align: 'center', justify: 'between' })}>
                  <span className={cm.textColor('on-surface-variant')}>
                    {t(
                      'venueDetail.subtotalHours',
                      { count: hours },
                      { defaultValue: '{{count}} hours' },
                    )}
                  </span>
                  <span className={cm.tabularNumbers}>{fmtPrice(subtotalCents)}</span>
                </div>
              ) : venue.daily_rate_cents ? (
                <div className={cm.flex({ align: 'center', justify: 'between' })}>
                  <span className={cm.textColor('on-surface-variant')}>
                    {t('venueDetail.subtotalDay', {}, { defaultValue: 'Daily rate' })}
                  </span>
                  <span className={cm.tabularNumbers}>{fmtPrice(subtotalCents)}</span>
                </div>
              ) : null}
              <div className={cm.flex({ align: 'center', justify: 'between' })}>
                <span className={cm.textColor('on-surface-variant')}>
                  {t(
                    'venueDetail.serviceFee',
                    { appName: APP_NAME },
                    { defaultValue: '{{appName}} service fee (10%)' },
                  )}
                </span>
                <span className={cm.tabularNumbers}>{fmtPrice(serviceFeeCents)}</span>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('pt', 3),
                  cm.fontWeight('bold'),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant'),
                )}
              >
                <span>{t('nav.total', {}, { defaultValue: 'Total' })}</span>
                <span className={cm.tabularNumbers}>{fmtPrice(totalCents)}</span>
              </div>
            </div>

            <Link
              to={`/book/${venue.id}`}
              className={cm.cn(
                cm.sp('mt', 5),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.flex({ align: 'center', gap: 'sm', justify: 'center' }),
                cm.display('block'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('xl'),
                cm.when({ on: 'hover' }).bgColor('primary-container'),
                cm.transition('colors'),
                cm.shadow('md'),
                cm.textAlign('center'),
              )}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                {venue.instant_book ? 'bolt' : 'event_available'}
              </span>
              {venue.instant_book
                ? t('venueDetail.requestInstant', {}, { defaultValue: 'Book instantly' })
                : t('venueDetail.requestBook', {}, { defaultValue: 'Request to book' })}
            </Link>

            <p
              className={cm.cn(
                cm.sp('mt', 3),
                cm.textSize('xs'),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'venueDetail.noChargeYet',
                {},
                { defaultValue: 'You will not be charged until the host confirms.' },
              )}
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
