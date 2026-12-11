import type { GoApiRegistry } from './schema.js'

type ExternalAuth = NonNullable<GoApiRegistry['packages'][string]['externalAuth']>

export function goExternalAuthProvider(
  registry: GoApiRegistry,
  packages: string[],
): ExternalAuth | undefined {
  const [selected, ...others] = packages
    .map((name) => registry.packages[name]?.externalAuth)
    .filter((provider) => provider !== undefined)
  if (others.length) throw new Error('Select one Go external authentication provider.')
  return selected
}

export async function goExternalAuthWiring(
  module: string,
  provider: ExternalAuth | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  if (!provider) return { imports: '', setup: '' }
  return {
    imports: `\texternalAuthBackend "${module}/${provider.path}"\n`,
    setup: await template(`external_auth_${provider.kind}.go`),
  }
}

export function goExternalAuthEnvironment(provider?: ExternalAuth): string[] {
  return provider
    ? [
        '',
        '# Use the Supabase project URL and its public verification key.',
        'SUPABASE_URL=',
        'SUPABASE_ANON_KEY=',
      ]
    : []
}
