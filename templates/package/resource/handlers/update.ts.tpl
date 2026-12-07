/**
 * {{PASCAL_NAME}} update handler.
 *
 * @module
 */

import { findOne, updateMany } from '@molecule/api-database'
import {
  getParamId,
  type MoleculeRequest,
  type MoleculeResponse,
  requireUser,
  sendNotFound,
  sendServerError,
  sendValidationError,
} from '@molecule/api-resource'

import { ownedBy } from '../owner.js'
import type { {{PASCAL_NAME}} } from '../types.js'
import { update{{PASCAL_NAME}}Schema } from '../validation.js'

/**
 * Changes one of the signed-in user's {{TABLE_NAME}} with the fields the request sends.
 *
 * Another user's row answers 404, the same as a row that does not exist, and is left as it was.
 *
 * @param req - The request, with the row's `id` as a route parameter and the fields to change as
 *   its JSON body.
 * @param res - The response.
 */
export async function update(req: MoleculeRequest, res: MoleculeResponse): Promise<void> {
  const userId = requireUser(res)
  if (!userId) return

  const parsed = update{{PASCAL_NAME}}Schema.safeParse(req.body)
  if (!parsed.success) {
    sendValidationError(res, '{{CLEAN_NAME}}.error.validationFailed', parsed.error.issues)
    return
  }

  const scope = ownedBy(userId, getParamId(req))
  try {
    const result = await updateMany('{{TABLE_NAME}}', scope, {
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    })
    if (result.affected === 0) {
      sendNotFound(res)
      return
    }
    res.json(await findOne<{{PASCAL_NAME}}>('{{TABLE_NAME}}', scope))
  } catch (error) {
    sendServerError(
      res,
      '{{CLEAN_NAME}}.error.updateFailed',
      'Failed to update {{PASCAL_NAME}}',
      error,
      { userId },
    )
  }
}
