import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

type GuideCategory = 'getting-started' | 'authentication' | 'core' | 'advanced' | 'recipes'

interface Guide {
  id: string
  title: string
  description: string
  category: GuideCategory
  read_time?: number | null
  updated?: string | null
}

const CATEGORY_TINT: Record<GuideCategory, string> = {
  get 'getting-started'() {
    return getClassMap().cn(
      getClassMap().bgColor('emerald-500', 15),
      getClassMap().textColor('emerald-300'),
    )
  },
  get authentication() {
    return getClassMap().cn(
      getClassMap().bgColor('blue-500', 15),
      getClassMap().textColor('blue-300'),
    )
  },
  get core() {
    return getClassMap().cn(
      getClassMap().bgColor('violet-500', 15),
      getClassMap().textColor('violet-300'),
    )
  },
  get advanced() {
    return getClassMap().cn(
      getClassMap().bgColor('amber-500', 15),
      getClassMap().textColor('amber-300'),
    )
  },
  get recipes() {
    return getClassMap().cn(
      getClassMap().bgColor('rose-500', 15),
      getClassMap().textColor('rose-300'),
    )
  },
}

function categoryTint(c: string | null | undefined): string {
  const cm = getClassMap()
  return c && c in CATEGORY_TINT
    ? CATEGORY_TINT[c as GuideCategory]
    : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant'))
}

function fmtUpdated(value: string | null | undefined): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function Guides() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [guides, setGuides] = useState<Guide[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/guides')
      .then((res) => {
        if (!cancelled) setGuides(unwrapList<Guide>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('guides.loadError', {}, { defaultValue: 'Failed to load guides.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('6xl'), cm.mxAuto, cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('emerald-400'),
            cm.fontFamily('mono'),
            cm.sp('mb', 2),
          )}
        >
          {t('guides.eyebrow', {}, { defaultValue: 'GUIDES' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('guides.heading', {}, { defaultValue: 'Long-form how-tos' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}>
          {loading
            ? t('guides.loading', {}, { defaultValue: 'Loading guides…' })
            : t(
                'guides.subheading',
                { count: guides.length },
                { defaultValue: '{{count}} guides · search by category' },
              )}
        </p>
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : guides.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('guides.empty', {}, { defaultValue: 'No guides published yet — check back soon.' })}
        </p>
      ) : (
        <section
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
          )}
        >
          {guides.map((g) => (
            <Link
              key={g.id}
              to={`/docs/guides/${g.id}`}
              className={cm.cn(
                cm.sp('p', 6),
                cm.display('block'),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.when({ on: 'hover' }).shadow('2xl'),
                cm.when({ on: 'hover' }).shadowColor('emerald-500', 5),
                cm.transition('all'),
                'group',
              )}
            >
              <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 9 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.fontFamily('mono'),
                    categoryTint(g.category),
                  )}
                >
                  {(g.category ?? 'core').replace('-', ' ')}
                </span>
                {g.read_time != null ? (
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                      cm.fontFamily('mono'),
                    )}
                  >
                    {t(
                      'guides.readTime',
                      { mins: g.read_time },
                      { defaultValue: '{{mins}} min read' },
                    )}
                  </span>
                ) : null}
              </div>
              <h3
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.sp('mt', 4),
                  cm.sp('mb', 2),
                  cm.fontWeight('bold'),
                  cm.when({ group: 'hover' }).textColor('emerald-400'),
                  cm.transition('colors'),
                )}
              >
                {g.title}
              </h3>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                  cm.lineClamp(2),
                )}
              >
                {g.description}
              </p>
              {g.updated ? (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 4),
                    cm.textColor('on-surface-variant'),
                    cm.fontFamily('mono'),
                    cm.tabularNumbers,
                  )}
                >
                  {t(
                    'guides.updated',
                    { date: fmtUpdated(g.updated) },
                    { defaultValue: 'Updated {{date}}' },
                  )}
                </p>
              ) : null}
            </Link>
          ))}
        </section>
      )}
    </div>
  )
}
