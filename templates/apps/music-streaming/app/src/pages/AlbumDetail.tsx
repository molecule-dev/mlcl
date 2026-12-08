import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type PlayerTrack, usePlayer } from '../lib/player.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Album {
  id: string
  title: string
  artist: string
  artist_id: string
  year: number
  cover_index: number
  track_count: number
  duration_minutes: number
  label: string
  description: string
}

interface Track {
  id: string
  title: string
  artist?: string
  artist_id?: string
  cover_index?: number
  duration_seconds: number
  album_id: string
  audio_url?: string | null
}

export function AlbumDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const player = usePlayer()
  const { id = '' } = useParams<{ id: string }>()
  const [album, setAlbum] = useState<Album | null>(null)
  const [tracks, setTracks] = useState<Track[]>([])
  const [moreByArtist, setMoreByArtist] = useState<Album[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get(`/api/albums/${id}`),
      http.get(`/api/tracks?album_id=${id}`),
      http.get('/api/albums'),
    ])
      .then(([a, ts, all]) => {
        if (cancelled) return
        const current = unwrapSingle<Album>(a)
        setAlbum(current)
        setTracks(unwrapList<Track>(ts))
        // "More by <artist>" — other albums from the same artist (design's
        // More-by section). Empty for single-album artists.
        setMoreByArtist(
          current
            ? unwrapList<Album>(all).filter(
                (al) => al.artist_id === current.artist_id && al.id !== current.id,
              )
            : [],
        )
      })
      .catch(() => {
        if (!cancelled)
          setError(t('albumDetail.loadError', {}, { defaultValue: 'Failed to load album.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  if (error)
    return <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
  if (loading)
    return (
      <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </p>
    )
  if (!album)
    return (
      <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('albumDetail.notFound', {}, { defaultValue: 'Album not found.' })}
      </p>
    )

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
      <header
        className={cm.cn(
          cm.flex({ align: 'end', gap: 'md' }),
          cm.sp('p', 6),
          cm.cornerRadius('lg'),
        )}
        style={{
          background: `var(--color-cover-${album.cover_index})`,
          color: 'white',
          minHeight: '240px',
        }}
      >
        <div
          className={cm.cn(
            cm.h(40),
            cm.w(40),
            cm.cornerRadius('default'),
            cm.shadow('2xl'),
            cm.flexShrink(0),
          )}
          style={{ background: `var(--color-cover-${album.cover_index})` }}
          aria-hidden="true"
        />
        <div className={cm.flex1}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
          >
            {t('albumDetail.label', {}, { defaultValue: 'Album' })}
          </p>
          <h1 className={cm.cn(cm.textSize('5xl'), cm.fontWeight('bold'), cm.sp('mt', 1))}>
            {album.title}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2))} style={{ opacity: 0.9 }}>
            <Link to={`/artists/${album.artist_id}`} className={cm.textDecoration('underline')}>
              {album.artist}
            </Link>{' '}
            ·{' '}
            {t(
              'albumDetail.meta',
              { year: album.year, count: album.track_count, mins: album.duration_minutes },
              { defaultValue: '{{year}} · {{count}} tracks · {{mins}} min' },
            )}
          </p>
        </div>
      </header>

      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}>
        {album.description}
      </p>

      <div className={cm.flex({ align: 'center', gap: 'md' })}>
        <button
          type="button"
          data-testid="album-play-all"
          onClick={() => {
            const playerTracks: PlayerTrack[] = tracks.map((tr) => ({
              id: tr.id,
              title: tr.title,
              artist: album.artist,
              artist_id: album.artist_id,
              album: album.title,
              album_id: album.id,
              duration_seconds: tr.duration_seconds,
              cover_index: tr.cover_index ?? album.cover_index,
              audio_url: tr.audio_url ?? null,
            }))
            void player.playList(playerTracks, 0)
          }}
          disabled={tracks.length === 0}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            play_arrow
          </span>
          {t('albumDetail.playLabel', {}, { defaultValue: 'Play album' })}
        </button>
      </div>

      <ul className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
        {tracks.map((trk, i) => (
          <li
            key={trk.id}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.flex({ align: 'center', gap: 'md' }),
              cm.cornerRadius('default'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
            )}
          >
            <button
              type="button"
              onClick={() => {
                const playerTracks: PlayerTrack[] = tracks.map((tr) => ({
                  id: tr.id,
                  title: tr.title,
                  artist: album.artist,
                  artist_id: album.artist_id,
                  album: album.title,
                  album_id: album.id,
                  duration_seconds: tr.duration_seconds,
                  cover_index: tr.cover_index ?? album.cover_index,
                  audio_url: tr.audio_url ?? null,
                }))
                void player.playList(playerTracks, i)
              }}
              aria-label={t(
                'albumDetail.playTrackAria',
                { title: trk.title },
                { defaultValue: 'Play {{title}}' },
              )}
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.w(6),
                cm.textAlign('right'),
                cm.flexShrink(0),
                cm.fontFamily('mono'),
              )}
            >
              {i + 1}
            </button>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.flex1,
                cm.textTruncate,
              )}
            >
              {trk.title}
            </p>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.flexShrink(0),
                cm.fontFamily('mono'),
              )}
            >
              {Math.floor(trk.duration_seconds / 60)}:
              {(trk.duration_seconds % 60).toString().padStart(2, '0')}
            </span>
          </li>
        ))}
      </ul>

      {moreByArtist.length > 0 ? (
        <section className={cm.stack(3)}>
          <h2
            className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t(
              'albumDetail.moreBy',
              { artist: album.artist },
              { defaultValue: 'More by {{artist}}' },
            )}
          </h2>
          <div
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(5),
            )}
          >
            {moreByArtist.map((al) => (
              <Link
                key={al.id}
                to={`/albums/${al.id}`}
                data-mol-id="album-more-card"
                className={cm.cn(cm.stack(2), 'group')}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.aspectRatio('square'),
                    cm.cornerRadius('default'),
                    cm.shadow('lg'),
                    cm.when({ group: 'hover' }).scale({ ratio: 1.03 }),
                    cm.transition('transform'),
                  )}
                  style={{ background: `var(--color-cover-${al.cover_index})` }}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('on-primary'),
                      cm.textSize('3xl'),
                    )}
                    aria-hidden="true"
                  >
                    album
                  </span>
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textTruncate)}>
                  {al.title}
                </span>
                <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'albumDetail.yearAlbum',
                    { year: al.year },
                    { defaultValue: '{{year}} · Album' },
                  )}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
        {t('albumDetail.label.label', {}, { defaultValue: 'Label:' })} {album.label}
      </p>
    </div>
  )
}
