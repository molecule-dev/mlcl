import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatDuration, formatTime, languageLabel } from '../lib/format.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface CallDetailPayload {
  id: string
  voice_agent_name: string | null
  direction: string
  detected_language: string | null
  started_at: string
  ended_at: string | null
  duration_seconds: number
  outcome: string | null
  summary: string | null
  mode: string
  messages: MessageRow[]
  actions: ActionRow[]
}

interface MessageRow {
  id: string
  role: 'caller' | 'agent' | 'system'
  text: string
  language: string | null
}

interface ActionRow {
  id: string
  tool: string
  arguments: string | { [key: string]: unknown } | null
  result: string | { [key: string]: unknown } | null
}

function prettyAction(value: string | { [key: string]: unknown } | null): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'string') {
    try {
      return JSON.stringify(JSON.parse(value))
    } catch (_error) {
      return value
    }
  }
  return JSON.stringify(value)
}

/** Turn avatar — ink roundel for the concierge, gold for the caller. */
function TurnAvatar({ role, initial }: { role: string; initial: string }) {
  const cm = getClassMap()
  return (
    <span
      aria-hidden="true"
      className={
        cm.cn(
          cm.display('flex'),
          cm.h(7),
          cm.w(7),
          cm.flexShrink(0),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.cornerRadius('full'),
          cm.textSize('xs'),
          cm.fontWeight('bold'),
        ) +
        ' ' +
        (role === 'caller'
          ? cm.cn(cm.bgColor('secondary'), cm.textColor('on-secondary'))
          : cm.cn(cm.bgColor('primary'), cm.textColor('on-primary')))
      }
    >
      {initial}
    </span>
  )
}

export function CallDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [call, setCall] = useState<CallDetailPayload | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!id) return
    ;(async () => {
      try {
        const res = await http.get('/api/calls/' + id)
        if (cancelled) return
        setCall(unwrapSingle<CallDetailPayload>(res))
      } catch (_e) {
        if (!cancelled) {
          setError(t('calls.loadError', {}, { defaultValue: 'Failed to load call.' }))
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  if (error) {
    return (
      <p
        data-mol-id="call-detail-error"
        className={cm.cn(
          cm.sp('mx', 6),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.cornerRadius('lg'),
          cm.bgColor('error', 10),
          cm.textColor('error'),
          cm.borderWidth(),
          cm.borderColor('error', undefined, 30),
          cm.display('inline-block'),
        )}
      >
        {error}
      </p>
    )
  }

  if (!call) {
    return (
      <p
        data-mol-id="call-detail-loading"
        className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}
      >
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </p>
    )
  }

  const outcome = call.outcome ?? t('callOutcome.inProgress', {}, { defaultValue: 'in progress' })

  // The design's telemetry bento bar — one metric card per ledger fact.
  const facts: Array<{ label: string; value: string; icon: string }> = [
    {
      label: t('callDetail.agent', {}, { defaultValue: 'Agent' }),
      value: call.voice_agent_name ?? '—',
      icon: 'smart_toy',
    },
    {
      label: t('callDetail.detectedLanguage', {}, { defaultValue: 'Detected language' }),
      value: languageLabel(call.detected_language),
      icon: 'record_voice_over',
    },
    {
      label: t('callDetail.duration', {}, { defaultValue: 'Duration' }),
      value: formatDuration(call.duration_seconds),
      icon: 'schedule',
    },
    {
      label: t('callDetail.outcome', {}, { defaultValue: 'Outcome' }),
      value: outcome,
      icon: 'check_circle',
    },
    {
      label: t('callDetail.engine', {}, { defaultValue: 'Engine' }),
      value: call.mode,
      icon: 'lan',
    },
  ]

  return (
    <div className={cm.cn(cm.maxW('6xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      {/* Audit context bar — breadcrumb trail + serif title + status chip */}
      <div
        className={cm.cn(
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.sp('pb', 6),
        )}
      >
        <Link
          to="/calls"
          data-mol-id="call-detail-back"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
            cm.sp('my', -2),
            cm.display('inline-flex'),
            cm.sp('py', 2),
          )}
        >
          <span
            className={cm.cn(
              'sb-icon',
              cm.display('flex'),
              cm.h(3.5),
              cm.w(3.5),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            aria-hidden="true"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </span>
          {t('calls.heading', {}, { defaultValue: 'Calls' })}
        </Link>
        <div
          className={cm.cn(cm.sp('mt', 2), cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }))}
        >
          <h1
            className={cm.cn(
              'sb-serif',
              cm.textSize('3xl'),
              cm.fontWeight('normal'),
              cm.letterSpacing('tight'),
              cm.textColor('primary'),
            )}
            data-mol-id="call-detail-heading"
          >
            {t(
              'callDetail.heading',
              { agent: call.voice_agent_name ?? '' },
              { defaultValue: 'Call with {{agent}}' },
            )}
          </h1>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('secondary', undefined, 30),
              cm.bgColor('secondary', 10),
              cm.textColor('secondary'),
            )}
          >
            <span
              className={cm.cn(
                cm.h(1.5),
                cm.w(1.5),
                cm.cornerRadius('full'),
                cm.bgColor('secondary'),
              )}
              aria-hidden="true"
            />
            {outcome === 'in progress'
              ? t('callDetail.chipLive', {}, { defaultValue: 'Line open' })
              : t('callDetail.chipResolved', {}, { defaultValue: 'Audit complete' })}
          </span>
        </div>
        <p
          className={cm.cn(
            cm.sp('mt', 2),
            cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
            cm.textSize('sm'),
            cm.fontFamily('mono'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span>{formatTime(call.started_at)}</span>
          <span aria-hidden="true">·</span>
          <span>{languageLabel(call.detected_language)}</span>
          <span aria-hidden="true">·</span>
          <span>
            {t(
              'callDetail.sessionMeta',
              { mode: call.mode },
              { defaultValue: 'Session: {{mode}}' },
            )}
          </span>
        </p>
      </div>

      {/* Telemetry bento strip — the five ledger facts as metric cards */}
      <dl
        className={cm.cn(
          cm.sp('mt', 6),
          cm.display('grid'),
          cm.gridColumns(2),
          cm.when({ from: 'sm' }).gridColumns(3),
          cm.when({ from: 'lg' }).gridColumns(5),
          cm.gap(4),
        )}
      >
        {facts.map((fact) => (
          <div
            key={fact.label}
            className={cm.cn(
              'sb-card-shadow',
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 60),
              cm.bgColor('surface-container-lowest'),
              cm.sp('p', 4),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 'xs' }),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <dt>{fact.label}</dt>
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
                <span className="material-symbols-outlined">{fact.icon}</span>
              </span>
            </div>
            <dd
              data-mol-id={'call-detail-fact-' + fact.label.toLowerCase().replace(/[^a-z]+/g, '-')}
              className={cm.cn(cm.sp('mt', 2), cm.fontWeight('semibold'), cm.textColor('primary'))}
            >
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>

      {call.summary ? (
        <div
          data-mol-id="call-detail-summary"
          className={cm.cn(
            cm.sp('mt', 4),
            cm.sp('p', 4),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 50),
            cm.bgColor('surface-bright'),
          )}
        >
          <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('primary'))}>
            {t('calls.summaryLabel', {}, { defaultValue: 'Summary:' })}
          </span>{' '}
          {call.summary}
        </div>
      ) : null}

      <div
        className={cm.cn(
          cm.sp('mt', 6),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(6),
        )}
      >
        {/* Transcript — the design's synchronized dual-channel feed */}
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
          aria-label={t('callDetail.transcriptLabel', {}, { defaultValue: 'Transcript' })}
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
                <span className="material-symbols-outlined">forum</span>
              </span>
              {t('callDetail.transcript', {}, { defaultValue: 'Transcript' })}
            </h2>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span
                className={cm.cn(
                  cm.h(1.5),
                  cm.w(1.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('success'),
                )}
                aria-hidden="true"
              />
              {t('callDetail.diarization', {}, { defaultValue: 'Diarized' })}
            </span>
          </div>
          <ul className={cm.cn(cm.sp('mt', 4), cm.flex({ direction: 'col', gap: 'md' }))}>
            {call.messages.length === 0 ? (
              <li className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t('callDetail.noMessages', {}, { defaultValue: 'No messages on this call.' })}
              </li>
            ) : (
              call.messages.map((m) => (
                <li
                  key={m.id}
                  data-mol-id={'call-message-' + m.id}
                  className={cm.cn(
                    cm.flex({ align: 'start', gap: 'sm' }),
                    m.role === 'caller' ? cm.flexDirection('row-reverse') : '',
                  )}
                >
                  <TurnAvatar
                    role={m.role}
                    initial={
                      m.role === 'caller'
                        ? t('callRole.caller', {}, { defaultValue: 'caller' })
                            .charAt(0)
                            .toUpperCase()
                        : 'S'
                    }
                  />
                  <div
                    className={cm.cn(
                      cm.sp('p', 3),
                      cm.maxW({ percent: 85 }),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      m.role === 'caller'
                        ? cm.cn(
                            cm.borderColor('outline-variant'),
                            cm.bgColor('surface-container-lowest'),
                            'sb-card-shadow',
                          )
                        : cm.cn(
                            cm.borderColor('outline-variant', undefined, 60),
                            cm.bgColor('surface-container-low'),
                          ),
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('callRole.' + m.role, {}, { defaultValue: m.role })}
                      {m.language ? ' · ' + m.language : ''}
                    </p>
                    <p
                      className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.lineHeight('relaxed'))}
                    >
                      {m.text}
                    </p>
                  </div>
                </li>
              ))
            )}
          </ul>
        </section>

        {/* Tool-call ledger — the design's PMS execution rail */}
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
          aria-label={t('callDetail.timelineLabel', {}, { defaultValue: 'Agent tool timeline' })}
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
                <span className="material-symbols-outlined">account_tree</span>
              </span>
              {t('callDetail.timeline', {}, { defaultValue: 'Agent actions' })}
            </h2>
            {call.actions.length > 0 ? (
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('default'),
                  cm.bgColor('tertiary-fixed'),
                  cm.textColor('on-tertiary-fixed'),
                )}
              >
                {t(
                  'callDetail.actionsDone',
                  { count: call.actions.length },
                  { defaultValue: '{{count}} dispatched' },
                )}
              </span>
            ) : null}
          </div>
          <ul className={cm.cn(cm.sp('mt', 4), cm.flex({ direction: 'col', gap: 'sm' }))}>
            {call.actions.length === 0 ? (
              <li className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'callDetail.noActions',
                  {},
                  { defaultValue: 'The agent did not call any tools on this call.' },
                )}
              </li>
            ) : (
              call.actions.map((a) => (
                <li
                  key={a.id}
                  data-mol-id={'call-action-' + a.tool}
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 50),
                    cm.bgColor('surface-container-low', 70),
                    cm.when({ on: 'hover' }).borderColor('outline'),
                    cm.transition('colors'),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.fontFamily('mono'),
                      cm.textColor('primary'),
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
                      <span className="material-symbols-outlined">build</span>
                    </span>
                    {a.tool}
                  </p>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.textSize('xs'),
                      cm.wordBreak('words'),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span className={cm.fontWeight('bold')}>
                      {t('callDetail.arguments', {}, { defaultValue: 'args' })}:{' '}
                    </span>
                    {prettyAction(a.arguments)}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.wordBreak('words'),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span className={cm.fontWeight('bold')}>
                      {t('callDetail.result', {}, { defaultValue: 'result' })}:{' '}
                    </span>
                    {prettyAction(a.result)}
                  </p>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  )
}
