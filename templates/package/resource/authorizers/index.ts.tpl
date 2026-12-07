/**
 * {{PASCAL_NAME}} authorizers.
 *
 * Every handler already answers only to a signed-in user, and only for that user's own rows
 * (`requireUser` and `ownedBy` in `src/handlers/`). So no authorizer is needed for that.
 *
 * Add one when a route needs a rule of its own, such as a role, a team membership or a row that
 * is shared. Call it in the handler before anything is read or written:
 *
 * ```ts
 * export function canEdit(actorId: string, row: {{PASCAL_NAME}}): boolean {
 *   return row.userId === actorId
 * }
 * ```
 *
 * @module
 */
