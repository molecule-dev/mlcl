import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { biasBucket, BiasIndicator } from '../components/BiasIndicator.js'
import { StoryListItem } from '../components/StoryListItem.js'
import { useShowBiasMeters } from '../lib/preferences.js'
import type { Source, Story } from '../lib/sampleStories.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

export function SourceDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const showBias = useShowBiasMeters()
  const { slug } = useParams<{ slug: string }>()
  const [source, setSource] = useState<Source | null>(null)
  const [stories, setStories] = useState<ReadonlyArray<Story>>([])
  const [loading, setLoading] = useState(true)
  const [following, setFollowing] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get(`/api/sources/by-slug/${slug}`).catch(() => null),
      http.get(`/api/sources/${slug}/stories`).catch(() => null),
    ])
      .then(([sRes, stRes]) => {
        if (cancelled) return
        const fetchedSource = unwrapSingle<Source>(sRes)
        const fetchedStories = unwrapList<Story>(stRes)
        setSource(fetchedSource ?? null)
        setStories(fetchedStories)
        if (fetchedSource) setFollowing(fetchedSource.following)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, slug])

  async function handleFollowToggle() {
    if (!slug) return
    const optimistic = !following
    setFollowing(optimistic)
    try {
      const res = await http.post(`/api/sources/${slug}/follow`, {})
      const next = res as { following?: boolean; data?: { following?: boolean } } | null
      const persisted = next?.following ?? next?.data?.following
      const value = typeof persisted === 'boolean' ? persisted : optimistic
      if (typeof persisted === 'boolean') setFollowing(persisted)
      // Domain event: follow state committed server-side (success point).
      void track({
        name: value ? 'source.followed' : 'source.unfollowed',
        properties: { source: slug, following: value },
      })
    } catch (_error) {
      // Optimistic update failed — revert to previous state
      setFollowing(!optimistic)
    }
  }

  const accent = useMemo(() => source?.accent_color ?? 'var(--color-primary)', [source])

  if (loading) {
    return (
      <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('sourceDetail.loading', {}, { defaultValue: 'Loading source…' })}
      </p>
    )
  }

  if (!source) {
    return (
      <div className={cm.cn(cm.sp('py', 16), cm.textCenter)}>
        <h1 className={cm.cn(cm.textSize('2xl'), cm.fontFamily('headline'), cm.fontWeight('bold'))}>
          {t('sourceDetail.notFound', {}, { defaultValue: 'Source not found.' })}
        </h1>
        <Link
          to="/sources"
          className={cm.cn(
            cm.textColor('primary'),
            cm.fontWeight('bold'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
            cm.sp('mt', 4),
            cm.display('inline-block'),
          )}
        >
          {t('sourceDetail.allSources', {}, { defaultValue: 'See all sources' })}
        </Link>
      </div>
    )
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}>
      <header
        className={cm.cn(
          cm.sp('p', 8),
          cm.flex({ direction: 'col', gap: 'lg' }),
          cm.accentCard({ tone: 'custom' }),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
        style={{ ['--mol-accent' as string]: accent }}
      >
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          <div
            className={cm.cn(
              cm.w(14),
              cm.h(14),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.textColor('primary'),
              cm.shadow('sm'),
              cm.overflow('hidden'),
            )}
          >
            {source.icon_url ? (
              <img
                src={source.icon_url}
                alt=""
                className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('contain'))}
              />
            ) : (
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
                rss_feed
              </span>
            )}
          </div>
          <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
            <p className={cm.accentCardLabel({ tone: 'custom' })}>
              {t('sourceDetail.eyebrow', {}, { defaultValue: 'Source profile' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontFamily('headline'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {source.name}
            </h1>
            {source.description && (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 1),
                )}
              >
                {source.description}
              </p>
            )}
          </div>
          <button
            disabled={!slug}
            type="button"
            onClick={handleFollowToggle}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.transition('colors'),
              following
                ? cm.cn(
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary', 90),
                  )
                : cm.cn(
                    cm.bgColor('on-surface'),
                    cm.textColor('surface'),
                    cm.when({ on: 'hover' }).bgColor('on-surface', 90),
                  ),
            )}
            aria-pressed={following}
          >
            {following
              ? t('common.following', {}, { defaultValue: 'Following' })
              : t('common.follow', {}, { defaultValue: 'Follow' })}
          </button>
        </div>

        <div
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
          )}
        >
          {[
            {
              key: 'factual',
              label: 'Factual rating',
              value: `${source.factual_rating}%`,
              icon: 'verified',
            },
            {
              key: 'stories',
              label: 'Stories indexed',
              value: source.story_count.toString(),
              icon: 'feed',
            },
            {
              key: 'bias',
              label: 'Bias position',
              // Same buckets + translations as the spectrum label below.
              value: t(
                `biasIndicator.${biasBucket(source.bias_value).key}`,
                {},
                {
                  defaultValue: biasBucket(source.bias_value).defaultLabel,
                },
              ),
              icon: 'balance',
            },
            {
              key: 'ownership',
              label: 'Ownership',
              value: source.ownership ?? '—',
              icon: 'corporate_fare',
            },
          ].map((stat) => (
            <div
              key={stat.key}
              className={cm.cn(
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.shadow('sm'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textColor('primary'),
                  cm.sp('mb', 1),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  {stat.icon}
                </span>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(`sourceDetail.stat.${stat.key}`, {}, { defaultValue: stat.label })}
                </p>
              </div>
              <p
                className={cm.cn(cm.textSize('lg'), cm.fontWeight('extrabold'), cm.tabularNumbers)}
              >
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mb', 2),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('sourceDetail.spectrumLabel', {}, { defaultValue: 'Position on the bias spectrum' })}
          </p>
          <BiasIndicator value={source.bias_value} variant="spectrum" />
        </div>
      </header>

      <section className={cm.stack(4)}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontFamily('headline'), cm.fontWeight('bold'))}>
          {t('sourceDetail.recentHeading', {}, { defaultValue: 'Recent stories from this source' })}
        </h2>
        {stories.length === 0 ? (
          <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('sourceDetail.empty', {}, { defaultValue: 'No recent coverage from this source.' })}
          </p>
        ) : (
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
            {stories.map((s) => (
              <StoryListItem
                key={s.id}
                id={s.id}
                headline={s.headline}
                excerpt={s.excerpt}
                topic={s.topic}
                topicSlug={s.topic_slug}
                sourceCount={s.source_count}
                averageBias={s.average_bias}
                showBias={showBias}
                publishedAt={s.published_at}
                imageUrl={s.image_url}
                saved={s.saved}
              />
            ))}
          </div>
        )}
      </section>

      {/* Editorial corrections log — the design's transparency sidebar section */}
      <section
        className={cm.cn(
          cm.stack(4),
          cm.sp('p', 6),
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-lowest'),
        )}
        data-mol-id="recent-corrections"
      >
        <h3
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
            history_edu
          </span>
          {t('sourceDetail.correctionsHeading', {}, { defaultValue: 'Recent Corrections' })}
        </h3>
        <ol className={cm.stack(4)}>
          {(
            [
              {
                date: t('sourceDetail.corrections.date1', {}, { defaultValue: 'Oct 12, 2023' }),
                body: t(
                  'sourceDetail.corrections.body1',
                  {},
                  {
                    defaultValue:
                      'Updated an article to clarify the timeline of events in our original report.',
                  },
                ),
              },
              {
                date: t('sourceDetail.corrections.date2', {}, { defaultValue: 'Sep 28, 2023' }),
                body: t(
                  'sourceDetail.corrections.body2',
                  {},
                  {
                    defaultValue:
                      'Corrected a misattributed quotation in coverage of the committee hearing.',
                  },
                ),
              },
              {
                date: t('sourceDetail.corrections.date3', {}, { defaultValue: 'Aug 14, 2023' }),
                body: t(
                  'sourceDetail.corrections.body3',
                  {},
                  {
                    defaultValue:
                      'Amended a headline that overstated the findings of an interim study.',
                  },
                ),
              },
            ] as ReadonlyArray<{ date: string; body: string }>
          ).map((c) => (
            <li key={c.date} className={cm.cn(cm.flex({ gap: 'md' }), cm.textSize('sm'))}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface-variant'),
                  cm.whiteSpace('nowrap'),
                )}
              >
                {c.date}
              </span>
              <span className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}>
                {c.body}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
