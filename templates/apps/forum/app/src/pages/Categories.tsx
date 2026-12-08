/**
 * Categories — /categories grid of all communities.
 *
 * Layout: filter tabs → grid of CategoryCard (3-col on lg).
 *
 * Loads real categories from `GET /api/categories` (auto-seeded on
 * first hit by the API). The filter pills work client-side:
 * "Subscribed" matches the user's category bookmarks (the same
 * bookmark rows CategoryDetail's Subscribe button writes), "Trending"
 * sorts by member/thread counts, "New" sorts by creation date.
 */
import { useEffect, useMemo, useState } from 'react'

import { getClient as getHttpClient } from '@molecule/app-http'
import { error as logError } from '@molecule/app-logger'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { CategoryCard, type CategoryCardData } from '../components/CategoryCard.js'

const FILTERS = [
  { id: 'all', labelKey: 'categories.filterAll', defaultLabel: 'All' },
  { id: 'subscribed', labelKey: 'categories.filterSubscribed', defaultLabel: 'Subscribed' },
  { id: 'trending', labelKey: 'categories.filterTrending', defaultLabel: 'Trending' },
  { id: 'new', labelKey: 'categories.filterNew', defaultLabel: 'New' },
] as const

interface ApiCategory {
  id: string
  slug: string
  name: string
  description?: string | null
  color?: string | null
  icon?: string | null
  thread_count?: number | null
  subscriber_count?: number | null
  created_at: string
}

function isLikelyEmoji(value: string | null | undefined): boolean {
  if (!value) return false
  return /[\p{Extended_Pictographic}\u{1F300}-\u{1FAFF}]/u.test(value)
}

function toCardData(api: ApiCategory): CategoryCardData {
  const isEmoji = isLikelyEmoji(api.icon)
  return {
    slug: api.slug,
    name: api.name,
    description: api.description ?? '',
    emoji: isEmoji ? (api.icon ?? undefined) : undefined,
    icon: isEmoji ? undefined : (api.icon ?? undefined),
    subscribers: api.subscriber_count ?? 0,
    activeNow: undefined,
    accentColor: api.color ?? undefined,
  }
}

export function Categories() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [active, setActive] = useState<(typeof FILTERS)[number]['id']>('all')
  const [categories, setCategories] = useState<ApiCategory[]>([])
  const [subscribedIds, setSubscribedIds] = useState<ReadonlySet<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    void (async () => {
      try {
        const http = getHttpClient()
        const res = await http.get<ApiCategory[]>('/api/categories')
        if (!mounted) return
        setCategories(res.data ?? [])
      } catch (error) {
        logError('categories.load', error)
        if (!mounted) return
        setError(t('categories.loadError', {}, { defaultValue: 'Could not load communities.' }))
      } finally {
        if (mounted) setLoading(false)
      }
    })()
    // Load the user's category subscriptions (bookmark rows with
    // resourceType="category" — the same rows CategoryDetail toggles).
    void (async () => {
      try {
        const http = getHttpClient()
        const res = await http.get<{ data?: Array<{ resourceId: string }> }>(
          '/api/bookmarks?resourceType=category&limit=100',
        )
        if (!mounted) return
        setSubscribedIds(new Set((res.data?.data ?? []).map((b) => b.resourceId)))
      } catch (error) {
        // Non-fatal: the "Subscribed" filter simply shows an empty state.
        logError('categories.loadSubscriptions', error)
      }
    })()
    return () => {
      mounted = false
    }
  }, [t])

  const visible = useMemo(() => {
    if (active === 'subscribed') return categories.filter((c) => subscribedIds.has(c.id))
    if (active === 'trending') {
      return [...categories].sort(
        (a, b) =>
          (b.subscriber_count ?? 0) - (a.subscriber_count ?? 0) ||
          (b.thread_count ?? 0) - (a.thread_count ?? 0),
      )
    }
    if (active === 'new') {
      return [...categories].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      )
    }
    return categories
  }, [categories, subscribedIds, active])

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('categories.eyebrow', {}, { defaultValue: 'Communities' })}
        </span>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('3xl'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('categories.title', {}, { defaultValue: 'Find your room' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}>
          {t(
            'categories.subtitle',
            { appName: APP_NAME },
            {
              defaultValue:
                'Browse {{appName}} communities by activity, subject, and how loud they are. Subscribe to add a feed to your home.',
            },
          )}
        </p>
      </div>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
        {FILTERS.map((filter) => {
          const isActive = filter.id === active
          return (
            <button
              key={filter.id}
              type="button"
              onClick={() => setActive(filter.id)}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.transition('colors'),
                isActive
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low', 60),
                    ),
              )}
            >
              {t(filter.labelKey, {}, { defaultValue: filter.defaultLabel })}
            </button>
          )
        })}
      </div>

      {loading && (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('categories.loading', {}, { defaultValue: 'Loading communities…' })}
        </p>
      )}
      {error && <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p>}
      {!loading && !error && visible.length === 0 && (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'sm', align: 'center' }),
            cm.sp('p', 8),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant', undefined, 60),
            cm.textColor('on-surface-variant'),
            cm.textAlign('center'),
          )}
        >
          <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
            {active === 'subscribed'
              ? t(
                  'categories.emptySubscribed',
                  {},
                  { defaultValue: 'You have not subscribed to any communities yet.' },
                )
              : t('categories.emptyFilter', {}, { defaultValue: 'No communities to show.' })}
          </p>
          {active === 'subscribed' && (
            <p className={cm.cn(cm.textSize('sm'))}>
              {t(
                'categories.emptySubscribedHint',
                {},
                { defaultValue: 'Open a community and hit Subscribe to add it here.' },
              )}
            </p>
          )}
        </div>
      )}
      {!loading && !error && (
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gap(4),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          {visible.map((c) => (
            <CategoryCard key={c.slug} category={toCardData(c)} />
          ))}
        </div>
      )}
    </div>
  )
}

export default Categories
