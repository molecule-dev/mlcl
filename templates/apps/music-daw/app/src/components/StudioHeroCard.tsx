import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface StudioHeroProject {
  id: string
  name: string
  bpm: number
  time_signature: string
  track_count: number
  duration_seconds: number
  cover_index: number
  last_edited?: string
}

interface StudioHeroCardProps {
  /** Last-touched or pinned project. `null` shows the empty studio state. */
  project: StudioHeroProject | null
  /** Optional eyebrow ("Last session", "Currently arranging"). */
  eyebrow?: string
  /** Optional badge pill ("Auto-saved 3m ago"). */
  statusLabel?: string
}

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 50%, #4c1d95 100%)',
  'linear-gradient(135deg, #ec4899 0%, #be185d 50%, #831843 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 50%, #155e75 100%)',
  'linear-gradient(135deg, #f97316 0%, #ea580c 50%, #9a3412 100%)',
  'linear-gradient(135deg, #22c55e 0%, #16a34a 50%, #14532d 100%)',
  'linear-gradient(135deg, #eab308 0%, #ca8a04 50%, #713f12 100%)',
  'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #c026d3 100%)',
]

function fmtDuration(s: number): string {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

/**
 * Cinematic studio hero card — left column has eyebrow + huge project
 * name + transport meta strip (tracks · BPM · sig · duration) + Open
 * studio / View mixer CTAs, right column has a frosted-glass square
 * with a stylised waveform glyph and a floating play disk.
 *
 * Translated from music-streaming's NowPlayingHeroCard.tsx, swapping
 * the track/artist semantic for project/duration and recoloured with
 * Fugue's neon-violet → pink studio palette.
 */
export function StudioHeroCard({ project, eyebrow, statusLabel }: StudioHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (!project) {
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
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 70),
              cm.sp('mb', 3),
            )}
          >
            {t('studioHeroCard.idleEyebrow', {}, { defaultValue: 'Studio · Empty' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mb', 3),
            )}
          >
            {t('studioHeroCard.idleHeadline', {}, { defaultValue: 'Start your first arrangement' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.textColor('white', 80),
              cm.maxW('md'),
              cm.lineHeight('relaxed'),
              cm.sp('mb', 8),
            )}
          >
            {t(
              'studioHeroCard.idleBody',
              {},
              {
                defaultValue:
                  'Spin up a project, drop in samples, layer instruments. Every edit non-destructive — every save undoable.',
              },
            )}
          </p>
          <Link
            to="/projects"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.textSize({ px: 15 }),
              cm.bgColor('surface'),
              cm.textColor('on-surface'),
              cm.cornerRadius('full'),
              cm.when({ on: 'hover' }).bgColor('surface', 90),
              cm.transition('colors'),
              cm.shadow('lg'),
              cm.w('fit'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              add
            </span>
            {t('studioHeroCard.idleCta', {}, { defaultValue: 'Create a project' })}
          </Link>
        </div>
      </section>
    )
  }

  const gradient = COVER_GRADIENTS[project.cover_index % COVER_GRADIENTS.length]
  const headerEyebrow =
    eyebrow ?? t('studioHeroCard.defaultEyebrow', {}, { defaultValue: 'Last session' })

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
                cm.fontWeight('black'),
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
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 80),
              )}
            >
              {project.last_edited ?? t('studioHeroCard.justNow', {}, { defaultValue: 'Just now' })}
            </span>
            {statusLabel && (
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
                {statusLabel}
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
            {project.name}
          </h2>

          <div
            className={cm.cn(
              cm.sp('mt', 5),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(6),
              cm.flexWrap('wrap'),
              cm.textSize({ px: 13 }),
              cm.textColor('white', 85),
              cm.fontFamily('mono'),
              cm.tabularNumbers,
            )}
          >
            <span className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                view_stream
              </span>
              {t(
                'studioHeroCard.trackCount',
                { count: project.track_count },
                { defaultValue: '{{count}} tracks' },
              )}
            </span>
            <span className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                speed
              </span>
              {project.bpm} BPM
            </span>
            <span className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                timer
              </span>
              {project.time_signature}
            </span>
            <span className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                schedule
              </span>
              {fmtDuration(project.duration_seconds)}
            </span>
          </div>

          <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
            <Link
              to={`/projects/${project.id}`}
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 7),
                cm.sp('py', 3.5),
                cm.sp('mt', 7),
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
              {t('studioHeroCard.openCta', {}, { defaultValue: 'Open studio' })}
            </Link>
            <Link
              to={`/projects/${project.id}/mix`}
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 7),
                cm.sp('py', 3.5),
                cm.sp('mt', 7),
                cm.fontWeight('semibold'),
                cm.textSize({ px: 15 }),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 30),
                cm.when({ on: 'hover' }).bgColor('surface', 10),
                cm.transition('colors'),
              )}
            >
              {t('studioHeroCard.mixCta', {}, { defaultValue: 'View mixer' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                tune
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
