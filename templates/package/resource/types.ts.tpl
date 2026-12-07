/**
 * {{PASCAL_NAME}} types.
 *
 * @module
 */

/**
 * One row of `{{TABLE_NAME}}`, owned by the user its `userId` names.
 */
export interface {{PASCAL_NAME}} {
  id: string
  /** The user who owns this row. Set from the session when the row is created, never by a request. */
  userId: string
  createdAt: string
  updatedAt: string
  // TODO: Add fields, and declare each one in validation.ts
}
