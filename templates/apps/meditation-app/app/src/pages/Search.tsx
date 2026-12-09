import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SessionCard, type SessionCardItem } from '../components/SessionCard.js'
import { StillpointTopBar } from '../components/StillpointTopBar.js'
import type { ApiCategory, ApiCourse, ApiSession } from '../lib/api.js'
import { toMinutes, toneFor } from '../lib/api.js'

const SUGGESTED_QUERIES = ['breath', 'sleep', 'morning', 'focus', 'walking']

function sessionToCard(s: ApiSession, categories: ApiCategory[]): SessionCardItem {
  const cat = categories.find((c) => c.id === s.category_id)
  const tone = toneFor(cat?.slug)
  return {
    id: s.slug || s.id,
    title: s.title,
    instructor: s.instructor_name ?? '',
    durationMinutes: toMinutes(s.duration_seconds),
    category: tone,
    categoryLabel: cat?.label ?? '',
    description: s.description ?? '',
  }
}

export function Search() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [sessions, setSessions] = useState<ApiSession[]>([])
  const [courses, setCourses] = useState<ApiCourse[]>([])
  const [coursesReady, setCoursesReady] = useState(false)

  const [categories, setCategories] = useState<ApiCategory[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<ApiCategory[]>('/categories')
      .then((res) => {
        if (cancelled) return
        setCategories(Array.isArray(res.data) ? res.data : [])
      })
      .catch(() => {
        // categories are non-critical; search still works
      })
    return () => {
      cancelled = true
    }
  }, [http])

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => setDebounced(q.trim()), 200)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [q])

  useEffect(() => {
    setCoursesReady(false)

    if (debounced.length === 0) {
      setSessions([])
      setCourses([])
      setError(null)
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    const encoded = encodeURIComponent(debounced)
    Promise.all([
      http.get<ApiSession[]>(`/sessions?q=${encoded}&limit=24`).catch(() => ({ data: [] })),
      http.get<ApiCourse[]>(`/courses`).catch(() => ({ data: [] })),
    ])
      .then(([s, c]) => {
        if (cancelled) return
        const sList = Array.isArray(s.data) ? s.data : []
        const cList = Array.isArray(c.data) ? c.data : []
        setSessions(sList)
        const lower = debounced.toLowerCase()
        const matchedCourses = cList.filter(
          (course) =>
            course.title.toLowerCase().includes(lower) ||
            (course.description ?? '').toLowerCase().includes(lower),
        )
        setCourses(matchedCourses)
        setCoursesReady(true)
        void track({
          name: 'search.performed',
          properties: {
            query: debounced,
            session_results: sList.length,
            course_results: matchedCourses.length,
          },
        })
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, debounced])

  const sessionCards = useMemo(
    () => sessions.map((s) => sessionToCard(s, categories)),
    [sessions, categories],
  )

  return (
    <>
      <StillpointTopBar
        title={t('common.search', {}, { defaultValue: 'Search' })}
        eyebrow={
          <span data-testid="search-eyebrow">
            {t(
              'stillpoint.search.eyebrow',
              {},
              { defaultValue: 'Sessions, courses, and quiet practices.' },
            )}
          </span>
        }
      />

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('p', 4),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline', undefined, 30),
          cm.shadow('sm'),
          cm.when({ on: 'focus-within' }).borderColor('primary'),
          cm.when({ on: 'focus-within' }).ring(2),
          cm.when({ on: 'focus-within' }).ringColor('primary', 20),
          cm.transition('colors'),
        )}
      >
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('2xl'),
            cm.textColor('on-surface-variant'),
          )}
        >
          search
        </span>
        <input
          type="search"
          data-testid="search-input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t(
            'stillpoint.search.placeholder',
            {},
            { defaultValue: 'Try "morning" or "sleep"' },
          )}
          className={cm.cn(
            cm.textSize('lg'),
            cm.flexFactor(1),
            cm.bgColor('transparent'),
            cm.outline('none'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
          )}
        />
      </div>

      {debounced.length === 0 ? (
        <section
          data-testid="search-suggestions"
          className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('stillpoint.search.suggestionsHeading', {}, { defaultValue: 'Try searching for' })}
          </h2>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
            {SUGGESTED_QUERIES.map((s) => (
              <button
                key={s}
                type="button"
                data-testid={`search-suggestion-${s}`}
                onClick={() => setQ(s)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary-container'),
                  cm.when({ on: 'hover' }).bgColor('primary-container', 80),
                  cm.transition('colors'),
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </section>
      ) : loading ? (
        <div
          data-testid="search-loading"
          className={cm.cn(cm.sp('p', 8), cm.textCenter, cm.textColor('on-surface-variant'))}
        >
          {t('stillpoint.search.loading', {}, { defaultValue: 'Looking…' })}
        </div>
      ) : error ? (
        <div
          data-testid="search-error"
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('error'),
            cm.textColor('error'),
          )}
        >
          {t('stillpoint.search.error', {}, { defaultValue: 'Search failed.' })}
        </div>
      ) : sessionCards.length === 0 && coursesReady && courses.length === 0 ? (
        <div
          data-testid="search-empty"
          className={cm.cn(
            cm.sp('p', 12),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'stillpoint.search.empty',
            { query: debounced },
            { defaultValue: 'Nothing for "{{query}}" yet. Try a softer word.' },
          )}
        </div>
      ) : (
        <>
          {courses.length > 0 ? (
            <section className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <h2
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('stillpoint.search.coursesHeading', {}, { defaultValue: 'Courses' })}
              </h2>
              <ul
                data-testid="search-courses"
                className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.listStyle('none'))}
              >
                {courses.map((c) => (
                  <li key={c.id}>
                    <Link
                      data-testid={`search-course-${c.slug}`}
                      to={`/courses/${c.slug}`}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('p', 4),
                        cm.cornerRadius('2xl'),
                        cm.bgColor('surface-container-lowest'),
                        cm.borderWidth(),
                        cm.borderColor('outline', undefined, 20),
                        cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                        cm.transition('colors'),
                      )}
                    >
                      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.fontWeight('bold'),
                            cm.w(12),
                            cm.h(12),
                            cm.cornerRadius('xl'),
                            cm.bgColor('primary-container'),
                            cm.textColor('on-primary-container'),
                          )}
                          aria-hidden="true"
                        >
                          <span className={cm.cn('material-symbols-outlined')}>school</span>
                        </span>
                        <div>
                          <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                            {c.title}
                          </p>
                          {c.description ? (
                            <p
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.textColor('on-surface-variant'),
                                cm.lineClamp(1),
                              )}
                            >
                              {c.description}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.fontWeight('bold'),
                          cm.textColor('primary'),
                        )}
                      >
                        {t(
                          'stillpoint.search.courseDays',
                          { count: c.day_count },
                          { defaultValue: '{{count}}-day' },
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {sessionCards.length > 0 ? (
            <section className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <h2
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('stillpoint.search.sessionsHeading', {}, { defaultValue: 'Sessions' })}
              </h2>
              <div
                data-testid="search-sessions"
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                  cm.when({ from: 'lg' }).gridColumns(3),
                  cm.gap(4),
                )}
              >
                {sessionCards.map((s) => (
                  <SessionCard key={s.id} session={s} />
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </>
  )
}
