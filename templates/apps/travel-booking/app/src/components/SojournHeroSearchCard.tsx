/**
 * Full-bleed gradient hero band + overlapping property-search card for the
 * Landing page — `from-secondary` deep-teal to `primary` teal gradient with
 * a 20%-opacity photo overlay in `mix-blend-overlay`, centered DM Sans
 * display headline, and a white search card pulled up over the band's bottom
 * edge (per design-travel-booking-landing: hero → search → content flow).
 *
 * The search form is the page's single most important UI surface: destination,
 * check-in, check-out, and guests feed /search's query string; the coral
 * (`bg-accent`) submit button matches the design's coral CTAs.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'

export function SojournHeroSearchCard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [destination, setDestination] = useState('')
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [guests, setGuests] = useState(2)

  function search(e: React.FormEvent) {
    e.preventDefault()
    const q = new URLSearchParams()
    if (destination) q.set('q', destination)
    if (checkIn) q.set('check_in', checkIn)
    if (checkOut) q.set('check_out', checkOut)
    q.set('guests', String(guests))
    navigate(`/search?${q.toString()}`)
  }

  return (
    <>
      <header
        className={cm.cn(
          cm.position('relative'),
          cm.w('full'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('secondary'),
          cm.gradientTo('primary'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.opacity(20),
            cm.mixBlend('overlay'),
            cm.bgSize('cover'),
            cm.bgPosition('center'),
            cm.bgImage('https://picsum.photos/seed/sojourn-tb-hero/2074/900'),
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
            cm.offset('top', -20),
            cm.bgColor('coral', 30),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.alignItems('center'),
            cm.textAlign('center'),
            cm.mxAuto,
            cm.maxW('4xl'),
            cm.sp('px', 6),
            cm.sp('pt', 16),
            cm.sp('pb', 44),
          )}
        >
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.sp('mb', 4),
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.letterSpacing({ em: 0.25 }),
              cm.textTransform('uppercase'),
              cm.textColor('white'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              explore
            </span>
            {t(
              'sojournHeroSearchCard.eyebrow',
              {},
              { defaultValue: 'Curated stays · Members-only rates' },
            )}
          </span>
          <h1
            className={cm.cn(
              cm.sp('mb', 4),
              cm.fontFamily('headline'),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('6xl'),
              cm.when({ from: 'lg' }).textSize('7xl'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 0.95 }),
              cm.fontWeight('extrabold'),
              cm.textColor('white'),
              cm.dropShadow('sm'),
            )}
          >
            {t('sojournHeroSearchCard.title', {}, { defaultValue: 'Wander without worry' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.maxW('2xl'),
              cm.textColor('white', 90),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'sojournHeroSearchCard.subtitle',
              { tagline: APP_TAGLINE },
              {
                defaultValue:
                  'Inspiration, trustworthy stays, and a frictionless path from daydream to booked — across 14 countries and 200+ hand-vetted properties.',
              },
            )}
          </p>
        </div>
      </header>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(20),
          cm.mxAuto,
          cm.maxW('4xl'),
          cm.sp('px', 6),
          cm.sp('mt', -28),
        )}
      >
        <form
          onSubmit={search}
          className={cm.cn(
            cm.sp('p', 3),
            cm.display('grid'),
            cm.gridColumns(1),
            cm
              .when({ from: 'md' })
              .gridTemplate([{ fr: 1.4 }, { fr: 1 }, { fr: 1 }, { fr: 0.9 }, 'auto']),
            cm.gap(2),
            cm.cornerRadius('xl'),
            cm.bgColor('surface'),
            cm.shadow('lg'),
            cm.textColor('on-surface'),
          )}
        >
          <label
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              'group',
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('start'),
              cm.cornerRadius('lg'),
              cm.bgColor('background'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 1),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
                cm.when({ group: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('sojournHeroSearchCard.destLabel', {}, { defaultValue: 'Where' })}
            </span>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder={t(
                'sojournHeroSearchCard.destPlaceholder',
                {},
                { defaultValue: 'City, region, or property' },
              )}
              className={cm.cn(
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.w('full'),
                cm.borderWidth(0),
                cm.bgColor('transparent'),
                cm.sp('p', 0),
                cm.outline('none'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
              )}
              aria-label={t('sojournHeroSearchCard.destAria', {}, { defaultValue: 'Destination' })}
            />
          </label>
          <label
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              'group',
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('start'),
              cm.cornerRadius('lg'),
              cm.bgColor('background'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.when({ from: 'md' }).cornerRadius('none'),
              cm.when({ from: 'md' }).borderWidth(undefined, 'left'),
              cm.when({ from: 'md' }).borderColor('outline-variant', undefined, 40),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 1),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
                cm.when({ group: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('form.checkIn', {}, { defaultValue: 'Check in' })}
            </span>
            <input
              type="date"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className={cm.cn(
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.w('full'),
                cm.borderWidth(0),
                cm.bgColor('transparent'),
                cm.sp('p', 0),
                cm.outline('none'),
              )}
              aria-label={t(
                'sojournHeroSearchCard.checkInAria',
                {},
                { defaultValue: 'Check-in date' },
              )}
            />
          </label>
          <label
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              'group',
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('start'),
              cm.cornerRadius('lg'),
              cm.bgColor('background'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.when({ from: 'md' }).cornerRadius('none'),
              cm.when({ from: 'md' }).borderWidth(undefined, 'left'),
              cm.when({ from: 'md' }).borderColor('outline-variant', undefined, 40),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 1),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
                cm.when({ group: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('form.checkOut', {}, { defaultValue: 'Check out' })}
            </span>
            <input
              type="date"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className={cm.cn(
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.w('full'),
                cm.borderWidth(0),
                cm.bgColor('transparent'),
                cm.sp('p', 0),
                cm.outline('none'),
              )}
              aria-label={t(
                'sojournHeroSearchCard.checkOutAria',
                {},
                { defaultValue: 'Check-out date' },
              )}
            />
          </label>
          <label
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              'group',
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('start'),
              cm.cornerRadius('lg'),
              cm.bgColor('background'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.when({ from: 'md' }).cornerRadius('none'),
              cm.when({ from: 'md' }).borderWidth(undefined, 'left'),
              cm.when({ from: 'md' }).borderColor('outline-variant', undefined, 40),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 1),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
                cm.when({ group: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.guests', {}, { defaultValue: 'Guests' })}
            </span>
            <select
              value={guests}
              onChange={(e) => setGuests(Number(e.target.value))}
              className={cm.cn(
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.w('full'),
                cm.borderWidth(0),
                cm.bgColor('transparent'),
                cm.sp('p', 0),
                cm.outline('none'),
              )}
              aria-label={t('nav.guests', {}, { defaultValue: 'Guests' })}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {t('sojournHeroSearchCard.guestsOption', { n }, { defaultValue: '{{n}} guests' })}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            aria-label={t('common.search', {}, { defaultValue: 'Search' })}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.sp('p', 4),
              cm.w('full'),
              cm.cornerRadius('lg'),
              cm.bgColor('accent'),
              cm.textColor('on-accent'),
              cm.shadow('sm'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('accent-hover'),
              cm.when({ from: 'md' }).sp('ml', 2),
              cm.when({ from: 'md' }).w('auto'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
              search
            </span>
          </button>
        </form>
      </div>

      <div
        className={cm.cn(
          cm.mxAuto,
          cm.maxW('4xl'),
          cm.sp('px', 6),
          cm.sp('mt', 6),
          cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap', justify: 'center' }),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
            aria-hidden="true"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            verified
          </span>
          {t(
            'sojournHeroSearchCard.trustVetted',
            {},
            { defaultValue: 'Hand-vetted properties only' },
          )}
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))} aria-hidden="true">
            shield_lock
          </span>
          {t(
            'sojournHeroSearchCard.trustProtected',
            {},
            { defaultValue: 'Free cancellation, fully protected' },
          )}
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))} aria-hidden="true">
            workspace_premium
          </span>
          {t(
            'sojournHeroSearchCard.trustLoyalty',
            {},
            { defaultValue: 'Earn miles on every itinerary' },
          )}
        </div>
      </div>
    </>
  )
}
