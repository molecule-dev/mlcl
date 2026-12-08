/**
 * Image-led destination discovery card — full-bleed `4:3` cover with a
 * dark gradient scrim, large Plus Jakarta Sans display title bottom-left,
 * and a coral accent pill in the top-left ("Editor pick", "Coastal",
 * "Adventure", etc.) for editorial framing.
 *
 * Translated from travel-booking's DestinationDiscoveryCard.tsx — same
 * full-bleed photographic treatment, but the type comes through Plus
 * Jakarta Sans (per Waypoint DESIGN.md), and the "Add to trip" CTA pill
 * appears on hover so a planner can pull a destination into a trip in a
 * single click.
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface Destination {
  id: string
  name: string
  region: string
  blurb: string
  thumbnail: string
  pill?: string
  trip_count?: number
}

export function DestinationOrbCard({ destination }: { destination: Destination }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <Link
      to={`/trips/new?destination=${encodeURIComponent(destination.name)}&country=${encodeURIComponent(destination.region.split(/[·•]/)[0]?.trim() ?? '')}&from=${encodeURIComponent(destination.id)}`}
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
      data-testid={`destination-orb-card-${destination.id}`}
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
      <div
        className={cm.cn(
          cm.w(40),
          cm.h(40),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', -12),
          cm.offset('top', -12),
          cm.bgColor('accent', 30),
          cm.blur('3xl'),
          cm.opacity(0),
          cm.when({ group: 'hover' }).opacity(100),
          cm.transition('opacity'),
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
            cm.textColor('on-primary'),
            cm.backdropBlur('md'),
          )}
        >
          {destination.pill}
        </span>
      ) : null}
      {typeof destination.trip_count === 'number' && destination.trip_count > 0 ? (
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.position('absolute'),
            cm.offset('top', 4),
            cm.offset('right', 4),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 95),
            cm.textColor('on-surface'),
            cm.backdropBlur('md'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
            luggage
          </span>
          {t(
            'destinationOrbCard.tripCount',
            { count: destination.trip_count },
            { defaultValue: '{{count}} trips' },
          )}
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
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.25 }),
            cm.textColor('white', 80),
          )}
        >
          {destination.region}
        </p>
        <h3
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.sp('mt', 1),
            cm.textColor('white'),
            cm.lineHeight('tight'),
            cm.letterSpacing('tight'),
          )}
          style={{ fontFamily: 'var(--font-headline)' }}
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
          {destination.blurb}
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
          {t('destinationOrbCard.exploreCta', {}, { defaultValue: 'Add to a trip' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            add_circle
          </span>
        </span>
      </div>
    </Link>
  )
}
