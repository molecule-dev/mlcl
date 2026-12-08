import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { PhotoEditorLayout } from '../components/PhotoEditorLayout.js'
import { PhotoTile } from '../components/PhotoTile.js'
import {
  albumToSampleAlbum,
  type ApiAlbum,
  type ApiImage,
  imageToSamplePhoto,
} from '../lib/image-adapter.js'

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
  'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)',
  'linear-gradient(135deg, #1e1e36 0%, #312e81 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
]

interface BillingStatus {
  name: string
  planKey: string
  isFree: boolean
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<UserProfile>()
  const http = useHttpClient()
  const [images, setImages] = useState<ApiImage[]>([])
  const [albums, setAlbums] = useState<ApiAlbum[]>([])
  const [billing, setBilling] = useState<BillingStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const displayName = user?.name ?? user?.email?.split('@')[0] ?? `${APP_NAME} Photographer`
  const handle = user?.email?.split('@')[0] ?? 'lustra'

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get<ApiImage[]>('/images'),
      http.get<ApiAlbum[]>('/albums'),
      http.get<BillingStatus>('/billing/status'),
    ])
      .then(([imgRes, albRes, billRes]) => {
        if (cancelled) return
        setImages(Array.isArray(imgRes.data) ? imgRes.data : [])
        setAlbums(Array.isArray(albRes.data) ? albRes.data : [])
        setBilling(billRes.data)
        setLoadError(null)
      })
      .catch((err: Error) => {
        if (cancelled) return
        setLoadError(err.message ?? 'Could not load profile.')
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const samplePhotos = useMemo(() => images.map(imageToSamplePhoto), [images])
  const sampleAlbums = useMemo(
    () => albums.map((alb) => albumToSampleAlbum(alb, images)),
    [albums, images],
  )
  const featured = samplePhotos.slice(0, 8)
  const totalEdits = images.filter(
    (img) => Array.isArray(img.edit_history) && img.edit_history.length > 0,
  ).length

  return (
    <PhotoEditorLayout
      title={t('nav.profile', {}, { defaultValue: 'Profile' })}
      breadcrumb={t('profile.breadcrumb', {}, { defaultValue: '// account › profile' })}
    >
      {/* Hero band */}
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.borderWidth(),
          cm.borderColor({ var: '--photo-border' }),
          cm.sp('mb', 8),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--photo-hero-from) 0%, var(--photo-hero-via) 40%, var(--photo-hero-to) 130%)',
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--photo-accent' }, 30),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -10),
            cm.offset('top', -10),
            cm.w(48),
            cm.h(48),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--photo-secondary' }, 20),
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
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(8),
            cm.sp('p', 8),
            cm.when({ from: 'lg' }).sp('p', 10),
            cm.alignItems('center'),
          )}
        >
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(3),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
              cm.when({ from: 'lg' }).alignItems('start'),
            )}
          >
            <div
              className={cm.cn(
                cm.w(32),
                cm.h(32),
                cm.cornerRadius('full'),
                cm.gradientDirection('br'),
                cm.gradientFrom({ var: '--photo-accent' }),
                cm.gradientVia({ var: '--photo-panel-text-highlight' }),
                cm.gradientTo({ var: '--photo-danger' }),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textColor('white'),
                cm.textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.shadow('xl'),
                cm.borderWidth(4),
                cm.borderColor('surface', undefined, 40),
              )}
              aria-hidden="true"
            >
              {displayName[0]?.toUpperCase() ?? 'L'}
            </div>
            <div
              className={cm.cn(
                cm.sp('mt', 3),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('foreground', 30),
                cm.backdropBlur(),
                cm.textColor('white'),
              )}
              data-mol-id="profile-plan-badge"
              data-plan-key={billing?.planKey ?? 'unknown'}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                verified
              </span>
              {billing
                ? t(
                    'profile.plan.named',
                    { name: billing.name },
                    { defaultValue: `${billing.name} photographer` },
                  )
                : t('profile.plan.loading', {}, { defaultValue: 'Loading plan…' })}
            </div>
          </div>
          <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(9))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 75),
              )}
              data-mol-id="profile-handle"
            >
              @{handle}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.textColor('white'),
                cm.sp('mt', 2),
                cm.lineHeight({ ratio: 1.02 }),
              )}
              data-mol-id="profile-display-name"
            >
              {displayName}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.when({ from: 'md' }).textSize('lg'),
                cm.textColor('white', 85),
                cm.lineHeight('relaxed'),
                cm.sp('mt', 4),
                cm.maxW('2xl'),
              )}
              data-mol-id="profile-email"
            >
              {user?.email ?? ''}
            </p>
            <div
              className={cm.cn(
                cm.sp('mt', 6),
                cm.display('grid'),
                cm.gridColumns(2),
                cm.when({ from: 'sm' }).gridColumns(4),
                cm.gap(3),
              )}
            >
              <ProfileStat
                statId="frames"
                value={String(samplePhotos.length)}
                labelKey="profile.stat.frames"
                defaultLabel="Frames"
              />
              <ProfileStat
                statId="albums"
                value={String(sampleAlbums.length)}
                labelKey="profile.stat.albums"
                defaultLabel="Albums"
              />
              <ProfileStat
                statId="edits"
                value={String(totalEdits)}
                labelKey="profile.stat.edits"
                defaultLabel="Polished"
              />
              <ProfileStat
                statId="plan"
                value={billing?.name ?? '—'}
                labelKey="profile.stat.plan"
                defaultLabel="Plan"
              />
            </div>
          </div>
        </div>
      </section>

      {loadError && (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.sp('p', 4),
            cm.sp('mb', 6),
            cm.textSize('sm'),
          )}
          style={{
            color: 'var(--mol-color-error)',
            border: '1px solid color-mix(in srgb, var(--mol-color-error) 40%, transparent)',
            backgroundColor: 'color-mix(in srgb, var(--mol-color-error) 15%, transparent)',
          }}
          data-mol-id="profile-load-error"
        >
          {loadError}
        </div>
      )}

      {/* Featured grid */}
      <section className={cm.cn(cm.sp('mb', 10))}>
        <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }), cm.sp('mb', 5))}>
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--photo-panel-text-accent' }),
              )}
            >
              {t('profile.gallery.eyebrow', {}, { defaultValue: '// public showcase' })}
            </p>
            <h3
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor({ var: '--photo-text' }),
                cm.sp('mt', 1),
              )}
            >
              {t('profile.gallery.title', {}, { defaultValue: 'Recent frames' })}
            </h3>
          </div>
          <Link
            to="/library"
            className={cm.cn(
              cm.display('inline-block'),
              cm.sp('px', 1),
              cm.sp('py', 2),
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--photo-panel-text-accent' }),
              cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
              cm.transition('colors'),
            )}
          >
            {t('profile.gallery.viewAll', {}, { defaultValue: 'See library →' })}
          </Link>
        </div>
        {loading ? (
          <div
            className={cm.cn(
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor({ var: '--photo-border' }),
              cm.bgColor({ var: '--photo-surface' }),
              cm.sp('p', 6),
              cm.textAlign('center'),
              cm.textSize('sm'),
              cm.italic,
              cm.textColor({ var: '--photo-text-muted' }),
            )}
            data-mol-id="profile-frames-loading"
          >
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </div>
        ) : featured.length === 0 ? (
          <div
            className={cm.cn(
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor({ var: '--photo-border' }),
              cm.bgColor({ var: '--photo-surface' }),
              cm.sp('p', 6),
              cm.textAlign('center'),
              cm.textSize('sm'),
              cm.italic,
              cm.textColor({ var: '--photo-text-muted' }),
            )}
            data-mol-id="profile-frames-empty"
          >
            {t(
              'profile.gallery.empty',
              {},
              { defaultValue: 'No frames yet — add one in the library.' },
            )}
          </div>
        ) : (
          <ul
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(3),
              cm.gridAutoTracks({ px: 180 }),
            )}
          >
            {featured.map((photo) => (
              <PhotoTile key={photo.id} photo={photo} />
            ))}
          </ul>
        )}
      </section>

      {/* Albums rail */}
      <section>
        <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }), cm.sp('mb', 5))}>
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--photo-panel-text-accent' }),
              )}
            >
              {t('profile.albums.eyebrow', {}, { defaultValue: '// curated stacks' })}
            </p>
            <h3
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor({ var: '--photo-text' }),
                cm.sp('mt', 1),
              )}
            >
              {t('profile.albums.title', {}, { defaultValue: 'Albums' })}
            </h3>
          </div>
        </div>
        {sampleAlbums.length === 0 ? (
          <div
            className={cm.cn(
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor({ var: '--photo-border' }),
              cm.bgColor({ var: '--photo-surface' }),
              cm.sp('p', 6),
              cm.textAlign('center'),
              cm.textSize('sm'),
              cm.italic,
              cm.textColor({ var: '--photo-text-muted' }),
            )}
            data-mol-id="profile-albums-empty"
          >
            {t('profile.albums.empty', {}, { defaultValue: 'No albums yet.' })}
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
              cm.gap(4),
            )}
          >
            {sampleAlbums.map((album) => (
              <Link
                key={album.id}
                to={`/album/${album.id}`}
                className={cm.cn(
                  'group',
                  cm.display('block'),
                  cm.bgColor({ var: '--photo-surface' }),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--photo-border' }),
                  cm.cornerRadius('2xl'),
                  cm.overflow('hidden'),
                  cm.when({ on: 'hover' }).borderColor({ var: '--photo-accent' }, undefined, 50),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                )}
              >
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.aspectRatio([16, 10]),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                  style={{
                    background: COVER_GRADIENTS[album.cover_index % COVER_GRADIENTS.length],
                  }}
                >
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.appStyle('photo-dot-grid-18'),
                      cm.opacity(50),
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 56 }),
                      cm.textColor('white', 85),
                      cm.when({ group: 'hover' }).scale(105),
                      cm.transition('transform'),
                    )}
                    aria-hidden="true"
                  >
                    photo_album
                  </span>
                </div>
                <div className={cm.cn(cm.sp('p', 4))}>
                  <h4
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('bold'),
                      cm.letterSpacing('tight'),
                      cm.textColor({ var: '--photo-text' }),
                      cm.lineClamp(1),
                      cm
                        .when({ group: 'hover' })
                        .textColor({ var: '--photo-panel-text-highlight' }),
                      cm.transition('colors'),
                    )}
                  >
                    {album.title}
                  </h4>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontFamily('mono'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor({ var: '--photo-text-muted' }),
                      cm.sp('mt', 2),
                    )}
                  >
                    {album.photo_count}{' '}
                    {t('profile.albums.framesUnit', {}, { defaultValue: 'frames' })}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </PhotoEditorLayout>
  )
}

interface ProfileStatProps {
  statId: string
  value: string
  labelKey: string
  defaultLabel: string
}

function ProfileStat({ statId, value, labelKey, defaultLabel }: ProfileStatProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.cornerRadius('xl'),
        cm.bgColor('surface', 10),
        cm.backdropBlur(),
        cm.borderWidth(),
        cm.borderColor('surface', undefined, 15),
        cm.sp('p', 3),
      )}
    >
      <p
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.letterSpacing('tight'),
          cm.textColor('white'),
        )}
        data-mol-id={`profile-stat-${statId}`}
      >
        {value}
      </p>
      <p
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontFamily('mono'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('white', 75),
          cm.sp('mt', 1),
        )}
      >
        {t(labelKey, {}, { defaultValue: defaultLabel })}
      </p>
    </div>
  )
}

export default Profile
