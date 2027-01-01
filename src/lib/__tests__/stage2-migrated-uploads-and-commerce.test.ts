// @vitest-environment jsdom
import { createHmac } from 'node:crypto'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { Readable } from 'node:stream'

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import express, { type Router } from 'express'
import * as react from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { createPool, createStore } from '@molecule/api-database-sqlite'
import { setUploadParserFactory } from '@molecule/api-middleware-body-parser'
import { uploadParserFactory } from '@molecule/api-middleware-body-parser-express'
import { validateBody } from '@molecule/api-middleware-validation'
import { verifyWebhookSignature } from '@molecule/api-payments-stripe'
import {
  discardUploads,
  getUploads,
  receiveUploads,
  sendUpload,
  setProvider as setUploadProvider,
  type UploadedFile,
} from '@molecule/api-uploads'
import { resetQueryClient, setProvider as setQueryProvider } from '@molecule/app-query'
import { provider as memoryQueryProvider } from '@molecule/app-query-memory'
import { QueryContent, useQuery } from '@molecule/app-query-react'
import { useAsyncState } from '@molecule/app-react'
import { setClassMap } from '@molecule/app-ui'
import { classMap } from '@molecule/app-ui-tailwind'

const storedFiles = new Map<string, Buffer>()
let uploadSeq = 0

setUploadParserFactory(uploadParserFactory)
setUploadProvider({
  upload(fieldname, stream, info) {
    const chunks: Buffer[] = []
    const id = `stored-file-${++uploadSeq}`
    const file: UploadedFile = {
      id,
      fieldname,
      filename: info.filename ?? '',
      mimetype: info.mimeType,
      encoding: info.encoding,
      size: 0,
      uploaded: false,
    }
    file.uploadPromise = new Promise<void>((resolve, reject) => {
      stream.on('data', (chunk: Buffer) => chunks.push(chunk))
      stream.on('error', reject)
      stream.on('end', () => {
        const bytes = Buffer.concat(chunks)
        storedFiles.set(file.id, bytes)
        file.size = bytes.length
        file.uploaded = true
        resolve()
      })
    })
    return file
  },
  abortUpload: () => {},
  async deleteFile(id) {
    storedFiles.delete(id)
  },
  async getFile(id) {
    const bytes = storedFiles.get(id)
    return bytes ? Readable.from(bytes) : null
  },
})

async function sendExpressRequest<T>(
  router: Router,
  path: string,
  init: RequestInit,
  consume: (response: Response) => Promise<T>,
  userId = 'user-1',
  role = 'member',
): Promise<T> {
  const app = express()
  app.use((_req, res, next) => {
    res.locals.session = { userId, role }
    next()
  })
  app.use(router)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const { port } = server.address() as AddressInfo
    return await consume(await fetch(`http://127.0.0.1:${port}${path}`, init))
  } finally {
    server.close()
  }
}

function makeMultipartInit(type: string, fields: Record<string, string> = {}): RequestInit {
  const boundary = '----Stage2UploadBoundary987654321'
  const parts: string[] = []
  for (const [k, v] of Object.entries(fields)) {
    parts.push(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`)
  }
  parts.push(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="file.pdf"\r\nContent-Type: ${type}\r\n\r\ntest file\r\n--${boundary}--\r\n`,
  )
  return {
    method: 'POST',
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
    body: Buffer.from(parts.join(''), 'utf8'),
  }
}

beforeEach(() => {
  storedFiles.clear()
  uploadSeq = 0
  setQueryProvider(memoryQueryProvider)
  resetQueryClient()
  setClassMap(classMap)
})

afterEach(() => {
  cleanup()
  resetQueryClient()
})

describe('Stage 2 migrated: @molecule/api-uploads receiveUploads, sendUpload, discardUploads, and ownership guards', () => {
  it('stores allowed PDF without leaking storage key, rejects active SVG and invalid fields without leaving blobs, serves safe download headers, and enforces maxFields: 0', async () => {
    const pool = createPool({ path: ':memory:' })
    const store = createStore(pool)
    try {
      await pool.query(
        'CREATE TABLE attachments (id TEXT PRIMARY KEY, file_id TEXT, parent_id TEXT, user_id TEXT, filename TEXT, mimetype TEXT)',
      )
      await pool.query('CREATE TABLE parents (id TEXT PRIMARY KEY, user_id TEXT)')
      await store.create('parents', { id: 'record-1', user_id: 'user-1' })

      const router = express.Router()
      // 1. Product upload: rejects active types (SVG -> 415) and invalid price (400 -> discardUploads cleans blob).
      router.post(
        '/products',
        receiveUploads({ field: 'file', types: ['application/pdf'], maxFiles: 1 }) as never,
        async (req, res) => {
          const [uploaded] = getUploads(req as never)
          const price = Number((req.body as { price?: string })?.price)
          if (!Number.isInteger(price) || price <= 0) {
            await discardUploads(req as never)
            res.status(400).json({ error: 'Invalid price' })
            return
          }
          res.status(201).json({ title: (req.body as { title?: string }).title, price, id: 'p1' })
          expect(uploaded?.id).toBeTruthy()
        },
      )

      // 2. Attachment download with parent ownership verification + sendUpload headers.
      router.get('/attachments/:id/download', async (req, res) => {
        const row = await store.findById<{
          id: string
          file_id: string
          parent_id: string
          filename: string
        }>('attachments', req.params.id)
        const parent = row
          ? await store.findById<{ id: string; user_id: string }>('parents', row.parent_id)
          : null
        if (!row || !parent || parent.user_id !== res.locals.session?.userId) {
          res.status(404).json({ error: 'Not found' })
          return
        }
        const bytes = storedFiles.get(row.file_id)
        if (!bytes) {
          res.status(404).end()
          return
        }
        await sendUpload(res, Readable.from(bytes), { filename: row.filename })
      })

      // 3. File-only avatar route with maxFields: 0 refuses extra fields with 413 and leaves 0 blobs.
      router.post(
        '/avatar',
        receiveUploads({ field: 'file', types: ['image/png'], maxFiles: 1, maxFields: 0 }) as never,
        (_req, res) => {
          res.status(200).json({ ok: true })
        },
      )

      // Allowed PDF succeeds and response hides internal storage key.
      const okRes = await sendExpressRequest(
        router,
        '/products',
        makeMultipartInit('application/pdf', { title: 'Guide', price: '1200' }),
        async (r) => ({ status: r.status, body: (await r.json()) as Record<string, unknown> }),
        'user-1',
        'admin',
      )
      expect(okRes.status).toBe(201)
      expect(okRes.body).toMatchObject({ title: 'Guide', price: 1200 })
      expect(okRes.body).not.toHaveProperty('storage_key')
      expect(storedFiles.size).toBe(1)

      storedFiles.clear()
      // Invalid non-integer price returns 400 and leaves 0 blobs.
      const badPrice = await sendExpressRequest(
        router,
        '/products',
        makeMultipartInit('application/pdf', { title: 'Guide', price: '12.5' }),
        async (r) => {
          await r.arrayBuffer()
          return r.status
        },
      )
      expect(badPrice).toBe(400)
      expect(storedFiles.size).toBe(0)

      // Active SVG returns 415 and leaves 0 blobs.
      const svgStatus = await sendExpressRequest(
        router,
        '/products',
        makeMultipartInit('image/svg+xml', { title: 'Art', price: '1200' }),
        async (r) => {
          await r.arrayBuffer()
          return r.status
        },
      )
      expect(svgStatus).toBe(415)
      expect(storedFiles.size).toBe(0)

      // Owned attachment served via sendUpload has safe download headers; former/other owner gets 404 leaving bytes intact.
      storedFiles.set('blob-owned', Buffer.from('document bytes'))
      await store.create('attachments', {
        id: 'att-1',
        file_id: 'blob-owned',
        parent_id: 'record-1',
        user_id: 'user-1',
        filename: 'document.pdf',
        mimetype: 'application/pdf',
      })
      await sendExpressRequest(
        router,
        '/attachments/att-1/download',
        {},
        async (r) => {
          expect(r.status).toBe(200)
          expect(r.headers.get('Content-Type')).toBe('application/octet-stream')
          expect(r.headers.get('Content-Disposition')).toContain('attachment')
          expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff')
          expect(r.headers.get('Content-Security-Policy') ?? '').toContain('sandbox')
          expect(await r.text()).toBe('document bytes')
        },
        'user-1',
      )

      const nonOwnerStatus = await sendExpressRequest(
        router,
        '/attachments/att-1/download',
        {},
        async (r) => {
          await r.arrayBuffer()
          return r.status
        },
        'user-2',
      )
      expect(nonOwnerStatus).toBe(404)
      expect(storedFiles.has('blob-owned')).toBe(true)

      // File-only avatar form rejects unexpected field with 413 and leaves no new blob.
      storedFiles.clear()
      const avatarStatus = await sendExpressRequest(
        router,
        '/avatar',
        makeMultipartInit('image/png', { note: 'unexpected field' }),
        async (r) => {
          await r.arrayBuffer()
          return r.status
        },
      )
      expect(avatarStatus).toBe(413)
      expect(storedFiles.size).toBe(0)
    } finally {
      await pool.end()
    }
  })

  it('QueryContent attachment list distinguishes failure/malformed responses from empty list and clears prior record state on parentId switch', async () => {
    interface AttachmentRow {
      id: string
      filename: string
    }
    const fetchList = vi.fn<(parentId: string) => Promise<AttachmentRow[]>>()

    function AttachmentsView({ parentId }: { parentId: string }): react.ReactElement {
      const query = useQuery<AttachmentRow[]>({
        key: ['attachments', parentId],
        fetch: async () => {
          const rows = await fetchList(parentId)
          if (!Array.isArray(rows)) throw new Error('Could not load the attachments')
          return rows
        },
      })
      return react.createElement(QueryContent<AttachmentRow[]>, {
        query,
        pending: react.createElement('p', { role: 'status' }, 'Loading attachments...'),
        error: () =>
          react.createElement(
            'div',
            { role: 'alert' },
            'Could not load the attachments',
            react.createElement(
              'button',
              { type: 'button', onClick: () => void query.refetch() },
              'Retry',
            ),
          ),
        children: (items) =>
          items.length === 0
            ? react.createElement('p', null, 'No files attached yet')
            : react.createElement(
                'ul',
                null,
                items.map((item) => react.createElement('li', { key: item.id }, item.filename)),
              ),
      })
    }

    // 1. Failed load reports alert (never "No files attached yet") and retry recovers.
    fetchList.mockRejectedValueOnce(new Error('HTTP 500'))
    const view = render(react.createElement(AttachmentsView, { parentId: 'o1' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(view.container.textContent).not.toContain('No files attached yet')

    fetchList.mockResolvedValueOnce([{ id: 'a1', filename: 'a.txt' }])
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    })
    expect(await screen.findByText('a.txt')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()

    // 2. Switching parentId clears prior record's rows immediately and renders genuine empty list.
    fetchList.mockResolvedValueOnce([])
    view.rerender(react.createElement(AttachmentsView, { parentId: 'o2' }))
    expect(await screen.findByText('No files attached yet')).toBeTruthy()
    expect(view.container.textContent).not.toContain('a.txt')
  })
})

describe('Stage 2 migrated: Stripe checkout validation, atomic claim CAS, and raw-body webhook signature verification', () => {
  it('enforces real Zod validateBody, SQLite compare-and-set checkout claim, nonce-matched release, and real HMAC webhook verification', async () => {
    const pool = createPool({ path: ':memory:' })
    const store = createStore(pool)
    const prevKey = process.env.STRIPE_SECRET_KEY
    const prevWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET
    process.env.STRIPE_SECRET_KEY = 'sk_test_stage2_only'
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_stage2_test_secret'

    try {
      await pool.query(
        'CREATE TABLE orders (id TEXT PRIMARY KEY, user_id TEXT, status TEXT, checkout_attempt TEXT)',
      )
      await store.create('orders', {
        id: 'order-1',
        user_id: 'user-1',
        status: 'pending',
        checkout_attempt: null,
      })
      await store.create('orders', {
        id: 'order-paid',
        user_id: 'user-1',
        status: 'paid',
        checkout_attempt: null,
      })

      // 1. Real @molecule/api-middleware-validation rejects missing fields, non-URL successUrl, malformed email.
      const checkoutSchema = z.object({
        priceId: z.string().min(1),
        orderId: z.string().min(1).optional(),
        customerEmail: z.string().email().optional(),
        successUrl: z.string().url(),
        cancelUrl: z.string().url(),
      })
      const validator = validateBody(checkoutSchema)

      const runValidation = async (body: unknown): Promise<{ status: number; body: unknown }> => {
        const res = {
          statusCode: 200,
          payload: undefined as unknown,
          status(code: number) {
            this.statusCode = code
            return this
          },
          json(data: unknown) {
            this.payload = data
            return this
          },
        }
        let passed = false
        await validator({ body } as never, res as never, () => {
          passed = true
        })
        return { status: passed ? 200 : res.statusCode, body: res.payload }
      }

      expect((await runValidation({})).status).toBe(400)
      const invalidFields = await runValidation({
        priceId: 'price_1',
        successUrl: 'not a url',
        cancelUrl: 'https://a.test/no',
        customerEmail: 'not-an-email',
      })
      expect(invalidFields.status).toBe(400)
      expect(
        (
          await runValidation({
            priceId: 'price_1',
            successUrl: 'https://a.test/ok',
            cancelUrl: 'https://a.test/no',
          })
        ).status,
      ).toBe(200)

      // 2. Atomic compare-and-set claim on real SQLite prevents concurrent double-checkout.
      const claim1 = await store.updateMany(
        'orders',
        [
          { field: 'id', operator: '=', value: 'order-1' },
          { field: 'checkout_attempt', operator: 'is_null' },
          { field: 'status', operator: '!=', value: 'paid' },
        ],
        { checkout_attempt: 'attempt-1' },
      )
      expect(claim1.affected).toBe(1)

      const claim2 = await store.updateMany(
        'orders',
        [
          { field: 'id', operator: '=', value: 'order-1' },
          { field: 'checkout_attempt', operator: 'is_null' },
          { field: 'status', operator: '!=', value: 'paid' },
        ],
        { checkout_attempt: 'attempt-2' },
      )
      expect(claim2.affected).toBe(0)

      // Already-paid order cannot be claimed either.
      const claimPaid = await store.updateMany(
        'orders',
        [
          { field: 'id', operator: '=', value: 'order-paid' },
          { field: 'checkout_attempt', operator: 'is_null' },
          { field: 'status', operator: '!=', value: 'paid' },
        ],
        { checkout_attempt: 'attempt-paid' },
      )
      expect(claimPaid.affected).toBe(0)

      // Mismatched nonce cannot release attempt-1's claim; matching nonce releases it.
      const wrongRelease = await store.updateMany(
        'orders',
        [
          { field: 'id', operator: '=', value: 'order-1' },
          { field: 'checkout_attempt', operator: '=', value: 'other-nonce' },
        ],
        { checkout_attempt: null },
      )
      expect(wrongRelease.affected).toBe(0)

      const matchingRelease = await store.updateMany(
        'orders',
        [
          { field: 'id', operator: '=', value: 'order-1' },
          { field: 'checkout_attempt', operator: '=', value: 'attempt-1' },
        ],
        { checkout_attempt: null },
      )
      expect(matchingRelease.affected).toBe(1)

      // 3. Real Stripe HMAC signature verification on RAW bytes via @molecule/api-payments-stripe.
      const payloadObj = {
        id: 'evt_stage2_1',
        object: 'event',
        type: 'checkout.session.completed',
        data: { object: { id: 'cs_stage2_1', metadata: { orderId: 'order-1' } } },
      }
      const rawPayload = JSON.stringify(payloadObj)
      const timestamp = Math.floor(Date.now() / 1000)
      const sigHex = createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET)
        .update(`${timestamp}.${rawPayload}`, 'utf8')
        .digest('hex')
      const validHeader = `t=${timestamp},v1=${sigHex}`

      // Forged signature rejected.
      expect(() =>
        verifyWebhookSignature(Buffer.from(rawPayload, 'utf8'), `t=${timestamp},v1=0000`),
      ).toThrow()

      // Re-serialized / modified bytes fail HMAC verification even with the same semantic object.
      expect(() =>
        verifyWebhookSignature(
          Buffer.from(JSON.stringify(payloadObj, null, 2), 'utf8'),
          validHeader,
        ),
      ).toThrow()

      // Exact raw bytes verify and mark the metadata order paid; unknown order returns affected: 0.
      const verified = verifyWebhookSignature(Buffer.from(rawPayload, 'utf8'), validHeader)
      expect(verified.type).toBe('checkout.session.completed')
      const completedMeta = (verified.data.object as { metadata?: { orderId?: string } }).metadata
      expect(completedMeta?.orderId).toBe('order-1')

      const paidUpdate = await store.updateById('orders', completedMeta!.orderId!, {
        status: 'paid',
      })
      expect(paidUpdate.affected).toBe(1)
      expect((await store.findById<{ status: string }>('orders', 'order-1'))?.status).toBe('paid')

      const missingUpdate = await store.updateById('orders', 'missing-order', { status: 'paid' })
      expect(missingUpdate.affected).toBe(0)
    } finally {
      if (prevKey === undefined) delete process.env.STRIPE_SECRET_KEY
      else process.env.STRIPE_SECRET_KEY = prevKey
      if (prevWebhookSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET
      else process.env.STRIPE_WEBHOOK_SECRET = prevWebhookSecret
      await pool.end()
    }
  })
})

describe('Stage 2 migrated: coupon verdict distinction and portal navigation URL validation', () => {
  it('distinguishes business rejection from transport failure via useAsyncState and rejects unsafe portal URLs (javascript:, data:, //, /\\)', async () => {
    const isSafePortalUrl = (raw: unknown, origin: string): raw is string => {
      if (typeof raw !== 'string' || !raw.trim()) return false
      if (/^(?:javascript|data):/i.test(raw.trim())) return false
      if (raw.startsWith('//') || raw.startsWith('\\\\')) return false
      try {
        const parsed = new URL(raw, origin)
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false
        if (raw.startsWith('/') && parsed.origin !== origin) return false
        return true
      } catch (_error) {
        // Malformed URLs fail closed and are rejected as unsafe portal targets.
        return false
      }
    }

    const origin = 'https://app.example.test'
    expect(isSafePortalUrl({}, origin)).toBe(false)
    expect(isSafePortalUrl(42, origin)).toBe(false)
    expect(isSafePortalUrl('javascript:alert(1)', origin)).toBe(false)
    expect(isSafePortalUrl('data:text/html,<script>alert(1)</script>', origin)).toBe(false)
    expect(isSafePortalUrl('//evil.example/portal', origin)).toBe(false)
    expect(isSafePortalUrl('/\\evil.example', origin)).toBe(false)
    expect(isSafePortalUrl('/\\/evil.example', origin)).toBe(false)
    expect(isSafePortalUrl('\\\\evil.example', origin)).toBe(false)
    expect(isSafePortalUrl('/billing/portal/session', origin)).toBe(true)
    expect(isSafePortalUrl('https://billing.stripe.com/p/session/test', origin)).toBe(true)

    // Verify useAsyncState preserves existing applied coupon on transport failure while clearing on 4xx verdict.
    const onApply = vi.fn<(code: string | null) => void>()
    const checkCoupon =
      vi.fn<(code: string) => Promise<{ status: number; body: Record<string, unknown> }>>()

    function CouponWidget(): react.ReactElement {
      const [applied, setApplied] = react.useState<string | null>('SAVE10')
      const [message, setMessage] = react.useState<string>('')
      const [state, setState] = useAsyncState({ busy: false })

      const submit = async (code: string): Promise<void> => {
        setState({ busy: true })
        try {
          const res = await checkCoupon(code)
          if (res.status >= 200 && res.status < 300 && res.body.valid === true) {
            setApplied(code)
            onApply(code)
            setMessage(`${code} applied`)
          } else if (res.status >= 400 && res.status < 500 && res.body.valid === false) {
            setApplied(null)
            onApply(null)
            setMessage(String(res.body.reason ?? 'Invalid code'))
          } else {
            setMessage('Could not check that code')
          }
        } catch (_error) {
          // Transport errors keep the currently applied coupon intact and surface a retryable message.
          setMessage('Could not check that code')
        } finally {
          setState({ busy: false })
        }
      }

      return react.createElement(
        'div',
        null,
        react.createElement('span', { 'data-testid': 'applied' }, applied ?? 'none'),
        react.createElement('span', { 'data-testid': 'msg' }, message),
        react.createElement(
          'button',
          { type: 'button', disabled: state.busy, onClick: () => void submit('EXPIRED') },
          'Apply',
        ),
      )
    }

    render(react.createElement(CouponWidget))
    // 1. Network rejection keeps applied coupon and re-enables button.
    checkCoupon.mockRejectedValueOnce(new Error('offline'))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    })
    expect(screen.getByTestId('applied').textContent).toBe('SAVE10')
    expect(screen.getByTestId('msg').textContent).toBe('Could not check that code')
    expect((screen.getByRole('button', { name: 'Apply' }) as HTMLButtonElement).disabled).toBe(
      false,
    )
    expect(onApply).not.toHaveBeenCalled()

    // 2. 500 / empty 200 keep applied coupon.
    checkCoupon.mockResolvedValueOnce({ status: 500, body: { error: 'boom' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    })
    expect(screen.getByTestId('applied').textContent).toBe('SAVE10')
    expect(onApply).not.toHaveBeenCalled()

    checkCoupon.mockResolvedValueOnce({ status: 200, body: {} })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    })
    expect(screen.getByTestId('applied').textContent).toBe('SAVE10')
    expect(onApply).not.toHaveBeenCalled()

    // 3. 410 business verdict clears applied coupon and surfaces reason.
    checkCoupon.mockResolvedValueOnce({
      status: 410,
      body: { valid: false, reason: 'Code expired' },
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    })
    expect(screen.getByTestId('applied').textContent).toBe('none')
    expect(screen.getByTestId('msg').textContent).toBe('Code expired')
    expect(onApply).toHaveBeenCalledExactlyOnceWith(null)
  })
})
