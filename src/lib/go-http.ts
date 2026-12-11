import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type HTTP = NonNullable<GoApiRegistry['packages'][string]['http']>

export function goHTTPPackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.http)
  if (others.length) {
    throw new Error(`Select one Go HTTP client. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export function goDefaultHTTP(registry: GoApiRegistry, packages: string[]): string | undefined {
  if (goHTTPPackage(registry, packages)) return undefined
  const defaultProvider = packages
    .map((name) => registry.packages[name]?.defaultHTTPProvider)
    .find((name) => name !== undefined)
  if (!defaultProvider) return undefined
  if (registry.packages[defaultProvider]?.http?.kind !== 'fetch') {
    throw new Error('The Go HTTP interface requires a configured Fetch default.')
  }
  return defaultProvider
}

export async function goHTTPWiring(
  module: string,
  client: HTTP | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string }> {
  if (!client) return { imports: '', setup: '', bond: '' }
  const constructor =
    client.kind === 'axios' ? 'httpbackend.Config{NativeConfig: httpConfig}' : 'httpConfig'
  return {
    imports: `\thttpbackend "${module}/${client.path}"\n\t"${module}/core/httpclient"\n`,
    setup: (await readTemplate('http_client.go'))
      .replaceAll('{{HTTP_BASE_URL_ENV}}', client.baseUrlEnv)
      .replace('{{HTTP_CONFIG}}', constructor),
    bond: await readTemplate('http_client_bond.go'),
  }
}

export function goHTTPEnvironment(client?: HTTP): string[] {
  if (!client) return []
  return [
    '',
    '# Optional trusted HTTP client base URL, including a shared path prefix.',
    `${client.baseUrlEnv}=`,
  ]
}
