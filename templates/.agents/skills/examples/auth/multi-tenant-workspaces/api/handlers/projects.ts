/**
 * Projects: tenant-owned data. Mount at `/api/projects`, after the session middleware.
 * Every request must carry `x-workspace-id`; `requireWorkspace` checks membership and
 * opens the tenant scope before any route below runs.
 *
 *   GET    /api/projects       → the current workspace's projects
 *   POST   /api/projects       → { name } creates one IN the current workspace
 *   GET    /api/projects/:id   → one project, only if it belongs to the current workspace
 *   DELETE /api/projects/:id   → owners only, same workspace check
 *
 * The pattern to copy for every tenant table: `workspace_id` comes from
 * `currentWorkspaceId()` on writes and `inWorkspace(...)` on every read, update and
 * delete. A project id from another workspace matches no row, so it answers 404.
 */
import { Router } from 'express'
import { z } from 'zod'

import { create, deleteMany, findMany, findOne } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'

import {
  currentRole,
  currentWorkspaceId,
  inWorkspace,
  requireWorkspace,
  UUID_RE,
} from '../lib/tenant-scope.js'

type ProjectRow = {
  id: string
  workspace_id: string
  name: string
  created_by: string | null
  created_at: string
}

const toProject = (row: ProjectRow) => ({
  id: row.id,
  name: row.name,
  createdAt: new Date(row.created_at).toISOString(),
})

const createSchema = z.object({ name: z.string().trim().min(1).max(200) })

const router = Router()

router.use(requireWorkspace)

router.get('/', async (_req, res) => {
  const rows = await findMany<ProjectRow>('projects', {
    where: inWorkspace(),
    orderBy: [{ field: 'created_at', direction: 'desc' }],
    limit: 200,
  })
  res.json(rows.map(toProject))
})

router.post('/', async (req, res) => {
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('projects.nameRequired', undefined, { defaultValue: 'Name the project.' }),
    })
    return
  }
  const result = await create<ProjectRow>('projects', {
    // From the verified tenant scope. Never `req.body.workspaceId`.
    workspace_id: currentWorkspaceId(),
    name: parsed.data.name,
    created_by: res.locals.session.userId as string,
    created_at: new Date().toISOString(),
  })
  if (!result.data) {
    res.status(500).json({
      error: t('projects.saveFailed', undefined, { defaultValue: 'Could not save the project.' }),
    })
    return
  }
  res.status(201).json(toProject(result.data))
})

router.get('/:id', async (req, res) => {
  const id = req.params.id
  const row = UUID_RE.test(id)
    ? await findOne<ProjectRow>('projects', inWorkspace({ field: 'id', operator: '=', value: id }))
    : null
  if (!row) {
    res
      .status(404)
      .json({ error: t('projects.notFound', undefined, { defaultValue: 'Project not found.' }) })
    return
  }
  res.json(toProject(row))
})

router.delete('/:id', async (req, res) => {
  if (currentRole(res) !== 'owner') {
    res.status(403).json({
      error: t('projects.ownerOnly', undefined, {
        defaultValue: 'Only workspace owners can delete projects.',
      }),
    })
    return
  }
  const id = req.params.id
  const result = UUID_RE.test(id)
    ? await deleteMany('projects', inWorkspace({ field: 'id', operator: '=', value: id }))
    : { affected: 0 }
  if (result.affected === 0) {
    res
      .status(404)
      .json({ error: t('projects.notFound', undefined, { defaultValue: 'Project not found.' }) })
    return
  }
  res.status(204).end()
})

export default router
