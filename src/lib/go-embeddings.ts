import { CLI_COMMAND } from '#cli-command'

import { goEmbeddingWorkerWiring } from './go-embedding-worker.js'
import type { GoApiRegistry } from './schema.js'

type Embeddings = NonNullable<GoApiRegistry['packages'][string]['embeddings']>

const defaults = {
  gemini: { url: 'https://generativelanguage.googleapis.com/v1beta', timeout: 45, limit: 16 },
  molecule: { url: 'https://api.molecule.dev/api/v1/services', timeout: 60, limit: 16 },
  openai: { url: 'https://api.openai.com', timeout: 45, limit: 128 },
}

export function goEmbeddingsPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.embeddings)
  if (others.length) {
    throw new Error(
      `Select one Go embeddings provider. Use ${CLI_COMMAND} swap to change providers.`,
    )
  }
  return selected
}

export async function goEmbeddingsWiring(
  module: string,
  provider: Embeddings | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; helpers: string; worker: boolean }> {
  if (!provider) return { imports: '', setup: '', helpers: '', worker: false }
  if ('modelPathEnv' in provider) return goEmbeddingWorkerWiring(module, provider, readTemplate)
  const { url, timeout, limit } = defaults[provider.kind]
  const keyNames = [provider.apiKeyEnv, provider.fallbackKeyEnv].filter(Boolean).join(' or ')
  const fallback = provider.fallbackKeyEnv
    ? `\tif embeddingKey == "" {\n\t\tembeddingKey = strings.TrimSpace(setting(${JSON.stringify(provider.fallbackKeyEnv)}))\n\t}\n`
    : ''
  return {
    worker: false,
    helpers: '',
    imports:
      `\tembeddingbackend "${module}/${provider.path}"\n` +
      `\tembeddinghttp "${module}/bonds/http/nethttp"\n`,
    setup: (await readTemplate('embeddings.go'))
      .replace('{{EMBEDDINGS_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
      .replace('{{EMBEDDINGS_KEY_FALLBACK}}\n', fallback)
      .replace('{{EMBEDDINGS_KEY_ERROR}}', JSON.stringify(`${keyNames} is required for embeddings`))
      .replaceAll('{{EMBEDDINGS_URL_ENV}}', JSON.stringify(provider.baseUrlEnv))
      .replace('{{EMBEDDINGS_DEFAULT_URL}}', JSON.stringify(url))
      .replace('{{EMBEDDINGS_TIMEOUT}}', String(timeout))
      .replace('{{EMBEDDINGS_LIMIT}}', String(limit))
      .replace(
        '{{EMBEDDINGS_URL_FIELD}}',
        provider.kind === 'molecule' ? 'ServicesURL' : 'BaseURL',
      ),
  }
}

export function goEmbeddingsEnvironment(provider?: Embeddings): string[] {
  if (!provider) return []
  if ('modelPathEnv' in provider) {
    return [
      '',
      '# Local CPU embeddings require the pinned offline models and Node worker dependencies.',
      `${provider.modelPathEnv}=`,
      '# Defaults to embeddings-worker in this API project.',
      'MOLECULE_EMBEDDINGS_NODE_DIR=',
    ]
  }
  return [
    '',
    '# Server-side embeddings credentials and optional trusted API base URL.',
    `${provider.apiKeyEnv}=`,
    ...(provider.fallbackKeyEnv ? [`# Alternatively set ${provider.fallbackKeyEnv}.`] : []),
    `${provider.baseUrlEnv}=`,
  ]
}
