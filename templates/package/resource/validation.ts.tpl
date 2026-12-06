/**
 * What a request may write to a {{PASCAL_NAME}}.
 *
 * @module
 */

import { z } from 'zod'

/**
 * The fields a request sets when creating a {{PASCAL_NAME}}.
 *
 * Add the resource's own fields here, one per column the request fills in
 * `__setup__/{{TABLE_NAME}}.sql`, for example `name: z.string().min(1).max(255)`.
 *
 * The schema is strict: a field it does not declare is rejected. So `id`, `userId` and the
 * timestamps are never taken from a request.
 */
export const create{{PASCAL_NAME}}Schema = z
  .object({
    // TODO: Add fields, one per column the request fills.
  })
  .strict()

/**
 * The fields a request may change on a {{PASCAL_NAME}} it owns.
 */
export const update{{PASCAL_NAME}}Schema = create{{PASCAL_NAME}}Schema.partial()
