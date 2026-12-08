import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface Patient {
  id: string
  name: string
  dob: string
  age: number
  sex: 'M' | 'F' | 'X'
  primary_concern: string
  last_visit: string | null
  next_visit: string | null
  flag: 'none' | 'overdue' | 'urgent' | 'new'
}

const FLAG_COLOR: Record<Patient['flag'], string> = {
  get none() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface'),
    )
  },
  get overdue() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-container'),
      getClassMap().textColor('on-warning-container'),
    )
  },
  get urgent() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('on-error-container'),
    )
  },
  get new() {
    return getClassMap().cn(
      getClassMap().bgColor('info-container'),
      getClassMap().textColor('on-info-container'),
    )
  },
}

export function Patients() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [list, setList] = useState<Patient[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/patients')
      .then((res) => {
        if (!cancelled) setList(unwrapList<Patient>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('patients.loadError', {}, { defaultValue: 'Failed to load patients.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (p) => p.name.toLowerCase().includes(q) || p.primary_concern.toLowerCase().includes(q),
    )
  }, [list, search])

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
            {t('patients.eyebrow', {}, { defaultValue: 'Care roster' })}
          </p>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('patients.heading', {}, { defaultValue: 'Patients' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'patients.subheading',
              { count: list.length },
              { defaultValue: '{{count}} active patients' },
            )}
          </p>
          {!loading && !error && list.length > 0
            ? (() => {
                const urgent = list.filter((p) => p.flag === 'urgent').length
                const overdue = list.filter((p) => p.flag === 'overdue').length
                const newCount = list.filter((p) => p.flag === 'new').length
                return (
                  <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }), cm.sp('mt', 4))}>
                    {urgent > 0 ? (
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.roundedFull,
                          cm.bgColor('error-light'),
                          cm.textColor('error'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                        )}
                      >
                        {t(
                          'patients.urgentCount',
                          { count: urgent },
                          { defaultValue: '{{count}} urgent' },
                        )}
                      </span>
                    ) : null}
                    {overdue > 0 ? (
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.roundedFull,
                          cm.bgColor('warning-light'),
                          cm.textColor('warning'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                        )}
                      >
                        {t(
                          'patients.overdueCount',
                          { count: overdue },
                          { defaultValue: '{{count}} overdue' },
                        )}
                      </span>
                    ) : null}
                    {newCount > 0 ? (
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.roundedFull,
                          cm.bgColor('info-container'),
                          cm.textColor('on-info-container'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                        )}
                      >
                        {t(
                          'common.countNew',
                          { count: newCount },
                          { defaultValue: '{{count}} new' },
                        )}
                      </span>
                    ) : null}
                  </div>
                )
              })()
            : null}
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'patients.searchPlaceholder',
              {},
              { defaultValue: 'Search by name or concern…' },
            )}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.cornerRadius('md'),
            )}
            style={{ minWidth: '260px' }}
          />
        </div>
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : visible.length === 0 ? (
        <p
          className={cm.cn(
            cm.card(),
            cm.sp('p', 12),
            cm.textCenter,
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('patients.empty', {}, { defaultValue: 'No patients match.' })}
        </p>
      ) : (
        <ul className={cm.spaceBetween(2, 'vertical')}>
          {visible.map((p) => (
            <li key={p.id}>
              <Link
                to={`/records?patient_id=${p.id}`}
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
                  )}
                >
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                    {p.name
                      .split(' ')
                      .map((s) => s[0])
                      .slice(0, 2)
                      .join('')}
                  </span>
                </div>
                <div className={cm.cn(cm.flex1, cm.minW(0))}>
                  <p
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('semibold'),
                      cm.textTruncate,
                    )}
                  >
                    {p.name}{' '}
                    <span
                      className={cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.fontWeight('normal'),
                        cm.textSize('sm'),
                      )}
                    >
                      · {p.age} · {p.sex}
                    </span>
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                    )}
                  >
                    {p.primary_concern}
                  </p>
                </div>
                <div className={cm.cn(cm.shrink0, cm.textCenter)}>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {p.last_visit
                      ? t(
                          'patients.lastVisit',
                          { date: new Date(p.last_visit).toLocaleDateString() },
                          { defaultValue: 'Last {{date}}' },
                        )
                      : t('patients.firstVisit', {}, { defaultValue: 'First visit pending' })}
                  </p>
                  {p.next_visit && (
                    <p
                      className={cm.cn(cm.textSize('xs'), cm.textPrimary, cm.fontWeight('medium'))}
                    >
                      {t(
                        'patients.nextVisit',
                        { date: new Date(p.next_visit).toLocaleDateString() },
                        { defaultValue: 'Next {{date}}' },
                      )}
                    </p>
                  )}
                </div>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.cornerRadius('default'),
                    cm.flexShrink(0),
                    FLAG_COLOR[p.flag],
                  )}
                >
                  {t(`patients.flag.${p.flag}`, {}, { defaultValue: p.flag })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
