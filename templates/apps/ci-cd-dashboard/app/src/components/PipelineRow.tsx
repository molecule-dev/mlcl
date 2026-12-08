import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type PipelineStatus, StatusPill } from './StatusPill.js'

/**
 * Editorial pipeline row — terminal-aesthetic dark surface with a
 * coloured inset status accent bar (`cm.accentCard`), mono SHA + duration columns, a
 * branch chip, hover translate-y, and a trailing chevron. Translated
 * from personal-finance's AccountRecentTransactions row treatment, with
 * KPI-card vibe (uppercase 10px label, font-extrabold values) layered
 * onto each metric column.
 */

export interface PipelineRowData {
  id: string
  name: string
  repository: string
  branch: string
  commit_sha: string
  commit_message: string
  author: string
  status: PipelineStatus
  started_at: string
  duration_seconds: number | null
}

interface PipelineRowProps {
  pipeline: PipelineRowData
  /** When false, renders a non-interactive demo row (used on Landing). */
  linked?: boolean
  /** Drop the secondary metadata columns (commit SHA, started) for narrow
   * embeds like the landing-page hero mock, where the full column set
   * over-commits the row width and squeezes the status pill under the
   * branch chip. */
  dense?: boolean
}

const ACCENT: Record<PipelineStatus, string> = {
  queued: 'var(--color-pill-queued-dot)',
  running: 'var(--color-pill-running-dot)',
  success: 'var(--color-pill-success-dot)',
  failed: 'var(--color-pill-failed-dot)',
  cancelled: 'var(--color-pill-cancelled-dot)',
  skipped: 'var(--color-pill-skipped-dot)',
  healthy: 'var(--color-pill-success-dot)',
  degraded: 'var(--color-pill-degraded-dot)',
}

function fmtDuration(seconds: number | null): string {
  if (seconds == null) return '— —'
  if (seconds < 1) return '< 1s'
  if (seconds < 60) return `${seconds}s`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  if (m < 60) return `${m}m ${s.toString().padStart(2, '0')}s`
  const h = Math.floor(m / 60)
  return `${h}h ${(m % 60).toString().padStart(2, '0')}m`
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

function authorInitial(author: string): string {
  const trimmed = author.trim()
  if (!trimmed) return '?'
  return trimmed[0]!.toUpperCase()
}

export function PipelineRow({ pipeline, linked = true, dense = false }: PipelineRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const accent = ACCENT[pipeline.status]
  const sha = pipeline.commit_sha.slice(0, 7)
  const isRunning = pipeline.status === 'running'

  const body = (
    <div
      className={cm.cn(
        cm.accentCard({ tone: 'custom' }),
        'group',
        cm.display('flex'),
        cm.alignItems('center'),
        cm.gap(4),
        cm.cornerRadius('xl'),
        cm.sp('px', 5),
        cm.sp('py', 4),
        cm.transition('all'),
        linked &&
          cm.cn(
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.cursor('pointer'),
          ),
      )}
      style={{
        backgroundColor: 'rgba(30, 34, 53, 0.6)',
        border: '1px solid rgba(30, 41, 59, 0.8)',
        // The status accent bar (DESIGN.md → "Accent bars").
        ['--mol-accent' as string]: accent,
      }}
      data-mol-id={`pipeline-row-${pipeline.id}`}
    >
      {/* Status + name + repo — positioned above later siblings so a
          squeezed pill can never be painted over by the branch chip. */}
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.flexFactor(1), cm.minW(0))}>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <StatusPill status={pipeline.status} />
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 15 }),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {pipeline.name}
          </p>
        </div>
        <p
          className={cm.cn(
            cm.sp('mt', 1.5),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.textTruncate,
          )}
        >
          <span className={cm.fontWeight('semibold')}>{pipeline.repository}</span>
          <span className={cm.cn(cm.sp('mx', 1.5), cm.opacity(50))}>·</span>
          <span className={cm.textTruncate}>{pipeline.commit_message}</span>
        </p>
      </div>

      {/* Branch chip */}
      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('block'),
          cm.flexShrink(0),
        )}
      >
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1.5),
            cm.sp('px', 2.5),
            cm.sp('py', 1),
            cm.cornerRadius('md'),
            cm.fontFamily('mono'),
            cm.textSize({ px: 11 }),
            cm.fontWeight('medium'),
          )}
          style={{
            backgroundColor: 'var(--color-surface-container)',
            color: 'var(--color-on-surface-variant)',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden="true">
            fork_right
          </span>
          {pipeline.branch}
        </span>
      </div>

      {/* Commit SHA */}
      <div
        className={
          dense
            ? cm.display('hidden')
            : cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'lg' }).display('flex'),
                cm.flexShrink(0),
                cm.flexDirection('col'),
                cm.alignItems('end'),
              )
        }
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 9 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('pipelineRow.commit', {}, { defaultValue: 'Commit' })}
        </span>
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
          )}
        >
          {sha}
        </span>
      </div>

      {/* Duration */}
      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'sm' }).display('flex'),
          cm.flexShrink(0),
          cm.flexDirection('col'),
          cm.alignItems('end'),
          cm.w(20),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 9 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('form.duration', {}, { defaultValue: 'Duration' })}
        </span>
        <span
          className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.fontWeight('extrabold'))}
          style={{
            color: isRunning ? 'var(--color-pill-running-text)' : 'var(--color-on-surface)',
          }}
        >
          {fmtDuration(pipeline.duration_seconds)}
        </span>
      </div>

      {/* Started + author */}
      <div
        className={
          dense
            ? cm.display('hidden')
            : cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'xl' }).display('flex'),
                cm.flexShrink(0),
                cm.flexDirection('col'),
                cm.alignItems('end'),
              )
        }
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 9 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('pipelineRow.started', {}, { defaultValue: 'Started' })}
        </span>
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {fmtRelative(pipeline.started_at)}
        </span>
      </div>

      <div
        className={cm.cn(
          cm.flexShrink(0),
          cm.display('hidden'),
          cm.when({ from: 'sm' }).display('flex'),
          cm.h(8),
          cm.w(8),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.cornerRadius('full'),
          cm.fontWeight('bold'),
          cm.textSize('xs'),
        )}
        style={{
          backgroundColor: 'var(--color-primary-container)',
          color: 'var(--color-on-primary-container)',
          border: '2px solid rgba(22, 25, 38, 0.9)',
        }}
        title={pipeline.author}
        aria-hidden="true"
      >
        {authorInitial(pipeline.author)}
      </div>

      {linked ? (
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textColor('on-surface-variant'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.when({ group: 'hover' }).translateX(0.5),
            cm.transition('all'),
            cm.textSize('base'),
            cm.flexShrink(0),
          )}
          aria-hidden="true"
        >
          arrow_forward
        </span>
      ) : null}
    </div>
  )

  if (!linked) {
    return body
  }

  return <Link to={`/pipelines/${pipeline.id}`}>{body}</Link>
}
