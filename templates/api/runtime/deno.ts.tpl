import process from 'node:process'

import { setupDefaultBonds } from '@molecule/api-bonds-default-hono'
import { createServer } from '@molecule/api-server-default-hono'

import { setupBonds } from './bonds/index.js'
import { runMigrations } from './scripts/migrate.js'

const clientAddresses = new WeakMap<Request, string>()
const app = await createServer({
  async setup() {
    setupDefaultBonds({ env: process.env })
    await setupBonds()
    await runMigrations()
  },
  async mount() {
    return (await import('./App/router.js')).router
  },
  production: process.env.NODE_ENV === 'production',
  clientAddress: (request) => clientAddresses.get(request),
})

const { Deno } = globalThis as typeof globalThis & {
  Deno: {
    serve(
      options: { hostname: string; port: number },
      handler: (
        request: Request,
        info: { remoteAddr: { hostname: string } },
      ) => Response | Promise<Response>,
    ): unknown
  }
}
Deno.serve({ hostname: '0.0.0.0', port: Number(process.env.PORT ?? 4000) }, (request, info) => {
  clientAddresses.set(request, info.remoteAddr.hostname)
  return app.fetch(request)
})
