/**
 * Forest-teal gradient hero with embedded venue search form for the
 * Landing and Search pages. Decorative copper-orb glow, frosted-glass
 * search bar overlay, brand-headline in DM Sans extrabold, and a trust
 * strip naming the things venue planners actually care about.
 *
 * Translated from hotel-booking's SojournHeroSearchCard.tsx — same
 * gradient + decorative-orb composition, with the search-form segments
 * adapted to Alcove's space-type / capacity / hourly-or-daily axes
 * called out in DESIGN.md.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'

const SPACE_TYPES = [
  { value: '', labelKey: 'any', defaultLabel: 'Any space' },
  { value: 'studio', labelKey: 'studio', defaultLabel: 'Studio' },
  { value: 'loft', labelKey: 'loft', defaultLabel: 'Loft' },
  { value: 'rooftop', labelKey: 'rooftop', defaultLabel: 'Rooftop' },
  { value: 'garden', labelKey: 'garden', defaultLabel: 'Garden' },
  { value: 'banquet', labelKey: 'banquet', defaultLabel: 'Banquet hall' },
] as const

export function AlcoveHeroSearchCard({ compact = false }: { compact?: boolean }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [location, setLocation] = useState('')
  const [spaceType, setSpaceType] = useState('')
  const [date, setDate] = useState('')
  const [guests, setGuests] = useState(20)

  function search(e: React.FormEvent) {
    e.preventDefault()
    const q = new URLSearchParams()
    if (location) q.set('q', location)
    if (spaceType) q.set('type', spaceType)
    if (date) q.set('date', date)
    q.set('guests', String(guests))
    navigate(`/search?${q.toString()}`)
  }

  return (
    <section
      className={cm.cn(
        cm.sp('p', compact ? 6 : 10),
        cm.flex({ direction: 'col', justify: 'between' }),
        compact ? cm.minH({ px: 200 }) : cm.minH({ px: 520 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('forest-deep'),
        cm.gradientTo('primary'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('on-primary'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('top', -24),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.w(64),
          cm.h(64),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('left', -20),
          cm.offset('bottom', -20),
          cm.bgColor('accent', 30),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />

      {!compact ? (
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.maxW('2xl'))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.sp('mb', 4),
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.letterSpacing({ em: 0.25 }),
              cm.textTransform('uppercase'),
              cm.textColor('accent'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              auto_awesome
            </span>
            {t(
              'alcoveHeroSearchCard.eyebrow',
              {},
              { defaultValue: 'Hand-vetted spaces · Instant booking' },
            )}
          </span>
          <h1
            className={cm.cn(
              cm.sp('mb', 4),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('6xl'),
              cm.when({ from: 'lg' }).textSize('7xl'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 0.95 }),
              cm.fontWeight('extrabold'),
            )}
            style={{ fontFamily: '"DM Sans", system-ui, sans-serif' }}
          >
            {t('alcoveHeroSearchCard.title', {}, { defaultValue: 'Every space, a story.' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.maxW('xl'),
              cm.textColor('on-primary', 85),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'alcoveHeroSearchCard.subtitle',
              { tagline: APP_TAGLINE },
              {
                defaultValue:
                  'Curated venues for meetings, photoshoots, workshops, and gatherings — transparently priced by the hour or by the day.',
              },
            )}
          </p>
        </div>
      ) : null}

      <form
        onSubmit={search}
        className={cm.cn(
          cm.sp('p', 3),
          cm.sp('mt', compact ? 0 : 8),
          cm.position('relative'),
          cm.zIndex(10),
          cm.display('grid'),
          cm.gridColumns(1),
          cm
            .when({ from: 'md' })
            .gridTemplate([{ fr: 1.4 }, { fr: 1 }, { fr: 1 }, { fr: 0.9 }, 'auto']),
          cm.gap(2),
          cm.bgColor('surface', 95),
          cm.backdropBlur('xl'),
          cm.cornerRadius('2xl'),
          cm.shadow('2xl'),
          cm.textColor('on-surface'),
        )}
      >
        <label
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.display('flex'),
            cm.flexDirection('col'),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('alcoveHeroSearchCard.locationLabel', {}, { defaultValue: 'Where' })}
          </span>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={t(
              'alcoveHeroSearchCard.locationPlaceholder',
              {},
              { defaultValue: 'City or neighborhood' },
            )}
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.outline('none'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
            )}
            aria-label={t('form.location', {}, { defaultValue: 'Location' })}
          />
        </label>
        <label
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('alcoveHeroSearchCard.typeLabel', {}, { defaultValue: 'Space' })}
          </span>
          <select
            value={spaceType}
            onChange={(e) => setSpaceType(e.target.value)}
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.outline('none'),
            )}
            aria-label={t('alcoveHeroSearchCard.typeAria', {}, { defaultValue: 'Space type' })}
          >
            {SPACE_TYPES.map((s) => (
              <option key={s.value || 'any'} value={s.value}>
                {t(`alcoveHeroSearchCard.type.${s.labelKey}`, {}, { defaultValue: s.defaultLabel })}
              </option>
            ))}
          </select>
        </label>
        <label
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('alcoveHeroSearchCard.dateLabel', {}, { defaultValue: 'Date' })}
          </span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.outline('none'),
            )}
            aria-label={t('alcoveHeroSearchCard.dateAria', {}, { defaultValue: 'Booking date' })}
          />
        </label>
        <label
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('nav.guests', {}, { defaultValue: 'Guests' })}
          </span>
          <input
            type="number"
            value={guests}
            onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
            min={1}
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.outline('none'),
            )}
            aria-label={t('alcoveHeroSearchCard.guestsAria', {}, { defaultValue: 'Guest count' })}
          />
        </label>
        <button
          type="submit"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', gap: 'sm', justify: 'center' }),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('xl'),
            cm.when({ on: 'hover' }).bgColor('primary-container'),
            cm.transition('colors'),
            cm.shadow('lg'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
            search
          </span>
          {t('common.search', {}, { defaultValue: 'Search' })}
        </button>
      </form>

      {!compact ? (
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.sp('mt', 6),
            cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.textSize('sm'),
              cm.textColor('on-primary', 85),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('accent'))}
              aria-hidden="true"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              verified
            </span>
            {t(
              'alcoveHeroSearchCard.trustVetted',
              { appName: APP_NAME },
              { defaultValue: 'Personally vetted by {{appName}} editors' },
            )}
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.textSize('sm'),
              cm.textColor('on-primary', 85),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textColor('accent'))} aria-hidden="true">
              bolt
            </span>
            {t(
              'alcoveHeroSearchCard.trustInstant',
              {},
              { defaultValue: 'Instant confirmation on most spaces' },
            )}
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.textSize('sm'),
              cm.textColor('on-primary', 85),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textColor('accent'))} aria-hidden="true">
              price_check
            </span>
            {t(
              'alcoveHeroSearchCard.trustNoFees',
              {},
              { defaultValue: 'Hourly or daily pricing — no surprises' },
            )}
          </div>
        </div>
      ) : null}
    </section>
  )
}
