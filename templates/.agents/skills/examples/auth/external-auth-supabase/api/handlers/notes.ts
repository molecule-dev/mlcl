/**
 * Notes owned by the signed-in Supabase user. Mount at `/api/notes`:
 *
 *   GET    /api/notes       → the caller's notes, newest first
 *   POST   /api/notes       → { body } creates one for the caller
 *   DELETE /api/notes/:id   → deletes one of the CALLER'S notes (404 for anyone else's)
 *
 * Every row is keyed on the VERIFIED Supabase user id (`external_user_id`), and every read
 * and write filters by it, so one user's token can never read or delete another user's
 * notes, even with a guessed id. The table lives in the API's own database (the
 * provisioned `DATABASE_URL`), not in the user's hosted Supabase project.
 */
import { Router } from 'express'
import { z } from 'zod'

import { create, deleteMany, findMany } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'

import { externalUserOf, requireExternalUser } from '../middleware/require-external-user.js'

type NoteRow = {
  id: string
  external_user_id: string
  body: string
  created_at: string
}

/** The note as the client sees it: no owner column, ISO timestamp. */
const toNote = (row: NoteRow) => ({
  id: row.id,
  body: row.body,
  createdAt: new Date(row.created_at).toISOString(),
})

const createSchema = z.object({
  body: z.string().trim().min(1).max(5000),
})

// Postgres rejects a non-UUID value for a UUID column with an error (a 500). Check the
// shape first so a garbage id is a plain 404.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const router = Router()

router.use(requireExternalUser)

router.get('/', async (_req, res) => {
  const user = externalUserOf(res)
  const rows = await findMany<NoteRow>('notes', {
    where: [{ field: 'external_user_id', operator: '=', value: user.userId }],
    orderBy: [{ field: 'created_at', direction: 'desc' }],
    limit: 200,
  })
  res.json(rows.map(toNote))
})

router.post('/', async (req, res) => {
  const user = externalUserOf(res)
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('notes.bodyRequired', undefined, { defaultValue: 'Write something first.' }),
    })
    return
  }
  const result = await create<NoteRow>('notes', {
    // The owner comes from the verified token. Never from req.body.
    external_user_id: user.userId,
    body: parsed.data.body,
    created_at: new Date().toISOString(),
  })
  if (!result.data) {
    res.status(500).json({
      error: t('notes.saveFailed', undefined, { defaultValue: 'Could not save the note.' }),
    })
    return
  }
  res.status(201).json(toNote(result.data))
})

router.delete('/:id', async (req, res) => {
  const user = externalUserOf(res)
  const id = req.params.id
  const notFound = () =>
    res
      .status(404)
      .json({ error: t('notes.notFound', undefined, { defaultValue: 'Note not found.' }) })
  if (!UUID_RE.test(id)) {
    notFound()
    return
  }
  // The owner condition IS the authorization: someone else's note id matches no row, so
  // the answer is the same 404 as a missing note (no hint that the id exists).
  const result = await deleteMany('notes', [
    { field: 'id', operator: '=', value: id },
    { field: 'external_user_id', operator: '=', value: user.userId },
  ])
  if (result.affected === 0) {
    notFound()
    return
  }
  res.status(204).end()
})

export default router
