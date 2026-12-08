import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface EpisodeHero {
  id: string
  show_id: string
  show_title?: string
  title: string
  description?: string
  cover_index: number
  duration_seconds: number
  played_position?: number
  played?: boolean
  published_at?: string
}

interface EpisodeHeroCardProps {
  episode: EpisodeHero | null
  /** Optional listening-streak label rendered as an overlay pill. */
  streakLabel?: string
}

/** Cover-art gradient token (defined in theme.css, `cover_index` is 0..11). */
const coverBackground = (index: number): string => `var(--color-cover-${index % 12})`

function fmtDuration(s: number): string {
  const m = Math.floor(s / 60)
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`
}

function fmtElapsed(s: number): string {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

/**
 * Cinematic full-bleed hero card — cover-art gradient panel with editorial
 * left-side text + right-side stylized cover, large progress bar, primary
 * CTA pill ("Resume" / "Play"), warm-paper aesthetic with a Material Symbols
 * play glyph in a frosted-glass disk.
 *
 * Translated from blog's HeroSection, recoloured to Wavelength's warm
 * paper + ember-orange palette and adapted for episode metadata.
 */
export function EpisodeHeroCard({ episode, streakLabel }: EpisodeHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (!episode) {
    return (
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.shadow('2xl'),
        )}
        style={{ background: coverBackground(0), minHeight: '320px' }}
      >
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
            {t('episodeHeroCard.idleEyebrow', {}, { defaultValue: 'No episode loaded' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('episodeHeroCard.idleHeadline', {}, { defaultValue: 'Pick something to listen to' })}
          </h2>
        </div>
      </section>
    )
  }

  const playedPosition = episode.played_position ?? 0
  const progress =
    episode.duration_seconds > 0 ? Math.min(1, playedPosition / episode.duration_seconds) : 0
  const remaining = Math.max(0, episode.duration_seconds - playedPosition)
  const gradient = coverBackground(episode.cover_index)
  const hasResume = playedPosition > 0 && !episode.played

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
      {/* Decorative orbs */}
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
        {/* Left: episode metadata */}
        <div className={cm.when({ from: 'lg' }).columnSpan(7)}>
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
              {hasResume
                ? t('episodeHeroCard.resumingLabel', {}, { defaultValue: 'Resuming' })
                : t('episodeHeroCard.featuredLabel', {}, { defaultValue: 'Featured episode' })}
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
              {episode.show_title}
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
            {episode.title}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.when({ from: 'md' }).textSize('base'),
              cm.textColor('white', 80),
              cm.lineHeight('relaxed'),
              cm.sp('mt', 3),
              cm.maxW('2xl'),
              cm.lineClamp(3),
            )}
          >
            {episode.description}
          </p>

          {/* Progress bar */}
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
              <span>{fmtElapsed(playedPosition)}</span>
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
              <span>{fmtElapsed(episode.duration_seconds)}</span>
            </div>
          </div>

          <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
            <Link
              to={`/episodes/${episode.id}`}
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
              {hasResume
                ? t(
                    'episodeHeroCard.resumeCta',
                    { time: fmtDuration(remaining) },
                    { defaultValue: 'Resume · {{time}} left' },
                  )
                : t(
                    'episodeHeroCard.playCta',
                    { time: fmtDuration(episode.duration_seconds) },
                    { defaultValue: 'Play · {{time}}' },
                  )}
            </Link>
            <Link
              to={`/shows/${episode.show_id}`}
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
              {t('episodeHeroCard.viewShowCta', {}, { defaultValue: 'View show' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </div>

        {/* Right: stylized cover with play glyph */}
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
