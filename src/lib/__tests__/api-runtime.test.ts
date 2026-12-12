import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { apiRuntimeConfig, assertProjectRuntime, assertRuntimePackages } from '../api-runtime.js'
import { createApiProject, ensureBaseHandlersIndex } from '../scaffold.js'

const directories: string[] = []

afterEach(async () => {
  await Promise.all(directories.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('native API runtimes', () => {
  it.each(['node', 'bun', 'deno', 'cloudflare'])(
    'creates a consistent %s API skeleton',
    async (runtime) => {
      const dir = await mkdtemp(join(tmpdir(), 'mlcl-runtime-'))
      directories.push(dir)
      const profile = apiRuntimeConfig(runtime)!
      await createApiProject(dir, 'runtime-test', profile.framework, {}, [], runtime)
      const manifest = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'))
      const server = await readFile(join(dir, 'src/server.ts'), 'utf8')
      const ignored = await readFile(join(dir, '.gitignore'), 'utf8')
      const settings = await readFile(join(dir, profile.settingsFile), 'utf8')

      expect(manifest.molecule).toMatchObject({ apiFramework: 'hono', apiRuntime: runtime })
      expect(manifest.scripts).toMatchObject(profile.scripts)
      expect(server).toContain('@molecule/api-server-default-hono')
      expect(server).toContain('clientAddress:')
      expect(ignored).toContain(runtime === 'cloudflare' ? '.dev.vars*' : '.env*')
      expect(/^JWT_HMAC_SECRET=[a-f0-9]{64}$/m.test(settings)).toBe(true)
      expect(() => assertProjectRuntime(dir, runtime)).not.toThrow()
      expect(() => assertProjectRuntime(dir, runtime === 'node' ? 'bun' : 'node')).toThrow(
        'This API uses runtime',
      )
      if (runtime === 'cloudflare') {
        const wrangler = await readFile(join(dir, 'wrangler.jsonc'), 'utf8')
        expect(wrangler).toContain('"binding": "DB"')
        expect(server).toContain('context.waitUntil')
      }
    },
  )

  it.each(['fastify', 'nestjs'] as const)(
    'creates a consistent %s API skeleton and validates runtime packages',
    async (runtime) => {
      const dir = await mkdtemp(join(tmpdir(), `mlcl-runtime-${runtime}-`))
      directories.push(dir)
      const profile = apiRuntimeConfig(runtime)!
      expect(profile.framework).toBe(runtime)
      await createApiProject(dir, `runtime-${runtime}-test`, profile.framework, {}, [], runtime)
      const manifest = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'))
      const server = await readFile(join(dir, 'src/server.ts'), 'utf8')
      const ignored = await readFile(join(dir, '.gitignore'), 'utf8')
      const settings = await readFile(join(dir, profile.settingsFile), 'utf8')

      expect(manifest.molecule).toMatchObject({ apiFramework: runtime, apiRuntime: runtime })
      expect(manifest.scripts).toMatchObject(profile.scripts)
      expect(server).toContain(`@molecule/api-server-default-${runtime}`)
      expect(server).toContain(`@molecule/api-bonds-default-${runtime}`)
      expect(server).toContain('app.listen(')
      expect(ignored).toContain('.env*')
      expect(/^JWT_HMAC_SECRET=[a-f0-9]{64}$/m.test(settings)).toBe(true)
      expect(() => assertProjectRuntime(dir, runtime)).not.toThrow()
      expect(() => assertProjectRuntime(dir, 'node')).toThrow('This API uses runtime')

      await ensureBaseHandlersIndex(dir)
      const handlersIndex = await readFile(join(dir, 'src/handlers/index.ts'), 'utf8')
      const router = await readFile(join(dir, 'src/App/router.ts'), 'utf8')
      expect(handlersIndex).toContain(
        `import { createResourceRouter } from '@molecule/api-server-default-${runtime}'`,
      )
      expect(router).toContain("router.route('/', handlers)")
      expect(router).not.toContain('router.app.route')

      expect(() =>
        assertRuntimePackages(profile, [
          '@molecule/api-database-sqlite',
          '@molecule/api-database-postgresql',
          '@molecule/api-database-mysql',
          '@molecule/api-database-pglite',
        ]),
      ).not.toThrow()
      expect(() =>
        assertRuntimePackages(profile, ['@molecule/api-server-default-express']),
      ).toThrow('unavailable for this API runtime')
      expect(() => assertRuntimePackages(profile, ['@molecule/api-server-default-hono'])).toThrow(
        'unavailable for this API runtime',
      )
      const otherRuntime = runtime === 'fastify' ? 'nestjs' : 'fastify'
      expect(() =>
        assertRuntimePackages(profile, [`@molecule/api-server-default-${otherRuntime}`]),
      ).toThrow('unavailable for this API runtime')
      expect(() => assertRuntimePackages(profile, ['@molecule/api-database-d1'])).toThrow(
        'unavailable for this API runtime',
      )
    },
  )

  it('refuses incompatible Workers packages before changing the project', () => {
    const worker = apiRuntimeConfig('cloudflare')
    expect(() => assertRuntimePackages(worker, ['@molecule/api-database-d1'])).not.toThrow()
    expect(() => assertRuntimePackages(worker, ['@molecule/api-database-postgresql'])).toThrow(
      'unavailable for this API runtime',
    )
    expect(() => assertRuntimePackages(worker, ['@molecule/api-password-bcrypt'])).toThrow(
      'unavailable for this API runtime',
    )
  })
})
