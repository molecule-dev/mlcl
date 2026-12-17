import { randomUUID } from 'node:crypto'

import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { create, findById, updateById } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'

import {
  canEditDocument,
  type CollabDocumentRow,
  colorFor,
  revokeLostAccess,
} from '../lib/collab-documents.js'

const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

const uuid = z.string().uuid()
const createSchema = z.object({ title: z.string().trim().min(1).max(200) })
const sharingSchema = z.object({ linkAccess: z.enum(['none', 'edit']) })

const notFound = (res: Response): void => {
  res.status(404).json({ error: t('collab.notFound', undefined, { defaultValue: 'Not found' }) })
}

/** The document metadata a client needs — never the stored CRDT state. */
function toView(row: CollabDocumentRow, userId: string) {
  return {
    id: row.id,
    title: row.title,
    isOwner: row.owner_id === userId,
    linkAccess: row.link_access,
    updatedAt: row.updated_at,
  }
}

/**
 * Collaborative documents over HTTP. Mount at `/api/documents`:
 *
 * - `POST  /api/documents`                 → create; the caller owns it (link sharing off).
 * - `GET   /api/documents/:docId`          → metadata + `you` (presence identity). 404
 *   for anyone who may not edit — never reveal that a private document exists.
 * - `PATCH /api/documents/:docId/sharing`  → owner only: `{ linkAccess: 'none' | 'edit' }`.
 *
 * The CONTENT never travels over HTTP: it syncs over the socket (`doc:<id>`),
 * and the server saves it. All three routes use `canEditDocument`, the same
 * rule the socket's join guard and every sync apply.
 */
const router = Router()

router.post('/', requireAuth, async (req, res) => {
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('validation.failed', undefined, { defaultValue: 'Validation failed' }),
      errors: parsed.error.issues,
    })
    return
  }
  const now = new Date().toISOString()
  const userId: string = res.locals.session.userId
  const row: CollabDocumentRow = {
    id: randomUUID(),
    owner_id: userId,
    title: parsed.data.title,
    link_access: 'none',
    state: null,
    created_at: now,
    updated_at: now,
  }
  const result = await create<CollabDocumentRow>('collab_documents', row)
  res.status(201).json(toView(result.data ?? row, userId))
})

router.get('/:docId', requireAuth, async (req, res) => {
  const userId: string = res.locals.session.userId
  const docId = uuid.safeParse(req.params.docId)
  if (!docId.success) return notFound(res)
  const row = await findById<CollabDocumentRow>('collab_documents', docId.data)
  if (!row || !canEditDocument(row, userId)) return notFound(res)
  const user = await findById<{ name?: string | null; username?: string | null }>('users', userId)
  res.json({
    ...toView(row, userId),
    you: { id: userId, name: user?.name || user?.username || '', color: colorFor(userId) },
  })
})

router.patch('/:docId/sharing', requireAuth, async (req, res) => {
  const userId: string = res.locals.session.userId
  const docId = uuid.safeParse(req.params.docId)
  if (!docId.success) return notFound(res)
  const row = await findById<CollabDocumentRow>('collab_documents', docId.data)
  if (!row || !canEditDocument(row, userId)) return notFound(res)
  if (row.owner_id !== userId) {
    res.status(403).json({
      error: t('collab.ownerOnly', undefined, {
        defaultValue: 'Only the owner can change sharing',
      }),
    })
    return
  }
  const parsed = sharingSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('validation.failed', undefined, { defaultValue: 'Validation failed' }),
      errors: parsed.error.issues,
    })
    return
  }
  const updated: CollabDocumentRow = {
    ...row,
    link_access: parsed.data.linkAccess,
    updated_at: new Date().toISOString(),
  }
  await updateById('collab_documents', row.id, {
    link_access: updated.link_access,
    updated_at: updated.updated_at,
  })
  // Narrowed sharing must also cut editors who are connected RIGHT NOW.
  await revokeLostAccess(updated)
  res.json(toView(updated, userId))
})

export default router
