import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BiasIndicator } from './BiasIndicator.js'

interface StoryListItemProps {
  id: string
  headline: string
  excerpt?: string
  topic?: string
  topicSlug?: string
  sourceCount?: number
  /** -1 (left) → 0 (center) → +1 (right) — average bias across covering sources. */
  averageBias?: number
  publishedAt?: string
  imageUrl?: string | null
  /** When true, renders a subtle "saved" indicator dot. */
  saved?: boolean
  /** Whether to render the compact bias meter — the user's `showBiasMeters` pref. Defaults to true. */
  showBias?: boolean
}

function fmtAgo(iso?: string): string {
  if (!iso) return ''
  const ms = Date.now() - new Date(iso).getTime()
  const min = Math.round(ms / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr}h`
  const day = Math.round(hr / 24)
  return `${day}d`
}

/**
 * Editorial story row — left-aligned 16:9 thumbnail (when present), serif
 * headline, byline meta with topic pill + source-count + bias indicator,
 * hover lift transition.
 *
 * Translated from blog's PostListItem editorial pattern, with the
 * source-count + BiasIndicator chips wired to multi-source bias awareness
 * (the signature Vantage feature per DESIGN.md).
 */
export function StoryListItem({
  id,
  headline,
  excerpt,
  topic,
  topicSlug,
  sourceCount,
  averageBias,
  publishedAt,
  imageUrl,
  saved,
  showBias = true,
}: StoryListItemProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <article
      className={cm.cn(
        cm.flex({ gap: 'lg' }),
        cm.sp('p', 5),
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
      )}
    >
      {imageUrl && (
        <Link
          to={`/stories/${id}`}
          className={cm.cn(
            cm.display('hidden'),
            cm.when({ from: 'sm' }).display('block'),
            cm.flexShrink(0),
            cm.cornerRadius('lg'),
            cm.overflow('hidden'),
            cm.w(44),
            cm.aspectRatio([16, 10]),
            cm.bgColor('surface-container-low'),
          )}
        >
          <img
            src={imageUrl}
            // The thumbnail IS the link's only content — an empty alt would
            // leave the link unnamed for screen readers.
            alt={headline}
            loading="lazy"
            className={cm.cn(
              cm.w('full'),
              cm.h('full'),
              cm.objectFit('cover'),
              cm.when({ on: 'hover' }).scale(105),
              cm.transition('transform'),
              cm.duration(300),
            )}
          />
        </Link>
      )}
      <div
        className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.flexFactor(1), cm.minW(0))}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
          {topic && (
            <Link
              to={topicSlug ? `/topics/${topicSlug}` : '/topics'}
              className={cm.cn(
                cm.sp('px', 2),
                cm.roundedFull,
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.minH({ px: 28 }),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('primary', 10),
                cm.textColor('primary-dark'),
                cm.when({ dark: true }).textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('primary', 20),
                cm.transition('colors'),
              )}
              onClick={(e) => e.stopPropagation()}
            >
              {topic}
            </Link>
          )}
          {publishedAt && (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.tabularNumbers,
              )}
            >
              {fmtAgo(publishedAt)}
            </span>
          )}
          {saved && (
            <span
              aria-label={t('common.saved', {}, { defaultValue: 'Saved' })}
              className={cm.cn(cm.iconGlyphFont, cm.textColor('secondary'))}
              style={{ fontSize: '14px', fontVariationSettings: "'FILL' 1" }}
            >
              bookmark
            </span>
          )}
        </div>
        <Link to={`/stories/${id}`} className="group">
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.fontFamily('headline'),
              cm.lineHeight('snug'),
              cm.textColor('on-surface'),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.lineClamp(2),
            )}
          >
            {headline}
          </h3>
        </Link>
        {excerpt && (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
              cm.lineClamp(2),
            )}
          >
            {excerpt}
          </p>
        )}
        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }), cm.sp('mt', 1))}
        >
          {sourceCount !== undefined && sourceCount > 0 && (
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.fontWeight('semibold'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                groups
              </span>
              {t(
                'storyListItem.sourceCount',
                { count: sourceCount },
                { defaultValue: '{{count}} sources' },
              )}
            </span>
          )}
          {showBias && averageBias !== undefined && (
            <BiasIndicator value={averageBias} variant="compact" />
          )}
        </div>
      </div>
    </article>
  )
}

export default StoryListItem
