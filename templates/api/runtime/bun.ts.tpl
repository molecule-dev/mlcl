import process from 'node:process'

import { setupDefaultBonds } from '@molecule/api-bonds-default-hono'
import { createServer } from '@molecule/api-server-default-hono'

import { setupBonds } from './bonds/index.js'
import { runMigrations } from './scripts/migrate.js'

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
})

const { Bun } = globalThis as typeof globalThis & {
  Bun: { serve(options: { hostname: string; port: number; fetch: typeof app.fetch }): unknown }
}
Bun.serve({ hostname: '0.0.0.0', port: Number(process.env.PORT ?? 4000), fetch: app.fetch })
