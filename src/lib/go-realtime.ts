import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Realtime = NonNullable<GoApiRegistry['packages'][string]['realtime']>

export function goRealtimePackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.realtime)
  if (others.length) {
    throw new Error(
      `Select one Go realtime transport. Use ${CLI_COMMAND} swap to change transports.`,
    )
  }
  return selected
}

export async function goRealtimeWiring(
  module: string,
  provider: Realtime | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; mount: string; handler: string; helpers: string }> {
  if (!provider) return { imports: '', mount: '', handler: '', helpers: '' }
  return {
    imports: `\trealtimebackend "${module}/${provider.path}"\n`,
    mount: (await readTemplate('realtime_mount.go')).replace('{{REALTIME_ROUTE}}', provider.route),
    handler: ', realtimeHandler: transport',
    helpers: (await readTemplate('realtime_http.go')).replaceAll(
      '{{REALTIME_ROUTE}}',
      provider.route,
    ),
  }
}
