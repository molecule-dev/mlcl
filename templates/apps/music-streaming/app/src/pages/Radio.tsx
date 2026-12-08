import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type PlayerTrack, usePlayer } from '../lib/player.js'
import { unwrapList } from '../lib/unwrap.js'

interface Artist {
  id: string
  name: string
  bio: string
  cover_index?: number
  monthly_listeners: number
  genres?: string[]
}

interface GenreStation {
  key: string
  label: string
  description: string
  cover_index: number
  bpm: string
}

const GENRE_STATIONS: GenreStation[] = [
  {
    key: 'indie',
    label: 'Indie & Dream Pop',
    description: 'Reverb-soaked guitars + autobiographical lyrics.',
    cover_index: 4,
    bpm: '92–116 BPM',
  },
  {
    key: 'electro',
    label: 'Electronic Sunrise',
    description: 'Sunrise-set techno into Afrohouse, daybreak loops.',
    cover_index: 6,
    bpm: '120–128 BPM',
  },
  {
    key: 'lofi',
    label: 'Late Night Lo-Fi',
    description: 'Crackle, hush, and tape saturation for the slow hours.',
    cover_index: 3,
    bpm: '70–88 BPM',
  },
  {
    key: 'classic',
    label: 'Old Bones',
    description: 'Six decades of folk, blues, and Americana.',
    cover_index: 5,
    bpm: '80–110 BPM',
  },
  {
    key: 'workout',
    label: 'Workout Power',
    description: 'Heavy hip-hop and electronic for the gym.',
    cover_index: 2,
    bpm: '140–180 BPM',
  },
  {
    key: 'jazz',
    label: 'Velvet Hour Jazz',
    description: 'Smooth jazz, neo-soul, bossa nova for the table.',
    cover_index: 1,
    bpm: '78–104 BPM',
  },
]

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #10b981 0%, #059669 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
  'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
  'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
  'linear-gradient(135deg, #1e1b4b 0%, #c026d3 100%)',
]

export function Radio() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const player = usePlayer()
  const [artists, setArtists] = useState<Artist[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // A station is an endless shuffled mix seeded from the catalogue —
  // fetch the tracks on first play, then hand them to the shared player.
  const handlePlayStation = async (stationKey: string) => {
    const res = await http.get('/api/tracks').catch(() => null)
    if (!res) return
    const tracks = unwrapList<PlayerTrack>(res)
    if (tracks.length === 0) return
    // Deterministic-ish per-station rotation: offset by the station index
    // so different stations don't all start on the same track.
    const offset = GENRE_STATIONS.findIndex((g) => g.key === stationKey)
    const rotated = [...tracks.slice(offset), ...tracks.slice(0, offset)]
    const shuffled = rotated
      .map((trk) => ({ trk, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort)
      .map(({ trk }) => trk)
    if (!player.isShuffled) player.toggleShuffle()
    await player.playList(shuffled, 0)
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/artists')
      .then((res) => {
        if (!cancelled) setArtists(unwrapList<Artist>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('radio.loadError', {}, { defaultValue: 'Failed to load radio.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  if (error)
    return <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.spaceBetween(12, 'vertical'),
      )}
    >
      <header className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('radio.eyebrow', {}, { defaultValue: 'Always-on stations' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 1.05 }),
          )}
        >
          {t('radio.heading', {}, { defaultValue: 'Radio that keeps going' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}
        >
          {t(
            'radio.subheading',
            {},
            {
              defaultValue:
                'Genre stations refreshed daily plus an artist-seeded radio for everyone you follow.',
            },
          )}
        </p>
      </header>

      <section className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('radio.genreHeading', {}, { defaultValue: 'Genre stations' })}
        </h2>
        <div
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          {GENRE_STATIONS.map((g) => {
            const gradient = COVER_GRADIENTS[g.cover_index % COVER_GRADIENTS.length]
            return (
              <article
                key={g.key}
                className={cm.cn(
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.cornerRadius('2xl'),
                  cm.textColor('white'),
                  cm.sp('p', 5),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).shadow('2xl'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                )}
                style={{ background: gradient, minHeight: '180px' }}
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('right', -10),
                    cm.offset('bottom', -10),
                    cm.w(40),
                    cm.h(40),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 10),
                    cm.blur('2xl'),
                  )}
                  aria-hidden="true"
                />
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.zIndex(10),
                    cm.h('full'),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.justifyContent('between'),
                    cm.gap(4),
                  )}
                >
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('white', 70),
                      )}
                    >
                      {t('radio.station', {}, { defaultValue: 'Station' })}
                    </p>
                    <h3
                      className={cm.cn(
                        cm.textSize('xl'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                        cm.sp('mt', 1),
                      )}
                    >
                      {t(`radio.station.${g.key}.label`, {}, { defaultValue: g.label })}
                    </h3>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('white', 80),
                        cm.lineHeight('relaxed'),
                        cm.sp('mt', 1),
                        cm.lineClamp(2),
                      )}
                    >
                      {t(`radio.station.${g.key}.description`, {}, { defaultValue: g.description })}
                    </p>
                  </div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontFamily('mono'),
                        cm.tabularNumbers,
                        cm.textColor('white', 70),
                      )}
                    >
                      {g.bpm}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void handlePlayStation(g.key)
                      }}
                      className={cm.cn(
                        cm.w(11),
                        cm.h(11),
                        cm.cornerRadius('full'),
                        cm.bgColor('surface'),
                        cm.textColor('on-surface'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.shadow('lg'),
                        cm.when({ on: 'hover' }).scale(105),
                        cm.transition('transform'),
                      )}
                      aria-label={t(
                        'radio.playStationAria',
                        { station: g.label },
                        { defaultValue: 'Play {{station}} station' },
                      )}
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}>
                        play_arrow
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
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
          {t('radio.artistHeading', {}, { defaultValue: 'Artist radio' })}
        </h2>
        {loading ? (
          <p
            className={cm.cn(cm.sp('py', 8), cm.textColor('on-surface-variant'), cm.textSize('sm'))}
          >
            {t('radio.loading', {}, { defaultValue: 'Loading artists…' })}
          </p>
        ) : (
          <ul
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(2),
              cm.when({ from: 'sm' }).gridColumns(3),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {artists.map((a) => {
              const gradient = COVER_GRADIENTS[(a.cover_index ?? 1) % COVER_GRADIENTS.length]
              return (
                <li key={a.id}>
                  <Link
                    to={`/artists/${a.id}`}
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(3),
                      cm.sp('p', 3),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('surface-container-lowest'),
                      cm.when({ on: 'hover' }).shadow('lg'),
                      cm.transition('all'),
                      cm.when({ on: 'hover' }).translateY(-0.5),
                      'group',
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.w(14),
                        cm.h(14),
                        cm.cornerRadius('full'),
                        cm.flexShrink(0),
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
                          cm.textSize({ px: 24 }),
                          cm.textColor('white', 70),
                          cm.when({ group: 'hover' }).scale(110),
                          cm.transition('transform'),
                        )}
                      >
                        radio
                      </span>
                    </div>
                    <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                      <p
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t('radio.artistRadioLabel', {}, { defaultValue: 'Artist radio' })}
                      </p>
                      <p
                        className={cm.cn(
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
                      {a.genres && a.genres.length > 0 && (
                        <p
                          className={cm.cn(
                            cm.textSize({ px: 11 }),
                            cm.textColor('on-surface-variant'),
                            cm.textTruncate,
                          )}
                        >
                          {a.genres.slice(0, 2).join(' · ')}
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
