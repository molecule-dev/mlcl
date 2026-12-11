import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Cache = NonNullable<GoApiRegistry['packages'][string]['cache']>

export function goCachePackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.cache)
  if (others.length) {
    throw new Error(`Select one Go cache provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export async function goCacheWiring(
  module: string,
  cache: Cache | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string }> {
  if (!cache) return { imports: '', setup: '', bond: '' }
  let setup = await readTemplate(`cache_${cache.kind}.go`)
  if (cache.kind !== 'memory') {
    setup = setup.replaceAll('{{CACHE_NAMESPACE_ENV}}', cache.namespaceEnv)
    setup =
      cache.kind === 'redis'
        ? setup.replaceAll('{{CACHE_URL_ENV}}', cache.urlEnv)
        : setup.replaceAll('{{CACHE_SERVERS_ENV}}', cache.serversEnv)
  }
  return {
    imports: `\tcachebackend "${module}/${cache.path}"\n\t"${module}/core/cache"\n`,
    setup: setup + (await readTemplate('cache_lifecycle.go')),
    bond: await readTemplate('cache_bond.go'),
  }
}

export function goCacheEnvironment(cache?: Cache): string[] {
  if (!cache || cache.kind === 'memory') return []
  const endpoint = cache.kind === 'redis' ? cache.urlEnv : cache.serversEnv
  return [
    '',
    '# Use a cache namespace shared only by replicas of this application.',
    `${endpoint}=`,
    `${cache.namespaceEnv}=`,
  ]
}
