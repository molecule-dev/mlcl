import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { PersonCard } from '../components/PersonCard.js'
import type { Person } from '../lib/people.js'
import { unwrapList } from '../lib/unwrap.js'

export function People() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [people, setPeople] = useState<Person[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const [query, setQuery] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''
    http
      .get(`/api/people${qs}`)
      .then((res) => {
        if (cancelled) return
        setPeople(unwrapList<Person>(res) ?? [])
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(
          err instanceof Error
            ? err.message
            : t('people.loadError', {}, { defaultValue: 'Failed to load people.' }),
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, reload])

  const livingCount = useMemo(() => people.filter((p) => !p.death_date).length, [people])

  return (
    <div
      className={cm.cn(cm.sp('p', 6), cm.when({ from: 'lg' }).sp('p', 8))}
      data-mol-id="page-people"
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
          cm.sp('mb', 6),
        )}
      >
        <div>
          <h1
            className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('people.title', {}, { defaultValue: 'The Ancestral Directory' })}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'people.subtitle',
              { total: people.length, living: livingCount },
              { defaultValue: '{{total}} people · {{living}} living' },
            )}
          </p>
        </div>
        <Link
          to="/people/new"
          data-mol-id="people-add"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textColor('white'),
            cm.cornerRadius('lg'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.transition('all'),
          )}
          style={{ background: 'linear-gradient(135deg, #15803d, #65a30d)' }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            person_add
          </span>
          {t('people.addPerson', {}, { defaultValue: 'Add person' })}
        </Link>
      </div>

      <div className={cm.cn(cm.maxW('md'), cm.sp('mb', 6))}>
        <label htmlFor="people-search" className={cm.srOnly}>
          {t('people.searchLabel', {}, { defaultValue: 'Search people' })}
        </label>
        <div className={cm.cn(cm.position('relative'))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 4),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('outline'),
            )}
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="people-search"
            type="search"
            data-mol-id="people-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('people.searchPlaceholder', {}, { defaultValue: 'Search by name…' })}
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 3),
              cm.sp('pl', 12),
              cm.sp('pr', 5),
              cm.textSize('sm'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.cornerRadius('xl'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('outline'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.transition('all'),
            )}
          />
        </div>
      </div>

      {loading ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textMuted)}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : error ? (
        // The banner owns the retry button's pending/disabled state; the
        // reload bump remounts the page into its loading branch, so the
        // promise only needs to hand the click off.
        <LoadErrorBanner
          message={error}
          onRetry={() => {
            setReload((n) => n + 1)
            return Promise.resolve()
          }}
          retryLabel={t('common.retry', {}, { defaultValue: 'Try again' })}
          retryMolId="people-retry"
        />
      ) : people.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('p', 10),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant', undefined, 60),
            cm.textAlign('center'),
          )}
        >
          <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
            {query
              ? t(
                  'people.noMatches',
                  {},
                  {
                    defaultValue:
                      'No one matches that search — try another spelling or maiden name.',
                  },
                )
              : t(
                  'people.empty',
                  {},
                  { defaultValue: 'No people yet — add the first person to start the tree.' },
                )}
          </p>
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'xl' }).gridColumns(3),
          )}
          data-mol-id="people-list"
        >
          {people.map((p) => (
            <PersonCard key={p.id} person={p} variant="list" />
          ))}
        </div>
      )}
    </div>
  )
}

export default People
