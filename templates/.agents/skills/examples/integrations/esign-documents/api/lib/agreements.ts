/**
 * The app's OWN record of every document sent for e-signature.
 *
 * Signing happens asynchronously on the vendor's hosted page, so the app never
 * "knows" a document is signed at the moment it sends it. It stores the
 * provider-issued `SignatureRequest.id` on an `agreements` row and moves that
 * row's status forward only from what the provider reports: the verified
 * webhook (`handlers/esign-webhook.ts`) or an explicit poll
 * (`POST /agreements/:id/refresh` in `handlers/agreements.ts`).
 *
 * The provider id never leaves the server: the client addresses agreements by
 * the app's own row id, and every read is scoped to the row's `owner_id`.
 */
import { create, findMany, findOne, updateById } from '@molecule/api-database'
import type {
  SignatureRequest,
  SignatureRequestStatus,
  SignerStatus,
  SignerWithStatus,
} from '@molecule/api-esign'

const TABLE = 'agreements'

/** The `agreements` row exactly as stored (see the README migration). */
export interface AgreementRow {
  id: string
  owner_id: string
  title: string
  signature_request_id: string
  status: SignatureRequestStatus
  /** JSON-encoded `SignerWithStatus[]`. */
  signers: string
  signed_at: string | null
  created_at: string
  updated_at: string
}

/** The client-facing shape: no owner id, no provider id. */
export interface Agreement {
  id: string
  title: string
  status: SignatureRequestStatus
  signers: SignerWithStatus[]
  signedAt: string | null
  createdAt: string
  updatedAt: string
}

/** Statuses after which the provider will never report anything new. */
const TERMINAL: ReadonlySet<SignatureRequestStatus> = new Set([
  'signed',
  'declined',
  'cancelled',
  'expired',
])

export const isTerminal = (status: SignatureRequestStatus): boolean => TERMINAL.has(status)

const SIGNER_STATUSES: ReadonlySet<string> = new Set(['pending', 'signed', 'declined', 'expired'])

/**
 * Parses the stored signer list, dropping any entry that is not a signer. A
 * malformed column must not crash the list page, and must not render
 * `undefined` names either.
 */
function parseSigners(json: string): SignerWithStatus[] {
  let value: unknown
  try {
    value = JSON.parse(json)
  } catch (_error) {
    return []
  }
  if (!Array.isArray(value)) return []
  const signers: SignerWithStatus[] = []
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue
    const s = entry as Record<string, unknown>
    if (typeof s.name !== 'string' || typeof s.email !== 'string') continue
    if (typeof s.status !== 'string' || !SIGNER_STATUSES.has(s.status)) continue
    const signer: SignerWithStatus = {
      name: s.name,
      email: s.email,
      status: s.status as SignerStatus,
    }
    if (typeof s.role === 'string') signer.role = s.role
    if (typeof s.signedAt === 'string') signer.signedAt = s.signedAt
    signers.push(signer)
  }
  return signers
}

export function toAgreement(row: AgreementRow): Agreement {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    signers: parseSigners(row.signers),
    signedAt: row.signed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** The caller's agreement, or `null` — a missing row and someone else's row look the same. */
export async function findOwnedAgreement(
  id: string,
  ownerId: string,
): Promise<AgreementRow | null> {
  return findOne<AgreementRow>(TABLE, [
    { field: 'id', operator: '=', value: id },
    { field: 'owner_id', operator: '=', value: ownerId },
  ])
}

export async function listOwnedAgreements(ownerId: string): Promise<AgreementRow[]> {
  return findMany<AgreementRow>(TABLE, {
    where: [{ field: 'owner_id', operator: '=', value: ownerId }],
    orderBy: [{ field: 'created_at', direction: 'desc' }],
    limit: 100,
  })
}

/** Webhook lookup: provider events carry the provider id, never our row id. */
export async function findAgreementBySignatureRequestId(
  signatureRequestId: string,
): Promise<AgreementRow | null> {
  return findOne<AgreementRow>(TABLE, [
    { field: 'signature_request_id', operator: '=', value: signatureRequestId },
  ])
}

/**
 * Stores a freshly-created signature request. The status written is the one
 * the PROVIDER returned (`awaiting_signatures`) — never `signed`.
 */
export async function insertAgreement(input: {
  ownerId: string
  title: string
  request: SignatureRequest
  fallbackSigners: SignerWithStatus[]
}): Promise<AgreementRow> {
  const now = new Date().toISOString()
  // Some providers return the request before its signer list is populated; keep
  // the signers we sent (all `pending`) so the UI never shows an empty list.
  const signers = input.request.signers.length > 0 ? input.request.signers : input.fallbackSigners
  const result = await create<AgreementRow>(TABLE, {
    owner_id: input.ownerId,
    title: input.title,
    signature_request_id: input.request.id,
    status: input.request.status,
    signers: JSON.stringify(signers),
    signed_at: input.request.signedAt ?? null,
    created_at: now,
    updated_at: now,
  })
  if (result.data) return result.data
  const stored = await findAgreementBySignatureRequestId(input.request.id)
  if (!stored) throw new Error('Agreement insert returned no row.')
  return stored
}

/**
 * Overwrites the stored state with what the provider reports. A provider read
 * (`getSignatureRequest`) is authoritative and already ordered, so it is applied
 * as-is — that is what makes duplicated or out-of-order webhooks harmless.
 */
export async function syncFromSignatureRequest(
  row: AgreementRow,
  request: SignatureRequest,
): Promise<AgreementRow> {
  const patch = {
    status: request.status,
    signers: request.signers.length > 0 ? JSON.stringify(request.signers) : row.signers,
    signed_at: request.signedAt ?? row.signed_at,
    updated_at: new Date().toISOString(),
  }
  await updateById(TABLE, row.id, patch)
  return { ...row, ...patch }
}

/**
 * Applies a terminal status the provider announced without a readable request
 * (a cancelled or expired request). A `signed` agreement is final and is never
 * overwritten by a late event.
 */
export async function markTerminal(
  row: AgreementRow,
  status: 'cancelled' | 'expired',
): Promise<AgreementRow> {
  if (row.status === 'signed' || row.status === status) return row
  const patch = { status, updated_at: new Date().toISOString() }
  await updateById(TABLE, row.id, patch)
  return { ...row, ...patch }
}
