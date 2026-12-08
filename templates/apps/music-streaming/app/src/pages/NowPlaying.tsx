import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { toggleLike } from '../lib/likes.js'
import { type PlayerTrack, usePlayer } from '../lib/player.js'
import { unwrapList } from '../lib/unwrap.js'

interface ApiTrack {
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
  audio_url?: string | null
}

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #10b981 0%, #047857 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #c2410c 100%)',
  'linear-gradient(135deg, #6366f1 0%, #4338ca 100%)',
  'linear-gradient(135deg, #ec4899 0%, #9d174d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0e7490 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #5b21b6 100%)',
  'linear-gradient(135deg, #1e1b4b 0%, #c026d3 100%)',
]

const SAMPLE_LYRICS = [
  'I drove out to the long shore',
  'And waited for the lights to dim',
  'You said you’d meet me by the door',
  'With nothing but the wind on you',
  'And every word, a careful thing',
  'Half a second from the truth',
  'I’ve learned to hold them like the rain',
  'And let them fall right through',
] as const

const BAR_COUNT = 64

function fmtElapsed(s: number): string {
  if (!Number.isFinite(s) || s < 0) return '0:00'
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

function toPlayerTrack(t: ApiTrack): PlayerTrack {
  return {
    id: t.id,
    title: t.title,
    artist: t.artist,
    artist_id: t.artist_id,
    album: t.album,
    album_id: t.album_id,
    duration_seconds: t.duration_seconds,
    cover_index: t.cover_index,
    audio_url: t.audio_url ?? null,
    liked: t.liked,
  }
}

export function NowPlaying() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const player = usePlayer()
  const [popular, setPopular] = useState<ApiTrack[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<'queue' | 'lyrics'>('queue')
  const [tick, setTick] = useState(0)
  const [likedOverride, setLikedOverride] = useState<boolean | undefined>(undefined)

  // Fall back to "popular tracks" so first-time visitors who haven't played
  // anything yet still see the player. The Up-next list reads from the
  // shared player queue when populated.
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/tracks')
      .then((res) => {
        if (!cancelled) setPopular(unwrapList<ApiTrack>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('nowPlaying.loadError', {}, { defaultValue: 'Failed to load player.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  // 600ms ticker drives the waveform animation only.
  useEffect(() => {
    const id = window.setInterval(() => setTick((v) => v + 1), 600)
    return () => window.clearInterval(id)
  }, [])

  const fallback = useMemo<ApiTrack | null>(() => {
    if (popular.length === 0) return null
    return [...popular].sort((a, b) => (b.play_count ?? 0) - (a.play_count ?? 0))[0]
  }, [popular])

  const current: PlayerTrack | null = player.current ?? (fallback ? toPlayerTrack(fallback) : null)
  const upNext: PlayerTrack[] =
    player.queue.length > 0
      ? player.queue
      : popular
          .filter((p) => p.id !== current?.id)
          .slice(0, 8)
          .map(toPlayerTrack)

  if (error)
    return <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
  if (loading || !current) {
    return (
      <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('nowPlaying.loading', {}, { defaultValue: 'Loading player…' })}
      </p>
    )
  }

  const totalDuration = player.duration > 0 ? player.duration : current.duration_seconds || 0
  const elapsed = player.position
  const progress = totalDuration > 0 ? Math.min(1, elapsed / totalDuration) : 0
  const gradient = COVER_GRADIENTS[current.cover_index % COVER_GRADIENTS.length]
  const activeBar = Math.floor(((tick % BAR_COUNT) + BAR_COUNT * progress) % BAR_COUNT)
  const liked = likedOverride ?? current.liked ?? false

  const handleLike = async () => {
    const newLiked = await toggleLike(http, current.id, liked)
    setLikedOverride(newLiked)
  }

  const handlePlayCurrent = () => {
    if (!player.current && fallback) {
      void player.play(toPlayerTrack(fallback), upNext)
    } else {
      void player.toggle()
    }
  }

  return (
    // `overflow-hidden` clips the decorative bleed orbs below (-right-24 /
    // -left-24): the shared ResponsiveAppShell scrolls the page at the BODY
    // level (the old shells' inner `overflow-y-auto` containers computed
    // overflow-x auto and hid them), so unclipped they widen the document by
    // exactly their 96px overhang at every breakpoint.
    <div
      className={cm.cn(
        cm.position('relative'),
        cm.minH('[calc(100vh-9rem)]'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0), cm.zIndex(-10))}
        style={{
          background: gradient,
          maskImage: 'linear-gradient(180deg, rgba(0,0,0,0.85) 0%, transparent 70%)',
          WebkitMaskImage: 'linear-gradient(180deg, rgba(0,0,0,0.85) 0%, transparent 70%)',
        }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('top', 12),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
          cm.zIndex(-10),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -24),
          cm.offset('top', 32),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('foreground', 20),
          cm.blur('3xl'),
          cm.zIndex(-10),
        )}
        aria-hidden="true"
      />

      <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 10), cm.maxW('7xl'), cm.mxAuto)}>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(10),
            cm.alignItems('start'),
          )}
        >
          {/* Left — large artwork */}
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(5),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.w('full'),
                cm.maxW('md'),
                cm.aspectRatio('square'),
                cm.cornerRadius({ rem: 2 }),
                cm.shadow('2xl'),
                cm.shadowColor('black', 40),
                cm.overflow('hidden'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              style={{ background: gradient }}
              aria-hidden="true"
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('white', 0),
                  cm.gradientVia('white', 5),
                  cm.gradientTo('black', 20),
                )}
              />
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 180 }),
                  cm.textColor('white', 80),
                  cm.position('relative'),
                  cm.zIndex(10),
                )}
              >
                graphic_eq
              </span>
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('bottom', 4),
                  cm.offset('right', 4),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                  cm.textColor('white'),
                )}
              >
                {t('nowPlaying.losslessLabel', {}, { defaultValue: 'Lossless' })}
              </div>
            </div>

            {/* Animated waveform — 64 bars */}
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('end'),
                cm.justifyContent('center'),
                cm.gap({ px: 2 }),
                cm.sp('mt', 8),
                cm.h(12),
                cm.w('full'),
                cm.maxW('md'),
              )}
              aria-hidden="true"
            >
              {Array.from({ length: BAR_COUNT }).map((_, i) => {
                const distance = Math.abs(i - activeBar)
                const intensity = Math.max(0.18, 1 - distance / 16)
                const height = `${20 + Math.sin((i + tick) * 0.6) * 30 + intensity * 30}%`
                const isActive = i / BAR_COUNT <= progress
                return (
                  <span
                    key={i}
                    className={cm.cn(
                      cm.w({ px: 3 }),
                      cm.cornerRadius('full'),
                      cm.transition('all'),
                    )}
                    style={{
                      height,
                      background: isActive ? 'currentColor' : 'rgba(255,255,255,0.18)',
                      color: isActive ? 'var(--color-primary)' : undefined,
                      opacity: isActive ? 0.4 + intensity * 0.6 : 0.4,
                    }}
                  />
                )
              })}
            </div>
          </div>

          {/* Right — metadata + controls + queue/lyrics tabs */}
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(7),
              cm.textColor('on-surface'),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(6),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('nowPlaying.eyebrow', {}, { defaultValue: 'Now playing · from your queue' })}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.when({ from: 'lg' }).textSize('6xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight({ ratio: 1.05 }),
                  cm.sp('mt', 3),
                )}
              >
                {current.title}
              </h1>
              {current.artist_id ? (
                <Link
                  to={`/artists/${current.artist_id}`}
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 2),
                    cm.display('inline-block'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.decorationThickness(2),
                    cm.underlineOffset(4),
                  )}
                >
                  {current.artist}
                </Link>
              ) : (
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 2),
                  )}
                >
                  {current.artist}
                </p>
              )}
              {current.album_id ? (
                <Link
                  to={`/albums/${current.album_id}`}
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 1),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('colors'),
                  )}
                >
                  {current.album}
                </Link>
              ) : null}
            </div>

            {/* Scrubber */}
            <div className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(3),
                  cm.textSize({ px: 11 }),
                  cm.fontFamily('mono'),
                  cm.tabularNumbers,
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span data-testid="now-playing-page-position">{fmtElapsed(elapsed)}</span>
                <button
                  disabled={totalDuration <= 0}
                  type="button"
                  className={cm.cn(
                    cm.flexFactor(1),
                    cm.h(1.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-high'),
                    cm.overflow('hidden'),
                    cm.cursor('pointer'),
                  )}
                  aria-label={t('nowPlaying.seekAria', {}, { defaultValue: 'Seek' })}
                  onClick={(e) => {
                    if (totalDuration <= 0) return
                    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
                    const ratio = (e.clientX - rect.left) / rect.width
                    player.seek(Math.max(0, Math.min(1, ratio)) * totalDuration)
                  }}
                >
                  <div
                    className={cm.cn(
                      cm.h('full'),
                      cm.bgColor('primary'),
                      cm.cornerRadius('full'),
                      cm.transition('all'),
                    )}
                    style={{ width: `${progress * 100}%` }}
                    aria-hidden="true"
                  />
                </button>
                <span>{fmtElapsed(totalDuration)}</span>
              </div>
            </div>

            {/* Controls */}
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
              )}
              aria-label={t('nowPlaying.controlsLabel', {}, { defaultValue: 'Player controls' })}
            >
              <button
                type="button"
                onClick={() => player.toggleShuffle()}
                aria-pressed={player.isShuffled}
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
                aria-label={t('nowPlaying.shuffleAria', {}, { defaultValue: 'Shuffle' })}
              >
                <span
                  className="material-symbols-outlined"
                  style={player.isShuffled ? { color: 'var(--color-primary)' } : undefined}
                >
                  shuffle
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void player.previous()
                }}
                className={cm.cn(
                  cm.w(12),
                  cm.h(12),
                  cm.cornerRadius('full'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
                aria-label={t('nowPlaying.previousAria', {}, { defaultValue: 'Previous track' })}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 32 }))}>
                  skip_previous
                </span>
              </button>
              <button
                type="button"
                data-testid="now-playing-page-toggle"
                onClick={handlePlayCurrent}
                className={cm.cn(
                  cm.w(16),
                  cm.h(16),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.shadow('xl'),
                  cm.shadowColor('primary', 30),
                  cm.when({ on: 'hover' }).scale(105),
                  cm.transition('transform'),
                )}
                aria-label={
                  player.isPlaying
                    ? t('common.pause', {}, { defaultValue: 'Pause' })
                    : t('common.play', {}, { defaultValue: 'Play' })
                }
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 36 }))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  {player.isPlaying ? 'pause' : 'play_arrow'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void player.next()
                }}
                className={cm.cn(
                  cm.w(12),
                  cm.h(12),
                  cm.cornerRadius('full'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
                aria-label={t('nowPlaying.nextAria', {}, { defaultValue: 'Next track' })}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 32 }))}>skip_next</span>
              </button>
              <button
                type="button"
                onClick={() => player.cycleRepeat()}
                aria-pressed={player.repeatMode !== 'off'}
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
                aria-label={t('nowPlaying.repeatAria', {}, { defaultValue: 'Repeat' })}
              >
                <span
                  className="material-symbols-outlined"
                  style={
                    player.repeatMode !== 'off' ? { color: 'var(--color-primary)' } : undefined
                  }
                >
                  {player.repeatMode === 'one' ? 'repeat_one' : 'repeat'}
                </span>
              </button>
            </div>

            {/* Action row — like, queue, devices, share */}
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.textColor('on-surface-variant'),
              )}
            >
              <button
                type="button"
                onClick={() => {
                  void handleLike()
                }}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                  liked
                    ? cm.cn(cm.textColor('error'), cm.borderColor('rose-500', undefined, 40))
                    : '',
                )}
                aria-pressed={liked}
                aria-label={t('nowPlaying.likeAria', {}, { defaultValue: 'Add to liked songs' })}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  style={liked ? { fontVariationSettings: "'FILL' 1" } : undefined}
                >
                  favorite
                </span>
                {liked
                  ? t('nowPlaying.likedLabel', {}, { defaultValue: 'Liked' })
                  : t('nowPlaying.likeLabel', {}, { defaultValue: 'Like' })}
              </button>
              <Link
                to="/queue"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                  queue_music
                </span>
                {t('nowPlaying.queueLabel', {}, { defaultValue: 'Queue' })}
              </Link>
              <button
                type="button"
                onClick={() => {
                  void player.enqueue(current.id)
                }}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                  playlist_add
                </span>
                {t('nowPlaying.addToQueueLabel', {}, { defaultValue: 'Queue this' })}
              </button>
            </div>

            {/* Tabs */}
            <div className={cm.cn(cm.bgColor('surface-container-lowest'), cm.cornerRadius('2xl'))}>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant'),
                )}
              >
                <button
                  type="button"
                  onClick={() => setTab('queue')}
                  aria-pressed={tab === 'queue'}
                  className={cm.cn(
                    cm.flexFactor(1),
                    cm.sp('py', 3),
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.transition('colors'),
                    tab === 'queue'
                      ? cm.cn(
                          cm.textColor('primary'),
                          cm.borderWidth(2, 'bottom'),
                          cm.borderColor('primary'),
                        )
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                >
                  {t(
                    'nowPlaying.tab.queue',
                    { count: upNext.length },
                    { defaultValue: 'Up next ({{count}})' },
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('lyrics')}
                  aria-pressed={tab === 'lyrics'}
                  className={cm.cn(
                    cm.flexFactor(1),
                    cm.sp('py', 3),
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.transition('colors'),
                    tab === 'lyrics'
                      ? cm.cn(
                          cm.textColor('primary'),
                          cm.borderWidth(2, 'bottom'),
                          cm.borderColor('primary'),
                        )
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                >
                  {t('nowPlaying.tab.lyrics', {}, { defaultValue: 'Lyrics' })}
                </button>
              </div>

              {tab === 'queue' ? (
                <ul
                  className={cm.cn(
                    cm.divider('y'),
                    cm.dividerColor('outline-variant', 40),
                    cm.maxH(96),
                    cm.overflow('auto', 'y'),
                  )}
                >
                  {upNext.map((trk, i) => {
                    const tg = COVER_GRADIENTS[trk.cover_index % COVER_GRADIENTS.length]
                    return (
                      <li
                        key={trk.id}
                        className={cm.cn(
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.gap(3),
                          cm.sp('px', 4),
                          cm.sp('py', 2.5),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                          cm.transition('colors'),
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            void player.play(trk, upNext.slice(i + 1))
                          }}
                          aria-label={t(
                            'nowPlaying.playTrackAria',
                            { title: trk.title },
                            { defaultValue: 'Play {{title}}' },
                          )}
                          className={cm.cn(
                            cm.w(6),
                            cm.textAlign('right'),
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.fontFamily('mono'),
                            cm.tabularNumbers,
                            cm.flexShrink(0),
                          )}
                        >
                          {i + 1}
                        </button>
                        <div
                          className={cm.cn(
                            cm.w(9),
                            cm.h(9),
                            cm.cornerRadius('md'),
                            cm.flexShrink(0),
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.justifyContent('center'),
                          )}
                          style={{ background: tg }}
                          aria-hidden="true"
                        >
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize({ px: 16 }),
                              cm.textColor('white', 60),
                            )}
                          >
                            music_note
                          </span>
                        </div>
                        <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                          <p
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.fontWeight('semibold'),
                              cm.textTruncate,
                              cm.textColor('on-surface'),
                            )}
                          >
                            {trk.title}
                          </p>
                          <p
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.textColor('on-surface-variant'),
                              cm.textTruncate,
                            )}
                          >
                            {trk.artist}
                          </p>
                        </div>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.fontFamily('mono'),
                            cm.tabularNumbers,
                            cm.flexShrink(0),
                          )}
                        >
                          {fmtElapsed(trk.duration_seconds)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <div
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 5),
                    cm.maxH(96),
                    cm.overflow('auto', 'y'),
                    cm.spaceBetween(2, 'vertical'),
                    cm.fontFamily('headline'),
                    cm.textSize('lg'),
                    cm.lineHeight('snug'),
                  )}
                >
                  {SAMPLE_LYRICS.map((line, i) => (
                    <p
                      key={i}
                      className={cm.cn(
                        cm.transition('colors'),
                        i === Math.floor(progress * SAMPLE_LYRICS.length)
                          ? cm.cn(cm.textColor('on-surface'), cm.fontWeight('bold'))
                          : cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(`nowPlaying.lyrics.${i}`, {}, { defaultValue: line })}
                    </p>
                  ))}
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.sp('pt', 3),
                    )}
                  >
                    {t(
                      'nowPlaying.lyricsCredit',
                      {},
                      { defaultValue: 'Sample lyric · synced when available' },
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
