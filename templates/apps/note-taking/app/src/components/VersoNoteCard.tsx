import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface VersoNote {
  id: string
  /** Note title — rendered with the editorial serif. */
  title: string
  /** First-paragraph excerpt. */
  excerpt: string
  /** Pretty timestamp, e.g. "2 hours ago". */
  updatedAtLabel: string
  /** Notebook the note belongs to (sidebar parent). */
  notebook?: string
  /** Tag list. */
  tags?: ReadonlyArray<string>
  /** Inbound link / backlink count. */
  backlinkCount?: number
  /** Word count. */
  wordCount?: number
  /** Pinned / favorited flag. */
  pinned?: boolean
}

interface VersoNoteCardProps {
  note: VersoNote
  /** Compact mode — used for grids/lists where vertical room is tight. */
  density?: 'comfortable' | 'compact'
}

/**
 * Editorial note card — serif title, body excerpt, tag chips, and a
 * left "spine" accent stripe that picks up the brand indigo on hover.
 *
 * Translated from blog/ArticleListItem (editorial typography) and
 * personal-finance/ActivityRow (hover lift + accent stripe). Built
 * for grids on Home/Notes/Tags, and the master list on the editor
 * shell middle pane.
 */
export function VersoNoteCard({ note, density = 'comfortable' }: VersoNoteCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const compact = density === 'compact'

  return (
    <Link
      to={`/notes/${note.id}`}
      className={cm.cn(
        compact ? cm.sp('p', 4) : cm.sp('p', 6),
        'group',
        cm.position('relative'),
        cm.display('block'),
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
        cm.duration(200),
      )}
    >
      {/* Spine */}
      <span
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', 0),
          cm.offset('top', 0),
          cm.offset('bottom', 0),
          cm.w(1),
          cm.bgColor('primary', 0),
          cm.when({ group: 'hover' }).bgColor('primary'),
          cm.transition('colors'),
        )}
        aria-hidden="true"
      />

      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 2))}>
        {note.notebook ? (
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.32 }),
              cm.textColor('on-surface-variant', 80),
            )}
          >
            {note.notebook}
          </span>
        ) : (
          <span aria-hidden="true" />
        )}
        {note.pinned ? (
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }), cm.textColor('primary'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-label={t('versoNoteCard.pinned', {}, { defaultValue: 'Pinned' })}
          >
            push_pin
          </span>
        ) : null}
      </div>

      <h3
        className={cm.cn(
          compact ? cm.textSize('lg') : cm.textSize('xl'),
          cm.fontWeight('bold'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
          cm.lineHeight('snug'),
          cm.lineClamp(2),
        )}
        style={{
          fontFamily: 'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
        }}
      >
        {note.title}
      </h3>

      {note.excerpt ? (
        <p
          className={cm.cn(
            compact ? cm.textSize({ px: 13 }) : cm.textSize('sm'),
            cm.sp('mt', 2),
            cm.textColor('on-surface-variant'),
            cm.lineHeight('relaxed'),
            cm.lineClamp(3),
          )}
        >
          {note.excerpt}
        </p>
      ) : null}

      <div
        className={cm.cn(
          cm.sp('mt', 4),
          cm.flex({ align: 'center', justify: 'between' }),
          cm.gap(3),
        )}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.textSize({ px: 11 }),
            cm.textColor('on-surface-variant'),
            cm.fontWeight('semibold'),
            cm.flexFactor(1),
            cm.minW(0),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
            schedule
          </span>
          <span className={cm.cn(cm.textTruncate)}>{note.updatedAtLabel}</span>
          {note.wordCount && note.wordCount > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <span className={cm.cn(cm.whiteSpace('nowrap'))}>
                {t(
                  'common.countWords',
                  { count: note.wordCount },
                  { defaultValue: '{{count}} words' },
                )}
              </span>
            </>
          ) : null}
          {(note.backlinkCount ?? 0) > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={cm.cn(
                  cm.whiteSpace('nowrap'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  link
                </span>
                {note.backlinkCount}
              </span>
            </>
          ) : null}
        </div>
        {note.tags?.length ? (
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.flexWrap('wrap'),
              cm.justifyContent('end'),
            )}
          >
            {note.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                )}
              >
                #{tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </Link>
  )
}

export default VersoNoteCard
