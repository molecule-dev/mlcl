/**
 * {{PASCAL_NAME}} route definitions.
 *
 * Declarative routing — mlcl inject reads these to generate the Express router.
 *
 * Every route needs a session. `authenticate` says so, the app mounts its auth middleware for the
 * whole API, and each handler answers 401 itself when the request has none (`requireUser`). Each
 * handler also keeps its query to the signed-in user's own rows (`ownedBy`).
 *
 * @module
 */

/**
 * The package's routes, by the method and path the app mounts them at.
 */
export const routes = [
  { method: 'post', path: '/{{TABLE_NAME}}', handler: 'create', middlewares: ['authenticate'] },
  { method: 'get', path: '/{{TABLE_NAME}}', handler: 'list', middlewares: ['authenticate'] },
  { method: 'get', path: '/{{TABLE_NAME}}/:id', handler: 'read', middlewares: ['authenticate'] },
  { method: 'patch', path: '/{{TABLE_NAME}}/:id', handler: 'update', middlewares: ['authenticate'] },
  { method: 'delete', path: '/{{TABLE_NAME}}/:id', handler: 'del', middlewares: ['authenticate'] },
] as const
