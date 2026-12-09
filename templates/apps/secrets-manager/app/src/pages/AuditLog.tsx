import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SecretsManagerLayout } from '../components/SecretsManagerLayout.js'
import { SecretStatusPill, type SecretStatusTone } from '../components/SecretStatusPill.js'

interface AuditEntryApi {
  id: string
  actor: string
  action: string
  resource: string
  resourceId?: string | null
  timestamp: string
  ip?: string | null
  details?: Record<string, unknown> | null
  secret_id?: string | null
  vault_id?: string | null
}

const ACTION_TONE: Record<string, SecretStatusTone> = {
  'secret.created': 'inherited',
  'secret.read': 'masked',
  'secret.updated': 'expiring',
  'secret.rotated': 'active',
  'secret.deleted': 'revoked',
  'vault.created': 'inherited',
  'vault.deleted': 'revoked',
}

export function AuditLog() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [entries, setEntries] = useState<AuditEntryApi[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionFilter, setActionFilter] = useState<string>('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await http.get<AuditEntryApi[]>('/api/audit-log?perPage=200')
        if (!cancelled) setEntries(Array.isArray(res.data) ? (res.data as AuditEntryApi[]) : [])
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'load failed')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http])

  const visible = useMemo(() => {
    return entries.filter((e) => {
      if (actionFilter !== 'all' && e.action !== actionFilter) return false
      if (search) {
        const q = search.toLowerCase()
        if (
          !e.action.toLowerCase().includes(q) &&
          !e.resource.toLowerCase().includes(q) &&
          !(e.actor ?? '').toLowerCase().includes(q) &&
          !JSON.stringify(e.details ?? {})
            .toLowerCase()
            .includes(q)
        )
          return false
      }
      return true
    })
  }, [entries, actionFilter, search])

  const distinctActions = useMemo(() => {
    const set = new Set<string>()
    entries.forEach((e) => set.add(e.action))
    return ['all', ...Array.from(set).sort()]
  }, [entries])

  return (
    <SecretsManagerLayout>
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(5),
          cm.sp('p', 6),
          cm.sp('pb', 12),
          cm.when({ from: 'md' }).sp('p', 8),
        )}
      >
        <header className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}>
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              'text-muted',
            )}
          >
            {t(
              'nav.auditLog',
              { count: entries.length },
              { defaultValue: `${entries.length} events` },
            )}
          </span>
          <h1
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              'text-text',
            )}
          >
            {t('audit.heading', {}, { defaultValue: 'Audit log' })}
          </h1>
          <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
            {t(
              'audit.subheading',
              {},
              {
                defaultValue:
                  'Every read, write, rotate, and revoke — actor, IP, and timestamp captured.',
              },
            )}
          </p>
        </header>

        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexWrap('wrap'),
            cm.alignItems('center'),
            cm.gap(2),
          )}
        >
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-mol-id="audit-search"
            placeholder={t(
              'audit.searchPlaceholder',
              {},
              { defaultValue: 'Search by actor, action, or details…' },
            )}
            className={cm.cn(
              cm.h(9),
              cm.w(72),
              cm.cornerRadius('md'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('background'),
              cm.sp('px', 3),
              cm.fontFamily('mono'),
              cm.textSize('sm'),
              'text-text',
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(1),
              cm.when({ on: 'focus' }).ringColor('primary'),
            )}
          />
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            data-mol-id="audit-action-filter"
            className={cm.cn(
              cm.h(9),
              cm.cornerRadius('md'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('background'),
              cm.sp('px', 3),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              'text-text',
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(1),
              cm.when({ on: 'focus' }).ringColor('primary'),
            )}
          >
            {distinctActions.map((a) => (
              <option key={a} value={a}>
                {a === 'all' ? t('audit.allActions', {}, { defaultValue: 'All actions' }) : a}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div
            data-mol-id="audit-loading"
            className={cm.cn(
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 6),
              cm.textAlign('center'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              'text-muted',
            )}
          >
            {t('audit.loading', {}, { defaultValue: 'Loading audit entries…' })}
          </div>
        ) : error ? (
          <div
            data-mol-id="audit-error"
            className={cm.cn(
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.bgColor('error', 10),
              cm.sp('p', 4),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('error'),
            )}
          >
            {error}
          </div>
        ) : visible.length === 0 ? (
          <div
            data-mol-id="audit-empty"
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 10),
              cm.textAlign('center'),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }), 'text-muted')}
            >
              history
            </span>
            <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
              {t(
                'audit.empty',
                {},
                {
                  defaultValue:
                    'No audit entries yet — interact with secrets to see them appear here.',
                },
              )}
            </p>
          </div>
        ) : (
          <section
            className={cm.cn(
              cm.overflow('hidden'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
            )}
          >
            <header
              className={cm.cn(
                cm.display('flex'),
                cm.h(9),
                cm.alignItems('center'),
                cm.gap(3),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('border'),
                cm.bgColor('surface-secondary'),
                cm.sp('px', 4),
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                'text-muted',
              )}
            >
              <span className={cm.cn(cm.w(24))}>
                {t('audit.col.action', {}, { defaultValue: 'Action' })}
              </span>
              <span className={cm.cn(cm.flexFactor(1))}>
                {t('audit.col.target', {}, { defaultValue: 'Target' })}
              </span>
              <span
                className={cm.cn(
                  cm.display('hidden'),
                  cm.w(48),
                  cm.when({ from: 'md' }).display('inline'),
                )}
              >
                {t('audit.col.actor', {}, { defaultValue: 'Actor' })}
              </span>
              <span
                className={cm.cn(
                  cm.display('hidden'),
                  cm.w(32),
                  cm.when({ from: 'md' }).display('inline'),
                )}
              >
                {t('audit.col.ip', {}, { defaultValue: 'IP' })}
              </span>
              <span className={cm.cn(cm.w(44), cm.textAlign('right'))}>
                {t('form.when', {}, { defaultValue: 'When' })}
              </span>
            </header>
            <ol data-mol-id="audit-list">
              {visible.map((entry) => {
                const target =
                  entry.secret_id || entry.vault_id || entry.resourceId || entry.resource
                const targetLink = entry.secret_id
                  ? `/secrets/${entry.secret_id}`
                  : entry.vault_id
                    ? `/vaults/${entry.vault_id}`
                    : null
                return (
                  <li
                    key={entry.id}
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(3),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('border', undefined, 60),
                      cm.sp('px', 4),
                      cm.sp('py', 2.5),
                      cm.when({ last: true }).borderWidth(0, 'bottom'),
                    )}
                  >
                    <span className={cm.cn(cm.w(24))}>
                      <SecretStatusPill
                        tone={ACTION_TONE[entry.action] ?? 'masked'}
                        label={entry.action.replace(/^(secret|vault)\./, '')}
                        compact
                      />
                    </span>
                    <span
                      className={cm.cn(
                        cm.flexFactor(1),
                        cm.textTruncate,
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        'text-text',
                      )}
                    >
                      {String(
                        (entry.details as Record<string, unknown> | null)?.key ?? target ?? '',
                      )}
                      {targetLink ? (
                        <Link
                          to={targetLink}
                          className={cm.cn(
                            cm.sp('ml', 2),
                            cm.textColor('primary'),
                            cm.when({ on: 'hover' }).textDecoration('underline'),
                          )}
                        >
                          {t('audit.open', {}, { defaultValue: 'open ↗' })}
                        </Link>
                      ) : null}
                    </span>
                    <span
                      className={cm.cn(
                        cm.display('hidden'),
                        cm.w(48),
                        cm.textTruncate,
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        'text-muted',
                        cm.when({ from: 'md' }).display('inline'),
                      )}
                    >
                      {entry.actor}
                    </span>
                    <span
                      className={cm.cn(
                        cm.display('hidden'),
                        cm.w(32),
                        cm.textTruncate,
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        'text-muted',
                        cm.when({ from: 'md' }).display('inline'),
                      )}
                    >
                      {entry.ip ?? '—'}
                    </span>
                    <span
                      className={cm.cn(
                        cm.w(44),
                        cm.textAlign('right'),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        'text-muted',
                      )}
                    >
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </li>
                )
              })}
            </ol>
          </section>
        )}
      </div>
    </SecretsManagerLayout>
  )
}

export default AuditLog
