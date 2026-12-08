import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { QuizCard, type QuizCardProps } from '../components/QuizCard.js'

const CATEGORIES = [
  { key: 'all', label: 'All', glyph: 'auto_awesome' },
  { key: 'science', label: 'Science', glyph: 'science' },
  { key: 'geography', label: 'Geography', glyph: 'public' },
  { key: 'history', label: 'History', glyph: 'menu_book' },
  { key: 'arts', label: 'Arts & Music', glyph: 'palette' },
  { key: 'sports', label: 'Sports', glyph: 'sports_soccer' },
  { key: 'pop', label: 'Pop Culture', glyph: 'theater_comedy' },
] as const

const CATEGORY_GLYPH: Record<string, string> = {
  geography: 'public',
  science: 'science',
  history: 'history_edu',
  arts: 'palette',
  sports: 'sports_soccer',
  pop: 'theater_comedy',
  general: 'auto_awesome',
}
const CATEGORY_HUE: Record<string, NonNullable<QuizCardProps['hue']>> = {
  geography: 'sky',
  science: 'tertiary',
  history: 'emerald',
  arts: 'rose',
  sports: 'amber',
  pop: 'rose',
  general: 'sky',
}

interface QuizRow {
  id: string
  title: string
  description?: string | null
  category?: string | null
  status: string
  cover_url?: string | null
  time_per_question_s?: number
  play_count?: number
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in (res as object)) {
    return (res as { data: T }).data
  }
  return res as T
}

function quizRowToCard(q: QuizRow): QuizCardProps & { categoryKey: string } {
  const cat = (q.category ?? 'general').toLowerCase()
  return {
    id: q.id,
    title: q.title,
    category: q.category ?? 'General',
    categoryKey: cat,
    questions: 0,
    plays: q.play_count ?? 0,
    durationMinutes: Math.max(1, Math.round(((q.time_per_question_s ?? 20) * 5) / 60)),
    difficulty: 'medium',
    iconGlyph: CATEGORY_GLYPH[cat] ?? 'auto_awesome',
    hue: CATEGORY_HUE[cat] ?? 'sky',
    ctaTo: `/quiz/${q.id}`,
  }
}

export function Discover() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [activeCategory, setActiveCategory] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [pendingSearch, setPendingSearch] = useState('')
  const [quizzes, setQuizzes] = useState<QuizRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const params = new URLSearchParams()
      if (activeCategory !== 'all') params.set('category', activeCategory)
      if (pendingSearch.trim()) params.set('search', pendingSearch.trim())
      const url = `/api/quizzes${params.toString() ? `?${params.toString()}` : ''}`
      const res = await http.get(url)
      // When ?search= is set, /api/quizzes returns the normalized
      // @molecule/api-search SearchResult ({ hits: [{ id, document }], … }),
      // not a bare list — treating it as one yielded [] and the grid
      // rendered zero results for every query. Map hits back to quiz rows;
      // the non-search list path is unchanged.
      const body = unwrap<
        QuizRow[] | { hits?: Array<{ id: string; document: Record<string, unknown> }> }
      >(res)
      const list = Array.isArray(body)
        ? body
        : (body?.hits ?? []).map((hit) => ({ id: hit.id, ...hit.document }) as unknown as QuizRow)
      setQuizzes(list)
    } catch (_error) {
      // Failed fetch must not render as an empty library — surface a banner.
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [http, activeCategory, pendingSearch])

  useEffect(() => {
    void refresh()
  }, [refresh])

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    setPendingSearch(search)
  }

  const filtered = quizzes
    .map(quizRowToCard)
    .filter((q) => activeCategory === 'all' || q.categoryKey === activeCategory)

  return (
    <div className={cm.cn(cm.stack(10), cm.sp('py', 8))}>
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.shadow('2xl'),
          cm.shadowColor('primary', 30),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientVia('tertiary'),
          cm.gradientTo({ var: '--quiz-gradient-to' }),
          cm.sp('p', 10),
        )}
      >
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('amber-400', 30),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -20),
            cm.offset('top', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.maxW('lg'))}>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 4),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              travel_explore
            </span>
            {t('nav.discover', {}, { defaultValue: 'Discover' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 0.95 }),
              cm.sp('mb', 3),
            )}
          >
            {t('discover.headline', {}, { defaultValue: 'Find your next favourite quiz.' })}
          </h1>
          <p
            className={cm.cn(
              cm.textColor('white', 85),
              cm.textSize('base'),
              cm.maxW('md'),
              cm.sp('mb', 6),
            )}
          >
            {t(
              'discover.subhead',
              {},
              {
                defaultValue:
                  'Browse the full library, filter by category, or search by title. Hit a card to play solo or host live.',
              },
            )}
          </p>
          <form
            onSubmit={handleSearchSubmit}
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(3),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 20),
              cm.when({ on: 'focus-within' }).ring(2),
              cm.when({ on: 'focus-within' }).ringColor('amber-300', 70),
            )}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              search
            </span>
            <input
              type="search"
              name="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(
                'discover.searchPlaceholder',
                {},
                { defaultValue: 'Search quizzes by title…' },
              )}
              className={cm.cn(
                cm.flexFactor(1),
                cm.bgColor('transparent'),
                cm.when({ part: 'placeholder' }).textColor('white', 60),
                cm.textColor('white'),
                cm.outline('none'),
                cm.textSize('sm'),
              )}
            />
            <button
              type="submit"
              className={cm.cn(
                cm.minH({ px: 40 }),
                cm.sp('px', 4),
                cm.cornerRadius('full'),
                cm.bgColor('amber-400'),
                cm.textColor('amber-950'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.flexShrink(0),
              )}
            >
              {t('common.search', {}, { defaultValue: 'Search' })}
            </button>
          </form>
        </div>
      </section>

      <section>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.sp('mb', 6),
            cm.flexWrap('wrap'),
          )}
        >
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat.key
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveCategory(cat.key)}
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 4),
                  cm.minH({ px: 40 }),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  active
                    ? cm.cn(
                        cm.bgColor('primary'),
                        cm.textColor('white'),
                        cm.shadow('md'),
                        cm.shadowColor('primary', 20),
                      )
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                  aria-hidden="true"
                >
                  {cat.glyph}
                </span>
                {t(`discover.category.${cat.key}`, {}, { defaultValue: cat.label })}
              </button>
            )
          })}
        </div>
        {loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('discover.loading', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : error ? (
          <LoadErrorBanner
            onRetry={refresh}
            message={t(
              'common.loadError',
              {},
              { defaultValue: 'Something went wrong loading this content.' },
            )}
          />
        ) : filtered.length === 0 ? (
          <div
            className={cm.cn(
              cm.sp('p', 12),
              cm.textCenter,
              cm.cornerRadius('3xl'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('4xl'),
                cm.textColor('primary'),
                cm.sp('mb', 3),
                cm.display('inline-block'),
              )}
            >
              search_off
            </span>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('base'), cm.sp('mb', 1))}>
              {t('discover.empty.title', {}, { defaultValue: 'No quizzes match yet.' })}
            </p>
            <p className={cm.cn(cm.textSize('sm'))}>
              {t(
                'discover.empty.body',
                {},
                { defaultValue: 'Try a different category or clear the search.' },
              )}
            </p>
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {filtered.map((q) => (
              <QuizCard key={q.id} {...q} />
            ))}
          </div>
        )}
      </section>

      <section
        className={cm.cn(
          cm.cornerRadius('3xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.sp('p', 8),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('discover.collections.title', {}, { defaultValue: 'Browse by category' })}
          </h2>
          <Link
            to="/my-quizzes"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('discover.collections.viewAll', {}, { defaultValue: 'See your library →' })}
          </Link>
        </div>
        <div
          className={cm.cn(cm.grid({ cols: 1, gap: 'md' }), cm.when({ from: 'md' }).gridColumns(3))}
        >
          {[
            { glyph: 'school', title: 'Classroom Starters', categoryKey: 'science' },
            { glyph: 'celebration', title: 'Game Night Hits', categoryKey: 'pop' },
            {
              glyph: 'workspace_premium',
              title: 'Geography Tournaments',
              categoryKey: 'geography',
            },
          ].map((c) => {
            const count = quizzes.filter(
              (q) => (q.category ?? '').toLowerCase() === c.categoryKey,
            ).length
            return (
              <button
                key={c.title}
                type="button"
                onClick={() => setActiveCategory(c.categoryKey)}
                className={cm.cn(
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 5),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('surface-container-low'),
                  cm.gradientTo('surface-container'),
                  cm.textAlign('left'),
                  cm.when({ on: 'hover' }).gradientFrom('primary-container', 40),
                  cm.when({ on: 'hover' }).gradientTo('primary-container', 20),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                    cm.sp('mb', 3),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">{c.glyph}</span>
                </span>
                <p
                  className={cm.cn(cm.fontWeight('extrabold'), cm.textSize('base'), cm.sp('mb', 1))}
                >
                  {t(`discover.collections.${c.glyph}.title`, {}, { defaultValue: c.title })}
                </p>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(
                    `discover.collections.${c.glyph}.count`,
                    { count },
                    { defaultValue: '{{count}} quizzes' },
                  )}
                </p>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export default Discover
