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
  if (provider.kind === 'mixpanel') {
    const helpers = (await readTemplate('analytics_mixpanel.go'))
      .replace('{{MIXPANEL_TOKEN_ENV}}', JSON.stringify(provider.tokenEnv))
      .replace('{{MIXPANEL_HOST_ENV}}', JSON.stringify(provider.hostEnv))
      .replace('{{MIXPANEL_GROUP_TYPE_ENV}}', JSON.stringify(provider.groupTypeEnv))
      .replace('{{MIXPANEL_DEFAULT_HOST}}', JSON.stringify(provider.defaultHost))
      .replace(
        '{{MIXPANEL_CLOUD_ORIGINS}}',
        provider.cloudOrigins.map((origin) => JSON.stringify(origin)).join(', '),
      )
    return {
      imports,
      setup:
        '\tanalyticsProvider, err := openMixpanelAnalytics(setting)\n' +
        '\tif err != nil {\n\t\treturn nil, err\n\t}\n',
      bond: bond.replace(
        '{{ANALYTICS_REGISTER}}',
        'analytics.SetProvider(application.Registry(), analyticsProvider)',
      ),
      helpers,
    }
  }
  const managed = await readTemplate('analytics_batched_shutdown.go')
  if (provider.kind === 'posthog') {
    const helpers = (await readTemplate('analytics_posthog.go'))
      .replace('{{POSTHOG_API_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
      .replace('{{POSTHOG_HOST_ENV}}', JSON.stringify(provider.hostEnv))
      .replace('{{POSTHOG_GROUP_TYPE_ENV}}', JSON.stringify(provider.groupTypeEnv))
      .replace('{{POSTHOG_DEFAULT_HOST}}', JSON.stringify(provider.defaultHost))
      .replace(
        '{{POSTHOG_CLOUD_ORIGINS}}',
        provider.cloudOrigins.map((origin) => JSON.stringify(origin)).join(', '),
      )
    return {
      imports,
      setup: '',
      bond: bond.replace(
        '{{ANALYTICS_REGISTER}}',
        managed
          .replace('{{OPEN_ANALYTICS_PROVIDER}}', 'openPostHogAnalytics(setting)')
          .replace('{{ANALYTICS_SHUTDOWN_ERROR}}', '"could not drain PostHog analytics"')
          .trimEnd(),
      ),
      helpers,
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
      managed
        .replace('{{OPEN_ANALYTICS_PROVIDER}}', 'openAxiomAnalytics(ctx, application)')
        .replace('{{ANALYTICS_SHUTDOWN_ERROR}}', '"could not drain Axiom analytics"')
        .trimEnd(),
    ),
    helpers,
  }
}

export function goAnalyticsEnvironment(provider?: Analytics): string[] {
  if (!provider) return []
  if (provider.kind === 'http') {
    return ['', '# HTTP analytics requires an explicit first-party sink.', `${provider.urlEnv}=`]
  }
  if (provider.kind === 'mixpanel') {
    return [
      '',
      '# Mixpanel analytics sends events when a project token is configured.',
      `${provider.tokenEnv}=`,
      `${provider.hostEnv}=`,
      `${provider.groupTypeEnv}=`,
    ]
  }
  if (provider.kind === 'posthog') {
    return [
      '',
      '# PostHog sends events when a project API key is configured.',
      `${provider.apiKeyEnv}=`,
      `${provider.hostEnv}=`,
      `${provider.groupTypeEnv}=`,
    ]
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
