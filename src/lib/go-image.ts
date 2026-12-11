import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Image = NonNullable<GoApiRegistry['packages'][string]['image']>

export function goImagePackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.image)
  if (others.length) {
    throw new Error(`Select one Go image provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export async function goImageWiring(
  module: string,
  provider: Image | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string }> {
  if (!provider) return { imports: '', setup: '', bond: '' }
  const imports = `\timagebackend "${module}/${provider.path}"\n\t"${module}/core/image"\n`
  let setup = await template(`image_${provider.kind}.go`)
  let definitions = ''
  if (provider.kind === 'molecule') {
    setup = setup
      .replace('{{IMAGE_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
      .replace('{{IMAGE_SERVICES_URL_ENV}}', JSON.stringify(provider.servicesUrlEnv))
    definitions = await template('image_secret.go')
  } else if (provider.kind === 'sharp') {
    setup = setup
      .replace('{{IMAGE_MAGICK_ENV}}', JSON.stringify(provider.imageMagickEnv))
      .replace('{{IMAGE_FFMPEG_ENV}}', JSON.stringify(provider.ffmpegEnv))
      .replace(
        '{{IMAGE_AVIF_CONFIG}}\n',
        provider.avifEncoderEnv
          ? `\t\tAVIFEncoderPath: strings.TrimSpace(setting(${JSON.stringify(provider.avifEncoderEnv)})),\n`
          : '',
      )
  }
  const bond = (await template('image_bond.go')).replace('{{IMAGE_DEFINITIONS}}\n', definitions)
  return { imports, setup, bond }
}

export function goImageEnvironment(provider?: Image): string[] {
  if (provider?.kind === 'molecule') {
    return [
      '',
      '# Hosted image transformations require a Molecule project key with broker or broker:image scope.',
      `${provider.apiKeyEnv}=`,
      `${provider.servicesUrlEnv}=`,
    ]
  }
  if (provider?.kind === 'sharp') {
    return [
      '',
      '# Go Sharp requires ImageMagick 7. FFmpeg supplies fallback AVIF codecs.',
      `${provider.imageMagickEnv}=`,
      `${provider.ffmpegEnv}=`,
      ...(provider.avifEncoderEnv
        ? [
            '# Optional libavif encoder path for metadata-preserving AVIF.',
            `${provider.avifEncoderEnv}=`,
          ]
        : []),
    ]
  }
  return []
}
