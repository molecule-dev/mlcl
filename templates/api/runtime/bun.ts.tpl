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

interface BunServer {
  requestIP(request: Request): { address: string } | null
}

const { Bun } = globalThis as typeof globalThis & {
  Bun: {
    serve(options: {
      hostname: string
      port: number
      fetch(request: Request, server: BunServer): Response | Promise<Response>
    }): unknown
  }
}
Bun.serve({
  hostname: '0.0.0.0',
  port: Number(process.env.PORT ?? 4000),
  fetch(request, server) {
    const address = server.requestIP(request)?.address
    if (address) clientAddresses.set(request, address)
    return app.fetch(request)
  },
})
