import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapList } from '../lib/unwrap.js'

interface Prompt {
  id: string
  slug: string
  text: string
  category: 'gratitude' | 'feeling' | 'kindness' | 'learn' | 'release' | 'connection'
  is_favorite: boolean
}

const CATEGORY_META: Record<Prompt['category'], { icon: string; label: string; color: string }> = {
  gratitude: {
    icon: 'volunteer_activism',
    label: 'Gratitude',
    color: 'var(--color-prompt-gratitude)',
  },
  feeling: { icon: 'sentiment_satisfied', label: 'Feeling', color: 'var(--color-prompt-feeling)' },
  kindness: { icon: 'favorite', label: 'Kindness', color: 'var(--color-prompt-kindness)' },
  learn: { icon: 'school', label: 'Learn', color: 'var(--color-prompt-learn)' },
  release: { icon: 'spa', label: 'Release', color: 'var(--color-prompt-release)' },
  connection: { icon: 'group', label: 'Connection', color: 'var(--color-prompt-connection)' },
}

const FILTERS: { key: 'all' | 'favorites' | Prompt['category']; defaultLabel: string }[] = [
  { key: 'all', defaultLabel: 'All' },
  { key: 'favorites', defaultLabel: 'Favorites' },
  { key: 'gratitude', defaultLabel: 'Gratitude' },
  { key: 'feeling', defaultLabel: 'Feeling' },
  { key: 'kindness', defaultLabel: 'Kindness' },
  { key: 'learn', defaultLabel: 'Learn' },
  { key: 'release', defaultLabel: 'Release' },
  { key: 'connection', defaultLabel: 'Connection' },
]

export function Prompts() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [prompts, setPrompts] = useState<Prompt[]>([])
  const [filter, setFilter] = useState<'all' | 'favorites' | Prompt['category']>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    http
      .get('/api/journal/prompts')
      .then((res) => {
        if (cancelled) return
        setPrompts(unwrapList<Prompt>(res))
      })
      .catch(() => {
        // Flag only; translated at render (see Journal note on t churn).
        if (!cancelled) setError(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, reload])

  const toggleFavorite = async (id: string) => {
    const prev = prompts
    const target = prompts.find((p) => p.id === id)
    const nowFavorite = target ? !target.is_favorite : true
    setPrompts(prompts.map((p) => (p.id === id ? { ...p, is_favorite: nowFavorite } : p)))
    try {
      await http.post(`/api/journal/prompts/${id}/favorite`, {})
      // Domain event at the commit point (no-op without a provider bonded).
      void track({
        name: nowFavorite ? 'prompt.favorited' : 'prompt.unfavorited',
        properties: { prompt_id: id },
      })
    } catch (_error) {
      // optimistic update failed; revert to previous state
      setPrompts(prev)
    }
  }

  const filtered = useMemo(() => {
    if (filter === 'all') return prompts
    if (filter === 'favorites') return prompts.filter((p) => p.is_favorite)
    return prompts.filter((p) => p.category === filter)
  }, [prompts, filter])

  return (
    <div
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('prompts.eyebrow', {}, { defaultValue: 'A starting place' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 2),
          )}
        >
          {t('prompts.heading', {}, { defaultValue: 'Prompt library' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('base'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
        >
          {t(
            'prompts.subheading',
            {},
            { defaultValue: 'Gentle questions to help when the page feels too blank.' },
          )}
        </p>
      </header>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.transition('colors'),
              filter === f.key
                ? cm.cn(cm.textColor('white'), cm.shadow('sm'))
                : cm.cn(
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  ),
            )}
            style={
              filter === f.key
                ? {
                    background:
                      'linear-gradient(90deg, var(--mol-color-primary), var(--mol-color-secondary))',
                  }
                : undefined
            }
          >
            {t(`prompts.filter.${f.key}`, {}, { defaultValue: f.defaultLabel })}
          </button>
        ))}
      </div>

      {loading ? (
        <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('prompts.loading', {}, { defaultValue: 'Loading prompts…' })}
        </p>
      ) : error ? (
        <LoadErrorBanner
          message={t('prompts.loadError', {}, { defaultValue: 'Failed to load prompts.' })}
          retryLabel={t('common.tryAgain', {}, { defaultValue: 'Try again' })}
          onRetry={() => setReload((r) => r + 1)}
        />
      ) : filtered.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('prompts.empty', {}, { defaultValue: 'No prompts match this filter yet.' })}
        </p>
      ) : (
        <ul
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
          )}
        >
          {filtered.map((p) => {
            const meta = CATEGORY_META[p.category]
            return (
              <li
                key={p.id}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.accentCard({ tone: 'custom' }),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('transform'),
                  'group',
                )}
                style={{ ['--mol-accent' as string]: meta.color }}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 3),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{ backgroundColor: `${meta.color}22`, color: meta.color }}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      {meta.icon}
                    </span>
                    {t(`prompts.category.${p.category}`, {}, { defaultValue: meta.label })}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(p.id)}
                    aria-pressed={p.is_favorite}
                    aria-label={t(
                      p.is_favorite ? 'prompts.unfavorite' : 'prompts.favorite',
                      {},
                      { defaultValue: p.is_favorite ? 'Remove favorite' : 'Save favorite' },
                    )}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(11),
                      cm.h(11),
                      cm.cornerRadius('full'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.transition('colors'),
                    )}
                  >
                    <span
                      className="material-symbols-outlined"
                      style={
                        p.is_favorite
                          ? { color: 'var(--mol-color-primary)', fontVariationSettings: "'FILL' 1" }
                          : undefined
                      }
                    >
                      {p.is_favorite ? 'favorite' : 'favorite_border'}
                    </span>
                  </button>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('semibold'),
                    cm.italic,
                    cm.textColor('on-surface'),
                  )}
                >
                  “{p.text}”
                </p>
                <Link
                  to={`/journal/new?prompt=${encodeURIComponent(p.slug)}&text=${encodeURIComponent(p.text)}`}
                  className={cm.cn(
                    cm.sp('mt', 4),
                    cm.fontWeight('bold'),
                    cm.textSize('xs'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).opacity(80),
                  )}
                >
                  {t('prompts.writeAbout', {}, { defaultValue: 'Write about this' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                    arrow_forward
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
