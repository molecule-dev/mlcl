import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import {
  type ApiPlan,
  type ApiSubscription,
  centsToLabel,
  unwrapList,
  unwrapSingle,
} from '../lib/api.js'

type BoxFilter = 'all' | 'available' | 'subscribed'

const filters: { id: BoxFilter; labelKey: string; labelDefault: string }[] = [
  { id: 'all', labelKey: 'boxes.filter.all', labelDefault: 'All editions' },
  { id: 'available', labelKey: 'boxes.filter.available', labelDefault: 'Available' },
  { id: 'subscribed', labelKey: 'boxes.filter.subscribed', labelDefault: 'My subscription' },
]

export function Boxes() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [filter, setFilter] = useState<BoxFilter>('all')
  const [query, setQuery] = useState('')
  const [plans, setPlans] = useState<ApiPlan[]>([])
  const [subscription, setSubscription] = useState<ApiSubscription | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let cancelled = false
    let failed = false
    Promise.all([
      http
        .get('/api/plans')
        .then(unwrapList<ApiPlan>)
        .catch(() => {
          failed = true
          return []
        }),
      http
        .get('/api/subscriptions/mine')
        .then(unwrapSingle<ApiSubscription>)
        .catch(() => {
          failed = true
          return null
        }),
    ])
      .then(([list, sub]) => {
        if (cancelled) return
        setPlans(list)
        setSubscription(sub)
        setLoadError(failed)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return plans.filter((p) => {
      const isCurrent = subscription?.plan_id === p.id
      const matchesFilter =
        filter === 'all' ||
        (filter === 'available' && !isCurrent) ||
        (filter === 'subscribed' && isCurrent)
      const matchesQuery =
        !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
      return matchesFilter && matchesQuery
    })
  }, [plans, filter, query, subscription])

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.sp('py', 8))}
      data-testid="boxes-page"
    >
      <div
        className={cm.cn(cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }))}
      >
        <div>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('boxes.eyebrow', { appName: APP_NAME }, { defaultValue: 'The {{appName}} archive' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('boxes.heading', {}, { defaultValue: 'Browse every edition' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.textColor('on-surface-variant'),
              cm.maxW('2xl'),
            )}
          >
            {t(
              'boxes.subtitle',
              {},
              {
                defaultValue:
                  'Each tier is a small-batch story. Add one to your queue or swap it into your next month.',
              },
            )}
          </p>
        </div>
        <label
          aria-label={t('boxes.search.label', {}, { defaultValue: 'Search editions' })}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.roundedFull,
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.when({ on: 'focus-within' }).borderColor('primary'),
            cm.transition('colors'),
            cm.minW({ px: 280 }),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('base'),
              cm.textColor('on-surface-variant'),
            )}
          >
            search
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('boxes.search.placeholder', {}, { defaultValue: 'Search editions…' })}
            data-testid="boxes-search"
            className={cm.cn(
              cm.flexFactor(1),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.outline('none'),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
            )}
          />
        </label>
      </div>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            data-testid={`boxes-filter-${f.id}`}
            aria-pressed={filter === f.id}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.transition('all'),
              filter === f.id
                ? cm.cn(cm.bgColor('on-surface'), cm.textColor('surface'), cm.shadow('sm'))
                : cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  ),
            )}
          >
            {t(f.labelKey, {}, { defaultValue: f.labelDefault })}
          </button>
        ))}
      </div>

      {loading ? (
        <div
          className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}
          data-testid="boxes-loading"
        >
          {t('boxes.loading', {}, { defaultValue: 'Loading editions…' })}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          data-testid="boxes-error"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
            cm.sp('p', 5),
            cm.cornerRadius('2xl'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
          )}
        >
          <span className={cm.cn(cm.fontWeight('medium'))}>
            {t(
              'boxes.loadError',
              {},
              { defaultValue: 'We could not load the editions. Check your connection and retry.' },
            )}
          </span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={cm.cn(
              cm.sp('px', 4),
              cm.minH({ px: 40 }),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textSize('sm'),
              cm.borderWidth(2),
              cm.borderColor('error'),
              cm.textColor('error'),
              cm.when({ on: 'hover' }).bgColor('error'),
              cm.when({ on: 'hover' }).textColor('surface'),
              cm.transition('colors'),
            )}
          >
            {t('common.retry', {}, { defaultValue: 'Retry' })}
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.sp('py', 16),
            cm.textCenter,
          )}
          data-testid="boxes-empty"
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.textColor('on-surface-variant', 60),
            )}
          >
            inbox
          </span>
          <p
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}
          >
            {t('boxes.empty.title', {}, { defaultValue: 'No editions match.' })}
          </p>
          <p className={cm.textMuted}>
            {t(
              'boxes.empty.body',
              {},
              { defaultValue: 'Try a different filter or clear your search.' },
            )}
          </p>
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
          data-testid="boxes-grid"
        >
          {visible.map((p) => {
            const isCurrent = subscription?.plan_id === p.id
            return (
              <Link
                key={p.id}
                to={`/boxes/${p.id}`}
                data-testid={`box-card-${p.slug ?? p.id}`}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'sm' }),
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.transition('all'),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm' }))}>
                  <h2
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {p.name}
                  </h2>
                  {isCurrent && (
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.fontWeight('bold'),
                        cm.roundedFull,
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.bgColor('primary', 10),
                        cm.textColor('primary'),
                      )}
                    >
                      {t('nav.current', {}, { defaultValue: 'Current' })}
                    </span>
                  )}
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineClamp(3),
                  )}
                >
                  {p.description}
                </p>
                <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }), cm.sp('mt', 2))}>
                  <span
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.textColor('primary'),
                      cm.tabularNumbers,
                    )}
                  >
                    {centsToLabel(p.price, p.currency)}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {`/ ${p.interval}`}
                  </span>
                </div>
                <ul
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'xs' }),
                    cm.sp('mt', 2),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {p.features.slice(0, 3).map((f, i) => (
                    <li key={i} className={cm.cn(cm.flex({ align: 'start', gap: 'xs' }))}>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('base'),
                          cm.textColor('primary'),
                        )}
                      >
                        check_small
                      </span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <span
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('primary'),
                  )}
                >
                  {t('boxes.card.cta', {}, { defaultValue: 'View edition →' })}
                </span>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default Boxes
