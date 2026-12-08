import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

interface DealRecord {
  id: string
  title: string
  value: number
  currency: string
  stage: string
  probability: number
  contact_id: string | null
  company_id: string | null
  expected_close_date: string | null
  created_at: string
  updated_at: string
}

interface ContactBrief {
  id: string
  first_name: string | null
  last_name: string | null
  email: string | null
}

interface CompanyBrief {
  id: string
  name: string
}

interface ActivityBrief {
  id: string
  type: string
  subject: string
  description: string | null
  due_date: string | null
  deal_id: string | null
}

const STAGES = [
  'lead',
  'qualified',
  'proposal',
  'negotiation',
  'closed_won',
  'closed_lost',
] as const
type Stage = (typeof STAGES)[number]

const STAGE_LABELS: Record<Stage, string> = {
  lead: 'Lead',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  closed_won: 'Closed won',
  closed_lost: 'Closed lost',
}

export function DealDetailPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const navigate = useNavigate()

  const [deal, setDeal] = useState<DealRecord | null>(null)
  const [contact, setContact] = useState<ContactBrief | null>(null)
  const [company, setCompany] = useState<CompanyBrief | null>(null)
  const [activities, setActivities] = useState<ActivityBrief[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function load() {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const dealRes = await http.get<DealRecord>(`/api/deals/${id}`)
      const d = dealRes.data
      setDeal(d)
      const promises: Array<Promise<unknown>> = [
        d?.contact_id
          ? http
              .get<ContactBrief>(`/api/contacts/${d.contact_id}`)
              .then((r) => r.data ?? null)
              .catch(() => null)
          : Promise.resolve(null),
        d?.company_id
          ? http
              .get<CompanyBrief>(`/api/companies/${d.company_id}`)
              .then((r) => r.data ?? null)
              .catch(() => null)
          : Promise.resolve(null),
        http
          .get<ActivityBrief[]>(`/api/activities?deal_id=${id}`)
          .then((r) => (Array.isArray(r.data) ? r.data : []))
          .catch(() => [] as ActivityBrief[]),
      ]
      const [c, co, a] = await Promise.all(promises)
      setContact(c as ContactBrief | null)
      setCompany(co as CompanyBrief | null)
      setActivities(a as ActivityBrief[])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Deal not found')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load is defined inline and recreated each render; adding it would cause an infinite loop
  }, [id])

  const totalActivities = useMemo(() => activities.length, [activities])

  const stageLabel = (stage: string): string =>
    t(
      `pipeline.stage.${stage}`,
      {},
      { defaultValue: STAGE_LABELS[stage as Stage] ?? stage.replace('_', ' ') },
    )

  async function handleStageChange(newStage: Stage) {
    if (!deal) return
    setSaving(true)
    try {
      await http.patch<DealRecord>(`/api/deals/${deal.id}`, { stage: newStage })
      setDeal({ ...deal, stage: newStage })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update stage.')
    } finally {
      setSaving(false)
    }
  }

  // Confirmation is handled inline by the two-step ConfirmButton (arm →
  // confirm) — no blocking window.confirm dialog.
  async function handleDelete() {
    if (!deal) return
    try {
      await http.delete(`/api/deals/${deal.id}`)
      navigate('/deals')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete deal.')
    }
  }

  if (loading) {
    return (
      <div className={cm.textColor('on-surface-variant')}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }
  if (error || !deal) {
    return (
      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(3))}>
        <p>{error ?? t('dealDetail.notFound', {}, { defaultValue: 'Deal not found.' })}</p>
        <Link
          to="/deals"
          className={cm.cn(
            cm.textColor('primary'),
            cm.textDecoration('underline'),
            cm.textSize('sm'),
          )}
        >
          {t('dealDetail.back', {}, { defaultValue: 'Back to deals' })}
        </Link>
      </div>
    )
  }

  return (
    <div data-mol-id="deal-detail" className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(6))}>
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(3),
        )}
      >
        <div>
          <Link
            to="/deals"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            ← {t('dealDetail.back', {}, { defaultValue: 'All deals' })}
          </Link>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.sp('mt', 2),
            )}
          >
            {deal.title}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'dealDetail.summary',
              {
                value: Number(deal.value).toLocaleString(),
                currency: deal.currency || 'USD',
                probability: Math.round(Number(deal.probability) || 0),
              },
              { defaultValue: '${{value}} {{currency}} · {{probability}}% probability' },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex(), cm.gap(2), cm.flexWrap('wrap'))}>
          <select
            data-mol-id="deal-detail-stage"
            value={deal.stage}
            disabled={saving}
            onChange={(e) => handleStageChange(e.target.value as Stage)}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.bgColor('surface'),
            )}
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {stageLabel(s)}
              </option>
            ))}
          </select>
          <ConfirmButton
            data-mol-id="deal-detail-delete"
            label={t('common.delete', {}, { defaultValue: 'Delete' })}
            confirmLabel={t('dealDetail.confirmDelete', {}, { defaultValue: 'Delete this deal?' })}
            onConfirm={handleDelete}
            variant="outline"
            color="error"
          />
        </div>
      </header>

      <section
        className={cm.cn(
          cm.sp('p', 4),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 15),
          cm.bgColor('surface-container-lowest'),
        )}
      >
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
          {t('dealDetail.info', {}, { defaultValue: 'Information' })}
        </h2>
        <dl
          className={cm.cn(
            cm.flex(),
            cm.columnGap(8),
            cm.rowGap(3),
            cm.flexWrap('wrap'),
            cm.textSize('sm'),
          )}
        >
          <Field
            label={t('deals.col.stage', {}, { defaultValue: 'Stage' })}
            value={stageLabel(deal.stage)}
          />
          <Field
            label={t('deals.col.value', {}, { defaultValue: 'Value' })}
            value={`$${Number(deal.value).toLocaleString()}`}
          />
          <Field
            label={t('dealDetail.probability', {}, { defaultValue: 'Probability' })}
            value={`${Math.round(Number(deal.probability) || 0)}%`}
          />
          <Field
            label={t('dealDetail.expectedClose', {}, { defaultValue: 'Expected close' })}
            value={
              deal.expected_close_date
                ? new Date(deal.expected_close_date).toLocaleDateString()
                : null
            }
          />
          <Field
            label={t('form.contact', {}, { defaultValue: 'Contact' })}
            value={contactName(contact)}
          />
          <Field
            label={t('form.company', {}, { defaultValue: 'Company' })}
            value={company?.name ?? null}
          />
        </dl>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 4),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 15),
          cm.bgColor('surface-container-lowest'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 3))}>
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('dealDetail.activities', {}, { defaultValue: 'Activity timeline' })}
          </h2>
          <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {totalActivities}
          </span>
        </div>
        {activities.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'dealDetail.activitiesEmpty',
              {},
              { defaultValue: 'No activities yet for this deal.' },
            )}
          </p>
        ) : (
          <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
            {activities.map((a) => (
              <li
                key={a.id}
                data-mol-id="deal-detail-activity"
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-low'),
                )}
              >
                <div className={cm.cn(cm.fontWeight('semibold'), cm.textTransform('capitalize'))}>
                  {a.type}: {a.subject}
                </div>
                {a.description && (
                  <div
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {a.description}
                  </div>
                )}
                {a.due_date && (
                  <div
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {t(
                      'dealDetail.due',
                      { date: new Date(a.due_date).toLocaleString() },
                      { defaultValue: 'Due {{date}}' },
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function contactName(c: ContactBrief | null): string | null {
  if (!c) return null
  return `${c.first_name ?? ''} ${c.last_name ?? ''}`.trim() || c.email || null
}

interface FieldProps {
  label: string
  value: string | null | undefined
}

function Field({ label, value }: FieldProps) {
  const cm = getClassMap()
  return (
    <div className={cm.minW({ px: 160 })}>
      <dt
        className={cm.cn(
          cm.textSize('xs'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </dt>
      <dd
        className={cm.cn(
          cm.sp('mt', 1),
          cm.textColor('on-surface'),
          value ? '' : cm.textColor('on-surface-variant'),
        )}
      >
        {value ?? '—'}
      </dd>
    </div>
  )
}

export default DealDetailPage
export { DealDetailPage as DealDetail }
