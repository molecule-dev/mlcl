import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { unwrapList } from '../lib/unwrap.js'

interface ApiCategory {
  name: string
  count: number
}

const CATEGORY_GLYPH: Record<string, string> = {
  Electronics: 'devices',
  Headphones: 'headphones',
  Laptops: 'laptop_mac',
  Phones: 'smartphone',
  Cameras: 'photo_camera',
  Home: 'chair',
  Kitchen: 'cooking',
  Fitness: 'fitness_center',
  Apparel: 'checkroom',
  Beauty: 'spa',
  Books: 'menu_book',
  Toys: 'toys',
  Outdoor: 'hiking',
  Gaming: 'sports_esports',
}

const FEATURED = [
  {
    key: 'back-to-school',
    eyebrow: 'Limited drop',
    title: 'Back-to-school tech',
    body: 'Laptops, headphones, and tablets discounted for the season — verified across every major retailer.',
    glyph: 'school',
  },
  {
    key: 'home-refresh',
    eyebrow: 'Now trending',
    title: 'Spring home refresh',
    body: 'Vacuums, espresso machines, and air purifiers — the categories with the steepest live drops this week.',
    glyph: 'home',
  },
  {
    key: 'fitness',
    eyebrow: 'Watchlist surge',
    title: 'New-year fitness',
    body: 'Wearables, bikes, and rowers — track price history before the gym promo hype evaporates.',
    glyph: 'directions_run',
  },
] as const

export function Categories() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [categories, setCategories] = useState<ApiCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setErrorMsg(null)
    void (async () => {
      try {
        const res = await http.get('/api/products/meta/categories')
        if (cancelled) return
        setCategories(unwrapList<ApiCategory>(res))
      } catch (_error) {
        if (!cancelled)
          setErrorMsg(
            t('categories.loadFailed', {}, { defaultValue: 'Could not load categories.' }),
          )
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http, retryKey])

  return (
    <div
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(10, 'vertical'))}
      data-test="categories-page"
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('categories.eyebrow', { appName: APP_NAME }, { defaultValue: 'Browse {{appName}}' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('categories.heading', {}, { defaultValue: 'Categories' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('base'),
            cm.sp('mt', 2),
            cm.textColor('on-surface-variant'),
            cm.maxW('3xl'),
          )}
        >
          {t(
            'categories.subheading',
            {},
            {
              defaultValue:
                'Drill into a category to see live drops, top brands, and the products with the biggest price-history swings.',
            },
          )}
        </p>
      </header>

      <section>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('secondary'),
          )}
        >
          {t('categories.featuredEyebrow', {}, { defaultValue: 'Featured collections' })}
        </p>
        <h2
          className={cm.cn(
            cm.sp('mt', 1),
            cm.sp('mb', 5),
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('categories.featuredHeading', {}, { defaultValue: 'Curated by season' })}
        </h2>
        <div
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          {FEATURED.map((f) => (
            <article
              key={f.key}
              className={cm.cn(
                cm.sp('p', 6),
                cm.position('relative'),
                cm.overflow('hidden'),
                cm.cornerRadius('2xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary-container', 50),
                cm.gradientTo('secondary-container', 40),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.transition('transform'),
                cm.when({ on: 'hover' }).translateY(-0.5),
              )}
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.position('relative'),
                  cm.h(12),
                  cm.w(12),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary', 20),
                  cm.textColor('primary'),
                )}
                aria-hidden="true"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>{f.glyph}</span>
              </span>
              <p
                className={cm.cn(
                  cm.position('relative'),
                  cm.sp('mt', 4),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t(`categories.featured.${f.key}.eyebrow`, {}, { defaultValue: f.eyebrow })}
              </p>
              <h3
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.position('relative'),
                )}
              >
                {t(`categories.featured.${f.key}.title`, {}, { defaultValue: f.title })}
              </h3>
              <p
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.textSize('sm'),
                  cm.position('relative'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(`categories.featured.${f.key}.body`, {}, { defaultValue: f.body })}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('tertiary'),
          )}
        >
          {t('categories.allEyebrow', {}, { defaultValue: 'All categories' })}
        </p>
        <h2
          className={cm.cn(
            cm.sp('mt', 1),
            cm.sp('mb', 5),
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('categories.allHeading', {}, { defaultValue: 'Every aisle, indexed' })}
        </h2>
        {errorMsg ? (
          <LoadErrorBanner
            data-test="error-banner"
            message={errorMsg}
            onRetry={() => setRetryKey((k) => k + 1)}
            retryMolId="error-retry"
          />
        ) : !loading && categories.length === 0 ? (
          <div
            data-test="categories-empty"
            className={cm.cn(
              cm.sp('p', 8),
              cm.textCenter,
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.textColor('on-surface-variant'),
            )}
          >
            {loading
              ? t('categories.loading', {}, { defaultValue: 'Loading aisles…' })
              : t(
                  'categories.empty',
                  {},
                  { defaultValue: 'Catalog is being seeded — check back shortly.' },
                )}
          </div>
        ) : (
          <div
            data-test="categories-grid"
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(2),
              cm.when({ from: 'sm' }).gridColumns(3),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.when({ from: 'xl' }).gridColumns(6),
            )}
          >
            {categories.map((c) => {
              const glyph = CATEGORY_GLYPH[c.name] ?? 'shopping_bag'
              return (
                <Link
                  key={c.name}
                  to={`/search?category=${encodeURIComponent(c.name)}`}
                  data-test={`categories-tile-${c.name.toLowerCase()}`}
                  className={cm.cn(
                    cm.sp('p', 4),
                    'group',
                    cm.position('relative'),
                    cm.display('block'),
                    cm.overflow('hidden'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.shadow('sm'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.when({ on: 'hover' }).shadow('md'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(10),
                      cm.w(10),
                      cm.cornerRadius('lg'),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary'),
                      cm.transition('colors'),
                      cm.when({ group: 'hover' }).bgColor('primary', 20),
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>{glyph}</span>
                  </span>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.textSize('sm'),
                      cm.fontWeight('extrabold'),
                      cm.textColor('on-surface'),
                      cm.letterSpacing('tight'),
                    )}
                  >
                    {c.name}
                  </p>
                  <p
                    className={cm.cn(
                      cm.flex({ align: 'baseline', justify: 'between' }),
                      cm.sp('mt', 1),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span className={cm.cn(cm.tabularNumbers)}>
                      {t(
                        'categories.aisleCount',
                        { count: c.count },
                        { defaultValue: '{{count}} products' },
                      )}
                    </span>
                  </p>
                </Link>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
