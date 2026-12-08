import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Queue = NonNullable<GoApiRegistry['packages'][string]['queue']>

export function goQueuePackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.queue)
  if (others.length) {
    throw new Error(`Select one Go queue provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export function goDefaultQueue(registry: GoApiRegistry, packages: string[]): string | undefined {
  if (goQueuePackage(registry, packages)) return undefined
  const defaultProvider = packages
    .map((name) => registry.packages[name]?.defaultQueueProvider)
    .find((name) => name !== undefined)
  if (!defaultProvider) return undefined
  if (registry.packages[defaultProvider]?.queue?.kind !== 'memory') {
    throw new Error('The Go queue interface requires a configured memory default.')
  }
  return defaultProvider
}

export async function goQueueWiring(
  module: string,
  queue: Queue | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string; remote: boolean }> {
  if (!queue) return { imports: '', setup: '', bond: '', remote: false }
  let setup = await readTemplate(`queue_${queue.kind}.go`)
  const remote = queue.kind !== 'memory'
  if (remote) {
    setup = setup
      .replaceAll('{{QUEUE_URL_ENV}}', queue.urlEnv)
      .replaceAll('{{QUEUE_SCOPE_ENV}}', queue.scopeEnv)
  }
  return {
    imports: `\tqueuebackend "${module}/${queue.path}"\n\t"${module}/core/queue"\n`,
    setup: setup + (await readTemplate('queue_lifecycle.go')),
    bond: await readTemplate('queue_bond.go'),
    remote,
  }
}

export function goQueueEnvironment(queue?: Queue): string[] {
  if (!queue || queue.kind === 'memory') return []
  return [
    '',
    '# Use a queue scope shared only by replicas of this application.',
    `${queue.urlEnv}=`,
    `${queue.scopeEnv}=`,
  ]
}
