/**
 * Editorial circular category tile — full-bleed `4:3` photograph with
 * dark gradient scrim, large category name in DM Sans bold bottom-left,
 * and a copper accent count pill in the top-right.
 *
 * Translated from hotel-booking's DestinationDiscoveryCard.tsx —
 * reused for Alcove's space-type browsing rail (Studios, Lofts, Gardens,
 * Rooftops, Banquet halls, Workshops).
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface VenueCategory {
  id: string
  name: string
  subtitle: string
  thumbnail: string
  count?: number
  href?: string
}

export function CategoryTile({ category }: { category: VenueCategory }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const href = category.href ?? `/search?type=${encodeURIComponent(category.id)}`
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
        src={category.thumbnail}
        alt={t(
          'categoryTile.imageAlt',
          { name: category.name },
          { defaultValue: 'Photograph of a {{name}} space' },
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
      {typeof category.count === 'number' ? (
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.position('absolute'),
            cm.offset('top', 4),
            cm.offset('right', 4),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.cornerRadius('full'),
            cm.bgColor('accent', 95),
            cm.textColor('on-primary'),
            cm.backdropBlur('md'),
            cm.tabularNumbers,
          )}
        >
          {t('categoryTile.count', { count: category.count }, { defaultValue: '{{count}} spaces' })}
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
          style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
        >
          {category.name}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 1),
            cm.textColor('white', 85),
            cm.lineClamp(2),
          )}
        >
          {category.subtitle}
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
          {t('categoryTile.exploreCta', {}, { defaultValue: 'Browse spaces' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_forward
          </span>
        </span>
      </div>
    </Link>
  )
}
