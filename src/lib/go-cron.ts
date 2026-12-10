import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Cron = NonNullable<GoApiRegistry['packages'][string]['cron']>

export function goCronPackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.cron)
  if (others.length) {
    throw new Error(`Select one Go cron provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export function goDefaultCron(registry: GoApiRegistry, packages: string[]): string | undefined {
  if (goCronPackage(registry, packages)) return undefined
  const wanted = packages
    .map((name) => registry.packages[name]?.defaultCronProvider)
    .find((name) => name !== undefined)
  if (wanted && registry.packages[wanted]?.cron?.kind !== 'inprocess') {
    throw new Error('The Go cron interface requires an in-process default.')
  }
  return wanted
}

export async function goCronWiring(
  module: string,
  provider: Cron | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string }> {
  if (!provider) return { imports: '', setup: '', bond: '' }
  const imports = `\tcronbackend "${module}/${provider.path}"\n\t"${module}/core/cron"\n`
  let setup = (await template(`cron_${provider.kind}.go`)).replaceAll(
    '{{CRON_TIMEZONE_ENV}}',
    JSON.stringify(provider.timezoneEnv),
  )
  if (provider.kind === 'bullmq') {
    setup = setup
      .replaceAll('{{CRON_REDIS_ENV}}', JSON.stringify(provider.redisEnv))
      .replaceAll('{{CRON_QUEUE_ENV}}', JSON.stringify(provider.queueEnv))
      .replaceAll('{{CRON_NODE_DIR_ENV}}', JSON.stringify(provider.nodeDirEnv))
  }
  return {
    imports,
    setup: setup + (await template('cron_lifecycle.go')),
    bond: await template('cron_bond.go'),
  }
}

export function goCronEnvironment(provider?: Cron): string[] {
  if (!provider) return []
  const timezone = [
    '',
    '# Set an IANA timezone to control when cron schedules fire.',
    `${provider.timezoneEnv}=`,
  ]
  if (provider.kind !== 'bullmq') return timezone
  return [
    ...timezone,
    '# BullMQ needs a Redis URL, a dedicated queue name, and a trusted Node dependency directory.',
    `${provider.redisEnv}=`,
    `${provider.queueEnv}=`,
    `${provider.nodeDirEnv}=`,
  ]
}
