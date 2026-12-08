import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

interface CompanyRecord {
  id: string
  name: string
  domain: string | null
  industry: string | null
  size: string | null
  phone: string | null
  address: string | null
  created_at: string
  updated_at: string
  contacts?: ContactBrief[]
}

interface ContactBrief {
  id: string
  first_name: string | null
  last_name: string | null
  email: string | null
  title: string | null
  company_id: string | null
}

interface DealBrief {
  id: string
  title: string
  value: number
  stage: string
  company_id: string | null
}

interface ActivityBrief {
  id: string
  type: string
  subject: string
  description: string | null
  due_date: string | null
  company_id: string | null
}

export function CompanyDetailPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const navigate = useNavigate()

  const [company, setCompany] = useState<CompanyRecord | null>(null)
  const [contacts, setContacts] = useState<ContactBrief[]>([])
  const [deals, setDeals] = useState<DealBrief[]>([])
  const [activities, setActivities] = useState<ActivityBrief[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get<CompanyRecord>(`/api/companies/${id}`),
      http.get<DealBrief[]>('/api/deals'),
      http.get<ActivityBrief[]>('/api/activities'),
    ])
      .then(([cRes, dRes, aRes]) => {
        if (cancelled) return
        const c = cRes.data
        setCompany(c)
        setContacts(Array.isArray(c?.contacts) ? c.contacts : [])
        setDeals((Array.isArray(dRes.data) ? dRes.data : []).filter((d) => d.company_id === id))
        setActivities(
          (Array.isArray(aRes.data) ? aRes.data : []).filter((a) => a.company_id === id),
        )
      })
      .catch((e) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : 'Company not found')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- http is a stable singleton from useHttpClient(); including it would not change behavior
  }, [id])

  const totalDealValue = useMemo(
    () => deals.reduce((sum, d) => sum + Number(d.value || 0), 0),
    [deals],
  )

  // Confirmation is handled inline by the two-step ConfirmButton (arm →
  // confirm) — no blocking window.confirm dialog.
  async function handleDelete() {
    if (!company) return
    try {
      await http.delete(`/api/companies/${company.id}`)
      navigate('/companies')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete company.')
    }
  }

  if (loading) {
    return (
      <div className={cm.textColor('on-surface-variant')}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }
  if (error || !company) {
    return (
      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(3))}>
        <p>{error ?? t('companyDetail.notFound', {}, { defaultValue: 'Company not found.' })}</p>
        <Link
          to="/companies"
          className={cm.cn(
            cm.textColor('primary'),
            cm.textDecoration('underline'),
            cm.textSize('sm'),
          )}
        >
          {t('companyDetail.back', {}, { defaultValue: 'Back to companies' })}
        </Link>
      </div>
    )
  }

  return (
    <div data-mol-id="company-detail" className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(6))}>
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(3),
        )}
      >
        <div>
          <Link
            to="/companies"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            ← {t('companyDetail.back', {}, { defaultValue: 'All companies' })}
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
            {company.name}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {company.industry ?? '—'}
            {company.size
              ? ` · ${t('companyDetail.employees', { size: company.size }, { defaultValue: '{{size}} employees' })}`
              : ''}
          </p>
        </div>
        <ConfirmButton
          data-mol-id="company-detail-delete"
          label={t('common.delete', {}, { defaultValue: 'Delete' })}
          confirmLabel={t(
            'companyDetail.confirmDelete',
            {},
            { defaultValue: 'Delete this company?' },
          )}
          onConfirm={handleDelete}
          variant="outline"
          color="error"
        />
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
          {t('companyDetail.info', {}, { defaultValue: 'Information' })}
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
            label={t('companies.col.domain', {}, { defaultValue: 'Domain' })}
            value={company.domain}
          />
          <Field
            label={t('companies.col.industry', {}, { defaultValue: 'Industry' })}
            value={company.industry}
          />
          <Field label={t('form.size', {}, { defaultValue: 'Size' })} value={company.size} />
          <Field label={t('form.phone', {}, { defaultValue: 'Phone' })} value={company.phone} />
          <Field
            label={t('form.address', {}, { defaultValue: 'Address' })}
            value={company.address}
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
            {t('companyDetail.contacts', {}, { defaultValue: 'Contacts' })}
          </h2>
          <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {contacts.length}
          </span>
        </div>
        {contacts.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'companyDetail.contactsEmpty',
              {},
              { defaultValue: 'No contacts linked to this company yet.' },
            )}
          </p>
        ) : (
          <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
            {contacts.map((c) => (
              <li
                key={c.id}
                data-mol-id="company-detail-contact"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('p', 3),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-low'),
                )}
              >
                <div>
                  <Link
                    to={`/contacts/${c.id}`}
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                    )}
                  >
                    {`${c.first_name ?? ''} ${c.last_name ?? ''}`.trim() || c.email || 'Contact'}
                  </Link>
                  <div className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {c.title || c.email || '—'}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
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
            {t('companyDetail.deals', {}, { defaultValue: 'Deals' })}
          </h2>
          <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {deals.length} · ${totalDealValue.toLocaleString()}
          </span>
        </div>
        {deals.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('companyDetail.dealsEmpty', {}, { defaultValue: 'No deals yet for this company.' })}
          </p>
        ) : (
          <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
            {deals.map((d) => (
              <li
                key={d.id}
                data-mol-id="company-detail-deal"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('p', 3),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-low'),
                )}
              >
                <Link
                  to={`/deals/${d.id}`}
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                  )}
                >
                  {d.title}
                </Link>
                <span className={cm.fontWeight('semibold')}>
                  ${Number(d.value).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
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
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
          {t('nav.activityFeed', {}, { defaultValue: 'Activity feed' })}
        </h2>
        {activities.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'companyDetail.activitiesEmpty',
              {},
              { defaultValue: 'No activities yet for this company.' },
            )}
          </p>
        ) : (
          <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
            {activities.map((a) => (
              <li
                key={a.id}
                data-mol-id="company-detail-activity"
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
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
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

export default CompanyDetailPage
export { CompanyDetailPage as CompanyDetail }
