import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Analytics = NonNullable<GoApiRegistry['packages'][string]['analytics']>

export function goAnalyticsPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.analytics)
  if (others.length) {
    throw new Error(
      `Select one Go analytics provider. Use ${CLI_COMMAND} swap to change providers.`,
    )
  }
  return selected
}

export async function goAnalyticsWiring(
  module: string,
  provider: Analytics | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string; helpers: string }> {
  if (!provider) return { imports: '', setup: '', bond: '', helpers: '' }
  let imports =
    `\tanalyticsbackend "${module}/${provider.path}"\n` +
    `\tanalyticshttpclient "${module}/${provider.httpPath}"\n` +
    `\t"${module}/core/analytics"\n`
  const bond = await readTemplate('analytics_bond.go')
  if (provider.kind === 'http') {
    return {
      imports,
      setup: (await readTemplate('analytics_http.go')).replace(
        '{{ANALYTICS_URL_ENV}}',
        JSON.stringify(provider.urlEnv),
      ),
      bond: bond.replace(
        '{{ANALYTICS_REGISTER}}',
        'analytics.SetProvider(application.Registry(), analyticsProvider)',
      ),
      helpers: '',
    }
  }
  imports +=
    `\tanalyticsenv "${module}/${provider.secretProviderPath}"\n` + `\t"${module}/core/secrets"\n`
  const helpers = (await readTemplate('analytics_axiom.go'))
    .replace('{{AXIOM_TOKEN_ENV}}', JSON.stringify(provider.tokenEnv))
    .replace('{{AXIOM_DATASET_ENV}}', JSON.stringify(provider.datasetEnv))
    .replace('{{AXIOM_ORG_ENV}}', JSON.stringify(provider.organizationEnv))
    .replace('{{AXIOM_EDGE_ENV}}', JSON.stringify(provider.edgeUrlEnv))
  return {
    imports,
    setup: await readTemplate('analytics_axiom_secrets.go'),
    bond: bond.replace(
      '{{ANALYTICS_REGISTER}}',
      (await readTemplate('analytics_axiom_shutdown.go')).trimEnd(),
    ),
    helpers,
  }
}

export function goAnalyticsEnvironment(provider?: Analytics): string[] {
  if (!provider) return []
  if (provider.kind === 'http') {
    return ['', '# HTTP analytics requires an explicit first-party sink.', `${provider.urlEnv}=`]
  }
  return [
    '',
    '# Axiom analytics is disabled until both its token and dataset are set.',
    `${provider.tokenEnv}=`,
    `${provider.datasetEnv}=`,
    `${provider.organizationEnv}=`,
    `${provider.edgeUrlEnv}=`,
  ]
}
