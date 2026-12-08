import { useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { toggleLike } from '../lib/likes.js'
import { type PlayerTrack, usePlayer } from '../lib/player.js'

interface Track {
  id: string
  title: string
  artist: string
  artist_id?: string
  album?: string
  album_id?: string
  duration_seconds: number
  cover_index: number
  liked?: boolean
  play_count?: number
  added_at?: string
  audio_url?: string | null
}

interface TrackTableProps {
  tracks: Track[]
  /** Show the album column. Defaults to true. */
  showAlbum?: boolean
  /** Show the date-added column. Defaults to false. */
  showAdded?: boolean
  /** Show liked-heart toggle. Defaults to true. */
  showLiked?: boolean
  /** Optional id of the currently-playing track — gets the now-playing accent. */
  nowPlayingId?: string
}

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #10b981 0%, #059669 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
  'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
  'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
  'linear-gradient(135deg, #1e1b4b 0%, #c026d3 100%)',
]

function fmtDuration(s: number): string {
  const m = Math.floor(s / 60)
  return `${m}:${(s % 60).toString().padStart(2, '0')}`
}

function fmtAddedAt(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function toPlayerTrack(t: Track): PlayerTrack {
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

/**
 * Editorial track table — uppercase 10px column headers, hover row
 * tint, optional now-playing accent (rose text + pulsing bars glyph
 * replacing the track number), inline play button on hover, liked
 * heart, and tabular monospaced duration.
 */
export function TrackTable({
  tracks,
  showAlbum = true,
  showAdded = false,
  showLiked = true,
  nowPlayingId,
}: TrackTableProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const player = usePlayer()
  const [likedOverride, setLikedOverride] = useState<Record<string, boolean>>({})

  const handlePlay = (idx: number) => {
    const playerTracks = tracks.map(toPlayerTrack)
    void player.playList(playerTracks, idx)
  }

  const handleLike = async (trk: Track) => {
    const currently = likedOverride[trk.id] ?? trk.liked ?? false
    const newLiked = await toggleLike(http, trk.id, currently)
    setLikedOverride((prev) => ({ ...prev, [trk.id]: newLiked }))
  }

  if (tracks.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.sp('py', 12),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t('trackTable.empty', {}, { defaultValue: 'No tracks here yet.' })}
      </p>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
      )}
    >
      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
          cm.alignItems('center'),
          cm.gap(4),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <span className={cm.cn(cm.w(8), cm.textAlign('right'), cm.flexShrink(0))}>#</span>
        <span className={cm.cn(cm.w(10), cm.flexShrink(0))} aria-hidden="true" />
        <span className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
          {t('form.title', {}, { defaultValue: 'Title' })}
        </span>
        {showAlbum && (
          <span
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'lg' }).display('block'),
              cm.w(48),
              cm.flexShrink(0),
              cm.textTruncate,
            )}
          >
            {t('trackTable.colAlbum', {}, { defaultValue: 'Album' })}
          </span>
        )}
        {showAdded && (
          <span
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'lg' }).display('block'),
              cm.w(32),
              cm.flexShrink(0),
            )}
          >
            {t('trackTable.colAdded', {}, { defaultValue: 'Date added' })}
          </span>
        )}
        {showLiked && <span className={cm.cn(cm.w(10), cm.flexShrink(0))} aria-hidden="true" />}
        <span className={cm.cn(cm.w(14), cm.flexShrink(0), cm.textAlign('right'))}>
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.verticalAlign('middle'))}
            aria-hidden="true"
          >
            schedule
          </span>
        </span>
      </div>

      <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 50))}>
        {tracks.map((trk, i) => {
          const gradient = COVER_GRADIENTS[trk.cover_index % COVER_GRADIENTS.length]
          const playerCurrentId = player.current?.id
          const isNowPlaying =
            (playerCurrentId && playerCurrentId === trk.id) || nowPlayingId === trk.id
          const liked = likedOverride[trk.id] ?? trk.liked ?? false
          return (
            <li
              key={trk.id}
              data-testid={`track-row-${trk.id}`}
              className={cm.cn(
                'group',
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(4),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
                isNowPlaying ? cm.bgColor('surface-container', 40) : '',
              )}
            >
              <button
                type="button"
                aria-label={t(
                  'trackTable.playAria',
                  { title: trk.title },
                  { defaultValue: 'Play {{title}}' },
                )}
                onClick={() => handlePlay(i)}
                className={cm.cn(
                  cm.w(8),
                  cm.textAlign('right'),
                  cm.flexShrink(0),
                  cm.fontFamily('mono'),
                  cm.tabularNumbers,
                  cm.textSize({ px: 12 }),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {isNowPlaying ? (
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('base'),
                      cm.textColor('primary'),
                    )}
                    aria-label={t('trackTable.nowPlayingAria', {}, { defaultValue: 'Now playing' })}
                  >
                    graphic_eq
                  </span>
                ) : (
                  <>
                    {/* Touch has no hover: below md the play affordance is
                        always visible; md+ swaps number → play on hover. */}
                    <span
                      className={cm.cn(cm.when({ from: 'md', group: 'hover' }).display('hidden'))}
                    >
                      {i + 1}
                    </span>
                    <span
                      className={cm.cn(
                        cm.hiddenFrom('md'),
                        cm.when({ from: 'md', group: 'hover' }).display('inline'),
                        cm.iconGlyphFont,
                        cm.textSize('base'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      play_arrow
                    </span>
                  </>
                )}
              </button>
              <div
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('md'),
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
                    cm.textSize({ px: 18 }),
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
                    isNowPlaying ? cm.textColor('primary') : cm.textColor('on-surface'),
                  )}
                >
                  {trk.title}
                </p>
                {trk.artist_id ? (
                  <Link
                    to={`/artists/${trk.artist_id}`}
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                      cm.display('block'),
                    )}
                  >
                    {trk.artist}
                  </Link>
                ) : (
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                    )}
                  >
                    {trk.artist}
                  </p>
                )}
              </div>
              {showAlbum &&
                trk.album &&
                (trk.album_id ? (
                  <Link
                    to={`/albums/${trk.album_id}`}
                    className={cm.cn(
                      cm.display('hidden'),
                      cm.when({ from: 'lg' }).display('block'),
                      cm.w(48),
                      cm.flexShrink(0),
                      cm.textTruncate,
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                    )}
                  >
                    {trk.album}
                  </Link>
                ) : (
                  <span
                    className={cm.cn(
                      cm.display('hidden'),
                      cm.when({ from: 'lg' }).display('block'),
                      cm.w(48),
                      cm.flexShrink(0),
                      cm.textTruncate,
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {trk.album}
                  </span>
                ))}
              {showAdded && trk.added_at && (
                <span
                  className={cm.cn(
                    cm.display('hidden'),
                    cm.when({ from: 'lg' }).display('block'),
                    cm.w(32),
                    cm.flexShrink(0),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  {fmtAddedAt(trk.added_at)}
                </span>
              )}
              {showLiked && (
                <button
                  type="button"
                  onClick={() => {
                    void handleLike(trk)
                  }}
                  className={cm.cn(
                    cm.h(10),
                    cm.w(10),
                    cm.cornerRadius('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.flexShrink(0),
                    cm.transition('colors'),
                    liked
                      ? cm.textColor('error')
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.opacity(60),
                          cm.when({ from: 'md' }).opacity(0),
                          cm.when({ from: 'md', group: 'hover' }).opacity(100),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                          cm.when({ on: 'hover' }).opacity(100),
                        ),
                  )}
                  data-testid={`track-like-${trk.id}`}
                  aria-label={
                    liked
                      ? t('trackTable.unlikeAria', {}, { defaultValue: 'Remove from liked' })
                      : t('trackTable.likeAria', {}, { defaultValue: 'Like' })
                  }
                  aria-pressed={liked}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                    style={liked ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  >
                    favorite
                  </span>
                </button>
              )}
              <span
                className={cm.cn(
                  cm.w(14),
                  cm.flexShrink(0),
                  cm.textAlign('right'),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('mono'),
                  cm.tabularNumbers,
                )}
              >
                {fmtDuration(trk.duration_seconds)}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
