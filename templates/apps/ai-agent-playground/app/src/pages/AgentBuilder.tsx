// Pattern source: bespoke per Neuron DESIGN.md "Agent Builder" treatment.
// Three-pane workbench: tool palette (per-agent toggles), prompt editor, provider/model + run.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ExecutionLogPanel, type LogEntry } from '../components/ExecutionLogPanel.js'

interface AgentRow {
  id: string
  name: string
  provider: string
  model: string
  system_prompt: string
  tools_config: unknown
  temperature?: number
  max_tokens?: number
}

interface ExecutionRow {
  id: string
  status: string
  output?: string
  duration_ms?: number
  started_at?: string
  finished_at?: string
  error_message?: string | null
}

interface ToolToggle {
  name: string
  description: string
  enabled: boolean
}

const DEFAULT_TOOLS: ToolToggle[] = [
  { name: 'web_search', description: 'Real-time web results', enabled: true },
  { name: 'code_executor', description: 'Sandboxed Python REPL', enabled: true },
  { name: 'file_reader', description: 'Read PDF, MD, JSON files', enabled: false },
  { name: 'http_request', description: 'Outbound HTTP fetch', enabled: false },
  { name: 'calculator', description: 'Deterministic math', enabled: true },
  { name: 'database_query', description: 'Read-only SQL projection', enabled: false },
]

// The default vendor is the one every new project has a key for; the
// playground still offers every bonded vendor side by side.
const PROVIDERS = ['openai', 'anthropic', 'google'] as const
const MODELS: Record<(typeof PROVIDERS)[number], string[]> = {
  anthropic: ['claude-opus-4-7', 'claude-sonnet-4-7', 'claude-haiku-4-5'],
  openai: ['gpt-5.5', 'gpt-5.3-codex', 'gpt-4o'],
  google: ['gemini-2.5-pro', 'gemini-2.5-flash'],
}

function normalizeProvider(value: string | undefined): (typeof PROVIDERS)[number] {
  const v = (value ?? 'openai').toLowerCase()
  return (PROVIDERS as readonly string[]).includes(v) ? (v as (typeof PROVIDERS)[number]) : 'openai'
}

function buildLogFromExecution(execution: ExecutionRow): LogEntry[] {
  const stamp = (iso?: string) => (iso ? new Date(iso).toISOString().slice(11, 19) : '00:00:00')
  const entries: LogEntry[] = [
    {
      timestamp: stamp(execution.started_at),
      level: 'INFO',
      message: 'Run dispatched.',
    },
  ]
  if (execution.error_message) {
    entries.push({
      timestamp: stamp(execution.finished_at ?? execution.started_at),
      level: 'WARN',
      message: execution.error_message,
    })
  }
  if (execution.output) {
    entries.push({
      timestamp: stamp(execution.finished_at ?? execution.started_at),
      level: execution.status === 'failed' ? 'WARN' : 'SUCCESS',
      message: execution.output.slice(0, 240),
    })
  }
  return entries
}

export function AgentBuilder() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id: routeId } = useParams<{ id: string }>()

  const [agent, setAgent] = useState<AgentRow | null>(null)
  const [provider, setProvider] = useState<(typeof PROVIDERS)[number]>('openai')
  const [model, setModel] = useState(MODELS.openai[0])
  const [tools, setTools] = useState<ToolToggle[]>(DEFAULT_TOOLS)
  const [prompt, setPrompt] = useState('')
  const [name, setName] = useState('')
  const [testInput, setTestInput] = useState('')
  const [temperature, setTemperature] = useState(0.7)
  const [maxTokens, setMaxTokens] = useState(1024)
  const [log, setLog] = useState<LogEntry[]>([])
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const isNew = !routeId || routeId === 'new'

  const applyAgent = useCallback((row: AgentRow) => {
    setAgent(row)
    setName(row.name ?? '')
    setProvider(normalizeProvider(row.provider))
    setModel(row.model || MODELS[normalizeProvider(row.provider)][0])
    setPrompt(row.system_prompt ?? '')
    setTemperature(
      typeof row.temperature === 'number' && row.temperature >= 0 && row.temperature <= 2
        ? row.temperature
        : 0.7,
    )
    setMaxTokens(
      typeof row.max_tokens === 'number' && row.max_tokens >= 1 ? Math.round(row.max_tokens) : 1024,
    )
    if (Array.isArray(row.tools_config) && row.tools_config.length > 0) {
      setTools(
        DEFAULT_TOOLS.map((tool) => ({
          ...tool,
          enabled: (row.tools_config as Array<{ name?: string; enabled?: boolean }>).some(
            (t) => t.name === tool.name && t.enabled !== false,
          ),
        })),
      )
    }
  }, [])

  const loadAgent = useCallback(async () => {
    if (isNew) {
      try {
        const res = await http.post<AgentRow>('/agents', { name: '' })
        applyAgent(res.data as AgentRow)
        return
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
        return
      }
    }
    try {
      const res = await http.get<AgentRow>(`/agents/${routeId}`)
      applyAgent(res.data as AgentRow)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [http, isNew, routeId, applyAgent])

  useEffect(() => {
    void loadAgent()
  }, [loadAgent])

  function toggleTool(toolName: string): void {
    setTools((prev) =>
      prev.map((tool) => (tool.name === toolName ? { ...tool, enabled: !tool.enabled } : tool)),
    )
  }

  async function saveDraft(): Promise<void> {
    if (!agent?.id) return
    setError(null)
    setBusy(true)
    try {
      const res = await http.put<AgentRow>(`/agents/${agent.id}`, {
        name: name || agent.name,
        provider,
        model,
        temperature,
        max_tokens: maxTokens,
        system_prompt: prompt,
        tools_config: tools.map((tool) => ({ name: tool.name, enabled: tool.enabled })),
      })
      applyAgent(res.data as AgentRow)
      track({ name: 'agent.updated', properties: { agentId: agent.id, provider, model } })
      setInfo(t('agentBuilder.savedToast', {}, { defaultValue: 'Draft saved.' }))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  async function runTest(): Promise<void> {
    if (!agent?.id) return
    if (!testInput.trim()) {
      setError(
        t('agentBuilder.inputRequired', {}, { defaultValue: 'Add a test message before running.' }),
      )
      return
    }
    setError(null)
    setBusy(true)
    try {
      const res = await http.post<{ execution: ExecutionRow }>(`/agents/${agent.id}/run`, {
        message: testInput,
      })
      const execution = (res.data?.execution ?? null) as ExecutionRow | null
      if (execution) {
        setLog((prev) => [...buildLogFromExecution(execution), ...prev])
        track({
          name: 'run.dispatched',
          properties: {
            agentId: agent.id,
            runId: execution.id,
            status: execution.status,
          },
        })
      }
      setInfo(t('agentBuilder.ranToast', {}, { defaultValue: 'Run dispatched.' }))
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setError(message)
      setLog((prev) => [{ timestamp: '--:--:--', level: 'WARN', message }, ...prev])
    } finally {
      setBusy(false)
    }
  }

  const headerId = useMemo(() => agent?.id ?? routeId ?? 'new', [agent?.id, routeId])

  return (
    <div data-mol-id="page-agent-builder">
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 6))}>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
          <Link
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('tertiary'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
            data-mol-id="agent-builder-back"
            to="/agents"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>arrow_back</span>
            {t('agentBuilder.backToAgents', {}, { defaultValue: 'agents' })}
          </Link>
          <span className={cm.textColor('tertiary')}>/</span>
          <h1
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('lg'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
            )}
            data-mol-id="agent-builder-id"
          >
            {headerId}
          </h1>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
          <button
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('medium'),
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface'),
              cm.bgColor('surface-container-high'),
              cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
              cm.cornerRadius('default'),
              cm.transition('colors'),
            )}
            data-mol-id="agent-builder-save"
            disabled={busy || !agent?.id}
            onClick={saveDraft}
            type="button"
          >
            {t('agentBuilder.save', {}, { defaultValue: 'Save Draft' })}
          </button>
          <button
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('xs'),
              cm.flex({ align: 'center', gap: 2 }),
              'btn-primary-gradient',
              cm.cornerRadius('default'),
              cm.textColor('on-primary-fixed'),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
            data-mol-id="agent-builder-run"
            disabled={busy || !agent?.id}
            onClick={runTest}
            type="button"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>play_arrow</span>
            {t('agentBuilder.runTest', {}, { defaultValue: 'Run Test' })}
          </button>
        </div>
      </div>

      {(error || info) && (
        <div className={cm.cn(cm.sp('mb', 4))}>
          {error && (
            <p
              className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.fontFamily('mono'))}
              data-mol-id="agent-builder-error"
              role="alert"
            >
              {error}
            </p>
          )}
          {info && !error && (
            <p
              className={cm.cn(cm.textSize('sm'), cm.textColor('success'), cm.fontFamily('mono'))}
              data-mol-id="agent-builder-info"
            >
              {info}
            </p>
          )}
        </div>
      )}

      <div className={cm.cn(cm.grid({ cols: 12, gap: 6 }))}>
        <aside className={cm.columnSpan(3)}>
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mb', 3),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('tertiary'),
            )}
          >
            {t('agentBuilder.toolPalette', {}, { defaultValue: 'Tool Palette' })}
          </h2>
          <h3
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mb', 2),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('agentBuilder.builtinHeading', {}, { defaultValue: 'Built-in' })}
          </h3>
          <div className={cm.cn(cm.stack(2), cm.sp('mb', 5))}>
            {tools.map((tool) => (
              <button
                key={tool.name}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('p', 3),
                  cm.flex({ align: 'start', justify: 'between', gap: 2 }),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.transition('colors'),
                  cm.textAlign('left'),
                  tool.enabled
                    ? cm.cn(
                        cm.borderColor('secondary', undefined, 40),
                        cm.when({ on: 'hover' }).borderColor('secondary'),
                      )
                    : cm.cn(
                        cm.borderColor('outline-variant', undefined, 15),
                        cm.when({ on: 'hover' }).borderColor('outline-variant', undefined, 30),
                      ),
                )}
                data-mol-id={`agent-builder-tool-${tool.name}`}
                onClick={() => toggleTool(tool.name)}
                type="button"
              >
                <div className={cm.cn(cm.flex1, cm.minW(0))}>
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                    )}
                  >
                    {tool.name}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('tertiary'),
                      cm.lineHeight('relaxed'),
                      cm.sp('mt', 0.5),
                    )}
                  >
                    {tool.description}
                  </div>
                </div>
                <span
                  aria-hidden
                  className={cm.cn(
                    cm.w(4),
                    cm.h(4),
                    cm.roundedFull,
                    tool.enabled
                      ? cm.bgColor('secondary')
                      : cm.bgColor('surface-container-highest'),
                  )}
                />
              </button>
            ))}
          </div>
          <h3
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mb', 2),
              cm.flex({ align: 'center', justify: 'between' }),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span>{t('agentBuilder.customHeading', {}, { defaultValue: 'Custom' })}</span>
            <Link
              aria-label={t(
                'agentBuilder.customAddHint',
                {},
                { defaultValue: 'Register a custom tool in the Tool Library' },
              )}
              className={cm.cn(
                cm.w(5),
                cm.h(5),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.cornerRadius('default'),
                cm.bgColor('surface-container'),
                cm.textColor('tertiary'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              data-mol-id="agent-builder-custom-add"
              to="/tools"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>add</span>
            </Link>
          </h3>
          <p
            className={cm.cn(cm.textSize('xs'), cm.textColor('tertiary'), cm.lineHeight('relaxed'))}
          >
            {t(
              'agentBuilder.customHint',
              {},
              {
                defaultValue: 'Register custom functions in the Tool Library, then bind them here.',
              },
            )}
          </p>
        </aside>

        <section className={cm.columnSpan(6)}>
          <label className={cm.display('block')}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 2),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('tertiary'),
                cm.display('block'),
              )}
            >
              {t('agentBuilder.nameLabel', {}, { defaultValue: 'Agent name' })}
            </span>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('p', 3),
                cm.sp('mb', 4),
                cm.textSize('sm'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface'),
                cm.fontFamily('mono'),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.when({ on: 'focus' }).borderColor('secondary'),
                cm.when({ on: 'focus' }).outline('none'),
              )}
              data-mol-id="agent-builder-name"
              onChange={(e) => setName(e.target.value)}
              type="text"
              value={name}
            />
          </label>

          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mb', 3),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('tertiary'),
            )}
          >
            {t('agentBuilder.systemPrompt', {}, { defaultValue: 'System Prompt' })}
          </h2>
          <textarea
            className={cm.cn(
              cm.w('full'),
              cm.sp('p', 4),
              cm.textSize('sm'),
              cm.h({ px: 280 }),
              cm.bgColor('surface-container-lowest'),
              cm.textColor('on-surface'),
              cm.fontFamily('mono'),
              cm.lineHeight('relaxed'),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.when({ on: 'focus' }).borderColor('secondary'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(1),
              cm.when({ on: 'focus' }).ringColor('secondary'),
            )}
            data-mol-id="agent-builder-prompt"
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={t(
              'agentBuilder.promptPlaceholder',
              {},
              { defaultValue: 'Define agent behavior...' },
            )}
            value={prompt}
          />
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 6),
              cm.sp('mb', 3),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('tertiary'),
            )}
          >
            {t('agentBuilder.testInput', {}, { defaultValue: 'Test Input' })}
          </h2>
          <textarea
            className={cm.cn(
              cm.w('full'),
              cm.sp('p', 4),
              cm.textSize('sm'),
              cm.h({ px: 100 }),
              cm.bgColor('surface-container-low'),
              cm.textColor('on-surface'),
              cm.fontFamily('mono'),
              cm.lineHeight('relaxed'),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.when({ on: 'focus' }).borderColor('secondary'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(1),
              cm.when({ on: 'focus' }).ringColor('secondary'),
            )}
            data-mol-id="agent-builder-test-input"
            onChange={(e) => setTestInput(e.target.value)}
            placeholder={t(
              'agentBuilder.testInputPlaceholder',
              {},
              { defaultValue: 'Send a test message...' },
            )}
            value={testInput}
          />
        </section>

        <aside className={cm.columnSpan(3)} data-mol-id="agent-builder-inspector">
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('mb', 4),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
            )}
          >
            <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
              <span
                className={cm.cn(
                  cm.w(6),
                  cm.h(6),
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.cornerRadius('default'),
                  cm.bgColor('surface-container-highest'),
                  cm.textColor('primary'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>tune</span>
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('agentBuilder.inspector', {}, { defaultValue: 'Inspector' })}
              </h2>
            </div>
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontFamily('mono'),
                cm.textColor('tertiary'),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('default'),
              )}
            >
              node_llm
            </span>
          </div>
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.sp('mb', 1),
              cm.textColor('primary'),
            )}
          >
            {t('agentBuilder.nodeLlmCall', {}, { defaultValue: 'LLM Call' })}
          </h3>
          <p
            className={cm.cn(cm.textSize('xs'), cm.sp('mb', 4), cm.textColor('on-surface-variant'))}
          >
            {t(
              'agentBuilder.inspectorHint',
              {},
              { defaultValue: 'Configure generation parameters and prompt overrides.' },
            )}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mb', 3),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('tertiary'),
            )}
          >
            {t('agentBuilder.provider', {}, { defaultValue: 'Provider' })}
          </h2>
          <div className={cm.cn(cm.flex({ gap: 2 }), cm.sp('mb', 4), cm.flexWrap('wrap'))}>
            {PROVIDERS.map((p) => (
              <button
                key={p}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.transition('colors'),
                  p === provider
                    ? cm.cn(
                        cm.bgColor('primary', 15),
                        cm.textColor('primary'),
                        cm.borderColor('primary'),
                      )
                    : cm.cn(
                        cm.textColor('tertiary'),
                        cm.borderColor('outline-variant', undefined, 30),
                        cm.when({ on: 'hover' }).borderColor('outline-variant'),
                      ),
                )}
                data-mol-id={`agent-builder-provider-${p}`}
                onClick={() => {
                  setProvider(p)
                  setModel(MODELS[p][0])
                }}
                type="button"
              >
                {p}
              </button>
            ))}
          </div>

          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mb', 3),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('tertiary'),
            )}
          >
            {t('form.model', {}, { defaultValue: 'Model' })}
          </h2>
          <select
            className={cm.cn(
              cm.w('full'),
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.bgColor('surface-container-low'),
              cm.textColor('on-surface'),
              cm.fontFamily('mono'),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.when({ on: 'focus' }).borderColor('secondary'),
              cm.when({ on: 'focus' }).outline('none'),
            )}
            data-mol-id="agent-builder-model"
            onChange={(e) => setModel(e.target.value)}
            value={model}
          >
            {MODELS[provider].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <div className={cm.sp('mt', 5)}>
            <label className={cm.display('block')} htmlFor="agent-builder-temperature">
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mb', 2),
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('tertiary'),
                )}
              >
                <span>
                  {t('agentBuilder.temperatureLabel', {}, { defaultValue: 'Temperature' })}
                </span>
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textColor('primary'),
                    cm.tabularNumbers,
                  )}
                >
                  {temperature.toFixed(1)}
                </span>
              </span>
              <input
                className={cm.cn(
                  cm.w('full'),
                  cm.h(1),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('full'),
                  cm.appearance,
                  cm.cursor('pointer'),
                  cm.accentColor('primary'),
                )}
                data-mol-id="agent-builder-temperature"
                id="agent-builder-temperature"
                max={2}
                min={0}
                onChange={(e) => setTemperature(Number(e.target.value))}
                step={0.1}
                type="range"
                value={temperature}
              />
            </label>
            <label
              className={cm.cn(cm.sp('mt', 4), cm.display('block'))}
              htmlFor="agent-builder-max-tokens"
            >
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mb', 2),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('tertiary'),
                  cm.display('block'),
                )}
              >
                {t('agentBuilder.maxTokensLabel', {}, { defaultValue: 'Max Tokens' })}
              </span>
              <input
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('p', 3),
                  cm.textSize('sm'),
                  cm.bgColor('surface-container-low'),
                  cm.textColor('on-surface'),
                  cm.fontFamily('mono'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.when({ on: 'focus' }).borderColor('secondary'),
                  cm.when({ on: 'focus' }).outline('none'),
                )}
                data-mol-id="agent-builder-max-tokens"
                id="agent-builder-max-tokens"
                min={1}
                onChange={(e) => setMaxTokens(Number(e.target.value) || 1024)}
                type="number"
                value={maxTokens}
              />
            </label>
          </div>

          <div className={cm.sp('mt', 6)}>
            <ExecutionLogPanel entries={log} />
          </div>

          {agent?.id && (
            <Link
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('xs'),
                cm.display('block'),
                cm.fontFamily('mono'),
                cm.textColor('secondary'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
              data-mol-id="agent-builder-open-prompt-editor"
              to={`/agents/${agent.id}/prompt`}
            >
              {t('agentBuilder.openPromptEditor', {}, { defaultValue: 'Open prompt editor →' })}
            </Link>
          )}
        </aside>
      </div>
    </div>
  )
}

export default AgentBuilder
