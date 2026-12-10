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
): Promise<{ imports: string; setup: string; managed: boolean }> {
  if (!provider) return { imports: '', setup: '', managed: false }
  const binding = `\ttranslationbackend "${module}/${provider.path}"\n`
  if (provider.kind === 'bergamot') {
    const setup = (await template('translation_bergamot.go'))
      .replace('{{BERGAMOT_CACHE_DIR_ENV}}', JSON.stringify(provider.cacheDirEnv))
      .replace('{{BERGAMOT_WASM_PATH_ENV}}', JSON.stringify(provider.wasmPathEnv))
      .replace('{{BERGAMOT_GLUE_PATH_ENV}}', JSON.stringify(provider.gluePathEnv))
    return { imports: binding, setup, managed: true }
  }
  if (provider.kind === 'amazon') {
    const setup = (await template('translation_amazon.go')).replace(
      '{{TRANSLATION_REGION_ENV}}',
      JSON.stringify(provider.regionEnv),
    )
    const sdk =
      '\ttranslationawsconfig "github.com/aws/aws-sdk-go-v2/config"\n' +
      '\ttranslationawssdk "github.com/aws/aws-sdk-go-v2/service/translate"\n'
    return { imports: sdk + binding, setup, managed: false }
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
    return { imports: binding, setup, managed: false }
  }
  const setup = (await template('translation_molecule.go')).replace(
    '{{TRANSLATION_KEY_ENV}}',
    JSON.stringify(provider.apiKeyEnv),
  )
  return { imports: binding, setup, managed: false }
}

export function goTranslationEnvironment(provider?: Translation): string[] {
  if (!provider) return []
  if (provider.kind === 'bergamot') {
    return [
      '',
      '# Bergamot downloads checksum-verified Firefox models to its local cache.',
      `${provider.cacheDirEnv}=`,
      `${provider.wasmPathEnv}=`,
      `${provider.gluePathEnv}=`,
    ]
  }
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
