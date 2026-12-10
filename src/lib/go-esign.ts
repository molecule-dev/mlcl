import type { GoApiRegistry } from './schema.js'

type ESign = NonNullable<GoApiRegistry['packages'][string]['esign']>

export function goESignProvider(registry: GoApiRegistry, packages: string[]): ESign | undefined {
  const [selected, ...others] = packages
    .map((name) => registry.packages[name]?.esign)
    .filter((provider) => provider !== undefined)
  if (others.length) throw new Error('Select one Go e-signature provider.')
  return selected
}

export async function goESignWiring(
  module: string,
  provider: ESign | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  if (!provider) return { imports: '', setup: '' }
  return {
    imports: `\tesignBackend "${module}/${provider.path}"\n`,
    setup: await template(`esign_${provider.kind}.go`),
  }
}

export function goESignEnvironment(provider?: ESign): string[] {
  return provider
    ? ['', 'HELLOSIGN_API_KEY=', 'HELLOSIGN_BASE_URL=', 'HELLOSIGN_LIVE_REQUESTS=false']
    : []
}
