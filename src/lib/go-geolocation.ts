import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Geolocation = NonNullable<GoApiRegistry['packages'][string]['geolocation']>

export function goGeolocationPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.geolocation)
  if (others.length) {
    throw new Error(
      `Select one Go geolocation provider. Use ${CLI_COMMAND} swap to change providers.`,
    )
  }
  return selected
}

export async function goGeolocationWiring(
  module: string,
  provider: Geolocation | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; secrets: string; bond: string; helpers: string }> {
  if (!provider) return { imports: '', setup: '', secrets: '', bond: '', helpers: '' }
  const imports = `\tgeolocationbackend "${module}/${provider.path}"\n\t"${module}/core/geolocation"\n`
  const bond = await readTemplate('geolocation_bond.go')
  if (provider.kind === 'mapbox') {
    return {
      imports: imports + `\tgeolocationsecrets "${module}/${provider.secretProviderPath}"\n`,
      setup: '',
      secrets: await readTemplate('geolocation_mapbox_secrets.go'),
      bond: bond.replace('{{GEOLOCATION_REGISTER}}', 'registerMapbox(ctx, application)'),
      helpers: (await readTemplate('geolocation_mapbox.go')).replace(
        '{{GEOLOCATION_TOKEN_ENV}}',
        JSON.stringify(provider.apiKeyEnv),
      ),
    }
  }
  const httpImports = imports + `\tgeolocationhttp "${module}/${provider.httpPath}"\n`
  if (provider.kind === 'nominatim') {
    return {
      imports: httpImports,
      setup: (await readTemplate('geolocation_nominatim.go'))
        .replace('{{GEOLOCATION_NOMINATIM_URL_ENV}}', JSON.stringify(provider.baseUrlEnv))
        .replace('{{GEOLOCATION_NOMINATIM_USER_AGENT_ENV}}', JSON.stringify(provider.userAgentEnv))
        .replace('{{GEOLOCATION_NOMINATIM_EMAIL_ENV}}', JSON.stringify(provider.emailEnv)),
      secrets: '',
      bond: bond.replace(
        '{{GEOLOCATION_REGISTER}}',
        'geolocation.New(application.Registry()).SetProvider(nominatimProvider)',
      ),
      helpers: '',
    }
  }
  return {
    imports: httpImports,
    setup: (await readTemplate('geolocation_photon.go')).replace(
      '{{GEOLOCATION_PHOTON_URL_ENV}}',
      JSON.stringify(provider.baseUrlEnv),
    ),
    secrets: '',
    bond: bond.replace(
      '{{GEOLOCATION_REGISTER}}',
      'geolocation.New(application.Registry()).SetProvider(photonProvider)',
    ),
    helpers: '',
  }
}

export function goGeolocationEnvironment(provider?: Geolocation): string[] {
  if (!provider) return []
  if (provider.kind === 'nominatim') {
    return [
      '',
      '# Nominatim requires a trusted service URL and an identifying User-Agent.',
      `${provider.baseUrlEnv}=`,
      `${provider.userAgentEnv}=`,
      '# Optional contact address sent to the selected Nominatim service.',
      `${provider.emailEnv}=`,
    ]
  }
  return provider.kind === 'mapbox'
    ? ['', '# Mapbox geolocation requires a server-side access token.', `${provider.apiKeyEnv}=`]
    : ['', '# Photon geolocation requires a trusted service URL.', `${provider.baseUrlEnv}=`]
}
