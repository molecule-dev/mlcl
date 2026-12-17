/**
 * PDF text extraction: `POST /documents/extract` takes one PDF (multipart field `file`, optional
 * `password`) and stores its text page by page; `GET /documents` lists the caller's documents,
 * `GET /documents/:id` returns one with its pages, `DELETE /documents/:id` removes it. Mount at
 * `/documents` in `api/src/handlers/index.ts` so the app reaches `/api/documents`.
 *
 * Text comes from `extractDocumentText()` (`@molecule/api-document-text`, bonded to pdf.js). The
 * upload is held in memory only for the parse (`receiveUploads({ storage: 'memory' })`); the PDF
 * itself is not kept. Store it with the uploads bond as well if the app must show the original.
 */
import { type Request, type RequestHandler, type Response, Router } from 'express'

import { getLogger } from '@molecule/api-bond'
import {
  create,
  deleteById,
  deleteMany,
  findById,
  findMany,
  withTransaction,
} from '@molecule/api-database'
import { type DocumentTextResult, extractDocumentText } from '@molecule/api-document-text'
import { t } from '@molecule/api-i18n'
import { consume } from '@molecule/api-rate-limit'
import { getUploads, receiveUploads } from '@molecule/api-uploads'

const logger = getLogger()

/** The largest PDF accepted. pdf.js parses in this process, so keep the input bounded. */
const MAX_PDF_BYTES = 8 * 1024 * 1024
/** Pages read and stored per document; `pagesOmitted` reports the rest. */
const MAX_PAGES = 200
const HOUR_MS = 60 * 60 * 1000
const EXTRACTIONS_PER_HOUR = 30

/** A row of `pdf_documents` (see the README migration). */
interface DocumentRow {
  id: string
  user_id: string
  filename: string
  page_count: number
  pages_omitted: number
  truncated: boolean | number
  title: string | null
  author: string | null
  created_at: string
}

/** A row of `pdf_document_pages`: one page's text, the unit you index or preview. */
interface PageRow {
  id: string
  document_id: string
  page_number: number
  text: string
}

const toDocument = (row: DocumentRow) => ({
  id: row.id,
  filename: row.filename,
  pageCount: row.page_count,
  pagesOmitted: row.pages_omitted,
  // SQLite returns booleans as 0/1.
  truncated: Boolean(row.truncated),
  title: row.title,
  author: row.author,
  createdAt: row.created_at,
})

/** Pages with no text layer: scanned images. Their words need OCR (`@molecule/api-ocr`), not this. */
const emptyPages = (pages: ReadonlyArray<{ pageNumber: number; text: string }>): number[] =>
  pages.filter((page) => !page.text.trim()).map((page) => page.pageNumber)

const requireUser: RequestHandler = (_req, res, next) => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

/** Throttle BEFORE the body is read: parsing is CPU work an abuser could otherwise repeat freely. */
const limitExtractions: RequestHandler = async (_req, res, next) => {
  const limit = await consume(`pdf-extract:${res.locals.session.userId}`, 1, {
    windowMs: HOUR_MS,
    max: EXTRACTIONS_PER_HOUR,
  })
  if (!limit.allowed) {
    res.status(429).json({
      error: t('documents.rateLimited', undefined, {
        defaultValue: 'You have uploaded too many documents. Try again later.',
      }),
      errorKey: 'documents.rateLimited',
      retryAfter: limit.retryAfter,
    })
    return
  }
  next()
}

/** pdf.js reports failures by exception name, sometimes wrapped as the `cause`. */
function pdfErrorName(error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined
  if (error.name && error.name !== 'Error') return error.name
  return error.cause instanceof Error ? error.cause.name : undefined
}

async function ownedDocument(req: Request, res: Response): Promise<DocumentRow | null> {
  const row = await findById<DocumentRow>('pdf_documents', String(req.params.id))
  return row && row.user_id === res.locals.session.userId ? row : null
}

const router = Router()

router.post(
  '/extract',
  requireUser,
  limitExtractions,
  // Refuses a non-multipart body or another type (415), a file over the cap (413) and a missing
  // file (400) before the handler runs. `storage: 'memory'` hands the bytes over as `file.buffer`.
  receiveUploads({
    field: 'file',
    storage: 'memory',
    types: ['application/pdf'],
    maxFileBytes: MAX_PDF_BYTES,
    maxFiles: 1,
    maxFields: 1,
    maxFieldBytes: 1024,
  }),
  async (req: Request, res: Response) => {
    const [file] = getUploads(req, 'file')
    // The declared type is the client's claim: check the PDF signature in the bytes themselves.
    if (!file?.buffer || !file.buffer.subarray(0, 1024).includes('%PDF-')) {
      res.status(415).json({
        error: t('documents.notPdf', undefined, { defaultValue: 'That file is not a PDF.' }),
        errorKey: 'documents.notPdf',
      })
      return
    }
    const bytes = file.buffer
    const body = req.body as { password?: unknown } | undefined
    const password = typeof body?.password === 'string' && body.password ? body.password : undefined

    let result: DocumentTextResult
    try {
      result = await extractDocumentText(
        // A copy: the parser may take ownership of the buffer it is given.
        { data: new Uint8Array(bytes), ...(password ? { password } : {}) },
        { maxPages: MAX_PAGES },
      )
    } catch (error) {
      const name = pdfErrorName(error)
      if (name === 'PasswordException') {
        res.status(422).json({
          error: password
            ? t('documents.wrongPassword', undefined, {
                defaultValue: 'That password is not correct.',
              })
            : t('documents.passwordRequired', undefined, {
                defaultValue: 'This PDF is password-protected. Enter its password.',
              }),
          errorKey: password ? 'documents.wrongPassword' : 'documents.passwordRequired',
        })
        return
      }
      if (name === 'InvalidPDFException' || name === 'FormatError') {
        res.status(422).json({
          error: t('documents.unreadable', undefined, {
            defaultValue: 'This PDF is damaged or not a valid PDF.',
          }),
          errorKey: 'documents.unreadable',
        })
        return
      }
      logger.error('documents: text extraction failed', { error })
      res.status(500).json({
        error: t('documents.extractFailed', undefined, {
          defaultValue: 'The text could not be extracted. Try again.',
        }),
        errorKey: 'documents.extractFailed',
      })
      return
    }

    const userId = res.locals.session.userId as string
    // One transaction: a document row never exists without all of its pages.
    const saved = await withTransaction(async () => {
      const created = await create<DocumentRow>('pdf_documents', {
        user_id: userId,
        filename: (file.filename || 'document.pdf').slice(0, 255),
        page_count: result.pageCount,
        pages_omitted: result.pagesOmitted,
        truncated: result.truncated,
        title: result.info?.title ?? null,
        author: result.info?.author ?? null,
        created_at: new Date().toISOString(),
      })
      if (!created.data) throw new Error('The pdf_documents insert returned no row')
      for (const page of result.pages) {
        await create('pdf_document_pages', {
          document_id: created.data.id,
          page_number: page.pageNumber,
          text: page.text,
        })
      }
      return created.data
    })

    res.status(201).json({
      document: { ...toDocument(saved), emptyPages: emptyPages(result.pages) },
      pages: result.pages,
    })
  },
)

router.get('/', requireUser, async (_req, res) => {
  const rows = await findMany<DocumentRow>('pdf_documents', {
    where: [{ field: 'user_id', operator: '=', value: res.locals.session.userId }],
    orderBy: [{ field: 'created_at', direction: 'desc' }],
    limit: 50,
  })
  res.json({ documents: rows.map(toDocument) })
})

router.get('/:id', requireUser, async (req, res) => {
  const row = await ownedDocument(req, res)
  if (!row) {
    res
      .status(404)
      .json({ error: t('documents.notFound', undefined, { defaultValue: 'Not found' }) })
    return
  }
  const pageRows = await findMany<PageRow>('pdf_document_pages', {
    where: [{ field: 'document_id', operator: '=', value: row.id }],
    orderBy: [{ field: 'page_number', direction: 'asc' }],
    limit: MAX_PAGES,
  })
  const pages = pageRows.map((page) => ({ pageNumber: page.page_number, text: page.text }))
  res.json({ document: { ...toDocument(row), emptyPages: emptyPages(pages) }, pages })
})

router.delete('/:id', requireUser, async (req, res) => {
  const row = await ownedDocument(req, res)
  if (!row) {
    res
      .status(404)
      .json({ error: t('documents.notFound', undefined, { defaultValue: 'Not found' }) })
    return
  }
  await withTransaction(async () => {
    await deleteMany('pdf_document_pages', [{ field: 'document_id', operator: '=', value: row.id }])
    await deleteById('pdf_documents', row.id)
  })
  res.status(204).end()
})

export default router
