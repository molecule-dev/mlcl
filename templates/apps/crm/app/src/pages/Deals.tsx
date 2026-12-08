import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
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
  owner_id: string
}

interface CompanyRecord {
  id: string
  name: string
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

function formatCurrency(value: number | null | undefined, currency = 'USD'): string {
  const n = Number(value ?? 0)
  if (!Number.isFinite(n)) return '—'
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(n)
  } catch (_error) {
    // Intl.NumberFormat failed (e.g. unsupported locale); use plain fallback
    return `$${Math.round(n).toLocaleString()}`
  }
}

function stageTone(stage: string): string {
  const cm = getClassMap()
  switch (stage) {
    case 'lead':
      return cm.cn(cm.bgColor('surface-container-high'), cm.textColor('on-surface-variant'))
    case 'qualified':
      return cm.cn(cm.bgColor('secondary-container'), cm.textColor('on-secondary-container'))
    case 'proposal':
      return cm.cn(cm.bgColor('tertiary-container'), cm.textColor('on-tertiary-container'))
    case 'negotiation':
      return cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary-container'))
    case 'closed_won':
      return cm.cn(cm.bgColor('success-light'), cm.textColor('success'))
    case 'closed_lost':
      return cm.cn(cm.bgColor('rose-100'), cm.textColor('error'))
    default:
      return cm.cn(cm.bgColor('surface-container-high'), cm.textColor('on-surface-variant'))
  }
}

export function DealsPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [deals, setDeals] = useState<DealRecord[]>([])
  const [companies, setCompanies] = useState<CompanyRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stageFilter, setStageFilter] = useState<'all' | Stage>('all')
  const [draftOpen, setDraftOpen] = useState(false)
  const [draft, setDraft] = useState({
    title: '',
    value: '',
    stage: 'lead' as Stage,
    probability: '20',
    company_id: '',
  })
  const [submitting, setSubmitting] = useState(false)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const [dealsRes, companiesRes] = await Promise.all([
        http.get<DealRecord[]>('/api/deals'),
        http.get<CompanyRecord[]>('/api/companies'),
      ])
      setDeals(Array.isArray(dealsRes.data) ? dealsRes.data : [])
      setCompanies(Array.isArray(companiesRes.data) ? companiesRes.data : [])
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to load deals.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load is defined inline and recreated each render; adding it would cause an infinite loop
  }, [])

  const companyName = useMemo(() => {
    const map = new Map<string, string>()
    for (const c of companies) map.set(c.id, c.name)
    return map
  }, [companies])

  const filtered = useMemo(() => {
    if (stageFilter === 'all') return deals
    return deals.filter((d) => d.stage === stageFilter)
  }, [deals, stageFilter])

  const stats = useMemo(() => {
    const open = deals.filter((d) => !d.stage.startsWith('closed_'))
    const won = deals.filter((d) => d.stage === 'closed_won')
    return {
      openCount: open.length,
      openValue: open.reduce((sum, d) => sum + Number(d.value || 0), 0),
      wonCount: won.length,
      wonValue: won.reduce((sum, d) => sum + Number(d.value || 0), 0),
      total: deals.length,
    }
  }, [deals])

  const stageBuckets = useMemo(() => {
    return STAGES.map((stage) => ({
      stage,
      deals: deals.filter((d) => d.stage === stage),
    }))
  }, [deals])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.title.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      const created = await http.post<DealRecord>('/api/deals', {
        title: draft.title.trim(),
        value: Number(draft.value) || 0,
        stage: draft.stage,
        probability: Number(draft.probability) || 0,
        company_id: draft.company_id || null,
      })
      track({
        name: 'deal.created',
        properties: {
          dealId: created.data?.id,
          stage: draft.stage,
          value: Number(draft.value) || 0,
        },
      })
      setDraft({ title: '', value: '', stage: 'lead', probability: '20', company_id: '' })
      setDraftOpen(false)
      await load()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create deal.'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleStageChange(deal: DealRecord, stage: Stage) {
    if (deal.stage === stage) return
    try {
      await http.patch<DealRecord>(`/api/deals/${deal.id}`, { stage })
      track({
        name: 'deal.stage_changed',
        properties: {
          dealId: deal.id,
          fromStage: deal.stage,
          toStage: stage,
          value: Number(deal.value || 0),
        },
      })
      await load()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to move deal.'
      setError(msg)
    }
  }

  // Confirmation is handled inline by the two-step ConfirmButton (arm →
  // confirm) — no blocking window.confirm dialog.
  async function handleDelete(id: string) {
    try {
      await http.delete(`/api/deals/${id}`)
      track({ name: 'deal.deleted', properties: { dealId: id } })
      await load()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete deal.'
      setError(msg)
    }
  }

  const stageLabel = (stage: Stage): string =>
    t(`pipeline.stage.${stage}`, {}, { defaultValue: STAGE_LABELS[stage] })

  return (
    <div
      aria-label={t('deals.pageLabel', {}, { defaultValue: 'Deals' })}
      className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(6))}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <div>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('deals.title', {}, { defaultValue: 'Deals Pipeline' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            <span data-mol-id="deals-open-value">{formatCurrency(stats.openValue)}</span>{' '}
            {t('deals.openAcrossLabel', {}, { defaultValue: 'open across' })}{' '}
            <span data-mol-id="deals-open-count">{stats.openCount}</span>{' '}
            {stats.openCount === 1
              ? t('deals.dealSingularLabel', {}, { defaultValue: 'deal ·' })
              : t('deals.dealPluralLabel', {}, { defaultValue: 'deals ·' })}{' '}
            <span data-mol-id="deals-won-count">{stats.wonCount}</span>{' '}
            {t('deals.wonLabel', {}, { defaultValue: 'won' })} (
            <span data-mol-id="deals-won-value">{formatCurrency(stats.wonValue)}</span>)
          </p>
        </div>
        <button
          type="button"
          data-mol-id="deals-new"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('lg'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
          )}
          onClick={() => setDraftOpen((v) => !v)}
        >
          {draftOpen
            ? t('common.cancel', {}, { defaultValue: 'Cancel' })
            : t('deals.newDeal', {}, { defaultValue: 'New deal' })}
        </button>
      </header>

      {error && (
        <div
          role="alert"
          data-mol-id="deals-error"
          className={cm.cn(
            cm.sp('p', 3),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
        >
          {error}
        </div>
      )}

      {draftOpen && (
        <form
          onSubmit={handleCreate}
          data-mol-id="deals-form"
          className={cm.cn(
            cm.sp('p', 4),
            cm.flex({ direction: 'col' }),
            cm.gap(3),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.bgColor('surface-container-low'),
          )}
        >
          <div className={cm.cn(cm.flex(), cm.gap(3), cm.flexWrap('wrap'))}>
            <input
              required
              data-mol-id="deals-title"
              placeholder={t('deals.fieldTitle', {}, { defaultValue: 'Deal title' }) as string}
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.flexFactor(1),
                cm.minW({ px: 200 }),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.bgColor('surface'),
              )}
            />
            <input
              type="number"
              min="0"
              step="100"
              data-mol-id="deals-value"
              placeholder={t('deals.fieldValue', {}, { defaultValue: 'Value (USD)' }) as string}
              value={draft.value}
              onChange={(e) => setDraft((d) => ({ ...d, value: e.target.value }))}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.w(36),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.bgColor('surface'),
              )}
            />
            <select
              data-mol-id="deals-stage"
              value={draft.stage}
              onChange={(e) => setDraft((d) => ({ ...d, stage: e.target.value as Stage }))}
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
            <select
              data-mol-id="deals-company"
              value={draft.company_id}
              onChange={(e) => setDraft((d) => ({ ...d, company_id: e.target.value }))}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.bgColor('surface'),
                cm.minW({ px: 160 }),
              )}
            >
              <option value="">
                {t('deals.fieldCompany', {}, { defaultValue: 'No company' })}
              </option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <button
              type="submit"
              data-mol-id="deals-submit"
              disabled={submitting || !draft.title.trim()}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {submitting
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('deals.create', {}, { defaultValue: 'Create deal' })}
            </button>
          </div>
        </form>
      )}

      <div className={cm.cn(cm.flex(), cm.gap(2), cm.flexWrap('wrap'))}>
        <button
          type="button"
          onClick={() => setStageFilter('all')}
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            stageFilter === 'all'
              ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
              : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant')),
          )}
        >
          {t('status.all', {}, { defaultValue: 'All' })} ({stats.total})
        </button>
        {STAGES.map((s) => {
          const count = deals.filter((d) => d.stage === s).length
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStageFilter(s)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                stageFilter === s
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant')),
              )}
            >
              {stageLabel(s)} ({count})
            </button>
          )
        })}
      </div>

      {loading ? (
        <div data-mol-id="deals-loading" className={cm.textColor('on-surface-variant')}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </div>
      ) : filtered.length === 0 ? (
        <div
          data-mol-id="deals-empty"
          className={cm.cn(
            cm.sp('p', 8),
            cm.textAlign('center'),
            cm.textColor('on-surface-variant'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          {t('deals.empty', {}, { defaultValue: 'No deals yet. Create your first deal above.' })}
        </div>
      ) : (
        <div
          data-mol-id="deals-table"
          className={cm.cn(
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 15),
            cm.bgColor('surface-container-lowest'),
            cm.overflow('hidden'),
          )}
        >
          <table className={cm.cn(cm.w('full'), cm.textSize('sm'))}>
            <thead
              className={cm.cn(
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface-variant'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              <tr>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('form.title', {}, { defaultValue: 'Title' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('deals.col.value', {}, { defaultValue: 'Value' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('deals.col.stage', {}, { defaultValue: 'Stage' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('form.company', {}, { defaultValue: 'Company' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                  {t('nav.actions', {}, { defaultValue: 'Actions' })}
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((deal) => (
                <tr
                  key={deal.id}
                  data-mol-id="deals-row"
                  data-deal-id={deal.id}
                  className={cm.cn(
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 10),
                  )}
                >
                  <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.fontWeight('semibold'))}>
                    <Link
                      to={`/deals/${deal.id}`}
                      className={cm.cn(
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                      data-mol-id="deals-row-title"
                    >
                      {deal.title}
                    </Link>
                  </td>
                  <td
                    className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}
                    data-mol-id="deals-row-value"
                  >
                    {formatCurrency(deal.value, deal.currency || 'USD')}
                  </td>
                  <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                    <select
                      value={deal.stage}
                      data-mol-id="deals-row-stage"
                      onChange={(e) => handleStageChange(deal, e.target.value as Stage)}
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 2),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.cornerRadius('full'),
                        cm.borderWidth(0),
                        cm.cursor('pointer'),
                        stageTone(deal.stage),
                      )}
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>
                          {stageLabel(s)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {deal.company_id ? (companyName.get(deal.company_id) ?? '—') : '—'}
                  </td>
                  <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    <ConfirmButton
                      data-mol-id="deals-delete"
                      label={t('common.delete', {}, { defaultValue: 'Delete' })}
                      confirmLabel={t(
                        'deals.confirmDelete',
                        {},
                        { defaultValue: 'Delete this deal?' },
                      )}
                      onConfirm={() => handleDelete(deal.id)}
                      variant="ghost"
                      color="error"
                      size="sm"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section
        data-mol-id="deals-kanban"
        className={cm.cn(cm.flex(), cm.gap(4), cm.overflow('auto', 'x'), cm.sp('pb', 2))}
      >
        {stageBuckets.map((bucket) => (
          <div
            key={bucket.stage}
            data-mol-id={`deals-stage-${bucket.stage}`}
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.minW({ px: 240 }),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.sp('p', 3),
              cm.gap(2),
            )}
          >
            <header
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('px', 1),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
                cm.fontWeight('bold'),
              )}
            >
              <span>{stageLabel(bucket.stage)}</span>
              <span>{bucket.deals.length}</span>
            </header>
            {bucket.deals.length === 0 ? (
              <div
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant', 70),
                  cm.textAlign('center'),
                )}
              >
                —
              </div>
            ) : (
              bucket.deals.map((deal) => (
                <article
                  key={deal.id}
                  data-mol-id="deals-kanban-card"
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                  )}
                >
                  <div className={cm.cn(cm.fontWeight('semibold'), cm.textTruncate)}>
                    {deal.title}
                  </div>
                  <div className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {formatCurrency(deal.value, deal.currency || 'USD')}
                  </div>
                </article>
              ))
            )}
          </div>
        ))}
      </section>
    </div>
  )
}

export default DealsPage
export { DealsPage as Deals }
