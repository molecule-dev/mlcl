import { useCallback, useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { AnalyticsStatTile } from '../components/AnalyticsStatTile.js'
import { PresentationBuilderLayout } from '../components/PresentationBuilderLayout.js'

interface Presentation {
  id: string
  title: string
  is_public: boolean
  slide_count: number
  created_at: string
  updated_at: string
}

export function Analytics() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [decks, setDecks] = useState<Presentation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get<Presentation[]>('/presentations')
      .then((res) => {
        if (cancelled) return
        setDecks(res.data)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setDecks([])
        setError(err instanceof Error ? err.message : 'Failed to load analytics')
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  useEffect(reload, [reload])

  const stats = useMemo<Array<Parameters<typeof AnalyticsStatTile>[0]>>(() => {
    const totalSlides = decks.reduce((s, d) => s + (d.slide_count ?? 0), 0)
    const publicCount = decks.filter((d) => d.is_public).length
    const editedThisWeek = decks.filter(
      (d) => Date.now() - new Date(d.updated_at).getTime() < 7 * 24 * 60 * 60 * 1000,
    ).length
    return [
      {
        label: t('analytics.stats.decks', {}, { defaultValue: 'Total decks' })!,
        value: String(decks.length),
        eyebrow: t('analytics.stats.allTime', {}, { defaultValue: 'In your studio' })!,
        accentColor: '#7c3aed',
        iconName: 'co_present',
        sparkline: [0.2, 0.3, 0.28, 0.42, 0.36, 0.55, 0.5, 0.68, 0.72, 0.66, 0.78, 0.85, 0.9, 0.95],
      },
      {
        label: t('analytics.stats.slides', {}, { defaultValue: 'Total slides' })!,
        value: String(totalSlides),
        eyebrow: t('analytics.stats.acrossDecks', {}, { defaultValue: 'Across all decks' })!,
        accentColor: '#ec4899',
        iconName: 'filter_none',
        sparkline: [0.4, 0.42, 0.45, 0.41, 0.5, 0.48, 0.52, 0.55, 0.51, 0.58, 0.6, 0.62, 0.66, 0.7],
      },
      {
        label: t('analytics.stats.public', {}, { defaultValue: 'Public decks' })!,
        value: String(publicCount),
        eyebrow: t('analytics.stats.shareable', {}, { defaultValue: 'Currently shareable' })!,
        accentColor: '#06b6d4',
        iconName: 'public',
        sparkline: [
          0.7, 0.66, 0.72, 0.74, 0.68, 0.65, 0.7, 0.69, 0.66, 0.62, 0.66, 0.6, 0.62, 0.58,
        ],
      },
      {
        label: t('analytics.stats.recent', {}, { defaultValue: 'Edited this week' })!,
        value: String(editedThisWeek),
        eyebrow: t('analytics.stats.last7', {}, { defaultValue: 'Last 7 days' })!,
        accentColor: '#f59e0b',
        iconName: 'edit_note',
        sparkline: [0.1, 0.12, 0.18, 0.2, 0.22, 0.28, 0.32, 0.34, 0.4, 0.45, 0.52, 0.6, 0.68, 0.74],
      },
    ]
  }, [decks, t])

  const topDecks = useMemo(
    () =>
      [...decks]
        .sort((a, b) => b.slide_count - a.slide_count)
        .slice(0, 5)
        .map((d) => ({
          id: d.id,
          title: d.title || t('decks.untitled', {}, { defaultValue: 'Untitled deck' })!,
          slides: d.slide_count,
          updated: new Date(d.updated_at).toLocaleDateString(),
        })),
    [decks, t],
  )

  return (
    <PresentationBuilderLayout
      eyebrow={t('nav.analytics', {}, { defaultValue: 'Analytics' })!}
      title={t('analytics.title', {}, { defaultValue: 'Stage performance' })!}
    >
      <div className={cm.cn(cm.stack(8))}>
        {error && (
          <LoadErrorBanner
            data-testid="analytics-error"
            message={error}
            onRetry={() => void reload()}
            retryLabel={t('common.retry', {}, { defaultValue: 'Retry' })}
          />
        )}
        <div data-testid="analytics-stats" className={cm.cn(cm.grid({ cols: 12, gap: 'md' }))}>
          {stats.map((s) => (
            <div
              key={s.label}
              className={cm.cn(
                cm.columnSpan(12),
                cm.when({ from: 'sm' }).columnSpan(6),
                cm.when({ from: 'lg' }).columnSpan(3),
              )}
            >
              <AnalyticsStatTile {...s} />
            </div>
          ))}
        </div>

        <article
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            cm.sp('p', 6),
            cm.stack(4),
            cm.columnSpan(12),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.shadow('sm'),
          )}
        >
          <div className={cm.stack(1)}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('analytics.topDecks.eyebrow', {}, { defaultValue: 'Top decks' })}
            </span>
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('analytics.topDecks.title', {}, { defaultValue: 'Largest decks in your studio' })}
            </h2>
          </div>
          {loading ? (
            <div
              data-testid="analytics-loading"
              className={cm.cn(
                cm.sp('p', 6),
                cm.textColor('on-surface-variant'),
                cm.textAlign('center'),
              )}
            >
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </div>
          ) : topDecks.length === 0 ? (
            <div
              data-testid="analytics-empty"
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center' }),
                cm.sp('p', 8),
                cm.stack(2),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }))}>monitoring</span>
              <span>
                {t('analytics.empty', {}, { defaultValue: 'Create decks to see analytics here.' })}
              </span>
            </div>
          ) : (
            <table
              data-testid="analytics-top-table"
              className={cm.cn(cm.w('full'), cm.textAlign('left'))}
            >
              <thead>
                <tr
                  className={cm.cn(
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                >
                  <th
                    className={cm.cn(
                      cm.sp('py', 2),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('analytics.topDecks.deck', {}, { defaultValue: 'Deck' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.sp('py', 2),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                      cm.textAlign('right'),
                    )}
                  >
                    {t('analytics.topDecks.slides', {}, { defaultValue: 'Slides' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.sp('py', 2),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                      cm.textAlign('right'),
                    )}
                  >
                    {t('analytics.topDecks.updated', {}, { defaultValue: 'Updated' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('surface-container'))}>
                {topDecks.map((d) => (
                  <tr
                    key={d.id}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    <td
                      className={cm.cn(
                        cm.sp('py', 3),
                        cm.fontWeight('semibold'),
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {d.title}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('py', 3),
                        cm.fontWeight('bold'),
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                        cm.tabularNumbers,
                        cm.textAlign('right'),
                      )}
                    >
                      {d.slides.toLocaleString()}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('py', 3),
                        cm.fontWeight('semibold'),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.textAlign('right'),
                      )}
                    >
                      {d.updated}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </article>
      </div>
    </PresentationBuilderLayout>
  )
}

export default Analytics
