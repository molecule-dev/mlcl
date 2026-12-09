import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ACCENT_COLOR, BRAND_COLOR } from '../branding.js'
import type { VideoCardData } from '../components/VideoCard.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Playlist {
  id: string
  title: string
  description: string
  cover_index: number
  curator_name: string
  curator_handle: string
  visibility: 'public' | 'private' | 'unlisted'
  video_count: number
  total_duration_seconds: number
  updated_at: string
}

const SAMPLE_PLAYLIST: Playlist = {
  id: 'sample',
  title: 'Slow Sundays',
  description:
    'A growing playlist of long-form, calmly-paced videos — documentaries, ambient cooking, walking tours, and quiet creator vlogs. Refreshed once a week, on Sunday mornings.',
  cover_index: 0,
  curator_name: 'You',
  curator_handle: 'me',
  visibility: 'public',
  video_count: 7,
  total_duration_seconds: 18_240,
  updated_at: new Date(Date.now() - 7 * 86400000).toISOString(),
}

const SAMPLE_VIDEOS: VideoCardData[] = [
  {
    id: 'pv-1',
    title: 'How a film label fell in love with reels again',
    channel_id: 'c-1',
    channel_name: 'Northern Field Studio',
    duration_seconds: 1458,
    view_count: 482_000,
    published_at: new Date(Date.now() - 4 * 86400000).toISOString(),
    cover_index: 0,
  },
  {
    id: 'pv-2',
    title: 'Late-night ambient cooking — chickpea three ways',
    channel_id: 'c-3',
    channel_name: 'Slow Spoon',
    duration_seconds: 2_640,
    view_count: 198_000,
    published_at: new Date(Date.now() - 6 * 86400000).toISOString(),
    cover_index: 2,
  },
  {
    id: 'pv-3',
    title: 'A walking tour of our Brooklyn studio',
    channel_id: 'c-1',
    channel_name: 'Northern Field Studio',
    duration_seconds: 482,
    view_count: 1_200_000,
    published_at: new Date(Date.now() - 90 * 86400000).toISOString(),
    cover_index: 5,
  },
  {
    id: 'pv-4',
    title: 'Why analogue colours look the way they do',
    channel_id: 'c-1',
    channel_name: 'Northern Field Studio',
    duration_seconds: 1_140,
    view_count: 86_500,
    published_at: new Date(Date.now() - 60 * 86400000).toISOString(),
    cover_index: 4,
  },
  {
    id: 'pv-5',
    title: 'The last analogue cinema in Lisbon',
    channel_id: 'c-4',
    channel_name: 'Cosmo Reels',
    duration_seconds: 1_812,
    view_count: 87_400,
    published_at: new Date(Date.now() - 8 * 86400000).toISOString(),
    cover_index: 3,
  },
  {
    id: 'pv-6',
    title: 'Why this 90s sitcom theme still slaps',
    channel_id: 'c-7',
    channel_name: 'Off-Tempo',
    duration_seconds: 740,
    view_count: 248_000,
    published_at: new Date(Date.now() - 15 * 86400000).toISOString(),
    cover_index: 6,
  },
]

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #7c3aed 0%, #6d28d9 50%, #4c1d95 100%)',
  'linear-gradient(135deg, #f43f5e 0%, #db2777 50%, #9d174d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 50%, #155e75 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ea580c 50%, #c2410c 100%)',
  'linear-gradient(135deg, #10b981 0%, #059669 50%, #047857 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #ec4899 50%, #f43f5e 100%)',
  'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #c026d3 100%)',
]

function fmtDuration(s: number): string {
  const m = Math.floor(s / 60)
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`
}

function fmtVideoDuration(s: number): string {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

function fmtViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return String(n)
}

export function PlaylistDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [playlist, setPlaylist] = useState<Playlist>(SAMPLE_PLAYLIST)
  const [videos, setVideos] = useState<VideoCardData[]>(SAMPLE_VIDEOS)
  const [shareCopied, setShareCopied] = useState(false)
  const [addPickerOpen, setAddPickerOpen] = useState(false)
  const [pickerOptions, setPickerOptions] = useState<VideoCardData[]>([])
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    http
      .get(`/api/playlists/${id}`)
      .then((p) => {
        if (cancelled || !p) return
        const apiP = unwrapSingle<Partial<Playlist> & { videos?: VideoCardData[]; name?: string }>(
          p,
        )
        if (!apiP) return
        // Merge with sample defaults so missing fields (curator_name,
        // visibility, total_duration_seconds, updated_at) don't render
        // as `undefined` / Invalid Date. Map the database `name` column
        // onto the page's `title` field so user-created playlists show
        // their real title (the seed sample uses `title` already).
        const mapped: Partial<Playlist> = { ...apiP }
        if (apiP.name && !apiP.title) {
          mapped.title = apiP.name
        }
        setPlaylist({ ...SAMPLE_PLAYLIST, ...mapped } as Playlist)
        // The handler embeds videos in the playlist response — use them.
        if (Array.isArray(apiP.videos) && apiP.videos.length > 0) {
          setVideos(apiP.videos)
        } else if (Array.isArray(apiP.videos)) {
          // Empty array: user-created playlist with no items yet.
          setVideos([])
        }
      })
      .catch(() => {
        // network error — keep sample fallback
      })
    return () => {
      cancelled = true
    }
  }, [http, id])

  const heroGradient = COVER_GRADIENTS[playlist.cover_index % COVER_GRADIENTS.length]

  const handleShuffle = () => {
    if (videos.length === 0) return
    const pick = videos[Math.floor(Math.random() * videos.length)]
    if (pick) navigate(`/watch/${pick.id}`)
  }

  const handleShare = () => {
    void copyTextWithFallback(window.location.href).then((copied) => {
      if (!copied) return
      setShareCopied(true)
      setTimeout(() => setShareCopied(false), 1800)
    })
  }

  const openAddPicker = async () => {
    setAddError(null)
    setAddPickerOpen(true)
    if (pickerOptions.length === 0) {
      const res = await http.get('/api/videos').catch(() => null)
      if (res) {
        const list = unwrapList<VideoCardData>(res)
        const inPlaylist = new Set(videos.map((v) => String(v.id)))
        setPickerOptions(list.filter((v) => !inPlaylist.has(String(v.id))).slice(0, 8))
      }
    }
  }

  const handleAddVideo = async (videoId: string) => {
    if (!id || adding) return
    setAdding(true)
    setAddError(null)
    try {
      const res = await http.post(`/api/playlists/${id}/videos`, { video_id: videoId })
      track({ name: 'playlist.video_added', properties: { playlistId: id, videoId } })
      // Optimistic refresh: refetch the playlist so the new row appears.
      const p = await http.get(`/api/playlists/${id}`).catch(() => null)
      if (p) {
        const apiP = unwrapSingle<Partial<Playlist> & { videos?: VideoCardData[] }>(p)
        if (apiP && Array.isArray(apiP.videos)) {
          setVideos(apiP.videos)
        }
      }
      // Drop the picked option so user can add another.
      setPickerOptions((prev) => prev.filter((o) => String(o.id) !== videoId))
      // Acknowledge by closing the picker if list now empty.
      if (pickerOptions.length <= 1) setAddPickerOpen(false)
      void res
    } catch (err) {
      setAddError(
        err instanceof Error
          ? err.message
          : t(
              'playlistDetail.addError',
              {},
              { defaultValue: 'Could not add video — please try again.' },
            ),
      )
    } finally {
      setAdding(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 6),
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
          cm.shadow('2xl'),
        )}
        style={{ background: heroGradient, minHeight: '320px' }}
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
            cm.w(20),
            cm.h(20),
            cm.cornerRadius('full'),
            cm.bgColor('foreground', 15),
            cm.blur('2xl'),
          )}
          aria-hidden="true"
        />

        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.sp('p', 8),
            cm.when({ from: 'md' }).sp('p', 10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(6),
            cm.alignItems('center'),
          )}
        >
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(4),
              cm.display('flex'),
              cm.justifyContent('center'),
              cm.when({ from: 'lg' }).justifyContent('start'),
            )}
          >
            <div
              className={cm.cn(
                cm.w(44),
                cm.h(44),
                cm.when({ from: 'lg' }).w(56),
                cm.when({ from: 'lg' }).h(56),
                cm.cornerRadius('2xl'),
                cm.shadow('2xl'),
                cm.shadowColor('black', 30),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              style={{ background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)' }}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 120 }),
                  cm.textColor('white', 85),
                )}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                playlist_play
              </span>
            </div>
          </div>
          <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(8))}>
            <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                )}
              >
                {playlist.visibility === 'private'
                  ? t('playlistDetail.privateBadge', {}, { defaultValue: 'Private playlist' })
                  : playlist.visibility === 'unlisted'
                    ? t('playlistDetail.unlistedBadge', {}, { defaultValue: 'Unlisted playlist' })
                    : t('playlistDetail.publicBadge', {}, { defaultValue: 'Public playlist' })}
              </span>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 80),
                )}
              >
                {t(
                  'playlistDetail.curatedBy',
                  { name: playlist.curator_name },
                  { defaultValue: 'Curated by {{name}}' },
                )}
              </span>
            </div>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.when({ from: 'lg' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
                cm.sp('mt', 3),
              )}
            >
              {playlist.title}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.when({ from: 'md' }).textSize('base'),
                cm.textColor('white', 85),
                cm.lineHeight('relaxed'),
                cm.sp('mt', 3),
                cm.maxW('2xl'),
                cm.lineClamp(3),
              )}
            >
              {playlist.description}
            </p>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.textColor('white', 70),
                cm.fontWeight('medium'),
                cm.sp('mt', 4),
                cm.tabularNumbers,
              )}
            >
              {t(
                'playlistDetail.meta',
                {
                  count: playlist.video_count,
                  duration: fmtDuration(playlist.total_duration_seconds),
                },
                { defaultValue: '{{count}} videos · {{duration}} total' },
              )}
            </p>

            <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
              <Link
                to={`/watch/${videos[0]?.id ?? 'sample'}`}
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 7),
                  cm.sp('py', 3.5),
                  cm.sp('mt', 5),
                  cm.fontWeight('semibold'),
                  cm.textSize({ px: 15 }),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).bgColor('surface', 90),
                  cm.transition('colors'),
                  cm.shadow('lg'),
                  cm.shadowColor('black', 10),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                  aria-hidden="true"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  play_arrow
                </span>
                {t('playlistDetail.playAllCta', {}, { defaultValue: 'Play all' })}
              </Link>
              <button
                disabled={videos.length === 0}
                type="button"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 7),
                  cm.sp('py', 3.5),
                  cm.sp('mt', 5),
                  cm.fontWeight('semibold'),
                  cm.textSize({ px: 15 }),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 30),
                  cm.when({ on: 'hover' }).bgColor('surface', 10),
                  cm.transition('colors'),
                )}
                onClick={handleShuffle}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  shuffle
                </span>
                {t('playlistDetail.shuffleCta', {}, { defaultValue: 'Shuffle' })}
              </button>
              <button
                type="button"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.sp('mt', 5),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 30),
                  cm.when({ on: 'hover' }).bgColor('surface', 10),
                  cm.transition('colors'),
                )}
                aria-label={t('playlistDetail.shareCta', {}, { defaultValue: 'Share playlist' })}
                onClick={handleShare}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  share
                </span>
                {shareCopied && (
                  <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'))}>
                    {t('common.copiedBang', {}, { defaultValue: 'Copied!' })}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
        <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'playlistDetail.videosHeading',
              { count: videos.length },
              { defaultValue: '{{count}} videos' },
            )}
          </h2>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'playlistDetail.updatedAt',
              { date: new Date(playlist.updated_at).toLocaleDateString() },
              { defaultValue: 'Updated {{date}}' },
            )}
          </span>
        </div>
        <ul
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.divider('y'),
            cm.dividerColor('outline-variant', 40),
            cm.overflow('hidden'),
          )}
        >
          {videos.map((v, i) => {
            const grad = COVER_GRADIENTS[v.cover_index % COVER_GRADIENTS.length]
            return (
              <li key={v.id}>
                <Link
                  to={`/watch/${v.id}`}
                  className={cm.cn(
                    'group',
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(4),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.w(10),
                      cm.textAlign('right'),
                      cm.flexShrink(0),
                      cm.fontFamily('mono'),
                      cm.tabularNumbers,
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.when({ group: 'hover' }).display('hidden'))}>
                      {i + 1}
                    </span>
                    <span
                      className={cm.cn(
                        cm.display('hidden'),
                        cm.when({ group: 'hover' }).display('inline'),
                        cm.iconGlyphFont,
                        cm.textSize('base'),
                        cm.textColor('on-surface'),
                      )}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      play_arrow
                    </span>
                  </span>
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.w(32),
                      cm.aspectRatio('video'),
                      cm.cornerRadius('xl'),
                      cm.flexShrink(0),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.overflow('hidden'),
                    )}
                    style={{ background: grad }}
                    aria-hidden="true"
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 28 }),
                        cm.textColor('white', 40),
                      )}
                    >
                      play_circle
                    </span>
                    <span
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('bottom', 1),
                        cm.offset('right', 1),
                        cm.sp('px', 1.5),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('default'),
                        cm.textSize({ px: 10 }),
                        cm.fontFamily('mono'),
                        cm.tabularNumbers,
                        cm.bgColor('foreground', 75),
                        cm.textColor('white'),
                      )}
                    >
                      {fmtVideoDuration(v.duration_seconds)}
                    </span>
                  </div>
                  <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('tight'),
                        cm.lineClamp(1),
                        cm.when({ group: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      {v.title}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mt', 0.5),
                        cm.textTruncate,
                      )}
                    >
                      {v.channel_name}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 11 }),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                        cm.sp('mt', 0.5),
                      )}
                    >
                      {t(
                        'common.countViews',
                        { count: fmtViews(v.view_count) },
                        { defaultValue: '{{count}} views' },
                      )}
                    </p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>

        <div className={cm.cn(cm.spaceBetween(3, 'vertical'), cm.sp('pt', 2))}>
          <button
            type="button"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 6),
              cm.h(11),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white'),
              cm.shadow(),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
            )}
            style={{ background: `linear-gradient(135deg, ${BRAND_COLOR}, ${ACCENT_COLOR})` }}
            onClick={() => (addPickerOpen ? setAddPickerOpen(false) : void openAddPicker())}
            aria-expanded={addPickerOpen}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              add
            </span>
            {t('playlistDetail.addVideoCta', {}, { defaultValue: 'Add to playlist' })}
          </button>
          {addPickerOpen && (
            <div
              className={cm.cn(
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.sp('p', 4),
                cm.spaceBetween(2, 'vertical'),
                cm.maxW('2xl'),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('playlistDetail.pickerHeading', {}, { defaultValue: 'Pick a video to add' })}
              </p>
              {pickerOptions.length === 0 ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'playlistDetail.pickerEmpty',
                    {},
                    {
                      defaultValue:
                        'No more videos available — every published video is already in this playlist.',
                    },
                  )}
                </p>
              ) : (
                <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
                  {pickerOptions.map((opt) => (
                    <li
                      key={opt.id}
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(3),
                        cm.sp('py', 2),
                      )}
                    >
                      <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.letterSpacing('tight'),
                            cm.lineClamp(1),
                          )}
                        >
                          {opt.title}
                        </p>
                        <p
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.textTruncate,
                          )}
                        >
                          {opt.channel_name}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={adding || !id}
                        onClick={() => void handleAddVideo(String(opt.id))}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.h(9),
                          cm.cornerRadius('full'),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                          cm.transition('colors'),
                          cm.when({ on: 'disabled' }).opacity(50),
                        )}
                      >
                        {adding
                          ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
                          : t('common.add', {}, { defaultValue: 'Add' })}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {addError && (
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('error'))} role="alert">
                  {addError}
                </p>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
