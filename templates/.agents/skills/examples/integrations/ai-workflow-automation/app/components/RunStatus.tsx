import { type ReactElement, useEffect, useState } from 'react'

import { StatusTimeline, type StatusTimelineStep } from '@molecule/app-status-timeline-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

const POLL_MS = 1500
/** Consecutive failed polls before the panel stops and says so. */
const MAX_POLL_FAILURES = 5
const FINAL_STATES = new Set(['succeeded', 'skipped', 'failed'])

interface TraceEntry {
  index: number
  type: string
  outcome: 'executed' | 'skipped' | 'errored'
  error?: string
}

/** `GET /api/automations/runs/:runId`'s `run`. */
interface Run {
  id: string
  state: string
  trace: TraceEntry[]
  output: unknown
  error: string | null
  startedAt: string | null
  finishedAt: string | null
}

function readRun(body: unknown): Run | null {
  const run = (body as { run?: Partial<Run> } | null)?.run
  return typeof run?.id === 'string' && typeof run.state === 'string' && Array.isArray(run.trace)
    ? (run as Run)
    : null
}

export interface RunStatusProps {
  runId: string
  className?: string
}

/**
 * Live status of one automation run. Polls the persisted run until it reaches a final state, so
 * the panel shows the same answer after a reload: the state lives in the workflow bond's tables,
 * not in this component.
 */
export function RunStatus({ runId, className }: RunStatusProps): ReactElement {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [run, setRun] = useState<Run | null>(null)
  const [pollFailed, setPollFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let failures = 0
    setRun(null)
    setPollFailed(false)

    const poll = async (): Promise<void> => {
      try {
        const res = await http.get(`/api/automations/runs/${encodeURIComponent(runId)}`)
        if (cancelled) return
        const next = readRun(res.data)
        if (!next) throw new Error('Unexpected run body')
        failures = 0
        setRun(next)
        if (FINAL_STATES.has(next.state)) return
      } catch (_error) {
        if (cancelled) return
        failures += 1
        if (failures >= MAX_POLL_FAILURES) {
          setPollFailed(true)
          return
        }
      }
      timer = setTimeout(() => void poll(), POLL_MS)
    }
    void poll()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [http, runId])

  const finalLabels: Record<string, string> = {
    succeeded: t('automations.state.succeeded', undefined, { defaultValue: 'Succeeded' }),
    skipped: t('automations.state.skipped', undefined, {
      defaultValue: 'Skipped (a condition was false)',
    }),
    failed: t('automations.state.failed', undefined, { defaultValue: 'Failed' }),
  }
  const state = run?.state ?? 'queued'
  const steps: StatusTimelineStep[] = [
    { key: 'queued', label: t('automations.state.queued', undefined, { defaultValue: 'Queued' }) },
    {
      key: 'running',
      label: t('automations.state.running', undefined, { defaultValue: 'Running' }),
    },
    FINAL_STATES.has(state)
      ? { key: state, label: finalLabels[state] ?? state }
      : {
          key: 'finished',
          label: t('automations.state.finished', undefined, { defaultValue: 'Finished' }),
        },
  ]
  const outcomeLabels: Record<TraceEntry['outcome'], string> = {
    executed: t('automations.outcome.executed', undefined, { defaultValue: 'done' }),
    skipped: t('automations.outcome.skipped', undefined, {
      defaultValue: 'condition false, stopped',
    }),
    errored: t('automations.outcome.errored', undefined, { defaultValue: 'error' }),
  }

  return (
    <section
      data-mol-id="automation-run"
      aria-live="polite"
      className={cm.cn(
        cm.card({ variant: 'outline' }),
        cm.cardContent,
        cm.flex({ direction: 'col', gap: 'md' }),
        className,
      )}
    >
      <StatusTimeline
        steps={steps}
        currentKey={state}
        ariaLabel={t('automations.runProgress', undefined, { defaultValue: 'Run progress' })}
      />

      {pollFailed ? (
        <div role="alert" className={cm.alert({ variant: 'warning' })}>
          {t('automations.pollFailed', undefined, {
            defaultValue: 'Lost contact with the server. Reload to see the latest status.',
          })}
        </div>
      ) : null}

      {run?.error ? (
        <div role="alert" className={cm.alert({ variant: 'error' })}>
          {run.error}
        </div>
      ) : null}

      {run && run.trace.length > 0 ? (
        <ol className={cm.flex({ direction: 'col', gap: 'xs' })}>
          {run.trace.map((entry) => (
            <li
              key={`${entry.index}-${entry.type}`}
              className={cm.flex({ align: 'center', gap: 'sm' })}
            >
              <span
                className={cm.badge({
                  variant:
                    entry.outcome === 'errored'
                      ? 'error'
                      : entry.outcome === 'skipped'
                        ? 'warning'
                        : 'success',
                  size: 'sm',
                })}
              >
                {outcomeLabels[entry.outcome]}
              </span>
              <span className={cm.textSize('sm')}>
                {t(
                  'automations.traceStep',
                  { number: entry.index + 1, type: entry.type },
                  { defaultValue: 'Step {{number}} ({{type}})' },
                )}
              </span>
              {entry.error ? (
                <span className={cm.cn(cm.textError, cm.textSize('sm'))}>{entry.error}</span>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}

      {run && FINAL_STATES.has(run.state) && run.output !== null ? (
        <details>
          <summary className={cm.link}>
            {t('automations.output', undefined, { defaultValue: 'Run data' })}
          </summary>
          <pre
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.whiteSpace('pre-wrap'),
              cm.wordBreak('anywhere'),
            )}
          >
            {JSON.stringify(run.output, null, 2)}
          </pre>
        </details>
      ) : null}
    </section>
  )
}

export default RunStatus
