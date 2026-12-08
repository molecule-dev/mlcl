import { useCallback, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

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

interface FolderViewProps {
  folder: 'sent' | 'archive' | 'trash' | 'spam'
  /** Translated heading text. */
  heading: string
  /** Empty-state copy. */
  emptyMessage: string
}

export function FolderView({ folder, heading, emptyMessage }: FolderViewProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const isMobile = useIsMobile()
  const { emails, loading, error, refetch, setEmails } = useEmails({
    folder,
    refreshKey,
    limit: 200,
  })
  const { labels } = useLabels()
  const labelsById = useMemo<Record<string, EmailLabel>>(() => {
    const out: Record<string, EmailLabel> = {}
    for (const l of labels) out[l.id] = l
    return out
  }, [labels])

  // Desktop keeps a default selection; mobile collapses to list → detail
  // (list stays full-width until a row is tapped).
  const selected: EmailRow | null = useMemo(() => {
    if (isMobile) return (emails.find((e) => e.id === selectedId) ?? null) as EmailRow | null
    return (emails.find((e) => e.id === selectedId) ?? emails[0] ?? null) as EmailRow | null
  }, [emails, selectedId, isMobile])

  const refresh = useCallback(() => {
    setRefreshKey((k) => k + 1)
    void refetch()
  }, [refetch])

  const restoreToInbox = useCallback(
    async (id: string) => {
      setEmails((curr) => curr.filter((e) => e.id !== id))
      setSelectedId(null)
      try {
        await http.put(`/api/emails/${id}/move`, { folder: 'inbox' })
        track({ name: 'folder.moved', properties: { email_id: id, folder: 'inbox' } })
      } finally {
        refresh()
      }
    },
    [http, setEmails, refresh],
  )

  const remove = useCallback(
    async (id: string) => {
      setEmails((curr) => curr.filter((e) => e.id !== id))
      setSelectedId(null)
      try {
        await http.delete(`/api/emails/${id}`)
        track({
          name: 'email.deleted',
          properties: { email_id: id, permanent: folder === 'trash' },
        })
      } finally {
        refresh()
      }
    },
    [http, setEmails, refresh, folder],
  )

  return (
    <MeridianAppShell refreshKey={refreshKey}>
      <div
        className={cm.cn(cm.flex({}), cm.h('full'), cm.overflow('hidden'))}
        data-mol-id={`page-${folder}`}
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
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container-lowest'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {heading}
            </h2>
            <span
              className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
              data-mol-id={`${folder}-count`}
            >
              {t(
                'meridian.folder.count',
                { count: emails.length },
                { defaultValue: '{{count}} messages' },
              )}
            </span>
          </header>
          <div className={cm.cn(cm.flex1, cm.overflow('auto', 'y'))} data-mol-id={`${folder}-list`}>
            {loading && (
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                )}
              >
                {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
              </div>
            )}
            {!loading && error && (
              <div className={cm.cn(cm.sp('p', 6), cm.textColor('error'), cm.textSize('sm'))}>
                {error}
              </div>
            )}
            {!loading && emails.length === 0 && (
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                )}
                data-mol-id={`${folder}-empty`}
              >
                {emptyMessage}
              </div>
            )}
            {emails.map((row) => (
              <MeridianThreadRow
                key={row.id}
                thread={emailToThreadRow(row, labelsById)}
                active={row.id === selected?.id}
                onClick={() => setSelectedId(row.id)}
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
                      data-mol-id={`${folder}-back`}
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
                  {(folder === 'archive' || folder === 'trash' || folder === 'spam') && (
                    <button
                      type="button"
                      onClick={() => restoreToInbox(selected.id)}
                      data-mol-id={`${folder}-restore`}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.fontWeight('semibold'),
                        cm.textSize('sm'),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary', 10),
                        cm.textColor('primary-dark'),
                        cm.when({ on: 'hover' }).bgColor('primary', 20),
                        cm.transition('colors'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                        aria-hidden="true"
                      >
                        unarchive
                      </span>
                      {t('meridian.folder.restore', {}, { defaultValue: 'Move to inbox' })}
                    </button>
                  )}
                </div>
                {folder === 'trash' ? (
                  <ConfirmButton
                    label={t(
                      'meridian.folder.deleteForever',
                      {},
                      { defaultValue: 'Delete permanently' },
                    )}
                    confirmLabel={t(
                      'meridian.folder.confirmDeleteForever',
                      {},
                      { defaultValue: 'Tap again to delete forever' },
                    )}
                    aria-label={t(
                      'meridian.folder.delete',
                      {},
                      { defaultValue: 'Permanently delete' },
                    )}
                    onConfirm={() => remove(selected.id)}
                    disarmSeconds={6}
                    color="error"
                    data-mol-id={`${folder}-delete`}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => remove(selected.id)}
                    data-mol-id={`${folder}-delete`}
                    aria-label={t('meridian.folder.delete', {}, { defaultValue: 'Delete' })}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.cornerRadius('full'),
                      cm.textColor('error'),
                      cm.when({ on: 'hover' }).bgColor('error', 10),
                      cm.transition('colors'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      delete
                    </span>
                    {t('common.delete', {}, { defaultValue: 'Delete' })}
                  </button>
                )}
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
                      data-mol-id={`${folder}-subject`}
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
              {emptyMessage}
            </div>
          )}
        </section>
      </div>
    </MeridianAppShell>
  )
}

export function Sent() {
  const { t } = useTranslation()
  return (
    <FolderView
      folder="sent"
      heading={t('meridian.sent.title', {}, { defaultValue: 'Sent' })}
      emptyMessage={t(
        'meridian.sent.empty',
        {},
        { defaultValue: 'You haven\u2019t sent anything yet.' },
      )}
    />
  )
}

export function Archive() {
  const { t } = useTranslation()
  return (
    <FolderView
      folder="archive"
      heading={t('common.archive', {}, { defaultValue: 'Archive' })}
      emptyMessage={t('meridian.archive.empty', {}, { defaultValue: 'Archive is empty.' })}
    />
  )
}

export function Trash() {
  const { t } = useTranslation()
  return (
    <FolderView
      folder="trash"
      heading={t('meridian.trash.title', {}, { defaultValue: 'Trash' })}
      emptyMessage={t('meridian.trash.empty', {}, { defaultValue: 'Trash is empty.' })}
    />
  )
}

export function Spam() {
  const { t } = useTranslation()
  return (
    <FolderView
      folder="spam"
      heading={t('meridian.spam.title', {}, { defaultValue: 'Spam' })}
      emptyMessage={t('meridian.spam.empty', {}, { defaultValue: 'No spam.' })}
    />
  )
}

export default FolderView
