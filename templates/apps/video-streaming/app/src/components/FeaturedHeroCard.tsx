import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface FeaturedVideo {
  id: string
  title: string
  description?: string
  channel_id: string
  channel_name: string
  duration_seconds: number
  view_count: number
  cover_index: number
  thumbnail_url?: string | null
  live?: boolean
  watch_progress_seconds?: number
}

interface FeaturedHeroCardProps {
  /** Featured / continue-watching video. `null` renders an idle hero. */
  video: FeaturedVideo | null
  /** Optional eyebrow ("Featured today", "Continue watching", …). */
  eyebrow?: string
  /** Optional secondary CTA link (defaults to channel page). */
  secondaryCtaLabel?: string
  secondaryCtaHref?: string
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

function fmtDuration(s: number): string {
  const m = Math.floor(s / 60)
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`
}

function fmtElapsed(s: number): string {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

function fmtViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return String(n)
}

/**
 * Cinematic full-bleed hero card for the Home page — left column has
 * eyebrow chip + huge tracking-tight title + description + scrubber +
 * "Watch now" + secondary CTA pair, right column has a frosted-glass
 * thumbnail panel with a Material `play_circle` glyph and a floating
 * play disk.
 *
 * Translated from podcast's EpisodeHeroCard.tsx (cover gradient + decor
 * orbs + frosted-glass cover + dual CTAs) and recoloured per Spool's
 * dark-violet/rose palette. Adapted for video duration/view metadata.
 */
export function FeaturedHeroCard({
  video,
  eyebrow,
  secondaryCtaLabel,
  secondaryCtaHref,
}: FeaturedHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (!video) {
    return (
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.shadow('2xl'),
        )}
        style={{ background: COVER_GRADIENTS[0], minHeight: '320px' }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.sp('p', 10),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.justifyContent('center'),
            cm.minH({ px: 320 }),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 70),
              cm.sp('mb', 3),
            )}
          >
            {t('featuredHeroCard.idleEyebrow', {}, { defaultValue: 'Nothing queued up' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('featuredHeroCard.idleHeadline', {}, { defaultValue: 'Pick something to watch' })}
          </h2>
        </div>
      </section>
    )
  }

  const progress =
    video.watch_progress_seconds && video.duration_seconds > 0
      ? Math.min(1, video.watch_progress_seconds / video.duration_seconds)
      : 0
  const remaining = Math.max(0, video.duration_seconds - (video.watch_progress_seconds ?? 0))
  const gradient = COVER_GRADIENTS[video.cover_index % COVER_GRADIENTS.length]
  const headerEyebrow =
    eyebrow ?? t('featuredHeroCard.defaultEyebrow', {}, { defaultValue: 'Featured today' })
  const hasResume = (video.watch_progress_seconds ?? 0) > 0

  const secondaryHref = secondaryCtaHref ?? `/channel/${video.channel_id}`
  const secondaryLabel =
    secondaryCtaLabel ?? t('featuredHeroCard.viewChannelCta', {}, { defaultValue: 'View channel' })

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.shadow('2xl'),
        cm.shadowColor('on-surface', 10),
      )}
      style={{ background: gradient, minHeight: '380px' }}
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
          cm.bgColor('foreground', 10),
          cm.blur('2xl'),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('p', 8),
          cm.when({ from: 'lg' }).sp('p', 10),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(8),
          cm.alignItems('center'),
          cm.minH({ px: 380 }),
        )}
      >
        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
          <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
              )}
            >
              {headerEyebrow}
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
              {video.channel_name}
            </span>
            {video.live && (
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('error'),
                  cm.textColor('on-error'),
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
            )}
          </div>

          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.when({ from: 'lg' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
              cm.sp('mt', 4),
            )}
          >
            {video.title}
          </h2>
          {video.description && (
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
              {video.description}
            </p>
          )}

          <div className={cm.cn(cm.sp('mt', 6), cm.maxW('lg'))}>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.textSize({ px: 11 }),
                cm.fontFamily('mono'),
                cm.tabularNumbers,
                cm.textColor('white', 70),
              )}
            >
              <span>{fmtElapsed(video.watch_progress_seconds ?? 0)}</span>
              <div
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.h(1.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 20),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.h('full'),
                    cm.bgColor('surface'),
                    cm.cornerRadius('full'),
                    cm.transition('all'),
                  )}
                  style={{ width: `${progress * 100}%` }}
                  aria-hidden="true"
                />
              </div>
              <span>{fmtElapsed(video.duration_seconds)}</span>
            </div>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.textColor('white', 70),
                cm.fontWeight('medium'),
                cm.sp('mt', 2),
                cm.tabularNumbers,
              )}
            >
              {t(
                'common.countViews',
                { count: fmtViews(video.view_count) },
                { defaultValue: '{{count}} views' },
              )}
            </p>
          </div>

          <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
            <Link
              to={`/watch/${video.id}`}
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 7),
                cm.sp('py', 3.5),
                cm.sp('mt', 6),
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
              {hasResume
                ? t(
                    'featuredHeroCard.resumeCta',
                    { time: fmtDuration(remaining) },
                    { defaultValue: 'Resume · {{time}} left' },
                  )
                : t(
                    'featuredHeroCard.watchCta',
                    { time: fmtDuration(video.duration_seconds) },
                    { defaultValue: 'Watch · {{time}}' },
                  )}
            </Link>
            <Link
              to={secondaryHref}
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 7),
                cm.sp('py', 3.5),
                cm.sp('mt', 6),
                cm.fontWeight('semibold'),
                cm.textSize({ px: 15 }),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 30),
                cm.when({ on: 'hover' }).bgColor('surface', 10),
                cm.transition('colors'),
              )}
            >
              {secondaryLabel}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </div>

        <div
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.display('flex'),
            cm.justifyContent('center'),
            cm.when({ from: 'lg' }).justifyContent('end'),
          )}
        >
          <div className={cm.cn(cm.position('relative'))}>
            <div
              className={cm.cn(
                cm.w(56),
                cm.h(56),
                cm.when({ from: 'lg' }).w(64),
                cm.when({ from: 'lg' }).h(72),
                cm.cornerRadius('2xl'),
                cm.shadow('2xl'),
                cm.shadowColor('black', 30),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.overflow('hidden'),
              )}
              style={{ background: 'rgba(255, 255, 255, 0.12)', backdropFilter: 'blur(8px)' }}
              aria-hidden="true"
            >
              {video.thumbnail_url ? (
                <img
                  src={video.thumbnail_url}
                  alt=""
                  className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                />
              ) : (
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 120 }),
                    cm.textColor('white', 90),
                  )}
                >
                  play_circle
                </span>
              )}
            </div>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', -3),
                cm.offset('right', -3),
                cm.w(16),
                cm.h(16),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.shadow('xl'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 36 }),
                  cm.textColor('on-surface'),
                )}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                play_arrow
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export type { FeaturedVideo }
