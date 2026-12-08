import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import type { DocumentVisibility } from '../components/DocumentVisibilityPill.js'
import { QuillonDocumentCard } from '../components/QuillonDocumentCard.js'
import { unwrapList } from '../lib/unwrap.js'

interface TrashedDoc {
  id: string
  owner_id: string
  title: string
  status: string
  content: { blocks?: Array<{ type: string; text?: string }> } | null
  trashed_at: string | null
  updated_at: string
}

function previewOf(doc: TrashedDoc): string {
  const blocks = doc.content?.blocks ?? []
  const para = blocks.find((b) => b.type === 'paragraph' && b.text)
  return para?.text ?? ''
}

export function Trash() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [docs, setDocs] = useState<TrashedDoc[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/documents/trash')
      .then((res) => {
        if (cancelled) return
        setDocs(unwrapList<TrashedDoc>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('trash.loadFailed', {}, { defaultValue: 'Could not load trash.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const restore = async (id: string): Promise<void> => {
    setBusyId(id)
    try {
      await http.post(`/api/documents/${id}/restore`, {})
      setDocs((prev) => prev.filter((d) => d.id !== id))
      void track({ name: 'doc.restored', properties: { document_id: id } })
    } catch (error) {
      logError('trash.restore', error)
      setError(t('trash.restoreFailed', {}, { defaultValue: 'Could not restore.' }))
    } finally {
      setBusyId(null)
    }
  }

  const deleteForever = async (id: string): Promise<void> => {
    setBusyId(id)
    try {
      await http.delete(`/api/documents/${id}`)
      setDocs((prev) => prev.filter((d) => d.id !== id))
      void track({ name: 'doc.deleted', properties: { document_id: id } })
    } catch (error) {
      logError('trash.deleteForever', error)
      setError(t('trash.deleteFailed', {}, { defaultValue: 'Could not delete.' }))
    } finally {
      setBusyId(null)
    }
  }

  const emptyTrash = async (): Promise<void> => {
    const count = docs.length
    for (const doc of docs) {
      try {
        await http.delete(`/api/documents/${doc.id}`)
      } catch (_error) {
        // best-effort — continue deleting remaining docs even if one fails
      }
    }
    setDocs([])
    void track({ name: 'trash.emptied', properties: { count } })
  }

  return (
    <div
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}
      data-testid="trash-root"
    >
      <header className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('secondary'),
            )}
          >
            {t('trash.eyebrow', {}, { defaultValue: 'Studio' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('trash.heading', {}, { defaultValue: 'Trash' })}
          </h1>
          <p
            className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'trash.subtitle',
              {},
              { defaultValue: 'Restore manuscripts you sent to trash, or remove them for good.' },
            )}
          </p>
        </div>
        {/* Shared two-step confirm: first click arms, second commits, 4s
            auto-disarm + Escape (data-testid preserved for the e2e specs). */}
        <ConfirmButton
          label={t('trash.emptyAll', {}, { defaultValue: 'Empty trash' })}
          confirmLabel={t(
            'trash.confirmEmpty',
            {},
            { defaultValue: 'Confirm — delete everything' },
          )}
          onConfirm={emptyTrash}
          disabled={docs.length === 0}
          color="error"
          testId="trash-empty-all"
        />
      </header>

      {error ? (
        <div
          className={cm.cn(
            cm.sp('p', 4),
            cm.accentCard({ tone: 'error' }),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 5),
            cm.textSize('sm'),
            cm.textColor('error'),
          )}
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <p
          className={cm.cn(
            cm.sp('py', 16),
            cm.textAlign('center'),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : docs.length === 0 ? (
        <p
          className={cm.cn(
            cm.sp('py', 16),
            cm.textAlign('center'),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
          data-testid="trash-empty"
        >
          {t('trash.empty', {}, { defaultValue: 'Nothing to recover.' })}
        </p>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'md' }),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'xl' }).gridColumns(3),
          )}
          data-testid="trash-grid"
        >
          {docs.map((d) => (
            <QuillonDocumentCard
              key={d.id}
              id={d.id}
              title={d.title || t('status.untitled', {}, { defaultValue: 'Untitled' })}
              preview={previewOf(d)}
              visibility={'private' as DocumentVisibility}
              collaborators={[{ id: d.owner_id, initials: 'YOU' }]}
              updatedAt={d.trashed_at ?? d.updated_at}
              dimmed
              footerSlot={
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <button
                    type="button"
                    onClick={() => restore(d.id)}
                    disabled={busyId === d.id}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.fontWeight('extrabold'),
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.borderColor('primary'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).bgColor('primary', 10),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                    data-testid={`trash-restore-${d.id}`}
                  >
                    {t('trash.restore', {}, { defaultValue: 'Restore' })}
                  </button>
                  <ConfirmButton
                    label={t('trash.deleteForever', {}, { defaultValue: 'Delete forever' })}
                    confirmLabel={t('trash.confirmDelete', {}, { defaultValue: 'Confirm delete' })}
                    onConfirm={() => deleteForever(d.id)}
                    disabled={busyId === d.id}
                    color="error"
                    size="sm"
                    testId={`trash-delete-${d.id}`}
                  />
                </div>
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default Trash
