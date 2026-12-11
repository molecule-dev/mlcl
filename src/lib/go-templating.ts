import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Templating = NonNullable<GoApiRegistry['packages'][string]['templating']>

export function goTemplatingPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.templating)
  if (others.length) {
    throw new Error(`Select one Go template provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export function goDefaultTemplating(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  if (goTemplatingPackage(registry, packages)) return undefined
  const wanted = packages
    .map((name) => registry.packages[name]?.defaultTemplatingProvider)
    .find((name) => name !== undefined)
  if (wanted && registry.packages[wanted]?.templating?.kind !== 'handlebars') {
    throw new Error('The Go templating interface requires an in-process Handlebars default.')
  }
  return wanted
}

export async function goTemplatingWiring(
  module: string,
  provider: Templating | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string }> {
  if (!provider) return { imports: '', setup: '', bond: '' }
  const imports = `\ttemplatebackend "${module}/${provider.path}"\n\t"${module}/core/templating"\n`
  let setup = await template(`templating_${provider.kind}.go`)
  if (provider.kind === 'mjml') {
    setup = setup.replace('{{MJML_MODULE_ENV}}', JSON.stringify(provider.nodeDirEnv))
  }
  return { imports, setup, bond: await template('templating_bond.go') }
}

export function goTemplatingEnvironment(provider?: Templating): string[] {
  if (provider?.kind !== 'mjml') return []
  return [
    '',
    '# Configure the trusted Node project containing the pinned MJML compiler.',
    `${provider.nodeDirEnv}=`,
  ]
}
