import { useCallback, useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface AuditEntry {
  id: string
  timestamp: string
  actor: string
  action: string
  resource: string
  resource_id: string | null
  details: Record<string, unknown> | null
}

const FILTERS = ['all', 'employee', 'pay_run', 'deduction'] as const
type Filter = (typeof FILTERS)[number]

const RESOURCE_STYLES: Record<string, { bg: string; fg: string; icon: string }> = {
  employee: { bg: 'var(--mol-color-info-light)', fg: 'var(--mol-color-info)', icon: 'badge' },
  pay_run: {
    bg: 'var(--mol-color-success-light)',
    fg: 'var(--mol-color-success)',
    icon: 'event_available',
  },
  deduction: {
    bg: 'var(--mol-color-warning-light)',
    fg: 'var(--mol-color-warning)',
    icon: 'receipt_long',
  },
  default: {
    bg: 'var(--mol-color-secondary-light)',
    fg: 'var(--mol-color-secondary)',
    icon: 'history',
  },
}

export function AuditLog() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = useCallback(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    http
      .get('/api/audit-log')
      .then((res) => {
        if (!cancelled) setEntries(unwrapList<AuditEntry>(res))
      })
      .catch(() => {
        // Distinguish "nothing yet" from "could not load" — a failed fetch
        // must not masquerade as an empty compliance trail.
        if (!cancelled) setError(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  useEffect(() => load(), [load])

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      if (filter !== 'all' && e.resource !== filter) return false
      if (search) {
        const term = search.toLowerCase()
        if (
          !e.actor.toLowerCase().includes(term) &&
          !e.action.toLowerCase().includes(term) &&
          !e.resource.toLowerCase().includes(term)
        )
          return false
      }
      return true
    })
  }, [entries, filter, search])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('auditLog.eyebrow', {}, { defaultValue: 'Compliance' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('nav.auditLog', {}, { defaultValue: 'Audit log' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'auditLog.subheading',
            {},
            {
              defaultValue:
                'Every approval, edit, and tax filing — with the actor, timestamp, and changed fields.',
            },
          )}
        </p>
      </header>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
          cm.sp('p', 4),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <div className={cm.cn(cm.position('relative'), cm.minW(0), cm.flex1)}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant'),
              cm.textSize('base'),
            )}
            aria-hidden="true"
          >
            search
          </span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'auditLog.searchPlaceholder',
              {},
              { defaultValue: 'Search by actor, action, or description' },
            )}
            aria-label={t('auditLog.searchAria', {}, { defaultValue: 'Search audit log' })}
            className={cm.cn(
              cm.w('full'),
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.roundedFull,
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.ringColor('primary', 30),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
            )}
          />
        </div>
        <div className={cm.flex({ align: 'center', gap: 'xs' })}>
          {FILTERS.map((f) => {
            const isActive = filter === f
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  isActive
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
              >
                {t(
                  `auditLog.filter.${f}`,
                  {},
                  { defaultValue: f === 'all' ? 'All' : f.replace('_', ' ') },
                )}
              </button>
            )
          })}
        </div>
      </div>

      {loading ? (
        <ul className={cm.stack(2)} aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <li
              key={i}
              className={cm.cn(
                cm.sp('p', 5),
                cm.flex({ align: 'start', gap: 'md' }),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.shadow('sm'),
                cm.animation('pulse'),
              )}
            >
              <div
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.roundedFull,
                  cm.bgColor('surface-container'),
                )}
              />
              <div className={cm.flex1}>
                <div
                  className={cm.cn(
                    cm.h(3),
                    cm.w(32),
                    cm.cornerRadius('default'),
                    cm.bgColor('surface-container'),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.h(3),
                    cm.w(48),
                    cm.sp('mt', 2),
                    cm.cornerRadius('default'),
                    cm.bgColor('surface-container'),
                  )}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : error ? (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 5),
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' }),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
        >
          <span className={cm.textSize('sm')}>
            {t('auditLog.loadError', {}, { defaultValue: 'Could not load the audit log.' })}
          </span>
          <button
            type="button"
            onClick={load}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.bgColor('surface-container-lowest'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
            )}
          >
            {t('common.retry', {}, { defaultValue: 'Retry' })}
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'auditLog.empty',
            {},
            {
              defaultValue:
                'No audit events match your filters yet. Edit an employee or process a pay run and they\u2019ll show up here.',
            },
          )}
        </p>
      ) : (
        <ul className={cm.stack(2)}>
          {filtered.map((entry) => {
            const style = RESOURCE_STYLES[entry.resource] ?? RESOURCE_STYLES.default
            return (
              <li
                key={entry.id}
                className={cm.cn(
                  cm.flex({ align: 'start', gap: 'md' }),
                  cm.sp('p', 5),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    cm.roundedFull,
                    cm.flexShrink(0),
                  )}
                  style={{ backgroundColor: style.bg, color: style.fg }}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>{style.icon}</span>
                </span>
                <div className={cm.flex1}>
                  <div
                    className={cm.flex({
                      align: 'center',
                      justify: 'between',
                      wrap: 'wrap',
                      gap: 'sm',
                    })}
                  >
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
                      <span className={cm.fontWeight('bold')}>{entry.actor}</span>
                    </p>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                        cm.fontFamily('mono'),
                      )}
                    >
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p
                    className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface'))}
                  >
                    <code
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.bgColor('surface-container'),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('default'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {entry.resource}.{entry.action}
                    </code>
                    {entry.resource_id ? (
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.sp('ml', 2),
                          cm.fontFamily('mono'),
                        )}
                      >
                        {entry.resource_id.slice(0, 8)}…
                      </span>
                    ) : null}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
