import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { backendMetricType, type ObjectiveRow } from '../lib/api.js'

interface DraftKr {
  id: string
  title: string
  metricType: 'percentage' | 'number' | 'currency' | 'boolean'
  startValue: string
  targetValue: string
}

const EMPTY_KR = (): DraftKr => ({
  id: `draft-${Math.random().toString(36).slice(2, 8)}`,
  title: '',
  metricType: 'percentage',
  startValue: '',
  targetValue: '',
})

export function NewObjective() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [scope, setScope] = useState<'individual' | 'team' | 'company'>('individual')
  const [krs, setKrs] = useState<DraftKr[]>([EMPTY_KR(), EMPTY_KR()])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const updateKr = (id: string, patch: Partial<DraftKr>) =>
    setKrs((prev) => prev.map((k) => (k.id === id ? { ...k, ...patch } : k)))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setError(null)
    if (!title.trim()) {
      setError(
        t('newObjective.errorTitleRequired', {}, { defaultValue: 'Give your objective a title.' }),
      )
      return
    }
    setSubmitting(true)
    try {
      const objRes = await http.post<ObjectiveRow>('/api/objectives', {
        title: title.trim(),
        description: description.trim() || null,
        scope,
        status: 'on_track',
        progress: 0,
      })
      const created: ObjectiveRow | null = objRes.data ?? null
      if (!created?.id) {
        throw new Error('Backend did not return a created objective id')
      }
      const filledKrs = krs.filter((k) => k.title.trim())
      let position = 0
      for (const kr of filledKrs) {
        position += 1
        const metric = backendMetricType(kr.metricType)
        const start = metric === 'boolean' ? 0 : Number(kr.startValue || '0') || 0
        const target = metric === 'boolean' ? 1 : Number(kr.targetValue || '100') || 100
        await http.post('/api/key-results', {
          objective_id: created.id,
          title: kr.title.trim(),
          metric_type: metric,
          start_value: start,
          target_value: target,
          current_value: start,
          position,
          status: 'on_track',
        })
      }
      // Domain event (fire-and-forget; no-ops without an analytics provider).
      track({
        name: 'objective.created',
        properties: {
          objective_id: created.id,
          scope,
          key_result_count: filledKrs.length,
        },
      })
      navigate(`/objectives/${created.id}`)
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message)
          : 'Could not save objective.'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={cm.cn(cm.stack(8))}>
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
            {t('newObjective.eyebrow', {}, { defaultValue: 'New objective · Set the summit' })}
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
            {t('newObjective.heading', {}, { defaultValue: 'Define your next climb' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('xl'))}
          >
            {t(
              'newObjective.subheading',
              { appName: APP_NAME },
              {
                defaultValue:
                  'Aspirational outcome, 3–5 measurable KRs, and a cadence. {{appName}} will keep the team honest from there.',
              },
            )}
          </p>
        </div>
        <Link
          to="/objectives"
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
      </header>

      {error && (
        <div
          role="alert"
          data-testid="new-objective-error"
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
            <header className={cm.cn(cm.stack(1))}>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('newObjective.outcomeHeading', {}, { defaultValue: 'Outcome' })}
              </h2>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'newObjective.outcomeBody',
                  {},
                  {
                    defaultValue:
                      'Lead with a verb. Make it ambitious enough to feel uncomfortable.',
                  },
                )}
              </p>
            </header>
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
                placeholder={t(
                  'newObjective.titlePlaceholder',
                  {},
                  { defaultValue: 'Become the OKR product engineering loves' },
                )}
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
                {t('newObjective.descriptionLabel', {}, { defaultValue: 'Why this matters' })}
              </span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder={t(
                  'newObjective.descriptionPlaceholder',
                  {},
                  { defaultValue: 'Explain the strategic context in 2–3 sentences.' },
                )}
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
            <div className={cm.cn(cm.grid({ cols: 1, gap: 'md' }))}>
              <label className={cm.cn(cm.stack(1))}>
                <span
                  className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}
                  style={{ color: 'var(--color-heading-ink)' }}
                >
                  {t('newObjective.scopeLabel', {}, { defaultValue: 'Scope' })}
                </span>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as 'individual' | 'team' | 'company')}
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
                >
                  <option value="individual">
                    {t('objective.scopes.individual', {}, { defaultValue: 'Individual' })}
                  </option>
                  <option value="team">
                    {t('objective.scopes.team', {}, { defaultValue: 'Team' })}
                  </option>
                  <option value="company">
                    {t('objective.scopes.company', {}, { defaultValue: 'Company' })}
                  </option>
                </select>
              </label>
            </div>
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
              <div className={cm.cn(cm.stack(1))}>
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('newObjective.krsHeading', {}, { defaultValue: 'Key results' })}
                </h2>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'newObjective.krsBody',
                    {},
                    { defaultValue: '3–5 numeric, time-bound results that prove the objective.' },
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKrs((prev) => [...prev, EMPTY_KR()])}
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
                {t('newObjective.addKr', {}, { defaultValue: 'Add KR' })}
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
                        'newObjective.krIndex',
                        { index: index + 1 },
                        { defaultValue: 'KR {{index}}' },
                      )}
                    </span>
                    {krs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setKrs((prev) => prev.filter((k) => k.id !== kr.id))}
                        className={cm.cn(
                          // py: bare text button is ~16px tall — under the
                          // mobile tap-target floor (fleet-qa 2026-09-22).
                          cm.sp('my', -1),
                          cm.sp('py', 2),
                          cm.sp('px', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.textColor('error'),
                          cm.when({ on: 'hover' }).textColor('error'),
                          cm.transition('colors'),
                        )}
                      >
                        {t('common.remove', {}, { defaultValue: 'Remove' })}
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={kr.title}
                    onChange={(e) => updateKr(kr.id, { title: e.target.value })}
                    placeholder={t(
                      'newObjective.krTitlePlaceholder',
                      {},
                      { defaultValue: 'NPS from engineering admins ≥ 60' },
                    )}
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
                  <div className={cm.cn(cm.grid({ cols: 3, gap: 'sm' }))}>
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
                      disabled={kr.metricType === 'boolean'}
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
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                    />
                    <input
                      type="number"
                      value={kr.targetValue}
                      onChange={(e) => updateKr(kr.id, { targetValue: e.target.value })}
                      placeholder={t(
                        'newObjective.targetPlaceholder',
                        {},
                        { defaultValue: 'Target' },
                      )}
                      disabled={kr.metricType === 'boolean'}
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
                        cm.when({ on: 'disabled' }).opacity(50),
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
              cm.cornerRadius('2xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('indigo-50'),
              cm.gradientTo('sky-50'),
              cm.borderWidth(),
              cm.borderColor('indigo-100'),
            )}
          >
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('indigo-700'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>school</span>
              {t('newObjective.coachLabel', {}, { defaultValue: 'Coach reminders' })}
            </span>
            {/* Fixed dark ink — the card keeps its light indigo tint in dark
                mode, so theme-flipping `text-on-surface` would be unreadable. */}
            <ul
              className={cm.cn(
                cm.stack(2),
                cm.textSize('sm'),
                cm.textColor('indigo-950'),
                cm.lineHeight('relaxed'),
              )}
            >
              <li>
                {t(
                  'newObjective.tip1',
                  {},
                  { defaultValue: 'Lead with a verb: “Become…”, “Cut…”, “Win…”' },
                )}
              </li>
              <li>
                {t(
                  'newObjective.tip2',
                  {},
                  { defaultValue: 'KRs must be measurable — avoid “Improve X.”' },
                )}
              </li>
              <li>
                {t(
                  'newObjective.tip3',
                  {},
                  { defaultValue: '3–5 KRs is the sweet spot. More creates noise.' },
                )}
              </li>
            </ul>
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
              : t('newObjective.submit', {}, { defaultValue: 'Save objective' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>flag</span>
          </button>
        </aside>
      </form>
    </div>
  )
}

export default NewObjective
