import { type FormEvent, type ReactElement, useEffect, useId, useRef, useState } from 'react'

import { serverErrorMessage } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { RunStatus } from '../components/RunStatus.js'

const cm = getClassMap()

/**
 * A starting point users edit: if the order is large enough, the AI drafts a thank-you note and an
 * SSRF-safe HTTP call posts it to a webhook. `${$.path}` reads the run context; `$.input` is the
 * JSON the run was started with.
 */
const SAMPLE_STEPS = JSON.stringify(
  [
    { type: 'condition', expression: '$.input.amount >= 100' },
    {
      type: 'ai_prompt',
      prompt:
        'Write a one-sentence thank-you note to ${$.input.customer} for an order of ${$.input.amount} dollars.',
      output: 'note',
    },
    {
      type: 'action',
      action: 'http.request',
      params: {
        url: 'https://example.com/hooks/orders',
        method: 'POST',
        body: { customer: '${$.input.customer}', note: '${$.note}' },
      },
      output: 'webhook',
    },
  ],
  null,
  2,
)
const SAMPLE_INPUT = JSON.stringify({ amount: 250, customer: 'Ada' }, null, 2)

interface Automation {
  id: string
  name: string
  steps: unknown
  createdAt: string
}

interface RunSummary {
  id: string
  state: string
  createdAt: string
}

function isAutomation(value: unknown): value is Automation {
  const item = value as Partial<Automation> | null
  return typeof item?.id === 'string' && typeof item.name === 'string'
}

function isRunSummary(value: unknown): value is RunSummary {
  const item = value as Partial<RunSummary> | null
  return typeof item?.id === 'string' && typeof item.state === 'string'
}

/** Parse a JSON text box, or return `null` when it is not valid JSON. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch (_error) {
    return null
  }
}

/**
 * Build, run and monitor automations. Definitions are JSON step lists validated by the server
 * (the server refuses unknown step types and actions); each run is persisted and polled by
 * `RunStatus`, so its status survives a reload.
 */
export function AutomationsPage(): ReactElement {
  const { t } = useTranslation()
  const http = useHttpClient()
  const ids = useId()

  const [automations, setAutomations] = useState<Automation[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [name, setName] = useState('')
  const [stepsText, setStepsText] = useState(SAMPLE_STEPS)
  const [inputText, setInputText] = useState(SAMPLE_INPUT)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [runs, setRuns] = useState<RunSummary[]>([])
  const [runId, setRunId] = useState<string | null>(null)
  // Bumped when a run starts, so the history below picks up the new run.
  const [historyVersion, setHistoryVersion] = useState(0)
  // Ids with a request in flight, so a double click never starts two runs or two deletes.
  const busy = useRef<Set<string>>(new Set())

  useEffect(() => {
    let cancelled = false
    const load = async (): Promise<void> => {
      try {
        const res = await http.get('/api/automations')
        if (cancelled) return
        const list = (res.data as { automations?: unknown } | null)?.automations
        if (Array.isArray(list) && list.every(isAutomation)) setAutomations(list)
        else setLoadFailed(true)
      } catch (_error) {
        if (!cancelled) setLoadFailed(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [http])

  // A different automation's runs must never show under this one while its own list loads.
  useEffect(() => {
    setRuns([])
  }, [selectedId])

  // The selected automation's run history; refreshed whenever a new run starts.
  useEffect(() => {
    if (!selectedId) return
    let cancelled = false
    const load = async (): Promise<void> => {
      try {
        const res = await http.get(`/api/automations/${encodeURIComponent(selectedId)}/runs`)
        if (cancelled) return
        const list = (res.data as { runs?: unknown } | null)?.runs
        if (Array.isArray(list) && list.every(isRunSummary)) setRuns(list)
      } catch (_error) {
        // History is secondary: the run panel still shows the current run.
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [http, selectedId, historyVersion])

  async function save(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)
    const steps = parseJson(stepsText)
    if (!Array.isArray(steps)) {
      setError(
        t('automations.stepsNotJson', undefined, {
          defaultValue: 'Steps must be a JSON list, like the example.',
        }),
      )
      return
    }
    setSaving(true)
    try {
      const res = await http.post('/api/automations', { name: name.trim(), steps })
      const created = (res.data as { automation?: unknown } | null)?.automation
      if (isAutomation(created)) {
        setAutomations((current) => [created, ...current])
        setName('')
      }
    } catch (err) {
      // The server names the first invalid step ("steps.1.action: ...").
      setError(
        serverErrorMessage(err) ??
          t('automations.saveFailed', undefined, {
            defaultValue: 'Could not save the automation.',
          }),
      )
    } finally {
      setSaving(false)
    }
  }

  async function run(automation: Automation): Promise<void> {
    if (busy.current.has(automation.id)) return
    const input = parseJson(inputText)
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      setError(
        t('automations.inputNotJson', undefined, {
          defaultValue: 'Run input must be a JSON object, like the example.',
        }),
      )
      return
    }
    busy.current.add(automation.id)
    setError(null)
    try {
      const res = await http.post(`/api/automations/${encodeURIComponent(automation.id)}/runs`, {
        input,
      })
      const started = (res.data as { run?: unknown } | null)?.run
      if (isRunSummary(started)) {
        setSelectedId(automation.id)
        setRunId(started.id)
        setHistoryVersion((version) => version + 1)
      }
    } catch (err) {
      setError(
        serverErrorMessage(err) ??
          t('automations.runFailed', undefined, { defaultValue: 'Could not start the run.' }),
      )
    } finally {
      busy.current.delete(automation.id)
    }
  }

  async function remove(automation: Automation): Promise<void> {
    if (busy.current.has(automation.id)) return
    busy.current.add(automation.id)
    setError(null)
    try {
      await http.delete(`/api/automations/${encodeURIComponent(automation.id)}`)
      setAutomations((current) => current.filter((item) => item.id !== automation.id))
      if (selectedId === automation.id) {
        setSelectedId(null)
        setRunId(null)
      }
    } catch (err) {
      setError(
        serverErrorMessage(err) ??
          t('automations.deleteFailed', undefined, {
            defaultValue: 'Could not delete the automation.',
          }),
      )
    } finally {
      busy.current.delete(automation.id)
    }
  }

  const stateLabels: Record<string, string> = {
    queued: t('automations.state.queued', undefined, { defaultValue: 'Queued' }),
    running: t('automations.state.running', undefined, { defaultValue: 'Running' }),
    succeeded: t('automations.state.succeeded', undefined, { defaultValue: 'Succeeded' }),
    skipped: t('automations.state.skipped', undefined, {
      defaultValue: 'Skipped (a condition was false)',
    }),
    failed: t('automations.state.failed', undefined, { defaultValue: 'Failed' }),
  }

  return (
    <div className={cm.cn(cm.container({ size: 'xl' }), cm.flex({ direction: 'col', gap: 'lg' }))}>
      <header className={cm.pageHeader}>
        <h1 className={cm.pageHeaderTitle}>
          {t('automations.title', undefined, { defaultValue: 'Automations' })}
        </h1>
        <p className={cm.pageHeaderDescription}>
          {t('automations.description', undefined, {
            defaultValue: 'Chain conditions, AI prompts and web requests, then run them on demand.',
          })}
        </p>
      </header>

      {error ? (
        <div role="alert" className={cm.alert({ variant: 'error' })}>
          {error}
        </div>
      ) : null}

      <form
        onSubmit={(event) => void save(event)}
        className={cm.cn(cm.card({}), cm.cardContent, cm.flex({ direction: 'col', gap: 'md' }))}
      >
        <h2 className={cm.sectionHeading}>
          {t('automations.newTitle', undefined, { defaultValue: 'New automation' })}
        </h2>
        <div className={cm.formField}>
          <label htmlFor={`${ids}-name`} className={cm.label({ required: true })}>
            {t('automations.nameLabel', undefined, { defaultValue: 'Name' })}
          </label>
          <input
            id={`${ids}-name`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
            className={cm.input({})}
          />
        </div>
        <div className={cm.formField}>
          <label htmlFor={`${ids}-steps`} className={cm.label({ required: true })}>
            {t('automations.stepsLabel', undefined, { defaultValue: 'Steps (JSON)' })}
          </label>
          <textarea
            id={`${ids}-steps`}
            data-mol-id="automation-steps"
            value={stepsText}
            onChange={(event) => setStepsText(event.target.value)}
            rows={14}
            spellCheck={false}
            className={cm.cn(cm.textarea({}), cm.fontFamily('mono'), cm.textSize('sm'))}
          />
          <p className={cm.formHint}>
            {t('automations.stepsHint', undefined, {
              defaultValue:
                'Step types: condition, ai_prompt, delay, action (http.request or text.compose).',
            })}
          </p>
        </div>
        <div>
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className={cm.button({ variant: 'solid' })}
          >
            {saving
              ? t('automations.saving', undefined, { defaultValue: 'Saving…' })
              : t('automations.save', undefined, { defaultValue: 'Save automation' })}
          </button>
        </div>
      </form>

      <section className={cm.flex({ direction: 'col', gap: 'md' })}>
        <h2 className={cm.sectionHeading}>
          {t('automations.listTitle', undefined, { defaultValue: 'Your automations' })}
        </h2>
        <div className={cm.formField}>
          <label htmlFor={`${ids}-input`} className={cm.label({})}>
            {t('automations.inputLabel', undefined, { defaultValue: 'Run input (JSON)' })}
          </label>
          <textarea
            id={`${ids}-input`}
            value={inputText}
            onChange={(event) => setInputText(event.target.value)}
            rows={4}
            spellCheck={false}
            className={cm.cn(cm.textarea({}), cm.fontFamily('mono'), cm.textSize('sm'))}
          />
        </div>

        {loading ? (
          <p className={cm.textMuted}>
            {t('common.loading', undefined, { defaultValue: 'Loading…' })}
          </p>
        ) : loadFailed && automations.length === 0 ? (
          <div role="alert" className={cm.alert({ variant: 'error' })}>
            {t('automations.loadFailed', undefined, {
              defaultValue: 'Your automations could not be loaded. Reload to try again.',
            })}
          </div>
        ) : automations.length === 0 ? (
          <div className={cm.emptyState}>
            <p className={cm.emptyStateTitle}>
              {t('automations.emptyTitle', undefined, { defaultValue: 'No automations yet' })}
            </p>
            <p className={cm.emptyStateDescription}>
              {t('automations.emptyDescription', undefined, {
                defaultValue: 'Save the example above to try your first run.',
              })}
            </p>
          </div>
        ) : (
          <ul className={cm.flex({ direction: 'col', gap: 'sm' })}>
            {automations.map((automation) => (
              <li
                key={automation.id}
                data-mol-id="automation-row"
                className={cm.cn(
                  cm.card({ variant: selectedId === automation.id ? 'elevated' : 'default' }),
                  cm.cardContent,
                  cm.flex({ justify: 'between', align: 'center', gap: 'md', wrap: 'wrap' }),
                )}
              >
                <div className={cm.flex({ direction: 'col', gap: 'xs' })}>
                  <span className={cm.fontWeight('semibold')}>{automation.name}</span>
                  <span className={cm.cn(cm.textMuted, cm.textSize('sm'))}>
                    {t(
                      'automations.stepCount',
                      { count: Array.isArray(automation.steps) ? automation.steps.length : 0 },
                      { defaultValue: '{{count}} steps' },
                    )}
                  </span>
                </div>
                <div className={cm.flex({ gap: 'sm' })}>
                  <button
                    type="button"
                    data-mol-id="automation-run-button"
                    onClick={() => void run(automation)}
                    className={cm.button({ variant: 'solid', size: 'sm' })}
                  >
                    {t('automations.run', undefined, { defaultValue: 'Run' })}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(automation.id)
                      setRunId(null)
                    }}
                    className={cm.button({ variant: 'outline', size: 'sm' })}
                  >
                    {t('automations.history', undefined, { defaultValue: 'History' })}
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(automation)}
                    className={cm.button({ variant: 'ghost', size: 'sm', color: 'error' })}
                  >
                    {t('automations.delete', undefined, { defaultValue: 'Delete' })}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {runId ? <RunStatus key={runId} runId={runId} /> : null}

      {selectedId && runs.length > 0 ? (
        <section className={cm.flex({ direction: 'col', gap: 'sm' })}>
          <h2 className={cm.sectionHeading}>
            {t('automations.recentRuns', undefined, { defaultValue: 'Recent runs' })}
          </h2>
          <ul className={cm.flex({ direction: 'col', gap: 'xs' })}>
            {runs.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setRunId(item.id)}
                  className={cm.button({ variant: 'link', size: 'sm' })}
                >
                  {t(
                    'automations.runRow',
                    {
                      state: stateLabels[item.state] ?? item.state,
                      date: new Date(item.createdAt).toLocaleString(),
                    },
                    { defaultValue: '{{date}}: {{state}}' },
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}

export default AutomationsPage
