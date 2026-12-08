import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

const STAGE_DEFAULTS = [
  { key: 'sourced', defaultLabel: 'Sourced' },
  { key: 'screening', defaultLabel: 'Screening' },
  { key: 'interview', defaultLabel: 'Interview' },
  { key: 'offer', defaultLabel: 'Offer' },
  { key: 'hired', defaultLabel: 'Hired' },
] as const

interface TeamMember {
  id: string
  name: string
  email?: string
  role: string
}

export function NewJob() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [department, setDepartment] = useState('Engineering')
  const [location, setLocation] = useState('Remote (US)')
  const [employmentType, setEmploymentType] = useState('full_time')
  const [description, setDescription] = useState('')
  const [requirements, setRequirements] = useState('')
  const [salaryMin, setSalaryMin] = useState('')
  const [salaryMax, setSalaryMax] = useState('')
  const [aiScreening, setAiScreening] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [team, setTeam] = useState<TeamMember[] | null>(null)
  const [teamError, setTeamError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/settings/team')
      .then((res) => {
        if (!cancelled) setTeam(unwrapList<TeamMember>(res))
      })
      .catch(() => {
        if (!cancelled)
          setTeamError(t('newJob.teamError', {}, { defaultValue: 'Could not load hiring team.' }))
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) {
      setError(t('newJob.titleRequired', {}, { defaultValue: 'Job title is required.' }))
      return
    }
    setSaving(true)
    setError(null)
    try {
      const res = await http.post<{ id?: string }>('/api/jobs', {
        title,
        department,
        location,
        employment_type: employmentType,
        description,
        requirements: requirements
          .split('\n')
          .map((r) => r.trim())
          .filter(Boolean),
        salary_min: salaryMin ? Number(salaryMin) : null,
        salary_max: salaryMax ? Number(salaryMax) : null,
        ai_screening: aiScreening,
      })
      const created =
        ((res as { data?: { id?: string } }).data as { id?: string } | undefined) ??
        (res as { id?: string })
      track({ name: 'job.created', properties: { job_id: created?.id, title } })
      navigate('/jobs')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('newJob.failed', {}, { defaultValue: 'Could not save job.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-mol-id="page-new-job"
      className={cm.cn(
        cm.sp('py', 8),
        cm.stack(8),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.sp('pb', 24),
      )}
    >
      <header className={cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <Link
            to="/jobs"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary-container'),
              cm.transition('colors'),
            )}
          >
            ← {t('newJob.back', {}, { defaultValue: 'Back to jobs' })}
          </Link>
          <p
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('newJob.eyebrow', {}, { defaultValue: 'New role' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('newJob.heading', {}, { defaultValue: 'Post a job' })}
          </h1>
          <p
            className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'newJob.subheading',
              {},
              {
                defaultValue: 'Set the basics, configure the pipeline, and publish to your boards.',
              },
            )}
          </p>
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          aria-live="assertive"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.fontWeight('semibold'),
          )}
        >
          {error}
        </div>
      ) : null}

      <div
        className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'lg' }).gridColumns(12))}
      >
        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(8), cm.stack(6))}>
          <Section title={t('newJob.basicsHeading', {}, { defaultValue: 'Role basics' })}>
            <Field
              id="title"
              label={t('newJob.titleLabel', {}, { defaultValue: 'Job title' })}
              placeholder="Senior Backend Engineer"
              value={title}
              onChange={setTitle}
              required
            />
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(4),
                cm.when({ from: 'md' }).gridColumns(2),
              )}
            >
              <Field
                id="department"
                label={t('newJob.departmentLabel', {}, { defaultValue: 'Department' })}
                value={department}
                onChange={setDepartment}
              />
              <Field
                id="location"
                label={t('form.location', {}, { defaultValue: 'Location' })}
                value={location}
                onChange={setLocation}
              />
            </div>
            <SelectField
              id="employmentType"
              label={t('newJob.typeLabel', {}, { defaultValue: 'Employment type' })}
              value={employmentType}
              onChange={setEmploymentType}
              options={[
                {
                  value: 'full_time',
                  label: t('newJob.type.fullTime', {}, { defaultValue: 'Full-time' }),
                },
                {
                  value: 'part_time',
                  label: t('newJob.type.partTime', {}, { defaultValue: 'Part-time' }),
                },
                {
                  value: 'contract',
                  label: t('newJob.type.contract', {}, { defaultValue: 'Contract' }),
                },
              ]}
            />
          </Section>

          <Section
            title={t('newJob.descHeading', {}, { defaultValue: 'Description & requirements' })}
          >
            <TextArea
              id="description"
              label={t('newJob.descLabel', {}, { defaultValue: 'Role description' })}
              placeholder={t(
                'newJob.descPlaceholder',
                {},
                { defaultValue: 'Describe the role, ideal candidate, and impact…' },
              )}
              value={description}
              onChange={setDescription}
              rows={6}
            />
            <TextArea
              id="requirements"
              label={t('newJob.reqLabel', {}, { defaultValue: 'Requirements (one per line)' })}
              placeholder={'6+ years of backend experience\nStrong TypeScript / Node\n…'}
              value={requirements}
              onChange={setRequirements}
              rows={4}
            />
          </Section>

          <Section title={t('newJob.compHeading', {}, { defaultValue: 'Compensation' })}>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(4),
                cm.when({ from: 'md' }).gridColumns(2),
              )}
            >
              <Field
                id="salaryMin"
                type="number"
                label={t('newJob.salaryMin', {}, { defaultValue: 'Salary min (USD)' })}
                placeholder="160000"
                value={salaryMin}
                onChange={setSalaryMin}
              />
              <Field
                id="salaryMax"
                type="number"
                label={t('newJob.salaryMax', {}, { defaultValue: 'Salary max (USD)' })}
                placeholder="220000"
                value={salaryMax}
                onChange={setSalaryMax}
              />
            </div>
          </Section>
        </div>

        <aside className={cm.cn(cm.when({ from: 'lg' }).columnSpan(4), cm.stack(6))}>
          <Section title={t('newJob.stagesHeading', {}, { defaultValue: 'Pipeline stages' })}>
            <ul className={cm.stack(2)}>
              {STAGE_DEFAULTS.map((s, i) => (
                <li
                  key={s.key}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  <span>
                    <span
                      className={cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                        cm.sp('mr', 2),
                      )}
                    >
                      {i + 1}.
                    </span>
                    {t(`pipeline.stage.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                  </span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title={t('newJob.teamHeading', {}, { defaultValue: 'Hiring team' })}>
            {teamError ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{teamError}</p>
            ) : team === null ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t('newJob.teamLoading', {}, { defaultValue: 'Loading hiring team…' })}
              </p>
            ) : team.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'newJob.teamEmpty',
                  {},
                  { defaultValue: 'Invite teammates from Settings → Team.' },
                )}
              </p>
            ) : (
              <ul className={cm.stack(2)}>
                {team.map((m) => (
                  <li key={m.id} className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <span
                      className={cm.cn(
                        cm.h(9),
                        cm.w(9),
                        cm.display('grid'),
                        cm.placeItems('center'),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary', 10),
                        cm.textColor('primary'),
                        cm.fontWeight('bold'),
                      )}
                    >
                      {(m.name || ' ').charAt(0).toUpperCase()}
                    </span>
                    <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {m.name}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {m.role}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title={t('newJob.aiHeading', {}, { defaultValue: 'AI screening' })}>
            <label
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(3),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.cursor('pointer'),
              )}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('newJob.aiToggle', {}, { defaultValue: 'Auto-score new applicants' })}
                </p>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'newJob.aiHelp',
                    {},
                    {
                      defaultValue:
                        'Resumes ranked against requirements; recruiter reviews top matches first.',
                    },
                  )}
                </p>
              </div>
              <input
                type="checkbox"
                checked={aiScreening}
                onChange={(e) => setAiScreening(e.target.checked)}
                className={cm.cn(cm.cornerRadius('default'), cm.accentColor('primary'))}
              />
            </label>
          </Section>
        </aside>
      </div>

      {/* Sticky save bar */}
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.inset(0, 'x'),
          cm.when({ from: 'md' }).offset('left', 60),
          cm.zIndex(40),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface', 90),
          cm.backdropBlur('md'),
          cm.sp('px', 4),
          cm.when({ from: 'md' }).sp('px', 8),
          cm.sp('py', 4),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('end'),
          cm.gap(3),
        )}
      >
        <Link
          to="/jobs"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
          )}
        >
          {t('common.cancel', {}, { defaultValue: 'Cancel' })}
        </Link>
        <button
          type="submit"
          data-mol-id="newjob-submit"
          disabled={saving}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.shadow('md'),
            cm.shadowColor('primary', 20),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          {saving
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('newJob.publish', {}, { defaultValue: 'Publish job' })}
        </button>
      </div>
    </form>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const cm = getClassMap()
  return (
    <section
      className={cm.cn(
        cm.sp('p', 6),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.shadow('sm'),
      )}
    >
      <h2
        className={cm.cn(
          cm.sp('mb', 4),
          cm.textSize('sm'),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface'),
        )}
      >
        {title}
      </h2>
      <div className={cm.stack(4)}>{children}</div>
    </section>
  )
}

interface FieldProps {
  id: string
  type?: string
  label: string
  placeholder?: string
  value: string
  onChange: (v: string) => void
  required?: boolean
}

function Field({ id, type = 'text', label, placeholder, value, onChange, required }: FieldProps) {
  const cm = getClassMap()
  return (
    <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <input
        id={id}
        data-mol-id={`newjob-${id}`}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-lowest'),
          cm.textColor('on-surface'),
          cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
          cm.when({ on: 'focus' }).borderColor('primary'),
          cm.when({ on: 'focus' }).ring(2),
          cm.when({ on: 'focus' }).ringColor('primary', 20),
          cm.outline('none'),
          cm.transition('all'),
        )}
      />
    </div>
  )
}

function TextArea({
  id,
  label,
  placeholder,
  value,
  onChange,
  rows,
}: {
  id: string
  label: string
  placeholder?: string
  value: string
  onChange: (v: string) => void
  rows?: number
}) {
  const cm = getClassMap()
  return (
    <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows ?? 4}
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-lowest'),
          cm.textColor('on-surface'),
          cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
          cm.when({ on: 'focus' }).borderColor('primary'),
          cm.when({ on: 'focus' }).ring(2),
          cm.when({ on: 'focus' }).ringColor('primary', 20),
          cm.outline('none'),
          cm.transition('all'),
          cm.resize('y'),
        )}
      />
    </div>
  )
}

function SelectField({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  const cm = getClassMap()
  return (
    <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-lowest'),
          cm.textColor('on-surface'),
        )}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

export default NewJob
