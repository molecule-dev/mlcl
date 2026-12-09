import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Translation = NonNullable<GoApiRegistry['packages'][string]['translation']>

export function goTranslationPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.translation)
  if (others.length) {
    throw new Error(
      `Select one Go translation provider. Use ${CLI_COMMAND} swap to change providers.`,
    )
  }
  return selected
}

export async function goTranslationWiring(
  module: string,
  provider: Translation | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  if (!provider) return { imports: '', setup: '' }
  const setup = (await template('translation_molecule.go')).replace(
    '{{TRANSLATION_KEY_ENV}}',
    JSON.stringify(provider.apiKeyEnv),
  )
  return { imports: `\ttranslationbackend "${module}/${provider.path}"\n`, setup }
}

export function goTranslationEnvironment(provider?: Translation): string[] {
  if (!provider) return []
  return [
    '',
    '# Hosted translation requires a server-side Molecule project key.',
    `${provider.apiKeyEnv}=`,
  ]
}
