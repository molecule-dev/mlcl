import { CLI_COMMAND } from '#cli-command'

import { prepareGoWorkerFiles } from './go-worker-files.js'
import type { GoApiRegistry } from './schema.js'

type Queue = NonNullable<GoApiRegistry['packages'][string]['queue']>
const bullMQRuntime = 'bullmq-runtime'
const bullMQNodeDirSetting = 'QUEUE_REDIS_BULLMQ_NODE_DIR'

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
    setup = setup.replaceAll('{{QUEUE_SCOPE_ENV}}', queue.scopeEnv)
    if (queue.kind === 'sqs') {
      setup = setup
        .replaceAll('{{QUEUE_REGION_ENV}}', queue.regionEnv)
        .replaceAll('{{QUEUE_ACCOUNT_ENV}}', queue.accountEnv)
    } else {
      setup = setup.replaceAll('{{QUEUE_URL_ENV}}', queue.urlEnv)
      if (queue.kind === 'redis') {
        setup = setup.replaceAll('{{QUEUE_BULLMQ_NODE_DIR_ENV}}', bullMQNodeDirSetting)
      }
    }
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
  if (queue.kind === 'sqs') {
    return [
      '',
      '# The AWS SDK uses its default credential chain. Use a deployment role with scoped access.',
      `${queue.regionEnv}=`,
      `${queue.accountEnv}=`,
      '# Use a queue-name prefix unique to this app and end it with a hyphen or underscore.',
      `${queue.scopeEnv}=`,
    ]
  }
  return [
    '',
    '# Use a queue scope shared only by replicas of this application.',
    `${queue.urlEnv}=`,
    `${queue.scopeEnv}=`,
    ...(queue.kind === 'redis'
      ? [
          `# Set this to ${bullMQRuntime} after installing its packages to share BullMQ queues.`,
          `${bullMQNodeDirSetting}=`,
        ]
      : []),
  ]
}

export async function prepareGoQueueWorker(
  root: string,
  queue: Queue | undefined,
  template: (name: string) => Promise<string>,
): Promise<() => Promise<void>> {
  if (queue?.kind !== 'redis') return async () => {}
  const source = await Promise.all(
    ['package.json', 'package-lock.json'].map(
      async (file) => [file, await template(`bullmq_runtime_${file}`)] as const,
    ),
  )
  return prepareGoWorkerFiles(root, bullMQRuntime, 'BullMQ runtime', source)
}
