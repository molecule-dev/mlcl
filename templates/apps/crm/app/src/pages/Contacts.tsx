import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

interface ContactRecord {
  id: string
  first_name: string | null
  last_name: string | null
  email: string | null
  phone: string | null
  title: string | null
  company_id: string | null
  source: string | null
  created_at: string
  updated_at: string
}

interface CompanyRecord {
  id: string
  name: string
}

const CREATE_SOURCE_OPTIONS = [
  { value: 'website', labelKey: 'contacts.source.website', labelDefault: 'Website' },
  { value: 'referral', labelKey: 'contacts.source.referral', labelDefault: 'Referral' },
  {
    value: 'cold_outreach',
    labelKey: 'contacts.source.coldOutreach',
    labelDefault: 'Cold outreach',
  },
  { value: 'event', labelKey: 'contacts.source.event', labelDefault: 'Event' },
]

function getInitials(first: string | null, last: string | null, email: string | null): string {
  const f = first?.[0] ?? ''
  const l = last?.[0] ?? ''
  if (f || l) return `${f}${l}`.toUpperCase()
  return (email?.[0] ?? '?').toUpperCase()
}

function fullName(c: ContactRecord): string {
  const name = `${c.first_name ?? ''} ${c.last_name ?? ''}`.trim()
  return name || c.email || 'Unnamed contact'
}

function sourceTone(_cm: ReturnType<typeof getClassMap>, source: string | null): string {
  const cm = getClassMap()
  switch (source) {
    case 'referral':
      return cm.cn(cm.bgColor('tertiary-container'), cm.textColor('on-tertiary-container'))
    case 'event':
      return cm.cn(cm.bgColor('secondary-container'), cm.textColor('on-secondary-container'))
    case 'cold_outreach':
      return cm.cn(cm.bgColor('surface-container-high'), cm.textColor('on-surface-variant'))
    case 'website':
    default:
      return cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary-container'))
  }
}

function formatRelative(timestamp: string | null): string {
  if (!timestamp) return '—'
  const then = new Date(timestamp).getTime()
  const now = Date.now()
  const diff = now - then
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  return new Date(timestamp).toLocaleDateString()
}

export function ContactsPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [searchParams] = useSearchParams()

  const listRoute = useListRoute({ filters: { q: {} } })
  const [contacts, setContacts] = useState<ContactRecord[]>([])
  const [companies, setCompanies] = useState<CompanyRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch, fillSearch] = useForm({
    defaultValues: { value: listRoute.filters.q ?? '' },
    resetKey: JSON.stringify([searchParams.toString()]),
  }).asState('value')
  const [sourceFilter, setSourceFilter] = useState<string>('all')
  const [showCreate, setShowCreate] = useState(searchParams.get('new') === '1')
  const [draft, setDraft] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    title: '',
    company_id: '',
    source: 'website',
  })
  const [submitting, setSubmitting] = useState(false)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const [contactsResp, companiesResp] = await Promise.all([
        http.get<ContactRecord[]>('/api/contacts'),
        http.get<CompanyRecord[]>('/api/companies'),
      ])
      setContacts(Array.isArray(contactsResp.data) ? contactsResp.data : [])
      setCompanies(Array.isArray(companiesResp.data) ? companiesResp.data : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contacts')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load is defined inline and recreated each render; adding it would cause an infinite loop
  }, [])

  // Keep the topbar search + "Add Contact" button working while this page is
  // already mounted (in-app navigation only changes the query string).
  useEffect(() => {
    const q = listRoute.filters.q ?? null
    if (q !== null) fillSearch(q)
    if (searchParams.get('new') === '1') setShowCreate(true)
  }, [fillSearch, listRoute.filters.q, searchParams])

  // Sources present in the data drive the filter (fixtures/imports may use
  // values beyond the curated create-form set, e.g. "conference").
  const sourceOptions = useMemo(() => {
    const seen = new Set<string>()
    for (const c of contacts) {
      if (c.source) seen.add(c.source)
    }
    return Array.from(seen).sort()
  }, [contacts])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return contacts.filter((c) => {
      if (sourceFilter !== 'all' && c.source !== sourceFilter) return false
      if (!q) return true
      const haystack = [
        c.first_name,
        c.last_name,
        c.email,
        c.phone,
        c.title,
        companies.find((co) => co.id === c.company_id)?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [contacts, companies, search, sourceFilter])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      const payload = {
        ...draft,
        company_id: draft.company_id || null,
        title: draft.title || null,
        phone: draft.phone || null,
      }
      const created = await http.post<{ id?: string }>('/api/contacts', payload)
      track({
        name: 'contact.created',
        properties: { contactId: created.data?.id, source: payload.source },
      })
      setDraft({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        title: '',
        company_id: '',
        source: 'website',
      })
      setShowCreate(false)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create contact')
    } finally {
      setSubmitting(false)
    }
  }

  // Confirmation is handled inline by the two-step ConfirmButton (arm →
  // confirm) — no blocking window.confirm dialog.
  async function handleDelete(id: string) {
    try {
      await http.delete(`/api/contacts/${id}`)
      track({ name: 'contact.deleted', properties: { contactId: id } })
      setContacts((prev) => prev.filter((c) => c.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete contact')
    }
  }

  return (
    <div data-mol-id="contacts-page" className={cm.stack(6)}>
      <div
        className={cm.cn(cm.flex({ align: 'center', justify: 'between', wrap: 'wrap' }), cm.gap(4))}
      >
        <div>
          <h1
            className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            {t('contacts.heading', {}, { defaultValue: 'Contacts' })}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'contacts.subheading',
              { count: contacts.length },
              {
                defaultValue: `${contacts.length} contact${contacts.length === 1 ? '' : 's'} in your workspace`,
              },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(3), cm.flexWrap('wrap'))}>
          <input
            data-mol-id="contacts-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('contacts.searchPlaceholder', {}, { defaultValue: 'Search…' })}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.w('full'),
              cm.when({ from: 'sm' }).w('auto'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-low'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary'),
            )}
          />
          <select
            data-mol-id="contacts-source-filter"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-low'),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary'),
            )}
          >
            <option value="all">
              {t('contacts.allSources', {}, { defaultValue: 'All sources' })}
            </option>
            {sourceOptions.map((source) => (
              <option key={source} value={source}>
                {source.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
          <button
            type="button"
            data-mol-id="contacts-create-toggle"
            onClick={() => setShowCreate((s) => !s)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('xl'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).opacity(90),
            )}
          >
            {showCreate
              ? t('common.cancel', {}, { defaultValue: 'Cancel' })
              : t('contacts.add', {}, { defaultValue: '+ Add Contact' })}
          </button>
        </div>
      </div>

      {error && (
        <div
          data-mol-id="contacts-error"
          role="alert"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
        >
          {error}
        </div>
      )}

      {showCreate && (
        <form
          data-mol-id="contacts-create-form"
          onSubmit={handleCreate}
          className={cm.cn(
            cm.sp('p', 4),
            cm.stack(3),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-low'),
            cm.ring(1),
            cm.ringColor('outline-variant'),
          )}
        >
          <div className={cm.cn(cm.grid({ cols: 2, gap: 3 }))}>
            <input
              required
              data-mol-id="contact-firstName"
              placeholder={t('form.firstName', {}, { defaultValue: 'First name' })}
              value={draft.first_name}
              onChange={(e) => setDraft((d) => ({ ...d, first_name: e.target.value }))}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
              )}
            />
            <input
              data-mol-id="contact-lastName"
              placeholder={t('form.lastName', {}, { defaultValue: 'Last name' })}
              value={draft.last_name}
              onChange={(e) => setDraft((d) => ({ ...d, last_name: e.target.value }))}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
              )}
            />
            <input
              type="email"
              required
              data-mol-id="contact-email"
              placeholder={t('form.email', {}, { defaultValue: 'Email' })}
              value={draft.email}
              onChange={(e) => setDraft((d) => ({ ...d, email: e.target.value }))}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
              )}
            />
            <input
              data-mol-id="contact-phone"
              placeholder={t('form.phone', {}, { defaultValue: 'Phone' })}
              value={draft.phone}
              onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
              )}
            />
            <input
              data-mol-id="contact-title"
              placeholder={t('contacts.title', {}, { defaultValue: 'Job title' })}
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
              )}
            />
            <select
              data-mol-id="contact-company"
              value={draft.company_id}
              onChange={(e) => setDraft((d) => ({ ...d, company_id: e.target.value }))}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
              )}
            >
              <option value="">
                {t('contacts.noCompany', {}, { defaultValue: 'No company' })}
              </option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'end' }), cm.gap(2))}>
            <select
              data-mol-id="contact-source"
              value={draft.source}
              onChange={(e) => setDraft((d) => ({ ...d, source: e.target.value }))}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
              )}
            >
              {CREATE_SOURCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(opt.labelKey, {}, { defaultValue: opt.labelDefault })}
                </option>
              ))}
            </select>
            <button
              type="submit"
              data-mol-id="contact-create-submit"
              disabled={submitting}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {submitting
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('contacts.save', {}, { defaultValue: 'Save contact' })}
            </button>
          </div>
        </form>
      )}

      <div
        data-mol-id="contacts-table-card"
        className={cm.cn(
          // `relative` gives the sr-only header label (position:absolute) this
          // card as its containing block — uncontained, it escapes the
          // overflow-x scroll and widens the whole document on mobile.
          cm.position('relative'),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-low'),
          cm.ring(1),
          cm.ringColor('outline-variant'),
          cm.overflow('auto', 'x'),
        )}
      >
        <table className={cm.cn(cm.w('full'), cm.textAlign('left'), cm.tableBorders('collapse'))}>
          <thead>
            <tr className={cm.textColor('on-surface-variant')}>
              <th
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                )}
              >
                {t('form.name', {}, { defaultValue: 'Name' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                )}
              >
                {t('form.company', {}, { defaultValue: 'Company' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                )}
              >
                {t('form.email', {}, { defaultValue: 'Email' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                )}
              >
                {t('form.phone', {}, { defaultValue: 'Phone' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                )}
              >
                {t('contacts.col.updated', {}, { defaultValue: 'Updated' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                )}
              >
                {t('contacts.col.source', {}, { defaultValue: 'Source' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                )}
              >
                <span className={cm.srOnly}>
                  {t('nav.actions', {}, { defaultValue: 'Actions' })}
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td
                  colSpan={7}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 8),
                    cm.textCenter,
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                  data-mol-id="contacts-loading"
                >
                  {t('contacts.loading', {}, { defaultValue: 'Loading contacts…' })}
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 12),
                    cm.textCenter,
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                  data-mol-id="contacts-empty"
                >
                  {contacts.length === 0
                    ? t(
                        'contacts.empty',
                        {},
                        { defaultValue: 'No contacts yet. Add your first one to get started.' },
                      )
                    : t(
                        'contacts.noResults',
                        {},
                        { defaultValue: 'No contacts match your filters.' },
                      )}
                </td>
              </tr>
            )}
            {!loading &&
              filtered.map((c) => {
                const company = companies.find((co) => co.id === c.company_id)
                return (
                  <tr
                    key={c.id}
                    data-mol-id="contact-row"
                    data-contact-id={c.id}
                    className={cm.cn(
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    )}
                  >
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                      <Link
                        to={`/contacts/${c.id}`}
                        className={cm.cn(cm.flex({ align: 'center' }), cm.gap(3), 'group')}
                      >
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.w(8),
                            cm.h(8),
                            cm.roundedFull,
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.bgColor('primary-container'),
                            cm.textColor('on-primary-container'),
                          )}
                        >
                          {getInitials(c.first_name, c.last_name, c.email)}
                        </span>
                        <span className={cm.stack(0)}>
                          <span
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.fontWeight('semibold'),
                              cm.textColor('on-surface'),
                              cm.when({ group: 'hover' }).textDecoration('underline'),
                            )}
                          >
                            {fullName(c)}
                          </span>
                          {c.title && (
                            <span
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.textColor('on-surface-variant'),
                              )}
                            >
                              {c.title}
                            </span>
                          )}
                        </span>
                      </Link>
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {company ? (
                        <Link
                          to={`/companies/${company.id}`}
                          className={cm.when({ on: 'hover' }).textDecoration('underline')}
                        >
                          {company.name}
                        </Link>
                      ) : (
                        <span className={cm.textColor('on-surface-variant')}>—</span>
                      )}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {c.email ?? '—'}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {c.phone ?? '—'}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {formatRelative(c.updated_at ?? c.created_at)}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.cornerRadius('full'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wide'),
                          sourceTone(cm, c.source),
                        )}
                      >
                        {(c.source ?? 'website').replace('_', ' ')}
                      </span>
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                      <ConfirmButton
                        data-mol-id="contact-delete"
                        aria-label={t('contacts.delete', {}, { defaultValue: 'Delete contact' })}
                        label={t('common.delete', {}, { defaultValue: 'Delete' })}
                        confirmLabel={t(
                          'contacts.confirmDelete',
                          {},
                          { defaultValue: 'Delete this contact?' },
                        )}
                        onConfirm={() => handleDelete(c.id)}
                        variant="ghost"
                        color="error"
                        size="sm"
                      />
                    </td>
                  </tr>
                )
              })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default ContactsPage
