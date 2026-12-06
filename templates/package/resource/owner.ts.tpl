/**
 * Which rows of `{{TABLE_NAME}}` a request may touch.
 *
 * Every handler scopes its query with this, so a user's request only ever reaches that user's
 * own rows. Another user's row then answers 404, the same as a row that does not exist. A query
 * without it reaches the whole table.
 *
 * @module
 */

import type { WhereCondition } from '@molecule/api-database'

/**
 * The `{{TABLE_NAME}}` rows that belong to `userId`. With an `id`, that one row.
 *
 * @param userId - The signed-in user, from `requireUser`.
 * @param id - A row's `id`, to pick one of that user's rows.
 * @returns The conditions to pass as the query's `where`.
 */
export const ownedBy = (userId: string, id?: string): WhereCondition[] => {
  const conditions: WhereCondition[] = [{ field: 'userId', operator: '=', value: userId }]
  if (id) conditions.push({ field: 'id', operator: '=', value: id })
  return conditions
}
