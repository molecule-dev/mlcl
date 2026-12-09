import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface StoryHeroCardProps {
  id: string
  headline: string
  excerpt?: string
  topic?: string
  topicSlug?: string
  sourceCount?: number
  publishedAt?: string
  imageUrl?: string | null
  /** Show a "Breaking" or "Trending" eyebrow above the headline. */
  eyebrow?: string
  eyebrowTone?: 'breaking' | 'trending' | 'default'
}

function fmtAgo(iso?: string): string {
  if (!iso) return ''
  const ms = Date.now() - new Date(iso).getTime()
  const min = Math.round(ms / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr}h ago`
  const day = Math.round(hr / 24)
  return `${day}d ago`
}

/**
 * Editorial gradient hero card — full-bleed image with dark gradient overlay,
 * frosted topic pill, oversized serif headline, source-count chip in
 * frosted glass, decorative blurred orbs.
 *
 * Translated from personal-finance's NetWorthCard.tsx (gradient + orbs +
 * frosted-glass pill) merged with blog's HeroSection editorial typography.
 */
export function StoryHeroCard({
  id,
  headline,
  excerpt,
  topic,
  topicSlug,
  sourceCount,
  publishedAt,
  imageUrl,
  eyebrow,
  eyebrowTone = 'default',
}: StoryHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const eyebrowBg =
    eyebrowTone === 'breaking'
      ? cm.cn(cm.bgColor('error'), cm.textColor('white'))
      : eyebrowTone === 'trending'
        ? cm.cn(cm.bgColor('secondary-dark'), cm.textColor('white'))
        : cm.cn(cm.bgColor('surface', 20), cm.backdropBlur('md'), cm.textColor('white'))

  return (
    <Link
      to={`/stories/${id}`}
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.minH({ px: 360 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
        'group',
        cm.when({ on: 'hover' }).shadow('2xl'),
        cm.when({ on: 'hover' }).shadowColor('primary', 30),
        cm.transition('all'),
      )}
    >
      {/* Cover image (if provided) sits behind the gradient at low opacity */}
      {imageUrl && (
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.bgSize('cover'),
            cm.bgPosition('center'),
            cm.opacity(30),
            cm.mixBlend('overlay'),
          )}
          style={{ backgroundImage: `url(${imageUrl})` }}
        />
      )}

      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        {(eyebrow || topic) && (
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 4))}>
            {eyebrow && (
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  eyebrowBg,
                )}
              >
                {eyebrow}
              </span>
            )}
            {topic && (
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                )}
              >
                {topic}
              </span>
            )}
          </div>
        )}
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.sp('mb', 4),
            cm.fontFamily('headline'),
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.when({ from: 'lg' }).textSize('5xl'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 1.05 }),
          )}
        >
          {headline}
        </h2>
        {excerpt && (
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.textColor('white', 85),
              cm.maxW('2xl'),
              cm.lineHeight('relaxed'),
              cm.lineClamp(3),
            )}
          >
            {excerpt}
          </p>
        )}
      </div>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
          cm.sp('mt', 8),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        {sourceCount !== undefined && sourceCount > 0 && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              groups
            </span>
            {t(
              'storyHeroCard.sourceCount',
              { count: sourceCount },
              { defaultValue: '{{count}} sources covering this story' },
            )}
          </span>
        )}
        {publishedAt && (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('white', 70),
              cm.fontWeight('medium'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {fmtAgo(publishedAt)}
          </span>
        )}
        {topicSlug && (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('white', 80),
              cm.fontWeight('bold'),
              cm.sp('ml', 'auto'),
              cm.when({ group: 'hover' }).translateX(1),
              cm.transition('transform'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
            )}
          >
            {t('storyHeroCard.readStory', {}, { defaultValue: 'Read the spectrum' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              arrow_forward
            </span>
          </span>
        )}
      </div>

      {/* Decorative blurred orbs (translated from NetWorthCard) */}
      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', 10),
          cm.offset('top', 10),
          cm.bgColor('secondary', 30),
          cm.blur('xl'),
          cm.pointerEvents('none'),
        )}
      />
    </Link>
  )
}

export default StoryHeroCard
