import { create, findMany, findOne } from '@molecule/api-database'
import type { InboundEmail } from '@molecule/api-emails-inbound'

/** One row of the `inbound_messages` table (see the README migration). */
export type InboundMessageRow = {
  id: string
  provider_message_id: string
  thread_id: string
  direction: 'inbound' | 'outbound'
  from_address: string
  to_addresses: string
  subject: string
  text_body: string | null
  html_body: string | null
  message_id: string | null
  in_reply_to: string | null
  attachments: string
  replied_by: string | null
  received_at: string
  created_at: string
}

/** Attachment METADATA kept on the row — never the base64 bytes (see README). */
export type StoredAttachment = { name: string; contentType: string; sizeBytes: number | null }

const TABLE = 'inbound_messages'

/**
 * The thread an inbound email belongs to.
 *
 * A reply carries the Message-ID it answers in `In-Reply-To` and the whole chain
 * in `References`. When any of them matches a message we already stored, the new
 * email joins THAT thread; otherwise it starts a new one keyed by its own
 * Message-ID. Threading on the subject line ("Re: Order #12") is wrong — two
 * customers can send the same subject, and their mail would merge.
 */
async function resolveThreadId(email: InboundEmail): Promise<string> {
  const candidates = [email.inReplyTo, ...(email.references ?? [])].filter(
    (value): value is string => typeof value === 'string' && value.length > 0,
  )
  if (candidates.length > 0) {
    const [parent] = await findMany<InboundMessageRow>(TABLE, {
      where: [{ field: 'message_id', operator: 'in', value: candidates }],
      limit: 1,
    })
    if (parent) return parent.thread_id
  }
  return email.messageId ?? email.id
}

/**
 * Stores one verified inbound email. Idempotent: providers redeliver a webhook
 * that was slow or failed, so a second delivery of the same `email.id` returns
 * the row stored the first time instead of creating a duplicate.
 *
 * @returns The stored row and whether this call created it.
 */
export async function saveInboundEmail(
  email: InboundEmail,
): Promise<{ row: InboundMessageRow; created: boolean }> {
  const existing = await findOne<InboundMessageRow>(TABLE, [
    { field: 'provider_message_id', operator: '=', value: email.id },
  ])
  if (existing) return { row: existing, created: false }

  const attachments: StoredAttachment[] = (email.attachments ?? []).map((attachment) => ({
    name: attachment.name,
    contentType: attachment.contentType,
    sizeBytes: attachment.sizeBytes ?? null,
  }))

  const now = new Date().toISOString()
  const result = await create<InboundMessageRow>(TABLE, {
    provider_message_id: email.id,
    thread_id: await resolveThreadId(email),
    direction: 'inbound',
    from_address: email.from,
    to_addresses: JSON.stringify(email.to),
    subject: email.subject,
    text_body: email.textBody ?? null,
    // Stored for completeness, NEVER rendered as HTML without a sanitizer —
    // an inbound body is attacker-controlled (stored XSS). The inbox UI shows text_body.
    html_body: email.htmlBody ?? null,
    message_id: email.messageId ?? null,
    in_reply_to: email.inReplyTo ?? null,
    attachments: JSON.stringify(attachments),
    replied_by: null,
    received_at: email.receivedAt.toISOString(),
    created_at: now,
  })
  if (!result.data) throw new Error('inbound_messages insert returned no row')
  return { row: result.data, created: true }
}

/**
 * Rebuilds the `InboundEmail` that `replyTo()` needs from a stored row.
 *
 * Only the fields a provider reads to dispatch a reply are restored: `id` (the
 * provider's message id — AgentMail's reply endpoint takes it as a path
 * parameter) and the addresses/subject. Bodies and headers are not needed.
 */
export function rowToInboundEmail(row: InboundMessageRow): InboundEmail {
  const to = JSON.parse(row.to_addresses) as unknown
  return {
    id: row.provider_message_id,
    from: row.from_address,
    to: Array.isArray(to) ? to.filter((value): value is string => typeof value === 'string') : [],
    subject: row.subject,
    headers: {},
    receivedAt: new Date(row.received_at),
    ...(row.message_id ? { messageId: row.message_id } : {}),
  }
}

/** Stores the reply staff sent, so the thread shows both sides of the conversation. */
export async function saveOutboundReply(input: {
  original: InboundMessageRow
  providerMessageId: string
  textBody: string
  staffUserId: string
}): Promise<InboundMessageRow> {
  const now = new Date().toISOString()
  const result = await create<InboundMessageRow>(TABLE, {
    provider_message_id: input.providerMessageId,
    thread_id: input.original.thread_id,
    direction: 'outbound',
    from_address: firstAddress(input.original),
    to_addresses: JSON.stringify([input.original.from_address]),
    subject: input.original.subject,
    text_body: input.textBody,
    html_body: null,
    message_id: null,
    in_reply_to: input.original.message_id,
    attachments: '[]',
    replied_by: input.staffUserId,
    received_at: now,
    created_at: now,
  })
  if (!result.data) throw new Error('inbound_messages insert returned no row')
  return result.data
}

/** The inbox address the original email was sent to (the reply's sender). */
function firstAddress(row: InboundMessageRow): string {
  const to = JSON.parse(row.to_addresses) as unknown
  return Array.isArray(to) && typeof to[0] === 'string' ? to[0] : ''
}
