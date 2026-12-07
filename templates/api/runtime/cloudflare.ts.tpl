import { setupDefaultBonds } from '@molecule/api-bonds-default-hono'
import { createDatabasePool, createProvider, type D1DatabaseLike } from '@molecule/api-database-d1'
import { setProvider } from '@molecule/api-scheduler'
import { createProvider as createScheduler } from '@molecule/api-scheduler-cloudflare'
import { createServer } from '@molecule/api-server-default-hono'

import { setupBonds } from './bonds/index.js'

interface Bindings {
  DB: D1DatabaseLike
  JWT_HMAC_SECRET?: string
  SESSION_SECRET?: string
  NODE_ENV?: string
  APP_ORIGIN?: string
  SITE_ORIGIN?: string
}

const scheduler = createScheduler()
let boot: ReturnType<typeof createServer> | undefined

function initialize(env: Bindings): ReturnType<typeof createServer> {
  const { DB, ...vars } = env
  if (!DB) throw new Error('Configure the DB binding in wrangler.jsonc.')
  boot ??= createServer({
    async setup() {
      setupDefaultBonds({
        pool: createDatabasePool({ database: DB }),
        store: createProvider({ database: DB }),
        env: { ...vars, NODE_ENV: vars.NODE_ENV ?? 'production' },
      })
      setProvider(scheduler)
      await setupBonds()
      scheduler.start()
    },
    async mount() {
      return (await import('./App/router.js')).router
    },
    production: vars.NODE_ENV !== 'development',
    clientAddress: (request) => request.headers.get('CF-Connecting-IP') ?? undefined,
  }).catch((error: unknown) => {
    boot = undefined
    throw error
  })
  return boot
}

export default {
  async fetch(request: Request, env: Bindings): Promise<Response> {
    return (await initialize(env)).fetch(request)
  },
  scheduled(_event: unknown, env: Bindings, context: { waitUntil(task: Promise<unknown>): void }): void {
    context.waitUntil(initialize(env).then(() => scheduler.runDueTasks()))
  },
}
