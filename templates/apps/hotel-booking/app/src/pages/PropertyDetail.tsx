import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Property {
  id: string
  name: string
  city: string
  country: string
  description: string
  rating: number
  review_count: number
  amenities: string[]
  gallery: string[]
  price_per_night_cents: number
  badges?: string[]
}

interface RoomType {
  id: string
  property_id: string
  name: string
  description: string
  capacity: number
  price_per_night_cents: number
  thumbnail_url?: string | null
}

interface Review {
  id: string
  property_id: string
  author: string
  date_iso: string
  rating: number
  body: string
}

const AMENITY_ICON: Record<string, string> = {
  Onsen: 'hot_tub',
  Spa: 'spa',
  Pool: 'pool',
  Hammam: 'hot_tub',
  Sauna: 'hot_tub',
  Restaurant: 'restaurant',
  'Kaiseki dining': 'restaurant',
  'Whisky bar': 'local_bar',
  'Free Wi-Fi': 'wifi',
  Concierge: 'support_agent',
  Garden: 'park',
  Gardens: 'park',
  'Lake access': 'sailing',
  'Private dock': 'directions_boat',
  'Rooftop terrace': 'roofing',
  'Pet friendly': 'pets',
  'Air conditioning': 'ac_unit',
  'Hiking trails': 'hiking',
  Fireplace: 'fireplace',
  'Breakfast included': 'restaurant',
}

function fmtPrice(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

function diffNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0
  const ms = new Date(checkOut).getTime() - new Date(checkIn).getTime()
  if (Number.isNaN(ms) || ms <= 0) return 0
  return Math.round(ms / (1000 * 60 * 60 * 24))
}

export function PropertyDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()
  const [property, setProperty] = useState<Property | null>(null)
  const [rooms, setRooms] = useState<RoomType[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [bookmarked, setBookmarked] = useState(false)
  const [bookmarkBusy, setBookmarkBusy] = useState(false)
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [guests, setGuests] = useState(2)
  const [showAllPhotos, setShowAllPhotos] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get(`/api/properties/${id}`).catch(() => null),
      http.get(`/api/properties/${id}/rooms`).catch(() => null),
      http.get(`/api/properties/${id}/reviews`).catch(() => null),
    ])
      .then(([pRes, rRes, revRes]) => {
        if (cancelled) return
        const prop = unwrapSingle<Property>(pRes)
        const rms = unwrapList<RoomType>(rRes)
        setProperty(prop)
        setRooms(rms)
        setReviews(unwrapList<Review>(revRes))
        if (rms.length > 0) setSelectedRoomId(rms[0].id)
      })
      .catch(() => {
        if (cancelled) return
        setError(t('propertyDetail.loadError', {}, { defaultValue: 'Failed to load property.' }))
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, http, t])

  // Sync the saved/bookmarked state with the server — only when authed.
  // An anonymous visitor must never hit /api/favorites: the 401 would log a
  // browser console error for a fetch the user never asked for. Logging in
  // re-runs this effect (isAuthenticated is a dependency), so the heart
  // state arrives as soon as there is a session to read it with.
  useEffect(() => {
    if (!id || !isAuthenticated) return
    let cancelled = false
    http
      .get('/api/favorites')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<{ property_id: string }>(res)
        setBookmarked(list.some((f) => f.property_id === id))
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [id, http, isAuthenticated])

  const toggleBookmark = async () => {
    if (!id || bookmarkBusy) return
    if (!isAuthenticated) {
      // Anonymous hearts go to login — a POST would 401 anyway.
      navigate('/login')
      return
    }
    setBookmarkBusy(true)
    const previous = bookmarked
    setBookmarked(!previous)
    try {
      if (previous) {
        await http.delete(`/api/favorites/${id}`)
        void track({
          name: 'favorite.removed',
          properties: { property_id: id },
        })
      } else {
        await http.post('/api/favorites', { property_id: id })
        void track({
          name: 'favorite.added',
          properties: { property_id: id },
        })
      }
    } catch (err) {
      console.error('[PropertyDetail] favorite toggle failed:', err)
      setBookmarked(previous)
    } finally {
      setBookmarkBusy(false)
    }
  }

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) ?? rooms[0] ?? null
  const nights = diffNights(checkIn, checkOut)
  const baseRate = selectedRoom
    ? selectedRoom.price_per_night_cents
    : (property?.price_per_night_cents ?? 0)
  const subtotal = baseRate * Math.max(nights, 1)
  const cleaningFee = baseRate ? Math.round(baseRate * 0.08) : 0
  const taxes = Math.round(subtotal * 0.12)
  const total = subtotal + cleaningFee + taxes
  const heroBadges = useMemo(() => property?.badges?.filter(Boolean) ?? [], [property])

  const reserveQuery = new URLSearchParams()
  if (checkIn) reserveQuery.set('check_in', checkIn)
  if (checkOut) reserveQuery.set('check_out', checkOut)
  if (guests) reserveQuery.set('guests', String(guests))
  if (selectedRoom) reserveQuery.set('room_id', selectedRoom.id)
  const reserveHref = `/booking/${property?.id ?? ''}${reserveQuery.toString() ? `?${reserveQuery.toString()}` : ''}`

  return (
    <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      <Link
        to="/search"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('primary'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
          arrow_back
        </span>
        {t('propertyDetail.backLink', {}, { defaultValue: 'Back to search' })}
      </Link>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <div className={cm.cn(cm.sp('mt', 6), cm.flex({ direction: 'col', gap: 'md' }))}>
          <div
            className={cm.cn(
              cm.aspectRatio([16, 8]),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container'),
              cm.animation('pulse'),
            )}
          />
          <div
            className={cm.cn(
              cm.h(10),
              cm.w('1/2'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container'),
              cm.animation('pulse'),
            )}
          />
          <div
            className={cm.cn(
              cm.h(4),
              cm.w('1/3'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container'),
              cm.animation('pulse'),
            )}
          />
        </div>
      ) : !property ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textColor('on-surface-variant'))}>
          {t('propertyDetail.notFound', {}, { defaultValue: 'Property not found.' })}
        </p>
      ) : (
        <>
          {/* Editorial gallery — large hero on the left, 2x2 small grid on the right */}
          <div
            className={cm.cn(
              cm.sp('mt', 6),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridTemplate([{ fr: 2 }, { fr: 1 }]),
              cm.gap(3),
              cm.cornerRadius('2xl'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.aspectRatio([4, 3]),
                cm.when({ from: 'lg' }).aspectRatio('auto'),
                cm.when({ from: 'lg' }).h({ px: 480 }),
                cm.bgColor('surface-variant'),
                cm.overflow('hidden'),
              )}
            >
              <img
                src={property.gallery[0] ?? ''}
                alt={t(
                  'propertyDetail.heroImageAlt',
                  { name: property.name },
                  { defaultValue: '{{name}} hero photograph' },
                )}
                className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
              />
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', 4),
                  cm.offset('left', 4),
                  cm.flex({ direction: 'col', gap: 'xs' }),
                )}
              >
                {heroBadges.slice(0, 2).map((b) => (
                  <span
                    key={b}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.cornerRadius('full'),
                      cm.bgColor('accent', 95),
                      cm.textColor('on-accent'),
                      cm.backdropBlur('md'),
                    )}
                  >
                    {t(`propertyDetail.badge.${b}`, {}, { defaultValue: b.replace('_', ' ') })}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={toggleBookmark}
                disabled={bookmarkBusy || !id}
                aria-pressed={bookmarked}
                className={cm.cn(
                  cm.w(11),
                  cm.h(11),
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.roundedFull,
                  cm.position('absolute'),
                  cm.offset('top', 4),
                  cm.offset('right', 4),
                  cm.bgColor('surface', 95),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).scale(110),
                  cm.transition('transform'),
                  cm.when({ on: 'disabled' }).opacity(60),
                  cm.when({ on: 'disabled' }).cursor('progress'),
                )}
                aria-label={
                  bookmarked
                    ? t(
                        'propertyDetail.bookmarkAriaSaved',
                        {},
                        { defaultValue: 'Remove from saved properties' },
                      )
                    : t('propertyDetail.bookmarkAria', {}, { defaultValue: 'Save property' })
                }
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                  style={{ fontVariationSettings: bookmarked ? "'FILL' 1" : "'FILL' 0" }}
                  aria-hidden="true"
                >
                  favorite
                </span>
              </button>
            </div>
            <div
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'lg' }).display('grid'),
                cm.gridColumns(2),
                cm.gridRows(2),
                cm.gap(3),
              )}
            >
              {property.gallery.slice(1, 5).map((src, i) => (
                <div
                  key={i}
                  className={cm.cn(
                    cm.position('relative'),
                    cm.aspectRatio([4, 3]),
                    cm.bgColor('surface-variant'),
                    cm.overflow('hidden'),
                  )}
                >
                  <img
                    src={src}
                    alt=""
                    className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                  />
                  {i === 3 ? (
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.inset(0),
                        cm.bgColor('foreground', 30),
                        cm.flex({ align: 'center', justify: 'center' }),
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setShowAllPhotos((prev) => !prev)}
                        aria-expanded={showAllPhotos}
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.bgColor('surface'),
                          cm.textColor('primary'),
                          cm.cornerRadius('full'),
                          cm.shadow('md'),
                          cm.when({ on: 'hover' }).scale(105),
                          cm.transition('transform'),
                        )}
                      >
                        {showAllPhotos
                          ? t('propertyDetail.hidePhotos', {}, { defaultValue: 'Hide photos' })
                          : t(
                              'propertyDetail.allPhotos',
                              { count: property.gallery.length },
                              { defaultValue: 'All {{count}} photos' },
                            )}
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          {/* Full gallery — expanded via the "All N photos" toggle */}
          {showAllPhotos ? (
            <div
              className={cm.cn(
                cm.sp('mt', 3),
                cm.display('grid'),
                cm.gridColumns(2),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(3),
              )}
            >
              {property.gallery.map((src, i) => (
                <div
                  key={i}
                  className={cm.cn(
                    cm.aspectRatio([4, 3]),
                    cm.bgColor('surface-variant'),
                    cm.cornerRadius('xl'),
                    cm.overflow('hidden'),
                  )}
                >
                  <img
                    src={src}
                    alt={t(
                      'propertyDetail.galleryImageAlt',
                      { name: property.name, number: i + 1 },
                      { defaultValue: '{{name}} photo {{number}}' },
                    )}
                    className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                  />
                </div>
              ))}
            </div>
          ) : null}

          {/* Title + meta + booking sidebar */}
          <div
            className={cm.cn(
              cm.sp('mt', 8),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(12),
              cm.gap(10),
            )}
          >
            <div className={cm.when({ from: 'lg' }).columnSpan(8)}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.25 }),
                  cm.textColor('primary'),
                )}
              >
                {property.city}, {property.country}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mt', 2),
                  cm.lineHeight('tight'),
                )}
                style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
              >
                {property.name}
              </h1>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
                  cm.sp('mt', 4),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.fontWeight('semibold'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('warning'))}
                    aria-hidden="true"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  {property.rating.toFixed(1)}
                  <span
                    className={cm.cn(cm.fontWeight('normal'), cm.textColor('on-surface-variant'))}
                  >
                    {' '}
                    {t(
                      'propertyDetail.reviewCount',
                      { count: property.review_count },
                      { defaultValue: '({{count}} reviews)' },
                    )}
                  </span>
                </span>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    verified
                  </span>
                  {t(
                    'propertyDetail.verified',
                    { appName: APP_NAME },
                    { defaultValue: '{{appName}}-verified property' },
                  )}
                </span>
              </div>
              <p className={cm.cn(cm.textSize('lg'), cm.sp('mt', 6), cm.lineHeight('relaxed'))}>
                {property.description}
              </p>

              {/* Amenities */}
              <section className={cm.sp('mt', 10)}>
                <h2
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 4),
                    cm.lineHeight('tight'),
                  )}
                  style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
                >
                  {t(
                    'propertyDetail.amenitiesHeading',
                    {},
                    { defaultValue: 'What this place offers' },
                  )}
                </h2>
                <ul
                  className={cm.cn(
                    cm.display('grid'),
                    cm.gridColumns(2),
                    cm.when({ from: 'md' }).gridColumns(3),
                    cm.gap(3),
                  )}
                >
                  {property.amenities.map((a) => (
                    <li
                      key={a}
                      className={cm.cn(
                        cm.sp('p', 4),
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.bgColor('surface-container-low'),
                        cm.cornerRadius('xl'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                        aria-hidden="true"
                      >
                        {AMENITY_ICON[a] ?? 'check_circle'}
                      </span>
                      <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>{a}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Room types */}
              {rooms.length > 0 ? (
                <section className={cm.sp('mt', 10)}>
                  <h2
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 4),
                      cm.lineHeight('tight'),
                    )}
                    style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
                  >
                    {t('propertyDetail.roomsHeading', {}, { defaultValue: 'Choose your room' })}
                  </h2>
                  <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
                    {rooms.map((room) => {
                      const isSelected = (selectedRoom?.id ?? rooms[0]?.id) === room.id
                      return (
                        <li
                          key={room.id}
                          className={cm.cn(
                            cm.sp('p', 4),
                            cm.bgColor('surface'),
                            cm.cornerRadius('2xl'),
                            cm.shadow('sm'),
                            cm.when({ on: 'hover' }).shadow('md'),
                            cm.transition('all'),
                            cm.borderWidth(),
                            cm.display('grid'),
                            cm.gridColumns(1),
                            cm.when({ from: 'md' }).gridTemplate([{ px: 160 }, { fr: 1 }, 'auto']),
                            cm.gap(4),
                            cm.alignItems('center'),
                            isSelected
                              ? cm.borderColor('primary')
                              : cm.borderColor('outline-variant', undefined, 40),
                          )}
                        >
                          <div
                            className={cm.cn(
                              cm.aspectRatio([4, 3]),
                              cm.w('full'),
                              cm.when({ from: 'md' }).w(40),
                              cm.cornerRadius('xl'),
                              cm.bgColor('surface-variant'),
                              cm.overflow('hidden'),
                            )}
                          >
                            {room.thumbnail_url ? (
                              <img
                                src={room.thumbnail_url}
                                alt=""
                                className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                              />
                            ) : null}
                          </div>
                          <div>
                            <h3
                              className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}
                              style={{
                                fontFamily: '"DM Serif Display", Georgia, serif',
                                fontWeight: 400,
                              }}
                            >
                              {room.name}
                            </h3>
                            <p
                              className={cm.cn(
                                cm.textSize('sm'),
                                cm.textColor('on-surface-variant'),
                              )}
                            >
                              {room.description}
                            </p>
                            <p
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.sp('mt', 2),
                                cm.flex({ align: 'center', gap: 'xs' }),
                                cm.textColor('on-surface-variant'),
                              )}
                            >
                              <span
                                className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                                aria-hidden="true"
                              >
                                person
                              </span>
                              {t(
                                'propertyDetail.roomCapacity',
                                { count: room.capacity },
                                { defaultValue: 'Sleeps {{count}}' },
                              )}
                            </p>
                          </div>
                          <div className={cm.textAlign('right')}>
                            <p
                              className={cm.cn(
                                cm.textSize('xl'),
                                cm.fontWeight('bold'),
                                cm.tabularNumbers,
                              )}
                            >
                              {fmtPrice(room.price_per_night_cents)}
                            </p>
                            <p
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.textColor('on-surface-variant'),
                              )}
                            >
                              {t('propertyDetail.perNight', {}, { defaultValue: '/ night' })}
                            </p>
                            <button
                              type="button"
                              onClick={() => setSelectedRoomId(room.id)}
                              aria-pressed={isSelected}
                              className={cm.cn(
                                cm.sp('px', 4),
                                cm.sp('py', 2),
                                cm.sp('mt', 2),
                                cm.textSize('xs'),
                                cm.fontWeight('bold'),
                                cm.flex({ align: 'center', justify: 'center' }),
                                cm.minH(9),
                                cm.w('full'),
                                cm.when({ from: 'md' }).w('auto'),
                                cm.textTransform('uppercase'),
                                cm.letterSpacing('widest'),
                                cm.cornerRadius('full'),
                                cm.transition('colors'),
                                isSelected
                                  ? cm.cn(cm.bgColor('accent'), cm.textColor('on-accent'))
                                  : cm.cn(
                                      cm.bgColor('primary'),
                                      cm.textColor('on-primary'),
                                      cm.when({ on: 'hover' }).bgColor('primary-container'),
                                    ),
                              )}
                            >
                              {isSelected
                                ? t('propertyDetail.selectedRoom', {}, { defaultValue: 'Selected' })
                                : t('propertyDetail.selectRoom', {}, { defaultValue: 'Select' })}
                            </button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ) : null}

              {/* Reviews */}
              {reviews.length > 0 ? (
                <section className={cm.sp('mt', 10)}>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('mb', 4))}>
                    <h2
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('bold'),
                        cm.lineHeight('tight'),
                      )}
                      style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
                    >
                      {t('propertyDetail.reviewsHeading', {}, { defaultValue: 'Recent reviews' })}
                    </h2>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.fontWeight('semibold'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textColor('warning'))}
                        aria-hidden="true"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        star
                      </span>
                      {property.rating.toFixed(1)}
                      <span
                        className={cm.cn(
                          cm.fontWeight('normal'),
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {' '}
                        · {property.review_count}
                      </span>
                    </span>
                  </div>
                  <ul
                    className={cm.cn(
                      cm.display('grid'),
                      cm.gridColumns(1),
                      cm.when({ from: 'md' }).gridColumns(2),
                      cm.gap(4),
                    )}
                  >
                    {reviews.slice(0, 4).map((r) => (
                      <li
                        key={r.id}
                        className={cm.cn(
                          cm.sp('p', 5),
                          cm.bgColor('surface-container-low'),
                          cm.cornerRadius('2xl'),
                        )}
                      >
                        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                            <div
                              className={cm.cn(
                                cm.w(10),
                                cm.h(10),
                                cm.roundedFull,
                                cm.flex({ align: 'center', justify: 'center' }),
                                cm.fontWeight('bold'),
                                cm.bgColor('primary'),
                                cm.textColor('on-primary'),
                              )}
                            >
                              {r.author.charAt(0)}
                            </div>
                            <div>
                              <p className={cm.cn(cm.fontWeight('semibold'))}>{r.author}</p>
                              <p
                                className={cm.cn(
                                  cm.textSize('xs'),
                                  cm.textColor('on-surface-variant'),
                                )}
                              >
                                {new Date(r.date_iso).toLocaleDateString(undefined, {
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </p>
                            </div>
                          </div>
                          <span
                            className={cm.cn(
                              cm.flex({ align: 'center', gap: 'xs' }),
                              cm.textSize('sm'),
                              cm.fontWeight('semibold'),
                            )}
                          >
                            <span
                              className={cm.cn(
                                cm.iconGlyphFont,
                                cm.textSize('base'),
                                cm.textColor('warning'),
                              )}
                              aria-hidden="true"
                              style={{ fontVariationSettings: "'FILL' 1" }}
                            >
                              star
                            </span>
                            {r.rating.toFixed(1)}
                          </span>
                        </div>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.sp('mt', 3),
                            cm.lineHeight('relaxed'),
                          )}
                        >
                          {r.body}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>

            {/* Sticky booking sidebar */}
            <aside className={cm.when({ from: 'lg' }).columnSpan(4)}>
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('xl'),
                  cm.position('sticky'),
                  cm.offset('top', 24),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }), cm.sp('mb', 4))}>
                  <span
                    className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.tabularNumbers)}
                  >
                    {fmtPrice(baseRate)}
                  </span>
                  <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {' '}
                    / {t('propertyDetail.night', {}, { defaultValue: 'night' })}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.display('grid'),
                    cm.gridColumns(2),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.cornerRadius('xl'),
                    cm.overflow('hidden'),
                  )}
                >
                  <label
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.borderWidth(undefined, 'right'),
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
                      {t('form.checkIn', {}, { defaultValue: 'Check in' })}
                    </span>
                    <input
                      type="date"
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.bgColor('transparent'),
                        cm.borderWidth(0),
                        cm.outline('none'),
                      )}
                    />
                  </label>
                  <label
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.display('flex'),
                      cm.flexDirection('col'),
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
                      {t('form.checkOut', {}, { defaultValue: 'Check out' })}
                    </span>
                    <input
                      type="date"
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.bgColor('transparent'),
                        cm.borderWidth(0),
                        cm.outline('none'),
                      )}
                    />
                  </label>
                  <label
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.columnSpan(2),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.borderWidth(undefined, 'top'),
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
                      {t('nav.guests', {}, { defaultValue: 'Guests' })}
                    </span>
                    <select
                      value={guests}
                      onChange={(e) => setGuests(Number(e.target.value))}
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.bgColor('transparent'),
                        cm.borderWidth(0),
                        cm.outline('none'),
                      )}
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {t(
                            'common.countGuests',
                            { count: n },
                            { defaultValue: '{{count}} guests' },
                          )}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <Link
                  to={reserveHref}
                  data-testid="reserve-cta"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.sp('mt', 4),
                    cm.fontWeight('bold'),
                    cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                    cm.display('block'),
                    cm.w('full'),
                    cm.textAlign('center'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'hover' }).bgColor('primary-container'),
                    cm.transition('colors'),
                    cm.shadow('lg'),
                  )}
                >
                  {t('propertyDetail.bookCta', {}, { defaultValue: 'Reserve' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textCenter,
                    cm.sp('mt', 3),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'propertyDetail.noChargeYet',
                    {},
                    { defaultValue: "You won't be charged yet" },
                  )}
                </p>

                {nights > 0 ? (
                  <ul
                    className={cm.cn(
                      cm.sp('mt', 5),
                      cm.sp('pt', 5),
                      cm.flex({ direction: 'col', gap: 'sm' }),
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('outline-variant', undefined, 60),
                      cm.textSize('sm'),
                    )}
                  >
                    <li className={cm.flex({ align: 'center', justify: 'between' })}>
                      <span className={cm.textColor('on-surface-variant')}>
                        {t(
                          'propertyDetail.lineRate',
                          { price: fmtPrice(baseRate), nights },
                          { defaultValue: '{{price}} × {{nights}} nights' },
                        )}
                      </span>
                      <span className={cm.cn(cm.tabularNumbers, cm.fontWeight('semibold'))}>
                        {fmtPrice(subtotal)}
                      </span>
                    </li>
                    <li className={cm.flex({ align: 'center', justify: 'between' })}>
                      <span className={cm.textColor('on-surface-variant')}>
                        {t('propertyDetail.lineCleaning', {}, { defaultValue: 'Cleaning fee' })}
                      </span>
                      <span className={cm.cn(cm.tabularNumbers, cm.fontWeight('semibold'))}>
                        {fmtPrice(cleaningFee)}
                      </span>
                    </li>
                    <li className={cm.flex({ align: 'center', justify: 'between' })}>
                      <span className={cm.textColor('on-surface-variant')}>
                        {t('propertyDetail.lineTaxes', {}, { defaultValue: 'Taxes & fees' })}
                      </span>
                      <span className={cm.cn(cm.tabularNumbers, cm.fontWeight('semibold'))}>
                        {fmtPrice(taxes)}
                      </span>
                    </li>
                    <li
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('pt', 3),
                        cm.borderWidth(undefined, 'top'),
                        cm.borderColor('outline-variant', undefined, 60),
                        cm.fontWeight('bold'),
                        cm.textSize('base'),
                      )}
                    >
                      <span>{t('nav.total', {}, { defaultValue: 'Total' })}</span>
                      <span className={cm.tabularNumbers}>{fmtPrice(total)}</span>
                    </li>
                  </ul>
                ) : (
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.sp('mt', 4),
                      cm.textCenter,
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'propertyDetail.pickDatesHint',
                      {},
                      { defaultValue: 'Pick your dates to see the full price breakdown.' },
                    )}
                  </p>
                )}
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
