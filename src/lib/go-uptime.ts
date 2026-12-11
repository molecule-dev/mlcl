import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Uptime = NonNullable<GoApiRegistry['packages'][string]['uptime']>

export function goUptimePackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.uptime)
  if (others.length) {
    throw new Error(`Select one Go uptime provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export function goDefaultUptime(registry: GoApiRegistry, packages: string[]): string | undefined {
  if (goUptimePackage(registry, packages)) return undefined
  const declared = packages.find((name) => registry.packages[name]?.defaultUptimeProvider)
  if (!declared) return undefined
  const defaultProvider = registry.packages[declared]?.defaultUptimeProvider
  if (!defaultProvider || registry.packages[defaultProvider]?.uptime?.kind !== 'fetch') {
    throw new Error('The Go uptime interface requires a configured public Fetch default.')
  }
  return defaultProvider
}

export async function goUptimeWiring(
  module: string,
  uptime: Uptime | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string; close: string }> {
  if (!uptime) return { imports: '', setup: '', bond: '', close: '' }
  let imports = `\tuptimebackend "${module}/${uptime.path}"\n\t"${module}/core/uptime"\n`
  let setup = await readTemplate(`uptime_${uptime.kind}.go`)
  let bond = await readTemplate('uptime_bond.go')
  if (uptime.kind === 'molecule') {
    imports += `\tsecretbackend "${module}/${uptime.secretProviderPath}"\n\t"${module}/core/secrets"\n`
    setup = setup
      .replace('{{UPTIME_KEY_ENV}}', JSON.stringify(uptime.apiKeyEnv))
      .replace('{{UPTIME_URL_ENV}}', JSON.stringify(uptime.servicesUrlEnv))
      .replace('{{UPTIME_KEY_PATTERN}}', JSON.stringify(uptime.keyPattern))
    bond = (await readTemplate('uptime_secret_definition.go')) + bond
  }
  return { imports, setup, bond, close: '\n' + (await readTemplate('uptime_close.go')) }
}

export function goUptimeEnvironment(uptime?: Uptime): string[] {
  if (uptime?.kind !== 'molecule') return []
  return [
    '',
    '# Hosted uptime requires a project API key or a scoped sandbox token.',
    `${uptime.apiKeyEnv}=`,
    `${uptime.servicesUrlEnv}=`,
  ]
}
