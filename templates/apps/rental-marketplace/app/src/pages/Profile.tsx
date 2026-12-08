import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface HostProfile {
  id: string
  name: string | null
  username?: string | null
  email?: string | null
  member_since: string | null
  is_superhost: boolean
  photo?: string
  stats: {
    active_listings: number
    trips_hosted: number
    reviews_received: number
    average_rating: number
  }
  oauthData?: { phone?: string; preferences?: Record<string, unknown> } | null
}

interface ProfileListing {
  id: string
  title: string
  city: string
  country: string
  thumbnail_url: string | null
  rating: number
  review_count: number
  price_per_night_cents: number
}

const FALLBACK_ABOUT =
  'I love spotting things hosts overlook — fresh towels, late-night flight kits, the perfect coffee setup. I respond within an hour, every day.'

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const params = useParams<{ id: string }>()
  const id = params.id ?? ''
  const http = useHttpClient()

  const [profile, setProfile] = useState<HostProfile | null>(null)
  const [listings, setListings] = useState<ProfileListing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get(`/api/hosts/${id}`).catch(() => null),
      http.get(`/api/hosts/${id}/listings`).catch(() => null),
    ])
      .then(([profileRes, listingsRes]) => {
        if (cancelled) return
        const profileData = unwrapSingle<HostProfile>(profileRes)
        if (!profileData) {
          setError(t('profile.loadError', {}, { defaultValue: 'Profile unavailable.' }))
          return
        }
        setProfile(profileData)
        setListings(unwrapList<ProfileListing>(listingsRes?.data))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  if (loading) {
    return (
      <p
        className={cm.cn(
          cm.sp('p', 12),
          cm.textAlign('center'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </p>
    )
  }
  if (error || !profile) {
    return (
      <p className={cm.cn(cm.sp('p', 12), cm.textAlign('center'), cm.textColor('error'))}>
        {error ?? t('profile.notFound', {}, { defaultValue: 'Profile not found.' })}
      </p>
    )
  }

  const memberYear = profile.member_since
    ? new Date(profile.member_since).getFullYear().toString()
    : new Date().getFullYear().toString()

  const photo = profile.photo ?? `https://picsum.photos/seed/roost-host-${id.slice(-12)}/300/300`
  const fullName = profile.name?.trim() || profile.username?.trim() || 'Host'

  return (
    <div className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.cornerRadius({ rem: 2 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.textColor('white'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.w(48),
            cm.h(48),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('right', -12),
            cm.offset('top', -12),
            cm.bgColor('accent', 40),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridTemplate(['auto', { fr: 1 }]),
            cm.gap(8),
            cm.alignItems('center'),
          )}
        >
          <img
            src={photo}
            alt={fullName}
            className={cm.cn(
              cm.roundedFull,
              cm.w(32),
              cm.h(32),
              cm.objectFit('cover'),
              cm.ring(4),
              cm.ringColor('white', 30),
            )}
          />
          <div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.25 }),
                cm.textColor('accent-on-surface'),
              )}
            >
              {t(
                'profile.eyebrow',
                { since: memberYear, appName: APP_NAME },
                { defaultValue: '{{appName}} member since {{since}}' },
              )}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.sp('mt', 2),
                cm.lineHeight({ ratio: 0.95 }),
                cm.letterSpacing('tight'),
              )}
              style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
            >
              {fullName}
            </h1>
            {profile.is_superhost ? (
              <span
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.display('inline-flex'),
                  cm.cornerRadius('full'),
                  cm.bgColor('amber-500'),
                  cm.textColor('white'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                  aria-hidden="true"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  workspace_premium
                </span>
                {t('profile.superhost', {}, { defaultValue: 'Superhost' })}
              </span>
            ) : null}
          </div>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(3),
          cm.gap(3),
          cm.sp('mt', 6),
        )}
      >
        <Stat
          label={t('profile.trips', {}, { defaultValue: 'Trips hosted' })}
          value={profile.stats.trips_hosted.toString()}
        />
        <Stat
          label={t('nav.reviews', {}, { defaultValue: 'Reviews' })}
          value={profile.stats.reviews_received.toString()}
        />
        <Stat
          label={t('form.rating', {}, { defaultValue: 'Rating' })}
          value={(profile.stats.average_rating || 0).toFixed(2)}
        />
      </section>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(6),
          cm.sp('mt', 8),
        )}
      >
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.when({ from: 'lg' }).columnSpan(2),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.accentCard({ tone: 'primary' }),
          )}
        >
          <h2
            className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 3))}
            style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
          >
            {t('profile.about', { name: fullName }, { defaultValue: 'About {{name}}' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.lineHeight('relaxed'),
              cm.textColor('on-surface'),
            )}
          >
            {t('profile.bio', { name: fullName }, { defaultValue: FALLBACK_ABOUT })}
          </p>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.spaceBetween(3, 'vertical'),
            cm.accentCard({ tone: 'custom' }),
          )}
          style={{ ['--mol-accent' as string]: 'var(--color-accent)' }}
        >
          <h2
            className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}
            style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
          >
            {t('profile.verifications', {}, { defaultValue: 'Verifications' })}
          </h2>
          <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.textSize('sm'))}>
            <li className={cm.flex({ align: 'center', gap: 'sm' })}>
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}
                aria-hidden="true"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                verified
              </span>
              {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
            </li>
            {profile.oauthData?.phone && (
              <li className={cm.flex({ align: 'center', gap: 'sm' })}>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}
                  aria-hidden="true"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  verified
                </span>
                {t('form.phone', {}, { defaultValue: 'Phone' })}
              </li>
            )}
            {profile.is_superhost && (
              <li className={cm.flex({ align: 'center', gap: 'sm' })}>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}
                  aria-hidden="true"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  verified
                </span>
                {t('profile.verifIdentity', {}, { defaultValue: 'Government ID' })}
              </li>
            )}
          </ul>
        </section>
      </div>

      <section className={cm.cn(cm.sp('mt', 8))}>
        <h2
          className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 4))}
          style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
        >
          {t('profile.hostedListings', { name: fullName }, { defaultValue: "{{name}}'s listings" })}
        </h2>
        {listings.length === 0 ? (
          <p className={cm.textColor('on-surface-variant')}>
            {t('profile.noListings', {}, { defaultValue: 'No active listings yet.' })}
          </p>
        ) : (
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.gap(5),
            )}
          >
            {listings.map((l) => (
              <Link
                key={l.id}
                to={`/listings/${l.id}`}
                className={cm.cn(
                  'group',
                  cm.display('block'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('all'),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.aspectRatio([4, 3]),
                    cm.bgColor('surface-variant'),
                    cm.overflow('hidden'),
                  )}
                >
                  {l.thumbnail_url ? (
                    <img
                      src={l.thumbnail_url}
                      alt={l.title}
                      className={cm.cn(
                        cm.w('full'),
                        cm.h('full'),
                        cm.objectFit('cover'),
                        cm.transition('transform'),
                        cm.duration(500),
                        cm.when({ group: 'hover' }).scale(105),
                      )}
                    />
                  ) : null}
                </div>
                <div className={cm.sp('p', 5)}>
                  <h3
                    className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}
                    style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
                  >
                    {l.title}
                  </h3>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {l.city}, {l.country}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('mt', 2),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                    )}
                  >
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
                    {(l.rating || 0).toFixed(2)} · {l.review_count}{' '}
                    {t('profile.reviewsLabel', {}, { defaultValue: 'reviews' })}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.bgColor('surface'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.accentCard({ tone: 'primary' }),
      )}
    >
      <p className={cm.accentCardLabel({ tone: 'primary' })}>{label}</p>
      <p
        className={cm.cn(
          cm.textSize('3xl'),
          cm.fontWeight('extrabold'),
          cm.sp('mt', 1),
          cm.tabularNumbers,
        )}
      >
        {value}
      </p>
    </div>
  )
}
