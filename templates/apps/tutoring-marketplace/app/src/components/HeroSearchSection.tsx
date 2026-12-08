import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Landing-page hero — gradient backdrop, oversize display headline, large
 * pill search bar with category quick-filters, and inline social-proof
 * stats. Decorative blurred orbs in corners.
 *
 * Translated from personal-finance NetWorthCard (gradient + corner orbs)
 * and lms WelcomeBanner (gradient overlay + tagline copy).
 */

const CATEGORIES = [
  { key: 'math', icon: 'calculate', label: 'Math' },
  { key: 'science', icon: 'science', label: 'Science' },
  { key: 'languages', icon: 'translate', label: 'Languages' },
  { key: 'testPrep', icon: 'menu_book', label: 'Test prep' },
  { key: 'music', icon: 'music_note', label: 'Music' },
  { key: 'coding', icon: 'code', label: 'Coding' },
] as const

export function HeroSearchSection() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = query.trim()
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search')
  }

  const handleCategory = (key: string) => {
    navigate(`/search?subject=${encodeURIComponent(key)}`)
  }

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary-dark'),
        cm.gradientVia('primary'),
        cm.gradientTo('violet'),
        cm.textColor('on-primary'),
        cm.sp('px', 8),
        cm.sp('py', 16),
      )}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -32),
          cm.offset('top', -32),
          cm.w({ rem: 28 }),
          cm.h({ rem: 28 }),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -24),
          cm.offset('bottom', -32),
          cm.w({ rem: 24 }),
          cm.h({ rem: 24 }),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 25),
          cm.blur('3xl'),
        )}
      />

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center' }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mx', 'auto'),
          cm.w('full'),
          cm.maxW('5xl'),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 4),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.backdropBlur('md'),
            cm.sp('px', 4),
            cm.sp('py', 1.5),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {t(
            'heroSearchSection.eyebrow',
            {},
            { defaultValue: '12,000+ verified tutors • since 2018' },
          )}
        </span>
        <h1
          className={cm.cn(
            cm.textCenter,
            cm.fontWeight('bold'),
            cm.fontFamily('display'),
            cm.textSize('5xl'),
            cm.when({ from: 'md' }).textSize('6xl'),
            cm.when({ from: 'lg' }).textSize('7xl'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 0.95 }),
            cm.maxW('4xl'),
          )}
        >
          {t(
            'heroSearchSection.headline',
            {},
            { defaultValue: 'Where curious minds meet the right tutors.' },
          )}
        </h1>
        <p
          className={cm.cn(
            cm.textCenter,
            cm.textSize('lg'),
            cm.sp('mt', 6),
            cm.maxW('xl'),
            cm.opacity(90),
          )}
        >
          {t(
            'heroSearchSection.subhead',
            {},
            {
              defaultValue: 'Verified tutors. Clear pricing. Sessions that fit your week.',
            },
          )}
        </p>

        <form
          onSubmit={handleSearch}
          className={cm.cn(
            cm.position('relative'),
            cm.w('full'),
            cm.maxW('2xl'),
            cm.sp('mt', 10),
            cm.bgColor('surface'),
            cm.cornerRadius('full'),
            cm.shadow('2xl'),
            cm.overflow('hidden'),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 6),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textSize('2xl'),
              cm.textColor('primary'),
            )}
          >
            search
          </span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'heroSearchSection.searchPlaceholder',
              {},
              { defaultValue: 'Search subjects, tutors, or topics…' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.textSize('base'),
              cm.sp('pl', 16),
              cm.sp('pr', 36),
              cm.sp('py', 5),
              cm.bgColor('transparent'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              cm.when({ on: 'focus' }).outline('none'),
            )}
          />
          <button
            type="submit"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.position('absolute'),
              cm.offset('right', 2),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.cornerRadius('full'),
              cm.bgColor('secondary'),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.textColor('on-secondary'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('secondary-dark'),
            )}
          >
            {t('heroSearchSection.searchCta', {}, { defaultValue: 'Find tutor' })}
          </button>
        </form>

        <div
          className={cm.cn(cm.flex({ wrap: 'wrap', justify: 'center', gap: 'sm' }), cm.sp('mt', 6))}
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => handleCategory(cat.key)}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.cornerRadius('full'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.when({ on: 'hover' }).bgColor('surface', 20),
                cm.transition('colors'),
              )}
            >
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                {cat.icon}
              </span>
              {t(`heroSearchSection.category.${cat.key}`, {}, { defaultValue: cat.label })}
            </button>
          ))}
        </div>

        <div
          className={cm.cn(
            cm.flex({ wrap: 'wrap', justify: 'center', gap: 'lg' }),
            cm.sp('mt', 12),
          )}
        >
          {[
            {
              value: '12K+',
              label: t('heroSearchSection.stat.tutors', {}, { defaultValue: 'Verified tutors' }),
            },
            {
              value: '50+',
              label: t('heroSearchSection.stat.subjects', {}, { defaultValue: 'Subjects covered' }),
            },
            {
              value: '4.9★',
              label: t('heroSearchSection.stat.rating', {}, { defaultValue: 'Avg session rating' }),
            },
            {
              value: '1.2M',
              label: t(
                'heroSearchSection.stat.sessions',
                {},
                { defaultValue: 'Sessions delivered' },
              ),
            },
          ].map((stat) => (
            <div key={stat.label} className={cm.textCenter}>
              <p
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.fontFamily('display'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.letterSpacing('tight'),
                  cm.tabularNumbers,
                )}
              >
                {stat.value}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.opacity(80),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('mt', 1),
                )}
              >
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default HeroSearchSection
