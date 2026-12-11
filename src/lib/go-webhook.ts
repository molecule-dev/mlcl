import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type GoApiPackage = GoApiRegistry['packages'][string]

export function goWebhookPackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.flatMap((name) => {
    const provider = registry.packages[name]
    return [provider?.webhookCapture, provider?.webhookHTTP, provider?.webhookQueue]
      .filter(Boolean)
      .map(() => name)
  })
  if (others.length) {
    throw new Error(`Select one Go webhook provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export async function goWebhookWiring(
  module: string,
  selected: GoApiPackage | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; managed: boolean; usesTime: boolean }> {
  const queue = selected?.webhookQueue
  const provider = queue ?? selected?.webhookHTTP
  if (!provider) return { imports: '', setup: '', managed: false, usesTime: false }
  return {
    imports: `\twebhookbackend "${module}/${provider.path}"\n`,
    setup: await readTemplate(queue ? 'webhook_queue.go' : 'webhook_http.go'),
    managed: true,
    usesTime: queue !== undefined,
  }
}
