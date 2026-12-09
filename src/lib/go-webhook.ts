import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type WebhookHTTP = NonNullable<GoApiRegistry['packages'][string]['webhookHTTP']>

export function goWebhookPackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter(
    (name) => registry.packages[name]?.webhookCapture || registry.packages[name]?.webhookHTTP,
  )
  if (others.length) {
    throw new Error(`Select one Go webhook provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export async function goWebhookHTTPWiring(
  module: string,
  provider: WebhookHTTP | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  if (!provider) return { imports: '', setup: '' }
  return {
    imports: `\twebhookbackend "${module}/${provider.path}"\n`,
    setup: await readTemplate('webhook_http.go'),
  }
}
