import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { disableAI } from '../ai.js'
import {
  type FileOperation,
  GENERATED_ROUTER_MARKER,
  type InjectionPlan,
  planInjection,
  synthesizeProjectFiles,
} from '../injector.js'
import { getMoleculeVersion, loadRegistry } from '../registry.js'
import { ensureBaseHandlersIndex, getTemplatesDir } from '../scaffold.js'

const DEVICE = '@molecule/api-resource-device'
const API_KEY = '@molecule/api-resource-api-key'
const DATABASE = '@molecule/api-database'
const POSTGRES = '@molecule/api-database-postgresql'
const CORS = '@molecule/api-middleware-cors'
const PACKAGES = [DEVICE, API_KEY, POSTGRES]

describe('API injection with no Molecule checkout', () => {
  let root: string
  let project: string
  let routerPath: string

  beforeEach(async () => {
    disableAI()
    root = await mkdtemp(join(tmpdir(), 'mlcl-inject-skip-install-'))
    project = join(root, 'api')
    routerPath = join(project, 'src', 'App', 'router.ts')
    const packagesDir = join(root, 'packages')
    await mkdir(packagesDir)
    vi.stubEnv('MOLECULE_PACKAGES_DIR', packagesDir)
    await mkdir(join(project, 'src', 'App'), { recursive: true })
    await writeFile(
      join(project, 'package.json'),
      JSON.stringify({
        name: 'fixture-api',
        dependencies: Object.fromEntries(PACKAGES.map((name) => [name, getMoleculeVersion(name)])),
      }),
    )
    await writeFile(routerPath, await readFile(join(getTemplatesDir(), 'api', 'router.ts.tpl')))
  })

  afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(root, { recursive: true, force: true })
  })

  async function plan(name: string, version = getMoleculeVersion(name)): Promise<InjectionPlan> {
    return planInjection(name, project, undefined, { versions: { [name]: version } })
  }

  async function synthesize(names: string[], optionalFeatures: string[]): Promise<FileOperation[]> {
    const plans = await Promise.all(names.map((name) => plan(name)))
    return synthesizeProjectFiles(plans, names, project, loadRegistry(), 'express', {
      optionalFeatures: new Set(optionalFeatures),
    })
  }

  /** Simulate the published npm layout, which does not carry src/routes.ts. */
  async function installDeviceManifest(): Promise<void> {
    const installed = join(root, 'node_modules', DEVICE)
    await mkdir(installed, { recursive: true })
    await writeFile(
      join(installed, 'package.json'),
      JSON.stringify({ name: DEVICE, version: getMoleculeVersion(DEVICE) }),
    )
  }

  async function installPackage(
    name: string,
    version: string,
    declarations: Record<string, string>,
  ): Promise<void> {
    const installed = join(root, 'node_modules', name)
    await mkdir(join(installed, 'dist'), { recursive: true })
    await writeFile(
      join(installed, 'package.json'),
      JSON.stringify({
        name,
        version,
        type: 'module',
        exports: { '.': { types: './dist/public.d.ts', import: './dist/public.js' } },
      }),
    )
    for (const [file, content] of Object.entries(declarations)) {
      await writeFile(join(installed, 'dist', file), content)
    }
  }

  it('mounts the registry routes and writes their wrapper before dependencies are installed', async () => {
    const files = await synthesize([DEVICE], ['devices', 'push'])
    const router = files.find((file) => file.targetPath === routerPath)?.content
    const wrapper = files.find((file) =>
      file.targetPath.endsWith(join('Resource', 'Device', 'index.ts')),
    )?.content

    expect(router).toContain(GENERATED_ROUTER_MARKER)
    expect(router).toContain(
      "import { requestHandlerMap as Device } from './Resource/Device/index.js'",
    )
    expect(router).toContain('router.get(`/devices/push/public-key`, Device.pushPublicKey)')
    expect(router).toContain('router.get(`/devices`, Device.auth, Device.query)')
    expect(router).toContain('router.get(`/devices/:id`, Device.authUser, Device.read)')
    expect(router).toContain('router.patch(`/devices/:id`, Device.authUser, Device.update)')
    expect(router).toContain('router.delete(`/devices/:id`, Device.authUser, Device.del)')
    expect(wrapper).toContain('createRequestHandlerMap(createRequestHandler)')
    expect(wrapper).toContain('export { deviceService }')
    expect(
      files.find((file) => file.targetPath.endsWith(join('bonds', 'service-device.ts')))?.content,
    ).toContain("bond('device', deviceService)")
  })

  it('plans the resource migration from versioned registry SQL before install', async () => {
    const device = await plan(DEVICE)
    expect(device.migrationFailures ?? []).toEqual([])
    expect(device.migrations).toEqual([
      expect.objectContaining({
        tableName: 'devices',
        content: expect.stringMatching(/CREATE TABLE IF NOT EXISTS "devices"/i),
      }),
    ])
  })

  it('wires the provider and its declared peers from the registry before install', async () => {
    const database = await plan(POSTGRES)
    const setup = database.bondSetup?.setupCode ?? ''
    expect(setup).toContain('setPool(pool)')
    expect(setup).toContain('setStore(store)')
    expect(database.dependencies).toContainEqual({
      name: '@molecule/api-database',
      version: getMoleculeVersion('@molecule/api-database'),
      type: 'peerDependency',
    })
    // Internal third-party dependencies of a bond (like `pg`) stay transitive rather
    // than being hoisted by planInjection (the Postgres migrate runner declares `pg` itself).
    expect(database.dependencies.some((d) => d.name === 'pg')).toBe(false)
  })

  it('chooses the setter exported by the older interface installed for the project', async () => {
    await installPackage(DATABASE, '0.0.1', {
      'public.d.ts': "export * from './legacy.js'\n",
      'legacy.d.ts': 'export declare function setLegacyPool(pool: unknown): void\n',
    })
    const result = await plan(POSTGRES)
    const setup = result.bondSetup?.setupCode

    expect(setup).toContain(`import { setLegacyPool } from '${DATABASE}'`)
    expect(setup).toContain('setLegacyPool(pool)')
    expect(setup).not.toMatch(/setPool|setStore/)
  })

  it('uses an installed bond factory even when the CLI pins a different release', async () => {
    await installPackage(POSTGRES, '0.0.1', {
      'public.d.ts': 'export declare function createLegacyPool(): unknown\n',
    })
    const result = await plan(POSTGRES)

    expect(result.moleculePackage?.version).toBe('0.0.1')
    expect(result.moleculePackage?.exports).toEqual(['createLegacyPool'])
    expect(result.bondSetup?.setupCode).toContain('setPool(createLegacyPool())')
    expect(result.dependencies).toContainEqual({
      name: POSTGRES,
      version: getMoleculeVersion(POSTGRES),
      type: 'dependency',
    })
  })

  it('keeps an empty installed bond export list at the registry pin', async () => {
    await installPackage(POSTGRES, getMoleculeVersion(POSTGRES), { 'public.d.ts': 'export {}\n' })
    const result = await plan(POSTGRES)

    expect(result.moleculePackage?.exports).toEqual([])
    expect(result.bondSetup?.setupCode).toContain(`export * from '${POSTGRES}'`)
    expect(result.bondSetup?.setupCode).not.toMatch(/setPool|setStore/)
  })

  it('uses the installed middleware factory for an older pinned package', async () => {
    await installPackage(CORS, '0.0.1', {
      'public.d.ts': 'export declare function createLegacyCors(): unknown\n',
    })
    const result = await plan(CORS, '0.0.1')
    const setup = result.files.find((file) =>
      file.targetPath.endsWith(join('middleware', 'cors.ts')),
    )

    expect(setup?.content).toContain(`import { createLegacyCors } from '${CORS}'`)
    expect(setup?.content).toContain('createLegacyCors()')
  })

  it('uses the installed resource wrapper exports in place of the registry factory', async () => {
    await installPackage(DEVICE, '0.0.1', {
      'public.d.ts': 'export declare const requestHandlerMap: Record<string, unknown>\n',
    })
    const files = await synthesize([DEVICE], ['devices'])
    const wrapper = files.find((file) =>
      file.targetPath.endsWith(join('Resource', 'Device', 'index.ts')),
    )?.content

    expect(wrapper).toContain(`export { requestHandlerMap } from '${DEVICE}'`)
    expect(wrapper).not.toContain('createRequestHandlerMap(createRequestHandler)')
  })

  it('keeps resources without routes out of the router', async () => {
    const files = await synthesize([API_KEY], [])
    const router = files.find((file) => file.targetPath === routerPath)?.content
    expect(router).toContain('It mounts no package routes')
    expect(router).not.toContain('ApiKey')
    expect(files.some((file) => file.targetPath.includes(join('Resource', 'ApiKey')))).toBe(false)

    await ensureBaseHandlersIndex(project)
    const reinjected = await synthesize([API_KEY], [])
    expect(reinjected.some((file) => file.targetPath === routerPath)).toBe(false)
  })

  it('repairs the older scaffold router after install and keeps the app handler mount first', async () => {
    await ensureBaseHandlersIndex(project)
    await installDeviceManifest()
    const files = await synthesize([DEVICE], ['devices'])
    const router = files.find((file) => file.targetPath === routerPath)
    const content = router?.content ?? ''

    expect(router?.action).toBe('modify')
    expect(content.startsWith(GENERATED_ROUTER_MARKER)).toBe(true)
    expect(content).toContain('router.use(handlers)')
    expect(content).toContain('router.get(`/devices`, Device.auth, Device.query)')
    expect(content.indexOf('router.use(handlers)')).toBeLessThan(
      content.indexOf('router.get(`/devices`'),
    )
    expect(content).not.toContain('/devices/push/public-key')
  })

  it('preserves a router that already contains app-owned routes', async () => {
    await ensureBaseHandlersIndex(project)
    await installDeviceManifest()
    const placeholder = await readFile(routerPath, 'utf8')
    await writeFile(
      routerPath,
      placeholder + "router.get('/custom', (_req, res) => res.send('ok'))\n",
    )

    const files = await synthesize([DEVICE], ['devices'])
    expect(files.some((file) => file.targetPath === routerPath)).toBe(false)
  })

  it('does not use the registry metadata for a different pinned version', async () => {
    const result = await plan(DEVICE, '0.0.1')
    expect(result.moleculePackage).toBeNull()
    expect(result.conflicts[0]?.message).toContain('0.0.1')
    expect(result.migrations).toEqual([])
  })
})
