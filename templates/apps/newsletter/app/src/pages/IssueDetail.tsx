import { useEffect, useState } from 'react'
import { useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SafeLink } from '../components/SafeLink.js'

interface IssueStats {
  issue_id: string
  subject: string | null
  status: string | null
  publish_at: string | null
  delivered: number
  opened: number
  clicked: number
  open_rate: number
  click_rate: number
  opens_over_time: Array<{ date: string; count: number }>
}

interface Issue {
  id: string
  subject?: string
  preview_text?: string | null
  body_md?: string
  status?: string
  publish_at?: string | null
}

/**
 * IssueDetail — the creator's view of a published issue: the rendered body
 * plus its delivery stats (delivered / opened / clicked, opens over time).
 * The stats are the SIMULATED delivery numbers produced by the sends-table
 * fan-out and the demo open/click trackers (public tokened issue URLs) — no
 * real email is sent by this template.
 */
function IssueDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const [issue, setIssue] = useState<Issue | null>(null)
  const [stats, setStats] = useState<IssueStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const http = useHttpClient()

  useEffect(() => {
    if (!id) return
    let active = true
    setLoading(true)
    Promise.all([
      http.get<Issue>(`/api/issues/${id}`),
      http.get<IssueStats>(`/api/issues/${id}/stats`),
    ])
      .then(([issueRes, statsRes]) => {
        if (!active) return
        // The app-http client resolves to a response wrapper; `.data` is the body.
        setIssue(issueRes.data)
        setStats(statsRes.data)
      })
      .catch((err: unknown) => {
        if (active)
          setError(
            err instanceof Error
              ? err.message
              : t('issueDetail.loadFailed', {}, { defaultValue: 'Failed to load issue' }),
          )
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [id, http, t])

  const opens = stats?.opens_over_time ?? []
  const maxOpens = Math.max(...opens.map((o) => o.count), 1)
  // The link trajectory: every external reference the issue body carries
  // (design: "Link & Citation Trajectory"), extracted from the same markdown
  // the public page renders — real data, never sample links.
  const trackedLinks = [
    ...new Set(
      Array.from((issue?.body_md ?? '').matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)).map((m) => m[1]),
    ),
  ].slice(0, 6)
  const sections = (issue?.body_md ?? '')
    .split(/\n\n+/g)
    .map((p) => p.trim())
    .filter(Boolean)

  return (
    // Chrome (sidebar/topbar/drawer) comes from StudioLayout; this is content
    // only — padding stays inside the page.
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('pt', 6),
        cm.when({ from: 'md' }).sp('px', 12),
        cm.when({ from: 'md' }).sp('pt', 10),
        cm.sp('pb', 16),
        cm.when({ from: 'md' }).sp('pb', 24),
        cm.maxW({ px: 1200 }),
      )}
    >
      {loading ? (
        <div
          className={cm.cn(
            cm.sp('py', 12),
            cm.textCenter,
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('common.loading', {}, { defaultValue: 'Loading...' })}
        </div>
      ) : error ? (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
        >
          {error}
        </div>
      ) : issue ? (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            cm.gap(10),
            cm.when({ from: 'lg' }).flexDirection('row'),
            cm.when({ from: 'lg' }).alignItems('start'),
          )}
        >
          {/* Rendered issue */}
          <article
            data-mol-id="issue-detail-body"
            className={cm.cn(cm.flex1, cm.maxW({ px: 680 }))}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {issue.publish_at
                ? new Date(issue.publish_at).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })
                : ''}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('black'),
                cm.fontFamily('Newsreader'),
                cm.textColor('on-background'),
                cm.sp('mt', 2),
              )}
            >
              {issue.subject}
            </h2>
            {issue.preview_text && (
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.sp('mt', 2),
                  cm.italic,
                  cm.textColor('on-surface-variant'),
                )}
              >
                {issue.preview_text}
              </p>
            )}
            <div className={cm.cn('prose-editorial', cm.sp('mt', 8))}>
              {sections.length > 0 ? (
                sections.map((p, i) =>
                  p.startsWith('## ') ? (
                    <h3
                      key={i}
                      className={cm.cn(
                        cm.textSize('xl'),
                        cm.fontWeight('bold'),
                        cm.fontFamily('Newsreader'),
                        cm.textColor('on-surface'),
                        cm.sp('mt', 8),
                        cm.sp('mb', 4),
                      )}
                    >
                      {p.slice(3)}
                    </h3>
                  ) : p.startsWith('- ') ? (
                    <ul key={i} className={cm.cn(cm.listStyle('disc'), cm.sp('pl', 6))}>
                      {p.split('\n').map((li, j) => (
                        <li key={j} className={cm.textSize('base')}>
                          {li.replace(/^- /, '')}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p key={i} className={cm.textSize('base')}>
                      {p}
                    </p>
                  ),
                )
              ) : (
                <p className={cm.textSize('base')}>
                  {t('issueDetail.empty', {}, { defaultValue: 'This issue has no body yet.' })}
                </p>
              )}
            </div>
            <SafeLink
              to={`/issues/${issue.id}`}
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.sp('mt', 8),
                cm.display('inline-block'),
              )}
            >
              {t('issueDetail.viewPublic', {}, { defaultValue: 'View the public page' })}
            </SafeLink>
          </article>

          {/* Per-issue stats */}
          <aside
            data-mol-id="issue-detail-stats"
            className={cm.cn(cm.when({ from: 'lg' }).w({ px: 360 }), cm.w('full'), cm.stack(6))}
          >
            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.stack(4),
              )}
            >
              <h3
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('issueDetail.deliveryTitle', {}, { defaultValue: 'Delivery' })}
              </h3>
              <StatPill
                label={t('dashboard.delivered', {}, { defaultValue: 'Delivered' })}
                value={(stats?.delivered ?? 0).toLocaleString()}
                dataMolId="issue-stats-delivered"
              />
              <StatPill
                label={t('dashboard.opened', {}, { defaultValue: 'Opened' })}
                value={`${(stats?.opened ?? 0).toLocaleString()} (${stats?.open_rate ?? 0}%)`}
                dataMolId="issue-stats-opened"
              />
              <StatPill
                label={t('dashboard.clicked', {}, { defaultValue: 'Clicked' })}
                value={`${(stats?.clicked ?? 0).toLocaleString()} (${stats?.click_rate ?? 0}%)`}
                dataMolId="issue-stats-clicked"
              />
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'issueDetail.demoNote',
                  {},
                  {
                    defaultValue:
                      'Demo delivery: sends are logged per subscriber; opens/clicks come from tokened public-issue visits.',
                  },
                )}
              </p>
            </div>

            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
              )}
            >
              <h3
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 1),
                )}
              >
                {t(
                  'issueDetail.circulation',
                  {},
                  { defaultValue: 'Circulation Velocity & Open Trajectory' },
                )}
              </h3>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mb', 4),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('issueDetail.opensOverTime', {}, { defaultValue: 'Opens over time' })}
              </p>
              <div
                className={cm.cn(cm.flex({ align: 'end', gap: 'sm' }), cm.h(24))}
                role="img"
                aria-label={t('issueDetail.opensOverTime', {}, { defaultValue: 'Opens over time' })}
              >
                {opens.map((point) => (
                  <div
                    key={point.date}
                    title={`${point.date}: ${point.count}`}
                    className={cm.cn(
                      cm.flex1,
                      cm.cornerRadius('default', 'top'),
                      cm.bgColor('primary', 70),
                      cm.when({ on: 'hover' }).bgColor('primary'),
                      cm.transition('all'),
                    )}
                    style={{ height: `${Math.max(4, (point.count / maxOpens) * 100)}%` }}
                  />
                ))}
              </div>
            </div>

            {/* Link & Citation Trajectory — the issue's tracked references */}
            <div
              data-mol-id="issue-detail-links"
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.stack(3),
              )}
            >
              <h3
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('issueDetail.links', {}, { defaultValue: 'Link & Citation Trajectory' })}
              </h3>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'issueDetail.linksHint',
                  { count: trackedLinks.length },
                  {
                    defaultValue: '{{count}} tracked reference(s) cited in this issue’s body.',
                  },
                )}
              </p>
              {trackedLinks.length === 0 ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'issueDetail.linksEmpty',
                    {},
                    { defaultValue: 'No external links in this issue yet.' },
                  )}
                </p>
              ) : (
                <ol className={cm.cn(cm.stack(2))}>
                  {trackedLinks.map((link, i) => (
                    <li
                      key={link}
                      className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }), cm.textSize('sm'))}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.flexShrink(0),
                          cm.w(6),
                          cm.h(6),
                          cm.cornerRadius('sm'),
                          cm.bgColor('surface-container'),
                          cm.textColor('tertiary'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                        )}
                        aria-hidden
                      >
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cm.cn(
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                          cm.wordBreak('all'),
                        )}
                      >
                        {link}
                      </a>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  )
}

function StatPill({
  label,
  value,
  dataMolId,
}: {
  label: string
  value: string
  dataMolId: string
}) {
  const cm = getClassMap()
  return (
    <div
      data-mol-id={dataMolId}
      className={cm.cn(cm.flex({ justify: 'between' }), cm.textSize('sm'))}
    >
      <span className={cm.textColor('on-surface-variant')}>{label}</span>
      <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>{value}</span>
    </div>
  )
}

export default IssueDetail
export { IssueDetail, IssueDetail as IssueDetailPage }
