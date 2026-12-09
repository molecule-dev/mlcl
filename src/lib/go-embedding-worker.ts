import { createHash } from 'node:crypto'
import { lstat, mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { GoApiRegistry } from './schema.js'

type Embeddings = NonNullable<GoApiRegistry['packages'][string]['embeddings']>
export type OfflineEmbeddings = Extract<Embeddings, { modelPathEnv: string }>

type ReadTemplate = (name: string) => Promise<string>
type ModelPin = {
  repository: string
  files: Record<string, { sha256: string; size: number }>
}
type ModelLock = {
  transformersVersion: string
  models: Record<OfflineEmbeddings['kind'], ModelPin>
}

const WORKER_DIR = 'embeddings-worker'
const WORKER_FILES = ['package.json', 'package-lock.json', 'models.lock.json'] as const
type WorkerFile = (typeof WORKER_FILES)[number]

export async function goEmbeddingWorkerWiring(
  module: string,
  provider: OfflineEmbeddings,
  readTemplate: ReadTemplate,
): Promise<{ imports: string; setup: string; helpers: string; worker: boolean }> {
  const [modelLock, workerLock, setup, helpers] = await Promise.all([
    readTemplate('embedding_worker_models.lock.json'),
    readTemplate('embedding_worker_package-lock.json'),
    readTemplate('embedding_worker_setup.go'),
    readTemplate('embedding_worker.go'),
  ])
  const locked = JSON.parse(modelLock) as ModelLock
  const pin = locked.models[provider.kind]
  const gemma = provider.kind === 'embeddinggemma'
  const digest = (contents: string): string => createHash('sha256').update(contents).digest('hex')
  const artifactPins = Object.entries(pin.files).map(
    ([path, { size, sha256 }]) =>
      `\t\t${JSON.stringify(path)}: {Size: ${size}, SHA256: ${JSON.stringify(sha256)}},`,
  )
  const configuration = gemma
    ? '\t\tDevice: "cpu", Dtype: "q8", Dimensions: 768, Task: embeddings.Search,\n\t\tModalities: []embeddings.Modality{embeddings.Text}, BatchSize: 16,\n'
    : '\t\tPooling: "cls", InferenceThreads: 1, BatchSize: 32,\n'
  return {
    worker: true,
    imports:
      '\t"encoding/json"\n\t"io"\n\t"io/fs"\n\t"os/exec"\n\t"path/filepath"\n' +
      `\tembeddingbackend "${module}/${provider.path}"\n` +
      `\t"${module}/core/embeddings"\n`,
    setup: setup.replace('{{EMBEDDINGS_ARTIFACT_PINS}}', artifactPins.join('\n')),
    helpers: helpers
      .replaceAll('{{EMBEDDINGS_MODEL_PATH_ENV}}', JSON.stringify(provider.modelPathEnv))
      .replaceAll('{{EMBEDDINGS_MODEL_ID}}', JSON.stringify(pin.repository))
      .replace('{{EMBEDDINGS_TRANSFORMERS_VERSION}}', JSON.stringify(locked.transformersVersion))
      .replace('{{EMBEDDINGS_WORKER_DIR}}', JSON.stringify(WORKER_DIR))
      .replace('{{EMBEDDINGS_WORKER_LOCK_HASH}}', JSON.stringify(digest(workerLock)))
      .replace('{{EMBEDDINGS_WORKER_LOCK_SIZE}}', String(Buffer.byteLength(workerLock)))
      .replace('{{EMBEDDINGS_MODEL_LOCK_HASH}}', JSON.stringify(digest(modelLock)))
      .replace('{{EMBEDDINGS_MODEL_LOCK_SIZE}}', String(Buffer.byteLength(modelLock)))
      .replace('{{EMBEDDINGS_NATIVE_CONFIG}}\n', configuration),
  }
}

function missing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT'
}

/** Install selected worker pins without overwriting existing deployment files. */
export async function prepareGoEmbeddingWorker(
  root: string,
  provider: Embeddings | undefined,
  readTemplate: ReadTemplate,
): Promise<() => Promise<void>> {
  if (!provider || !('modelPathEnv' in provider)) return async () => {}

  const source = await Promise.all(
    WORKER_FILES.map(
      async (file) => [file, await readTemplate(`embedding_worker_${file}`)] as const,
    ),
  )
  const directory = join(root, WORKER_DIR)
  let madeDirectory = false
  const madeFiles: string[] = []
  const rollback = async (): Promise<void> => {
    await Promise.all(madeFiles.map((path) => rm(path, { force: true })))
    if (!madeDirectory) return
    try {
      await rmdir(directory)
    } catch (error) {
      if (!missing(error) && (error as NodeJS.ErrnoException).code !== 'ENOTEMPTY') throw error
    }
  }

  async function writeMissing(file: WorkerFile, contents: string): Promise<void> {
    const path = join(directory, file)
    try {
      const existing = await lstat(path)
      if (!existing.isFile() || !(await readFile(path)).equals(Buffer.from(contents))) {
        throw new Error(`The Go scaffold would overwrite ${WORKER_DIR}/${file}.`)
      }
    } catch (error) {
      if (!missing(error)) throw error
      await writeFile(path, contents, { flag: 'wx' })
      madeFiles.push(path)
    }
  }

  try {
    try {
      await mkdir(directory)
      madeDirectory = true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      if (!(await lstat(directory)).isDirectory()) {
        throw new Error(`The Go embeddings worker requires a regular ${WORKER_DIR} directory.`, {
          cause: error,
        })
      }
    }
    for (const [file, contents] of source) await writeMissing(file, contents)
  } catch (error) {
    await rollback()
    throw error
  }
  return rollback
}
