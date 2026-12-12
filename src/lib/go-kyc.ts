import type { GoApiRegistry } from './schema.js'

type KYC = NonNullable<GoApiRegistry['packages'][string]['kyc']>

export function goKYCProvider(registry: GoApiRegistry, packages: string[]): KYC | undefined {
  const [selected, ...others] = packages.flatMap((name) => {
    const provider = registry.packages[name]?.kyc
    return provider ? [provider] : []
  })
  if (others.length) throw new Error('Select one Go identity verification provider.')
  return selected
}

export async function goKYCWiring(
  module: string,
  provider: KYC | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string }> {
  if (!provider) return { imports: '', setup: '', bond: '' }
  return {
    imports: `\tkycBackend "${module}/${provider.path}"\n\t"${module}/core/kyc"\n`,
    setup: await template('kyc_stripe_identity.go'),
    bond: await template('kyc_bond.go'),
  }
}

export function goKYCEnvironment(provider?: KYC): string[] {
  return provider
    ? [
        '',
        'STRIPE_SECRET_KEY=',
        'STRIPE_IDENTITY_WEBHOOK_SECRET=',
        'STRIPE_IDENTITY_METADATA_NAMESPACE=',
      ]
    : []
}
