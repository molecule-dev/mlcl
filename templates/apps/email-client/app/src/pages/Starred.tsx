import { useCallback, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { MeridianAppShell } from '../components/MeridianAppShell.js'
import { MeridianMessageCard } from '../components/MeridianMessageCard.js'
import { MeridianThreadRow } from '../components/MeridianThreadRow.js'
import type { EmailLabel, EmailRow } from '../lib/api.js'
import {
  deriveInitials,
  emailToThreadRow,
  ensureArray,
  formatRelativeTimestamp,
} from '../lib/api.js'
import { useEmails, useLabels } from '../lib/useEmails.js'
import { useIsMobile } from '../lib/useIsMobile.js'

const FILTERS = [
  { key: 'all', defaultLabel: 'All starred', maxAgeDays: null },
  { key: 'week', defaultLabel: 'This week', maxAgeDays: 7 },
  { key: 'month', defaultLabel: 'Last month', maxAgeDays: 30 },
  { key: 'year', defaultLabel: 'This year', maxAgeDays: 365 },
] as const

export function Starred() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const isMobile = useIsMobile()
  const { emails, loading, error, refetch, setEmails } = useEmails({
    is_starred: true,
    refreshKey,
    limit: 200,
  })
  const { labels } = useLabels()
  const labelsById: Record<string, EmailLabel> = useMemo(() => {
    const out: Record<string, EmailLabel> = {}
    for (const l of labels) out[l.id] = l
    return out
  }, [labels])

  const filtered = useMemo(() => {
    const cutoff = FILTERS.find((f) => f.key === filter)?.maxAgeDays
    if (!cutoff) return emails
    const ms = Date.now() - cutoff * 24 * 60 * 60 * 1000
    return emails.filter((e) => new Date(e.sent_at ?? e.created_at).getTime() >= ms)
  }, [emails, filter])

  const selected: EmailRow | null = useMemo(() => {
    if (isMobile) return (filtered.find((e) => e.id === selectedId) ?? null) as EmailRow | null
    return (filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null) as EmailRow | null
  }, [filtered, selectedId, isMobile])

  const refresh = useCallback(() => {
    setRefreshKey((k) => k + 1)
    void refetch()
  }, [refetch])

  const unstar = useCallback(
    async (id: string) => {
      setEmails((curr) => curr.filter((e) => e.id !== id))
      setSelectedId(null)
      try {
        await http.put(`/api/emails/${id}/star`)
      } finally {
        refresh()
      }
    },
    [http, setEmails, refresh],
  )

  const archive = useCallback(
    async (id: string) => {
      setEmails((curr) => curr.filter((e) => e.id !== id))
      setSelectedId(null)
      try {
        await http.put(`/api/emails/${id}/move`, { folder: 'archive' })
        track({ name: 'folder.moved', properties: { email_id: id, folder: 'archive' } })
      } finally {
        refresh()
      }
    },
    [http, setEmails, refresh],
  )

  const trash = useCallback(
    async (id: string) => {
      setEmails((curr) => curr.filter((e) => e.id !== id))
      setSelectedId(null)
      try {
        await http.delete(`/api/emails/${id}`)
        track({ name: 'email.deleted', properties: { email_id: id, permanent: false } })
      } finally {
        refresh()
      }
    },
    [http, setEmails, refresh],
  )

  return (
    <MeridianAppShell refreshKey={refreshKey}>
      <div
        className={cm.cn(cm.flex({}), cm.h('full'), cm.overflow('hidden'))}
        data-mol-id="page-starred"
      >
        <section
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            isMobile
              ? selected
                ? cm.display('hidden')
                : cm.w('full')
              : cm.cn(
                  cm.w({ px: 400 }),
                  cm.flexShrink(0),
                  cm.borderWidth(undefined, 'right'),
                  cm.borderColor('outline-variant', undefined, 40),
                ),
            cm.bgColor('surface'),
          )}
        >
          <header
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container-lowest'),
              cm.position('sticky'),
              cm.offset('top', 0),
              cm.zIndex(10),
            )}
          >
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('status.starred', {}, { defaultValue: 'Starred' })}
              </h2>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
                data-mol-id="starred-count"
              >
                {t(
                  'meridian.starred.total',
                  { count: emails.length },
                  { defaultValue: '{{count}} total' },
                )}
              </span>
            </div>
            <div className={cm.cn(cm.flex({ gap: 'xs' }), cm.overflow('auto', 'x'))}>
              {FILTERS.map((f) => {
                const active = filter === f.key
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilter(f.key)}
                    data-mol-id={`starred-filter-${f.key}`}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.fontWeight(active ? 'bold' : 'medium'),
                      cm.textSize('xs'),
                      cm.cursorPointer,
                      cm.cornerRadius('full'),
                      cm.whiteSpace('nowrap'),
                      cm.transition('colors'),
                      active
                        ? cm.cn(cm.bgColor('primary'), cm.textColor('white'))
                        : cm.cn(
                            cm.bgColor('surface'),
                            cm.textColor('on-surface-variant'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant', undefined, 40),
                            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                          ),
                    )}
                  >
                    {t(`meridian.starred.filter.${f.key}`, {}, { defaultValue: f.defaultLabel })}
                  </button>
                )
              })}
            </div>
          </header>
          <div className={cm.cn(cm.flex1, cm.overflow('auto', 'y'))} data-mol-id="starred-list">
            {loading && (
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                )}
              >
                {t('meridian.starred.loading', {}, { defaultValue: 'Loading…' })}
              </div>
            )}
            {!loading && error && (
              <div className={cm.cn(cm.sp('p', 6), cm.textColor('error'), cm.textSize('sm'))}>
                {error}
              </div>
            )}
            {!loading && filtered.length === 0 && (
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                )}
                data-mol-id="starred-empty"
              >
                {t('meridian.starred.empty', {}, { defaultValue: 'No starred messages.' })}
              </div>
            )}
            {filtered.map((s) => (
              <MeridianThreadRow
                key={s.id}
                thread={emailToThreadRow(s, labelsById)}
                active={s.id === selected?.id}
                onClick={() => setSelectedId(s.id)}
                onToggleStar={() => unstar(s.id)}
              />
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            cm.flex1,
            isMobile && !selected && cm.display('hidden'),
            cm.minW(0),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          {selected ? (
            <>
              <header
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('px', 6),
                  cm.h(14),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface'),
                  cm.flexShrink(0),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {isMobile && (
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      data-mol-id="starred-back"
                      aria-label={t('common.back', {}, { defaultValue: 'Back' })}
                      className={cm.cn(
                        cm.sp('p', 2),
                        cm.cursorPointer,
                        cm.cornerRadius('full'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        cm.transition('colors'),
                      )}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        arrow_back
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => archive(selected.id)}
                    data-mol-id="starred-archive"
                    aria-label={t('common.archive', {}, { defaultValue: 'Archive' })}
                    className={cm.cn(
                      cm.sp('p', 2),
                      cm.cursorPointer,
                      cm.cornerRadius('full'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">
                      archive
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => trash(selected.id)}
                    data-mol-id="starred-delete"
                    aria-label={t('common.delete', {}, { defaultValue: 'Delete' })}
                    className={cm.cn(
                      cm.sp('p', 2),
                      cm.cursorPointer,
                      cm.cornerRadius('full'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">
                      delete
                    </span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => unstar(selected.id)}
                  data-mol-id="starred-unstar"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('full'),
                    cm.bgColor('warning-light'),
                    cm.textColor('warning'),
                    cm.borderWidth(),
                    cm.borderColor('warning', undefined, 30),
                    cm.when({ on: 'hover' }).bgColor('warning', 20),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    star
                  </span>
                  {t('meridian.starred.removeStar', {}, { defaultValue: 'Remove star' })}
                </button>
              </header>

              <div
                className={cm.cn(
                  cm.flex1,
                  cm.sp('px', 8),
                  cm.sp('py', 6),
                  cm.overflow('auto', 'y'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.maxW('4xl'),
                    cm.mxAuto,
                    cm.flex({ direction: 'col', gap: 'md' }),
                  )}
                >
                  <header
                    className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.sp('mb', 2))}
                  >
                    <h1
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                        cm.lineHeight('tight'),
                      )}
                      data-mol-id="starred-subject"
                    >
                      {selected.subject ||
                        t('meridian.inbox.noSubject', {}, { defaultValue: '(no subject)' })}
                    </h1>
                  </header>

                  <MeridianMessageCard
                    contextLine={formatRelativeTimestamp(selected.sent_at ?? selected.created_at)}
                    message={{
                      sender:
                        selected.from
                          .split('@')[0]
                          ?.replace(/[._-]+/g, ' ')
                          .replace(/\b\w/g, (c) => c.toUpperCase()) ?? selected.from,
                      senderEmail: selected.from,
                      initials: deriveInitials(selected.from),
                      recipients: ensureArray(selected.to).join(', '),
                      timestamp: formatRelativeTimestamp(selected.sent_at ?? selected.created_at),
                      body: (selected.body || '').split(/\n+/).filter(Boolean),
                      attachments: (selected.attachments ?? undefined)?.map((a) => ({
                        name: a.name,
                        sizeLabel: a.size_label ?? '',
                        icon: 'description',
                        tone: 'doc',
                      })),
                    }}
                  />
                </div>
              </div>
            </>
          ) : (
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.h('full'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'meridian.starred.selectMessage',
                {},
                { defaultValue: 'Select a starred message.' },
              )}
            </div>
          )}
        </section>
      </div>
    </MeridianAppShell>
  )
}

export default Starred
