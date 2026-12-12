import type { GoApiRegistry } from './schema.js'

type ModelHosting = NonNullable<GoApiRegistry['packages'][string]['modelHosting']>

const settings = {
  docker: {
    Scope: 'MODEL_HOST_DOCKER_SCOPE',
    SocketPath: 'DOCKER_SOCKET',
    PublicHost: 'MODEL_HOST_PUBLIC_HOST',
  },
  'cloud-run': {
    Project: 'GOOGLE_CLOUD_PROJECT',
    ServiceAccountJSON: 'GOOGLE_SERVICE_ACCOUNT_JSON',
  },
  koyeb: { APIToken: 'KOYEB_API_TOKEN' },
  modal: {
    TokenID: 'MODAL_TOKEN_ID',
    TokenSecret: 'MODAL_TOKEN_SECRET',
    Workspace: 'MODAL_WORKSPACE',
    ProxyTokenID: 'MODAL_PROXY_TOKEN_ID',
    ProxyTokenSecret: 'MODAL_PROXY_TOKEN_SECRET',
  },
  runpod: { APIKey: 'RUNPOD_API_KEY' },
} as const

export function goModelHostingPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.modelHosting)
  if (others.length) throw new Error('Select one Go model hosting provider.')
  return selected
}

export async function goModelHostingWiring(
  module: string,
  provider: ModelHosting | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string }> {
  if (!provider) return { imports: '', setup: '', bond: '' }
  const imports = `\tmodelbackend "${module}/${provider.path}"\n\t"${module}/core/modelhosting"\n`
  const configuration = Object.entries(settings[provider.kind])
    .map(([field, variable]) => `\t\t${field}: setting(${JSON.stringify(variable)}),`)
    .join('\n')
  const setup = (await template('model_hosting.go'))
    .replace('{{MODEL_HOSTING_CONFIG}}', () => configuration)
    .replace(
      '{{MODEL_HOSTING_SETTINGS}}',
      JSON.stringify(Object.values(settings[provider.kind]).join(', ')),
    )
  return { imports, setup, bond: await template('model_hosting_bond.go') }
}

export function goModelHostingEnvironment(provider?: ModelHosting): string[] {
  if (!provider) return []
  return [
    '',
    '# Configure the selected server-side model hosting provider.',
    ...Object.values(settings[provider.kind]).map((variable) => `${variable}=`),
  ]
}
