import type { GoApiRegistry } from './schema.js'

type CodeSandbox = NonNullable<GoApiRegistry['packages'][string]['codeSandbox']>

const environment = {
  docker: ['CODE_SANDBOX_DOCKER_SCOPE', 'DOCKER_SOCKET_PATH', 'CODE_SANDBOX_DOCKER_IMAGE'],
  e2b: ['E2B_SCOPE', 'E2B_API_KEY', 'E2B_TEMPLATE_ID', 'E2B_ALLOW_OUT'],
  flyio: [
    'FLY_API_TOKEN',
    'FLY_ORG_SLUG',
    'FLY_SANDBOX_APP_PREFIX',
    'FLY_SANDBOX_REGION',
    'FLY_SANDBOX_IMAGE',
  ],
  sprites: ['SPRITE_TOKEN', 'SPRITES_NAME_PREFIX'],
} as const

export function goCodeSandboxPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.codeSandbox)
  if (others.length) throw new Error('Select one Go code sandbox provider.')
  return selected
}

export async function goCodeSandboxWiring(
  module: string,
  provider: CodeSandbox | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string }> {
  if (!provider) return { imports: '', setup: '', bond: '' }
  const imports = `\tcodebackend "${module}/${provider.path}"\n\t"${module}/core/codesandbox"\n`
  const setup = await template(`code_sandbox_${provider.kind}.go`)
  return { imports, setup, bond: await template('code_sandbox_bond.go') }
}

export function goCodeSandboxEnvironment(provider?: CodeSandbox): string[] {
  if (!provider) return []
  return [
    '',
    '# Configure the selected server-side code sandbox provider.',
    ...environment[provider.kind].map((name) => `${name}=`),
  ]
}
