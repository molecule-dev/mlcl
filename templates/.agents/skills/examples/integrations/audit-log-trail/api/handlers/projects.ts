/**
 * Example of AUDITED actions — copy the pattern into any handler that changes
 * something worth answering "who did this, and when?" for.
 *
 * Mount at `/api/projects` (adapt the `projects` table to your own resource):
 *
 *   PATCH  /:id   rename a project       → audit `project.rename`
 *   DELETE /:id   delete a project       → audit `project.delete`
 *
 * The change and its audit entry run in ONE `withTransaction()`: with the
 * database audit provider on the same database, either both commit or both roll
 * back — a project can never disappear without its entry, and a failed audit
 * write fails the request instead of silently dropping the record.
 */
import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { deleteById, findOne, updateById, withTransaction } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'

import { recordAudit } from '../lib/audit-trail.js'

const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

interface ProjectRow {
  id: string
  owner_id: string
  name: string
  updated_at: string
}

const renameSchema = z.object({ name: z.string().trim().min(1).max(200) })

async function findOwnedProject(id: string, ownerId: string): Promise<ProjectRow | null> {
  return findOne<ProjectRow>('projects', [
    { field: 'id', operator: '=', value: id },
    { field: 'owner_id', operator: '=', value: ownerId },
  ])
}

const notFound = (res: Response): void => {
  res
    .status(404)
    .json({ error: t('projects.notFound', undefined, { defaultValue: 'Project not found' }) })
}

const router = Router()
router.use(requireAuth)

router.patch('/:id', async (req, res) => {
  const parsed = renameSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('projects.invalidName', undefined, { defaultValue: 'Enter a project name.' }),
    })
    return
  }
  const project = await findOwnedProject(req.params.id, res.locals.session.userId as string)
  if (!project) return notFound(res)

  const updatedAt = new Date().toISOString()
  await withTransaction(async () => {
    await updateById('projects', project.id, { name: parsed.data.name, updated_at: updatedAt })
    await recordAudit(req, res, {
      action: 'project.rename',
      resource: 'project',
      resourceId: project.id,
      details: { from: project.name, to: parsed.data.name },
    })
  })
  res.json({ project: { id: project.id, name: parsed.data.name, updatedAt } })
})

router.delete('/:id', async (req, res) => {
  const project = await findOwnedProject(req.params.id, res.locals.session.userId as string)
  if (!project) return notFound(res)

  await withTransaction(async () => {
    await deleteById('projects', project.id)
    // The entry outlives the row, so keep enough to know WHAT was deleted.
    await recordAudit(req, res, {
      action: 'project.delete',
      resource: 'project',
      resourceId: project.id,
      details: { name: project.name },
    })
  })
  res.status(204).end()
})

export default router
