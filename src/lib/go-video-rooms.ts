import type { GoApiRegistry } from './schema.js'

type VideoRooms = NonNullable<GoApiRegistry['packages'][string]['videoRooms']>

export function goVideoRoomsPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const providers = packages.filter((name) => registry.packages[name]?.videoRooms)
  if (providers.length > 1) throw new Error('Select one Go video room provider.')
  return providers[0]
}

export async function goVideoRoomsWiring(
  module: string,
  provider: VideoRooms | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  if (!provider) return { imports: '', setup: '' }
  const imports = `\troombackend "${module}/${provider.path}"\n`
  let setup = (await template(`video_rooms_${provider.kind}.go`)).replaceAll(
    '{{ROOM_API_KEY_ENV}}',
    JSON.stringify(provider.apiKeyEnv),
  )
  if (provider.kind === 'livekit') {
    setup = setup
      .replaceAll('{{ROOM_URL_ENV}}', JSON.stringify(provider.urlEnv))
      .replaceAll('{{ROOM_API_SECRET_ENV}}', JSON.stringify(provider.apiSecretEnv))
  }
  return { imports, setup }
}

export function goVideoRoomsEnvironment(provider?: VideoRooms): string[] {
  if (!provider) return []
  if (provider.kind === 'daily') {
    return ['', '# Use a server-side Daily API key.', `${provider.apiKeyEnv}=`]
  }
  return [
    '',
    '# Set the LiveKit server URL and the credentials issued specifically for that server.',
    `${provider.urlEnv}=`,
    `${provider.apiKeyEnv}=`,
    `${provider.apiSecretEnv}=`,
  ]
}
