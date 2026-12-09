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
  const binding = `\ttranslationbackend "${module}/${provider.path}"\n`
  if (provider.kind === 'amazon') {
    const setup = (await template('translation_amazon.go')).replace(
      '{{TRANSLATION_REGION_ENV}}',
      JSON.stringify(provider.regionEnv),
    )
    const sdk =
      '\ttranslationawsconfig "github.com/aws/aws-sdk-go-v2/config"\n' +
      '\ttranslationawssdk "github.com/aws/aws-sdk-go-v2/service/translate"\n'
    return { imports: sdk + binding, setup }
  }
  if (provider.kind === 'cloud') {
    const freeEndpoint = provider.freeTier
      ? `\tif strings.HasSuffix(translationKey, ${JSON.stringify(provider.freeTier.keySuffix)}) {\n` +
        `\t\ttranslationEndpoint = ${JSON.stringify(provider.freeTier.endpoint)}\n\t}\n`
      : ''
    const setup = (await template('translation_cloud.go'))
      .replace('{{TRANSLATION_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
      .replace('{{TRANSLATION_ENDPOINT}}', JSON.stringify(provider.endpoint))
      .replace('{{TRANSLATION_FREE_ENDPOINT}}\n', freeEndpoint)
    return { imports: binding, setup }
  }
  const setup = (await template('translation_molecule.go')).replace(
    '{{TRANSLATION_KEY_ENV}}',
    JSON.stringify(provider.apiKeyEnv),
  )
  return { imports: binding, setup }
}

export function goTranslationEnvironment(provider?: Translation): string[] {
  if (!provider) return []
  if (provider.kind === 'amazon') {
    return [
      '',
      '# The AWS SDK uses its default credential chain. Use a deployment role with scoped access.',
      `${provider.regionEnv}=`,
    ]
  }
  return [
    '',
    provider.kind === 'molecule'
      ? '# Hosted translation requires a server-side Molecule project key.'
      : '# Configure the selected translation service with a server-side API key.',
    `${provider.apiKeyEnv}=`,
  ]
}
