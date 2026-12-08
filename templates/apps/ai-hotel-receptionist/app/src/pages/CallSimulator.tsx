import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface VoiceAgentRow {
  id: string
  name: string
  phone_number: string
  languages: string[] | string
}

interface TranscriptEntry {
  id: string
  role: 'caller' | 'agent'
  text: string
  language: string | null
}

interface ActionEntry {
  id: string
  tool: string
  summary: string
}

interface UtteranceResponse {
  reply: string
  reply_language: string
  detected_language: string
  engine: 'llm' | 'scripted'
  actions: Array<{ id: string; tool: string; arguments: unknown; result: unknown }>
}

function asStringArray(value: string[] | string): string[] {
  if (Array.isArray(value)) return value
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
  } catch (_error) {
    return []
  }
}

function summarizeAction(tool: string, result: unknown): string {
  const parsed = (obj: unknown): Record<string, unknown> => {
    if (typeof obj === 'string') {
      try {
        return JSON.parse(obj) as Record<string, unknown>
      } catch (_error) {
        return {}
      }
    }
    return (obj ?? {}) as Record<string, unknown>
  }
  const r = parsed(result)
  if (tool === 'search_availability') {
    const options = Array.isArray(r.options) ? r.options.length : 0
    return String(r.available) + ' · ' + String(options) + ' options'
  }
  if (tool === 'create_reservation') {
    return typeof r.confirmation_code === 'string' ? String(r.confirmation_code) : 'error'
  }
  if (tool === 'lookup_reservation') {
    return r.found ? 'found' : 'not found'
  }
  return JSON.stringify(r)
}

let entrySeq = 0
function nextEntryId(prefix: string): string {
  entrySeq += 1
  return prefix + '-' + entrySeq
}

/** Decorative live-waveform bar heights (the design's dual-stem deck). */
const WAVE_HEIGHTS = [
  () => getClassMap().h(2),
  () => getClassMap().h(4),
  () => getClassMap().h(6),
  () => getClassMap().h(3),
  () => getClassMap().h(7),
  () => getClassMap().h(5),
  () => getClassMap().h(2),
  () => getClassMap().h(6),
  () => getClassMap().h(4),
  () => getClassMap().h(3),
] as const
const WAVE_VARIANTS = ['', 'sb-wave-bar-2', 'sb-wave-bar-3', 'sb-wave-bar-4']

export function CallSimulator() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [searchParams] = useSearchParams()
  const [agents, setAgents] = useState<VoiceAgentRow[]>([])
  const [agentId, setAgentId, fillAgentId] = useForm<{ value: string }>({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([searchParams.toString()]),
  }).asState('value')
  const [language, setLanguage, fillLanguage] = useForm({
    defaultValues: { value: 'en' },
    resetKey: JSON.stringify([searchParams.toString()]),
  }).asState('value')
  const [mode, setMode] = useState<'scripted' | 'llm'>('scripted')
  const [speakReplies, setSpeakReplies] = useState(false)
  const [callId, setCallId] = useState<string | null>(null)
  const [detectedLanguage, setDetectedLanguage] = useState<string | null>(null)
  const [engine, setEngine] = useState<string | null>(null)
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [actions, setActions] = useState<ActionEntry[]>([])
  const [utterance, setUtterance] = useState('')
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const transcriptRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    ;(async () => {
      const res = await http.get('/api/voice-agents').catch(() => null)
      const list = unwrapList<VoiceAgentRow>(res)
      setAgents(list)
      const preset = searchParams.get('agent')
      const initial = list.find((a) => a.id === preset)?.id ?? list[0]?.id ?? ''
      fillAgentId(initial)
      const initialAgent = list.find((a) => a.id === initial)
      fillLanguage(asStringArray(initialAgent?.languages ?? ['en'])[0] ?? 'en')
    })()
  }, [fillAgentId, fillLanguage, http, searchParams])

  useEffect(() => {
    transcriptRef.current?.scrollTo({ top: transcriptRef.current.scrollHeight })
  }, [transcript])

  const selectedAgent = agents.find((a) => a.id === agentId)
  const agentLanguages = asStringArray(selectedAgent?.languages ?? ['en'])

  const speak = async (text: string, lang: string) => {
    try {
      const res = await http.post('/api/speech/synthesize', { text, language: lang })
      const body = (res as unknown as { data?: unknown }).data
      if (body instanceof Blob && body.size > 0) {
        const url = URL.createObjectURL(body)
        const audio = new Audio(url)
        audio.addEventListener('ended', () => URL.revokeObjectURL(url))
        await audio.play().catch(() => undefined)
      }
    } catch (_e) {
      // TTS is optional — transcript stays the primary UX.
      setSpeakReplies(false)
      setError(
        t(
          'simulator.speechUnavailable',
          {},
          { defaultValue: 'Spoken replies are unavailable on this server — transcript only.' },
        ),
      )
    }
  }

  const startCall = async () => {
    if (!agentId) return
    setBusy(true)
    setError(null)
    try {
      const res = await http.post('/api/calls', {
        voice_agent_id: agentId,
        language,
        mode,
      })
      const payload = unwrapSingle<{ id: string; greeting: string }>(res)
      if (!payload) throw new Error('no call')
      setCallId(payload.id)
      void track({
        name: 'call.simulated',
        properties: { call_id: payload.id, agent_id: agentId, language, mode },
      })
      setOutcome(null)
      setActions([])
      setDetectedLanguage(language)
      setTranscript([{ id: nextEntryId('agent'), role: 'agent', text: payload.greeting, language }])
      if (speakReplies) await speak(payload.greeting, language)
    } catch (_e) {
      setError(t('simulator.startError', {}, { defaultValue: 'Could not start the call.' }))
    } finally {
      setBusy(false)
    }
  }

  const sendUtterance = async () => {
    const text = utterance.trim()
    if (!text || !callId) return
    setBusy(true)
    setError(null)
    setUtterance('')
    setTranscript((prev) => [
      ...prev,
      { id: nextEntryId('caller'), role: 'caller', text, language: null },
    ])
    try {
      const res = await http.post('/api/calls/' + callId + '/utterance', { text })
      const payload = unwrapSingle<UtteranceResponse>(res)
      if (!payload) throw new Error('no reply')
      setDetectedLanguage(payload.detected_language)
      setEngine(payload.engine)
      setTranscript((prev) => [
        ...prev,
        {
          id: nextEntryId('agent'),
          role: 'agent',
          text: payload.reply,
          language: payload.reply_language,
        },
      ])
      if (payload.actions.length > 0) {
        const mapped = payload.actions.map((a) => ({
          id: a.id || nextEntryId('action'),
          tool: a.tool,
          summary: summarizeAction(a.tool, a.result),
        }))
        setActions((prev) => [...prev, ...mapped])
      }
      if (speakReplies) await speak(payload.reply, payload.reply_language)
    } catch (_e) {
      setError(t('simulator.turnError', {}, { defaultValue: 'The agent turn failed — try again.' }))
    } finally {
      setBusy(false)
    }
  }

  const endCall = async () => {
    if (!callId) return
    setBusy(true)
    try {
      const res = await http.put('/api/calls/' + callId + '/end', {})
      const payload = unwrapSingle<{ outcome: string }>(res)
      setOutcome(payload?.outcome ?? 'info')
    } catch (_e) {
      setError(t('simulator.endError', {}, { defaultValue: 'Could not end the call.' }))
    } finally {
      setBusy(false)
    }
  }

  const inputClass = cm.cn(
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.bgColor('surface-bright'),
    cm.cornerRadius('lg'),
    cm.borderWidth(),
    cm.borderColor('outline-variant', undefined, 70),
    cm.textColor('on-surface'),
    cm.when({ on: 'focus' }).borderColor('primary'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 10),
    cm.outline('none'),
    cm.transition('colors'),
  )

  const fieldLabelClass = cm.cn(
    cm.textSize('xs'),
    cm.fontWeight('semibold'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('wider'),
    cm.textColor('on-surface-variant'),
  )

  return (
    <div className={cm.cn(cm.maxW('6xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      {/* Header — sandbox-ready chip + serif headline */}
      <div
        className={cm.cn(
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.sp('pb', 6),
        )}
      >
        <p
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
            cm.textSize('xs'),
          )}
        >
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('success', undefined, 30),
              cm.bgColor('success', 10),
              cm.textColor('success'),
            )}
          >
            <span
              className={cm.cn(
                cm.h(1.5),
                cm.w(1.5),
                cm.animation('pulse'),
                cm.cornerRadius('full'),
                cm.bgColor('success'),
              )}
              aria-hidden="true"
            />
            {t('simulator.sandboxReady', {}, { defaultValue: 'Sandbox engine ready' })}
          </span>
        </p>
        <h1
          className={cm.cn(
            'sb-serif',
            cm.sp('mt', 2),
            cm.textSize('3xl'),
            cm.fontWeight('normal'),
            cm.letterSpacing('tight'),
            cm.textColor('primary'),
          )}
          data-mol-id="simulator-heading"
        >
          {t('simulator.heading', {}, { defaultValue: 'Call Simulator' })}
        </h1>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'simulator.subheading',
            {},
            {
              defaultValue:
                'Type what a caller would say. The agent detects the language, calls its tools, and books rooms live.',
            },
          )}
        </p>
      </div>

      {error ? (
        <p
          data-mol-id="simulator-error"
          className={cm.cn(
            cm.sp('mt', 4),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.cornerRadius('lg'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          {error}
        </p>
      ) : null}

      <div
        className={cm.cn(
          cm.sp('mt', 6),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(6),
          cm.alignItems('start'),
        )}
      >
        {/* Configuration — the design's acoustic & persona engine card */}
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 60),
            cm.bgColor('surface-container-lowest'),
            'sb-card-shadow',
            cm.when({ from: 'lg' }).columnSpan(5),
          )}
          aria-label={t('simulator.phonePanelLabel', {}, { defaultValue: 'Phone panel' })}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.sp('pb', 4),
            )}
          >
            <h2
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.textSize('lg'),
                'sb-serif',
                cm.fontWeight('medium'),
                cm.textColor('primary'),
              )}
            >
              <span
                className={cm.cn(
                  'sb-icon',
                  cm.display('flex'),
                  cm.h(5),
                  cm.w(5),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('secondary'),
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined">tune</span>
              </span>
              {t('simulator.configTitle', {}, { defaultValue: 'Line configuration' })}
            </h2>
            {selectedAgent ? (
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {selectedAgent.phone_number}
              </span>
            ) : null}
          </div>
          <div className={cm.cn(cm.sp('mt', 4), cm.flex({ direction: 'col', gap: 'md' }))}>
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              <span className={fieldLabelClass}>
                {t('simulator.agent', {}, { defaultValue: 'Voice agent' })}
              </span>
              <select
                value={agentId}
                onChange={(e) => {
                  setAgentId(e.target.value)
                  const next = agents.find((a) => a.id === e.target.value)
                  setLanguage(asStringArray(next?.languages ?? ['en'])[0] ?? 'en')
                }}
                disabled={callId !== null}
                data-mol-id="simulator-agent-select"
                className={inputClass}
              >
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.phone_number})
                  </option>
                ))}
              </select>
            </label>

            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              <span className={fieldLabelClass}>
                {t('simulator.callerLanguage', {}, { defaultValue: 'Caller speaks' })}
              </span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                disabled={callId !== null}
                data-mol-id="simulator-language-select"
                className={inputClass}
              >
                {agentLanguages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </label>

            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              <span className={fieldLabelClass}>
                {t('simulator.engine', {}, { defaultValue: 'Conversation engine' })}
              </span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value === 'llm' ? 'llm' : 'scripted')}
                disabled={callId !== null}
                data-mol-id="simulator-mode-select"
                className={inputClass}
              >
                <option value="scripted">
                  {t(
                    'simulator.modeScripted',
                    {},
                    { defaultValue: 'Scripted demo (deterministic, no AI key needed)' },
                  )}
                </option>
                <option value="llm">
                  {t(
                    'simulator.modeLlm',
                    {},
                    { defaultValue: 'AI agent (falls back to scripted without a key)' },
                  )}
                </option>
              </select>
            </label>

            {/* Shared accessible switch: role=switch + aria-checked carry the
                on/off state, the 40px hit-area is built in. */}
            <Switch
              checked={speakReplies}
              disabled={callId !== null}
              data-mol-id="simulator-speak-toggle"
              label={t('simulator.speakReplies', {}, { defaultValue: 'Speak replies aloud' })}
              aria-label={t('simulator.speakReplies', {}, { defaultValue: 'Speak replies aloud' })}
              onChange={(e) => setSpeakReplies((e.target as HTMLInputElement).checked)}
              className={cm.w('fit')}
            />

            {callId === null ? (
              <button
                type="button"
                disabled={busy || agentId === ''}
                data-mol-id="simulator-start"
                onClick={() => void startCall()}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.w('full'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.when({ on: 'hover' }).bgColor('primary-container'),
                  cm.transition('colors'),
                  'sb-card-shadow',
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                <span
                  className={cm.cn(
                    'sb-icon',
                    cm.display('flex'),
                    cm.h(4),
                    cm.w(4),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">phone_in_talk</span>
                </span>
                <span>
                  {busy
                    ? t('simulator.dialingEllipsis', {}, { defaultValue: 'Dialing…' })
                    : t('simulator.startCall', {}, { defaultValue: 'Start the call' })}
                </span>
              </button>
            ) : (
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
                {/* Live line strip — the design's dark telephony deck */}
                <div
                  data-mol-id="simulator-call-state"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary-container'),
                    cm.textColor('on-primary-container'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.fontWeight('semibold'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.h(2),
                        cm.w(2),
                        cm.animation('pulse'),
                        cm.cornerRadius('full'),
                        cm.bgColor('success'),
                      )}
                      aria-hidden="true"
                    />
                    {t('simulator.callInProgress', {}, { defaultValue: 'Line open' })}
                  </span>
                  {detectedLanguage ? <span aria-hidden="true">·</span> : null}
                  {detectedLanguage
                    ? t(
                        'simulator.detectedAs',
                        { lang: detectedLanguage },
                        { defaultValue: 'caller detected: {{lang}}' },
                      )
                    : ''}
                  {engine ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}>
                        {engine}
                      </span>
                    </>
                  ) : null}
                </div>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
                  <button
                    type="button"
                    disabled={busy}
                    data-mol-id="simulator-end-call"
                    onClick={() => void endCall()}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('error', undefined, 40),
                      cm.textColor('error'),
                      cm.when({ on: 'hover' }).bgColor('error', 10),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                  >
                    {t('simulator.endCall', {}, { defaultValue: 'End call' })}
                  </button>
                  {outcome ? (
                    <>
                      <span
                        data-mol-id="simulator-outcome"
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.cornerRadius('full'),
                          cm.borderWidth(),
                          cm.borderColor('secondary', undefined, 30),
                          cm.bgColor('secondary', 10),
                          cm.textColor('secondary'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                        )}
                      >
                        {outcome}
                      </span>
                      <Link
                        to={'/calls/' + callId}
                        data-mol-id="simulator-view-detail"
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                        )}
                      >
                        {t(
                          'simulator.viewCallDetail',
                          {},
                          { defaultValue: 'Open the call record' },
                        )}
                      </Link>
                    </>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Transcript + actions — the design's live turn-by-turn feed */}
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 60),
            cm.bgColor('surface-container-lowest'),
            'sb-card-shadow',
            cm.when({ from: 'lg' }).columnSpan(7),
          )}
          aria-label={t('simulator.transcriptLabel', {}, { defaultValue: 'Call transcript' })}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.sp('pb', 4),
            )}
          >
            <h2
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.textSize('lg'),
                'sb-serif',
                cm.fontWeight('medium'),
                cm.textColor('primary'),
              )}
            >
              <span
                className={cm.cn(
                  'sb-icon',
                  cm.display('flex'),
                  cm.h(5),
                  cm.w(5),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('secondary'),
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined">record_voice_over</span>
              </span>
              {t('simulator.transcriptTitle', {}, { defaultValue: 'Live transcript' })}
            </h2>
            {/* Decorative dual-stem waveform */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.h(6),
                cm.alignItems('center'),
              )}
              aria-hidden="true"
            >
              {WAVE_HEIGHTS.map((h, i) => (
                <span
                  key={i}
                  className={cm.cn(
                    cm.w(1),
                    cm.cornerRadius('full'),
                    i % 3 === 2 ? cm.bgColor('outline-variant') : cm.bgColor('secondary'),
                    h(),
                    WAVE_VARIANTS[i % WAVE_VARIANTS.length],
                  )}
                />
              ))}
            </div>
          </div>
          <div
            ref={transcriptRef}
            data-mol-id="simulator-transcript"
            className={cm.cn(
              cm.sp('mt', 4),
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.maxH(80),
              cm.overflow('auto', 'y'),
            )}
          >
            {transcript.length === 0 ? (
              <p
                data-mol-id="simulator-idle"
                className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
              >
                {t(
                  'simulator.idleHint',
                  {},
                  {
                    defaultValue:
                      'Start the call, then type the caller\u2019s first words — any of the agent\u2019s languages works.',
                  },
                )}
              </p>
            ) : (
              transcript.map((entry) => (
                <p
                  key={entry.id}
                  data-mol-id={'simulator-entry-' + entry.role}
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.maxW({ percent: 90 }),
                    entry.role === 'caller'
                      ? cm.cn(
                          cm.borderColor('outline-variant'),
                          cm.bgColor('surface-container-lowest'),
                          'sb-card-shadow',
                          cm.alignSelf('end'),
                        )
                      : cm.cn(
                          cm.borderColor('outline-variant', undefined, 60),
                          cm.bgColor('surface-container-low'),
                          cm.alignSelf('start'),
                        ),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.textColor('on-surface-variant'),
                      cm.display('block'),
                    )}
                  >
                    {t('callRole.' + entry.role, {}, { defaultValue: entry.role })}
                    {entry.language ? ' · ' + entry.language : ''}
                  </span>
                  {entry.text}
                </p>
              ))
            )}
          </div>

          {/* Utterance composer */}
          <div className={cm.cn(cm.sp('mt', 4), cm.flex({ gap: 'sm' }))}>
            <label className={cm.srOnly} htmlFor="utterance">
              {t('simulator.utteranceLabel', {}, { defaultValue: 'Caller utterance' })}
            </label>
            <input
              id="utterance"
              type="text"
              value={utterance}
              onChange={(e) => setUtterance(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !busy) void sendUtterance()
              }}
              disabled={callId === null || outcome !== null || busy}
              placeholder={t(
                'simulator.utterancePlaceholder',
                {},
                { defaultValue: 'What the caller says next…' },
              )}
              data-mol-id="simulator-utterance"
              className={cm.cn(inputClass, cm.flexFactor(1))}
            />
            <button
              type="button"
              disabled={callId === null || outcome !== null || busy || utterance.trim() === ''}
              data-mol-id="simulator-send"
              onClick={() => void sendUtterance()}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.cornerRadius('lg'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-container'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {t('simulator.send', {}, { defaultValue: 'Send' })}
            </button>
          </div>

          {/* Live tool-call ledger — the design's latched directives rail */}
          {actions.length > 0 ? (
            <div className={cm.sp('mt', 4)}>
              <p
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span
                  className={cm.cn(
                    'sb-icon',
                    cm.display('flex'),
                    cm.h(4),
                    cm.w(4),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textColor('secondary'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">terminal</span>
                </span>
                {t('simulator.agentActions', {}, { defaultValue: 'Agent actions this call' })}
              </p>
              <ul
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.flex({ direction: 'col', gap: 'xs' }),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('secondary', undefined, 30),
                  cm.bgColor('surface-container'),
                  cm.sp('p', 2),
                )}
              >
                {actions.map((a) => (
                  <li
                    key={a.id}
                    data-mol-id={'simulator-action-' + a.tool}
                    className={cm.cn(
                      cm.sp('p', 2),
                      cm.textSize('xs'),
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 50),
                      cm.bgColor('surface-container-lowest'),
                      cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.fontWeight('bold'),
                        cm.textColor('secondary'),
                      )}
                    >
                      {a.tool}
                    </span>
                    <span
                      className={cm.cn(cm.fontFamily('mono'), cm.textColor('on-surface-variant'))}
                    >
                      {a.summary}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  )
}
