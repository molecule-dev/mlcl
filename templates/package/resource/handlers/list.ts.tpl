/**
 * {{PASCAL_NAME}} list handler.
 *
 * @module
 */

import { findMany } from '@molecule/api-database'
import {
  DEFAULT_MAX_LIST_LIMIT,
  type MoleculeRequest,
  type MoleculeResponse,
  queryLimit,
  queryOffset,
  requireUser,
  sendServerError,
} from '@molecule/api-resource'

import { ownedBy } from '../owner.js'
import type { {{PASCAL_NAME}} } from '../types.js'

/** Rows per page when the request does not ask for a size. */
const DEFAULT_LIST_LIMIT = 20

/**
 * Lists the signed-in user's {{TABLE_NAME}}, newest first.
 *
 * A page size is capped at `DEFAULT_MAX_LIST_LIMIT`, so one request cannot take the whole table.
 *
 * @param req - The request, with `limit` and `offset` as optional query parameters.
 * @param res - The response.
 */
export async function list(req: MoleculeRequest, res: MoleculeResponse): Promise<void> {
  const userId = requireUser(res)
  if (!userId) return

  const limit = queryLimit(req.query.limit, DEFAULT_MAX_LIST_LIMIT) ?? DEFAULT_LIST_LIMIT
  const offset = queryOffset(req.query.offset) ?? 0

  try {
    const items = await findMany<{{PASCAL_NAME}}>('{{TABLE_NAME}}', {
      where: ownedBy(userId),
      orderBy: [{ field: 'createdAt', direction: 'desc' }],
      limit,
      offset,
    })
    res.json(items)
  } catch (error) {
    sendServerError(
      res,
      '{{CLEAN_NAME}}.error.listFailed',
      'Failed to list {{PASCAL_NAME}}s',
      error,
      { userId },
    )
  }
}
