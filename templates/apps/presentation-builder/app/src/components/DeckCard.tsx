import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CollaboratorStack } from './CollaboratorStack.js'

/**
 * Deck grid tile — rendered on /decks. Stylised 16:9 stage thumbnail
 * (deep-navy slide canvas with title slide preview + chart) above title +
 * folder + last-edited meta with a collaborator stack pill.
 *
 * Translated from design-canvas's ProjectCard.tsx — kept the rounded-xl
 * shadow-sm card chrome + hover-lift treatment, swapped vector tools for a
 * presenter-stage preview matching Overture's brand.
 */
export interface DeckCardProps {
  deck: {
    id: string
    title: string
    folder?: string
    /** Human-readable label (e.g. "Edited 4 min ago"). */
    updatedLabel: string
    /** Number of slides in the deck. */
    slideCount: number
    /** Visibility — drives the badge in the top-right of the thumb. */
    visibility?: 'private' | 'shared' | 'public'
    /** Optional theme accent color used for the title bar in the preview. */
    themeColor?: string
    /** Status pill (Editing / Ready / Reviewing / Archived). */
    status?: 'editing' | 'ready' | 'reviewing' | 'archived'
    collaborators: Array<{
      id: string
      name: string
      avatarColor: string
      online?: boolean
    }>
  }
}

const VISIBILITY_ICONS: Record<NonNullable<DeckCardProps['deck']['visibility']>, string> = {
  private: 'lock',
  shared: 'group',
  public: 'public',
}

const STATUS_STYLE: Record<
  NonNullable<DeckCardProps['deck']['status']>,
  { bg: string; label: string }
> = {
  editing: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('warning', 15),
        getClassMap().textColor('warning'),
      )
    },
    label: 'Editing',
  },
  ready: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary', 15),
        getClassMap().textColor('tertiary'),
      )
    },
    label: 'Ready',
  },
  reviewing: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('primary', 15),
        getClassMap().textColor('primary'),
      )
    },
    label: 'Reviewing',
  },
  archived: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    label: 'Archived',
  },
}

export function DeckCard({ deck }: DeckCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visibilityIcon = VISIBILITY_ICONS[deck.visibility ?? 'private']
  const themeColor = deck.themeColor ?? 'var(--mol-color-primary)'
  const status = deck.status ? STATUS_STYLE[deck.status] : null

  return (
    <Link
      to={`/decks/${deck.id}/edit`}
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
        cm.overflow('hidden'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
        cm.duration(200),
      )}
    >
      <div
        className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}
        style={{ aspectRatio: '16 / 9', backgroundColor: 'var(--color-slide-canvas)' }}
      >
        <svg
          viewBox="0 0 320 180"
          preserveAspectRatio="xMidYMid meet"
          className={cm.cn(cm.w('full'), cm.h('full'))}
        >
          <defs>
            <pattern
              id={`dc-grid-${deck.id}`}
              x="0"
              y="0"
              width="14"
              height="14"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1.5" cy="1.5" r="0.8" fill="rgba(255,255,255,0.08)" />
            </pattern>
            <linearGradient id={`dc-stage-${deck.id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--color-slide-canvas-deep)" />
              <stop offset="100%" stopColor="var(--color-slide-canvas)" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill={`url(#dc-stage-${deck.id})`} />
          <rect width="320" height="180" fill={`url(#dc-grid-${deck.id})`} />
          {/* slide title */}
          <rect x="40" y="48" width="180" height="14" rx="4" fill={themeColor} />
          {/* slide subtitle */}
          <rect x="40" y="68" width="120" height="6" rx="2" fill="#ffffff" fillOpacity="0.6" />
          {/* chart */}
          <path
            d="M40 130 L75 116 L110 122 L145 100 L180 108 L215 84 L250 90 L280 70"
            stroke="var(--mol-color-secondary)"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="280" cy="70" r="4" style={{ fill: 'var(--mol-color-secondary)' }} />
          {/* slide number */}
          <text
            x="280"
            y="160"
            style={{ fill: 'var(--color-slide-text-dim)' }}
            fontFamily="Inter"
            fontSize="9"
            fontWeight="600"
            textAnchor="end"
          >
            01 / {String(deck.slideCount).padStart(2, '0')}
          </text>
        </svg>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.roundedFull,
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('right', 3),
            cm.bgColor('surface', 85),
            cm.backdropBlur('md'),
            cm.textColor('on-surface'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textSize({ px: 10 }),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>{visibilityIcon}</span>
          {t(
            `deckCard.visibility.${deck.visibility ?? 'private'}`,
            {},
            { defaultValue: deck.visibility ?? 'private' },
          )}
        </span>
        {status && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.fontWeight('bold'),
              cm.position('absolute'),
              cm.offset('top', 3),
              cm.offset('left', 3),
              cm.backdropBlur('md'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              status.bg,
            )}
          >
            <span
              className={cm.cn(
                cm.w(1.5),
                cm.h(1.5),
                cm.cornerRadius('full'),
                cm.bgColor('current'),
              )}
            ></span>
            {t(`deckCard.status.${deck.status}`, {}, { defaultValue: status.label })}
          </span>
        )}
      </div>
      <div className={cm.cn(cm.sp('p', 5), cm.stack(3))}>
        <div className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(1))}>
          {deck.folder && (
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {deck.folder}
            </span>
          )}
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
              cm.textTruncate,
            )}
          >
            {deck.title}
          </h3>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
          <CollaboratorStack collaborators={deck.collaborators} max={4} />
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>schedule</span>
            {deck.updatedLabel}
          </span>
        </div>
      </div>
    </Link>
  )
}

export default DeckCard
