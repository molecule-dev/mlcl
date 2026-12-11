import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { expect, it } from 'vitest'

import { servedRoutes } from './helpers/request-routes.js'

it('uses the requested package subpath when its default entry exports the same function name', async () => {
  const root = await mkdtemp(join(tmpdir(), 'request-routes-package-entry-'))
  try {
    const files = {
      'api/src/server.ts': "import { router } from './App/router.js'\napp.use('/api', router)",
      'api/src/App/router.ts': [
        "import { Router } from 'express'",
        "import { mountSelected } from '@molecule/test-route-barrel'",
        'export const router = Router()',
        'mountSelected(router)',
      ].join('\n'),
      'barrel/src/index.ts': "export * from './routes.js'",
      'barrel/src/routes.ts':
        "export { mountRoute as mountSelected } from '@molecule/test-route-target/mount.js'",
      'target/src/index.ts': "export function mountRoute(router) { router.get('/wrong', handle) }",
      'target/src/mount.ts':
        "export function mountRoute(router) { router.post('/selected', handle) }",
    }
    for (const [path, text] of Object.entries(files)) {
      const file = join(root, path)
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, text)
    }

    const routes = servedRoutes(join(root, 'api'), {
      moleculeRoot: root,
      packages: {
        '@molecule/test-route-barrel': { path: 'barrel' },
        '@molecule/test-route-target': { path: 'target' },
      },
    })
    expect(routes.map(({ method, path }) => `${method} ${path}`)).toEqual(['post /api/selected'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
