/** Select a Go payment provider and render its application-scoped binding. */

import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type GoPayment = NonNullable<GoApiRegistry['packages'][string]['paymentProvider']>

/** Payment methods and the Stripe webhook route share one active provider. */
export function goPaymentPackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [provider, ...others] = packages.filter((name) => registry.packages[name]?.paymentProvider)
  if (others.length) {
    throw new Error(`Select one Go payment provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return provider
}

/** Render the selected Stripe-compatible payment provider and its secret registration. */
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
  if (provider.kind === 'stripe') {
    imports += `\tpaymenthttp "${module}/${provider.httpPath}"\n`
    setup = setup.replace('{{PAYMENT_API_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
  } else {
    imports += `\tpaymentsecrets "${module}/core/secrets"\n`
    setup = setup
      .replace('{{PAYMENT_CAPTURE_ENABLED_ENV}}', JSON.stringify(provider.enabledEnv))
      .replace('{{PAYMENT_CAPTURE_ORIGIN_ENV}}', JSON.stringify(provider.originEnv))
  }
  const registration = (await readTemplate('payment_register.go')).replace(
    '{{PAYMENT_SECRET_DEFINITIONS}}',
    provider.kind === 'stripe'
      ? 'paymentbackend.SecretDefinitions()...'
      : 'paymentsecrets.Definition{Key: paymentSigningEnv, Description: "Signing secret for the local capture provider."}',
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
  return [
    '',
    '# Payment capture uses an isolated in-memory database and requires a loopback app origin.',
    `${provider.enabledEnv}=false`,
    `${provider.originEnv}=`,
    `${provider.webhookSecretEnv}=`,
  ]
}
