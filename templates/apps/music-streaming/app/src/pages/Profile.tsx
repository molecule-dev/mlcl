import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PlaylistGrid } from '../components/PlaylistGrid.js'
import { TrackTable } from '../components/TrackTable.js'
import { unwrapList } from '../lib/unwrap.js'

interface Track {
  id: string
  title: string
  artist: string
  artist_id: string
  album: string
  album_id: string
  duration_seconds: number
  cover_index: number
  liked: boolean
  play_count: number
}

interface Playlist {
  id: string
  title: string
  description: string
  cover_index: number
  track_count: number
  duration_minutes: number
  category: string
  created_by: string
  is_public: boolean
}

interface Artist {
  id: string
  name: string
  cover_index: number
  monthly_listeners: number
  followers: number
  followed: boolean
  genres: string[]
}

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #10b981 0%, #059669 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
  'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
  'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
]

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<{ name?: string | null }>()
  const { handle = 'me' } = useParams<{ handle: string }>()
  const [tracks, setTracks] = useState<Track[]>([])
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [artists, setArtists] = useState<Artist[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get('/api/tracks'),
      http.get('/api/playlists?user=me'),
      http.get('/api/artists'),
    ])
      .then(([tr, pl, ar]) => {
        if (cancelled) return
        setTracks(unwrapList<Track>(tr))
        setPlaylists(unwrapList<Playlist>(pl))
        setArtists(unwrapList<Artist>(ar))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('nav.failedToLoadProfile', {}, { defaultValue: 'Failed to load profile.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const topTracks = useMemo(
    () => [...tracks].sort((a, b) => b.play_count - a.play_count).slice(0, 5),
    [tracks],
  )
  const publicPlaylists = useMemo(
    () => playlists.filter((p) => p.is_public).slice(0, 4),
    [playlists],
  )
  const followedArtists = useMemo(() => artists.filter((a) => a.followed).slice(0, 6), [artists])

  const handleShare = async () => {
    if (await copyTextWithFallback(window.location.href)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    }
  }

  if (error)
    return <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
  if (loading)
    return (
      <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('nav.loadingProfile', {}, { defaultValue: 'Loading profile…' })}
      </p>
    )

  const displayName =
    handle === 'me' ? user?.name || t('profile.you', {}, { defaultValue: 'You' }) : handle
  const handleLabel = `@${handle}`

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
      {/* Profile hero */}
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.sp('p', 8),
          cm.when({ from: 'md' }).sp('p', 10),
          cm.shadow('2xl'),
          cm.shadowColor('on-surface', 10),
        )}
        style={{
          background: 'linear-gradient(135deg, #4c1d95 0%, #6d28d9 50%, #be185d 100%)',
          minHeight: '260px',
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
            style={{ background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(8px)' }}
            aria-hidden="true"
          >
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {t('profile.publicProfile', {}, { defaultValue: 'Public profile' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.when({ from: 'lg' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mt', 1),
                cm.lineHeight({ ratio: 1.05 }),
              )}
            >
              {displayName}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('white', 80),
                cm.fontFamily('mono'),
                cm.sp('mt', 1),
              )}
            >
              {handleLabel}
            </p>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(5),
                cm.sp('mt', 4),
                cm.textSize('sm'),
                cm.textColor('white', 90),
              )}
            >
              <span>
                <span className={cm.cn(cm.fontWeight('extrabold'), cm.tabularNumbers)}>
                  {followedArtists.length}
                </span>{' '}
                {t('profile.artistsFollowed', {}, { defaultValue: 'artists followed' })}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className={cm.cn(cm.fontWeight('extrabold'), cm.tabularNumbers)}>
                  {publicPlaylists.length}
                </span>{' '}
                {t('profile.publicPlaylists', {}, { defaultValue: 'public playlists' })}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.sp('mt', 5),
              )}
            >
              <button
                type="button"
                onClick={() => {
                  void handleShare()
                }}
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 30),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).bgColor('surface', 10),
                  cm.transition('colors'),
                )}
              >
                {copied
                  ? t('profile.linkCopied', {}, { defaultValue: 'Link copied' })
                  : t('common.share', {}, { defaultValue: 'Share' })}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('profile.topTracksHeading', {}, { defaultValue: 'Top tracks this month' })}
        </h2>
        <TrackTable tracks={topTracks} showAlbum showLiked={false} />
      </section>

      {publicPlaylists.length > 0 && (
        <section className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('profile.publicPlaylistsHeading', {}, { defaultValue: 'Public playlists' })}
          </h2>
          <PlaylistGrid playlists={publicPlaylists} />
        </section>
      )}

      {followedArtists.length > 0 && (
        <section className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('common.following', {}, { defaultValue: 'Following' })}
          </h2>
          <ul
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(2),
              cm.when({ from: 'sm' }).gridColumns(3),
              cm.when({ from: 'lg' }).gridColumns(6),
            )}
          >
            {followedArtists.map((a) => {
              const gradient = COVER_GRADIENTS[a.cover_index % COVER_GRADIENTS.length]
              return (
                <li key={a.id}>
                  <Link
                    to={`/artists/${a.id}`}
                    className={cm.cn(
                      cm.display('block'),
                      cm.bgColor('surface-container-lowest'),
                      cm.cornerRadius('2xl'),
                      cm.sp('p', 4),
                      cm.textAlign('center'),
                      cm.when({ on: 'hover' }).shadow('lg'),
                      cm.transition('all'),
                      cm.when({ on: 'hover' }).translateY(-0.5),
                      'group',
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.w(20),
                        cm.h(20),
                        cm.sp('mx', 'auto'),
                        cm.cornerRadius('full'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                      )}
                      style={{ background: gradient }}
                      aria-hidden="true"
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize({ px: 28 }),
                          cm.textColor('white', 80),
                          cm.when({ group: 'hover' }).scale(110),
                          cm.transition('transform'),
                        )}
                      >
                        person
                      </span>
                    </div>
                    <p
                      className={cm.cn(
                        cm.sp('mt', 3),
                        cm.textSize('sm'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                        cm.textTruncate,
                        cm.when({ group: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      {a.name}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 11 }),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {(a.monthly_listeners / 1_000_000).toFixed(1)}M{' '}
                      {t('profile.monthlyListenersShort', {}, { defaultValue: 'monthly' })}
                    </p>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
