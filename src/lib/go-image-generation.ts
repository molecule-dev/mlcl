import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type ImageGeneration = NonNullable<GoApiRegistry['packages'][string]['imageGeneration']>

export function goImageGenerationPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.imageGeneration)
  if (others.length) {
    throw new Error(
      `Select one Go image-generation provider. Use ${CLI_COMMAND} swap to change providers.`,
    )
  }
  return selected
}

export async function goImageGenerationWiring(
  module: string,
  provider: ImageGeneration | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  if (!provider) return { imports: '', setup: '' }
  const setup =
    provider.kind === 'molecule'
      ? (await readTemplate('image_generation_molecule.go'))
          .replace('{{IMAGE_GENERATION_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
          .replace('{{IMAGE_GENERATION_SERVICES_URL}}', JSON.stringify(provider.servicesURL))
      : (await readTemplate('image_generation_native.go'))
          .replace('{{IMAGE_GENERATION_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
          .replace('{{IMAGE_GENERATION_BASE_URL}}', JSON.stringify(provider.baseURL))

  return { imports: `\timagegenerationbackend "${module}/${provider.path}"\n`, setup }
}

export function goImageGenerationEnvironment(provider?: ImageGeneration): string[] {
  if (!provider) return []
  return [
    '',
    provider.kind === 'molecule'
      ? '# Hosted image generation requires a server-side Molecule project key.'
      : '# The selected image-generation provider requires a server-side API key.',
    `${provider.apiKeyEnv}=`,
  ]
}
