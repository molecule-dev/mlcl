/** Select a Go payment provider and render its application-scoped binding. */

import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type GoPayment = NonNullable<GoApiRegistry['packages'][string]['paymentProvider']>

/** Select one payment provider for a generated application. */
export function goPaymentPackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [provider, ...others] = packages.filter((name) => registry.packages[name]?.paymentProvider)
  if (others.length) {
    throw new Error(`Select one Go payment provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  if (
    provider &&
    registry.packages[provider]?.paymentProvider?.kind === 'revenuecat' &&
    packages.includes('@molecule/api-resource-payment-method')
  ) {
    throw new Error('The Go payment-method resource requires Stripe or payment capture.')
  }
  return provider
}

/** Render the selected payment provider and its secret registration. */
export async function goPaymentWiring(
  module: string,
  provider: GoPayment | undefined,
  readTemplate: (name: string) => Promise<string>,
  hasEnvironmentSecrets: boolean,
): Promise<{ imports: string; setup: string; secrets: string; register: string }> {
  if (!provider) return { imports: '', setup: '', secrets: '', register: '' }
  let imports = `\tpaymentbackend "${module}/${provider.path}"\n\t"${module}/core/payments"\n`
  if (!hasEnvironmentSecrets) {
    imports += `\tpaymentsecretsenv "${module}/${provider.secretProviderPath}"\n`
  }
  let setup = (await readTemplate(`payment_${provider.kind}.go`)).replace(
    '{{PAYMENT_WEBHOOK_SECRET_ENV}}',
    JSON.stringify(provider.webhookSecretEnv),
  )
  if (provider.kind === 'capture') {
    imports += `\tpaymentsecrets "${module}/core/secrets"\n`
    setup = setup
      .replace('{{PAYMENT_CAPTURE_ENABLED_ENV}}', JSON.stringify(provider.enabledEnv))
      .replace('{{PAYMENT_CAPTURE_ORIGIN_ENV}}', JSON.stringify(provider.originEnv))
  } else {
    setup = setup.replace('{{PAYMENT_API_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
    if (provider.kind === 'stripe') {
      imports += `\tpaymenthttp "${module}/${provider.httpPath}"\n`
    } else {
      setup = setup
        .replace('{{PAYMENT_WEBHOOK_AUTH_ENV}}', JSON.stringify(provider.webhookAuthEnv))
        .replace('{{PAYMENT_SANDBOX_ENV}}', JSON.stringify(provider.sandboxEnv))
    }
  }
  const registration = (await readTemplate('payment_register.go')).replace(
    '{{PAYMENT_SECRET_DEFINITIONS}}',
    provider.kind === 'capture'
      ? 'paymentsecrets.Definition{Key: paymentSigningEnv, Description: "Signing secret for the local capture provider."}'
      : 'paymentbackend.SecretDefinitions()...',
  )
  return {
    imports,
    setup,
    secrets: hasEnvironmentSecrets ? '' : await readTemplate('payment_secrets.go'),
    register: registration,
  }
}

/** Render the blank credential fields expected by the selected provider. */
export function goPaymentEnvironment(provider?: GoPayment): string[] {
  if (!provider) return []
  if (provider.kind === 'stripe') {
    return [
      '',
      '# Stripe requires its server-side API key and endpoint signing secret.',
      `${provider.apiKeyEnv}=`,
      `${provider.webhookSecretEnv}=`,
    ]
  }
  if (provider.kind === 'revenuecat') {
    return [
      '',
      '# RevenueCat requires a secret API key and at least one webhook credential.',
      `${provider.apiKeyEnv}=`,
      `${provider.webhookAuthEnv}=`,
      `${provider.webhookSecretEnv}=`,
      `${provider.sandboxEnv}=false`,
    ]
  }
  return [
    '',
    '# Payment capture uses an isolated in-memory database and requires a loopback app origin.',
    `${provider.enabledEnv}=false`,
    `${provider.originEnv}=`,
    `${provider.webhookSecretEnv}=`,
  ]
}
