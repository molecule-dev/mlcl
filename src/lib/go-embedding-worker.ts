import { createHash } from 'node:crypto'

import { prepareGoWorkerFiles } from './go-worker-files.js'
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
  return prepareGoWorkerFiles(root, WORKER_DIR, 'embeddings worker', source)
}
