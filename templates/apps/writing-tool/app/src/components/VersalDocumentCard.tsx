import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type VersalDocumentStatus = 'draft' | 'published' | 'archived'

export interface VersalDocument {
  id: string
  /** Document title — Charter-Georgia serif. */
  title: string
  /** First-paragraph excerpt. */
  excerpt: string
  /** Pretty timestamp, e.g. "2 hours ago". */
  updatedAtLabel: string
  /** Collection / folder this doc belongs to. */
  collection?: string
  /** Tag list. */
  tags?: ReadonlyArray<string>
  /** Word count. */
  wordCount?: number
  /** Approx. reading time in minutes. */
  readingMinutes?: number
  /** Workflow status. */
  status?: VersalDocumentStatus
  /** Pinned / favorited flag. */
  pinned?: boolean
}

interface VersalDocumentCardProps {
  doc: VersalDocument
  /** Compact mode for tighter grid layouts (Stats, sidebar). */
  density?: 'comfortable' | 'compact'
}

const STATUS_TONE: Record<VersalDocumentStatus, string> = {
  get draft() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 10),
      getClassMap().textColor('primary'),
    )
  },
  get published() {
    return getClassMap().cn(
      getClassMap().bgColor('emerald-500', 10),
      getClassMap().textColor('success'),
    )
  },
  get archived() {
    return getClassMap().cn(
      getClassMap().bgColor('slate-500', 10),
      getClassMap().textColor('foreground-secondary'),
    )
  },
}

/**
 * Editorial document card — Charter-Georgia title, body excerpt, status
 * pill, and a left "spine" accent stripe that picks up the violet brand
 * on hover.
 *
 * Translated from note-taking's VersoNoteCard (editorial typography +
 * hover spine). Used by Library (master list), Stats (per-document
 * progress) and the Editor sidebar's recent-docs rail.
 */
export function VersalDocumentCard({ doc, density = 'comfortable' }: VersalDocumentCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const compact = density === 'compact'
  const status = doc.status ?? 'draft'

  return (
    <Link
      to={`/editor/${doc.id}`}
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
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          {doc.collection ? (
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.32 }),
                cm.textColor('on-surface-variant', 80),
              )}
            >
              {doc.collection}
            </span>
          ) : null}
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              STATUS_TONE[status],
            )}
          >
            {t(`versalDocumentCard.status.${status}`, {}, { defaultValue: status })}
          </span>
        </div>
        {doc.pinned ? (
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }), cm.textColor('primary'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-label={t('versalDocumentCard.pinned', {}, { defaultValue: 'Pinned' })}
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
          fontFamily:
            'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
        }}
      >
        {doc.title}
      </h3>

      {doc.excerpt ? (
        <p
          className={cm.cn(
            compact ? cm.textSize({ px: 13 }) : cm.textSize('sm'),
            cm.sp('mt', 2),
            cm.textColor('on-surface-variant'),
            cm.lineHeight('relaxed'),
            cm.lineClamp(3),
          )}
          style={{
            fontFamily:
              'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
          }}
        >
          {doc.excerpt}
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
          <span className={cm.cn(cm.textTruncate)}>{doc.updatedAtLabel}</span>
          {doc.wordCount && doc.wordCount > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <span className={cm.cn(cm.whiteSpace('nowrap'))}>
                {t(
                  'common.countWords',
                  { count: doc.wordCount },
                  { defaultValue: '{{count}} words' },
                )}
              </span>
            </>
          ) : null}
          {doc.readingMinutes && doc.readingMinutes > 0 ? (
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
                  timer
                </span>
                {t(
                  'versalDocumentCard.readingTime',
                  { minutes: doc.readingMinutes },
                  { defaultValue: '{{minutes}} min read' },
                )}
              </span>
            </>
          ) : null}
        </div>
        {doc.tags?.length ? (
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.flexWrap('wrap'),
              cm.justifyContent('end'),
            )}
          >
            {doc.tags.slice(0, 3).map((tag) => (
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

export default VersalDocumentCard
