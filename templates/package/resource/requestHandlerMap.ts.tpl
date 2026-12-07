/**
 * Maps route handler names to their implementations.
 *
 * @module
 */

import { create } from './handlers/create.js'
import { list } from './handlers/list.js'
import { read } from './handlers/read.js'
import { update } from './handlers/update.js'
import { del } from './handlers/del.js'

/**
 * The handlers `routes` names, by the name each route declares. The app's generated router reads
 * this map, so a route whose `handler` is missing here does not mount.
 */
export const requestHandlerMap = {
  create,
  list,
  read,
  update,
  del,
} as const
