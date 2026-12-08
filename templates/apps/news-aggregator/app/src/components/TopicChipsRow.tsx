import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Topic {
  slug: string
  label: string
  /** Optional Material Symbols glyph name. */
  icon?: string
  /** Optional accent tint for the topic chip. */
  tint?: 'tech' | 'business' | 'science' | 'sports' | 'entertainment' | 'world' | 'culture'
  /** Story count rendered as a small badge inside the chip. */
  storyCount?: number
}

interface TopicChipsRowProps {
  topics: ReadonlyArray<Topic>
  /** Slug of the currently-active topic (renders the active treatment). */
  activeSlug?: string | null
  /** Optional eyebrow heading rendered above the row. */
  heading?: string
}

const TINT_BG: Record<NonNullable<Topic['tint']>, string> = {
  get tech() {
    return getClassMap().cn(
      getClassMap().bgColor('blue-500', 15),
      getClassMap().textColor('blue-800'),
      getClassMap().when({ dark: true }).textColor('blue-600'),
      getClassMap().when({ on: 'hover' }).bgColor('blue-500', 25),
    )
  },
  get business() {
    return getClassMap().cn(
      getClassMap().bgColor('emerald-500', 15),
      getClassMap().textColor('emerald-800'),
      getClassMap().when({ dark: true }).textColor('success'),
      getClassMap().when({ on: 'hover' }).bgColor('emerald-500', 25),
    )
  },
  get science() {
    return getClassMap().cn(
      getClassMap().bgColor('violet-500', 15),
      getClassMap().textColor('violet-700'),
      getClassMap().when({ on: 'hover' }).bgColor('violet-500', 25),
    )
  },
  get sports() {
    return getClassMap().cn(
      getClassMap().bgColor('amber-500', 15),
      getClassMap().textColor('amber-800'),
      getClassMap().when({ dark: true }).textColor('warning'),
      getClassMap().when({ on: 'hover' }).bgColor('amber-500', 25),
    )
  },
  get entertainment() {
    return getClassMap().cn(
      getClassMap().bgColor('pink-500', 15),
      getClassMap().textColor('pink-800'),
      getClassMap().when({ dark: true }).textColor('pink-600'),
      getClassMap().when({ on: 'hover' }).bgColor('pink-500', 25),
    )
  },
  get world() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 15),
      getClassMap().textColor('primary-dark'),
      getClassMap().when({ dark: true }).textColor('primary'),
      getClassMap().when({ on: 'hover' }).bgColor('primary', 25),
    )
  },
  get culture() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 15),
      getClassMap().textColor('orange-800'),
      getClassMap().when({ dark: true }).textColor('secondary'),
      getClassMap().when({ on: 'hover' }).bgColor('secondary', 25),
    )
  },
}

/**
 * Horizontal-scrolling pill row of news topics. Active pill renders with the
 * brand gradient; idle pills carry a tint-coded background per topic family.
 *
 * Translated from blog's TopicsRow.tsx editorial chip pattern + DESIGN.md
 * §"Category Pill" sizing rules.
 */
export function TopicChipsRow({ topics, activeSlug, heading }: TopicChipsRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (topics.length === 0) return null

  return (
    <section className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
      {heading && (
        <h2
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {heading}
        </h2>
      )}
      <nav
        aria-label={t('topicChipsRow.ariaLabel', {}, { defaultValue: 'Browse topics' })}
        className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }), cm.sp('mx', -1))}
      >
        {topics.map((topic) => {
          const isActive = activeSlug === topic.slug
          const tintClasses = topic.tint
            ? TINT_BG[topic.tint]
            : cm.cn(
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
              )
          return (
            <Link
              key={topic.slug}
              to={`/topics/${topic.slug}`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.roundedFull,
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.minH({ px: 40 }),
                cm.transition('all'),
                isActive
                  ? cm.cn(
                      cm.gradientDirection('r'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('primary', 80),
                      cm.textColor('white'),
                      cm.shadow('md'),
                      cm.shadowColor('primary', 20),
                    )
                  : tintClasses,
              )}
            >
              {topic.icon && (
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  {topic.icon}
                </span>
              )}
              <span>{topic.label}</span>
              {topic.storyCount !== undefined && (
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.roundedFull,
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                    cm.textColor('on-surface'),
                    isActive ? cm.bgColor('surface', 25) : cm.bgColor('on-surface', 10),
                  )}
                >
                  {topic.storyCount}
                </span>
              )}
            </Link>
          )
        })}
      </nav>
    </section>
  )
}

export default TopicChipsRow
