/**
 * {{PASCAL_NAME}} read handler.
 *
 * @module
 */

import { findOne } from '@molecule/api-database'
import {
  getParamId,
  type MoleculeRequest,
  type MoleculeResponse,
  requireUser,
  sendNotFound,
  sendServerError,
} from '@molecule/api-resource'

import { ownedBy } from '../owner.js'
import type { {{PASCAL_NAME}} } from '../types.js'

/**
 * Reads one of the signed-in user's {{TABLE_NAME}}.
 *
 * Another user's row answers 404, the same as a row that does not exist.
 *
 * @param req - The request, with the row's `id` as a route parameter.
 * @param res - The response.
 */
export async function read(req: MoleculeRequest, res: MoleculeResponse): Promise<void> {
  const userId = requireUser(res)
  if (!userId) return

  try {
    const item = await findOne<{{PASCAL_NAME}}>('{{TABLE_NAME}}', ownedBy(userId, getParamId(req)))
    if (!item) {
      sendNotFound(res)
      return
    }
    res.json(item)
  } catch (error) {
    sendServerError(
      res,
      '{{CLEAN_NAME}}.error.readFailed',
      'Failed to read {{PASCAL_NAME}}',
      error,
      { userId },
    )
  }
}
