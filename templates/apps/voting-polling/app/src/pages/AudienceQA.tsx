import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import type { RealtimeConnection } from '@molecule/app-realtime'
import { getClassMap } from '@molecule/app-ui'

import { PollStatusPill } from '../components/PollStatusPill.js'
import { QuorumKpiCard } from '../components/QuorumKpiCard.js'
import { getRealtimeConnection } from '../lib/realtime.js'

interface QuestionRowData {
  id: string
  poll_id: string
  body: string
  asker_initial?: string | null
  status: 'pending' | 'promoted' | 'answered' | 'hidden'
  asked_at?: string
  vote_count?: number
}

const STATE_TINT: Record<string, { bg: string; fg: string; label: string }> = {
  promoted: {
    bg: 'color-mix(in srgb, var(--mol-color-info) 18%, transparent)',
    fg: 'var(--mol-color-info)',
    label: 'On stage',
  },
  pending: {
    bg: 'color-mix(in srgb, var(--mol-color-warning) 15%, transparent)',
    fg: 'var(--mol-color-warning)',
    label: 'Queued',
  },
  answered: {
    bg: 'color-mix(in srgb, var(--color-on-surface-variant) 15%, transparent)',
    fg: 'var(--color-on-surface-variant)',
    label: 'Answered',
  },
  hidden: {
    bg: 'color-mix(in srgb, var(--mol-color-error) 12%, transparent)',
    fg: 'var(--mol-color-error)',
    label: 'Hidden',
  },
}

function timeAgo(iso?: string, now = Date.now()): string {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return ''
  const sec = Math.max(0, Math.round((now - t) / 1000))
  if (sec < 60) return `${sec}s ago`
  const m = Math.round(sec / 60)
  if (m < 60) return `${m}m ago`
  return `${Math.round(m / 60)}h ago`
}

export function AudienceQA() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [questions, setQuestions] = useState<QuestionRowData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [askText, setAskText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!id) return
    try {
      const res = await http.get<QuestionRowData[]>(`/api/audience_questions/poll/${id}`)
      const list = (res.data as QuestionRowData[]) ?? []
      setQuestions(Array.isArray(list) ? list : [])
      setError(null)
    } catch (err) {
      setError((err as Error).message ?? 'Failed to load Q&A')
    } finally {
      setLoading(false)
    }
  }, [http, id])

  useEffect(() => {
    void refresh()
    const handle = window.setInterval(() => void refresh(), 20000)
    return () => window.clearInterval(handle)
  }, [refresh])

  // Live poll — the API broadcasts vote/poll/question events to the owner-guarded
  // `poll:<id>` room (handlers/{polls,votes,audience_questions}.ts). Join it and
  // refresh on each event so audience questions update instantly instead of only on
  // the slow fallback poll above. Room + event names MUST match the server exactly.
  // The room is owner-guarded, so the socket carries the auth token (lib/realtime.ts).
  useEffect(() => {
    if (!id) return
    const room = `poll:${id}`
    const events = [
      'vote:cast',
      'poll:published',
      'poll:closed',
      'question:asked',
      'question:status',
    ]
    let active = true
    let connection: RealtimeConnection | null = null
    const onEvent = () => {
      void refresh()
    }
    getRealtimeConnection()
      .then((conn) => {
        if (!active) return
        connection = conn
        for (const e of events) conn.on(e, onEvent)
        return conn.joinRoom(room)
      })
      .catch(() => {
        // Socket unavailable — the fallback poll keeps questions fresh.
      })
    return () => {
      active = false
      if (connection) {
        for (const e of events) connection.off(e, onEvent)
        connection.leaveRoom(room).catch(() => {})
      }
    }
  }, [id, refresh])

  const onStage = useMemo(() => questions.find((q) => q.status === 'promoted') ?? null, [questions])
  const queued = useMemo(() => questions.filter((q) => q.status === 'pending'), [questions])
  const answered = useMemo(() => questions.filter((q) => q.status === 'answered'), [questions])

  async function ask(e: React.FormEvent) {
    e.preventDefault()
    if (!id || submitting || !askText.trim()) return
    setSubmitting(true)
    try {
      await http.post('/api/audience_questions', { poll_id: id, body: askText.trim() })
      track({ name: 'question.asked', properties: { pollId: id } })
      setAskText('')
      await refresh()
    } catch (err) {
      setError(
        (err as { response?: { data?: { error?: string } } }).response?.data?.error ??
          (err as Error).message,
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function vote(q: QuestionRowData) {
    setBusy(q.id)
    try {
      const res = await http.post<{ vote_count?: number }>(
        `/api/audience_questions/${q.id}/vote`,
        {},
      )
      const count = (res.data as { vote_count?: number })?.vote_count
      if (typeof count === 'number') {
        setQuestions((prev) => prev.map((x) => (x.id === q.id ? { ...x, vote_count: count } : x)))
      }
    } finally {
      setBusy(null)
    }
  }

  async function changeStatus(q: QuestionRowData, status: QuestionRowData['status']) {
    setBusy(q.id)
    try {
      await http.put(`/api/audience_questions/${q.id}/status`, { status })
      track({ name: `question.${status}`, properties: { pollId: id, questionId: q.id } })
      await refresh()
    } catch (err) {
      setError(
        (err as { response?: { data?: { error?: string } } }).response?.data?.error ??
          (err as Error).message,
      )
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
      <div className={cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <Link
              to="/dashboard"
              className={cm.cn(
                cm.textSize('xs'),
                cm.display('inline-flex'),
                cm.minH({ px: 40 }),
                cm.alignItems('center'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
              )}
            >
              ← {t('nav.dashboard', {}, { defaultValue: 'Dashboard' })}
            </Link>
            <span className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('xs'))}>/</span>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontFamily('mono'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('audienceQa.pollId', { id: id ?? '' }, { defaultValue: 'qa · {{id}}' })}
            </span>
          </div>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('audienceQa.heading', {}, { defaultValue: 'Audience Q&A' })}
          </h1>
          <div
            className={cm.cn(cm.sp('mt', 3), cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}
          >
            <PollStatusPill status="live" emphasis />
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'audienceQa.metaLine',
                { count: questions.length },
                { defaultValue: '{{count}} questions submitted' },
              )}
            </span>
          </div>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
            cm.bgColor('error', 5),
            cm.textColor('error'),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
          )}
          data-test="qa-error"
        >
          {error}
        </div>
      ) : null}

      <div className={cm.grid({ cols: 4, gap: 'md' })}>
        <QuorumKpiCard
          icon="forum"
          tone="primary"
          label={t('audienceQa.kpi.questions', {}, { defaultValue: 'Questions' })}
          value={String(questions.length)}
        />
        <QuorumKpiCard
          icon="thumb_up"
          tone="accent"
          label={t('audienceQa.kpi.upvotes', {}, { defaultValue: 'Upvotes' })}
          value={String(questions.reduce((acc, q) => acc + (q.vote_count ?? 0), 0))}
        />
        <QuorumKpiCard
          icon="visibility"
          tone="warning"
          label={t('status.queued', {}, { defaultValue: 'Queued' })}
          value={String(queued.length)}
        />
        <QuorumKpiCard
          icon="check"
          tone="navy"
          label={t('audienceQa.kpi.answered', {}, { defaultValue: 'Answered' })}
          value={String(answered.length)}
        />
      </div>

      <form
        onSubmit={ask}
        className={cm.cn(
          cm.sp('p', 5),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.stack(3),
        )}
        data-test="qa-ask-form"
      >
        <label
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('audienceQa.askLabel', {}, { defaultValue: 'Ask a question' })}
        </label>
        <textarea
          value={askText}
          onChange={(e) => setAskText(e.target.value)}
          rows={3}
          aria-label={t('audienceQa.askAria', {}, { defaultValue: 'Question text' })}
          placeholder={t(
            'audienceQa.askPlaceholder',
            {},
            { defaultValue: 'What would you like the speaker to address?' },
          )}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-lowest'),
            cm.textColor('on-surface'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary', 20),
            cm.outline('none'),
          )}
          data-test="qa-ask-text"
        />
        <div className={cm.flex({ align: 'center', justify: 'end', gap: 'sm' })}>
          <button
            type="submit"
            disabled={submitting || !askText.trim() || !id}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('lg'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
            data-test="qa-ask-submit"
          >
            {submitting
              ? t('common.postingEllipsis', {}, { defaultValue: 'Posting…' })
              : t('audienceQa.ask', {}, { defaultValue: 'Post question' })}
          </button>
        </div>
      </form>

      {onStage ? (
        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.cornerRadius({ rem: 2 }),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.shadow('md'),
            cm.shadowColor('primary', 20),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.textColor('on-primary'),
          )}
          data-test="qa-on-stage"
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -20),
              cm.offset('bottom', -20),
              cm.h(72),
              cm.w(72),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
          />
          <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-primary', 70),
              )}
            >
              {t('audienceQa.onStageEyebrow', {}, { defaultValue: 'On stage now' })}
            </p>
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('2xl'),
                cm.when({ from: 'md' }).textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.lineHeight('snug'),
                cm.letterSpacing('tight'),
              )}
            >
              “{onStage.body}”
            </p>
            <div
              className={cm.cn(
                cm.sp('mt', 6),
                cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
              )}
            >
              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                <span
                  className={cm.cn(
                    cm.display('grid'),
                    cm.h(9),
                    cm.w(9),
                    cm.placeItems('center'),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 20),
                    cm.textColor('on-primary'),
                    cm.fontWeight('bold'),
                  )}
                >
                  {onStage.asker_initial ?? 'A'}
                </span>
                <span className={cm.fontWeight('semibold')}>
                  {onStage.asker_initial ?? 'Anonymous'}
                </span>
                <span aria-hidden="true" className={cm.opacity(50)}>
                  ·
                </span>
                <span className={cm.cn(cm.textSize('xs'), cm.opacity(80))}>
                  {timeAgo(onStage.asked_at)}
                </span>
              </div>
              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                <span
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 15),
                    cm.backdropBlur('md'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1.5),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
                    aria-hidden="true"
                  >
                    thumb_up
                  </span>
                  <span className={cm.cn(cm.fontFamily('mono'), cm.tabularNumbers)}>
                    {onStage.vote_count ?? 0}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void changeStatus(onStage, 'answered')}
                  disabled={busy === onStage.id}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface', 95),
                    cm.textColor('primary'),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.when({ on: 'hover' }).bgColor('surface'),
                    cm.when({ on: 'disabled' }).opacity(50),
                    cm.transition('colors'),
                  )}
                  data-test="qa-mark-answered"
                >
                  {t('audienceQa.markAnswered', {}, { defaultValue: 'Mark answered' })}
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {loading ? (
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          data-test="qa-loading"
        >
          {t('audienceQa.loading', {}, { defaultValue: 'Loading questions…' })}
        </p>
      ) : (
        <div
          className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'lg' }).gridColumns(2))}
        >
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('sm'),
            )}
            data-test="qa-queue"
          >
            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}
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
                  {t('audienceQa.queueEyebrow', {}, { defaultValue: 'Queue' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                    cm.sp('mt', 1),
                  )}
                >
                  {t('status.upNext', {}, { defaultValue: 'Up next' })}
                </h2>
              </div>
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.bgColor('warning', 15),
                  cm.textColor('warning'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {queued.length} {t('audienceQa.queued', {}, { defaultValue: 'queued' })}
              </span>
            </div>
            {queued.length === 0 ? (
              <p
                className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                data-test="qa-queue-empty"
              >
                {t('audienceQa.noPending', {}, { defaultValue: 'No pending questions yet.' })}
              </p>
            ) : (
              <ul className={cm.stack(3)}>
                {queued.map((q) => (
                  <Row
                    key={q.id}
                    q={q}
                    busy={busy === q.id}
                    onVote={() => void vote(q)}
                    onPromote={() => void changeStatus(q, 'promoted')}
                    onAnswer={() => void changeStatus(q, 'answered')}
                    onHide={() => void changeStatus(q, 'hidden')}
                  />
                ))}
              </ul>
            )}
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('sm'),
            )}
            data-test="qa-answered"
          >
            <div className={cm.sp('mb', 4)}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('audienceQa.answeredEyebrow', {}, { defaultValue: 'Answered' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.sp('mt', 1),
                )}
              >
                {t('audienceQa.answeredHeading', {}, { defaultValue: 'Already addressed' })}
              </h2>
            </div>
            {answered.length === 0 ? (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t('audienceQa.noAnswered', {}, { defaultValue: 'No answered questions yet.' })}
              </p>
            ) : (
              <ul className={cm.stack(3)}>
                {answered.map((q) => (
                  <Row key={q.id} q={q} busy={busy === q.id} onVote={() => void vote(q)} />
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

function Row({
  q,
  busy,
  onVote,
  onPromote,
  onAnswer,
  onHide,
}: {
  q: QuestionRowData
  busy: boolean
  onVote: () => void
  onPromote?: () => void
  onAnswer?: () => void
  onHide?: () => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tint = STATE_TINT[q.status] ?? STATE_TINT.pending
  return (
    <li
      className={cm.cn(
        cm.sp('p', 4),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.transition('colors'),
      )}
      data-test={`qa-row-${q.id}`}
    >
      <div className={cm.flex({ align: 'start', gap: 'sm' })}>
        <span
          className={cm.cn(
            cm.display('grid'),
            cm.h(9),
            cm.w(9),
            cm.placeItems('center'),
            cm.cornerRadius('full'),
            cm.bgColor('primary', 10),
            cm.textColor('primary'),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.flexShrink(0),
          )}
        >
          {q.asker_initial ?? 'A'}
        </span>
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            “{q.body}”
          </p>
          <p
            className={cm.cn(cm.sp('mt', 1), cm.textSize('xs'), cm.textColor('on-surface-variant'))}
          >
            {timeAgo(q.asked_at)}
          </p>
          <div className={cm.cn(cm.sp('mt', 2), cm.flex({ align: 'center', gap: 'sm' }))}>
            <button
              type="button"
              onClick={onVote}
              disabled={busy}
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.bgColor('primary', 10),
                cm.textColor('primary'),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              data-test={`qa-upvote-${q.id}`}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
                thumb_up
              </span>
              <span className={cm.cn(cm.fontFamily('mono'), cm.tabularNumbers)}>
                {q.vote_count ?? 0}
              </span>
            </button>
            {onPromote ? (
              <button
                type="button"
                onClick={onPromote}
                disabled={busy}
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
                data-test={`qa-promote-${q.id}`}
              >
                {/* moderator promotes question to on-stage */}
                {t('audienceQa.promote', {}, { defaultValue: 'Promote' })}
              </button>
            ) : null}
            {onAnswer ? (
              <button
                type="button"
                onClick={onAnswer}
                disabled={busy}
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('success'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
                data-test={`qa-answer-${q.id}`}
              >
                {t('audienceQa.answerAction', {}, { defaultValue: 'Answer' })}
              </button>
            ) : null}
            {onHide ? (
              <button
                type="button"
                onClick={onHide}
                disabled={busy}
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('error'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
                data-test={`qa-hide-${q.id}`}
              >
                {t('audienceQa.hide', {}, { defaultValue: 'Hide' })}
              </button>
            ) : null}
          </div>
        </div>
        <div className={cm.flex({ direction: 'col', align: 'end', gap: 'sm' })}>
          <span
            className={cm.cn(
              cm.sp('px', 2.5),
              cm.sp('py', 0.5),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{ backgroundColor: tint.bg, color: tint.fg }}
          >
            {t(`audienceQa.state.${q.status}`, {}, { defaultValue: tint.label })}
          </span>
        </div>
      </div>
    </li>
  )
}
