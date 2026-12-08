import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Live board preview — the hero graphic from the Stitch design: a white
 * infinite-canvas surface with a dot grid, a floating tool toolbar, pastel
 * sticky notes annotated in the handwriting font, and multiplayer cursors
 * with name tags. The board's real data (project code, updated label, title,
 * active collaborators) rides in a frosted bar along the bottom edge.
 *
 * Colors come exclusively from theme.css tokens (--color-sticky-*,
 * --color-cursor-*, --color-canvas-*, brand colors) referenced via Tailwind
 * utilities or var() inside the SVG doodles — never hardcoded hex.
 */
export interface BoardHeroCardProps {
  board: {
    id: string
    title: string
    /** Number of collaborators currently active on this board. */
    activeCollaborators: number
    /** Human-readable label (e.g. "Updated 12 min ago"). */
    updatedLabel: string
    /** Three-letter project code shown as eyebrow. */
    projectCode?: string
  }
}

/** A multiplayer cursor: pointer arrow + name tag, one hue per teammate. */
function LiveCursor({
  color,
  name,
  className,
}: {
  color: string
  name: string
  className: string
}) {
  const cm = getClassMap()
  return (
    <div
      className={[
        cm.position('absolute'),
        cm.display('flex'),
        cm.alignItems('center'),
        cm.gap(1),
        className,
      ].join(' ')}
      aria-hidden="true"
    >
      <svg
        className={cm.cn(cm.w(5), cm.h(5))}
        viewBox="0 0 24 24"
        style={{ fill: `var(${color})` }}
      >
        <path d="M7 2l12 11.2-5.8.5 3.3 7.3-2.2.9-3.2-7.4-4.4 5.2z" />
      </svg>
      <span
        className={cm.cn(
          'text-on-cursor',
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.sp('px', 1.5),
          cm.sp('py', 0.5),
          cm.cornerRadius('default'),
          cm.shadow('sm'),
        )}
        style={{ backgroundColor: `var(${color})` }}
      >
        {name}
      </span>
    </div>
  )
}

/** Handwriting note on a pastel sticky, slightly rotated like a real board. */
function StickyNote({
  color,
  rotate,
  className,
  children,
}: {
  color: string
  rotate: string
  className: string
  children: ReactNode
}) {
  const cm = getClassMap()
  return (
    <div
      className={[
        cm.position('absolute'),
        cm.aspectRatio('square'),
        cm.shadow('md'),
        cm.sp('p', 4),
        cm.cornerRadius('sm'),
        rotate,
        className,
      ].join(' ')}
      style={{ backgroundColor: `var(${color})` }}
    >
      <p
        className={cm.cn(
          cm.fontFamily('handwriting'),
          cm.textColor('on-surface'),
          cm.textSize('xl'),
          cm.lineHeight('tight'),
        )}
      >
        {children}
      </p>
    </div>
  )
}

export function BoardHeroCard({ board }: BoardHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <Link
      to={`/board/${board.id}`}
      aria-label={board.title}
      className={cm.cn(
        'group',
        cm.position('relative'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.w('full'),
        cm.overflow('hidden'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
        cm.shadow('2xl'),
        cm.when({ on: 'hover' }).shadow('xl'),
        cm.transition('shadow'),
      )}
      style={{ aspectRatio: '4 / 3' }}
    >
      {/* Dot-grid canvas surface */}
      <div
        aria-hidden="true"
        className={cm.cn(cm.inset0, cm.position('absolute'), 'dot-grid', cm.opacity(60))}
      ></div>

      {/* Floating tool toolbar */}
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.position('absolute'),
          cm.offset('top', 4),
          cm.offset('left', '1/2'),
          cm.translateX('-1/2'),
          cm.zIndex(20),
          cm.bgColor('surface', 90),
          cm.backdropBlur('md'),
          cm.sp('px', 4),
          cm.sp('py', 2),
          cm.cornerRadius('full'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(8),
            cm.h(8),
            cm.cornerRadius('default'),
            cm.bgColor('surface-container-high'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>near_me</span>
        </span>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(8),
            cm.h(8),
            cm.cornerRadius('default'),
            cm.bgColor('primary'),
            cm.textColor('white'),
            cm.shadow('sm'),
          )}
        >
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
            sticky_note_2
          </span>
        </span>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(8),
            cm.h(8),
            cm.cornerRadius('default'),
            cm.bgColor('surface-container-high'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>edit</span>
        </span>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(8),
            cm.h(8),
            cm.cornerRadius('default'),
            cm.bgColor('surface-container-high'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>title</span>
        </span>
      </div>

      {/* Sticky notes */}
      <StickyNote
        color="--color-sticky-yellow"
        rotate="-rotate-3"
        className={cm.cn(
          cm.offset('top', 10),
          cm.offset('left', 8),
          cm.w(36),
          cm.when({ from: 'md' }).w(40),
        )}
      >
        {t('boardHeroCard.noteYellow', {}, { defaultValue: 'Redesign landing page header' })}
      </StickyNote>
      <StickyNote
        color="--color-sticky-pink"
        rotate="rotate-3"
        className={cm.cn(
          cm.offset('top', '1/3'),
          cm.offset('right', 8),
          cm.w(36),
          cm.when({ from: 'md' }).w(44),
        )}
      >
        {t('boardHeroCard.notePink', {}, { defaultValue: 'Need more contrast here!' })}
      </StickyNote>
      <StickyNote
        color="--color-sticky-blue"
        rotate="-rotate-1"
        className={cm.cn(
          cm.offset('bottom', 28),
          cm.offset('left', 16),
          cm.when({ from: 'md' }).offset('left', 24),
          cm.w(32),
          cm.when({ from: 'md' }).w(36),
        )}
      >
        {t('boardHeroCard.noteBlue', {}, { defaultValue: 'Add animation' })}
      </StickyNote>

      {/* Hand-drawn connectors + shapes */}
      <svg
        aria-hidden="true"
        className={cm.cn(
          cm.inset0,
          cm.position('absolute'),
          cm.w('full'),
          cm.h('full'),
          cm.pointerEvents('none'),
        )}
        viewBox="0 0 400 300"
        preserveAspectRatio="none"
      >
        <path
          d="M 180 120 Q 250 80 320 150"
          fill="none"
          stroke="var(--color-secondary)"
          strokeDasharray="5,5"
          strokeWidth="3"
        />
        <polygon fill="var(--color-secondary)" points="315,145 325,155 310,160" />
        <circle
          cx="280"
          cy="220"
          r="40"
          fill="none"
          stroke="var(--color-canvas-accent)"
          strokeWidth="4"
          opacity="0.5"
        />
      </svg>
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.fontFamily('handwriting'),
          cm.textColor('canvas-accent'),
          cm.textSize('3xl'),
          cm.fontWeight('bold'),
          cm.rotate(-12),
          cm.position('absolute'),
          cm.offset('top', '2/5'),
          cm.offset('left', '2/5'),
        )}
      >
        {t('boardHeroCard.bigIdea', {}, { defaultValue: 'Big Idea!' })}
      </div>

      {/* Multiplayer cursors */}
      <LiveCursor
        color="--color-cursor-pink"
        name="Ari"
        className={cm.cn(cm.offset('bottom', '2/3'), cm.offset('right', 4), cm.zIndex(10))}
      />
      <LiveCursor
        color="--color-cursor-cyan"
        name="Jin"
        className={cm.cn(cm.offset('bottom', 40), cm.offset('left', 10), cm.zIndex(10))}
      />
      <LiveCursor
        color="--color-cursor-orange"
        name="Maya"
        className={cm.cn(cm.offset('top', '1/2'), cm.offset('left', '1/2'), cm.zIndex(10))}
      />

      {/* Board data bar — the real, linkable payload */}
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.position('absolute'),
          cm.offset('bottom', 4),
          cm.offset('left', 4),
          cm.offset('right', 4),
          cm.zIndex(20),
          cm.bgColor('surface', 85),
          cm.backdropBlur('md'),
          cm.sp('px', 4),
          cm.sp('py', 2.5),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.minW(0))}>
          <span className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.textSize('xs'))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.uppercase,
                cm.trackingWide,
                cm.textColor('on-surface-variant'),
              )}
            >
              {board.projectCode ??
                t('boardHeroCard.eyebrow', {}, { defaultValue: 'Active board' })}
            </span>
            <span
              className={cm.cn(cm.h('px'), cm.w(6), cm.bgColor('outline-variant', 40))}
              aria-hidden="true"
            ></span>
            <span
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
                cm.textTruncate,
              )}
            >
              {board.updatedLabel}
            </span>
          </span>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('base'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {board.title}
          </span>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexShrink(0))}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('primary'),
              cm.textColor('white'),
            )}
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>group</span>
            {t(
              'boardHeroCard.activeCollaborators',
              { count: board.activeCollaborators },
              { defaultValue: '{{count}} active' },
            )}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('surface-container-high'),
              cm.textColor('on-surface'),
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('flex'),
            )}
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
              edit_square
            </span>
            {t('boardHeroCard.openCanvas', {}, { defaultValue: 'Open canvas' })}
          </span>
        </div>
      </div>
    </Link>
  )
}

export default BoardHeroCard
