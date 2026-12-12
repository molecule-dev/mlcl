import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Shipping = NonNullable<GoApiRegistry['packages'][string]['shipping']>

export function goShippingPackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [provider, ...remaining] = packages.filter((name) => registry.packages[name]?.shipping)
  if (remaining.length > 0) {
    throw new Error(`Select one Go shipping provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return provider
}

export async function goShippingWiring(
  module: string,
  provider: Shipping | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  if (!provider) return { imports: '', setup: '' }
  return {
    imports: `\tshippingbackend "${module}/${provider.path}"\n`,
    setup: (await template('shipping.go'))
      .replace('{{SHIPPING_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
      .replace('{{SHIPPING_ENDPOINT}}', JSON.stringify(provider.endpoint)),
  }
}

export function goShippingEnvironment(provider?: Shipping): string[] {
  return provider
    ? [
        '',
        '# The selected shipping service requires a server-side API key.',
        `${provider.apiKeyEnv}=`,
        'SHIPPING_ALLOW_LABEL_WRITES=false',
      ]
    : []
}
