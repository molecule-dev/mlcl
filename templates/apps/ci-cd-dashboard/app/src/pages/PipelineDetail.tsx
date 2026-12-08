import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type PipelineStatus, StatusPill } from '../components/StatusPill.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface Stage {
  name: string
  status: PipelineStatus
  duration_seconds: number | null
  log_excerpt: string[]
}

interface PipelineArtifact {
  id: string
  name: string
  size_bytes: number
}

interface Pipeline {
  id: string
  name: string
  repository: string
  branch: string
  commit_sha: string
  commit_message: string
  commit_author: string
  status: PipelineStatus
  started_at: string
  duration_seconds: number | null
  stages: Stage[]
  artifacts: PipelineArtifact[]
  coverage_pct: number | null
}

const ACCENT: Record<PipelineStatus, string> = {
  queued: 'var(--color-status-queued)',
  running: 'var(--color-status-running)',
  success: 'var(--color-status-success)',
  failed: 'var(--color-status-failed)',
  cancelled: 'var(--color-status-cancelled)',
  skipped: 'var(--color-status-cancelled)',
  healthy: 'var(--color-status-success)',
  degraded: 'var(--color-warning)',
}

const LOG_COLOR_RX = [
  { rx: /\b(error|fail(ed|ure)?|exit\s+code\s+1|panic)\b/i, color: 'var(--color-log-error)' },
  { rx: /\b(warn(ing)?|deprecat)/i, color: 'var(--color-log-warn)' },
  { rx: /\b(pass|ok|success|done|✓)\b/i, color: 'var(--color-status-success)' },
  { rx: /\b(info|installing|building|running)\b/i, color: 'var(--color-log-info)' },
]

function logLineColor(line: string): string {
  for (const { rx, color } of LOG_COLOR_RX) {
    if (rx.test(line)) return color
  }
  return 'var(--color-on-surface-variant)'
}

function fmtDur(seconds: number | null): string {
  if (seconds == null) return '—'
  if (seconds < 1) return '< 1s'
  if (seconds < 60) return `${seconds}s`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  if (m < 60) return `${m}m ${s.toString().padStart(2, '0')}s`
  const h = Math.floor(m / 60)
  return `${h}h ${(m % 60).toString().padStart(2, '0')}m`
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function coverageTone(pct: number): { color: string; bg: string; label: string } {
  if (pct >= 80)
    return {
      color: 'var(--color-on-primary-container)',
      bg: 'var(--color-status-success)',
      label: 'High',
    }
  if (pct >= 50)
    return { color: 'var(--color-log-warn)', bg: 'var(--color-warning)', label: 'Medium' }
  return { color: 'var(--color-log-error)', bg: 'var(--color-status-failed)', label: 'Low' }
}

export function PipelineDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [pipeline, setPipeline] = useState<Pipeline | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get(`/api/pipelines/${id}`)
      .then((res) => {
        const p = unwrapSingle<Pipeline>(res)
        if (!cancelled) {
          setPipeline(p)
          if (p) {
            // Domain funnel event — fire-and-forget; a no-op without a
            // bonded analytics provider.
            void track({
              name: 'pipeline.viewed',
              properties: { pipeline_id: p.id, status: p.status, repository: p.repository },
            })
            const next = new Set<string>()
            for (const s of p.stages) {
              if (s.status === 'failed' || s.status === 'running') next.add(s.name)
            }
            setExpanded(next)
          }
        }
      })
      .catch(() => {
        if (!cancelled)
          setError(t('pipelineDetail.loadError', {}, { defaultValue: 'Failed to load pipeline.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, http, t])

  function toggleStage(name: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <Link
        to="/pipelines"
        className={cm.cn(
          cm.textSize('xs'),
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.gap(1),
          cm.fontFamily('mono'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
          arrow_back
        </span>
        {t('pipelineDetail.backLink', {}, { defaultValue: 'All pipelines' })}
      </Link>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textColor('on-surface-variant'))}>
          {t('pipelineDetail.loading', {}, { defaultValue: 'Loading pipeline…' })}
        </p>
      ) : !pipeline ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textColor('on-surface-variant'))}>
          {t('pipelineDetail.notFound', {}, { defaultValue: 'Pipeline not found.' })}
        </p>
      ) : (
        <>
          {/* Hero header */}
          <header
            className={cm.cn(
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.cornerRadius({ rem: 1.5 }),
              cm.sp('mt', 4),
              cm.sp('p', 6),
              cm.when({ from: 'md' }).sp('p', 8),
            )}
            style={{
              backgroundImage: `linear-gradient(135deg, ${ACCENT[pipeline.status]}33, rgba(99, 102, 241, 0.10))`,
              backgroundColor: 'var(--color-surface)',
              border: '1px solid rgba(30, 41, 59, 0.8)',
            }}
            data-mol-id="pipeline-detail-hero"
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -16),
                cm.offset('bottom', -20),
                cm.h(56),
                cm.w(56),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
              style={{ backgroundColor: `${ACCENT[pipeline.status]}55` }}
              aria-hidden="true"
            />
            <div className={cm.position('relative')}>
              <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
                <StatusPill status={pipeline.status} emphasis />
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  #{pipeline.id} · {fmtRelative(pipeline.started_at)}
                </span>
              </div>
              <h1
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.fontFamily('mono'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.textColor('on-surface'),
                )}
              >
                {pipeline.name}
              </h1>
              <p
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {pipeline.repository}
              </p>

              <div
                className={cm.cn(
                  cm.sp('mt', 5),
                  cm.display('flex'),
                  cm.flexWrap('wrap'),
                  cm.alignItems('center'),
                  cm.columnGap(6),
                  cm.rowGap(3),
                )}
              >
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('pipelineDetail.commit', {}, { defaultValue: 'Commit' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 0.5),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {pipeline.commit_sha.slice(0, 8)}
                  </p>
                </div>
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('pipelineDetail.branch', {}, { defaultValue: 'Branch' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 0.5),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                    )}
                    style={{ color: ACCENT[pipeline.status] }}
                  >
                    {pipeline.branch}
                  </p>
                </div>
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('form.duration', {}, { defaultValue: 'Duration' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 0.5),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {fmtDur(pipeline.duration_seconds)}
                  </p>
                </div>
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('pipelineDetail.author', {}, { defaultValue: 'Triggered by' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 0.5),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {pipeline.commit_author}
                  </p>
                </div>
              </div>

              <p
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.maxW('2xl'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.italic,
                )}
              >
                “{pipeline.commit_message}”
              </p>
            </div>
          </header>

          <div className={cm.cn(cm.sp('mt', 6), cm.grid({ cols: 12, gap: 'lg' }))}>
            {/* Stages */}
            <div className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(8))}>
              <h2
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 3),
                )}
              >
                {t('pipelineDetail.stagesHeading', {}, { defaultValue: 'Stages' })}
              </h2>
              <ul className={cm.spaceBetween(2.5, 'vertical')}>
                {pipeline.stages.map((stage, idx) => {
                  const isOpen = expanded.has(stage.name)
                  const accent = ACCENT[stage.status]
                  return (
                    <li
                      key={stage.name}
                      className={cm.cn(
                        cm.accentCard({ tone: 'custom' }),
                        cm.cornerRadius('xl'),
                        cm.overflow('hidden'),
                      )}
                      style={{
                        backgroundColor: 'rgba(30, 34, 53, 0.6)',
                        border: '1px solid rgba(30, 41, 59, 0.8)',
                        // The status accent bar (DESIGN.md → "Accent bars").
                        ['--mol-accent' as string]: accent,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleStage(stage.name)}
                        className={cm.cn(
                          cm.w('full'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('between'),
                          cm.gap(4),
                          cm.sp('pr', 4),
                          cm.sp('py', 3),
                          cm.textAlign('left'),
                          cm.transition('colors'),
                          cm.when({ on: 'hover' }).bgColor('white', 3),
                        )}
                        aria-expanded={isOpen}
                        data-mol-id={`stage-toggle-${stage.name}`}
                      >
                        <span
                          className={cm.cn(
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.gap(3),
                            cm.minW(0),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.fontFamily('mono'),
                              cm.textSize({ px: 11 }),
                              cm.fontWeight('bold'),
                              cm.textColor('on-surface-variant'),
                              cm.w(6),
                              cm.flexShrink(0),
                            )}
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <StatusPill status={stage.status} />
                          <span
                            className={cm.cn(
                              cm.fontFamily('mono'),
                              cm.textSize('sm'),
                              cm.fontWeight('bold'),
                              cm.textColor('on-surface'),
                              cm.textTruncate,
                            )}
                          >
                            {stage.name}
                          </span>
                        </span>
                        <span
                          className={cm.cn(
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.gap(3),
                            cm.flexShrink(0),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.fontFamily('mono'),
                              cm.textSize('xs'),
                              cm.fontWeight('semibold'),
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            {fmtDur(stage.duration_seconds)}
                          </span>
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize('base'),
                              cm.textColor('on-surface-variant'),
                              cm.transition('transform'),
                            )}
                            aria-hidden="true"
                            style={{ transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)' }}
                          >
                            chevron_right
                          </span>
                        </span>
                      </button>
                      {isOpen && stage.log_excerpt.length > 0 ? (
                        <div
                          className={cm.cn(
                            cm.borderWidth(undefined, 'top'),
                            cm.fontFamily('mono'),
                            cm.textSize({ px: 12 }),
                            cm.lineHeight({ ratio: 1.6 }),
                          )}
                          style={{
                            borderColor: 'rgba(30, 41, 59, 0.8)',
                            backgroundColor: 'var(--color-background)',
                          }}
                        >
                          <table className={cm.w('full')}>
                            <tbody>
                              {stage.log_excerpt.map((line, lineIdx) => (
                                <tr key={lineIdx}>
                                  <td
                                    className={cm.cn(
                                      cm.userSelect('none'),
                                      cm.textAlign('right'),
                                      cm.sp('px', 3),
                                      cm.sp('py', 0.5),
                                      cm.verticalAlign('top'),
                                      cm.w({ px: 60 }),
                                      cm.fontFamily('mono'),
                                      cm.textSize({ px: 11 }),
                                    )}
                                    style={{
                                      color: 'var(--color-on-surface-variant)',
                                      borderRight: '1px solid rgba(30, 41, 59, 0.8)',
                                    }}
                                  >
                                    {String(lineIdx + 1).padStart(3, '0')}
                                  </td>
                                  <td
                                    className={cm.cn(
                                      cm.sp('px', 3),
                                      cm.sp('py', 0.5),
                                      cm.whiteSpace('pre-wrap'),
                                      cm.wordBreak('words'),
                                    )}
                                    style={{ color: logLineColor(line) }}
                                  >
                                    {line}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : isOpen ? (
                        <p
                          className={cm.cn(
                            cm.borderWidth(undefined, 'top'),
                            cm.sp('px', 4),
                            cm.sp('py', 3),
                            cm.textSize('xs'),
                            cm.italic,
                            cm.textColor('on-surface-variant'),
                          )}
                          style={{ borderColor: 'rgba(30, 41, 59, 0.8)' }}
                        >
                          {t(
                            'pipelineDetail.noLogs',
                            {},
                            { defaultValue: 'No log output captured for this stage.' },
                          )}
                        </p>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* Side panel */}
            <aside
              className={cm.cn(
                cm.columnSpan(12),
                cm.when({ from: 'lg' }).columnSpan(4),
                cm.spaceBetween(4, 'vertical'),
              )}
            >
              <div
                className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
                style={{
                  backgroundColor: 'rgba(30, 34, 53, 0.6)',
                  border: '1px solid rgba(30, 41, 59, 0.8)',
                }}
              >
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('pipelineDetail.commitDetails', {}, { defaultValue: 'Commit details' })}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.fontFamily('mono'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.wordBreak('all'),
                  )}
                >
                  {pipeline.commit_sha}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 1),
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                    cm.italic,
                  )}
                >
                  {pipeline.commit_message}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'pipelineDetail.byAuthor',
                    { author: pipeline.commit_author },
                    { defaultValue: 'by {{author}}' },
                  )}
                </p>
              </div>

              {pipeline.coverage_pct != null
                ? (() => {
                    const cov = coverageTone(pipeline.coverage_pct)
                    const pct = pipeline.coverage_pct
                    return (
                      <div
                        className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
                        style={{
                          backgroundColor: 'rgba(30, 34, 53, 0.6)',
                          border: '1px solid rgba(30, 41, 59, 0.8)',
                        }}
                      >
                        <div
                          className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}
                        >
                          <p
                            className={cm.cn(
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('black'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            {t('pipelineDetail.coverage', {}, { defaultValue: 'Coverage' })}
                          </p>
                          <span
                            className={cm.cn(
                              cm.display('inline-flex'),
                              cm.sp('px', 2),
                              cm.sp('py', 0.5),
                              cm.cornerRadius('full'),
                              cm.fontFamily('mono'),
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('black'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                            )}
                            style={{ backgroundColor: `${cov.bg}25`, color: cov.color }}
                          >
                            {cov.label}
                          </span>
                        </div>
                        <p
                          className={cm.cn(
                            cm.sp('mt', 2),
                            cm.fontFamily('mono'),
                            cm.textSize('3xl'),
                            cm.fontWeight('extrabold'),
                            cm.letterSpacing('tighter'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {pct.toFixed(1)}
                          <span
                            className={cm.cn(
                              cm.textSize('base'),
                              cm.fontWeight('medium'),
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            %
                          </span>
                        </p>
                        <div
                          className={cm.cn(
                            cm.sp('mt', 3),
                            cm.h(1.5),
                            cm.w('full'),
                            cm.cornerRadius('full'),
                            cm.overflow('hidden'),
                          )}
                          style={{ backgroundColor: 'rgba(30, 41, 59, 0.9)' }}
                        >
                          <div
                            className={cm.cn(
                              cm.h('full'),
                              cm.cornerRadius('full'),
                              cm.transition('all'),
                            )}
                            style={{ width: `${pct}%`, backgroundColor: cov.bg }}
                          />
                        </div>
                      </div>
                    )
                  })()
                : null}

              {pipeline.artifacts.length > 0 ? (
                <div
                  className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
                  style={{
                    backgroundColor: 'rgba(30, 34, 53, 0.6)',
                    border: '1px solid rgba(30, 41, 59, 0.8)',
                  }}
                >
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mb', 3),
                    )}
                  >
                    {t('pipelineDetail.artifacts', {}, { defaultValue: 'Artifacts' })}
                  </p>
                  <ul className={cm.spaceBetween(2, 'vertical')}>
                    {pipeline.artifacts.map((a) => (
                      <li
                        key={a.id}
                        className={cm.cn(
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.gap(3),
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.cornerRadius('md'),
                        )}
                        style={{ backgroundColor: 'rgba(12, 14, 20, 0.6)' }}
                      >
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textSize('base'),
                            cm.textColor('on-surface-variant'),
                          )}
                          aria-hidden="true"
                        >
                          inventory_2
                        </span>
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface'),
                            cm.flexFactor(1),
                            cm.textTruncate,
                          )}
                        >
                          {a.name}
                        </span>
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize({ px: 11 }),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {fmtSize(a.size_bytes)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
