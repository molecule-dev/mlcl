import { type FormEvent, type ReactElement, useEffect, useId, useRef, useState } from 'react'

import { FileDropzone } from '@molecule/app-file-dropzone-react'
import type { PickedFile } from '@molecule/app-filesystem'
import { isHttpError, serverErrorMessage } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

/** Must match `MAX_PDF_BYTES` in `api/handlers/documents.ts`. */
const MAX_PDF_BYTES = 8 * 1024 * 1024

interface DocumentSummary {
  id: string
  filename: string
  pageCount: number
  pagesOmitted: number
  truncated: boolean
  title: string | null
  author: string | null
  createdAt: string
}

interface DocumentDetail extends DocumentSummary {
  /** Pages without a text layer (scanned images): they need OCR. */
  emptyPages: number[]
}

interface Page {
  pageNumber: number
  text: string
}

function isSummary(value: unknown): value is DocumentSummary {
  const item = value as Partial<DocumentSummary> | null
  return typeof item?.id === 'string' && typeof item.filename === 'string'
}

/** Read `{ document, pages }` (both the extract and the detail answer), or `null`. */
function readDetail(body: unknown): { document: DocumentDetail; pages: Page[] } | null {
  const value = body as { document?: unknown; pages?: unknown } | null
  if (!isSummary(value?.document) || !Array.isArray(value.pages)) return null
  const document = value.document as DocumentDetail
  return {
    document: {
      ...document,
      emptyPages: Array.isArray(document.emptyPages) ? document.emptyPages : [],
    },
    pages: value.pages as Page[],
  }
}

/** The server's `errorKey` (sent with the translated message) when the request failed with one. */
function errorKeyOf(err: unknown): string | undefined {
  if (!isHttpError(err)) return undefined
  return err.errorKey ?? (err.response?.data as { errorKey?: string } | undefined)?.errorKey
}

/**
 * Upload a PDF and read its text page by page. The server extracts the text with pdf.js through
 * `@molecule/api-document-text` and stores each page, so the result reopens from the list below
 * (and is ready for search indexing). Scanned pages carry no text and are flagged for OCR.
 */
export function PdfTextPage(): ReactElement {
  const { t } = useTranslation()
  const http = useHttpClient()
  const ids = useId()

  const [documents, setDocuments] = useState<DocumentSummary[]>([])
  const [loadFailed, setLoadFailed] = useState(false)
  const [current, setCurrent] = useState<{ document: DocumentDetail; pages: Page[] } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // An encrypted PDF waits here until the user enters its password.
  const [locked, setLocked] = useState<PickedFile | null>(null)
  const [password, setPassword] = useState('')
  // Only the newest open/upload may write the viewer.
  const viewSeq = useRef(0)

  useEffect(() => {
    let cancelled = false
    const load = async (): Promise<void> => {
      try {
        const res = await http.get('/api/documents')
        if (cancelled) return
        const list = (res.data as { documents?: unknown } | null)?.documents
        if (Array.isArray(list) && list.every(isSummary)) setDocuments(list)
        else setLoadFailed(true)
      } catch (_error) {
        if (!cancelled) setLoadFailed(true)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [http])

  async function upload(file: PickedFile, pdfPassword?: string): Promise<void> {
    const ticket = ++viewSeq.current
    setUploading(true)
    setError(null)
    try {
      const form = new FormData()
      if (pdfPassword) form.append('password', pdfPassword)
      file.appendTo(form, 'file')
      const res = await http.post('/api/documents/extract', form)
      if (ticket !== viewSeq.current) return
      const detail = readDetail(res.data)
      if (!detail) {
        setError(
          t('documents.error', undefined, { defaultValue: 'The text could not be extracted.' }),
        )
        return
      }
      setLocked(null)
      setPassword('')
      setCurrent(detail)
      setDocuments((list) => [detail.document, ...list])
    } catch (err) {
      if (ticket !== viewSeq.current) return
      const key = errorKeyOf(err)
      if (key === 'documents.passwordRequired' || key === 'documents.wrongPassword') setLocked(file)
      setError(
        serverErrorMessage(err) ??
          t('documents.error', undefined, { defaultValue: 'The text could not be extracted.' }),
      )
    } finally {
      if (ticket === viewSeq.current) setUploading(false)
    }
  }

  async function open(id: string): Promise<void> {
    const ticket = ++viewSeq.current
    setError(null)
    try {
      const res = await http.get(`/api/documents/${encodeURIComponent(id)}`)
      if (ticket !== viewSeq.current) return
      const detail = readDetail(res.data)
      if (detail) setCurrent(detail)
      else
        setError(
          t('documents.openFailed', undefined, { defaultValue: 'Could not open the document.' }),
        )
    } catch (err) {
      if (ticket !== viewSeq.current) return
      setError(
        serverErrorMessage(err) ??
          t('documents.openFailed', undefined, { defaultValue: 'Could not open the document.' }),
      )
    }
  }

  async function remove(id: string): Promise<void> {
    setError(null)
    try {
      await http.delete(`/api/documents/${encodeURIComponent(id)}`)
      setDocuments((list) => list.filter((item) => item.id !== id))
      setCurrent((open) => (open?.document.id === id ? null : open))
    } catch (err) {
      setError(
        serverErrorMessage(err) ??
          t('documents.deleteFailed', undefined, {
            defaultValue: 'Could not delete the document.',
          }),
      )
    }
  }

  function unlock(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (locked && password) void upload(locked, password)
  }

  return (
    <div className={cm.cn(cm.container({ size: 'lg' }), cm.flex({ direction: 'col', gap: 'lg' }))}>
      <header className={cm.pageHeader}>
        <h1 className={cm.pageHeaderTitle}>
          {t('documents.title', undefined, { defaultValue: 'PDF text' })}
        </h1>
        <p className={cm.pageHeaderDescription}>
          {t('documents.description', undefined, {
            defaultValue: 'Upload a PDF to read and copy its text, page by page.',
          })}
        </p>
      </header>

      <FileDropzone
        accept="application/pdf,.pdf"
        maxSize={MAX_PDF_BYTES}
        disabled={uploading}
        onFiles={(files) => {
          if (files[0]) void upload(files[0])
        }}
        onRejected={() =>
          setError(t('documents.rejected', undefined, { defaultValue: 'Choose a PDF under 8 MB.' }))
        }
      >
        <p className={cm.textMuted}>
          {uploading
            ? t('documents.extracting', undefined, { defaultValue: 'Reading the PDF…' })
            : t('documents.dropHint', undefined, {
                defaultValue: 'Drop a PDF here, or click to choose one (up to 8 MB).',
              })}
        </p>
      </FileDropzone>

      {error ? (
        <div role="alert" className={cm.alert({ variant: 'error' })}>
          {error}
        </div>
      ) : null}

      {locked ? (
        <form
          onSubmit={unlock}
          className={cm.cn(
            cm.card({}),
            cm.cardContent,
            cm.flex({ gap: 'sm', align: 'end', wrap: 'wrap' }),
          )}
        >
          <div className={cm.formField}>
            <label htmlFor={`${ids}-password`} className={cm.label({ required: true })}>
              {t(
                'documents.passwordLabel',
                { name: locked.name },
                { defaultValue: 'Password for {{name}}' },
              )}
            </label>
            <input
              id={`${ids}-password`}
              type="password"
              autoComplete="off"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={cm.input({})}
            />
          </div>
          <button
            type="submit"
            disabled={uploading || !password}
            className={cm.button({ variant: 'solid' })}
          >
            {t('documents.unlock', undefined, { defaultValue: 'Unlock' })}
          </button>
        </form>
      ) : null}

      {current ? (
        <section data-mol-id="pdf-text-result" className={cm.flex({ direction: 'col', gap: 'md' })}>
          <div className={cm.flex({ direction: 'col', gap: 'xs' })}>
            <h2 className={cm.sectionHeading}>
              {current.document.title ?? current.document.filename}
            </h2>
            <p className={cm.cn(cm.textMuted, cm.textSize('sm'))}>
              {t(
                'documents.pageSummary',
                { count: current.document.pageCount },
                { defaultValue: '{{count}} pages' },
              )}
              {current.document.author ? ` · ${current.document.author}` : ''}
            </p>
          </div>
          {current.document.pagesOmitted > 0 ? (
            <div className={cm.alert({ variant: 'info' })}>
              {t(
                'documents.pagesOmitted',
                { shown: current.pages.length, omitted: current.document.pagesOmitted },
                {
                  defaultValue:
                    'Showing the first {{shown}} pages; {{omitted}} more were not read.',
                },
              )}
            </div>
          ) : null}
          {current.document.emptyPages.length > 0 ? (
            <div className={cm.alert({ variant: 'warning' })}>
              {t(
                'documents.scannedPages',
                { pages: current.document.emptyPages.join(', ') },
                {
                  defaultValue:
                    'No text found on pages {{pages}}. They are probably scanned images and need OCR.',
                },
              )}
            </div>
          ) : null}
          <ol className={cm.flex({ direction: 'col', gap: 'sm' })}>
            {current.pages.map((page) => (
              <li
                key={page.pageNumber}
                className={cm.cn(cm.card({ variant: 'outline' }), cm.cardContent)}
              >
                <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                  {t(
                    'documents.pageNumber',
                    { number: page.pageNumber },
                    { defaultValue: 'Page {{number}}' },
                  )}
                </h3>
                <p
                  className={cm.cn(
                    cm.whiteSpace('pre-wrap'),
                    cm.wordBreak('words'),
                    cm.textSize('sm'),
                  )}
                >
                  {page.text.trim()
                    ? page.text
                    : t('documents.noText', undefined, { defaultValue: '(no text on this page)' })}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className={cm.flex({ direction: 'col', gap: 'sm' })}>
        <h2 className={cm.sectionHeading}>
          {t('documents.listTitle', undefined, { defaultValue: 'Your documents' })}
        </h2>
        {loadFailed && documents.length === 0 ? (
          <div role="alert" className={cm.alert({ variant: 'error' })}>
            {t('documents.loadFailed', undefined, {
              defaultValue: 'Your documents could not be loaded. Reload to try again.',
            })}
          </div>
        ) : documents.length === 0 ? (
          <p className={cm.textMuted}>
            {t('documents.empty', undefined, { defaultValue: 'No documents yet.' })}
          </p>
        ) : (
          <ul className={cm.flex({ direction: 'col', gap: 'xs' })}>
            {documents.map((item) => (
              <li
                key={item.id}
                className={cm.flex({ justify: 'between', align: 'center', gap: 'sm' })}
              >
                <button
                  type="button"
                  onClick={() => void open(item.id)}
                  className={cm.button({ variant: 'link', size: 'sm' })}
                >
                  {item.title ?? item.filename}
                </button>
                <button
                  type="button"
                  onClick={() => void remove(item.id)}
                  className={cm.button({ variant: 'ghost', size: 'sm', color: 'error' })}
                >
                  {t('documents.delete', undefined, { defaultValue: 'Delete' })}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default PdfTextPage
