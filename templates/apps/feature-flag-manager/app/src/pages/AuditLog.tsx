import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type AuditAction, AuditEntry, type AuditEntryData } from '../components/AuditEntry.js'

/**
 * Org-wide audit log — paginated activity feed with action filters
 * and actor search. Pulls /api/audit-log live.
 */

interface AuditApi {
  id: string
  flag_id?: string | null
  actor_id?: string | null
  actor?: string | null
  actor_email?: string | null
  action: string
  target?: string | null
  message?: string | null
  diff?: string[] | null
  before?: unknown
  after?: unknown
  created_at: string
}

const ACTION_FILTERS = [
  'all',
  'created',
  'updated',
  'toggled_on',
  'toggled_off',
  'killed',
  'targeting_changed',
  'rollout_changed',
] as const
type ActionFilter = (typeof ACTION_FILTERS)[number]

const KNOWN_ACTIONS: ReadonlyArray<AuditAction> = [
  'created',
  'updated',
  'toggled_on',
  'toggled_off',
  'deleted',
  'targeting_changed',
  'rollout_changed',
  'killed',
]
const toAuditAction = (s: string): AuditAction =>
  (KNOWN_ACTIONS as readonly string[]).includes(s) ? (s as AuditAction) : 'updated'

/** Short uppercase badge for an actor ("david.barnes@x.io" → "DB", "system" → "S"). */
const actorInitials = (actor: string): string => {
  const parts = actor
    .replace(/@.*$/, '')
    .split(/[\s._-]+/)
    .filter(Boolean)
  const first = parts[0]?.[0] ?? '?'
  const second = parts.length > 1 ? (parts[1]?.[0] ?? '') : (parts[0]?.[1] ?? '')
  return (first + second).toUpperCase()
}

const shapeAudit = (row: AuditApi): AuditEntryData => ({
  id: String(row.id),
  actor: row.actor_email ?? row.actor ?? row.actor_id ?? 'system',
  action: toAuditAction(row.action),
  target: row.target ?? '',
  created_at: row.created_at,
  message: row.message ?? '',
  diff: Array.isArray(row.diff) ? row.diff : undefined,
})

export function AuditLog() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [entries, setEntries] = useState<AuditEntryData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<ActionFilter>('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await http.get<AuditApi[]>('/api/audit-log?limit=200')
        const arr = Array.isArray(res.data) ? res.data : []
        if (!cancelled) setEntries(arr.map(shapeAudit))
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'load failed')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [http])

  const visible = entries.filter((entry) => {
    if (filter !== 'all' && entry.action !== filter) return false
    if (search) {
      const q = search.toLowerCase()
      if (!entry.actor.toLowerCase().includes(q) && !entry.target.toLowerCase().includes(q))
        return false
    }
    return true
  })

  // Design's right rail: the most active actors over the loaded window,
  // counted live from the audit feed (not filtered by the chips/search).
  const topActors = useMemo(() => {
    const counts = new Map<string, number>()
    for (const entry of entries) {
      counts.set(entry.actor, (counts.get(entry.actor) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
  }, [entries])

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))} data-mol-id="page-audit">
      <header>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
          style={{ color: 'var(--color-text-link)' }}
        >
          {t('audit.kicker', {}, { defaultValue: '// /audit' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.auditLog', {}, { defaultValue: 'Audit log' })}
        </h1>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'audit.subheading',
            { count: entries.length },
            {
              defaultValue:
                'Every flag change across the organisation. {{count}} events on screen.',
            },
          )}
        </p>
      </header>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.alignItems('start'),
          cm.gap(6),
          cm.when({ from: 'lg' }).gridTemplate([{ min: 0, max: { fr: 1 } }, { rem: 18 }]),
        )}
      >
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
          <div
            className={cm.cn(cm.cornerRadius('xl'), cm.sp('px', 4), cm.sp('py', 3))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid rgba(30, 41, 59, 0.7)',
            }}
          >
            <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
              <div
                className={cm.cn(cm.position('relative'), cm.flexFactor(1), cm.minW({ px: 240 }))}
              >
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
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t(
                    'audit.searchPlaceholder',
                    {},
                    { defaultValue: 'Search by actor or flag key…' },
                  )}
                  className={cm.cn(
                    cm.h(9),
                    cm.w('full'),
                    cm.cornerRadius('md'),
                    cm.sp('pl', 9),
                    cm.sp('pr', 3),
                    cm.fontFamily('mono'),
                    cm.textSize('sm'),
                    cm.transition('colors'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-code-block)',
                    border: '1px solid rgba(30, 41, 59, 0.8)',
                    color: 'var(--color-text-code)',
                  }}
                />
              </div>
              <div className={cm.flex({ align: 'center', gap: 'xs', wrap: 'wrap' })}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('audit.actionFilter', {}, { defaultValue: 'Action' })}
                </span>
                {ACTION_FILTERS.map((f) => {
                  const active = filter === f
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFilter(f)}
                      className={cm.cn(
                        cm.minH({ px: 28 }),
                        cm.cornerRadius('md'),
                        cm.sp('px', 3),
                        cm.sp('py', 1.5),
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.transition('colors'),
                      )}
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--color-env-filter-active-bg)',
                              color: 'var(--color-env-filter-active-text)',
                            }
                          : {
                              backgroundColor: 'var(--color-surface-container-high)',
                              color: 'var(--color-text-muted)',
                            }
                      }
                    >
                      {t(`audit.action.${f}`, {}, { defaultValue: f })}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <section
            className={cm.cn(cm.cornerRadius('xl'))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid rgba(30, 41, 59, 0.7)',
            }}
          >
            {loading ? (
              <p className={cm.cn(cm.textMuted, cm.sp('p', 6))}>
                {t('audit.loading', {}, { defaultValue: 'Loading audit log…' })}
              </p>
            ) : error ? (
              <p
                className={cm.cn(cm.sp('p', 6), cm.textSize('sm'))}
                style={{ color: 'var(--color-error-chip-text)' }}
              >
                {t(
                  'audit.error',
                  { message: error },
                  { defaultValue: 'Could not load audit log ({{message}}).' },
                )}
              </p>
            ) : visible.length === 0 ? (
              <p className={cm.cn(cm.textMuted, cm.sp('p', 6))}>
                {t('audit.empty', {}, { defaultValue: 'No matching activity.' })}
              </p>
            ) : (
              <ul>
                {visible.map((entry, i, arr) => (
                  <AuditEntry key={entry.id} entry={entry} noBorder={i === arr.length - 1} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside
          data-mol-id="audit-top-actors"
          className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid rgba(30, 41, 59, 0.7)',
          }}
        >
          <h3
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(
                cm.display('flex'),
                cm.h(6),
                cm.w(6),
                cm.flexShrink(0),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('md'),
              )}
              style={{ backgroundColor: 'var(--color-surface-container-high)' }}
              aria-hidden="true"
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'), cm.lineHeight('none'))}
                style={{ color: 'var(--color-text-link)' }}
              >
                leaderboard
              </span>
            </span>
            {t('audit.topActors', {}, { defaultValue: 'Top Actors' })}
          </h3>
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(3),
            )}
          >
            {topActors.map(([actor, count]) => (
              <div
                key={actor}
                data-mol-id="audit-top-actor"
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.gap(2),
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.minW(0),
                    cm.alignItems('center'),
                    cm.gap(2),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.display('flex'),
                      cm.h(6),
                      cm.w(6),
                      cm.flexShrink(0),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('full'),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                    )}
                    style={{
                      backgroundColor: 'var(--color-surface-container-high)',
                      color: 'var(--color-text-muted)',
                    }}
                    aria-hidden="true"
                  >
                    {actorInitials(actor)}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textTruncate,
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {actor}
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.flexShrink(0),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('audit.actionsCount', { count }, { defaultValue: '{{count}} actions' })}
                </span>
              </div>
            ))}
            {topActors.length === 0 && !loading ? (
              <p className={cm.cn(cm.textMuted, cm.textSize('sm'))}>
                {t('audit.topActorsEmpty', {}, { defaultValue: 'No activity yet.' })}
              </p>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  )
}
