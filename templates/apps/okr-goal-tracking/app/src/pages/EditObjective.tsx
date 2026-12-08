/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { backendMetricType, type ObjectiveWithKrs, toNumber, uiMetricType } from '../lib/api.js'

interface DraftKr {
  id: string // backend id, or 'new-...' for unsaved
  isNew?: boolean
  title: string
  metricType: 'percentage' | 'number' | 'currency' | 'boolean'
  startValue: string
  currentValue: string
  targetValue: string
}

interface AuditEntry {
  id: string
  occurred_at: string
  action: string
  actor_user_id: string
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
}

const newKrId = (): string => `new-${Math.random().toString(36).slice(2, 8)}`

export function EditObjective() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()

  const [objective, setObjective] = useState<ObjectiveWithKrs | null>(null)
  const [title, setTitle, fillTitle] = useForm({
    defaultValues: { title: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('title')
  const [description, setDescription, fillDescription] = useForm({
    defaultValues: { description: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('description')
  const [krs, setKrs] = useState<DraftKr[]>([])
  const [audit, setAudit] = useState<AuditEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!id) return
    let aborted = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get<ObjectiveWithKrs>(`/api/objectives/${id}`),
      http
        .get<AuditEntry[]>(`/api/audit-events?record_id=${id}`)
        .then((r) => r.data)
        .catch(() => [] as AuditEntry[]),
    ])
      .then(([objRes, ev]) => {
        if (aborted) return
        const obj = objRes.data
        setObjective(obj)
        fillTitle(obj.title)
        fillDescription(obj.description ?? '')
        setKrs(
          (obj.key_results ?? []).map((kr) => ({
            id: kr.id,
            title: kr.title,
            metricType: uiMetricType(kr.metric_type),
            startValue: String(toNumber(kr.start_value)),
            currentValue: String(toNumber(kr.current_value)),
            targetValue: String(toNumber(kr.target_value)),
          })),
        )
        setAudit(Array.isArray(ev) ? ev : [])
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (aborted) return
        setError(err instanceof Error ? err.message : 'Failed to load objective')
        setLoading(false)
      })
    return () => {
      aborted = true
    }
  }, [http, id, fillTitle, fillDescription])

  const updateKr = (krId: string, patch: Partial<DraftKr>) =>
    setKrs((prev) => prev.map((k) => (k.id === krId ? { ...k, ...patch } : k)))

  const removeKr = (krId: string) => setKrs((prev) => prev.filter((k) => k.id !== krId))

  const addKr = () =>
    setKrs((prev) => [
      ...prev,
      {
        id: newKrId(),
        isNew: true,
        title: '',
        metricType: 'percentage',
        startValue: '0',
        currentValue: '0',
        targetValue: '100',
      },
    ])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!objective || submitting) return
    setError(null)
    setSubmitting(true)
    try {
      // 1. Update the objective itself.
      await http.patch(`/api/objectives/${objective.id}`, {
        title: title.trim(),
        description: description.trim() || null,
      })
      // 2. Track which existing KR ids are still present; delete the rest.
      const presentIds = new Set(krs.filter((k) => !k.isNew).map((k) => k.id))
      const removed = (objective.key_results ?? []).filter((o) => !presentIds.has(o.id))
      for (const original of removed) {
        await http.delete(`/api/key-results/${original.id}`)
        track({
          name: 'key_result.deleted',
          properties: { key_result_id: original.id, objective_id: objective.id },
        })
      }
      // 3. Update existing KRs and create new ones.
      let position = 0
      for (const kr of krs) {
        position += 1
        const metric = backendMetricType(kr.metricType)
        const start = metric === 'boolean' ? 0 : Number(kr.startValue || '0') || 0
        const target = metric === 'boolean' ? 1 : Number(kr.targetValue || '100') || 100
        const current =
          metric === 'boolean'
            ? Number(kr.currentValue || '0') > 0
              ? 1
              : 0
            : Number(kr.currentValue || '0') || 0
        if (kr.isNew) {
          await http.post('/api/key-results', {
            objective_id: objective.id,
            title: kr.title.trim(),
            metric_type: metric,
            start_value: start,
            target_value: target,
            current_value: current,
            position,
            status: 'on_track',
          })
          track({
            name: 'key_result.created',
            properties: { objective_id: objective.id, metric_type: metric },
          })
        } else {
          await http.patch(`/api/key-results/${kr.id}`, {
            title: kr.title.trim(),
            metric_type: metric,
            start_value: start,
            target_value: target,
            current_value: current,
            position,
          })
          track({
            name: 'key_result.updated',
            properties: { key_result_id: kr.id, objective_id: objective.id },
          })
        }
      }
      track({
        name: 'objective.updated',
        properties: { objective_id: objective.id, key_result_count: krs.length },
      })
      navigate(`/objectives/${objective.id}`)
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message)
          : 'Could not save changes.'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  // Confirmation is handled inline by the two-step ConfirmButton (arm →
  // confirm) — no blocking window.confirm dialog.
  const handleArchive = async (): Promise<void> => {
    if (!objective) return
    try {
      await http.post(`/api/objectives/${objective.id}/archive`, {})
      track({
        name: 'objective.archived',
        properties: { objective_id: objective.id },
      })
      navigate('/objectives')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not archive objective.')
    }
  }

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t('editObjective.loading', {}, { defaultValue: 'Loading objective…' })}
      </div>
    )
  }

  if (!objective) {
    return (
      <div className={cm.cn(cm.stack(4), cm.sp('p', 8), cm.textCenter)}>
        <p className={cm.cn(cm.textColor('on-surface-variant'))}>
          {error ?? t('editObjective.notFound', {}, { defaultValue: 'Objective not found.' })}
        </p>
        <div>
          <Link
            to="/objectives"
            className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('indigo-700'))}
          >
            {t('editObjective.backToList', {}, { defaultValue: 'Back to objectives' })}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className={cm.cn(cm.stack(8))}>
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link
          to="/objectives"
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor('indigo-700'),
            cm.transition('colors'),
          )}
        >
          {t('editObjective.breadcrumbAll', {}, { defaultValue: 'Objectives' })}
        </Link>
        <span aria-hidden>/</span>
        <Link
          to={`/objectives/${objective.id}`}
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor('indigo-700'),
            cm.transition('colors'),
          )}
        >
          {objective.title}
        </Link>
        <span aria-hidden>/</span>
        <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
          {t('common.edit', {}, { defaultValue: 'Edit' })}
        </span>
      </nav>

      <header className={cm.cn(cm.flex({ justify: 'between', align: 'end', gap: 'md' }))}>
        <div className={cm.cn(cm.stack(2))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('indigo-700'),
            )}
          >
            {t('editObjective.eyebrow', {}, { defaultValue: 'Edit objective' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            style={{ color: 'var(--color-heading-ink)' }}
          >
            {t(
              'editObjective.heading',
              {},
              { defaultValue: 'Update the outcome, KRs, alignment, or cadence.' },
            )}
          </h1>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <Link
            to={`/objectives/${objective.id}`}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.textColor('on-surface'),
              cm.bgColor('surface-container-low'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
            )}
          >
            {t('common.cancel', {}, { defaultValue: 'Cancel' })}
          </Link>
          <ConfirmButton
            data-mol-id="objective-archive"
            label={t('editObjective.archive', {}, { defaultValue: 'Archive objective' })}
            confirmLabel={t(
              'editObjective.confirmArchive',
              {},
              {
                defaultValue: 'Archive this objective? You can find it later under archived view.',
              },
            )}
            onConfirm={handleArchive}
            disarmSeconds={6}
            color="error"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error-light'),
              cm.borderWidth(),
              cm.borderColor('red-100'),
              cm.when({ on: 'hover' }).bgColor('error-light'),
              cm.transition('colors'),
            )}
          />
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('2xl'),
            cm.bgColor('error-light'),
            cm.borderWidth(),
            cm.borderColor('red-200'),
            cm.textColor('error'),
            cm.textSize('sm'),
          )}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }))}>
        <section
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(8), cm.stack(5))}
        >
          <article
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('editObjective.outcomeHeading', {}, { defaultValue: 'Outcome' })}
            </h2>
            <label className={cm.cn(cm.stack(1))}>
              <span
                className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}
                style={{ color: 'var(--color-heading-ink)' }}
              >
                {t('form.title', {}, { defaultValue: 'Title' })}
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'focus' }).bgColor('surface'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('indigo-500', 30),
                  cm.when({ on: 'focus' }).borderColor('indigo-500'),
                  cm.outline('none'),
                  cm.transition('all'),
                )}
              />
            </label>
            <label className={cm.cn(cm.stack(1))}>
              <span
                className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}
                style={{ color: 'var(--color-heading-ink)' }}
              >
                {t('editObjective.descriptionLabel', {}, { defaultValue: 'Why this matters' })}
              </span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'focus' }).bgColor('surface'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('indigo-500', 30),
                  cm.when({ on: 'focus' }).borderColor('indigo-500'),
                  cm.outline('none'),
                  cm.transition('all'),
                  cm.lineHeight('relaxed'),
                  cm.resize('none'),
                )}
              />
            </label>
          </article>

          <article
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <header className={cm.cn(cm.flex({ justify: 'between', align: 'center' }))}>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('editObjective.krsHeading', {}, { defaultValue: 'Key results' })}
              </h2>
              <button
                type="button"
                onClick={addKr}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('indigo-100'),
                  cm.textColor('indigo-700'),
                  cm.when({ on: 'hover' }).bgColor('indigo-200'),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>add</span>
                {t('editObjective.addKr', {}, { defaultValue: 'Add KR' })}
              </button>
            </header>
            <div className={cm.cn(cm.stack(3))}>
              {krs.map((kr, index) => (
                <div
                  key={kr.id}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.stack(3),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }))}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(
                        'editObjective.krIndex',
                        { index: index + 1 },
                        { defaultValue: 'KR {{index}}' },
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeKr(kr.id)}
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('error'),
                        cm.when({ on: 'hover' }).textColor('error'),
                        cm.transition('colors'),
                      )}
                    >
                      {t('common.remove', {}, { defaultValue: 'Remove' })}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={kr.title}
                    onChange={(e) => updateKr(kr.id, { title: e.target.value })}
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.bgColor('surface'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('indigo-500', 30),
                      cm.when({ on: 'focus' }).borderColor('indigo-500'),
                      cm.outline('none'),
                      cm.transition('all'),
                    )}
                  />
                  <div className={cm.cn(cm.grid({ cols: 4, gap: 'sm' }))}>
                    <select
                      value={kr.metricType}
                      onChange={(e) =>
                        updateKr(kr.id, { metricType: e.target.value as DraftKr['metricType'] })
                      }
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.bgColor('surface'),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('indigo-500', 30),
                        cm.when({ on: 'focus' }).borderColor('indigo-500'),
                        cm.outline('none'),
                        cm.transition('all'),
                      )}
                    >
                      <option value="percentage">
                        {t('keyResult.metrics.percent', {}, { defaultValue: '% percentage' })}
                      </option>
                      <option value="number">
                        {t('keyResult.metrics.number', {}, { defaultValue: 'Number' })}
                      </option>
                      <option value="currency">
                        {t('keyResult.metrics.currency', {}, { defaultValue: 'Currency $' })}
                      </option>
                      <option value="boolean">
                        {t('keyResult.metrics.boolean', {}, { defaultValue: 'Yes / No' })}
                      </option>
                    </select>
                    <input
                      type="number"
                      value={kr.startValue}
                      onChange={(e) => updateKr(kr.id, { startValue: e.target.value })}
                      placeholder={t('common.start', {}, { defaultValue: 'Start' })}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.tabularNumbers,
                        cm.bgColor('surface'),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('indigo-500', 30),
                        cm.when({ on: 'focus' }).borderColor('indigo-500'),
                        cm.outline('none'),
                        cm.transition('all'),
                      )}
                    />
                    <input
                      type="number"
                      value={kr.currentValue}
                      onChange={(e) => updateKr(kr.id, { currentValue: e.target.value })}
                      placeholder={t('nav.current', {}, { defaultValue: 'Current' })}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.tabularNumbers,
                        cm.bgColor('surface'),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('indigo-500', 30),
                        cm.when({ on: 'focus' }).borderColor('indigo-500'),
                        cm.outline('none'),
                        cm.transition('all'),
                      )}
                    />
                    <input
                      type="number"
                      value={kr.targetValue}
                      onChange={(e) => updateKr(kr.id, { targetValue: e.target.value })}
                      placeholder={t(
                        'editObjective.targetPlaceholder',
                        {},
                        { defaultValue: 'Target' },
                      )}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.tabularNumbers,
                        cm.bgColor('surface'),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('indigo-500', 30),
                        cm.when({ on: 'focus' }).borderColor('indigo-500'),
                        cm.outline('none'),
                        cm.transition('all'),
                      )}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>
        </section>

        <aside
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(4), cm.stack(4))}
        >
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.stack(3),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>history_edu</span>
              {t('editObjective.recentEditsHeading', {}, { defaultValue: 'Recent edits' })}
            </span>
            {audit.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t('editObjective.noEdits', {}, { defaultValue: 'No edits yet.' })}
              </p>
            ) : (
              <ul className={cm.cn(cm.stack(3))}>
                {audit.slice(0, 5).map((entry) => (
                  <li key={entry.id} className={cm.cn(cm.stack(1))}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                        cm.lineHeight('snug'),
                      )}
                    >
                      {entry.action} ·{' '}
                      {new Date(entry.occurred_at).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.w('full'),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.textColor('white'),
              cm.gradientDirection('br'),
              cm.gradientFrom('indigo-600'),
              cm.gradientTo('sky-500'),
              cm.shadow('lg'),
              cm.shadowColor('indigo-500', 30),
              cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
              cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
              cm.transition('transform'),
              cm.when({ on: 'disabled' }).opacity(60),
              cm.when({ on: 'disabled' }).cursor('not-allowed'),
            )}
          >
            {submitting
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>save</span>
          </button>
        </aside>
      </form>
    </div>
  )
}

export default EditObjective
