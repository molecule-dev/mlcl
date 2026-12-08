import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type DocumentStatus, DocumentStatusPill } from './DocumentStatusPill.js'

/**
 * Editorial card for a single document. Top half is a Lora-serif italic
 * preview snippet on a soft purple wash with a fade-out gradient; bottom
 * half holds the title, word count, and elapsed time. Hover lifts and
 * tints the title primary.
 *
 * Translated from blog/ArticleListItem.tsx + personal-finance hover pattern.
 */
export interface DocumentCardData {
  id: string
  title: string
  excerpt: string
  status: DocumentStatus
  wordCount: number
  /** Pre-formatted relative time, e.g. "2 hrs ago" or "Yesterday". */
  updatedRelative: string
  /** Optional 0-100 SEO score, rendered as a tiny badge when present. */
  seoScore?: number
}

export interface DocumentCardProps {
  document: DocumentCardData
}

function seoTone(score: number): { label: string; classes: string } {
  const cm = getClassMap()
  if (score >= 80)
    return {
      label: 'EXCELLENT',
      classes: cm.cn(cm.bgColor('success-container'), cm.textColor('on-success-container')),
    }
  if (score >= 60)
    return {
      label: 'GOOD',
      classes: cm.cn(cm.bgColor('info-container'), cm.textColor('on-info-container')),
    }
  if (score >= 40)
    return {
      label: 'FAIR',
      classes: cm.cn(cm.bgColor('secondary-container'), cm.textColor('on-secondary-container')),
    }
  return {
    label: 'POOR',
    classes: cm.cn(cm.bgColor('error-container'), cm.textColor('on-error-container')),
  }
}

export function DocumentCard({ document }: DocumentCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tone = document.seoScore !== undefined ? seoTone(document.seoScore) : null
  return (
    <Link
      to={`/documents/${document.id}`}
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        'group',
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
        cm.bgColor('surface'),
        cm.overflow('hidden'),
        cm.transition('transform'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
      )}
    >
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.h(32),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface-container-low'),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textMuted,
            cm.fontFamily('serif'),
            cm.italic,
            cm.lineHeight('relaxed'),
            cm.lineClamp(4),
          )}
        >
          {document.excerpt}
        </p>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0, 'x'),
            cm.offset('bottom', 0),
            cm.h(12),
            cm.gradientDirection('t'),
            cm.gradientFrom('surface-container-low'),
            cm.gradientTo('transparent'),
          )}
        />
        <div className={cm.cn(cm.position('absolute'), cm.offset('right', 3), cm.offset('top', 3))}>
          <DocumentStatusPill status={document.status} />
        </div>
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ direction: 'col', justify: 'between' }),
          cm.flex1,
        )}
      >
        <h3
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('base'),
            cm.fontFamily('serif'),
            cm.textColor('on-surface'),
            cm.lineClamp(2),
            cm.lineHeight('snug'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {document.title}
        </h3>
        <div className={cm.cn(cm.sp('mt', 4), cm.flex({ align: 'center', justify: 'between' }))}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.textMuted,
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              format_align_left
            </span>
            {t(
              'common.countWords',
              { count: document.wordCount.toLocaleString() },
              { defaultValue: '{{count}} words' },
            )}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.textMuted,
            )}
          >
            {tone ? (
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('px', 2),
                  cm.roundedFull,
                  cm.textSize({ px: 9 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('py', 0.5),
                  tone.classes,
                )}
                title={t(
                  'documentCard.seoScoreTitle',
                  { score: document.seoScore ?? 0 },
                  { defaultValue: 'SEO score: {{score}}/100' },
                )}
              >
                {document.seoScore}
              </span>
            ) : null}
            <span>{document.updatedRelative}</span>
          </span>
        </div>
      </div>
    </Link>
  )
}

export default DocumentCard
