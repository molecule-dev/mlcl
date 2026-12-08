import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BiasIndicator } from '../components/BiasIndicator.js'
import type { Topic } from '../lib/sampleStories.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface TopicWithFollow extends Topic {
  following?: boolean
}

export function Topics() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [topics, setTopics] = useState<ReadonlyArray<TopicWithFollow>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pendingSlug, setPendingSlug] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/topics')
      .then((res) => {
        if (cancelled) return
        setTopics(unwrapList<TopicWithFollow>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('topics.loadError', {}, { defaultValue: 'Failed to load topics.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const handleFollowToggle = useCallback(
    async (slug: string) => {
      const target = topics.find((tt) => tt.slug === slug)
      if (!target) return
      const optimisticFollowing = !target.following
      setPendingSlug(slug)
      setTopics((prev) =>
        prev.map((tt) => (tt.slug === slug ? { ...tt, following: optimisticFollowing } : tt)),
      )
      try {
        const res = await http.post(`/api/topics/${slug}/follow`, {})
        const persisted = unwrapSingle<{ following?: boolean }>(res)
        const next = persisted?.following ?? optimisticFollowing
        setTopics((prev) => prev.map((tt) => (tt.slug === slug ? { ...tt, following: next } : tt)))
        // Domain event: follow state committed server-side (success point).
        void track({
          name: next ? 'topic.followed' : 'topic.unfollowed',
          properties: { topic: slug, following: next },
        })
      } catch (_error) {
        // Optimistic update failed — revert to previous state
        setTopics((prev) =>
          prev.map((tt) => (tt.slug === slug ? { ...tt, following: !optimisticFollowing } : tt)),
        )
      } finally {
        setPendingSlug(null)
      }
    },
    [http, topics],
  )

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 1),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('orange-800'),
            cm.when({ dark: true }).textColor('secondary'),
          )}
        >
          {t('topics.eyebrow', {}, { defaultValue: 'Browse the spectrum' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontFamily('headline'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('topics.heading', {}, { defaultValue: 'Topics' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 1),
            cm.textColor('on-surface-variant'),
            cm.maxW('2xl'),
          )}
        >
          {t(
            'topics.subheading',
            {},
            {
              defaultValue:
                'Follow the topics you care about. Bias is averaged across the sources covering each one.',
            },
          )}
        </p>
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading && !loading && topics.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('topics.loading', {}, { defaultValue: 'Loading topics…' })}
        </p>
      ) : !loading && topics.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('topics.empty', {}, { defaultValue: 'No topics yet.' })}
        </p>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          {topics.map((topic) => (
            <article
              key={topic.slug}
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.sp('p', 6),
                topic.accent_color && cm.accentCard({ tone: 'custom' }),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.transition('all'),
                'group',
              )}
              style={
                topic.accent_color ? { ['--mol-accent' as string]: topic.accent_color } : undefined
              }
            >
              <header className={cm.flex({ align: 'center', gap: 'md' })}>
                <Link
                  to={`/topics/${topic.slug}`}
                  className={cm.cn(
                    cm.w(11),
                    cm.h(11),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.textColor('primary'),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                  )}
                  aria-label={topic.label}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
                    {topic.icon}
                  </span>
                </Link>
                <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                  <h2
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontFamily('headline'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                    )}
                  >
                    <Link
                      to={`/topics/${topic.slug}`}
                      className={cm.cn(
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      {topic.label}
                    </Link>
                  </h2>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'topics.storyCount',
                      { count: topic.story_count },
                      { defaultValue: '{{count}} stories today' },
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleFollowToggle(topic.slug)}
                  disabled={pendingSlug === topic.slug}
                  aria-pressed={!!topic.following}
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('full'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.transition('colors'),
                    topic.following
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                      : cm.cn(
                          cm.bgColor('surface-container-low'),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).bgColor('primary'),
                          cm.when({ on: 'hover' }).textColor('on-primary'),
                        ),
                    pendingSlug === topic.slug ? cm.cn(cm.opacity(60), cm.cursor('wait')) : '',
                  )}
                >
                  {topic.following
                    ? t('common.following', {}, { defaultValue: 'Following' })
                    : t('common.follow', {}, { defaultValue: 'Follow' })}
                </button>
              </header>
              {topic.average_bias !== undefined && (
                <BiasIndicator value={topic.average_bias} variant="spectrum" hideLabel />
              )}
              <Link
                to={`/topics/${topic.slug}`}
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.minH({ px: 32 }),
                  cm.gap(1),
                  cm.alignSelf('start'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).translateX(1),
                  cm.transition('transform'),
                )}
              >
                {t('topics.openLink', {}, { defaultValue: 'Open topic' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
