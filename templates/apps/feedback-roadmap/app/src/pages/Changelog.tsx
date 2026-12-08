/**
 * Changelog — shipped requests, newest first (public).
 *
 * Every post an admin marked shipped appears here with its ship date,
 * title, body, and the vote count that got it built — the closed feedback
 * loop, rendered.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { getClient as getHttpClient } from '@molecule/app-http'
import { error as logError } from '@molecule/app-logger'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type ApiPost, formatDate } from '../utils/posts.js'

export function Changelog() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [posts, setPosts] = useState<ApiPost[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const http = getHttpClient()
    void http
      .get<{ data?: ApiPost[] }>('/api/posts?status=shipped&sort=latest&limit=50')
      .then((res) => {
        if (cancelled) return
        setPosts(Array.isArray(res?.data?.data) ? res.data.data : [])
      })
      .catch((e) => {
        logError('changelog.load', e)
        if (!cancelled)
          setError(t('changelog.loadError', {}, { defaultValue: 'Could not load the changelog.' }))
      })
    return () => {
      cancelled = true
    }
  }, [t])

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.maxW('3xl'))}>
      <header
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('changelog.eyebrow', {}, { defaultValue: 'Changelog' })}
          </span>
          <h1
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('3xl'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('changelog.title', {}, { defaultValue: 'Product Changelog' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'changelog.subtitle',
              {},
              {
                defaultValue:
                  'Verifiable release notes directly connected to customer demand. Every release closes the loop with the customers and teams who requested it.',
              },
            )}
          </p>
        </div>
        <Link
          to="/boards"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('changelog.boardsLink', {}, { defaultValue: 'Shape the next one' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </header>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.sp('p', 3),
            cm.cornerRadius('lg'),
            cm.bgColor('error-container', 40),
            cm.textColor('on-error-container'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 40),
          )}
        >
          {error}
        </div>
      )}

      {posts === null && !error ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : (posts ?? []).length === 0 ? (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.sp('p', 10),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant', undefined, 50),
            cm.textAlign('center'),
          )}
        >
          <span
            className={cm.cn(
              'material-symbols-outlined',
              cm.textSize('3xl'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            local_shipping
          </span>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('changelog.empty', {}, { defaultValue: 'Nothing shipped yet — check the roadmap.' })}
          </p>
        </div>
      ) : (
        <section
          aria-labelledby="changelog-timeline"
          className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}
        >
          <h2
            id="changelog-timeline"
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}
          >
            {t('changelog.timelineTitle', {}, { defaultValue: 'Release Timeline' })}
          </h2>
          <div className={cm.cn(cm.flex({ direction: 'col' }))}>
            {(posts ?? []).map((post) => (
              <article
                key={post.id}
                data-mol-id="changelog-entry"
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'sm' }),
                  cm.position('relative'),
                  cm.sp('pb', 8),
                  cm.sp('pl', 8),
                  cm.borderWidth(2, 'left'),
                )}
                style={{ borderColor: 'var(--color-roadmap-planned-bar)' }}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(6),
                    cm.h(6),
                    cm.roundedFull,
                    cm.position('absolute'),
                    cm.offset('left', { px: -13 }),
                    cm.offset('top', 0),
                  )}
                  style={{
                    backgroundColor: 'var(--color-status-shipped)',
                    color: 'var(--color-on-primary)',
                  }}
                  aria-hidden="true"
                >
                  <span className={cm.cn('material-symbols-outlined', cm.textSize('sm'))}>
                    check
                  </span>
                </span>
                <time
                  dateTime={post.shipped_at ?? post.created_at}
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('xs'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ color: 'var(--color-changelog-date)' }}
                >
                  {formatDate(post.shipped_at ?? post.created_at)}
                </time>
                <h3
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('xl'),
                    cm.textColor('on-surface'),
                  )}
                >
                  <Link
                    to={`/post/${post.id}`}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {post.title}
                  </Link>
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                    cm.whiteSpace('pre-wrap'),
                  )}
                >
                  {post.body}
                </p>
                {post.admin_response && (
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.sp('p', 3),
                      cm.cornerRadius('lg'),
                      cm.accentCard({ tone: 'custom' }),
                    )}
                    style={{
                      ['--mol-accent' as string]: 'var(--color-official-border)',
                      backgroundColor: 'var(--color-official-bg)',
                    }}
                  >
                    {post.admin_response}
                  </p>
                )}
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('xs'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span
                    className="material-symbols-outlined"

                    aria-hidden="true"
                  >
                    arrow_drop_up
                  </span>
                  {t(
                    'changelog.voteCount',
                    { count: post.vote_count ?? 0 },
                    { defaultValue: '{{count}} votes got this built' },
                  )}
                  {post.board && (
                    <>
                      <span aria-hidden="true">·</span>
                      <Link
                        to={`/b/${post.board.slug}`}
                        className={cm.cn(
                          cm.when({ on: 'hover' }).textColor('primary'),
                          cm.transition('colors'),
                        )}
                      >
                        {post.board.name}
                      </Link>
                    </>
                  )}
                </span>
              </article>
            ))}
          </div>
        </section>
      )}

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gap(4),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(3),
        )}
      >
        <section
          aria-labelledby="changelog-subscribe"
          data-mol-id="changelog-subscribe"
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'sm' }),
            cm.sp('p', 5),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface'),
          )}
        >
          <h3
            id="changelog-subscribe"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('base'),
              cm.textColor('on-surface'),
            )}
          >
            {t('changelog.subscribeTitle', {}, { defaultValue: 'Subscribe to Releases' })}
          </h3>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'changelog.subscribeBody',
              {},
              {
                defaultValue:
                  'Receive changelog notes directly in your inbox the second new builds are deployed to production. Voters are auto-notified on the requests they backed.',
              },
            )}
          </p>
          <Link
            to="/signup"
            data-mol-id="changelog-subscribe-cta"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.alignSelf('start'),
              cm.when({ on: 'hover' }).bgColor('primary-active'),
              cm.transition('colors'),
            )}
          >
            {t('changelog.subscribeCta', {}, { defaultValue: 'Get release notes' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              mail
            </span>
          </Link>
        </section>

        <section
          aria-labelledby="changelog-integrations"
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'sm' }),
            cm.sp('p', 5),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface'),
          )}
        >
          <h3
            id="changelog-integrations"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('base'),
              cm.textColor('on-surface'),
            )}
          >
            {t(
              'changelog.integrationsTitle',
              {},
              { defaultValue: 'Changelog via Integrations Live Feeds' },
            )}
          </h3>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'changelog.integrationsBody',
              {},
              {
                defaultValue:
                  'Pipe every release into the tools your team already lives in — chat channels and webhooks carry the same verifiable notes the portal shows.',
              },
            )}
          </p>
        </section>

        <section
          aria-labelledby="changelog-cadence"
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'sm' }),
            cm.sp('p', 5),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface'),
          )}
        >
          <h3
            id="changelog-cadence"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('base'),
              cm.textColor('on-surface'),
            )}
          >
            {t('changelog.cadenceTitle', {}, { defaultValue: 'Release Cadence & SLA' })}
          </h3>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'changelog.cadenceBody',
              {},
              {
                defaultValue:
                  'Ships roll out continuously; the portal, API, and webhook feeds update within minutes of each deploy. Every entry names the request and voters that triggered it.',
              },
            )}
          </p>
        </section>
      </div>
    </div>
  )
}

export default Changelog
