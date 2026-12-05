/**
 * The PWA package (and with it vite-plugin-pwa and workbox, about 190 packages) is installed for
 * web push, not for every app with a framework binding.
 *
 * A scaffold adds an optional capability and its locale packages when the
 * selection or a required peer brings it. An explicit web push selection
 * also adds the PWA package.
 *
 * Runs the REAL oclif commands against a temp directory, with `--skip-install` / `--no-install` and
 * the inject child replaced.
 *
 * @module
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { serviceWorkerPackageFor } from '../../lib/peer-closure.js'
import type { Registry } from '../../lib/schema.js'
import Add from '../add.js'
import Create from '../create.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const CHAT = '@molecule/app-ai-chat'
const CHAT_LOCALES = '@molecule/app-locales-ai-chat'
const MODELS = '@molecule/app-ai-models'
const PUSH = '@molecule/app-push'
const PUSH_LOCALES = '@molecule/app-locales-push'
const PWA = '@molecule/app-pwa-default'
const REACT = '@molecule/app-react'
const REACT_MINOR = '4.19.0'
const REACT_MAJOR = '5.0.0'

/**
 * The dependency names an `app/package.json` declares.
 *
 * @param path - The manifest's path.
 * @returns Its `dependencies` and `devDependencies` names.
 */
async function declared(path: string): Promise<string[]> {
  const manifest = JSON.parse(await readFile(path, 'utf-8')) as Record<string, object | undefined>
  return [
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.devDependencies ?? {}),
  ]
}

describe('the service worker comes with push, not with every framework binding', () => {
  let dir: string
  let prevCwd: string
  let registry: Registry

  /**
   * Pin the scaffold to the binding's published minor or the candidate major.
   *
   * @param version - The exact binding version the scaffold should declare.
   */
  function setBindingPin(version: string): void {
    const path = join(dir, 'registry.json')
    const versions = registry.moleculeVersions ?? { default: '1.0.0', overrides: {} }
    const overrides = { ...versions.overrides, [REACT]: version }
    writeFileSync(
      path,
      JSON.stringify({ ...registry, moleculeVersions: { ...versions, overrides } }),
    )
    vi.stubEnv('MLCL_REGISTRY_PATH', path)
  }

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'mlcl-push-worker-'))
    prevCwd = process.cwd()
    registry = JSON.parse(await readFile(join(MLCL_ROOT, 'registry.json'), 'utf8')) as Registry
    process.chdir(dir)
    setBindingPin(REACT_MAJOR)
  })

  afterEach(async () => {
    process.chdir(prevCwd)
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    await rm(dir, { recursive: true, force: true })
  })

  /**
   * Scaffold an app with the given packages.
   *
   * @param packages - The `--packages` list.
   * @param framework - The app renderer.
   * @returns The names `app/package.json` declares.
   */
  async function create(packages: string[], framework = 'react'): Promise<string[]> {
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Create(
      [
        'proj',
        '--type',
        'app',
        '--framework',
        framework,
        '--packages',
        packages.join(','),
        '--no-interactive',
        '--skip-install',
      ],
      config,
    )
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    vi.spyOn(cmd, 'logToStderr').mockImplementation(() => undefined)
    vi.spyOn(cmd as unknown as { runInject: () => Promise<void> }, 'runInject').mockResolvedValue(
      undefined,
    )
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
    try {
      await cmd.run()
    } finally {
      write.mockRestore()
    }
    return declared(join(dir, 'proj', 'package.json'))
  }

  it('keeps feature packages and their locales out of a plain React app', async () => {
    const deps = await create(['@molecule/app-auth'])

    expect(deps).toContain('@molecule/app-react')
    for (const name of [CHAT, CHAT_LOCALES, MODELS, PUSH, PUSH_LOCALES]) {
      expect(deps).not.toContain(name)
    }
    expect(deps).not.toContain(PWA)
    expect(deps).not.toContain('vite-plugin-pwa')
  })

  it('retains required peers and their locales while scaffolds pin the published binding minor', async () => {
    setBindingPin(REACT_MINOR)
    const deps = await create(['@molecule/app-auth'])

    expect(deps).toEqual(expect.arrayContaining([CHAT, CHAT_LOCALES, MODELS, PUSH, PUSH_LOCALES]))
    expect(deps).not.toContain(PWA)
  })

  it.each([
    { selected: CHAT, added: [CHAT, CHAT_LOCALES], absent: [MODELS, PUSH, PUSH_LOCALES, PWA] },
    { selected: MODELS, added: [MODELS], absent: [CHAT, CHAT_LOCALES, PUSH, PUSH_LOCALES, PWA] },
    { selected: PUSH, added: [PUSH, PUSH_LOCALES, PWA], absent: [CHAT, CHAT_LOCALES, MODELS] },
  ])('adds the feature packages for $selected', async ({ selected, added, absent }) => {
    const deps = await create(['@molecule/app-auth', selected])

    expect(deps).toEqual(expect.arrayContaining(added))
    for (const name of absent) expect(deps).not.toContain(name)
  })

  it('keeps push out of a settings panel selection unless push itself is requested', async () => {
    const deps = await create(['@molecule/app-auth', '@molecule/app-settings-panel-react'])

    expect(deps).not.toContain(PUSH)
    expect(deps).not.toContain(PUSH_LOCALES)
    expect(deps).not.toContain(CHAT)
    expect(deps).not.toContain(MODELS)
    expect(deps).not.toContain(PWA)
  })

  it('keeps the push controls and hooks out of plain Native Web settings', async () => {
    const deps = await create(['@molecule/app-auth'], 'react-native-web')
    const component = await readFile(join(dir, 'proj', 'src/components/SettingsPanel.tsx'), 'utf8')

    expect(deps).not.toContain(PUSH)
    expect(component).not.toContain('usePush')
    expect(component).not.toContain('handleTogglePush')
    expect(component).toContain('handleLogout')
  })

  it('adds the PWA when the selection names push', async () => {
    const deps = await create(['@molecule/app-auth', PUSH])

    expect(deps).toContain(PUSH)
    expect(deps).toContain(PWA)
  })

  it('uses the push entry point in Native Web settings', async () => {
    const deps = await create(['@molecule/app-auth', PUSH], 'react-native-web')
    const component = await readFile(join(dir, 'proj', 'src/components/SettingsPanel.tsx'), 'utf8')

    expect(deps).toContain(PUSH)
    expect(component).toContain("import { usePush } from '@molecule/app-react/push'")
    expect(component).toContain('handleTogglePush')
    expect(component).toContain('handleLogout')
    expect(component).not.toContain('loadDevices')
  })

  it('mlcl add of push declares the PWA and its own peers', async () => {
    mkdirSync(join(dir, 'app'))
    writeFileSync(
      join(dir, 'app', 'package.json'),
      `${JSON.stringify({ name: 'x', dependencies: { [PUSH]: '1.0.0' } })}\n`,
    )
    process.chdir(join(dir, 'app'))
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add([PUSH, '--no-install'], config)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()

    const deps = await declared(join(dir, 'app', 'package.json'))
    expect(deps).toContain(PWA)
    // The worker package's own required peers are closed over too.
    expect(deps).toContain('@molecule/app-version')
  })

  it('names the PWA only for a package that needs a push worker', () => {
    expect(serviceWorkerPackageFor([PUSH])).toBe(PWA)
    expect(
      serviceWorkerPackageFor(['@molecule/app-react', '@molecule/app-version']),
    ).toBeUndefined()
  })
})
