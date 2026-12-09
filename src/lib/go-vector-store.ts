import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type VectorStore = NonNullable<GoApiRegistry['packages'][string]['vectorStore']>

export function goVectorStorePackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.vectorStore)
  if (others.length) {
    throw new Error(
      `Select one Go vector store provider. Use ${CLI_COMMAND} swap to change providers.`,
    )
  }
  return selected
}

export async function goVectorStoreWiring(
  module: string,
  provider: VectorStore | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; stdImports: string; setup: string; bond: string; helpers: string }> {
  const empty = { imports: '', stdImports: '', setup: '', bond: '', helpers: '' }
  if (!provider) return empty
  let imports = `\tvectorstorebackend "${module}/${provider.path}"\n`
  if (provider.kind === 'memory') {
    return { ...empty, imports, setup: '\tconfig.VectorStore = &vectorstorebackend.Provider{}\n' }
  }

  imports +=
    `\tvectorstoreenv "${module}/${provider.secretProviderPath}"\n` + `\t"${module}/core/secrets"\n`
  if (provider.kind === 'chroma') {
    imports += `\tvectorstorehttp "${module}/${provider.httpPath}"\n`
  }
  const secretKey = provider.kind === 'pgvector' ? provider.urlEnv : provider.apiKeyEnv
  const description =
    provider.kind === 'pgvector'
      ? 'PostgreSQL connection URL for the vector database.'
      : 'Optional API key for the configured Chroma server.'
  const bond = (await readTemplate('vector_store_secret.go'))
    .replace('{{VECTOR_STORE_SECRET_KEY}}', JSON.stringify(secretKey))
    .replace('{{VECTOR_STORE_SECRET_REQUIRED}}', String(provider.kind === 'pgvector'))
    .replace('{{VECTOR_STORE_SECRET_DESCRIPTION}}', JSON.stringify(description))
  const helpers = (await readTemplate('vector_store_settings.go')).replace(
    '{{VECTOR_STORE_NAMESPACE_ENV}}',
    JSON.stringify(provider.namespaceEnv),
  )
  let setup = (await readTemplate(`vector_store_${provider.kind}.go`)).replace(
    '{{VECTOR_STORE_URL_ENV}}',
    JSON.stringify(provider.urlEnv),
  )
  if (provider.kind === 'chroma') {
    setup = setup
      .replace('{{VECTOR_STORE_CHROMA_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
      .replace('{{VECTOR_STORE_CHROMA_TENANT_ENV}}', JSON.stringify(provider.tenantEnv))
      .replace('{{VECTOR_STORE_CHROMA_DATABASE_ENV}}', JSON.stringify(provider.databaseEnv))
  }
  return { imports, stdImports: '\t"crypto/sha256"\n\t"encoding/hex"\n', setup, bond, helpers }
}

export function goVectorStoreEnvironment(provider?: VectorStore): string[] {
  if (!provider || provider.kind === 'memory') return []
  const settings = [
    '',
    '# Keep this vector namespace unique to this app and consistent across restarts.',
    `${provider.namespaceEnv}=`,
    `${provider.urlEnv}=`,
  ]
  if (provider.kind === 'chroma') {
    settings.push(
      '# Optional Chroma credentials, tenant and database.',
      `${provider.apiKeyEnv}=`,
      `${provider.tenantEnv}=`,
      `${provider.databaseEnv}=`,
    )
  }
  return settings
}
