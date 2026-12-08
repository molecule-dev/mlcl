import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * IssueEditor — write an issue: subject + preview text + markdown body, with
 * save-draft / schedule / publish actions. Publishing fans delivery out to
 * every subscribed subscriber server-side (the sends-table fan-out; no real
 * email is sent by this template — see the API's _deliver.ts for the
 * emails-bond integration point).
 */
function IssueEditor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id: routeId } = useParams<{ id: string }>()
  const [subject, setSubject, fillSubject] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [previewText, setPreviewText, fillPreviewText] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [bodyMd, setBodyMd, fillBodyMd] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [issueId, setIssueId] = useState<string | null>(routeId ?? null)
  const [status, setStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [scheduleAt, setScheduleAt] = useState('')
  const http = useHttpClient()
  const navigate = useNavigate()

  // Hydrate when navigated to via /issues/:id/edit so users can actually
  // update existing issues (without this, the form starts empty and "Save
  // Draft" creates a duplicate).
  useEffect(() => {
    if (!routeId) return
    let active = true
    setLoading(true)
    http
      .get(`/api/issues/${routeId}`)
      .then((res: unknown) => {
        if (!active) return
        const r = res as { data?: Record<string, unknown> } | Record<string, unknown> | null
        const row = (r && typeof r === 'object' && 'data' in r ? r.data : r) as Record<
          string,
          unknown
        > | null
        if (!row) return
        setIssueId((row.id as string) ?? routeId)
        fillSubject((row.subject as string) ?? '')
        fillPreviewText((row.preview_text as string) ?? '')
        fillBodyMd((row.body_md as string) ?? '')
        setStatus((row.status as string) ?? null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(
          err instanceof Error
            ? err.message
            : t('issueEditor.loadFailed', {}, { defaultValue: 'Failed to load issue' }),
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [routeId, http, t, fillSubject, fillPreviewText, fillBodyMd])

  // Returns the id the issue now has (existing id, or the freshly created
  // one) so callers can act on it without racing the state update.
  async function persistAsDraft(): Promise<string | null> {
    if (issueId) {
      await http.put(`/api/issues/${issueId}`, {
        subject,
        preview_text: previewText,
        body_md: bodyMd,
      })
      return issueId
    }
    const res = await http.post('/api/issues', {
      subject,
      preview_text: previewText,
      body_md: bodyMd,
      status: 'draft',
    })
    const payload =
      res && typeof res === 'object' ? (res as { data?: { id?: string }; id?: string }) : null
    const newId = payload?.data?.id ?? payload?.id
    if (newId) setIssueId(newId)
    return newId ?? null
  }

  async function handleSaveDraft() {
    if (!subject.trim()) {
      setError(t('issueEditor.subjectRequired', {}, { defaultValue: 'Write a subject first.' }))
      return
    }
    setLoading(true)
    setError(null)
    try {
      const savedId = await persistAsDraft()
      setStatus('draft')
      setSavedAt(new Date().toLocaleTimeString())
      if (savedId) {
        void track({ name: 'issue.draft_saved', properties: { issue_id: savedId } })
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('issueEditor.saveFailed', {}, { defaultValue: 'Save failed' }),
      )
    } finally {
      setLoading(false)
    }
  }

  async function handlePublish() {
    if (!subject.trim()) {
      setError(t('issueEditor.subjectRequired', {}, { defaultValue: 'Write a subject first.' }))
      return
    }
    setLoading(true)
    setError(null)
    try {
      // If we already have an issueId (loaded from /issues/:id/edit OR a
      // previously-saved draft) update it and publish through the dedicated
      // route so delivery fan-out happens server-side. Otherwise create +
      // publish in one shot via the status=published payload.
      if (issueId) {
        await http.put(`/api/issues/${issueId}`, {
          subject,
          preview_text: previewText,
          body_md: bodyMd,
        })
        await http.post(`/api/issues/${issueId}/publish`)
        void track({ name: 'issue.published', properties: { issue_id: issueId } })
      } else {
        const res = await http.post('/api/issues', {
          subject,
          preview_text: previewText,
          body_md: bodyMd,
          status: 'published',
        })
        const payload =
          res && typeof res === 'object' ? (res as { data?: { id?: string }; id?: string }) : null
        const newId = payload?.data?.id ?? payload?.id
        if (newId) setIssueId(newId)
        if (newId) {
          void track({ name: 'issue.published', properties: { issue_id: newId } })
        }
      }
      navigate('/issues')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('issueEditor.publishFailed', {}, { defaultValue: 'Publish failed' }),
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleSchedule() {
    if (!issueId) {
      setError(
        t(
          'issueEditor.saveBeforeSchedule',
          {},
          { defaultValue: 'Save the draft before scheduling.' },
        ),
      )
      return
    }
    if (!scheduleAt) {
      setError(t('issueEditor.pickTime', {}, { defaultValue: 'Pick a send time first.' }))
      return
    }
    setLoading(true)
    setError(null)
    try {
      await http.put(`/api/issues/${issueId}`, {
        subject,
        preview_text: previewText,
        body_md: bodyMd,
      })
      await http.post(`/api/issues/${issueId}/schedule`, {
        publish_at: new Date(scheduleAt).toISOString(),
      })
      void track({
        name: 'issue.scheduled',
        properties: { issue_id: issueId, publish_at: new Date(scheduleAt).toISOString() },
      })
      navigate('/issues')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('issueEditor.scheduleFailed', {}, { defaultValue: 'Schedule failed' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    // Chrome (sidebar/topbar/drawer) comes from StudioLayout; this is content
    // only — padding stays inside the page.
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center' }),
        cm.sp('px', 6),
        cm.sp('pt', 6),
        cm.when({ from: 'md' }).sp('pt', 10),
        cm.sp('pb', 16),
        cm.when({ from: 'md' }).sp('pb', 24),
      )}
    >
      <div className={cm.cn(cm.w('full'), cm.maxW({ px: 720 }), cm.stack(8))}>
        {/* Header + actions — stack on phones so Save/Publish never
              overlaps the heading. */}
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'sm' }),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).alignItems('center'),
            cm.when({ from: 'md' }).justifyContent('between'),
          )}
        >
          <div>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.fontFamily('Newsreader'),
                cm.textColor('on-background'),
              )}
            >
              {routeId
                ? t('issueEditor.editing', {}, { defaultValue: 'Edit issue' })
                : t('issueEditor.newIssue', {}, { defaultValue: 'New issue' })}
            </h2>
            {status && (
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(`issues.status_${status}`, {}, { defaultValue: status })}
                {savedAt
                  ? t(
                      'issueEditor.savedAt',
                      { time: savedAt },
                      { defaultValue: ' · saved {{time}}' },
                    )
                  : ''}
              </p>
            )}
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <button
              type="button"
              data-mol-id="issue-editor-save-draft"
              disabled={loading}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.roundedFull,
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.bgColor('surface-container'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              onClick={() => void handleSaveDraft()}
            >
              {t('issueEditor.saveDraft', {}, { defaultValue: 'Save draft' })}
            </button>
            <button
              type="button"
              data-mol-id="issue-editor-publish"
              disabled={loading}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.roundedFull,
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-container'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              onClick={() => void handlePublish()}
            >
              {t('issueEditor.publish', {}, { defaultValue: 'Publish' })}
            </button>
          </div>
        </div>

        {/* Subject */}
        <div>
          <label htmlFor="issue-subject" className={cm.srOnly}>
            {t('issueEditor.subjectLabel', {}, { defaultValue: 'Subject' })}
          </label>
          <input
            id="issue-subject"
            type="text"
            data-mol-id="issue-editor-subject"
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.fontFamily('Newsreader'),
              cm.bgColor('transparent'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.outline('none'),
            )}
            placeholder={t('issueEditor.subjectPlaceholder', {}, { defaultValue: 'Issue subject' })}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        </div>

        {/* Preview text */}
        <div>
          <label htmlFor="issue-preview" className={cm.srOnly}>
            {t('issueEditor.previewLabel', {}, { defaultValue: 'Preview text' })}
          </label>
          <input
            id="issue-preview"
            type="text"
            data-mol-id="issue-editor-preview"
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.bgColor('transparent'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.outline('none'),
            )}
            placeholder={t(
              'issueEditor.previewPlaceholder',
              {},
              { defaultValue: 'Preview text (the line after the subject in the inbox)' },
            )}
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
          />
        </div>

        {/* Markdown body */}
        <div>
          <label htmlFor="issue-body" className={cm.srOnly}>
            {t('issueEditor.bodyLabel', {}, { defaultValue: 'Body (markdown)' })}
          </label>
          <textarea
            id="issue-body"
            data-mol-id="issue-editor-body"
            rows={18}
            className={cm.cn(
              cm.w('full'),
              cm.sp('p', 6),
              cm.textSize('base'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.outline('none'),
              cm.lineHeight('relaxed'),
            )}
            placeholder={t(
              'issueEditor.bodyPlaceholder',
              {},
              { defaultValue: 'Write the issue in markdown — ## for section headings.' },
            )}
            value={bodyMd}
            onChange={(e) => setBodyMd(e.target.value)}
          />
        </div>

        {/* Schedule */}
        <div
          data-mol-id="issue-editor-schedule"
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'stretch', gap: 'sm' }),
            cm.sp('p', 6),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).alignItems('center'),
            cm.when({ from: 'md' }).gap(4),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-low'),
          )}
        >
          <div className={cm.flex1}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('issueEditor.scheduleTitle', {}, { defaultValue: 'Schedule for later' })}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'issueEditor.scheduleHint',
                {},
                {
                  defaultValue:
                    'Saved drafts publish + deliver automatically once the send time passes.',
                },
              )}
            </p>
          </div>
          <label htmlFor="issue-schedule-at" className={cm.srOnly}>
            {t('issueEditor.scheduleAtLabel', {}, { defaultValue: 'Send time' })}
          </label>
          <input
            id="issue-schedule-at"
            type="datetime-local"
            data-mol-id="issue-editor-schedule-at"
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.w('full'),
              cm.when({ from: 'md' }).w('auto'),
              cm.cornerRadius('lg'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
            )}
            value={scheduleAt}
            onChange={(e) => setScheduleAt(e.target.value)}
          />
          <button
            type="button"
            data-mol-id="issue-editor-schedule-submit"
            disabled={loading}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.bgColor('secondary-container'),
              cm.textColor('on-secondary-container'),
              cm.when({ on: 'hover' }).opacity(80),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
            onClick={() => void handleSchedule()}
          >
            {t('issueEditor.schedule', {}, { defaultValue: 'Schedule' })}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('lg'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
              cm.textSize('sm'),
            )}
          >
            {error}
          </div>
        )}
      </div>
    </div>
  )
}

export default IssueEditor
export { IssueEditor, IssueEditor as IssueEditorPage }
