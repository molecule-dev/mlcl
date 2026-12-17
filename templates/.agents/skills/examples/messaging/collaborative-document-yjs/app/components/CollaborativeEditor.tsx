import {
  type ChangeEvent,
  type ReactElement,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import type * as Y from 'yjs'

import { PresenceDot } from '@molecule/app-presence-indicator-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { useCollabDocument } from '../hooks/useCollabDocument.js'
import { type CollabSession, type CollabUser, LOCAL_ORIGIN } from '../lib/collab-client.js'

/** `GET /api/documents/:docId` (see api/handlers/documents.ts). */
interface DocumentInfo {
  id: string
  title: string
  isOwner: boolean
  linkAccess: 'none' | 'edit'
  you: CollabUser
}

/** The shared text lives under this name in the Y.Doc — every client must use the same one. */
const TEXT_NAME = 'content'

/**
 * Apply the textarea's new value to the Y.Text as ONE minimal edit: keep the
 * common prefix and suffix, delete what changed, insert what is new. Replacing
 * the whole text instead would make every keystroke a full rewrite and erase
 * whatever another editor typed at the same moment.
 */
function applyTextareaChange(session: CollabSession, previous: string, next: string): void {
  if (previous === next) return
  let start = 0
  const max = Math.min(previous.length, next.length)
  while (start < max && previous[start] === next[start]) start += 1
  let endPrevious = previous.length
  let endNext = next.length
  while (
    endPrevious > start &&
    endNext > start &&
    previous[endPrevious - 1] === next[endNext - 1]
  ) {
    endPrevious -= 1
    endNext -= 1
  }
  const text = session.doc.getText(TEXT_NAME)
  session.doc.transact(() => {
    if (endPrevious > start) text.delete(start, endPrevious - start)
    if (endNext > start) text.insert(start, next.slice(start, endNext))
  }, LOCAL_ORIGIN)
}

/** Shift a caret/selection through a remote edit so the local cursor stays put. */
function shiftSelection(
  delta: Y.YTextEvent['delta'],
  selection: { start: number; end: number },
): { start: number; end: number } {
  let { start, end } = selection
  let index = 0
  for (const op of delta) {
    if (typeof op.retain === 'number') {
      index += op.retain
    } else if (op.insert !== undefined) {
      const length = typeof op.insert === 'string' ? op.insert.length : 1
      if (index < start) start += length
      if (index < end) end += length
      index += length
    } else if (typeof op.delete === 'number') {
      if (index < start) start -= Math.min(op.delete, start - index)
      if (index < end) end -= Math.min(op.delete, end - index)
    }
  }
  return { start, end }
}

const cm = getClassMap()

/**
 * A plain-text document several people edit at once, with a live list of who
 * else is in it. The text is a `Y.Text` synced through the app's ws transport
 * and the `@molecule/api-realtime-yjs` engine; the server saves it.
 *
 * The `<textarea>` is UNCONTROLLED on purpose: remote edits are written to
 * `el.value` with the caret shifted around them (`shiftSelection`). A
 * controlled `value={text}` re-render moves the caret to the end on every
 * remote keystroke. For rich text, bind the same Y.Doc to an editor with a Yjs
 * binding (ProseMirror/Tiptap, CodeMirror) — the transport here is unchanged.
 */
export function CollaborativeEditor({ docId }: { docId: string }): ReactElement {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [info, setInfo] = useState<DocumentInfo | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [sharingBusy, setSharingBusy] = useState(false)
  const [sharingFailed, setSharingFailed] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const lastValue = useRef('')
  const composing = useRef(false)
  const pendingRemote = useRef(false)

  const load = useCallback(async (): Promise<void> => {
    try {
      const res = await http.get<DocumentInfo>(`/api/documents/${encodeURIComponent(docId)}`)
      if (!res.data?.you?.id) throw new Error('not a document')
      setInfo(res.data)
      setLoadFailed(false)
    } catch (_error) {
      setLoadFailed(true)
    }
  }, [http, docId])

  useEffect(() => {
    setInfo(null)
    void load()
  }, [load])

  // The hook keys its session on the user's id/name/color strings, so a new
  // `info` object from a refetch does not reconnect.
  const { status, session, hasSynced, peers } = useCollabDocument(
    info ? docId : null,
    info?.you ?? null,
  )

  // Remote edits → textarea (local edits are already there).
  useEffect(() => {
    const el = textareaRef.current
    if (!session || !el) return
    const text = session.doc.getText(TEXT_NAME)
    el.value = text.toString()
    lastValue.current = el.value
    const observer = (event: Y.YTextEvent, transaction: Y.Transaction): void => {
      if (transaction.origin === LOCAL_ORIGIN) return
      // Never rewrite the field under an active IME composition — that breaks
      // the composition. Catch up when it ends.
      if (composing.current) {
        pendingRemote.current = true
        return
      }
      const focused = document.activeElement === el
      const next = shiftSelection(event.delta, { start: el.selectionStart, end: el.selectionEnd })
      el.value = text.toString()
      lastValue.current = el.value
      if (focused) el.setSelectionRange(next.start, next.end)
    }
    text.observe(observer)
    return () => text.unobserve(observer)
  }, [session])

  const onChange = (e: ChangeEvent<HTMLTextAreaElement>): void => {
    if (!session) return
    applyTextareaChange(session, lastValue.current, e.target.value)
    lastValue.current = e.target.value
  }

  const onCompositionEnd = (): void => {
    composing.current = false
    const el = textareaRef.current
    if (!session || !el) return
    applyTextareaChange(session, lastValue.current, el.value)
    lastValue.current = el.value
    if (pendingRemote.current) {
      pendingRemote.current = false
      const caret = el.selectionEnd
      el.value = session.doc.getText(TEXT_NAME).toString()
      lastValue.current = el.value
      el.setSelectionRange(Math.min(caret, el.value.length), Math.min(caret, el.value.length))
    }
  }

  async function toggleSharing(): Promise<void> {
    if (!info || sharingBusy) return
    setSharingBusy(true)
    setSharingFailed(false)
    try {
      const res = await http.patch<{ linkAccess: 'none' | 'edit' }>(
        `/api/documents/${encodeURIComponent(docId)}/sharing`,
        { linkAccess: info.linkAccess === 'edit' ? 'none' : 'edit' },
      )
      setInfo((prev) => (prev ? { ...prev, linkAccess: res.data.linkAccess } : prev))
    } catch (_error) {
      setSharingFailed(true)
    } finally {
      setSharingBusy(false)
    }
  }

  if (!info) {
    return (
      <div className={cm.flex({ direction: 'col', align: 'center', gap: 'sm' })}>
        {loadFailed ? (
          <>
            <p role="alert" className={cm.textSize('sm')}>
              {t('collab.loadFailed', undefined, {
                defaultValue: 'Could not open this document.',
              })}
            </p>
            <button
              type="button"
              onClick={() => void load()}
              className={cm.button({ variant: 'ghost', size: 'sm' })}
            >
              {t('collab.retry', undefined, { defaultValue: 'Try again' })}
            </button>
          </>
        ) : (
          <p className={cm.textSize('sm')}>
            {t('collab.loading', undefined, { defaultValue: 'Opening…' })}
          </p>
        )}
      </div>
    )
  }

  const statusLabel =
    status === 'synced'
      ? t('collab.status.synced', undefined, { defaultValue: 'All changes synced' })
      : status === 'denied'
        ? t('collab.status.denied', undefined, {
            defaultValue: 'You no longer have access to this document.',
          })
        : status === 'reconnecting'
          ? t('collab.status.reconnecting', undefined, {
              defaultValue: 'Offline — your edits will sync when you reconnect.',
            })
          : t('collab.status.connecting', undefined, { defaultValue: 'Connecting…' })

  return (
    <section className={cm.flex({ direction: 'col', gap: 'md' })} data-mol-id="collab-editor">
      <header
        className={cm.flex({ direction: 'row', align: 'center', justify: 'between', gap: 'sm' })}
      >
        <h1 className={cm.cn(cm.textSize('xl'), cm.fontWeight('semibold'))}>{info.title}</h1>
        <ul
          className={cm.flex({ direction: 'row', align: 'center', gap: 'sm', wrap: 'wrap' })}
          aria-label={t('collab.peersLabel', undefined, { defaultValue: 'Also editing' })}
        >
          {peers.map((peer) => (
            <li key={peer.id} className={cm.flex({ direction: 'row', align: 'center', gap: 'xs' })}>
              <PresenceDot status="online" />
              {/* The user's color is data, not theme — inline is the only way to apply it. */}
              <span className={cm.textSize('sm')} style={{ color: peer.color }}>
                {peer.name || t('collab.anonymous', undefined, { defaultValue: 'Someone' })}
              </span>
            </li>
          ))}
        </ul>
      </header>

      <p
        role="status"
        className={cm.cn(cm.textSize('xs'), status === 'denied' ? cm.textError : cm.textMuted)}
      >
        {statusLabel}
      </p>

      <textarea
        ref={textareaRef}
        defaultValue=""
        onChange={onChange}
        onCompositionStart={() => {
          composing.current = true
        }}
        onCompositionEnd={onCompositionEnd}
        // Read-only until the first sync: typing into the empty local copy
        // before the stored text arrives would interleave the two.
        readOnly={!hasSynced || status === 'denied'}
        rows={18}
        aria-label={t('collab.editorLabel', undefined, { defaultValue: 'Document text' })}
        className={cm.textarea()}
      />

      {info.isOwner ? (
        <div className={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
          <span className={cm.textSize('sm')}>
            {info.linkAccess === 'edit'
              ? t('collab.sharing.on', undefined, {
                  defaultValue: 'Anyone signed in with the link can edit.',
                })
              : t('collab.sharing.off', undefined, {
                  defaultValue: 'Only you can open this document.',
                })}
          </span>
          <button
            type="button"
            disabled={sharingBusy}
            onClick={() => void toggleSharing()}
            className={cm.button({ variant: 'outline', size: 'sm' })}
          >
            {info.linkAccess === 'edit'
              ? t('collab.sharing.disable', undefined, { defaultValue: 'Stop sharing' })
              : t('collab.sharing.enable', undefined, { defaultValue: 'Share with link' })}
          </button>
        </div>
      ) : null}
      {sharingFailed ? (
        <p role="alert" className={cm.textError}>
          {t('collab.sharing.failed', undefined, {
            defaultValue: 'Sharing was not changed — try again.',
          })}
        </p>
      ) : null}
    </section>
  )
}
