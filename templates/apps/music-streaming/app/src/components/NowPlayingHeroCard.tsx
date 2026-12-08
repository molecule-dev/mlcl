import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface NowPlayingTrack {
  id: string
  title: string
  artist: string
  artist_id: string
  album: string
  album_id: string
  duration_seconds: number
  cover_index: number
  liked: boolean
  play_count?: number
}

interface NowPlayingHeroCardProps {
  /** Currently-playing or featured track. `null` renders a calm idle state. */
  track: NowPlayingTrack | null
  /** Seconds elapsed in the current track. */
  elapsedSeconds?: number
  /** Optional eyebrow ("Now playing", "Made for you", etc.). */
  eyebrow?: string
  /** Optional listening-streak label rendered as an overlay pill. */
  streakLabel?: string
}

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #10b981 0%, #059669 50%, #047857 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ea580c 50%, #c2410c 100%)',
  'linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #4338ca 100%)',
  'linear-gradient(135deg, #ec4899 0%, #be185d 50%, #9d174d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 50%, #0e7490 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 50%, #5b21b6 100%)',
  'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #c026d3 100%)',
]

function fmtElapsed(s: number): string {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

function fmtPlays(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return String(n)
}

/**
 * Cinematic full-bleed hero card — left column has eyebrow + huge track
 * title + artist link + scrubber + Play / View album CTA pair, right
 * column has a frosted-glass square with a Material `graphic_eq` glyph
 * and a floating play disk.
 *
 * Translated from podcast's EpisodeHeroCard.tsx and recoloured per
 * Reverb's dark-violet/rose cover gradient palette.
 */
export function NowPlayingHeroCard({
  track,
  elapsedSeconds = 0,
  eyebrow,
  streakLabel,
}: NowPlayingHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (!track) {
    return (
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.shadow('2xl'),
        )}
        style={{ background: COVER_GRADIENTS[6], minHeight: '320px' }}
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
            {t('nowPlayingHeroCard.idleEyebrow', {}, { defaultValue: 'Nothing in the queue' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('nowPlayingHeroCard.idleHeadline', {}, { defaultValue: 'Pick something to play' })}
          </h2>
        </div>
      </section>
    )
  }

  const progress =
    track.duration_seconds > 0 ? Math.min(1, elapsedSeconds / track.duration_seconds) : 0
  const gradient = COVER_GRADIENTS[track.cover_index % COVER_GRADIENTS.length]
  const headerEyebrow =
    eyebrow ?? t('nowPlayingHeroCard.defaultEyebrow', {}, { defaultValue: 'Now playing' })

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
              {track.album}
            </span>
            {streakLabel && (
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
                {streakLabel}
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
            {track.title}
          </h2>
          <Link
            to={`/artists/${track.artist_id}`}
            className={cm.cn(
              cm.textSize('base'),
              cm.when({ from: 'md' }).textSize('lg'),
              cm.textColor('white', 85),
              cm.lineHeight('relaxed'),
              cm.sp('mt', 3),
              cm.display('inline-block'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.decorationThickness(2),
              cm.underlineOffset(4),
            )}
          >
            {track.artist}
          </Link>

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
              <span>{fmtElapsed(elapsedSeconds)}</span>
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
              <span>{fmtElapsed(track.duration_seconds)}</span>
            </div>
            {typeof track.play_count === 'number' && (
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textColor('white', 70),
                  cm.fontWeight('medium'),
                  cm.sp('mt', 2),
                )}
              >
                {t(
                  'nowPlayingHeroCard.playCount',
                  { plays: fmtPlays(track.play_count) },
                  { defaultValue: '{{plays}} plays' },
                )}
              </p>
            )}
          </div>

          <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
            <Link
              to="/now-playing"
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
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                play_arrow
              </span>
              {t('nowPlayingHeroCard.playCta', {}, { defaultValue: 'Open player' })}
            </Link>
            <Link
              to={`/albums/${track.album_id}`}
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
              {t('nowPlayingHeroCard.viewAlbumCta', {}, { defaultValue: 'View album' })}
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
          <div className={cm.position('relative')}>
            <div
              className={cm.cn(
                cm.w(56),
                cm.h(56),
                cm.when({ from: 'lg' }).w(64),
                cm.when({ from: 'lg' }).h(64),
                cm.cornerRadius('2xl'),
                cm.shadow('2xl'),
                cm.shadowColor('black', 30),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              style={{ background: 'rgba(255, 255, 255, 0.12)', backdropFilter: 'blur(8px)' }}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 120 }),
                  cm.textColor('white', 90),
                )}
              >
                graphic_eq
              </span>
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
