import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type ErrorTracking = NonNullable<GoApiRegistry['packages'][string]['errorTracking']>

export function goErrorTrackingPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.errorTracking)
  if (others.length) {
    throw new Error(
      `Select one Go error-tracking provider. Use ${CLI_COMMAND} swap to change providers.`,
    )
  }
  return selected
}

export async function goErrorTrackingWiring(
  module: string,
  provider: ErrorTracking | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; helpers: string; managed: boolean }> {
  if (!provider) return { imports: '', setup: '', helpers: '', managed: false }
  const imports = `\terrortrackingbackend "${module}/${provider.path}"\n`
  const setup = await readTemplate(`error_tracking_${provider.kind}.go`)
  if (provider.kind === 'console') return { imports, setup, helpers: '', managed: false }

  const configuredSetup = setup
    .replace('{{SENTRY_DSN_ENV}}', JSON.stringify(provider.dsnEnv))
    .replace('{{SENTRY_ENVIRONMENT_ENV}}', JSON.stringify(provider.environmentEnv))
    .replace('{{SENTRY_TRACES_SAMPLE_RATE_ENV}}', JSON.stringify(provider.tracesSampleRateEnv))
  return {
    imports,
    setup: configuredSetup,
    helpers: '\n' + (await readTemplate('error_tracking_sentry_settings.go')),
    managed: true,
  }
}

export function goErrorTrackingEnvironment(provider?: ErrorTracking): string[] {
  if (provider?.kind !== 'sentry') return []
  return [
    '',
    '# Sentry requires a canonical HTTPS project DSN. Trace sampling defaults to disabled.',
    `${provider.dsnEnv}=`,
    `${provider.environmentEnv}=`,
    `${provider.tracesSampleRateEnv}=`,
  ]
}
