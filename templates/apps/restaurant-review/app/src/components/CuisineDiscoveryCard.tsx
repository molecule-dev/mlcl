/**
 * Image-led cuisine discovery card — full-bleed `4:3` photograph with a
 * dark gradient scrim, large serif cuisine name bottom-left, and a small
 * accent saffron-gold pill in the top-left for editorial framing
 * ("trending", "comfort", "celebration").
 *
 * Translated from hotel-booking's DestinationDiscoveryCard.tsx (full-
 * bleed image + dark overlay + bottom-anchored title) — same chrome,
 * but the brand pill uses Morsel's saffron-gold accent and the CTA
 * reveals on hover with the brand crimson.
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Cuisine {
  id: string
  name: string
  subtitle: string
  thumbnail: string
  pill?: string
  emoji?: string
  href?: string
}

export function CuisineDiscoveryCard({ cuisine }: { cuisine: Cuisine }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const href = cuisine.href ?? `/discover?q=${encodeURIComponent(cuisine.name)}`
  return (
    <Link
      to={href}
      className={cm.cn(
        'group',
        cm.position('relative'),
        cm.aspectRatio([4, 3]),
        cm.display('block'),
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('2xl'),
        cm.transition('all'),
      )}
    >
      <img
        src={cuisine.thumbnail}
        alt={t(
          'cuisineDiscoveryCard.imageAlt',
          { name: cuisine.name },
          { defaultValue: '{{name}} cuisine' },
        )}
        className={cm.cn(
          cm.w('full'),
          cm.h('full'),
          cm.position('absolute'),
          cm.inset(0),
          cm.objectFit('cover'),
          cm.transition('transform'),
          cm.duration(700),
          cm.when({ group: 'hover' }).scale(110),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.gradientDirection('t'),
          cm.gradientFrom('black', 80),
          cm.gradientVia('black', 30),
          cm.gradientTo('transparent'),
        )}
        aria-hidden="true"
      />
      {cuisine.pill ? (
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.position('absolute'),
            cm.offset('top', 4),
            cm.offset('left', 4),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.cornerRadius('full'),
            cm.bgColor('accent'),
            cm.textColor('on-secondary'),
            cm.backdropBlur('md'),
            cm.shadow('sm'),
          )}
        >
          {cuisine.pill}
        </span>
      ) : null}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0, 'x'),
          cm.offset('bottom', 0),
          cm.sp('p', 6),
        )}
      >
        <h3
          className={cm.cn(cm.textSize('3xl'), cm.textColor('white'), cm.lineHeight('tight'))}
          style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
        >
          {cuisine.emoji ? <span className={cm.sp('mr', 2)}>{cuisine.emoji}</span> : null}
          {cuisine.name}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 1),
            cm.textColor('white', 85),
            cm.lineClamp(2),
          )}
        >
          {cuisine.subtitle}
        </p>
        <span
          className={cm.cn(
            cm.sp('mt', 3),
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('accent'),
            cm.opacity(0),
            cm.when({ group: 'hover' }).opacity(100),
            cm.transition('opacity'),
          )}
        >
          {t('cuisineDiscoveryCard.exploreCta', {}, { defaultValue: 'Browse spots' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_forward
          </span>
        </span>
      </div>
    </Link>
  )
}
