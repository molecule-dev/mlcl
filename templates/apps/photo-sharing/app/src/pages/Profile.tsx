import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AlbumCardGrid } from '../components/AlbumCardGrid.js'
import { PhotoMasonry } from '../components/PhotoMasonry.js'
import { ApiError, getProfile, type ProfileSummary } from '../lib/api.js'

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #c8872e 0%, #855615 100%)',
  'linear-gradient(135deg, #1e293b 0%, #0c4a6e 100%)',
  'linear-gradient(135deg, #0e7490 0%, #134e4a 100%)',
  'linear-gradient(135deg, #1c1917 0%, #44403c 100%)',
  'linear-gradient(135deg, #c2410c 0%, #7c2d12 100%)',
  'linear-gradient(135deg, #3a7ca5 0%, #1e3a52 100%)',
  'linear-gradient(135deg, #7c2d12 0%, #1c1917 100%)',
]

/**
 * Public photographer profile, backed by `GET /api/profiles/:handle`.
 *
 * Resolves `:handle` as either a username or a UUID. Renders a public-
 * safe view of the user (display name, bio, location), their public
 * portfolio (PhotoMasonry), and any public albums (AlbumCardGrid).
 *
 * The handler returns 404 (not 200 with an empty body) if the
 * photographer toggled `Public profile` off in Settings, so the page
 * shows a clean "no public profile" state without leaking that the
 * handle exists.
 */
export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { handle = '' } = useParams<{ handle: string }>()
  const [profile, setProfile] = useState<ProfileSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    setProfile(null)
    if (!handle) {
      setError(t('profile.notFound', {}, { defaultValue: 'Profile not found.' }))
      setLoading(false)
      return
    }
    getProfile(handle)
      .then((p) => {
        if (cancelled) return
        setProfile(p)
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        const detail =
          err instanceof ApiError
            ? err.status === 404
              ? t('profile.notFound', {}, { defaultValue: 'Profile not found.' })
              : `${err.status}: ${err.message}`
            : err instanceof Error
              ? err.message
              : String(err)
        setError(detail)
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [handle, t])

  const gradient = useMemo(() => {
    const seed = (profile?.id ?? handle ?? 'profile')
      .split('')
      .reduce((s, c) => s + c.charCodeAt(0), 0)
    return COVER_GRADIENTS[Math.abs(seed) % COVER_GRADIENTS.length]
  }, [profile?.id, handle])

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto)}>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.italic,
            cm.sp('py', 12),
            cm.textAlign('center'),
          )}
          data-testid="profile-loading"
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 8),
          cm.maxW('5xl'),
          cm.mxAuto,
          cm.spaceBetween(4, 'vertical'),
        )}
      >
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
          role="alert"
          data-testid="profile-error"
        >
          {error ?? t('profile.notFound', {}, { defaultValue: 'Profile not found.' })}
        </p>
        <Link
          to="/explore"
          className={cm.cn(
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('profile.backToExplore', {}, { defaultValue: 'Back to Explore' })}
        </Link>
      </div>
    )
  }

  const displayName =
    profile.name?.trim() ||
    profile.username ||
    profile.handle ||
    t('profile.fallbackName', {}, { defaultValue: 'photographer' })
  const initial = displayName.charAt(0).toUpperCase()
  const handleLabel = profile.username ?? profile.id.slice(0, 8)

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.spaceBetween(10, 'vertical'),
      )}
    >
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.sp('p', 8),
          cm.when({ from: 'md' }).sp('p', 12),
          cm.shadow('2xl'),
          cm.shadowColor('on-surface', 10),
        )}
        style={{ background: gradient, minHeight: '300px' }}
        data-testid="profile-hero"
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', 12),
            cm.offset('top', 12),
            cm.w(24),
            cm.h(24),
            cm.cornerRadius('full'),
            cm.bgColor('foreground', 10),
            cm.blur('2xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.alignItems('start'),
            cm.when({ from: 'md' }).alignItems('end'),
            cm.gap(6),
          )}
        >
          <div
            className={cm.cn(
              cm.w(32),
              cm.h(32),
              cm.when({ from: 'md' }).w(40),
              cm.when({ from: 'md' }).h(40),
              cm.cornerRadius('full'),
              cm.flexShrink(0),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.shadow('2xl'),
              cm.shadowColor('black', 30),
            )}
            style={{
              background: 'rgba(255,255,255,0.18)',
              backdropFilter: 'blur(8px)',
              fontFamily: 'Playfair Display, Georgia, serif',
            }}
            aria-hidden="true"
          >
            {initial}
          </div>
          <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 80),
              )}
            >
              {t('profile.publicProfile', {}, { defaultValue: 'Public photographer profile' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.when({ from: 'lg' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
                cm.sp('mt', 1),
              )}
              style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
              data-testid="profile-name"
            >
              {displayName}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontFamily('mono'),
                cm.textColor('white', 85),
                cm.sp('mt', 1),
              )}
              data-testid="profile-handle"
            >
              @{handleLabel}
              {profile.location ? ` · ${profile.location}` : ''}
            </p>
            {profile.bio && (
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.textColor('white', 85),
                  cm.lineHeight('relaxed'),
                  cm.sp('mt', 3),
                  cm.maxW('2xl'),
                )}
                data-testid="profile-bio"
              >
                {profile.bio}
              </p>
            )}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
                cm.sp('mt', 5),
                cm.textSize('sm'),
                cm.textColor('white', 90),
                cm.tabularNumbers,
              )}
              data-testid="profile-stats"
            >
              <span>
                <span className={cm.fontWeight('extrabold')}>{profile.photo_count}</span>{' '}
                {t('profile.photos', {}, { defaultValue: 'photographs' })}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className={cm.fontWeight('extrabold')}>{profile.album_count}</span>{' '}
                {t('profile.albums', {}, { defaultValue: 'albums' })}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className={cm.fontWeight('extrabold')}>
                  {profile.favorites_received.toLocaleString()}
                </span>{' '}
                {t('profile.hearted', {}, { defaultValue: 'hearts' })}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className={cm.fontWeight('extrabold')}>
                  {profile.views_received.toLocaleString()}
                </span>{' '}
                {t('profile.views', {}, { defaultValue: 'views' })}
              </span>
            </div>
            {profile.joined_at && (
              <p
                className={cm.cn(cm.textSize('xs'), cm.textColor('white', 70), cm.sp('mt', 3))}
                data-testid="profile-joined"
              >
                {t(
                  'profile.joinedAt',
                  { date: new Date(profile.joined_at).toLocaleDateString(), app: APP_NAME },
                  { defaultValue: 'on {{app}} since {{date}}' },
                )}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className={cm.spaceBetween(4, 'vertical')} data-testid="profile-portfolio-section">
        <h2
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
          style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
        >
          {t('profile.portfolioHeading', {}, { defaultValue: 'Portfolio' })}
        </h2>
        <PhotoMasonry
          photos={profile.photos}
          emptyMessage={t(
            'profile.portfolioEmpty',
            {},
            { defaultValue: 'No photographs published yet.' },
          )}
        />
      </section>

      {profile.albums.length > 0 && (
        <section className={cm.spaceBetween(4, 'vertical')} data-testid="profile-albums-section">
          <h2
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
          >
            {t('profile.albumsHeading', {}, { defaultValue: 'Albums' })}
          </h2>
          <AlbumCardGrid albums={profile.albums} />
        </section>
      )}
    </div>
  )
}
