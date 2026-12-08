/**
 * AgentLeadsPage — `/admin/leads`
 *
 * Lists buyer/renter contact requests addressed to the authenticated agent
 * (rows in the `leads` table where agent_id = session.userId). Includes a
 * status filter, a search box (matches name/email/property), and an
 * inline status update via PUT /api/leads/:id.
 *
 * Backend wiring:
 *   - GET /api/leads?status=...
 *   - PUT /api/leads/:id  { status }
 *   - DELETE /api/leads/:id
 */

import { useCallback, useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton, LoadErrorBanner } from '@molecule/app-ui-react'

import AdminShell from '../components/AdminShell.js'
import TopAppBar from '../components/TopAppBar.js'

interface Lead {
  id: string
  agent_id?: string
  property_id?: string | null
  name: string
  email: string
  phone?: string
  message?: string
  source?: string
  status: 'new' | 'contacted' | 'qualified' | 'lost'
  created_at?: string
}

const STATUS_OPTIONS: Array<Lead['status'] | 'all'> = [
  'all',
  'new',
  'contacted',
  'qualified',
  'lost',
]

function unwrapList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[]
  if (res && typeof res === 'object') {
    const inner = (res as { data?: unknown }).data
    if (Array.isArray(inner)) return inner as T[]
    if (inner && typeof inner === 'object' && Array.isArray((inner as { data?: unknown }).data)) {
      return (inner as { data: T[] }).data
    }
  }
  return []
}

function statusBadgeClass(status: Lead['status'], cm: ReturnType<typeof getClassMap>): string {
  switch (status) {
    case 'new':
      return cm.cn(cm.bgColor('secondary-container'), cm.textColor('on-secondary-container'))
    case 'contacted':
      return cm.cn(cm.bgColor('warning-light'), cm.textColor('warning'))
    case 'qualified':
      return cm.cn(cm.bgColor('success-light'), cm.textColor('success'))
    case 'lost':
      return cm.cn(cm.bgColor('rose-100'), cm.textColor('error'))
    default:
      return cm.cn(cm.bgColor('surface-secondary'), cm.textColor('foreground'))
  }
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n.charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function AgentLeadsPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<(typeof STATUS_OPTIONS)[number]>('all')
  const [busyId, setBusyId] = useState<string | null>(null)

  const fetchLeads = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const url =
        filter === 'all' ? '/api/leads?limit=200' : `/api/leads?status=${filter}&limit=200`
      const res = await http.get(url)
      setLeads(unwrapList<Lead>(res))
    } catch (err: unknown) {
      logError(err instanceof Error ? err : 'Failed to load leads')
      setError(t('leads.loadError', {}, { defaultValue: 'Unable to load leads.' }))
    } finally {
      setLoading(false)
    }
  }, [http, filter, t])

  useEffect(() => {
    fetchLeads()
  }, [fetchLeads])

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return leads
    return leads.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        (l.message ?? '').toLowerCase().includes(q),
    )
  }, [leads, search])

  const updateStatus = async (id: string, status: Lead['status']) => {
    setBusyId(id)
    const previous = leads
    setLeads((xs) => xs.map((l) => (l.id === id ? { ...l, status } : l)))
    try {
      await http.put(`/api/leads/${id}`, { status })
    } catch (err: unknown) {
      logError(err instanceof Error ? err : 'Failed to update lead status')
      setLeads(previous)
      alert(t('leads.updateError', {}, { defaultValue: 'Failed to update lead.' }))
    } finally {
      setBusyId(null)
    }
  }

  const deleteLead = async (id: string) => {
    setBusyId(id)
    const previous = leads
    setLeads((xs) => xs.filter((l) => l.id !== id))
    try {
      await http.delete(`/api/leads/${id}`)
      void track({ name: 'lead.deleted', properties: { lead_id: id } })
    } catch (err: unknown) {
      logError(err instanceof Error ? err : 'Failed to delete lead')
      setLeads(previous)
      alert(t('leads.deleteError', {}, { defaultValue: 'Failed to delete lead.' }))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <AdminShell
      rootMolId="page-agent-leads"
      className={cm.cn(cm.surface, cm.textColor('on-surface'))}
    >
      <h1 className={cm.srOnly}>{t('agentLeads.pageTitle', {}, { defaultValue: 'Leads' })}</h1>
      <TopAppBar />
      <div className={cm.cn(cm.sp('pr', 12), cm.sp('pl', 4), cm.sp('pb', 20), cm.sp('pt', 8))}>
        <div className={cm.stack(8)}>
          <header className={cm.cn(cm.flex({ justify: 'between', align: 'end' }))}>
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 1),
                  cm.textColor('on-surface'),
                )}
              >
                {t('leads.heading', {}, { defaultValue: 'Leads' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'leads.subheading',
                  {},
                  { defaultValue: 'Inquiries from prospective buyers and renters.' },
                )}
              </p>
            </div>
            <div
              className={cm.cn(cm.fontWeight('bold'), cm.textSize('xl'), cm.textColor('success'))}
            >
              {leads.length}
            </div>
          </header>

          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.flexWrap('wrap'))}>
            <div className={cm.cn(cm.flexFactor(1), cm.minW(64), cm.position('relative'))}>
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.position('absolute'),
                  cm.offset('left', 3),
                  cm.offset('top', '1/2'),
                  cm.translateY('-1/2'),
                  cm.textColor('outline'),
                )}
              >
                search
              </span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={cm.cn(
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.w('full'),
                  cm.sp('pl', 10),
                  cm.sp('pr', 4),
                  cm.roundedFull,
                  cm.bgColor('surface-container-low'),
                  cm.borderStyle('none'),
                  cm.when({ on: 'focus' }).ring(1),
                  cm.when({ on: 'focus' }).ringColor('primary', 20),
                  cm.transition('all'),
                )}
                placeholder={t('leads.searchPlaceholder', {}, { defaultValue: 'Search leads…' })}
                type="text"
                data-mol-id="leads-search"
              />
            </div>
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt}
                onClick={() => setFilter(opt)}
                data-mol-id={`filter-${opt}`}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.transition('colors'),
                  filter === opt
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.bgColor('surface-container-highest'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('success-light'),
                      ),
                )}
              >
                {opt === 'all' ? t('status.all', {}, { defaultValue: 'All' }) : opt}
              </button>
            ))}
          </div>

          {loading ? (
            <div
              className={cm.cn(cm.flex({ justify: 'center', align: 'center' }), cm.sp('py', 16))}
            >
              <div
                className={cm.cn(
                  cm.w(8),
                  cm.h(8),
                  cm.roundedFull,
                  cm.borderWidth(4),
                  cm.borderColor('emerald-600'),
                  cm.borderColor('transparent', 'top'),
                  cm.animation('spin'),
                )}
                aria-label={t('common.loading', {}, { defaultValue: 'Loading' })}
              />
            </div>
          ) : error ? (
            <LoadErrorBanner message={error} onRetry={fetchLeads} />
          ) : filteredLeads.length === 0 ? (
            <div
              className={cm.cn(
                cm.sp('p', 12),
                cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface-variant'),
                cm.textAlign('center'),
              )}
              data-mol-id="empty-leads"
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.textColor('success', 30))}
              >
                inbox
              </span>
              <p
                className={cm.cn(cm.fontWeight('bold'), cm.textSize('xl'), cm.textColor('success'))}
              >
                {leads.length === 0
                  ? t('leads.emptyTitle', {}, { defaultValue: 'No leads yet' })
                  : t('leads.noMatchTitle', {}, { defaultValue: 'No leads match your search' })}
              </p>
              <p className={cm.cn(cm.textSize('sm'))}>
                {leads.length === 0
                  ? t(
                      'leads.emptyHint',
                      {},
                      {
                        defaultValue:
                          'When prospects submit a contact form on your listings, they appear here.',
                      },
                    )
                  : t(
                      'leads.noMatchHint',
                      {},
                      { defaultValue: 'Try a different search or status.' },
                    )}
              </p>
            </div>
          ) : (
            <section className={cm.stack(3)} data-mol-id="leads-list">
              {filteredLeads.map((lead) => (
                <article
                  key={lead.id}
                  data-mol-id={`lead-card-${lead.id}`}
                  className={cm.cn(
                    cm.grid({ cols: 12 }),
                    cm.sp('p', 6),
                    cm.columnGap(4),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('xl'),
                    cm.shadow('sm'),
                    cm.borderWidth(),
                    cm.borderColor('border'),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('shadow'),
                    cm.alignItems('center'),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.columnSpan(3))}>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.h(10),
                        cm.w(10),
                        cm.roundedFull,
                        cm.fontWeight('bold'),
                        cm.textSize('sm'),
                        cm.bgColor('primary-container'),
                        cm.textColor('on-primary-container'),
                      )}
                    >
                      {getInitials(lead.name)}
                    </div>
                    <div>
                      <h3
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textSize('sm'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {lead.name}
                      </h3>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {lead.email}
                      </p>
                    </div>
                  </div>
                  <div className={cm.cn(cm.columnSpan(3))}>
                    {lead.message ? (
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.lineClamp(2),
                        )}
                      >
                        {lead.message}
                      </p>
                    ) : (
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.italic,
                        )}
                      >
                        {t('leads.noMessage', {}, { defaultValue: '(no message)' })}
                      </p>
                    )}
                  </div>
                  <div className={cm.cn(cm.columnSpan(2))}>
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.cornerRadius('md'),
                        cm.fontWeight('bold'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        statusBadgeClass(lead.status, cm),
                      )}
                    >
                      {lead.status}
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.columnSpan(2),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {lead.created_at
                      ? new Date(lead.created_at).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : ''}
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ justify: 'end', gap: 'sm', align: 'center' }),
                      cm.columnSpan(2),
                    )}
                  >
                    <select
                      disabled={busyId === lead.id}
                      value={lead.status}
                      onChange={(e) => updateStatus(lead.id, e.target.value as Lead['status'])}
                      data-mol-id={`status-select-${lead.id}`}
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.bgColor('surface-container-low'),
                        cm.borderWidth(),
                        cm.borderColor('border'),
                        cm.cornerRadius('md'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      <option value="new">new</option>
                      <option value="contacted">contacted</option>
                      <option value="qualified">qualified</option>
                      <option value="lost">lost</option>
                    </select>
                    <ConfirmButton
                      label={t('leads.delete', {}, { defaultValue: 'Delete lead' })}
                      confirmLabel={t(
                        'leads.deleteConfirm',
                        {},
                        { defaultValue: 'Delete this lead?' },
                      )}
                      onConfirm={() => deleteLead(lead.id)}
                      disabled={busyId === lead.id}
                      color="error"
                      size="sm"
                      disarmSeconds={5}
                      data-mol-id={`delete-lead-${lead.id}`}
                    />
                  </div>
                </article>
              ))}
            </section>
          )}
        </div>
      </div>
    </AdminShell>
  )
}

export default AgentLeadsPage
export { AgentLeadsPage, AgentLeadsPage as AgentLeadsPagePage }
