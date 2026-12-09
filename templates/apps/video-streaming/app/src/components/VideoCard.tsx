import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface VideoCardData {
  id: string
  title: string
  channel_id: string
  channel_name: string
  channel_avatar_index?: number
  duration_seconds: number
  view_count: number
  published_at: string
  cover_index: number
  thumbnail_url?: string | null
  live?: boolean
  watch_progress_seconds?: number
}

interface VideoCardProps {
  video: VideoCardData
  /** Optional eyebrow chip (used by the watch-up-next rail). */
  eyebrow?: string
}

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #7c3aed 0%, #6d28d9 50%, #4c1d95 100%)',
  'linear-gradient(135deg, #f43f5e 0%, #db2777 50%, #9d174d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 50%, #155e75 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ea580c 50%, #c2410c 100%)',
  'linear-gradient(135deg, #10b981 0%, #059669 50%, #047857 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #ec4899 50%, #f43f5e 100%)',
  'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #c026d3 100%)',
]

const AVATAR_GRADIENTS = [
  'linear-gradient(135deg, #f43f5e 0%, #be185d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0e7490 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #c2410c 100%)',
  'linear-gradient(135deg, #10b981 0%, #047857 100%)',
]

function fmtDuration(s: number): string {
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = Math.floor(s % 60)
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`
  return `${m}:${sec.toString().padStart(2, '0')}`
}

function fmtViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return String(n)
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const days = Math.floor(diff / 86400000)
  if (days > 365) return `${Math.floor(days / 365)}y ago`
  if (days > 30) return `${Math.floor(days / 30)}mo ago`
  if (days > 0) return `${days}d ago`
  const hours = Math.floor(diff / 3600000)
  if (hours > 0) return `${hours}h ago`
  return 'just now'
}

/**
 * Editorial video tile — gradient thumbnail with `play_circle` glyph,
 * live/duration chips bottom-right, watch-progress sliver at the
 * bottom edge, channel avatar + meta beneath. Rounded-2xl thumbnail
 * with hover scale.
 *
 * Translated from podcast's ShowGrid card pattern (gradient cover +
 * material glyph + hover play disk overlay) recoloured with Spool's
 * violet/rose palette and adapted for video duration + view metadata.
 */
export function VideoCard({ video, eyebrow }: VideoCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const thumbGradient = COVER_GRADIENTS[video.cover_index % COVER_GRADIENTS.length]
  const avatarGradient =
    AVATAR_GRADIENTS[(video.channel_avatar_index ?? video.cover_index) % AVATAR_GRADIENTS.length]
  const progress =
    video.watch_progress_seconds && video.duration_seconds > 0
      ? Math.min(1, video.watch_progress_seconds / video.duration_seconds)
      : 0

  return (
    <Link to={`/watch/${video.id}`} className={cm.cn('group', cm.display('block'))}>
      <div className={cm.cn(cm.position('relative'))}>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.aspectRatio('video'),
            cm.cornerRadius('2xl'),
            cm.overflow('hidden'),
            cm.shadow('md'),
            cm.when({ group: 'hover' }).shadow('2xl'),
            cm.when({ group: 'hover' }).shadowColor('on-surface', 15),
            cm.transition('all'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
          )}
          style={{ background: thumbGradient }}
          aria-hidden="true"
        >
          {video.thumbnail_url ? (
            <img
              src={video.thumbnail_url}
              alt=""
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.w('full'),
                cm.h('full'),
                cm.objectFit('cover'),
                cm.when({ group: 'hover' }).scale({ ratio: 1.02 }),
                cm.transition('transform'),
                cm.duration(300),
              )}
            />
          ) : (
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 64 }),
                cm.textColor('white', 35),
                cm.when({ group: 'hover' }).scale(110),
                cm.transition('transform'),
              )}
            >
              play_circle
            </span>
          )}

          {eyebrow && (
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 2),
                cm.offset('left', 2),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('full'),
                cm.textSize({ px: 9 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('surface', 85),
                cm.textColor('on-surface'),
                cm.shadow(),
              )}
            >
              {eyebrow}
            </span>
          )}

          {video.live ? (
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 2),
                cm.offset('right', 2),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('default'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('error'),
                cm.textColor('on-error'),
                cm.shadow('lg'),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(1.5),
                  cm.h(1.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface'),
                  cm.animation('pulse'),
                )}
                aria-hidden="true"
              />
              {t('status.live', {}, { defaultValue: 'Live' })}
            </span>
          ) : (
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 2),
                cm.offset('right', 2),
                cm.sp('px', 1.5),
                cm.sp('py', 0.5),
                cm.cornerRadius('default'),
                cm.textSize({ px: 11 }),
                cm.fontFamily('mono'),
                cm.tabularNumbers,
                cm.bgColor('foreground', 75),
                cm.textColor('white'),
                cm.shadow(),
              )}
            >
              {fmtDuration(video.duration_seconds)}
            </span>
          )}

          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0, 'x'),
              cm.offset('bottom', 0),
              cm.h(16),
              cm.gradientDirection('t'),
              cm.gradientFrom('black', 40),
              cm.gradientTo('transparent'),
              cm.opacity(0),
              cm.when({ group: 'hover' }).opacity(100),
              cm.transition('opacity'),
              cm.display('flex'),
              cm.alignItems('end'),
              cm.justifyContent('end'),
              cm.sp('pb', 3),
              cm.sp('pr', 3),
            )}
          >
            <div
              className={cm.cn(
                cm.w(12),
                cm.h(12),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.shadow('lg'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 28 }),
                  cm.textColor('on-surface'),
                )}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                play_arrow
              </span>
            </div>
          </div>

          {progress > 0 && (
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0, 'x'),
                cm.offset('bottom', 0),
                cm.h({ px: 3 }),
                cm.bgColor('foreground', 40),
              )}
            >
              <div
                className={cm.cn(cm.h('full'), cm.bgColor('primary'))}
                style={{ width: `${progress * 100}%` }}
                aria-hidden="true"
              />
            </div>
          )}
        </div>
      </div>

      <div className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }), cm.sp('mt', 3))}>
        <div
          className={cm.cn(
            cm.w(9),
            cm.h(9),
            cm.cornerRadius('full'),
            cm.flexShrink(0),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.shadow(),
          )}
          style={{ background: avatarGradient }}
          aria-hidden="true"
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }), cm.textColor('white', 90))}
          >
            person
          </span>
        </div>
        <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
          <h3
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.lineClamp(2),
              cm.lineHeight('snug'),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {video.title}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 1),
              cm.textTruncate,
            )}
          >
            {video.channel_name}
          </p>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
              cm.sp('mt', 0.5),
              cm.textSize({ px: 11 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span className={cm.cn(cm.tabularNumbers)}>
              {t(
                'common.countViews',
                { count: fmtViews(video.view_count) },
                { defaultValue: '{{count}} views' },
              )}
            </span>
            <span aria-hidden="true">·</span>
            <span>{timeAgo(video.published_at)}</span>
          </div>
        </div>
      </div>
    </Link>
  )
}

export type { VideoCardData }
