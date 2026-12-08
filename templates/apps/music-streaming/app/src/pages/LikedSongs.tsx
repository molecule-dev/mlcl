import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { TrackTable } from '../components/TrackTable.js'
import { usePlayer } from '../lib/player.js'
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
  added_at: string
  play_count: number
}

const LIKED_GRADIENT = 'linear-gradient(135deg, #8b5cf6 0%, #be185d 50%, #f43f5e 100%)'

export function LikedSongs() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const player = usePlayer()
  const [tracks, setTracks] = useState<Track[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/tracks?liked=true')
      .then((res) => {
        if (cancelled) return
        const all = unwrapList<Track>(res)
        setTracks(all.filter((tr) => tr.liked))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('likedSongs.loadError', {}, { defaultValue: 'Failed to load liked songs.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const totalMinutes = useMemo(
    () => Math.round(tracks.reduce((sum, tr) => sum + tr.duration_seconds, 0) / 60),
    [tracks],
  )

  if (error)
    return <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.sp('p', 8),
          cm.when({ from: 'md' }).sp('p', 10),
          cm.shadow('2xl'),
          cm.shadowColor('rose-500', 20),
        )}
        style={{ background: LIKED_GRADIENT, minHeight: '260px' }}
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
              cm.cornerRadius('2xl'),
              cm.flexShrink(0),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.shadow('2xl'),
              cm.shadowColor('black', 30),
            )}
            style={{ background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(8px)' }}
            aria-hidden="true"
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 80 }),
                cm.when({ from: 'md' }).textSize({ px: 96 }),
                cm.textColor('white'),
              )}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              favorite
            </span>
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
              {t('likedSongs.eyebrow', {}, { defaultValue: 'Playlist' })}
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
              {t('likedSongs.heading', {}, { defaultValue: 'Liked Songs' })}
            </h1>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 80), cm.sp('mt', 2))}>
              {t(
                'likedSongs.subheading',
                { count: tracks.length, mins: totalMinutes },
                { defaultValue: '{{count}} liked tracks · {{mins}} minutes' },
              )}
            </p>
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
                  void player.playList(tracks, 0)
                }}
                disabled={tracks.length === 0}
                className={cm.cn(
                  cm.sp('px', 7),
                  cm.sp('py', 3),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface', 90),
                  cm.transition('colors'),
                  cm.shadow('lg'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  play_arrow
                </span>
                {t('likedSongs.playAll', {}, { defaultValue: 'Play all' })}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (tracks.length === 0) return
                  const startIdx = Math.floor(Math.random() * tracks.length)
                  if (!player.isShuffled) player.toggleShuffle()
                  void player.playList(tracks, startIdx)
                }}
                disabled={tracks.length === 0}
                className={cm.cn(
                  cm.sp('px', 7),
                  cm.sp('py', 3),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 30),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).bgColor('surface', 10),
                  cm.transition('colors'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  shuffle
                </span>
                {t('likedSongs.shuffle', {}, { defaultValue: 'Shuffle' })}
              </button>
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('likedSongs.loading', {}, { defaultValue: 'Loading liked songs…' })}
        </p>
      ) : (
        <TrackTable tracks={tracks} showAlbum showAdded />
      )}
    </div>
  )
}
