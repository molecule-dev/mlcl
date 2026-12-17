/**
 * Workspaces and their members. Mount at `/api/workspaces`, after the session middleware.
 * These routes pick WHICH workspace, so they take no `x-workspace-id` header:
 *
 *   GET    /api/workspaces                      → workspaces the caller belongs to, with role
 *   POST   /api/workspaces                      → { name } creates one, caller becomes owner
 *   POST   /api/workspaces/:id/members          → { email } owner adds an existing user
 *   DELETE /api/workspaces/:id/members/:userId  → owner removes a member, or a member leaves
 *
 * Membership rows are what `requireWorkspace` (api/lib/tenant-scope.ts) checks on every
 * tenant request, so removing a row here cuts that user off on their next call.
 */
import { randomUUID } from 'node:crypto'

import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import {
  count,
  create,
  deleteMany,
  findMany,
  findOne,
  withTransaction,
} from '@molecule/api-database'
import { t } from '@molecule/api-i18n'

import { findMembership, UUID_RE, type WorkspaceMemberRow } from '../lib/tenant-scope.js'

type WorkspaceRow = { id: string; name: string; created_by: string | null; created_at: string }

const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

const notFound = (res: Response): void => {
  res
    .status(404)
    .json({ error: t('workspaces.notFound', undefined, { defaultValue: 'Workspace not found.' }) })
}

const createSchema = z.object({ name: z.string().trim().min(1).max(100) })
const addMemberSchema = z.object({ email: z.string().trim().toLowerCase().min(3).max(320) })

const router = Router()

router.use(requireAuth)

router.get('/', async (_req, res) => {
  const userId = res.locals.session.userId as string
  const memberships = await findMany<WorkspaceMemberRow>('workspace_members', {
    where: [{ field: 'user_id', operator: '=', value: userId }],
    limit: 200,
  })
  if (memberships.length === 0) {
    res.json([])
    return
  }
  const workspaces = await findMany<WorkspaceRow>('workspaces', {
    where: [{ field: 'id', operator: 'in', value: memberships.map((m) => m.workspace_id) }],
    orderBy: [{ field: 'name', direction: 'asc' }],
  })
  const roleOf = new Map(memberships.map((m) => [m.workspace_id, m.role]))
  res.json(workspaces.map((w) => ({ id: w.id, name: w.name, role: roleOf.get(w.id) ?? 'member' })))
})

router.post('/', async (req, res) => {
  const userId = res.locals.session.userId as string
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('workspaces.nameRequired', undefined, { defaultValue: 'Name the workspace.' }),
    })
    return
  }
  const id = randomUUID()
  const now = new Date().toISOString()
  // One transaction: a workspace without its owner row would be unreachable by everyone.
  await withTransaction(async () => {
    await create('workspaces', { id, name: parsed.data.name, created_by: userId, created_at: now })
    await create('workspace_members', {
      workspace_id: id,
      user_id: userId,
      role: 'owner',
      created_at: now,
    })
  })
  res.status(201).json({ id, name: parsed.data.name, role: 'owner' })
})

router.post('/:id/members', async (req, res) => {
  const userId = res.locals.session.userId as string
  const workspaceId = req.params.id
  if (!UUID_RE.test(workspaceId)) return notFound(res)
  const caller = await findMembership(workspaceId, userId)
  if (!caller) return notFound(res)
  if (caller.role !== 'owner') {
    res.status(403).json({
      error: t('workspaces.ownerOnly', undefined, {
        defaultValue: 'Only workspace owners can manage members.',
      }),
    })
    return
  }
  const parsed = addMemberSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('workspaces.emailRequired', undefined, { defaultValue: 'Enter an email address.' }),
    })
    return
  }
  const invitee = await findOne<{ id: string }>('users', [
    { field: 'email', operator: '=', value: parsed.data.email },
  ])
  if (!invitee) {
    res.status(404).json({
      error: t('workspaces.userNotFound', undefined, {
        defaultValue: 'No account uses that email. Ask them to sign up first.',
      }),
    })
    return
  }
  if (await findMembership(workspaceId, invitee.id)) {
    res.status(409).json({
      error: t('workspaces.alreadyMember', undefined, {
        defaultValue: 'That person is already a member.',
      }),
    })
    return
  }
  await create('workspace_members', {
    workspace_id: workspaceId,
    user_id: invitee.id,
    role: 'member',
    created_at: new Date().toISOString(),
  })
  res.status(201).json({ userId: invitee.id, role: 'member' })
})

router.delete('/:id/members/:userId', async (req, res) => {
  const callerId = res.locals.session.userId as string
  const { id: workspaceId, userId: targetId } = req.params
  if (!UUID_RE.test(workspaceId) || !UUID_RE.test(targetId)) return notFound(res)
  const caller = await findMembership(workspaceId, callerId)
  if (!caller) return notFound(res)
  const leaving = targetId === callerId
  if (!leaving && caller.role !== 'owner') {
    res.status(403).json({
      error: t('workspaces.ownerOnly', undefined, {
        defaultValue: 'Only workspace owners can manage members.',
      }),
    })
    return
  }
  const target = leaving ? caller : await findMembership(workspaceId, targetId)
  if (!target) {
    res.status(404).json({
      error: t('workspaces.memberNotFound', undefined, { defaultValue: 'Member not found.' }),
    })
    return
  }
  if (target.role === 'owner') {
    const owners = await count('workspace_members', [
      { field: 'workspace_id', operator: '=', value: workspaceId },
      { field: 'role', operator: '=', value: 'owner' },
    ])
    if (owners <= 1) {
      res.status(409).json({
        error: t('workspaces.lastOwner', undefined, {
          defaultValue: 'A workspace needs at least one owner.',
        }),
      })
      return
    }
  }
  await deleteMany('workspace_members', [
    { field: 'workspace_id', operator: '=', value: workspaceId },
    { field: 'user_id', operator: '=', value: targetId },
  ])
  res.status(204).end()
})

export default router
