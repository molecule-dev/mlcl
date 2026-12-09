import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Project {
  id: string
  name: string
  bpm: number
  time_signature: string
  cover_index: number
  duration_seconds: number
  track_count: number
  last_edited?: string
  is_pinned?: boolean
}

interface ProjectGridProps {
  projects: Project[]
  /** Limit number of cards rendered. */
  limit?: number
  /** ID of the currently-active session — gets the "live" pulse pip. */
  activeId?: string
}

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
  'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
  'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
  'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
  'linear-gradient(135deg, #eab308 0%, #ca8a04 100%)',
  'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
  'linear-gradient(135deg, #14b8a6 0%, #0d9488 100%)',
]

function fmtDuration(s: number): string {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

/**
 * Cover-art grid for project tiles — gradient cover with animated
 * waveform "bars" glyph, hover play overlay, BPM/duration chip strip,
 * pinned + live indicators.
 *
 * Translated from music-streaming's PlaylistGrid.tsx — same overall
 * shape (gradient cover + glyph + hover play disk), recoloured per
 * Fugue's track lane palette and re-spec'd for DAW project metadata
 * (BPM, time signature, duration, track count).
 */
export function ProjectGrid({ projects, limit, activeId }: ProjectGridProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visible = typeof limit === 'number' ? projects.slice(0, limit) : projects

  if (visible.length === 0) {
    return (
      <div
        className={cm.cn(
          cm.sp('py', 16),
          cm.textCenter,
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderStyle('dashed'),
          cm.borderColor('outline-variant'),
        )}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('5xl'),
            cm.textColor('on-surface-variant'),
          )}
          aria-hidden="true"
        >
          folder_open
        </span>
        <p
          className={cm.cn(
            cm.sp('mt', 4),
            cm.textSize('base'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
          )}
        >
          {t('projectGrid.emptyTitle', {}, { defaultValue: 'No projects yet' })}
        </p>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'projectGrid.emptyBody',
            {},
            { defaultValue: 'Spin up a new arrangement to get started.' },
          )}
        </p>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(2),
        cm.when({ from: 'sm' }).gridColumns(3),
        cm.when({ from: 'lg' }).gridColumns(4),
        cm.when({ from: 'xl' }).gridColumns(5),
      )}
    >
      {visible.map((p) => {
        const gradient = COVER_GRADIENTS[p.cover_index % COVER_GRADIENTS.length]
        const isActive = activeId === p.id
        return (
          <Link key={p.id} to={`/projects/${p.id}`} className={cm.cn('group', cm.display('block'))}>
            <div className={cm.cn(cm.position('relative'))}>
              <div
                className={cm.cn(
                  cm.aspectRatio('square'),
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
                style={{ background: gradient }}
                aria-hidden="true"
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 80 }),
                    cm.textColor('white', 40),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                  )}
                >
                  graphic_eq
                </span>
                {p.is_pinned && (
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 2),
                      cm.offset('left', 2),
                      cm.w(7),
                      cm.h(7),
                      cm.cornerRadius('full'),
                      cm.bgColor('foreground', 40),
                      cm.backdropBlur('md'),
                      cm.textColor('white'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      push_pin
                    </span>
                  </span>
                )}
                {isActive && (
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 2),
                      cm.offset('right', 2),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 9 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.bgColor('error'),
                      cm.textColor('on-error'),
                      cm.shadow(),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(1.5),
                        cm.h(1.5),
                        cm.cornerRadius('full'),
                        cm.bgColor('on-error'),
                        cm.animation('pulse'),
                      )}
                      aria-hidden="true"
                    />
                    {t('status.live', {}, { defaultValue: 'Live' })}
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
                    >
                      play_arrow
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <div className={cm.cn(cm.sp('mt', 3))}>
              {p.last_edited && (
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {p.last_edited}
                </p>
              )}
              <h3
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.lineClamp(1),
                  cm.sp('mt', 0.5),
                  cm.when({ group: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {p.name}
              </h3>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('mt', 1.5),
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('mono'),
                  cm.tabularNumbers,
                )}
              >
                <span>{p.bpm} BPM</span>
                <span aria-hidden="true">·</span>
                <span>{p.time_signature}</span>
                <span aria-hidden="true">·</span>
                <span>{fmtDuration(p.duration_seconds)}</span>
              </div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 0.5),
                )}
              >
                {t(
                  'projectGrid.trackCount',
                  { count: p.track_count },
                  { defaultValue: '{{count}} tracks' },
                )}
              </p>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
