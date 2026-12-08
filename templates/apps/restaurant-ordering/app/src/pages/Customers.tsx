import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Alert, PromptDialog } from '@molecule/app-ui-react'

import { unwrapList } from '../lib/unwrap.js'

interface ApiCustomer {
  id: string
  name: string
  email: string | null
  phone?: string | null
  total_visits?: number
  total_spent?: number | string
  last_visit_at?: string | null
}

function fmtUsd(amount: number) {
  return `$${amount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

function initials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

const formatDate = (iso?: string | null) => {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString()
  } catch (_error) {
    // invalid ISO string — fall back to dash
    return '—'
  }
}

export function Customers() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [search, setSearch] = useState('')
  const [customers, setCustomers] = useState<ReadonlyArray<ApiCustomer>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [addStage, setAddStage] = useState<'idle' | 'name' | 'email'>('idle')
  const [pendingName, setPendingName] = useState('')
  const [addError, setAddError] = useState<string | null>(null)

  const reload = useCallback(
    async (q?: string) => {
      setLoading(true)
      setError(null)
      try {
        const url = q ? `/api/customers?search=${encodeURIComponent(q)}` : '/api/customers'
        const res = await http.get(url)
        setCustomers(unwrapList<ApiCustomer>(res))
      } catch (error) {
        logError('customers.load', error)
        setError(t('customers.loadError', {}, { defaultValue: 'Could not load guests.' }))
      } finally {
        setLoading(false)
      }
    },
    [http, t],
  )

  useEffect(() => {
    const handle = setTimeout(() => {
      void reload(search.trim() || undefined)
    }, 250)
    return () => clearTimeout(handle)
  }, [reload, search])

  const handleAdd = useCallback(() => {
    setPendingName('')
    setAddError(null)
    setAddStage('name')
  }, [])

  const closeNameDialog = useCallback(() => {
    // PromptDialog fires onClose after EVERY fulfilled submit — so when the
    // submit already advanced us to the email step, this must not undo it.
    setAddStage((cur) => (cur === 'name' ? 'idle' : cur))
  }, [])

  const closeAdd = useCallback(() => {
    setAddError(null)
    setAddStage('idle')
  }, [])

  const submitName = useCallback(
    (value: string): void | Promise<void> => {
      const name = value.trim()
      if (!name) {
        setAddError(t('customers.nameRequired', {}, { defaultValue: 'Guest name is required.' }))
        return Promise.reject(new Error('guest name is required'))
      }
      setAddError(null)
      setPendingName(name)
      setAddStage('email')
      return undefined
    },
    [t],
  )

  const submitEmail = useCallback(
    async (value: string) => {
      setAddError(null)
      setAddStage('idle')
      setCreating(true)
      setError(null)
      try {
        await http.post('/api/customers', { name: pendingName, email: value.trim() })
        void track({ name: 'customer.created', properties: { name: pendingName } })
        await reload()
      } catch (error) {
        logError('customers.add', error)
        setError(t('customers.addError', {}, { defaultValue: 'Could not add guest.' }))
      } finally {
        setCreating(false)
      }
    },
    [http, pendingName, reload, t],
  )

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <header
        className={cm.flex({ align: 'baseline', justify: 'between', wrap: 'wrap', gap: 'md' })}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('customers.eyebrow', {}, { defaultValue: 'Guest directory' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('display'),
            )}
          >
            {t('nav.guests', {}, { defaultValue: 'Guests' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'customers.subheading',
              {},
              {
                defaultValue:
                  'Lifetime visits, preferred seating, and notes that travel between shifts.',
              },
            )}
          </p>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <label
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container-low'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('base'),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              data-testid="customers-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('customers.searchPlaceholder', {}, { defaultValue: 'Search guests' })}
              className={cm.cn(
                cm.textSize('sm'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).ring(0),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                cm.w(56),
              )}
            />
          </label>
          <button
            type="button"
            onClick={handleAdd}
            disabled={creating}
            data-testid="customers-add"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
              cm.transition('colors'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              person_add
            </span>
            {creating
              ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
              : t('customers.addGuest', {}, { defaultValue: 'Add guest' })}
          </button>
        </div>
      </header>

      {error ? (
        <p
          data-testid="customers-error"
          className={cm.cn(cm.sp('py', 4), cm.textCenter, cm.textColor('error'))}
        >
          {error}
        </p>
      ) : null}

      {loading && customers.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('customers.loading', {}, { defaultValue: 'Loading guests…' })}
        </p>
      ) : customers.length === 0 ? (
        <p
          data-testid="customers-empty"
          className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}
        >
          {t('customers.empty', {}, { defaultValue: 'No guests in your directory yet.' })}
        </p>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          {customers.map((c) => (
            <Link
              key={c.id}
              to={`/customers/${c.id}`}
              data-testid={`customers-row-${c.id}`}
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.transition('all'),
              )}
            >
              <div className={cm.flex({ align: 'center', justify: 'between' })}>
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(12),
                      cm.h(12),
                      cm.roundedFull,
                      cm.gradientDirection('br'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('tertiary'),
                      cm.textColor('on-primary'),
                      cm.fontWeight('extrabold'),
                      cm.fontFamily('display'),
                    )}
                  >
                    {initials(c.name)}
                  </span>
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontWeight('semibold'),
                        cm.fontFamily('display'),
                      )}
                    >
                      {c.name}
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {c.email ?? '—'}
                    </p>
                  </div>
                </div>
                {(c.total_visits ?? 0) >= 10 ? (
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.roundedFull,
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.bgColor('tertiary', 15),
                      cm.textColor('tertiary'),
                    )}
                  >
                    VIP
                  </span>
                ) : null}
              </div>
              <dl className={cm.cn(cm.sp('mt', 5), cm.grid({ gap: 'sm' }), cm.gridColumns(2))}>
                <div>
                  <dt
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('customers.visitsLabel', {}, { defaultValue: 'Visits' })}
                  </dt>
                  <dd
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.fontFamily('display'),
                    )}
                  >
                    {c.total_visits ?? 0}
                  </dd>
                </div>
                <div>
                  <dt
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('customers.lifetimeLabel', {}, { defaultValue: 'Lifetime' })}
                  </dt>
                  <dd
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.fontFamily('display'),
                    )}
                  >
                    {fmtUsd(Number(c.total_spent ?? 0))}
                  </dd>
                </div>
              </dl>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 4),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'customers.lastVisit',
                  { date: formatDate(c.last_visit_at) },
                  { defaultValue: 'Last visit {{date}}' },
                )}
              </p>
            </Link>
          ))}
        </div>
      )}

      <PromptDialog
        open={addStage === 'name'}
        onClose={closeNameDialog}
        title={t('customers.addGuest', {}, { defaultValue: 'Add guest' })}
        description={t('customers.namePrompt', {}, { defaultValue: 'Guest name' })}
        placeholder={t('customers.namePrompt', {}, { defaultValue: 'Guest name' })}
        confirmLabel={t('common.confirm', {}, { defaultValue: 'Confirm' })}
        cancelLabel={t('common.cancel', {}, { defaultValue: 'Cancel' })}
        inputMolId="customers-add-name-input"
        confirmMolId="customers-add-name-confirm"
        cancelMolId="customers-add-name-cancel"
        onSubmit={submitName}
      >
        {addError ? <Alert status="error">{addError}</Alert> : null}
      </PromptDialog>

      <PromptDialog
        open={addStage === 'email'}
        onClose={closeAdd}
        title={t('customers.addGuest', {}, { defaultValue: 'Add guest' })}
        description={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
        placeholder={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
        confirmLabel={t('common.confirm', {}, { defaultValue: 'Confirm' })}
        cancelLabel={t('common.cancel', {}, { defaultValue: 'Cancel' })}
        inputMolId="customers-add-email-input"
        confirmMolId="customers-add-email-confirm"
        cancelMolId="customers-add-email-cancel"
        onSubmit={submitEmail}
      />
    </div>
  )
}
