import type { GoApiRegistry } from './schema.js'

type VideoGeneration = NonNullable<GoApiRegistry['packages'][string]['videoGeneration']>

export function goVideoGenerationProvider(
  registry: GoApiRegistry,
  packages: string[],
): VideoGeneration | undefined {
  const providers = packages.flatMap((name) => {
    const provider = registry.packages[name]?.videoGeneration
    return provider ? [provider] : []
  })
  if (providers.length > 1) throw new Error('Select one Go video generation provider.')
  return providers[0]
}

export async function goVideoGenerationWiring(
  module: string,
  provider: VideoGeneration | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  if (!provider) return { imports: '', setup: '' }
  const imports = `\tvideobackend "${module}/${provider.path}"\n`
  const setup = (await template('video_generation_minimax.go')).replace(
    '{{VIDEO_GENERATION_KEY_ENV}}',
    JSON.stringify(provider.apiKeyEnv),
  )
  return { imports, setup }
}

export function goVideoGenerationEnvironment(provider?: VideoGeneration): string[] {
  return provider
    ? ['', '# Video generation requires a server-side MiniMax API key.', `${provider.apiKeyEnv}=`]
    : []
}
