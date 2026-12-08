import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type PlayerTrack, usePlayer } from '../lib/player.js'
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
}

interface Artist {
  id: string
  name: string
  followers: number
  cover_index: number
  monthly_listeners: number
}

interface Album {
  id: string
  title: string
  artist: string
  artist_id: string
  year: number
  cover_index: number
  track_count: number
}

interface Playlist {
  id: string
  title: string
  description: string
  cover_index: number
  track_count: number
}

const CATEGORIES = ['all', 'tracks', 'artists', 'albums', 'playlists'] as const
type Category = (typeof CATEGORIES)[number]

/** Compact listener counts: 940 → "940", 41_200 → "41.2K", 2_300_000 → "2.3M". */
function formatListenerCount(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '0'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  return String(Math.round(n))
}

export function Search() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const player = usePlayer()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category>('all')
  const [tracks, setTracks] = useState<Track[]>([])
  const [artists, setArtists] = useState<Artist[]>([])
  const [albums, setAlbums] = useState<Album[]>([])
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get('/api/tracks'),
      http.get('/api/artists'),
      http.get('/api/albums'),
      http.get('/api/playlists'),
    ])
      .then(([t, a, al, p]) => {
        if (cancelled) return
        setTracks(unwrapList<Track>(t))
        setArtists(unwrapList<Artist>(a))
        setAlbums(unwrapList<Album>(al))
        setPlaylists(unwrapList<Playlist>(p))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return {
      tracks: tracks.filter(
        (t) => !q || t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q),
      ),
      artists: artists.filter((a) => !q || a.name.toLowerCase().includes(q)),
      albums: albums.filter(
        (a) => !q || a.title.toLowerCase().includes(q) || a.artist.toLowerCase().includes(q),
      ),
      playlists: playlists.filter((p) => !q || p.title.toLowerCase().includes(q)),
    }
  }, [query, tracks, artists, albums, playlists])

  const showTracks = category === 'all' || category === 'tracks'
  const showArtists = category === 'all' || category === 'artists'
  const showAlbums = category === 'all' || category === 'albums'
  const showPlaylists = category === 'all' || category === 'playlists'

  const toPlayerTrack = (t: Track): PlayerTrack => ({
    id: t.id,
    title: t.title,
    artist: t.artist,
    artist_id: t.artist_id,
    album: t.album,
    album_id: t.album_id,
    duration_seconds: t.duration_seconds,
    cover_index: t.cover_index,
    liked: t.liked,
  })

  // Playing from search queues the rest of the matching tracks after it.
  const playFromSearch = (track: Track): void => {
    void player.play(track, filtered.tracks.filter((x) => x.id !== track.id).map(toPlayerTrack))
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('6xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
          {t('common.search', {}, { defaultValue: 'Search' })}
        </h1>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t(
            'search.placeholder',
            {},
            { defaultValue: 'Songs, artists, albums, playlists…' },
          )}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('base'),
            cm.w('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.cornerRadius('md'),
          )}
        />
        <nav
          aria-label={t('search.filterLabel', {}, { defaultValue: 'Filter results by category' })}
          className={cm.flex({ gap: 'xs', align: 'center' })}
        >
          {CATEGORIES.map((c) => {
            const active = category === c
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('full'),
                  active
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.bgColor('surface'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.textColor('on-surface-variant'),
                      ),
                )}
                aria-pressed={active}
              >
                {t(
                  `search.category.${c}`,
                  {},
                  { defaultValue: c.charAt(0).toUpperCase() + c.slice(1) },
                )}
              </button>
            )
          })}
        </nav>
      </header>

      {loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('search.loading', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : (
        <div className={cm.cn(cm.spaceBetween(8, 'vertical'))}>
          {(!showTracks || filtered.tracks.length === 0) &&
            (!showArtists || filtered.artists.length === 0) &&
            (!showAlbums || filtered.albums.length === 0) &&
            (!showPlaylists || filtered.playlists.length === 0) && (
              <p
                className={cm.cn(
                  cm.sp('py', 16),
                  cm.textCenter,
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('search.noResults', {}, { defaultValue: 'No results' })}
              </p>
            )}
          {showTracks && filtered.tracks.length > 0 && (
            <ResultSection
              title={t(
                'search.tracksHeading',
                { count: filtered.tracks.length },
                { defaultValue: 'Tracks ({{count}})' },
              )}
            >
              <ul className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
                {filtered.tracks.slice(0, 8).map((tr) => (
                  <li
                    key={tr.id}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.flex({ align: 'center', gap: 'md' }),
                      cm.cornerRadius('default'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.h(10),
                        cm.w(10),
                        cm.cornerRadius('default'),
                        cm.flexShrink(0),
                      )}
                      style={{ background: `var(--color-cover-${tr.cover_index})` }}
                      aria-hidden="true"
                    />
                    <div className={cm.cn(cm.flex1, cm.minW(0))}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                          cm.textTruncate,
                        )}
                      >
                        {tr.title}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        {tr.artist}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-mol-id="search-play-track"
                      onClick={() => playFromSearch(tr)}
                      aria-label={t(
                        'search.playAria',
                        { title: tr.title },
                        { defaultValue: 'Play {{title}}' },
                      )}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.roundedFull,
                        cm.shrink0,
                        cm.h(10),
                        cm.w(10),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                        cm.transition('colors'),
                      )}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        play_arrow
                      </span>
                    </button>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.flexShrink(0),
                        cm.fontFamily('mono'),
                      )}
                    >
                      {Math.floor(tr.duration_seconds / 60)}:
                      {(tr.duration_seconds % 60).toString().padStart(2, '0')}
                    </span>
                  </li>
                ))}
              </ul>
            </ResultSection>
          )}

          {showArtists && filtered.artists.length > 0 && (
            <ResultSection
              title={t(
                'search.artistsHeading',
                { count: filtered.artists.length },
                { defaultValue: 'Artists ({{count}})' },
              )}
            >
              <ul className={cm.grid({ cols: 4, gap: 'md' })}>
                {filtered.artists.map((a) => (
                  <li key={a.id}>
                    <Link
                      to={`/artists/${a.id}`}
                      className={cm.cn(
                        cm.card(),
                        cm.sp('p', 4),
                        cm.display('block'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                        cm.textAlign('center'),
                      )}
                    >
                      <div
                        className={cm.cn(cm.mxAuto, cm.cornerRadius('full'))}
                        style={{
                          width: '120px',
                          height: '120px',
                          background: `var(--color-cover-${a.cover_index})`,
                        }}
                        aria-hidden="true"
                      />
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.sp('mt', 2),
                          cm.textTruncate,
                        )}
                      >
                        {a.name}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t(
                          'search.monthlyListeners',
                          { count: formatListenerCount(a.monthly_listeners) },
                          { defaultValue: '{{count}} monthly listeners' },
                        )}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </ResultSection>
          )}

          {showAlbums && filtered.albums.length > 0 && (
            <ResultSection
              title={t(
                'search.albumsHeading',
                { count: filtered.albums.length },
                { defaultValue: 'Albums ({{count}})' },
              )}
            >
              <ul className={cm.grid({ cols: 5, gap: 'md' })}>
                {filtered.albums.map((a) => (
                  <li key={a.id}>
                    <Link
                      to={`/albums/${a.id}`}
                      className={cm.cn(
                        cm.card(),
                        cm.sp('p', 4),
                        cm.display('block'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                        cm.spaceBetween(2, 'vertical'),
                      )}
                    >
                      <div
                        className={cm.cn(cm.aspectRatio('square'), cm.cornerRadius('md'))}
                        style={{ background: `var(--color-cover-${a.cover_index})` }}
                        aria-hidden="true"
                      />
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textTruncate,
                        )}
                      >
                        {a.title}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        {a.artist} · {a.year}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </ResultSection>
          )}

          {showPlaylists && filtered.playlists.length > 0 && (
            <ResultSection
              title={t(
                'search.playlistsHeading',
                { count: filtered.playlists.length },
                { defaultValue: 'Playlists ({{count}})' },
              )}
            >
              <ul className={cm.grid({ cols: 5, gap: 'md' })}>
                {filtered.playlists.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/playlists/${p.id}`}
                      className={cm.cn(
                        cm.card(),
                        cm.sp('p', 4),
                        cm.display('block'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                        cm.spaceBetween(2, 'vertical'),
                      )}
                    >
                      <div
                        className={cm.cn(cm.aspectRatio('square'), cm.cornerRadius('md'))}
                        style={{ background: `var(--color-cover-${p.cover_index})` }}
                        aria-hidden="true"
                      />
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textTruncate,
                        )}
                      >
                        {p.title}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.lineClamp(2),
                        )}
                      >
                        {p.description}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </ResultSection>
          )}
        </div>
      )}
    </div>
  )
}

function ResultSection({ title, children }: { title: string; children: React.ReactNode }) {
  const cm = getClassMap()
  return (
    <section>
      <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 3))}>{title}</h2>
      {children}
    </section>
  )
}
