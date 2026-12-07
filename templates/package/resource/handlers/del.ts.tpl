/**
 * {{PASCAL_NAME}} delete handler.
 *
 * @module
 */

import { deleteMany } from '@molecule/api-database'
import {
  getParamId,
  type MoleculeRequest,
  type MoleculeResponse,
  requireUser,
  sendNotFound,
  sendServerError,
} from '@molecule/api-resource'

import { ownedBy } from '../owner.js'

/**
 * Deletes one of the signed-in user's {{TABLE_NAME}}.
 *
 * Another user's row answers 404, the same as a row that does not exist, and is kept.
 *
 * @param req - The request, with the row's `id` as a route parameter.
 * @param res - The response.
 */
export async function del(req: MoleculeRequest, res: MoleculeResponse): Promise<void> {
  const userId = requireUser(res)
  if (!userId) return

  try {
    const result = await deleteMany('{{TABLE_NAME}}', ownedBy(userId, getParamId(req)))
    if (result.affected === 0) {
      sendNotFound(res)
      return
    }
    res.status(204).end()
  } catch (error) {
    sendServerError(
      res,
      '{{CLEAN_NAME}}.error.deleteFailed',
      'Failed to delete {{PASCAL_NAME}}',
      error,
      { userId },
    )
  }
}
