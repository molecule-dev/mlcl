import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { CAPABILITY_MAP_PATH } from '../capability-map.js'
import { synthesizeAppProjectFiles } from '../injector.js'
import { loadRegistry } from '../registry.js'
import {
  addPackages,
  applyTemplatePostInjectOverrides,
  copyTemplateInstance,
  createAppProject,
  readTemplateSetupSqlVersions,
} from '../scaffold.js'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const TEMPLATE_APPS = join(ROOT, 'templates', 'apps')

async function expectScaffoldedAuthGuidance(appPath: string): Promise<void> {
  const bond = await readFile(join(appPath, 'src', 'bonds', 'auth-default.ts'), 'utf8')
  const config = await readFile(join(appPath, 'src', 'config.ts'), 'utf8')

  // config.ts carries the full auth adaptation guidance while the bond stays compact
  // with initialization, local config reference, and installed-contract pointer.
  expect(config).toContain('What the shared auth client already handles')
  expect(config).toContain('getAccessToken()')
  expect(config).toContain('401/403')
  expect(config).toContain('logout()')
  expect(config).toContain('refresh()')
  expect(config).toContain('children')
  for (const field of [
    'tokenKey',
    'authScheme',
    'mapAuthResponse',
    'currentUserEndpoint',
    'profileUpdateMethod',
  ]) {
    expect(config).toContain(field)
  }

  expect(bond).toContain('Declared capability: @molecule/app-auth')
  expect(bond).toContain('Local config: authConfig (../config.js).')
  expect(bond).toContain(CAPABILITY_MAP_PATH)
  expect(bond).toContain("read_package_doc({ name: '@molecule/app-auth' })")
  expect(bond).toContain('createJWTAuthClient')
  expect(bond).not.toContain('Configuration by API shape:')
}

describe('scaffolded shared-auth guidance', () => {
  it('puts a compact capability header and contract pointer in every generated auth bond', () => {
    const files = synthesizeAppProjectFiles(
      [],
      ['@molecule/app-auth'],
      '/tmp/test-app',
      loadRegistry(),
    )
    const bond = files.find((file) => file.targetPath.endsWith('bonds/auth-default.ts'))
    expect(bond).toBeDefined()
    const content = bond!.content!

    expect(content).toContain('Default auth bond setup')
    expect(content).toContain('Declared capability: @molecule/app-auth')
    expect(content).toContain('Local config: authConfig (../config.js).')
    expect(content).toContain('Key types/exports:')
    expect(content).toContain('AuthClientConfigOptions')
    expect(content).toContain(CAPABILITY_MAP_PATH)
    expect(content).toContain("read_package_doc({ name: '@molecule/app-auth' })")
    expect(content).not.toContain('\u2014')
    expect(Buffer.byteLength(content, 'utf8')).toBeLessThan(1_500)
  })

  it.each(['3d-model-viewer', 'ai-hotel-receptionist', 'kanban-board'])(
    'survives the real %s flagship template overrides',
    async (slug) => {
      const workdir = await mkdtemp(join(tmpdir(), 'mlcl-auth-guidance-'))
      try {
        const templateDir = join(TEMPLATE_APPS, slug)
        const destination = join(workdir, 'project')
        await copyTemplateInstance(
          templateDir,
          destination,
          'guidance-project',
          await readTemplateSetupSqlVersions(templateDir),
        )
        await expectScaffoldedAuthGuidance(join(destination, 'app'))
      } finally {
        await rm(workdir, { recursive: true, force: true })
      }
    },
    30_000,
  )

  it('reaches the real bare app scaffold and its generated auth bond', async () => {
    const workdir = await mkdtemp(join(tmpdir(), 'mlcl-auth-guidance-bare-'))
    try {
      const appPath = join(workdir, 'app')
      await createAppProject(appPath, 'guidance-app', 'react', false, '', {}, [
        '@molecule/app-auth',
      ])
      const bond = synthesizeAppProjectFiles(
        [],
        ['@molecule/app-auth'],
        appPath,
        loadRegistry(),
      ).find((file) => file.targetPath.endsWith('bonds/auth-default.ts'))
      expect(bond).toBeDefined()
      await writeFile(bond!.targetPath, bond!.content)
      await expectScaffoldedAuthGuidance(appPath)
    } finally {
      await rm(workdir, { recursive: true, force: true })
    }
  }, 30_000)

  it('re-applies the shared header after a post-inject flagship bond override', async () => {
    const workdir = await mkdtemp(join(tmpdir(), 'mlcl-auth-guidance-override-'))
    try {
      const appPath = join(workdir, 'app')
      await createAppProject(appPath, 'guidance-app', 'react', false, '', {}, [
        '@molecule/app-auth',
      ])
      await addPackages(appPath, ['@molecule/app-auth'])
      const bond = synthesizeAppProjectFiles(
        [],
        ['@molecule/app-auth'],
        appPath,
        loadRegistry(),
      ).find((file) => file.targetPath.endsWith('bonds/auth-default.ts'))
      expect(bond).toBeDefined()
      await writeFile(bond!.targetPath, bond!.content)

      await applyTemplatePostInjectOverrides('ai-hotel-receptionist', appPath, ROOT)

      await expectScaffoldedAuthGuidance(appPath)
    } finally {
      await rm(workdir, { recursive: true, force: true })
    }
  }, 30_000)

  it('points the shared config at the same client instead of a parallel session layer', async () => {
    const content = await readFile(
      join(ROOT, 'templates', 'app', 'shared', 'config.ts.tpl'),
      'utf8',
    )

    expect(content).toContain('What the shared auth client already handles')
    expect(content).toContain('getAccessToken()')
    expect(content).toContain('401/403')
    expect(content).toContain('logout()')
    expect(content).toContain('refresh()')
    expect(content).toContain('not rendering children')
    expect(content).not.toMatch(/RealWorld|realWorld|jwtToken/)
    for (const field of [
      'tokenKey',
      'authScheme',
      'mapAuthResponse',
      'currentUserEndpoint',
      'profileUpdateMethod',
    ]) {
      expect(content).toContain(field)
    }
  })
})
