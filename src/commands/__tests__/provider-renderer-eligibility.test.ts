import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import * as prompts from '@clack/prompts'
import { Config } from '@oclif/core'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { getRawRegistry, writeRegistryFile } from '../../lib/registry.js'
import Add from '../add.js'
import Create from '../create.js'
import Swap from '../swap.js'

vi.mock('@clack/prompts', async (original) => ({
  ...(await original<typeof prompts>()),
  cancel: vi.fn(),
}))

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const STORAGE = '@molecule/app-storage'
const BROWSER_STORAGE = '@molecule/app-storage-localstorage'
const NATIVE_STORAGE = '@molecule/app-storage-async-storage'
const STORAGE_HOST = '@react-native-async-storage/async-storage'
const CHARTS = '@molecule/app-charts'
const CHARTJS = '@molecule/app-charts-chartjs'
const CONSUMER = '@molecule/app-chart-wrapper-react'
const QUERY = '@molecule/app-query'
const QUERY_DEFAULT = '@molecule/app-query-memory'
const QUERY_ALTERNATIVE = '@molecule/app-query-tanstack'
const STREAMING = '@molecule/app-ai-chat-http'

let dir: string
let originalCwd: string
let config: Config

beforeEach(async () => {
  config = await Config.load(MLCL_ROOT)
  originalCwd = process.cwd()
  dir = await mkdtemp(join(tmpdir(), 'mlcl-provider-renderer-'))
  process.chdir(dir)
})

afterEach(async () => {
  process.chdir(originalCwd)
  vi.unstubAllEnvs()
  vi.clearAllMocks()
  vi.restoreAllMocks()
  await rm(dir, { recursive: true, force: true })
})

/** Declare a provider behind a required core without changing the real fleet preferences. */
function withBrowserDefault(consumer: string): void {
  const registry = structuredClone(getRawRegistry())
  registry.packages[CHARTS].defaultProvider = CHARTJS
  const entry = registry.packages[consumer]
  entry.moleculePeers = [...(entry.moleculePeers ?? []), CHARTS]
  const file = join(dir, 'registry.json')
  writeRegistryFile(file, registry)
  vi.stubEnv('MLCL_REGISTRY_PATH', file)
}

/** Create the manifest of an existing app and return its original bytes. */
async function manifest(
  framework: string,
  dependencies: Record<string, string> = {},
  path = dir,
): Promise<string> {
  await mkdir(path, { recursive: true })
  const text =
    JSON.stringify({ name: 'app', molecule: { projectType: 'app', framework }, dependencies }) +
    '\n'
  await writeFile(join(path, 'package.json'), text)
  return text
}

async function add(...names: string[]): Promise<void> {
  await new Add([...names, '--no-install'], config).run()
}

async function create(framework: string, ...names: string[]): Promise<void> {
  const command = new Create(
    [
      'project',
      '--type',
      'app',
      '--framework',
      framework,
      '--packages',
      names.join(','),
      '--skip-install',
      '--no-interactive',
    ],
    config,
  )
  const output = vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
  try {
    await command.run()
  } finally {
    output.mockRestore()
  }
}

async function swapFixture(old: string, bond: string, setter: string): Promise<string> {
  const bonds = join(dir, 'src', 'bonds')
  await mkdir(bonds, { recursive: true })
  const index = `import { ${setter} } from './${bond}.js'\nexport function setupBonds() { ${setter}() }\n`
  await writeFile(join(bonds, 'index.ts'), index)
  await writeFile(
    join(bonds, `${bond}.ts`),
    `import { provider } from '${old}'\nexport function ${setter}() { void provider }\n`,
  )
  return index
}

async function swap(target: string): Promise<void> {
  await new Swap([target, '--no-interactive', '--no-install', '--no-format'], config).run()
}

it('add refuses a named browser provider in a device workspace before changing any manifest', async () => {
  const api = '{"name":"api","molecule":{"projectType":"api"}}\n'
  const app = await manifest('react-native', {}, join(dir, 'app'))
  await mkdir(join(dir, 'api'))
  await writeFile(join(dir, 'api', 'package.json'), api)
  await writeFile(join(dir, 'package.json'), '{"name":"root","workspaces":["api","app"]}\n')
  await expect(add('@molecule/api-cache', BROWSER_STORAGE)).rejects.toThrow()
  expect(prompts.cancel).toHaveBeenCalledWith(
    expect.stringContaining('app-storage-localstorage: uses browser localStorage'),
  )
  expect(await readFile(join(dir, 'app', 'package.json'), 'utf8')).toBe(app)
  expect(await readFile(join(dir, 'api', 'package.json'), 'utf8')).toBe(api)
})

it('add explains a peer with no device default and still adds the same chain on the web', async () => {
  withBrowserDefault(CONSUMER)
  const file = join(dir, 'package.json')
  const before = await manifest('react-native')
  await expect(add(CONSUMER)).rejects.toThrow()
  expect(prompts.cancel).toHaveBeenCalledWith(
    expect.stringContaining(
      `app-chart-wrapper-react → app-charts → app-charts-chartjs: no compatible React Native provider for ${CHARTS}`,
    ),
  )
  expect(await readFile(file, 'utf8')).toBe(before)
  await manifest('react')
  await add(CONSUMER)
  const { dependencies } = JSON.parse(await readFile(file, 'utf8'))
  expect(dependencies).toHaveProperty(CHARTJS)
})

it('create names the missing device bond behind a peer before writing the app', async () => {
  withBrowserDefault(CONSUMER)
  await expect(create('react-native', CONSUMER)).rejects.toThrow(
    `app-chart-wrapper-react → app-charts → app-charts-chartjs: no compatible React Native provider for ${CHARTS}`,
  )
  expect(existsSync(join(dir, 'project'))).toBe(false)
  await create('react', CONSUMER)
  const { dependencies } = JSON.parse(await readFile(join(dir, 'project', 'package.json'), 'utf8'))
  expect(dependencies).toHaveProperty(CHARTJS)
})

it('add names the required Expo host in a bare device app and accepts its declared host', async () => {
  const file = join(dir, 'package.json')
  const before = await manifest('react-native', { 'react-native': '0.79.6' })
  await expect(add(STREAMING)).rejects.toThrow()
  expect(prompts.cancel).toHaveBeenCalledWith(
    expect.stringContaining('app-ai-chat-http: requires expo in a React Native project'),
  )
  expect(await readFile(file, 'utf8')).toBe(before)
  await manifest('react-native', { 'react-native': '0.79.6', expo: '53.0.27' })
  await add(STREAMING)
  expect(JSON.parse(await readFile(file, 'utf8')).dependencies).toHaveProperty(STREAMING)
})

it('create traces an unavailable nested default through the provider chosen for the request', async () => {
  withBrowserDefault(QUERY_DEFAULT)
  await expect(create('react-native', QUERY)).rejects.toThrow(
    `app-query → app-query-memory → app-charts → app-charts-chartjs: no compatible React Native provider for ${CHARTS}`,
  )
  expect(existsSync(join(dir, 'project'))).toBe(false)
})

it('add names the missing native storage host and picks the device default when present', async () => {
  const file = join(dir, 'package.json')
  const before = await manifest('react-native')
  await expect(add(STORAGE)).rejects.toThrow()
  expect(prompts.cancel).toHaveBeenCalledWith(
    expect.stringContaining(
      `app-storage → app-storage-async-storage: no compatible React Native provider for ${STORAGE}. This provider requires ${STORAGE_HOST}`,
    ),
  )
  expect(await readFile(file, 'utf8')).toBe(before)
  await manifest('react-native', { [STORAGE_HOST]: '2.1.2' })
  await add(STORAGE)
  const { dependencies } = JSON.parse(await readFile(file, 'utf8'))
  expect(dependencies).toHaveProperty(NATIVE_STORAGE)
  expect(dependencies).not.toHaveProperty(BROWSER_STORAGE)
})

it('create keeps an explicit device-compatible provider when its core has a default', async () => {
  await create('react-native', QUERY, QUERY_ALTERNATIVE)
  const project = join(dir, 'project')
  const { dependencies } = JSON.parse(await readFile(join(project, 'package.json'), 'utf8'))
  expect(dependencies).toHaveProperty(QUERY_ALTERNATIVE)
  expect(dependencies).not.toHaveProperty(QUERY_DEFAULT)
  const bonds = await readFile(join(project, 'src', 'bonds', 'index.ts'), 'utf8')
  expect(bonds).toContain('setupAppQueryTanstack')
  expect(bonds).not.toContain('setupAppQueryMemory')
})

it('swap refuses a browser target on a device and swaps to that same target on the web', async () => {
  const index = await swapFixture(
    NATIVE_STORAGE,
    'app-storage-async-storage',
    'setupAppStorageAsyncStorage',
  )
  const deps = { [STORAGE]: '1.1.1', [NATIVE_STORAGE]: '1.0.0' }
  const file = join(dir, 'package.json')
  const before = await manifest('react-native', deps)
  await expect(swap(BROWSER_STORAGE)).rejects.toThrow()
  expect(prompts.cancel).toHaveBeenCalledWith(
    expect.stringContaining('app-storage-localstorage: uses browser localStorage'),
  )
  expect(await readFile(file, 'utf8')).toBe(before)
  expect(await readFile(join(dir, 'src', 'bonds', 'index.ts'), 'utf8')).toBe(index)
  expect(existsSync(join(dir, 'src', 'bonds', 'app-storage-localstorage.ts'))).toBe(false)

  await manifest('react', deps)
  await swap(BROWSER_STORAGE)
  const { dependencies } = JSON.parse(await readFile(file, 'utf8'))
  expect(dependencies).not.toHaveProperty(NATIVE_STORAGE)
  expect(dependencies).toHaveProperty(BROWSER_STORAGE)
  expect(await readFile(join(dir, 'src', 'bonds', 'index.ts'), 'utf8')).toContain(
    'setupAppStorageLocalstorage',
  )
})

it('swap refuses an incompatible default required by the target peer graph', async () => {
  withBrowserDefault(QUERY_ALTERNATIVE)
  const index = await swapFixture(QUERY_DEFAULT, 'app-query-memory', 'setupAppQueryMemory')
  const before = await manifest('react-native', { [QUERY]: '1.3.5', [QUERY_DEFAULT]: '1.0.0' })
  await expect(swap(QUERY_ALTERNATIVE)).rejects.toThrow()
  expect(prompts.cancel).toHaveBeenCalledWith(
    expect.stringContaining(
      `app-query-tanstack → app-charts → app-charts-chartjs: no compatible React Native provider for ${CHARTS}`,
    ),
  )
  expect(await readFile(join(dir, 'package.json'), 'utf8')).toBe(before)
  expect(await readFile(join(dir, 'src', 'bonds', 'index.ts'), 'utf8')).toBe(index)
})

it('create validates the actual template host and provider closure before copying its files', async () => {
  withBrowserDefault(CONSUMER)
  const cli = join(dir, 'cli')
  const template = join(cli, 'templates', 'apps', 'device-fixture')
  await manifest('react-native', { [CONSUMER]: '4.1.0', expo: '53.0.27' }, join(template, 'app'))
  await writeFile(
    join(cli, 'package.json'),
    '{"name":"mlcl-fixture","version":"1.0.0","type":"module"}',
  )
  await writeFile(join(template, 'package.json'), '{"name":"fixture","workspaces":["app"]}')
  await writeFile(
    join(template, 'template.json'),
    '{"type":"full-stack","framework":"react-native"}',
  )
  const templateConfig = await Config.load(cli)
  const command = new Create(
    ['project', '--template', 'device-fixture', '--framework', 'react', '--skip-install'],
    templateConfig,
  )
  const failure = await command.run().catch((error: unknown) => error)
  expect(existsSync(join(dir, 'project'))).toBe(false)
  expect(failure).toHaveProperty(
    'message',
    expect.stringContaining(
      `app-chart-wrapper-react → app-charts → app-charts-chartjs: no compatible React Native provider for ${CHARTS}`,
    ),
  )
})
