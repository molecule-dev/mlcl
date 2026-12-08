import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Logger = NonNullable<GoApiRegistry['packages'][string]['logger']>

export function goLoggerPackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.logger)
  if (others.length) {
    throw new Error(`Select one Go logger. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export function goDefaultLogger(registry: GoApiRegistry, packages: string[]): string | undefined {
  if (goLoggerPackage(registry, packages)) return undefined
  const defaultProvider = packages
    .map((name) => registry.packages[name]?.defaultLoggerProvider)
    .find((name) => name !== undefined)
  if (!defaultProvider) return undefined
  if (registry.packages[defaultProvider]?.logger?.kind !== 'console') {
    throw new Error('The Go logger interface requires a configured console default.')
  }
  return defaultProvider
}

export async function goLoggerWiring(
  module: string,
  logger: Logger | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; managed: boolean }> {
  if (!logger) return { imports: '', setup: '', managed: false }
  const provider = await readTemplate(`logger_${logger.kind}.go`)
  const gate = (await readTemplate('logger_gate.go')).replace('{{LOG_LEVEL_ENV}}', logger.levelEnv)
  return {
    imports: `\tloggerbackend "${module}/${logger.path}"\n\t"${module}/core/logger"\n`,
    setup: provider + gate,
    managed: logger.kind === 'winston',
  }
}

export function goLoggerEnvironment(logger?: Logger): string[] {
  if (!logger) return []
  return ['', '# Minimum log level. Defaults to info.', `${logger.levelEnv}=`]
}
