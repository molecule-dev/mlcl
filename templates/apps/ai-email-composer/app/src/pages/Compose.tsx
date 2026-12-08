import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AiSuggestionPanel } from '../components/AiSuggestionPanel.js'
import type { Tone } from '../components/TonePillRow.js'
import { TonePillRow } from '../components/TonePillRow.js'
import { loadPreferences } from '../lib/preferences.js'

interface DraftRecord {
  id: string
  subject: string
  body: string
  recipients: unknown
  cc?: unknown
  bcc?: unknown
  status: string
  tone?: string | null
}

interface ComposeResponse {
  body: string
}

interface AdjustToneResponse {
  draft: DraftRecord
}

interface SummaryResponse {
  summary: string
}

interface SendResponse {
  success: boolean
  recipients: string[]
}

function parseList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string')
  if (typeof value === 'string' && value.length > 0) {
    try {
      const parsed = JSON.parse(value) as unknown
      if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === 'string')
    } catch (_error) {
      // JSON.parse failed — value is not a JSON array; fall back to empty list
      return []
    }
  }
  return []
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (!err) return fallback
  if (err instanceof Error) return err.message
  if (typeof err === 'string') return err
  if (typeof err === 'object') {
    const maybe = err as { message?: unknown; response?: { data?: { error?: unknown } } }
    if (typeof maybe.message === 'string') return maybe.message
    const apiErr = maybe.response?.data?.error
    if (typeof apiErr === 'string') return apiErr
  }
  return fallback
}

function splitRecipients(input: string): string[] {
  return input
    .split(/[,;\s]+/)
    .map((piece) => piece.trim())
    .filter(Boolean)
}

export function Compose() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [params] = useSearchParams()

  const [draftId, setDraftId] = useState<string | null>(null)
  const [recipients, setRecipients, fillRecipients] = useForm({
    defaultValues: { value: [] as string[] },
    resetKey: params.toString(),
  }).asState('value')
  const [recipientInput, setRecipientInput] = useState('')
  const [cc, setCc, fillCc] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([params.toString()]),
  }).asState('value')
  const [bcc, setBcc, fillBcc] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([params.toString()]),
  }).asState('value')
  const [subject, setSubject, fillSubject] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([params.toString()]),
  }).asState('value')
  const [body, setBody, fillBody] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([params.toString()]),
  }).asState('value')
  // Start in the user's saved default tone (Settings → Preferences) rather than
  // a hardcoded one, so their preference actually drives new drafts.
  const defaultTone = useMemo(() => loadPreferences().defaultTone, [])
  const [tone, setTone, fillTone] = useForm({
    defaultValues: { value: defaultTone },
    resetKey: params.toString(),
  }).asState('value')
  const [aiPrompt, setAiPrompt] = useState('')
  const [showCcBcc, setShowCcBcc] = useState(false)

  const [isGenerating, setIsGenerating] = useState(false)
  const [isAdjusting, setIsAdjusting] = useState(false)
  const [isSummarizing, setIsSummarizing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [summary, setSummary] = useState<string | null>(null)
  // Smart Rewrites — one AI-rewritten variant per style. The variant is kept
  // OUT of the editor until "Use this version" adopts it, so the user can
  // compare before overwriting their draft.
  const [rewrites, setRewrites] = useState<Partial<Record<'formal' | 'concise', string>>>({})
  const [pendingRewrite, setPendingRewrite] = useState<'formal' | 'concise' | null>(null)

  // Hydrate from `?draft=ID` (continue editing), `?reply=SENT_ID` (follow up
  // to a previously-sent email — same recipient, "Re:" subject, quoted body),
  // or `?forward=SENT_ID` (forward — empty recipients, "Fwd:" subject,
  // quoted body). Each opens a fresh composer; existing user-typed state is
  // overwritten because the user is opting into a new compose context.
  useEffect(() => {
    const draftIdParam = params.get('draft')
    const replyId = params.get('reply')
    const forwardId = params.get('forward')
    if (!draftIdParam && !replyId && !forwardId) return
    let cancelled = false
    ;(async () => {
      try {
        if (draftIdParam) {
          const response = await http.get<DraftRecord>(`/drafts/${draftIdParam}`)
          if (cancelled) return
          const d = response.data
          setDraftId(d.id)
          fillSubject(d.subject ?? '')
          fillBody(d.body ?? '')
          fillRecipients(parseList(d.recipients))
          fillCc(parseList(d.cc).join(', '))
          fillBcc(parseList(d.bcc).join(', '))
          if (d.tone) fillTone(d.tone as Tone)
          return
        }
        const sentId = replyId ?? forwardId
        if (!sentId) return
        interface SentRowShape {
          id: string
          draft_id: string
          recipient_email: string
        }
        const sentResp = await http.get<SentRowShape>(`/sent-emails/${sentId}`)
        if (cancelled) return
        const sent = sentResp.data
        const draftResp = await http.get<DraftRecord>(`/drafts/${sent.draft_id}`)
        if (cancelled) return
        const original = draftResp.data
        const origSubject = original.subject ?? ''
        const origBody = original.body ?? ''
        // Reply uses "Re:" prefix and pre-fills the original recipient. Forward
        // uses "Fwd:" prefix and starts with no recipients (the user picks).
        if (replyId) {
          fillSubject(/^Re:\s/i.test(origSubject) ? origSubject : `Re: ${origSubject}`)
          fillRecipients(sent.recipient_email ? [sent.recipient_email] : [])
        } else {
          fillSubject(/^Fwd:\s/i.test(origSubject) ? origSubject : `Fwd: ${origSubject}`)
          fillRecipients([])
        }
        fillBody(
          `\n\n--- ${replyId ? 'On previous send, you wrote' : 'Forwarded message'} ---\n${origBody}`,
        )
        setDraftId(null)
      } catch (err) {
        if (!cancelled) setErrorMessage(getErrorMessage(err, 'Could not load draft.'))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [fillBcc, fillBody, fillCc, fillRecipients, fillSubject, fillTone, http, params])

  const addRecipient = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && recipientInput.trim()) {
      e.preventDefault()
      const newOnes = splitRecipients(recipientInput)
      setRecipients((prev) => Array.from(new Set([...prev, ...newOnes])))
      setRecipientInput('')
    }
  }

  const flushRecipientInput = () => {
    if (!recipientInput.trim()) return
    const newOnes = splitRecipients(recipientInput)
    if (newOnes.length === 0) return
    setRecipients((prev) => Array.from(new Set([...prev, ...newOnes])))
    setRecipientInput('')
  }

  const removeRecipient = (email: string) => {
    setRecipients((prev) => prev.filter((r) => r !== email))
  }

  const ensureDraftSaved = async (): Promise<DraftRecord> => {
    flushRecipientInput()
    const payload = {
      subject,
      body,
      recipients,
      cc: splitRecipients(cc),
      bcc: splitRecipients(bcc),
      tone,
    }
    if (draftId) {
      const response = await http.put<DraftRecord>(`/drafts/${draftId}`, payload)
      return response.data
    }
    const response = await http.post<DraftRecord>('/drafts', payload)
    setDraftId(response.data.id)
    return response.data
  }

  const handleSaveDraft = async () => {
    setIsSaving(true)
    setErrorMessage(null)
    try {
      const saved = await ensureDraftSaved()
      void track({
        name: 'draft.saved',
        properties: { draft_id: saved.id, recipient_count: recipients.length },
      })
      setStatusMessage(t('compose.savedAt', { id: saved.id }, { defaultValue: 'Draft saved' }))
    } catch (err) {
      setErrorMessage(
        getErrorMessage(err, t('compose.saveFailed', {}, { defaultValue: 'Could not save draft' })),
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleAiCompose = async () => {
    if (!aiPrompt.trim()) return
    setIsGenerating(true)
    setErrorMessage(null)
    try {
      const response = await http.post<ComposeResponse>('/drafts/compose', {
        prompt: aiPrompt,
        tone,
      })
      void track({
        name: 'email.generated',
        properties: { tone, prompt_chars: aiPrompt.length },
      })
      setBody(response.data.body ?? body)
      setAiPrompt('')
      setStatusMessage(
        t(
          'compose.aiReady',
          {},
          { defaultValue: 'Draft ready — review and send when you are happy with it.' },
        ),
      )
    } catch (err) {
      setErrorMessage(
        getErrorMessage(
          err,
          t('compose.aiFailed', {}, { defaultValue: 'Could not compose draft' }),
        ),
      )
    } finally {
      setIsGenerating(false)
    }
  }

  const handleAdjustTone = async (newTone: Tone) => {
    setTone(newTone)
    if (!body.trim()) return
    setIsAdjusting(true)
    setErrorMessage(null)
    try {
      const draft = await ensureDraftSaved()
      const response = await http.post<AdjustToneResponse>(`/drafts/${draft.id}/adjust-tone`, {
        tone: newTone,
      })
      if (response.data.draft?.body) setBody(response.data.draft.body)
      void track({
        name: 'draft.tone_adjusted',
        properties: { draft_id: draft.id, tone: newTone },
      })
      setStatusMessage(
        t('compose.toneAdjusted', { tone: newTone }, { defaultValue: 'Rewrote in {{tone}} tone.' }),
      )
    } catch (err) {
      setErrorMessage(
        getErrorMessage(
          err,
          t('compose.toneFailed', {}, { defaultValue: 'Could not adjust tone' }),
        ),
      )
    } finally {
      setIsAdjusting(false)
    }
  }

  const handleSummarize = async () => {
    if (!body.trim()) return
    setIsSummarizing(true)
    setErrorMessage(null)
    setSummary(null)
    try {
      const draft = await ensureDraftSaved()
      const response = await http.post<SummaryResponse>(`/drafts/${draft.id}/summarize`)
      setSummary(response.data.summary ?? '')
    } catch (err) {
      setErrorMessage(
        getErrorMessage(
          err,
          t('compose.summarizeFailed', {}, { defaultValue: 'Could not summarize' }),
        ),
      )
    } finally {
      setIsSummarizing(false)
    }
  }

  const handleRewrite = async (style: 'formal' | 'concise') => {
    if (!body.trim()) return
    setPendingRewrite(style)
    setRewrites((prev) => ({ ...prev, [style]: undefined }))
    setErrorMessage(null)
    try {
      // adjust-tone persists the rewrite on the saved draft; the returned body
      // is parked as a variant until "Use this version" adopts it into the
      // editor (saving afterwards stores the adopted text).
      const draft = await ensureDraftSaved()
      const response = await http.post<AdjustToneResponse>(`/drafts/${draft.id}/adjust-tone`, {
        tone: style,
      })
      setRewrites((prev) => ({ ...prev, [style]: response.data.draft?.body ?? '' }))
    } catch (err) {
      setErrorMessage(
        getErrorMessage(
          err,
          t('compose.rewriteFailed', {}, { defaultValue: 'Could not rewrite draft' }),
        ),
      )
    } finally {
      setPendingRewrite(null)
    }
  }

  const handleSend = async () => {
    flushRecipientInput()
    if (recipients.length === 0) {
      setErrorMessage(
        t(
          'compose.recipientsRequired',
          {},
          { defaultValue: 'Add at least one recipient before sending.' },
        ),
      )
      return
    }
    if (!subject.trim()) {
      setErrorMessage(
        t('compose.subjectRequired', {}, { defaultValue: 'Add a subject before sending.' }),
      )
      return
    }
    setIsSending(true)
    setErrorMessage(null)
    try {
      const draft = await ensureDraftSaved()
      // Append the user's saved signature (Settings → Preferences) at send time
      // so it lands on every outgoing message without being baked into the
      // editable draft body. Previously the signature was stored + previewed but
      // never actually sent.
      const signature = loadPreferences().signature.trim()
      await http.post<SendResponse>(`/drafts/${draft.id}/send`, signature ? { signature } : {})
      void track({
        name: 'email.sent',
        properties: { draft_id: draft.id, recipient_count: recipients.length },
      })
      setStatusMessage(t('compose.sent', {}, { defaultValue: 'Sent! Tracking it on the inbox.' }))
      navigate('/inbox?folder=sent')
    } catch (err) {
      setErrorMessage(
        getErrorMessage(err, t('compose.sendFailed', {}, { defaultValue: 'Could not send email' })),
      )
    } finally {
      setIsSending(false)
    }
  }

  // Predictive Insights — deterministic draft heuristics computed from the
  // current editor state (subject length, body size, reading time, audience).
  const insights = useMemo<Array<{ icon: string; text: string; positive: boolean }>>(() => {
    const trimmedBody = body.trim()
    if (!trimmedBody) return []
    const wordCount = trimmedBody.split(/\s+/).length
    const subjectWordCount = subject.trim() ? subject.trim().split(/\s+/).length : 0
    const readMinutes = Math.max(1, Math.round(wordCount / 200))
    const rows: Array<{ icon: string; text: string; positive: boolean }> = []
    rows.push(
      subjectWordCount > 0 && subjectWordCount <= 9
        ? {
            icon: 'check_circle',
            positive: true,
            text: t(
              'compose.insight.subjectGood',
              { count: subjectWordCount },
              {
                defaultValue:
                  'Subject length looks strong — {{count}} words is the sweet spot for opens.',
              },
            ),
          }
        : {
            icon: 'lightbulb',
            positive: false,
            text: t(
              'compose.insight.subjectLong',
              {},
              {
                defaultValue: 'Shorten the subject to ~6-9 words — long subjects get opened less.',
              },
            ),
          },
    )
    rows.push({
      icon: 'schedule',
      positive: true,
      text: t(
        'compose.insight.readTime',
        { minutes: readMinutes, words: wordCount },
        {
          defaultValue: '{{words}} words ≈ a {{minutes}}-minute read — quick replies get answers.',
        },
      ),
    })
    rows.push(
      recipients.length === 1
        ? {
            icon: 'person',
            positive: true,
            text: t(
              'compose.insight.personal',
              {},
              { defaultValue: 'One recipient — personal emails reply roughly 2× more often.' },
            ),
          }
        : {
            icon: 'group',
            positive: false,
            text: t(
              'compose.insight.audience',
              { count: recipients.length },
              { defaultValue: '{{count}} recipients — consider a personal line for each.' },
            ),
          },
    )
    return rows
  }, [body, recipients, subject, t])

  return (
    <div
      data-mol-id="compose-page"
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 6),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.when({ from: 'md' }).sp('py', 8),
        cm.maxW('7xl'),
        cm.sp('mx', 'auto'),
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'lg' }).gridColumns(12),
        cm.alignItems('start'),
      )}
    >
      <section
        className={cm.cn(
          cm.sp('p', 4),
          cm.when({ from: 'md' }).sp('p', 8),
          cm.when({ from: 'lg' }).columnSpan(8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <header
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
            cm.flexWrap('wrap'),
            cm.sp('mb', 6),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('compose.eyebrow', {}, { defaultValue: 'New message' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('2xl'),
                cm.sp('mt', 1),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('compose.heading', {}, { defaultValue: 'Compose' })}
            </h1>
          </div>
          <div className={cm.flex({ gap: 'sm' })}>
            <button
              type="button"
              data-mol-id="compose-save-draft"
              onClick={handleSaveDraft}
              disabled={isSaving}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {isSaving
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('common.saveDraft', {}, { defaultValue: 'Save draft' })}
            </button>
            <button
              type="button"
              data-mol-id="compose-send"
              onClick={handleSend}
              disabled={isSending}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.cornerRadius('lg'),
                cm.textColor('white'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.when({ on: 'active' }).scale(95),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              style={{
                background:
                  'linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 70%, #a78bfa))',
              }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                send
              </span>
              {isSending
                ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                : t('common.send', {}, { defaultValue: 'Send' })}
            </button>
          </div>
        </header>

        {(statusMessage || errorMessage) && (
          <div
            data-mol-id={errorMessage ? 'compose-error' : 'compose-status'}
            role={errorMessage ? 'alert' : 'status'}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.sp('mb', 4),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              errorMessage
                ? cm.cn(cm.bgColor('error-container'), cm.textColor('on-error-container'))
                : cm.cn(cm.bgColor('success', 10), cm.textColor('success')),
            )}
          >
            {errorMessage ?? statusMessage}
          </div>
        )}

        <div className={cm.cn(cm.sp('mb', 4))}>
          <label
            htmlFor="compose-to"
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('compose.toLabel', {}, { defaultValue: 'To' })}
          </label>
          <div
            data-mol-id="compose-recipients"
            className={cm.cn(
              cm.flex({ align: 'center', wrap: 'wrap', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.sp('mt', 2),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.when({ on: 'focus-within' }).borderColor('primary'),
            )}
          >
            {recipients.map((email) => (
              <span
                key={email}
                data-mol-id="compose-recipient-chip"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.roundedFull,
                  cm.textSize('sm'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                  cm.fontWeight('semibold'),
                )}
              >
                {email}
                <button
                  type="button"
                  onClick={() => removeRecipient(email)}
                  aria-label={t(
                    'compose.removeRecipient',
                    { email },
                    { defaultValue: 'Remove {{email}}' },
                  )}
                  className={cm.cn(cm.when({ on: 'hover' }).opacity(70))}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    close
                  </span>
                </button>
              </span>
            ))}
            <input
              id="compose-to"
              data-mol-id="compose-to-input"
              type="email"
              value={recipientInput}
              onChange={(e) => setRecipientInput(e.target.value)}
              onKeyDown={addRecipient}
              onBlur={flushRecipientInput}
              placeholder={t(
                'auth.passwordPlaceholderNameExample',
                {},
                { defaultValue: 'name@example.com' },
              )}
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.textSize('sm'),
                cm.flexFactor(1),
                cm.minW({ px: 160 }),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.outline('none'),
                cm.when({ on: 'focus' }).ring(0),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              )}
            />
            <button
              type="button"
              data-mol-id="compose-toggle-cc-bcc"
              onClick={() => setShowCcBcc((v) => !v)}
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.display('inline-block'),
                cm.sp('py', 2),
                cm.sp('my', -2),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
            >
              {showCcBcc
                ? t('compose.hideCcBcc', {}, { defaultValue: 'Hide Cc / Bcc' })
                : t('compose.showCcBcc', {}, { defaultValue: 'Add Cc / Bcc' })}
            </button>
          </div>
        </div>

        {showCcBcc && (
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.sp('mb', 4))}>
            <input
              type="email"
              data-mol-id="compose-cc-input"
              value={cc}
              onChange={(e) => setCc(e.target.value)}
              placeholder={t('compose.ccPlaceholder', {}, { defaultValue: 'Cc — comma separated' })}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.outline('none'),
                cm.when({ on: 'focus' }).borderColor('primary'),
              )}
            />
            <input
              type="email"
              data-mol-id="compose-bcc-input"
              value={bcc}
              onChange={(e) => setBcc(e.target.value)}
              placeholder={t(
                'compose.bccPlaceholder',
                {},
                { defaultValue: 'Bcc — comma separated' },
              )}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.outline('none'),
                cm.when({ on: 'focus' }).borderColor('primary'),
              )}
            />
          </div>
        )}

        <div className={cm.sp('mb', 4)}>
          <label
            htmlFor="compose-subject"
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('compose.subjectLabel', {}, { defaultValue: 'Subject' })}
          </label>
          <input
            id="compose-subject"
            data-mol-id="compose-subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t(
              'compose.subjectPlaceholder',
              {},
              { defaultValue: 'A clear, specific subject line' },
            )}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.sp('mt', 2),
              cm.textSize('xl'),
              cm.fontWeight('semibold'),
              cm.w('full'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.outline('none'),
              cm.when({ on: 'focus' }).borderColor('primary'),
            )}
          />
        </div>

        <div>
          <label
            htmlFor="compose-body"
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('compose.bodyLabel', {}, { defaultValue: 'Body' })}
          </label>
          <textarea
            id="compose-body"
            data-mol-id="compose-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={14}
            placeholder={t(
              'compose.bodyPlaceholder',
              { app: APP_NAME },
              {
                defaultValue: `Write your message — or click "Compose with ${APP_NAME}" to draft one for you.`,
              },
            )}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 4),
              cm.sp('mt', 2),
              cm.w('full'),
              cm.bgColor('surface'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.outline('none'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.lineHeight('relaxed'),
              cm.textSize('base'),
            )}
            style={{ fontFamily: 'Newsreader, Georgia, serif', lineHeight: 1.75 }}
          />
        </div>

        {summary && (
          <div
            data-mol-id="compose-summary"
            className={cm.cn(
              cm.sp('p', 4),
              cm.sp('mt', 4),
              cm.accentCard({ tone: 'info' }),
              cm.cornerRadius('xl'),
              cm.bgColor('info', 10),
              cm.textColor('on-surface'),
            )}
          >
            <p className={cm.cn(cm.accentCardLabel({ tone: 'info' }), cm.sp('mb', 2))}>
              {t('form.summary', {}, { defaultValue: 'Summary' })}
            </p>
            <p className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'))}>{summary}</p>
          </div>
        )}
      </section>

      <aside
        className={cm.cn(
          cm.when({ from: 'lg' }).columnSpan(4),
          cm.flex({ direction: 'col', gap: 'lg' }),
        )}
      >
        <AiSuggestionPanel
          title={t('compose.aiAssistantTitle', {}, { defaultValue: 'AI Assistant' })}
          subtitle={t(
            'compose.copilotSubtitle',
            { app: APP_NAME },
            { defaultValue: `Steer the draft — ${APP_NAME} rewrites in seconds.` },
          )}
        >
          <div>
            <h3
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 2),
              )}
            >
              {t('compose.documentTone', {}, { defaultValue: 'Document Tone' })}
            </h3>
            <TonePillRow value={tone} onChange={(next) => void handleAdjustTone(next)} />
            {isAdjusting && (
              <p
                data-mol-id="compose-tone-busy"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 2),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('compose.adjustingTone', {}, { defaultValue: 'Rewriting in selected tone…' })}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="compose-ai-prompt"
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 2),
                cm.display('block'),
              )}
            >
              {t('compose.draftFromIdea', {}, { defaultValue: 'Draft from a quick prompt' })}
            </label>
            <textarea
              id="compose-ai-prompt"
              data-mol-id="compose-ai-prompt"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              rows={3}
              placeholder={t(
                'compose.aiPromptPlaceholder',
                {},
                {
                  defaultValue:
                    'e.g. "Polite follow-up after no reply for two weeks, keep it short."',
                },
              )}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.w('full'),
                cm.bgColor('surface'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.outline('none'),
                cm.when({ on: 'focus' }).borderColor('primary'),
              )}
            />
            <button
              type="button"
              data-mol-id="compose-ai-button"
              onClick={handleAiCompose}
              disabled={isGenerating || !aiPrompt.trim()}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.sp('mt', 3),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.w('full'),
                cm.cornerRadius('xl'),
                cm.textColor('white'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              style={{
                background:
                  'linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 70%, #a78bfa))',
              }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                auto_awesome
              </span>
              {isGenerating
                ? t('compose.generating', {}, { defaultValue: 'Composing…' })
                : t(
                    'compose.composeWithAi',
                    { app: APP_NAME },
                    { defaultValue: `Compose with ${APP_NAME}` },
                  )}
            </button>
          </div>
        </AiSuggestionPanel>

        <AiSuggestionPanel
          title={t('compose.quickActionsTitle', {}, { defaultValue: 'Quick Actions' })}
          subtitle={t(
            'compose.suggestionsSubtitle',
            {},
            { defaultValue: 'One-tap rewrites for the current draft.' },
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <button
              type="button"
              data-mol-id="compose-suggestion-summarize"
              onClick={handleSummarize}
              disabled={isSummarizing || !body.trim()}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.textAlign('left'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('primary'))}
                aria-hidden="true"
              >
                short_text
              </span>
              {isSummarizing
                ? t('compose.summarizing', {}, { defaultValue: 'Summarizing…' })
                : t(
                    'compose.suggestion.summarize',
                    {},
                    { defaultValue: 'Summarize current draft' },
                  )}
            </button>
            <button
              type="button"
              data-mol-id="compose-suggestion-friendly"
              onClick={() => void handleAdjustTone('friendly')}
              disabled={isAdjusting || !body.trim()}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.textAlign('left'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('primary'))}
                aria-hidden="true"
              >
                translate
              </span>
              {t('compose.suggestion.friendly', {}, { defaultValue: 'Soften tone' })}
            </button>
            <button
              type="button"
              data-mol-id="compose-suggestion-concise"
              onClick={() => void handleAdjustTone('concise')}
              disabled={isAdjusting || !body.trim()}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.textAlign('left'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('primary'))}
                aria-hidden="true"
              >
                rule
              </span>
              {t('compose.suggestion.concise', {}, { defaultValue: 'Make more concise' })}
            </button>
          </div>
        </AiSuggestionPanel>

        <AiSuggestionPanel
          title={t('compose.rewritesTitle', {}, { defaultValue: 'Smart Rewrites' })}
          subtitle={t(
            'compose.rewritesSubtitle',
            {},
            { defaultValue: 'Generate an alternate version, then apply it if it lands better.' },
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            {(['formal', 'concise'] as const).map((style) => {
              const variant = rewrites[style]
              const busy = pendingRewrite === style
              return (
                <div
                  key={style}
                  data-mol-id={`compose-rewrite-${style}`}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                      cm.sp('mb', 2),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('primary'),
                      )}
                    >
                      {style === 'formal'
                        ? t('compose.rewrite.formalLabel', {}, { defaultValue: 'Formal version' })
                        : t(
                            'compose.rewrite.conciseLabel',
                            {},
                            { defaultValue: 'Concise version' },
                          )}
                    </span>
                    {variant == null && !busy && (
                      <button
                        type="button"
                        data-mol-id={`compose-rewrite-generate-${style}`}
                        onClick={() => void handleRewrite(style)}
                        disabled={!body.trim()}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.roundedFull,
                          cm.bgColor('primary', 10),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).bgColor('primary', 20),
                          cm.transition('colors'),
                          cm.when({ on: 'disabled' }).opacity(50),
                        )}
                      >
                        {t('compose.rewrite.generate', {}, { defaultValue: 'Rewrite' })}
                      </button>
                    )}
                  </div>
                  {busy ? (
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {t('compose.rewrite.working', {}, { defaultValue: 'Rewriting…' })}
                    </p>
                  ) : variant != null ? (
                    <>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                          cm.whiteSpace('pre-wrap'),
                          cm.lineClamp(4),
                          cm.lineHeight('relaxed'),
                        )}
                      >
                        {variant}
                      </p>
                      <button
                        type="button"
                        data-mol-id={`compose-rewrite-apply-${style}`}
                        onClick={() => {
                          setBody(variant)
                          setRewrites((prev) => ({ ...prev, [style]: undefined }))
                          setStatusMessage(
                            t(
                              'compose.rewrite.applied',
                              {},
                              { defaultValue: 'Rewrite applied to the draft.' },
                            ),
                          )
                        }}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.sp('mt', 3),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.roundedFull,
                          cm.bgColor('primary'),
                          cm.textColor('white'),
                          cm.when({ on: 'hover' }).opacity(90),
                          cm.transition('opacity'),
                        )}
                      >
                        {t('compose.rewrite.use', {}, { defaultValue: 'Use this version' })}
                      </button>
                    </>
                  ) : (
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'compose.rewrite.hint',
                        {},
                        {
                          defaultValue:
                            'Write or generate a draft first — the rewrite works on the current body.',
                        },
                      )}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </AiSuggestionPanel>

        <AiSuggestionPanel
          title={t('compose.insightsTitle', {}, { defaultValue: 'Predictive Insights' })}
          subtitle={t(
            'compose.insightsSubtitle',
            {},
            { defaultValue: 'Signals about the current draft, updated as you type.' },
          )}
        >
          {insights.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'compose.insightsEmpty',
                {},
                { defaultValue: 'Start writing (or compose with AI) to see live predictions.' },
              )}
            </p>
          ) : (
            <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              {insights.map((row) => (
                <li
                  key={row.text}
                  data-mol-id="compose-insight-row"
                  className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }))}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('base'),
                      row.positive ? cm.textColor('success') : cm.textColor('secondary-dark'),
                    )}
                    aria-hidden="true"
                  >
                    {row.icon}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface'),
                      cm.lineHeight('snug'),
                    )}
                  >
                    {row.text}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </AiSuggestionPanel>
      </aside>
    </div>
  )
}

export default Compose
export { Compose as ComposePage }
