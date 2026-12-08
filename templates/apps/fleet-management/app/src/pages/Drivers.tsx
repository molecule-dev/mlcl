import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Driver {
  id: string
  name: string
  email: string
  license_number: string
  license_class: string
  vehicle_id: string | null
  vehicle_plate: string | null
  status: 'on_duty' | 'off_duty' | 'on_break'
  safety_score: number
  hours_today: number
  hours_week: number
  total_miles: number
}

const STATUS_COLOR: Record<Driver['status'], string> = {
  get on_duty() {
    return getClassMap().cn(
      getClassMap().bgColor('success-container'),
      getClassMap().textColor('on-success-container'),
    )
  },
  get on_break() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-container'),
      getClassMap().textColor('on-warning-container'),
    )
  },
  get off_duty() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface'),
    )
  },
}

export function Drivers() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [list, setList] = useState<Driver[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showAdd, setShowAdd] = useState(false)

  // Escape closes the add modal (keyboard equivalent of the pointer-only
  // backdrop click).
  useEffect(() => {
    if (!showAdd) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAdd(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showAdd])
  const [form, setForm] = useState({ name: '', email: '', phone: '', license_number: '' })
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  function load() {
    setLoading(true)
    return http
      .get('/drivers')
      .then((res) => {
        setList(unwrapList<Driver>(res))
        setError(null)
      })
      .catch(() =>
        setError(t('drivers.loadError', {}, { defaultValue: 'Failed to load drivers.' })),
      )
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/drivers')
      .then((res) => {
        if (!cancelled) setList(unwrapList<Driver>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('drivers.loadError', {}, { defaultValue: 'Failed to load drivers.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  async function submitNewDriver(event: React.FormEvent) {
    event.preventDefault()
    if (!form.name.trim()) {
      setSubmitError(t('auth.signup.nameRequired', {}, { defaultValue: 'Name is required.' }))
      return
    }
    setSubmitting(true)
    setSubmitError(null)
    try {
      const res = await http.post('/drivers', {
        name: form.name.trim(),
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
        license_number: form.license_number.trim() || undefined,
      })
      const created = unwrapSingle<{ id?: string }>(res)
      void track({ name: 'driver.added', properties: { driver_id: created?.id } })
      setShowAdd(false)
      setForm({ name: '', email: '', phone: '', license_number: '' })
      await load()
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : t('drivers.add.error.generic', {}, { defaultValue: 'Failed to add driver.' }),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header className={cm.flex({ align: 'center', justify: 'between' })}>
        <div>
          <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
            {t('drivers.heading', {}, { defaultValue: 'Drivers' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'drivers.subheading',
              { count: list.length },
              { defaultValue: '{{count}} drivers in fleet' },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('md'),
          )}
        >
          + {t('drivers.addLabel', {}, { defaultValue: 'Add driver' })}
        </button>
      </header>

      {showAdd ? (
        <div
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(50),
            cm.flex({ align: 'center', justify: 'center' }),
          )}
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-driver-heading"
        >
          <div
            aria-hidden="true"
            onClick={() => setShowAdd(false)}
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.bgColor('foreground', 40))}
          />
          <form
            onSubmit={submitNewDriver}
            className={cm.cn(
              cm.card(),
              cm.sp('p', 6),
              cm.position('relative'),
              cm.maxW('md'),
              cm.w('full'),
              cm.stack(4),
            )}
          >
            <h2 id="add-driver-heading" className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
              {t('drivers.add.heading', {}, { defaultValue: 'Add driver' })}
            </h2>

            <label className={cm.stack(1)}>
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                {t('form.name', {}, { defaultValue: 'Name' })}
              </span>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                  cm.textSize('sm'),
                )}
              />
            </label>
            <label className={cm.stack(1)}>
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              </span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                  cm.textSize('sm'),
                )}
              />
            </label>
            <label className={cm.stack(1)}>
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                {t('form.phone', {}, { defaultValue: 'Phone' })}
              </span>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                  cm.textSize('sm'),
                )}
              />
            </label>
            <label className={cm.stack(1)}>
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                {t('drivers.add.license', {}, { defaultValue: 'License number' })}
              </span>
              <input
                type="text"
                value={form.license_number}
                onChange={(e) => setForm({ ...form, license_number: e.target.value })}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                )}
              />
            </label>

            {submitError ? (
              <p className={cm.cn(cm.textColor('error'), cm.textSize('sm'))}>{submitError}</p>
            ) : null}

            <div className={cm.flex({ gap: 'sm', justify: 'end' })}>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('md'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {submitting
                  ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
                  : t('drivers.add.submit', {}, { defaultValue: 'Add driver' })}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : list.length === 0 ? (
        <p
          className={cm.cn(
            cm.card(),
            cm.sp('p', 12),
            cm.textCenter,
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('drivers.empty', {}, { defaultValue: 'No drivers yet.' })}
        </p>
      ) : (
        <>
          {list.some((d) => d.hours_week > 0) ? (
            <section className={cm.cn(cm.card(), cm.sp('p', 5))}>
              <h2
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 3),
                  cm.textColor('on-surface'),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('warning'))}
                >
                  workspace_premium
                </span>
                {t('drivers.topPerformers', {}, { defaultValue: 'Top Performers' })}
              </h2>
              <ol className={cm.cn(cm.stack(2), cm.listStyle('none'))}>
                {/* Proven performers only: a brand-new driver has no logged hours
                  yet, so it never surfaces here before its first shift. */}
                {/* eslint-disable-next-line molecule-local/no-fixed-navigation-truncation -- Intentional three-place safety leaderboard; the complete driver roster is rendered below. */}
                {[...list]
                  .filter((d) => d.hours_week > 0)
                  .sort((a, b) => b.safety_score - a.safety_score)
                  .slice(0, 3)
                  .map((d, i) => (
                    <li key={d.id}>
                      <Link
                        to={`/drivers/${d.id}`}
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'md' }),
                          cm.sp('py', 1),
                          cm.sp('px', 2),
                          cm.cornerRadius('default'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.textColor('on-surface-variant'),
                            cm.w(4),
                            cm.textAlign('right'),
                            cm.fontFamily('mono'),
                            cm.flexShrink(0),
                          )}
                        >
                          {i + 1}
                        </span>
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.h(8),
                            cm.w(8),
                            cm.cornerRadius('full'),
                            cm.bgColor('primary-container'),
                            cm.textColor('on-primary-container'),
                            cm.flexShrink(0),
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                          )}
                        >
                          {d.name
                            .split(' ')
                            .map((s) => s[0])
                            .slice(0, 2)
                            .join('')}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('medium'),
                            cm.flex1,
                            cm.textTruncate,
                          )}
                        >
                          {d.name}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.textColor('success'),
                            cm.fontFamily('mono'),
                            cm.flexShrink(0),
                          )}
                        >
                          {d.safety_score}
                        </span>
                      </Link>
                    </li>
                  ))}
              </ol>
            </section>
          ) : null}

          <ul className={cm.spaceBetween(2, 'vertical')}>
            {list.map((d) => (
              <li key={d.id}>
                <Link
                  to={`/drivers/${d.id}`}
                  className={cm.cn(
                    cm.card(),
                    cm.sp('p', 4),
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(11),
                      cm.w(11),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary-container'),
                      cm.flexShrink(0),
                      cm.fontWeight('semibold'),
                    )}
                  >
                    {d.name
                      .split(' ')
                      .map((s) => s[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                  <div className={cm.cn(cm.flex1, cm.minW(0))}>
                    <p
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontWeight('semibold'),
                        cm.textTruncate,
                      )}
                    >
                      {d.name}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.textTruncate,
                        cm.fontFamily('mono'),
                      )}
                    >
                      {d.license_class} · {d.license_number}
                    </p>
                  </div>
                  <div className={cm.cn(cm.shrink0, cm.textCenter)}>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t('drivers.col.score', {}, { defaultValue: 'Safety' })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('bold'),
                        d.safety_score >= 90
                          ? cm.textColor('success')
                          : d.safety_score >= 80
                            ? cm.textColor('warning')
                            : cm.textColor('error'),
                      )}
                    >
                      {d.safety_score}
                    </p>
                  </div>
                  <div className={cm.cn(cm.shrink0, cm.textCenter)}>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t('drivers.col.hoursToday', {}, { defaultValue: 'Hours today' })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('bold'),
                        cm.fontFamily('mono'),
                      )}
                    >
                      {d.hours_today.toFixed(1)}
                    </p>
                  </div>
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.cornerRadius('default'),
                      cm.flexShrink(0),
                      STATUS_COLOR[d.status],
                    )}
                  >
                    {t(
                      `drivers.status.${d.status}`,
                      {},
                      { defaultValue: d.status.replace('_', ' ') },
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
