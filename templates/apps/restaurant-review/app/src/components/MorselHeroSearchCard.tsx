/**
 * Landing hero for Morsel — the design's light editorial split: an italic
 * Newsreader headline ("Every bite tells a story") over a white quick-search
 * pill on the left, and a rotated polaroid stack over a warm blurred blob on
 * the right.
 *
 * Functionally identical to the earlier crimson-panel hero: the same
 * cuisine / neighborhood / price / party form drives the same
 * `navigate('/discover?…')` search. Only the presentation changed.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const PRICE_OPTIONS = [
  { value: 'any', label: 'Any price' },
  { value: '1', label: '$' },
  { value: '2', label: '$$' },
  { value: '3', label: '$$$' },
  { value: '4', label: '$$$$' },
] as const

const PARTY_OPTIONS = [1, 2, 3, 4, 5, 6, 8] as const

/* Polaroid stack — the design's tilted food photos. Images use the app's
   picsum-seed convention (the design's googleusercontent shots are
   deliberately not hot-linked). */
const POLAROIDS = [
  {
    key: 'greenery',
    defaultCaption: 'The Greenery',
    seed: 'morsel-polaroid-salad',
    get size() {
      return getClassMap().cn(
        getClassMap().w(44),
        getClassMap().h(44),
        getClassMap().when({ from: 'sm' }).w(48),
        getClassMap().when({ from: 'sm' }).h(48),
      )
    },
    get wrap() {
      return getClassMap().cn(
        getClassMap().offset('top', 4),
        getClassMap().offset('left', 6),
        getClassMap().rotate(-6),
        getClassMap().zIndex(10),
      )
    },
  },
  {
    key: 'mornings',
    defaultCaption: 'Morning Rituals',
    seed: 'morsel-polaroid-toast',
    get size() {
      return getClassMap().cn(
        getClassMap().w(48),
        getClassMap().h(48),
        getClassMap().when({ from: 'sm' }).w(56),
        getClassMap().when({ from: 'sm' }).h(56),
      )
    },
    get wrap() {
      return getClassMap().cn(
        getClassMap().offset('top', '1/3'),
        getClassMap().offset('right', 2),
        getClassMap().rotate(3),
        getClassMap().zIndex(20),
      )
    },
  },
  {
    key: 'nonnas',
    defaultCaption: "Nonna's",
    seed: 'morsel-polaroid-pasta',
    get size() {
      return getClassMap().cn(
        getClassMap().w(44),
        getClassMap().h(44),
        getClassMap().when({ from: 'sm' }).w(52),
        getClassMap().when({ from: 'sm' }).h(52),
      )
    },
    get wrap() {
      return getClassMap().cn(
        getClassMap().offset('bottom', 6),
        getClassMap().offset('left', '1/4'),
        getClassMap().rotate(-2),
        getClassMap().zIndex(30),
      )
    },
  },
] as const

export function MorselHeroSearchCard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [cuisine, setCuisine] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [price, setPrice] = useState<string>('any')
  const [party, setParty] = useState<number>(2)

  function search(e: React.FormEvent) {
    e.preventDefault()
    const q = new URLSearchParams()
    if (cuisine) q.set('q', cuisine)
    if (neighborhood) q.set('near', neighborhood)
    if (price !== 'any') q.set('price', price)
    q.set('party', String(party))
    navigate(`/discover?${q.toString()}`)
  }

  const fieldLabel = cm.cn(
    cm.textSize('xs'),
    cm.fontWeight('semibold'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('wider'),
    cm.textColor('on-surface-variant'),
    cm.sp('mb', 1),
  )
  const fieldInput = cm.cn(
    cm.textSize('base'),
    cm.w('full'),
    cm.bgColor('transparent'),
    cm.borderWidth(0),
    cm.outline('none'),
    cm.sp('p', 0),
    cm.textColor('on-surface'),
    cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 50),
  )

  return (
    <section
      className={cm.cn(
        cm.display('grid'),
        cm.gridColumns(1),
        cm.when({ from: 'lg' }).gridColumns(2),
        cm.gap(12),
        cm.alignItems('center'),
      )}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.sp('mb', 4),
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.letterSpacing({ em: 0.3 }),
            cm.textTransform('uppercase'),
            cm.textColor('accent-on-surface'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
            aria-hidden="true"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            local_dining
          </span>
          {t('morselHeroSearchCard.eyebrow', {}, { defaultValue: "Tonight's appetite, decoded" })}
        </span>
        <h1
          className={cm.cn(
            cm.sp('mb', 6),
            cm.textSize('5xl'),
            cm.when({ from: 'md' }).textSize('6xl'),
            cm.when({ from: 'lg' }).textSize('7xl'),
            cm.italic,
            cm.lineHeight('tight'),
            cm.letterSpacing('tight'),
            cm.fontFamily('display'),
            cm.textColor('on-surface'),
          )}
        >
          {t('morselHeroSearchCard.title', {}, { defaultValue: 'Every bite tells a story.' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.sp('mb', 10),
            cm.maxW('md'),
            cm.textColor('on-surface-variant'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'morselHeroSearchCard.subtitle',
            {},
            {
              defaultValue:
                'Honest reviews from neighbors who actually showed up — pair them with curated lists, photos straight from the table, and menus that get to the point.',
            },
          )}
        </p>

        {/* Quick-search pill — white card, design's rounded shadow treatment */}
        <form
          onSubmit={search}
          className={cm.cn(
            cm.sp('p', 2),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 50),
            cm.cornerRadius('3xl'),
            cm.shadow('xl'),
            cm.shadowColor('on-surface', 5),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.when({ from: 'sm' }).flexDirection('row'),
            cm.alignItems('stretch'),
            cm.when({ from: 'sm' }).alignItems('center'),
            cm.gap(2),
          )}
        >
          <label
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.flexFactor(1),
              cm.when({ from: 'sm' }).borderWidth(undefined, 'right'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <span className={fieldLabel}>
              {t('morselHeroSearchCard.cuisineLabel', {}, { defaultValue: 'Cuisine or dish' })}
            </span>
            <input
              type="text"
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              placeholder={t(
                'morselHeroSearchCard.cuisinePlaceholder',
                {},
                { defaultValue: 'Pizza, ramen, brunch…' },
              )}
              className={fieldInput}
              aria-label={t(
                'morselHeroSearchCard.cuisineAria',
                {},
                { defaultValue: 'Cuisine or dish' },
              )}
            />
          </label>
          <label
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.flexFactor(1),
              cm.when({ from: 'sm' }).borderWidth(undefined, 'right'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <span className={fieldLabel}>
              {t('morselHeroSearchCard.neighborhoodLabel', {}, { defaultValue: 'Near' })}
            </span>
            <input
              type="text"
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              placeholder={t(
                'morselHeroSearchCard.neighborhoodPlaceholder',
                {},
                { defaultValue: 'Neighborhood, city…' },
              )}
              className={fieldInput}
              aria-label={t(
                'morselHeroSearchCard.neighborhoodAria',
                {},
                { defaultValue: 'Neighborhood' },
              )}
            />
          </label>
          <label
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.flexFactor(1),
              cm.when({ from: 'sm' }).borderWidth(undefined, 'right'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <span className={fieldLabel}>{t('form.price', {}, { defaultValue: 'Price' })}</span>
            <select
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={cm.cn(fieldInput, cm.fontWeight('semibold'))}
              aria-label={t('morselHeroSearchCard.priceAria', {}, { defaultValue: 'Price level' })}
            >
              {PRICE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(
                    `morselHeroSearchCard.priceOption.${opt.value}`,
                    {},
                    { defaultValue: opt.label },
                  )}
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
              cm.flexFactor(1),
            )}
          >
            <span className={fieldLabel}>
              {t('morselHeroSearchCard.partyLabel', {}, { defaultValue: 'Party' })}
            </span>
            <select
              value={party}
              onChange={(e) => setParty(Number(e.target.value))}
              className={cm.cn(fieldInput, cm.fontWeight('semibold'))}
              aria-label={t('morselHeroSearchCard.partyAria', {}, { defaultValue: 'Party size' })}
            >
              {PARTY_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {t('morselHeroSearchCard.partyOption', { n }, { defaultValue: '{{n}} people' })}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            data-mol-id="hero-search-submit"
            aria-label={t('morselHeroSearchCard.submit', {}, { defaultValue: 'Find a table' })}
            className={cm.cn(
              cm.sp('p', 4),
              cm.when({ from: 'sm' }).sp('ml', 1),
              cm.flexShrink(0),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.cornerRadius('full'),
              cm.when({ on: 'hover' }).bgColor('primary-light'),
              cm.transition('colors'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.when({ on: 'hover' }).scale(105),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
              search
            </span>
          </button>
        </form>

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
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('accent-on-surface'))}
              aria-hidden="true"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              verified
            </span>
            {t(
              'morselHeroSearchCard.trustReal',
              {},
              { defaultValue: 'Real diners, verified visits' },
            )}
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('accent-on-surface'))}
              aria-hidden="true"
            >
              photo_camera
            </span>
            {t(
              'morselHeroSearchCard.trustPhotos',
              {},
              { defaultValue: 'Photos from the table, not the press kit' },
            )}
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('accent-on-surface'))}
              aria-hidden="true"
            >
              favorite
            </span>
            {t(
              'morselHeroSearchCard.trustLists',
              {},
              { defaultValue: 'Curated lists from local foodies' },
            )}
          </div>
        </div>
      </div>

      {/* Polaroid stack — decorative; hidden below lg like the design */}
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.h({ px: 480 }),
          cm.display('hidden'),
          cm.when({ from: 'lg' }).display('block'),
        )}
        aria-hidden="true"
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', 0),
            cm.offset('top', '1/2'),
            cm.translateY('-1/2'),
            cm.w(80),
            cm.h(80),
            cm.bgColor('surface-secondary'),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
            cm.opacity(70),
          )}
        />
        {POLAROIDS.map((p) => (
          <figure
            key={p.key}
            className={cm.cn(
              cm.position('absolute'),
              cm.bgColor('surface'),
              cm.sp('p', 2),
              cm.sp('pb', 7),
              cm.shadow('lg'),
              cm.cornerRadius('sm'),
              p.wrap,
              cm.transition('transform'),
              cm.when({ on: 'hover' }).scale(105),
              cm.duration(300),
            )}
          >
            <img
              alt=""
              src={`https://picsum.photos/seed/${p.seed}/480/480`}
              className={cm.cn(
                p.size,
                cm.objectFit('cover'),
                cm.cornerRadius({ px: 2 }),
                cm.sp('mb', 2),
              )}
              loading="lazy"
            />
            <figcaption
              className={cm.cn(
                cm.fontFamily('display'),
                cm.italic,
                cm.textAlign('center'),
                cm.textSize('sm'),
                cm.textColor('on-surface'),
              )}
            >
              {t(`morselHeroSearchCard.polaroid.${p.key}`, {}, { defaultValue: p.defaultCaption })}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
