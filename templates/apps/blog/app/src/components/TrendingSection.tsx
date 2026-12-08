import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface Post {
  id: string
  title: string
  excerpt?: string
  authorName?: string
  authorAvatarUrl?: string
  publishedAt?: string
  readMinutes?: number
}

function TrendingSection() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [posts, setPosts] = useState<Post[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<{ data?: Post[] }>('/api/posts?limit=6&sort=trending')
      .then((res) => {
        if (cancelled) return
        const arr = (res.data?.data ?? []) as Post[]
        setPosts(arr)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('trending.fetchError', {}, { defaultValue: 'Could not load trending posts.' }),
        )
        setPosts([])
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  return (
    <section className={cm.cn(cm.sp('py', 16), cm.sp('px', 6), cm.mxAuto, cm.maxW('7xl'))}>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 10))}>
        <div
          className={cm.cn(
            cm.w(6),
            cm.h(6),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
          )}
        >
          <span
            className={cm.cn(cm.textSize('xs'), 'material-symbols-outlined')}
            style={{ fontVariationSettings: "'wght' 700" }}
          >
            trending_up
          </span>
        </div>
        <h2
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.2 }),
            cm.textColor('on-surface'),
          )}
        >
          {t(
            'trending.heading',
            { appName: APP_NAME },
            { defaultValue: 'Trending on {{appName}}' },
          )}
        </h2>
      </div>

      {posts === null ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('trending.loading', {}, { defaultValue: 'Loading trending posts…' })}
        </p>
      ) : error ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p>
      ) : posts.length === 0 ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'trending.empty',
            {},
            { defaultValue: 'No trending posts yet — be the first to publish.' },
          )}
        </p>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          {posts.map((post, i) => (
            <Link
              to={`/post/${post.id}`}
              key={post.id}
              className={cm.cn(cm.flex({ gap: 'md' }), 'group')}
            >
              {/* Decorative ranking numeral — hidden from the a11y tree (it
                  duplicates the row's order). Rendered in `text-outline`
                  (≈4.4:1 on the page surface) so it still clears the 3:1
                  large-text floor; the surface-on-surface watermark tint
                  shipped at 1.23:1 and failed axe color-contrast. */}
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.fontFamily('headline'),
                  cm.textColor('outline'),
                  cm.when({ group: 'hover' }).textColor('on-surface-variant'),
                  cm.transition('colors'),
                )}
              >
                {String(i + 1).padStart(2, '0')}
              </span>
              <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  {post.authorAvatarUrl ? (
                    <img
                      className={cm.cn(cm.w(5), cm.h(5), cm.roundedFull, cm.objectFit('cover'))}
                      alt={post.authorName ?? ''}
                      src={post.authorAvatarUrl}
                    />
                  ) : (
                    <div
                      className={cm.cn(
                        cm.w(5),
                        cm.h(5),
                        cm.roundedFull,
                        cm.bgColor('surface-container-low'),
                      )}
                    />
                  )}
                  {post.authorName ? (
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {post.authorName}
                    </span>
                  ) : null}
                </div>
                <h3
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('base'),
                    cm.fontFamily('headline'),
                    cm.lineHeight('tight'),
                    cm.when({ group: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {post.title}
                </h3>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.fontWeight('medium'),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant', 70),
                  )}
                >
                  {post.publishedAt ? (
                    <span>
                      {new Date(post.publishedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  ) : null}
                  {post.publishedAt && post.readMinutes ? (
                    <span
                      className={cm.cn(
                        cm.w(1),
                        cm.h(1),
                        cm.roundedFull,
                        cm.bgColor('outline-variant'),
                      )}
                    />
                  ) : null}
                  {post.readMinutes ? (
                    <span>
                      {t(
                        'trending.readTime',
                        { minutes: post.readMinutes },
                        { defaultValue: '{{minutes}} min read' },
                      )}
                    </span>
                  ) : null}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

export default TrendingSection
export { TrendingSection }
