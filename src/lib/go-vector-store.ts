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
      : provider.kind === 'chroma'
        ? 'Optional API key for the configured Chroma server.'
        : 'API key for the Pinecone project that owns the vector indexes.'
  const bond = (await readTemplate('vector_store_secret.go'))
    .replace('{{VECTOR_STORE_SECRET_KEY}}', JSON.stringify(secretKey))
    .replace('{{VECTOR_STORE_SECRET_REQUIRED}}', String(provider.kind !== 'chroma'))
    .replace('{{VECTOR_STORE_SECRET_DESCRIPTION}}', JSON.stringify(description))
  if (provider.kind === 'pinecone') {
    const setup = (await readTemplate('vector_store_pinecone.go'))
      .replace('{{VECTOR_STORE_PINECONE_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
      .replace('{{VECTOR_STORE_PINECONE_PREFIX_ENV}}', JSON.stringify(provider.prefixEnv))
      .replace('{{VECTOR_STORE_PINECONE_CLOUD_ENV}}', JSON.stringify(provider.cloudEnv))
      .replace('{{VECTOR_STORE_PINECONE_REGION_ENV}}', JSON.stringify(provider.regionEnv))
    return { ...empty, imports, setup, bond }
  }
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
  if (provider.kind === 'pinecone') {
    return [
      '',
      '# Pinecone uses a private key and an app-specific index prefix ending in a dash.',
      `${provider.apiKeyEnv}=`,
      `${provider.prefixEnv}=`,
      '# Optional Pinecone cloud and region. The runtime defaults to aws and us-east-1.',
      `${provider.cloudEnv}=`,
      `${provider.regionEnv}=`,
    ]
  }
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
