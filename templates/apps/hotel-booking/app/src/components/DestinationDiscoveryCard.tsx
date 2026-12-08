/**
 * Image-led destination discovery card — full-bleed `4:3` hero image with
 * a dark gradient scrim, large serif title bottom-left, and a small
 * accent gold pill in the top-left for editorial framing.
 *
 * Translated from online-store's CategoryCard.tsx (full-bleed image + dark
 * overlay + bottom-anchored title) with photographic DESIGN.md emphasis
 * (Auberge never crops images square — `4:3` is sacred) and the brand's
 * accent gold pill replacing the e-commerce category chip.
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Destination {
  id: string
  name: string
  subtitle: string
  thumbnail: string
  pill?: string
  href?: string
}

export function DestinationDiscoveryCard({ destination }: { destination: Destination }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const href = destination.href ?? `/search?q=${encodeURIComponent(destination.name)}`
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
        src={destination.thumbnail}
        alt={t(
          'common.photographOf',
          { name: destination.name },
          { defaultValue: 'Photograph of {{name}}' },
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
          cm.gradientFrom('black', 75),
          cm.gradientVia('black', 20),
          cm.gradientTo('transparent'),
        )}
        aria-hidden="true"
      />
      {destination.pill ? (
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
            cm.bgColor('accent', 95),
            cm.textColor('on-accent'),
            cm.backdropBlur('md'),
          )}
        >
          {destination.pill}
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
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.textColor('white'),
            cm.lineHeight('tight'),
          )}
          style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
        >
          {destination.name}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 1),
            cm.textColor('white', 85),
            cm.lineClamp(2),
          )}
        >
          {destination.subtitle}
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
          {t('destinationDiscoveryCard.exploreCta', {}, { defaultValue: 'Explore stays' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_forward
          </span>
        </span>
      </div>
    </Link>
  )
}
