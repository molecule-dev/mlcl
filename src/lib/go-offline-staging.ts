import { constants } from 'node:fs'
import { open, realpath } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { parseEnv } from 'node:util'

import semver from 'semver'

import { goEmbeddingsPackage } from './go-embeddings.js'
import type { GoStagingProject } from './go-staging.js'
import type { GoApiRegistry } from './schema.js'

export const GO_OFFLINE_MODEL_SETTINGS = [
  'MOL_EMBEDDINGS_LOCAL_MODEL_PATH',
  'MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODEL_PATH',
] as const

const MAX_ENV_BYTES = 1 << 20

async function readSelectedEnv(
  project: GoStagingProject,
  key: string,
): Promise<string | undefined> {
  try {
    const file = await open(
      join(project.api, '.env'),
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    )
    try {
      const info = await file.stat()
      if (!info.isFile() || info.size > MAX_ENV_BYTES)
        throw new Error('Invalid Go API environment file.')
      const buffer = Buffer.alloc(info.size + 1)
      const result = await file.read(buffer, 0, buffer.length, 0)
      if (result.bytesRead !== info.size) throw new Error('The Go API environment file changed.')
      return parseEnv(buffer.subarray(0, result.bytesRead).toString('utf8'))[key]
    } finally {
      await file.close()
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw new Error(`Could not read ${key} from the regular Go API .env file.`, { cause: error })
  }
}

/** Resolve just the selected model root for a deployment or its configuration check. */
export async function goOfflineStagingOverride(
  project: GoStagingProject,
  registry: GoApiRegistry,
  injected: string[],
  pin: string,
  signedMinimum: string | undefined,
  overrides: Record<string, string>,
): Promise<Record<string, string>> {
  const packageName = goEmbeddingsPackage(registry, injected)
  const provider = registry.packages[packageName ?? '']?.embeddings
  if (!provider || !('modelPathEnv' in provider)) return {}

  if (!signedMinimum)
    throw new Error(
      'Go offline embeddings staging requires a signed native Compose runtime with the offline worker profile.',
    )
  if (semver.lt(pin, signedMinimum)) {
    throw new Error(
      `Go offline embeddings staging requires ${registry.module} ${signedMinimum} or newer in the API go.mod.`,
    )
  }
  const key = provider.modelPathEnv
  if (!GO_OFFLINE_MODEL_SETTINGS.some((setting) => setting === key)) {
    throw new Error('Unsupported Go offline embeddings model setting.')
  }
  const value = overrides[key] ?? process.env[key] ?? (await readSelectedEnv(project, key))
  const rootPath = value?.trim()
  if (!rootPath || rootPath.includes('\0') || /[\r\n]/.test(rootPath)) {
    throw new Error(`Set ${key} to the provisioned offline model root for Go staging.`)
  }

  try {
    return { [key]: await realpath(resolve(project.api, rootPath)) }
  } catch (error) {
    throw new Error(`${key} must contain the selected pinned offline model bundle.`, {
      cause: error,
    })
  }
}
