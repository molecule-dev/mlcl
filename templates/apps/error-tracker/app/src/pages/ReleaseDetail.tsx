import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { FrequencySparkline } from '../components/FrequencySparkline.js'
import { IssueRow, type IssueRowData } from '../components/IssueRow.js'
import { StatsCounterCard } from '../components/StatsCounterCard.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface CommitInfo {
  sha?: string
  message?: string
  author?: string
}

interface ReleaseEvent {
  id: string
  issue_id: string
  message: string | null
  level: string
  created_at: string | Date
  user_agent: string | null
  tags?: { user_email?: string } | null
}

interface ReleaseDetailData {
  id: string
  version: string
  environment: string
  author: string | null
  deployed_at: string
  commits: CommitInfo[] | null
  files: number | null
  health: string | null
  new_issues: number | null
  regression_count: number | null
  resolved_issues: number | null
  issue_count: number | null
  adoption: number[] | null
  recent_errors: ReleaseEvent[]
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 60) return `${Math.max(0, minutes)}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function ReleaseDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { version = '' } = useParams<{ version: string }>()
  const [release, setRelease] = useState<ReleaseDetailData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [issues, setIssues] = useState<IssueRowData[]>([])
  const [issuesReady, setIssuesReady] = useState(false)

  useEffect(() => {
    if (!version) return
    let cancelled = false
    http
      .get<ReleaseDetailData>(`/api/releases/${encodeURIComponent(version)}`)
      .then((res) => {
        if (cancelled) return
        const data = unwrapSingle<ReleaseDetailData>(res.data ?? res)
        setRelease(data)
      })
      .catch(() => {
        if (!cancelled)
          setError(t('releaseDetail.loadError', {}, { defaultValue: "Couldn't load release." }))
      })
    return () => {
      cancelled = true
    }
  }, [http, t, version])

  useEffect(() => {
    setIssuesReady(false)

    if (!release?.version) return
    let cancelled = false
    http
      .get<IssueRowData[]>(`/api/issues?limit=50`)
      .then((res) => {
        if (cancelled) return
        const all = Array.isArray(res.data) ? res.data : []
        setIssues(all.filter((i) => i.release === release.version))
        setIssuesReady(true)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [http, release?.version])

  if (!release) {
    return (
      <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
        {error ? (
          <p
            role="alert"
            className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
            style={{ color: 'var(--color-severity-critical)' }}
          >
            {error}
          </p>
        ) : (
          <p
            className={cm.cn(cm.fontFamily('mono'), cm.textSize('sm'))}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t('releaseDetail.loading', {}, { defaultValue: 'Loading release…' })}
          </p>
        )}
      </div>
    )
  }

  const commits = Array.isArray(release.commits) ? release.commits : []
  const adoption = Array.isArray(release.adoption)
    ? release.adoption
    : [0, 10, 30, 50, 70, 80, 90, 95]
  const adoptionLast = adoption[adoption.length - 1] ?? 0
  const isRegressed = (release.regression_count ?? 0) > 0

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <Link
        to="/releases"
        className={cm.cn(
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.gap(1),
          cm.textSize('xs'),
          cm.fontFamily('mono'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.sp('mb', 4),
          cm.when({ on: 'hover' }).opacity(80),
        )}
        style={{ color: BRAND_COLOR }}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
          arrow_back
        </span>
        {t('releaseDetail.back', {}, { defaultValue: 'Back to releases' })}
      </Link>

      <header
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius('2xl'),
          cm.sp('mb', 6),
          cm.sp('p', 6),
          cm.accentCard({ tone: 'custom' }),
        )}
        style={{
          backgroundImage:
            'linear-gradient(135deg, var(--color-severity-new-light), var(--color-severity-resolved-light))',
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          ['--mol-accent' as string]: isRegressed
            ? 'var(--color-severity-critical)'
            : 'var(--color-severity-new)',
        }}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.flexWrap('wrap'),
            cm.sp('mb', 3),
          )}
        >
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
              cm.fontFamily('mono'),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('md'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
            )}
            style={{
              backgroundColor: 'var(--color-surface-overlay)',
              color: 'var(--color-text)',
              border: '1px solid var(--color-severity-new)',
            }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              tag
            </span>
            v{release.version}
          </span>
          {isRegressed ? (
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1.5),
                cm.sp('px', 2.5),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{
                backgroundColor: 'var(--color-severity-critical-light)',
                color: 'var(--color-severity-critical)',
              }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden="true">
                trending_up
              </span>
              {t('releaseDetail.regressed', {}, { defaultValue: 'Regressed' })}
            </span>
          ) : null}
        </div>
        <h1
          className={cm.cn(
            cm.textSize('2xl'),
            cm.when({ from: 'md' }).textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
          style={{ color: 'var(--color-text)' }}
        >
          {t(
            'releaseDetail.heading',
            { version: release.version },
            { defaultValue: 'Release {{version}}' },
          )}
        </h1>
        <p
          className={cm.cn(cm.sp('mt', 2), cm.fontFamily('mono'), cm.textSize('sm'))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t(
            'releaseDetail.deployed',
            {
              relative: fmtRelative(release.deployed_at),
              author:
                release.author ?? t('releaseDetail.unknownAuthor', {}, { defaultValue: 'unknown' }),
              commits: commits.length,
              files: release.files ?? 0,
            },
            {
              defaultValue:
                'Deployed {{relative}} by {{author}} · {{commits}} commits · {{files}} files',
            },
          )}
        </p>
      </header>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gap(4),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
          cm.sp('mb', 8),
        )}
      >
        <StatsCounterCard
          eyebrow={t('releaseDetail.metric.regressions', {}, { defaultValue: 'Regressions' })}
          value={String(release.regression_count ?? 0)}
          tone="critical"
          icon="trending_up"
        />
        <StatsCounterCard
          eyebrow={t('releaseDetail.metric.newIssues', {}, { defaultValue: 'New issues' })}
          value={String(release.new_issues ?? 0)}
          tone="new"
          icon="bug_report"
        />
        <StatsCounterCard
          eyebrow={t('status.resolved', {}, { defaultValue: 'Resolved' })}
          value={String(release.resolved_issues ?? 0)}
          tone="primary"
          icon="check_circle"
        />
        <StatsCounterCard
          eyebrow={t('releaseDetail.metric.adoption', {}, { defaultValue: 'Adoption' })}
          value={String(adoptionLast)}
          unit="%"
          tone="info"
          icon="group"
          sparkline={adoption}
        />
      </section>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gap(6),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.sp('mb', 8),
        )}
      >
        <div
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(7),
            cm.cornerRadius('2xl'),
            cm.sp('p', 6),
          )}
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
          }}
        >
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 3),
            )}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t(
              'releaseDetail.regressionsHeading',
              {},
              { defaultValue: '// issues touched by this release' },
            )}
          </p>
          {issuesReady && issues.length === 0 ? (
            <p
              data-testid="release-no-issues"
              className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(
                'releaseDetail.noIssues',
                {},
                { defaultValue: 'No issues match this release version.' },
              )}
            </p>
          ) : (
            <ul data-testid="release-issues" className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
              {issues.map((i) => (
                <li key={i.id}>
                  <IssueRow issue={i} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.cornerRadius('2xl'),
            cm.sp('p', 6),
          )}
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
          }}
        >
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 3),
            )}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t('releaseDetail.commitsHeading', {}, { defaultValue: '// shipped commits' })}
          </p>
          {commits.length === 0 ? (
            <p
              data-testid="release-no-commits"
              className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(
                'releaseDetail.noCommits',
                {},
                { defaultValue: 'No commits recorded for this release.' },
              )}
            </p>
          ) : (
            <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
              {commits.map((c, i) => (
                <li
                  key={c.sha ?? i}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('start'),
                    cm.gap(3),
                    cm.textSize('sm'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('bold'),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('default'),
                      cm.flexShrink(0),
                      cm.sp('mt', 0.5),
                    )}
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--color-info) 10%, transparent)',
                      color: 'var(--color-text-code)',
                    }}
                  >
                    {(c.sha ?? '').slice(0, 7) || '—'}
                  </span>
                  <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                    <p
                      className={cm.cn(cm.fontFamily('mono'), cm.textTruncate)}
                      style={{ color: 'var(--color-text)' }}
                    >
                      {c.message ?? '—'}
                    </p>
                    <p
                      className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.sp('mt', 0.5))}
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {c.author ?? '—'}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </section>

      <section
        className={cm.cn(cm.cornerRadius('2xl'), cm.sp('p', 6))}
        style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
      >
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 3),
          )}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t('releaseDetail.adoptionHeading', {}, { defaultValue: '// adoption · last 24h' })}
        </p>
        <FrequencySparkline
          values={adoption}
          width={620}
          height={64}
          color={BRAND_COLOR}
          spikeColor={BRAND_COLOR}
          mode="line"
          className={cm.cn(cm.w('full'), cm.h('auto'))}
          ariaLabel={t('releaseDetail.adoptionAria', {}, { defaultValue: 'Adoption curve' })}
        />
      </section>
    </div>
  )
}
