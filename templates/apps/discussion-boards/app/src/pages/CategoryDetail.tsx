import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { ThreadRow, type ThreadStatus } from '../components/ThreadRow.js'

interface CategoryDetail {
  id: string
  slug: string
  name: string
  description: string
  color?: string
  icon?: string
  thread_count: number
  post_count: number
}

interface ThreadSummary {
  id: string
  slug?: string
  title: string
  excerpt?: string
  author: { username: string; reputation?: number }
  category?: { name: string; slug: string; color?: string }
  reply_count: number
  view_count: number
  last_activity_at: string
  statuses?: ThreadStatus[]
  votes?: number
  unread?: boolean
  is_moderator_author?: boolean
}

const SORT_OPTIONS: Array<{
  key: 'recent' | 'top' | 'unanswered'
  defaultLabel: string
}> = [
  { key: 'recent', defaultLabel: 'Most recent' },
  { key: 'top', defaultLabel: 'Top this week' },
  { key: 'unanswered', defaultLabel: 'Unanswered' },
]

export function CategoryDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const params = useParams<{ slug: string }>()
  const [category, setCategory] = useState<CategoryDetail | null>(null)
  const [threads, setThreads] = useState<ThreadSummary[] | null>(null)
  const [sort, setSort] = useState<'recent' | 'top' | 'unanswered'>('recent')
  const [error, setError] = useState<string | null>(null)
  const [threadsError, setThreadsError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    const slug = params.slug
    if (!slug) return
    setError(null)
    setThreadsError(null)
    http
      .get<CategoryDetail>(`/api/categories-by-slug/${slug}`)
      .then((res) => !cancelled && setCategory((res?.data as CategoryDetail) ?? null))
      .catch(
        (e) => !cancelled && setError(e instanceof Error ? e.message : 'Failed to load category'),
      )
    http
      .get<{ data: ThreadSummary[] }>(`/api/categories/${slug}/threads`)
      .then((res) => {
        if (cancelled) return
        const list = res?.data?.data ?? []
        let sorted = list
        if (sort === 'top')
          sorted = [...list].sort((a, b) => (b.view_count ?? 0) - (a.view_count ?? 0))
        else if (sort === 'unanswered') sorted = list.filter((t2) => (t2.reply_count ?? 0) === 0)
        setThreads(sorted)
      })
      .catch(() => {
        // Never render the friendly empty state for a FAILED fetch — the
        // distinction matters ("nothing here yet" vs "we could not look").
        if (cancelled) return
        setThreads([])
        setThreadsError(
          t('categoryDetail.threadsFailed', {}, { defaultValue: 'Could not load threads.' }),
        )
      })
    return () => {
      cancelled = true
    }
    // `t` is intentionally excluded — including it can retrigger the fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http, params.slug, sort, reloadKey])

  const cat = category
  const list = threads ?? []

  return (
    <div className={cm.cn(cm.stack(6))}>
      {cat && (
        <header
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'md' }),
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            aria-hidden
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0, 'y'),
              cm.offset('left', 0),
              cm.w(2),
            )}
            style={{ background: cat.color ?? 'var(--color-author)' }}
          />
          <nav
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('ml', 2),
            )}
          >
            <Link to="/c" className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'))}>
              {t('categoryDetail.breadcrumb.categories', {}, { defaultValue: 'Categories' })}
            </Link>
            <span className={cm.cn(cm.sp('mx', 2), cm.textColor('on-surface-variant', 40))}>/</span>
            <span className={cm.textColor('on-surface')}>{cat.name}</span>
          </nav>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('ml', 2))}>
            <div
              className={cm.cn(
                cm.w(12),
                cm.h(12),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.roundedFull,
                cm.textColor('white'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
              )}
              style={{ background: cat.color ?? 'var(--color-author)' }}
            >
              <span className="material-symbols-outlined" aria-hidden>
                {cat.icon ?? 'forum'}
              </span>
            </div>
            <div className={cm.stack(1)}>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {cat.name}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.maxW('xl'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {cat.description}
              </p>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'lg' }),
              cm.sp('ml', 2),
              cm.flexWrap('wrap'),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('categoryDetail.stat.threads', {}, { defaultValue: 'Threads' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.tabularNumbers,
                  cm.textColor('on-surface'),
                )}
              >
                {(cat.thread_count ?? 0).toLocaleString()}
              </p>
            </div>
            <div className={cm.cn(cm.h(10), cm.w('px'), cm.bgColor('outline-variant', 40))} />
            <div>
              <p
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('categoryDetail.stat.posts', {}, { defaultValue: 'Posts' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.tabularNumbers,
                  cm.textColor('on-surface-variant'),
                )}
              >
                {(cat.post_count ?? 0).toLocaleString()}
              </p>
            </div>
            <div className={cm.cn(cm.flex1)} />
            <Link
              to={`/compose?category=${cat.slug}`}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-dark'),
                cm.transition('colors'),
                cm.shadow('sm'),
                cm.shadowColor('primary', 30),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden>
                edit_note
              </span>
              {t('categoryDetail.startThread', {}, { defaultValue: 'Start a thread' })}
            </Link>
          </div>
        </header>
      )}
      {!cat && error && (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))} role="alert">
          {error}
        </p>
      )}{' '}
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
        {SORT_OPTIONS.map((option) => {
          const isActive = sort === option.key
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => setSort(option.key)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.transition('colors'),
                cm.minH(10),
                cm.when({ from: 'md' }).minH(0),
                isActive
                  ? cm.cn(
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.shadow('sm'),
                      cm.shadowColor('primary', 30),
                    )
                  : cm.cn(
                      cm.bgColor('surface-container'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                      cm.textColor('on-surface-variant'),
                    ),
              )}
            >
              {t(`categoryDetail.sort.${option.key}`, {}, { defaultValue: option.defaultLabel })}
            </button>
          )
        })}
        <span className={cm.cn(cm.flex1)} />
        <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t(
            'categoryDetail.threadCount',
            { count: list.length.toLocaleString() },
            { defaultValue: 'Showing {{count}} threads' },
          )}
        </span>
      </div>
      {threads === null ? (
        <p className={cm.textMuted}>
          {t('categoryDetail.loading', {}, { defaultValue: 'Loading threads…' })}
        </p>
      ) : threadsError ? (
        <LoadErrorBanner message={threadsError} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : list.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.stack(3),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.alignItems('center'),
            cm.textAlign('center'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 32 }),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden
          >
            forum
          </span>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'categoryDetail.empty',
              {},
              { defaultValue: 'No threads yet. Start one — every conversation begins somewhere.' },
            )}
          </p>
          {cat && (
            <Link
              to={`/compose?category=${cat.slug}`}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.textSize('sm'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-dark'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden>
                edit_note
              </span>
              {t('categoryDetail.startThread', {}, { defaultValue: 'Start a thread' })}
            </Link>
          )}
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.overflow('hidden'),
          )}
        >
          {list.map((thread) => (
            <ThreadRow
              key={thread.id}
              id={thread.id}
              slug={thread.slug}
              title={thread.title}
              excerpt={thread.excerpt}
              author={thread.author}
              category={thread.category}
              replyCount={thread.reply_count}
              viewCount={thread.view_count}
              lastActivityAt={thread.last_activity_at}
              statuses={thread.statuses}
              votes={thread.votes}
              unread={thread.unread}
              isModeratorAuthor={thread.is_moderator_author}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default CategoryDetail
