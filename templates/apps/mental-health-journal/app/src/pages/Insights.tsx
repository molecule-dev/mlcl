import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { MoodTrendChart } from '../components/MoodTrendChart.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface InsightsData {
  mood_trend: { date: string; score: number }[]
  top_themes: { tag: string; count: number; sentiment: 'positive' | 'neutral' | 'negative' }[]
  triggers: { trigger: string; frequency: number; mood_delta: number }[]
  ai_summary: string
  ai_summary_generated_at: string
}

const SENTIMENT_COLORS: Record<InsightsData['top_themes'][number]['sentiment'], string> = {
  positive: 'rgba(16, 185, 129, 0.18)',
  neutral: 'rgba(245, 158, 11, 0.18)',
  negative: 'rgba(239, 68, 68, 0.18)',
}

export function Insights() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [data, setData] = useState<InsightsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    http
      .get('/api/journal/insights')
      .then((res) => {
        if (cancelled) return
        const d = unwrapSingle<InsightsData>(res)
        if (d && Array.isArray((d as InsightsData).mood_trend)) setData(d)
        else setError(true)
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

  const maxThemeCount = data ? Math.max(1, ...data.top_themes.map((theme) => theme.count)) : 1

  return (
    <div
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(8, 'vertical'),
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
          {t('insights.eyebrow', {}, { defaultValue: 'Quiet patterns' })}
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
          {t('insights.heading', {}, { defaultValue: 'Insights' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('base'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
        >
          {t(
            'insights.subheading',
            {},
            {
              defaultValue:
                'Mood patterns, themes, and triggers — gathered gently from your last 30 days.',
            },
          )}
        </p>
      </header>

      {loading && !data ? (
        <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : null}
      {error && !data ? (
        <LoadErrorBanner
          message={t('insights.loadError', {}, { defaultValue: 'Could not load insights.' })}
          retryLabel={t('common.tryAgain', {}, { defaultValue: 'Try again' })}
          onRetry={() => setReload((r) => r + 1)}
        />
      ) : null}

      {data ? (
        <>
          <MoodTrendChart points={data.mood_trend} />

          <section
            className={cm.cn(
              cm.sp('p', 8),
              cm.cornerRadius('2xl'),
              cm.textColor('white'),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
            style={{
              background:
                'linear-gradient(135deg, var(--mol-color-primary) 0%, var(--mol-color-secondary) 100%)',
            }}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -16),
                cm.offset('bottom', -16),
                cm.w(48),
                cm.h(48),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
            />
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('mb', 3),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
                auto_awesome
              </span>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('insights.aiSummaryLabel', {}, { defaultValue: 'AI reflection' })}
              </span>
            </div>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('semibold'),
                cm.italic,
                cm.position('relative'),
                cm.zIndex(10),
                cm.maxW('2xl'),
              )}
            >
              “{data.ai_summary}”
            </p>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 4),
                cm.textColor('white', 75),
                cm.position('relative'),
                cm.zIndex(10),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('bold'),
              )}
            >
              {t(
                'insights.aiGeneratedAt',
                { date: new Date(data.ai_summary_generated_at).toLocaleDateString() },
                { defaultValue: 'Refreshed {{date}}' },
              )}
            </p>
          </section>

          <section
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
            )}
          >
            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.spaceBetween(4, 'vertical'),
              )}
            >
              <h3
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('insights.themesHeading', {}, { defaultValue: 'Top themes' })}
              </h3>
              {data.top_themes.length === 0 ? (
                <p
                  className={cm.cn(
                    cm.sp('py', 4),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'insights.themesEmpty',
                    {},
                    {
                      defaultValue:
                        'No themes yet — add a tag or two to your entries and they will gather here.',
                    },
                  )}
                </p>
              ) : (
                <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
                  {data.top_themes.map((theme) => (
                    <li key={theme.tag} className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.fontWeight('semibold'),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 11 }),
                          cm.sp('py', 0.5),
                          cm.flexShrink(0),
                        )}
                        style={{
                          backgroundColor: SENTIMENT_COLORS[theme.sentiment],
                          color: 'var(--mol-color-primary)',
                        }}
                      >
                        #{theme.tag}
                      </span>
                      <div
                        className={cm.cn(
                          cm.flex1,
                          cm.h(2),
                          cm.cornerRadius('full'),
                          cm.bgColor('surface-container'),
                          cm.position('relative'),
                          cm.overflow('hidden'),
                        )}
                      >
                        <div
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.inset(0, 'y'),
                            cm.offset('left', 0),
                            cm.cornerRadius('full'),
                          )}
                          style={{
                            width: `${(theme.count / maxThemeCount) * 100}%`,
                            background:
                              'linear-gradient(90deg, var(--mol-color-primary), var(--mol-color-secondary))',
                          }}
                        />
                      </div>
                      <span
                        className={cm.cn(
                          cm.fontWeight('extrabold'),
                          cm.textSize('sm'),
                          cm.tabularNumbers,
                          cm.flexShrink(0),
                          cm.w(8),
                          cm.textAlign('right'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {theme.count}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.spaceBetween(4, 'vertical'),
              )}
            >
              <h3
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'insights.triggersHeading',
                  {},
                  { defaultValue: 'Patterns that move your mood' },
                )}
              </h3>
              {data.triggers.length === 0 ? (
                <p
                  className={cm.cn(
                    cm.sp('py', 4),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'insights.triggersEmpty',
                    {},
                    {
                      defaultValue:
                        'Nothing to notice yet. A few entries over some days will show your patterns.',
                    },
                  )}
                </p>
              ) : (
                <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
                  {data.triggers.map((trigger) => {
                    const positive = trigger.mood_delta >= 0
                    return (
                      <li
                        key={trigger.trigger}
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                          cm.sp('p', 3),
                          cm.cornerRadius('xl'),
                          cm.bgColor('surface-container'),
                        )}
                      >
                        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize('2xl'),
                              cm.flexShrink(0),
                            )}
                            aria-hidden="true"
                            style={{
                              color: positive ? 'var(--color-success)' : 'var(--color-error)',
                              fontVariationSettings: "'FILL' 1",
                            }}
                          >
                            {positive ? 'trending_up' : 'trending_down'}
                          </span>
                          <div>
                            <p
                              className={cm.cn(
                                cm.textSize('sm'),
                                cm.fontWeight('bold'),
                                cm.textColor('on-surface'),
                              )}
                            >
                              {trigger.trigger}
                            </p>
                            <p
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.textColor('on-surface-variant'),
                              )}
                            >
                              {t(
                                'insights.triggerFrequency',
                                { count: trigger.frequency },
                                { defaultValue: 'noticed {{count}}× this month' },
                              )}
                            </p>
                          </div>
                        </div>
                        <span
                          className={cm.cn(
                            cm.textSize('lg'),
                            cm.fontWeight('extrabold'),
                            cm.letterSpacing('tight'),
                            cm.tabularNumbers,
                          )}
                          style={{
                            color: positive ? 'var(--color-success)' : 'var(--color-error)',
                          }}
                        >
                          {positive ? '+' : ''}
                          {(trigger.mood_delta * 100).toFixed(0)}%
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  )
}
