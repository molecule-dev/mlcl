import { constants, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { GO_OFFLINE_MODEL_SETTINGS, goOfflineStagingOverride } from '../go-offline-staging.js'
import type { GoStagingProject } from '../go-staging.js'
import { GoApiRegistry } from '../schema.js'

const registry = GoApiRegistry.parse(
  JSON.parse(readFileSync(new URL('../../../registry.json', import.meta.url), 'utf8')).goApi,
)
const core = '@molecule/api-ai-embeddings'
const hosted = '@molecule/api-ai-embeddings-openai'
const local = '@molecule/api-ai-embeddings-local'
const gemma = '@molecule/api-ai-embeddings-embeddinggemma'
const localKey = 'MOL_EMBEDDINGS_LOCAL_MODEL_PATH'
const gemmaKey = 'MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODEL_PATH'
const oldPin = 'v0.0.0-20200101000000-000000000000'

describe('Go offline staging overrides', () => {
  let workspace: string
  let project: GoStagingProject

  beforeEach(async () => {
    for (const key of GO_OFFLINE_MODEL_SETTINGS) vi.stubEnv(key, undefined)
    workspace = await mkdtemp(join(tmpdir(), 'go-offline-staging-override-'))
    const root = join(workspace, 'go-project')
    project = { root, api: join(root, 'api'), frontend: true }
    await mkdir(project.api, { recursive: true })
  })

  afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(workspace, { recursive: true, force: true })
  })

  function resolveOverride(
    injected: string[],
    overrides: Record<string, string> = {},
  ): Promise<Record<string, string>> {
    return goOfflineStagingOverride(
      project,
      registry,
      injected,
      registry.version,
      registry.version,
      overrides,
    )
  }

  async function modelRoot(name: string): Promise<string> {
    const root = join(workspace, name)
    await mkdir(root)
    return realpath(root)
  }

  it.each([
    { name: 'core only', requested: [core], injected: [core] },
    { name: 'hosted', requested: [hosted], injected: [core, hosted] },
    { name: 'requested only', requested: [local], injected: [core] },
  ])('ignores stale local settings for $name selection', async ({ requested, injected }) => {
    await mkdir(join(project.api, 'embeddings-worker'))
    // An invalid .env makes accidental reads fail instead of quietly returning nothing.
    await mkdir(join(project.api, '.env'))
    const state = { requested, injected }
    await writeFile(join(project.api, 'molecule.go.json'), JSON.stringify(state))
    vi.stubEnv(gemmaKey, 'go-stale-process-path')
    await expect(
      goOfflineStagingOverride(project, registry, state.injected, oldPin, undefined, {
        [localKey]: 'go-stale-explicit-path',
      }),
    ).resolves.toEqual({})
  })

  it('rejects an unavailable or older native capability before reading model settings', async () => {
    await mkdir(join(project.api, '.env'))
    const injected = [core, local]
    await expect(
      goOfflineStagingOverride(project, registry, injected, registry.version, undefined, {}),
    ).rejects.toThrow(/requires a signed native Compose runtime/)
    await expect(
      goOfflineStagingOverride(project, registry, injected, oldPin, registry.version, {}),
    ).rejects.toThrow(`${registry.version} or newer`)
  })

  it.each([
    { name: 'BGE', provider: local, key: localKey, unrelated: gemmaKey },
    { name: 'EmbeddingGemma', provider: gemma, key: gemmaKey, unrelated: localKey },
  ])(
    'resolves the selected $name key from override, process, then API dotenv',
    async ({ provider, key, unrelated }) => {
      const explicit = await modelRoot('go-model-explicit')
      const fromProcess = await modelRoot('go-model-process')
      const fromDotenv = await modelRoot('go-model-dotenv')
      await writeFile(join(project.api, '.env'), `${key}='${fromDotenv}'\n${unrelated}=go-unused\n`)
      vi.stubEnv(key, fromProcess)
      vi.stubEnv(unrelated, 'go-unused-process')
      await expect(
        resolveOverride([provider], { [key]: explicit, [unrelated]: 'go-unused-override' }),
      ).resolves.toEqual({ [key]: explicit })
      await expect(
        resolveOverride([provider], { [unrelated]: 'go-unused-override' }),
      ).resolves.toEqual({ [key]: fromProcess })
      vi.stubEnv(key, undefined)
      await expect(resolveOverride([provider])).resolves.toEqual({ [key]: fromDotenv })
    },
  )

  it('never falls back past a blank explicit or process value', async () => {
    const fromDotenv = await modelRoot('go-model-dotenv')
    await writeFile(join(project.api, '.env'), `${localKey}='${fromDotenv}'\n`)
    vi.stubEnv(localKey, fromDotenv)
    await expect(resolveOverride([local], { [localKey]: '   ' })).rejects.toThrow(`Set ${localKey}`)
    vi.stubEnv(localKey, '')
    await expect(resolveOverride([local])).rejects.toThrow(`Set ${localKey}`)
  })

  it('preserves literal dollar segments and resolves relative paths from the API directory', async () => {
    const relative = 'go-model $GO_OFFLINE_FIXTURE ${GO_OFFLINE_FIXTURE}'
    const apiRoot = join(project.api, relative)
    await mkdir(apiRoot)
    const outer = await modelRoot('go-not-the-api-model')
    await writeFile(join(project.root, '.env'), `${localKey}='${outer}'\n`)
    await writeFile(join(project.api, '.env'), `${localKey}='${relative}'\n`)
    vi.stubEnv('GO_OFFLINE_FIXTURE', 'go-not-an-interpolation')
    await expect(resolveOverride([local])).resolves.toEqual({ [localKey]: await realpath(apiRoot) })
  })

  it.skipIf(process.platform === 'win32')('canonicalizes a relative model-root alias', async () => {
    const target = await modelRoot('go-external-model')
    await symlink(target, join(project.api, 'go-model-alias'), 'dir')
    await expect(resolveOverride([local], { [localKey]: 'go-model-alias' })).resolves.toEqual({
      [localKey]: target,
    })
  })

  it.skipIf(process.platform === 'win32' || typeof constants.O_NOFOLLOW !== 'number')(
    'rejects a symlinked API dotenv even when it names a valid model root',
    async () => {
      const target = await modelRoot('go-model-from-symlink')
      const dotenv = join(workspace, 'go-unowned.env')
      await writeFile(dotenv, `${localKey}='${target}'\n`)
      await symlink(dotenv, join(project.api, '.env'))
      await expect(resolveOverride([local])).rejects.toThrow(/regular Go API \.env file/)
    },
  )

  it.each([
    { name: 'two offline providers', injected: [local, gemma] },
    { name: 'offline and hosted providers', injected: [local, hosted] },
    { name: 'the same provider twice', injected: [local, local] },
  ])('rejects ambiguous state containing $name', async ({ injected }) => {
    await expect(resolveOverride([core, ...injected])).rejects.toThrow(
      /Select one Go embeddings provider/,
    )
  })
})
