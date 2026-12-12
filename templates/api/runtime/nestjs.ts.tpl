import process from 'node:process'

import { setupDefaultBonds } from '@molecule/api-bonds-default-nestjs'
import { createServer } from '@molecule/api-server-default-nestjs'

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
  trustProxy: process.env.TRUST_PROXY === 'true',
})

await app.listen(Number(process.env.PORT ?? 4000), '0.0.0.0')
