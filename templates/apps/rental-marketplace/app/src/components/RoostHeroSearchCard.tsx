/**
 * Full-bleed image hero with the design's white search pill — scenic
 * rental photo under a deep ink scrim, DM Sans display headline centered,
 * and a rounded-pill search form (Location / Check-in / Check-out / Guests
 * + a round teal submit) that navigates to /search with query params.
 *
 * Restyled to the Stitch landing design (photo hero); the search behavior
 * and field contract are unchanged from the earlier gradient card.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'

export function RoostHeroSearchCard() {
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
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.sp('pt', 28),
        cm.sp('pb', 20),
        cm.minH({ px: 640 }),
      )}
      data-mol-id="hero-search"
    >
      {/* Scenic backdrop + scrim. The scrim is heavier than the design's
         black/30 so the small nav and subtitle text clear 4.5:1 over an
         arbitrary photo (axe gates this page at serious/critical). */}
      <img
        src="https://picsum.photos/seed/roost-hero-villa/2000/1200"
        alt=""
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.w('full'),
          cm.h('full'),
          cm.objectFit('cover'),
        )}
      />
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0), cm.bgColor('on-surface', 70))}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.textAlign('center'),
          cm.sp('px', 4),
          cm.w('full'),
          cm.maxW('5xl'),
        )}
      >
        <h1
          className={cm.cn(
            cm.sp('mb', 4),
            cm.fontFamily('headline'),
            cm.textSize('5xl'),
            cm.when({ from: 'md' }).textSize('7xl'),
            cm.lineHeight('tight'),
            cm.textColor('white'),
            cm.fontWeight('bold'),
            cm.dropShadow('lg'),
          )}
        >
          {t('roostHeroSearchCard.title', {}, { defaultValue: APP_TAGLINE })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('medium'),
            cm.sp('mb', 12),
            cm.textColor('white', 90),
            cm.dropShadow('md'),
          )}
        >
          {t(
            'roostHeroSearchCard.subtitle',
            {},
            { defaultValue: 'Handpicked homes in 180+ destinations.' },
          )}
        </p>

        {/* Search pill */}
        <form
          onSubmit={search}
          className={cm.cn(
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.when({ from: 'md' }).cornerRadius('full'),
            cm.shadow('2xl'),
            cm.w('full'),
            cm.maxW('4xl'),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).alignItems('center'),
            cm.textAlign('left'),
            cm.divider('y'),
            cm.when({ from: 'md' }).divider('y', 0),
            cm.when({ from: 'md' }).divider('x'),
            cm.dividerColor('outline-variant', 40),
          )}
        >
          <label
            className={cm.cn(
              cm.flexFactor(1),
              cm.w('full'),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.when({ from: 'md' }).sp('py', 2),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.cornerRadius('2xl', 'top'),
              cm.when({ from: 'md' }).cornerRadius('full', 'left'),
              cm.when({ from: 'md' }).cornerRadius('none', 'top-right'),
              cm.display('flex'),
              cm.flexDirection('col'),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface'),
              )}
            >
              {t('roostHeroSearchCard.destLabel', {}, { defaultValue: 'Location' })}
            </span>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder={t(
                'roostHeroSearchCard.destPlaceholder',
                {},
                { defaultValue: 'City, region, or property' },
              )}
              className={cm.cn(
                cm.textSize('sm'),
                cm.w('full'),
                cm.bgColor('transparent'),
                cm.borderWidth(0),
                cm.sp('p', 0),
                cm.outline('none'),
                cm.textColor('on-surface-variant'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 70),
                cm.sp('mt', 0.5),
                cm.textTruncate,
              )}
              aria-label={t('roostHeroSearchCard.destAria', {}, { defaultValue: 'Destination' })}
            />
          </label>
          <label
            className={cm.cn(
              cm.flexFactor(1),
              cm.w('full'),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.when({ from: 'md' }).sp('py', 2),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.display('flex'),
              cm.flexDirection('col'),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface'),
              )}
            >
              {t('form.checkIn', {}, { defaultValue: 'Check in' })}
            </span>
            <input
              type="date"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className={cm.cn(
                cm.textSize('sm'),
                cm.bgColor('transparent'),
                cm.borderWidth(0),
                cm.sp('p', 0),
                cm.outline('none'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 0.5),
              )}
              aria-label={t(
                'roostHeroSearchCard.checkInAria',
                {},
                { defaultValue: 'Check-in date' },
              )}
            />
          </label>
          <label
            className={cm.cn(
              cm.flexFactor(1),
              cm.w('full'),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.when({ from: 'md' }).sp('py', 2),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.display('flex'),
              cm.flexDirection('col'),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface'),
              )}
            >
              {t('form.checkOut', {}, { defaultValue: 'Check out' })}
            </span>
            <input
              type="date"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className={cm.cn(
                cm.textSize('sm'),
                cm.bgColor('transparent'),
                cm.borderWidth(0),
                cm.sp('p', 0),
                cm.outline('none'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 0.5),
              )}
              aria-label={t(
                'roostHeroSearchCard.checkOutAria',
                {},
                { defaultValue: 'Check-out date' },
              )}
            />
          </label>
          <div
            className={cm.cn(
              cm.flexFactor(1),
              cm.w('full'),
              cm.sp('pl', 6),
              cm.sp('pr', 2),
              cm.sp('py', 3),
              cm.when({ from: 'md' }).sp('py', 2),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.cornerRadius('2xl', 'bottom'),
              cm.when({ from: 'md' }).cornerRadius('full', 'right'),
              cm.when({ from: 'md' }).cornerRadius('none', 'bottom-left'),
            )}
          >
            <label className={cm.cn(cm.display('flex'), cm.flexDirection('col'))}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('nav.guests', {}, { defaultValue: 'Guests' })}
              </span>
              <select
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.bgColor('transparent'),
                  cm.borderWidth(0),
                  cm.sp('p', 0),
                  cm.outline('none'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 0.5),
                )}
                aria-label={t('nav.guests', {}, { defaultValue: 'Guests' })}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {t('roostHeroSearchCard.guestsOption', { n }, { defaultValue: '{{n}} guests' })}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className={cm.cn(
                cm.w(12),
                cm.h(12),
                cm.roundedFull,
                cm.flex({ align: 'center', justify: 'center' }),
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).bgColor('primary-dark'),
                cm.transition('colors'),
                cm.shadow('md'),
                cm.sp('ml', 4),
                cm.flexShrink(0),
              )}
              aria-label={t('common.search', {}, { defaultValue: 'Search' })}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
                search
              </span>
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}

export default RoostHeroSearchCard
export { RoostHeroSearchCard as RoostHeroSearch }
