import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ACCENT_COLOR, BRAND_COLOR } from '../branding.js'
import type { VideoCardData } from '../components/VideoCard.js'
import { VideoGrid } from '../components/VideoGrid.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

// Re-export under a local name so the closure inside useEffect can call it
// without unused-import lint warnings when the project ships with strict
// rules.
const unwrapSingleLocal = unwrapSingle

interface Playlist {
  id: string
  title: string
  description: string
  cover_index: number
  video_count: number
  visibility: 'public' | 'private' | 'unlisted'
  updated_at: string
}

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #7c3aed 0%, #6d28d9 50%, #4c1d95 100%)',
  'linear-gradient(135deg, #f43f5e 0%, #db2777 50%, #9d174d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 50%, #155e75 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ea580c 50%, #c2410c 100%)',
  'linear-gradient(135deg, #10b981 0%, #059669 50%, #047857 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #ec4899 50%, #f43f5e 100%)',
]

const SAMPLE_HISTORY: VideoCardData[] = [
  {
    id: 'h-1',
    title: 'How a film label fell in love with reels again',
    channel_id: 'c-1',
    channel_name: 'Northern Field Studio',
    duration_seconds: 1458,
    view_count: 482_000,
    published_at: new Date(Date.now() - 4 * 86400000).toISOString(),
    cover_index: 0,
    watch_progress_seconds: 700,
  },
  {
    id: 'h-2',
    title: 'Inside an indie 4K transfer studio',
    channel_id: 'c-3',
    channel_name: 'Slow Spoon',
    duration_seconds: 740,
    view_count: 180_000,
    published_at: new Date(Date.now() - 6 * 86400000).toISOString(),
    cover_index: 2,
    watch_progress_seconds: 720,
  },
  {
    id: 'h-3',
    title: 'Every camera lens explained in 8 minutes',
    channel_id: 'c-6',
    channel_name: 'Aperture Daily',
    duration_seconds: 482,
    view_count: 1_200_000,
    published_at: new Date(Date.now() - 12 * 86400000).toISOString(),
    cover_index: 5,
  },
  {
    id: 'h-4',
    title: 'I built a 1M-viewer channel from a closet',
    channel_id: 'c-2',
    channel_name: 'Lina Reyes',
    duration_seconds: 924,
    view_count: 312_000,
    published_at: new Date(Date.now() - 2 * 86400000).toISOString(),
    cover_index: 1,
    watch_progress_seconds: 924,
  },
]

const SAMPLE_LIKED: VideoCardData[] = [
  {
    id: 'l-1',
    title: 'A walking tour of our Brooklyn studio',
    channel_id: 'c-1',
    channel_name: 'Northern Field Studio',
    duration_seconds: 482,
    view_count: 1_200_000,
    published_at: new Date(Date.now() - 90 * 86400000).toISOString(),
    cover_index: 5,
  },
  {
    id: 'l-2',
    title: 'Late-night ambient cooking — chickpea three ways',
    channel_id: 'c-3',
    channel_name: 'Slow Spoon',
    duration_seconds: 2_640,
    view_count: 198_000,
    published_at: new Date(Date.now() - 6 * 86400000).toISOString(),
    cover_index: 2,
  },
]

const SAMPLE_PLAYLISTS: Playlist[] = [
  {
    id: 'p-1',
    title: 'Watch later',
    description: 'My queue of long-form documentaries.',
    cover_index: 0,
    video_count: 18,
    visibility: 'private',
    updated_at: new Date(Date.now() - 1 * 86400000).toISOString(),
  },
  {
    id: 'p-2',
    title: 'Slow Sundays',
    description: 'Calm cooking, gentle interviews, ambient field recordings.',
    cover_index: 2,
    video_count: 7,
    visibility: 'public',
    updated_at: new Date(Date.now() - 7 * 86400000).toISOString(),
  },
  {
    id: 'p-3',
    title: 'Studio inspirations',
    description: 'Indie creators with bedroom-studio energy.',
    cover_index: 1,
    video_count: 23,
    visibility: 'unlisted',
    updated_at: new Date(Date.now() - 14 * 86400000).toISOString(),
  },
  {
    id: 'p-4',
    title: '90s sitcom essays',
    description: 'Why so many of these themes still slap.',
    cover_index: 5,
    video_count: 12,
    visibility: 'public',
    updated_at: new Date(Date.now() - 30 * 86400000).toISOString(),
  },
]

const TABS = ['history', 'watchLater', 'liked', 'playlists'] as const
type Tab = (typeof TABS)[number]

export function Library() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [history, setHistory] = useState<VideoCardData[]>(SAMPLE_HISTORY)
  const [liked] = useState<VideoCardData[]>(SAMPLE_LIKED)
  const [playlists, setPlaylists] = useState<Playlist[]>(SAMPLE_PLAYLISTS)
  const [tab, setTab] = useState<Tab>('history')

  const [watchLater, setWatchLater] = useState<VideoCardData[]>([])

  useEffect(() => {
    let cancelled = false
    // Map a video row → VideoCardData. Used for both /api/videos lookups
    // (when we already have the row) and the in-flight join below where we
    // attach `watch_progress_seconds` from /api/library/history.
    const mapRow = (r: Record<string, unknown>, progress?: number): VideoCardData => ({
      id: String(r.id),
      title: String(r.title ?? ''),
      channel_id: String(r.channel_id ?? ''),
      channel_name: String(r.channel_name ?? ''),
      duration_seconds:
        typeof r.duration_seconds === 'number'
          ? r.duration_seconds
          : typeof r.duration_sec === 'number'
            ? r.duration_sec
            : 0,
      view_count: typeof r.view_count === 'number' ? r.view_count : 0,
      published_at: String(r.published_at ?? r.created_at ?? new Date().toISOString()),
      cover_index: typeof r.cover_index === 'number' ? r.cover_index : 0,
      live: !!r.live,
      watch_progress_seconds: progress,
    })

    const loadList = async (libUrl: string, videoIdField: 'video_id'): Promise<VideoCardData[]> => {
      const res = await http.get(libUrl).catch(() => null)
      if (!res) return []
      const rows = unwrapList<Record<string, unknown>>(res.data)
      if (rows.length === 0) return []
      const ids = Array.from(new Set(rows.map((r) => String(r[videoIdField])).filter(Boolean)))
      const videoRows = await Promise.all(
        ids.map((id) => http.get(`/api/videos/${id}`).catch(() => null)),
      )
      const idToVideo = new Map<string, Record<string, unknown>>()
      for (let i = 0; i < ids.length; i++) {
        const v = videoRows[i]
        if (!v) continue
        const single = unwrapSingleLocal<Record<string, unknown>>(v.data)
        if (single) idToVideo.set(ids[i], single)
      }
      return rows
        .map((r) => {
          const id = String(r[videoIdField])
          const v = idToVideo.get(id)
          if (!v) return null
          const progress = typeof r.position_sec === 'number' ? r.position_sec : undefined
          return mapRow(v, progress)
        })
        .filter((x): x is VideoCardData => x !== null)
    }

    Promise.all([
      loadList('/api/library/history', 'video_id'),
      loadList('/api/library/later', 'video_id'),
      http.get('/api/playlists').catch(() => null),
    ]).then(([h, l, p]) => {
      if (cancelled) return
      if (h.length > 0) setHistory(h)
      if (l.length > 0) setWatchLater(l)
      if (p) {
        const apiP = unwrapList<Playlist>(p)
        if (apiP.length > 0) setPlaylists(apiP)
      }
    })
    return () => {
      cancelled = true
    }
  }, [http])

  const summary = useMemo(
    () => [
      {
        key: 'history',
        label: t('library.summary.history', {}, { defaultValue: 'Watched' }),
        value: history.length,
      },
      {
        key: 'watchLater',
        label: t('library.summary.watchLater', {}, { defaultValue: 'Watch later' }),
        value: watchLater.length,
      },
      {
        key: 'liked',
        label: t('library.summary.liked', {}, { defaultValue: 'Liked' }),
        value: liked.length,
      },
      {
        key: 'playlists',
        label: t('library.summary.playlists', {}, { defaultValue: 'Playlists' }),
        value: playlists.length,
      },
    ],
    [history.length, watchLater.length, liked.length, playlists.length, t],
  )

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
          {t('library.eyebrow', {}, { defaultValue: 'Watched · saved · liked' })}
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
          {t('nav.yourLibrary', {}, { defaultValue: 'Your library' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}
        >
          {t(
            'library.subheading',
            {},
            {
              defaultValue:
                'Pick up where you left off, revisit your likes, or curate playlists for later.',
            },
          )}
        </p>
      </header>

      <ul
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
        )}
      >
        {summary.map((s) => (
          <li
            key={s.key}
            className={cm.cn(
              cm.accentCard({ tone: 'custom' }),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.sp('p', 5),
              cm.when({ on: 'hover' }).translateY(-0.5),
              cm.transition('transform'),
            )}
            style={{ ['--mol-accent' as string]: BRAND_COLOR }}
          >
            <p className={cm.accentCardLabel({ tone: 'custom' })}>{s.label}</p>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.tabularNumbers,
                cm.sp('mt', 1),
              )}
            >
              {s.value}
            </p>
          </li>
        ))}
      </ul>

      <Link
        to="/library?filter=liked"
        onClick={(e) => {
          e.preventDefault()
          setTab('liked')
        }}
        className={cm.cn(
          cm.position('relative'),
          cm.display('block'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.sp('p', 7),
          cm.shadow('md'),
          cm.when({ on: 'hover' }).shadow('2xl'),
          cm.when({ on: 'hover' }).shadowColor('rose-500', 20),
          cm.transition('all'),
          cm.when({ on: 'hover' }).translateY(-0.5),
        )}
        style={{ background: `linear-gradient(135deg, ${BRAND_COLOR} 0%, ${ACCENT_COLOR} 100%)` }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -12),
            cm.offset('bottom', -12),
            cm.w(48),
            cm.h(48),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(5),
          )}
        >
          <div
            className={cm.cn(
              cm.w(16),
              cm.h(16),
              cm.cornerRadius('2xl'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.shadow('lg'),
            )}
            style={{ background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(8px)' }}
            aria-hidden="true"
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 36 }), cm.textColor('white'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              thumb_up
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
              {t('library.likedEyebrow', {}, { defaultValue: 'Auto-curated playlist' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.when({ from: 'md' }).textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
              )}
            >
              {t('library.likedTitle', {}, { defaultValue: 'Liked videos' })}
            </h2>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 80), cm.sp('mt', 1))}>
              {t(
                'library.likedSubtitle',
                { count: liked.length },
                { defaultValue: '{{count}} liked videos · grows as you tap the thumb' },
              )}
            </p>
          </div>
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
            arrow_forward
          </span>
        </div>
      </Link>

      <nav
        aria-label={t('library.tabsLabel', {}, { defaultValue: 'Library tabs' })}
        className={cm.flex({ gap: 'xs', align: 'center', wrap: 'wrap' })}
      >
        {TABS.map((s) => {
          const active = tab === s
          return (
            <button
              key={s}
              type="button"
              onClick={() => setTab(s)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.transition('colors'),
                active
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.bgColor('surface-container-lowest'),
                      cm.textColor('on-surface-variant'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    ),
              )}
              aria-pressed={active}
            >
              {t(`library.tab.${s}`, {}, { defaultValue: s.charAt(0).toUpperCase() + s.slice(1) })}
            </button>
          )
        })}
      </nav>

      {tab === 'history' && (
        <VideoGrid
          videos={history}
          emptyMessage={t('library.emptyHistory', {}, { defaultValue: 'No watch history yet.' })}
        />
      )}
      {tab === 'watchLater' && (
        <VideoGrid
          videos={watchLater}
          emptyMessage={t(
            'library.emptyWatchLater',
            {},
            { defaultValue: 'Nothing saved for later yet.' },
          )}
        />
      )}
      {tab === 'liked' && (
        <VideoGrid
          videos={liked}
          emptyMessage={t('library.emptyLiked', {}, { defaultValue: 'No liked videos yet.' })}
        />
      )}
      {tab === 'playlists' && (
        <ul
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
            cm.when({ from: 'xl' }).gridColumns(4),
          )}
        >
          {playlists.map((p) => {
            const grad = COVER_GRADIENTS[p.cover_index % COVER_GRADIENTS.length]
            return (
              <li key={p.id}>
                <Link to={`/playlist/${p.id}`} className={cm.cn('group', cm.display('block'))}>
                  <div
                    className={cm.cn(
                      cm.aspectRatio('video'),
                      cm.cornerRadius('2xl'),
                      cm.shadow('md'),
                      cm.when({ group: 'hover' }).shadow('2xl'),
                      cm.when({ group: 'hover' }).shadowColor('on-surface', 15),
                      cm.transition('all'),
                      cm.overflow('hidden'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.position('relative'),
                    )}
                    style={{ background: grad }}
                    aria-hidden="true"
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 64 }),
                        cm.textColor('white', 35),
                        cm.when({ group: 'hover' }).scale(110),
                        cm.transition('transform'),
                      )}
                    >
                      playlist_play
                    </span>
                    <span
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('top', 2),
                        cm.offset('right', 2),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('full'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.tabularNumbers,
                        cm.bgColor('foreground', 60),
                        cm.backdropBlur('md'),
                        cm.textColor('white'),
                      )}
                    >
                      {t(
                        'library.playlistVideoCount',
                        { count: p.video_count },
                        { defaultValue: '{{count}} videos' },
                      )}
                    </span>
                  </div>
                  <div className={cm.cn(cm.sp('mt', 3))}>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {p.visibility === 'private'
                        ? t('library.playlistPrivate', {}, { defaultValue: 'Private' })
                        : p.visibility === 'unlisted'
                          ? t('library.playlistUnlisted', {}, { defaultValue: 'Unlisted' })
                          : t('library.playlistPublic', {}, { defaultValue: 'Public' })}
                    </p>
                    <h3
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                        cm.lineClamp(1),
                        cm.sp('mt', 0.5),
                        cm.when({ group: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      {p.title}
                    </h3>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.lineClamp(2),
                        cm.sp('mt', 1),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {p.description}
                    </p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
