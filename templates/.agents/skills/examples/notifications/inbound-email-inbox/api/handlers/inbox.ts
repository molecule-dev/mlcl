import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { findById, findMany } from '@molecule/api-database'
import { replyTo, supportsReply } from '@molecule/api-emails-inbound'
import { t } from '@molecule/api-i18n'

import type { InboundMessageRow, StoredAttachment } from '../lib/inbound-store.js'
import { rowToInboundEmail, saveOutboundReply } from '../lib/inbound-store.js'

/** Roles allowed to read the shared inbox (a `role` column on `users` — see README). */
const STAFF_ROLES = new Set(['admin', 'support'])

/**
 * Staff-only gate. Inbound mail is a SHARED inbox: customers' messages, addresses
 * and attachments. A plain "signed in" check would hand every user every other
 * customer's mail, so the role is read from the user's own row server-side.
 */
const requireStaff = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  const userId = res.locals.session?.userId as string | undefined
  if (!userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  const user = await findById<{ id: string; role?: string | null }>('users', userId)
  if (!user?.role || !STAFF_ROLES.has(user.role)) {
    res.status(403).json({ error: t('auth.forbidden', undefined, { defaultValue: 'Forbidden' }) })
    return
  }
  next()
}

/** What the inbox UI receives — text only, never `html_body` (see `GET /:id`). */
type MessageView = {
  id: string
  threadId: string
  direction: 'inbound' | 'outbound'
  from: string
  subject: string
  textBody: string
  attachments: StoredAttachment[]
  receivedAt: string
}

function toView(row: InboundMessageRow): MessageView {
  const attachments = JSON.parse(row.attachments) as unknown
  return {
    id: row.id,
    threadId: row.thread_id,
    direction: row.direction,
    from: row.from_address,
    subject: row.subject,
    // Plain text only. React escapes it on render; the HTML body would need a
    // sanitizer first, because an inbound email is attacker-controlled content.
    textBody: row.text_body ?? '',
    attachments: Array.isArray(attachments) ? (attachments as StoredAttachment[]) : [],
    receivedAt: new Date(row.received_at).toISOString(),
  }
}

const router = Router()
router.use(requireStaff)

/** `GET /` — newest 100 messages (both directions), newest first. The UI groups them by thread. */
router.get('/', async (_req, res) => {
  const rows = await findMany<InboundMessageRow>('inbound_messages', {
    orderBy: [{ field: 'received_at', direction: 'desc' }],
    limit: 100,
  })
  res.json(rows.map(toView))
})

/** `GET /:id/thread` — every message in the selected message's thread, oldest first. */
router.get('/:id/thread', async (req, res) => {
  const row = await findById<InboundMessageRow>('inbound_messages', req.params.id)
  if (!row) {
    res
      .status(404)
      .json({ error: t('inbox.notFound', undefined, { defaultValue: 'Message not found' }) })
    return
  }
  const thread = await findMany<InboundMessageRow>('inbound_messages', {
    where: [{ field: 'thread_id', operator: '=', value: row.thread_id }],
    orderBy: [{ field: 'received_at', direction: 'asc' }],
    limit: 200,
  })
  res.json(thread.map(toView))
})

const replySchema = z.object({ text: z.string().trim().min(1).max(20_000) })

/**
 * `POST /:id/reply { text }` — reply to an INBOUND message through the provider's
 * own reply path. AgentMail sends it from the inbox that received the original
 * and threads it (In-Reply-To / References / subject) itself.
 *
 * The recipient is the original sender from the STORED row — never a `to` from
 * the request body, which would turn this endpoint into an open mail relay.
 */
router.post('/:id/reply', async (req, res) => {
  const parsed = replySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('inbox.replyRequired', undefined, { defaultValue: 'Reply text is required' }),
    })
    return
  }
  const original = await findById<InboundMessageRow>('inbound_messages', req.params.id)
  if (!original || original.direction !== 'inbound') {
    res
      .status(404)
      .json({ error: t('inbox.notFound', undefined, { defaultValue: 'Message not found' }) })
    return
  }
  if (!supportsReply()) {
    // A provider without a reply path (e.g. an inbound-only adapter): send the
    // reply through the outbound @molecule/api-emails transport instead.
    res.status(501).json({
      error: t('inbox.replyUnsupported', undefined, {
        defaultValue: 'This inbound-email provider cannot send replies.',
      }),
    })
    return
  }

  const result = await replyTo(rowToInboundEmail(original), { textBody: parsed.data.text })
  const saved = await saveOutboundReply({
    original,
    providerMessageId: result.id,
    textBody: parsed.data.text,
    staffUserId: res.locals.session.userId as string,
  })
  res.status(201).json(toView(saved))
})

export default router
