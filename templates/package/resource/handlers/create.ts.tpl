/**
 * {{PASCAL_NAME}} create handler.
 *
 * @module
 */

import { create as storeCreate } from '@molecule/api-database'
import {
  type MoleculeRequest,
  type MoleculeResponse,
  requireUser,
  sendServerError,
  sendValidationError,
} from '@molecule/api-resource'

import type { {{PASCAL_NAME}} } from '../types.js'
import { create{{PASCAL_NAME}}Schema } from '../validation.js'

/**
 * Creates a {{PASCAL_NAME}} for the signed-in user.
 *
 * The owner is the session's user. The schema has already turned away every other column the
 * request tried to set.
 *
 * @param req - The request, with the new row's fields as its JSON body.
 * @param res - The response.
 */
export async function create(req: MoleculeRequest, res: MoleculeResponse): Promise<void> {
  const userId = requireUser(res)
  if (!userId) return

  const parsed = create{{PASCAL_NAME}}Schema.safeParse(req.body)
  if (!parsed.success) {
    sendValidationError(res, '{{CLEAN_NAME}}.error.validationFailed', parsed.error.issues)
    return
  }

  try {
    const result = await storeCreate<{{PASCAL_NAME}}>('{{TABLE_NAME}}', { ...parsed.data, userId })
    res.status(201).json(result.data)
  } catch (error) {
    sendServerError(
      res,
      '{{CLEAN_NAME}}.error.createFailed',
      'Failed to create {{PASCAL_NAME}}',
      error,
      { userId },
    )
  }
}
