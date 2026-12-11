import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Chat = NonNullable<GoApiRegistry['packages'][string]['chat']>

function selectedChats(registry: GoApiRegistry, packages: string[]): Chat[] {
  return packages.map((name) => registry.packages[name]?.chat).filter((chat) => chat !== undefined)
}

export function goChatSwapSource(
  registry: GoApiRegistry,
  packages: string[],
  explicit?: string,
): string | undefined {
  const active = packages.filter((name) => registry.packages[name]?.chat)
  if (explicit) {
    if (!active.includes(explicit))
      throw new Error(`The selected Go chat packages do not include ${explicit}.`)
    return explicit
  }
  if (active.length > 1) {
    throw new Error(
      `Several Go chat providers are selected. Use ${CLI_COMMAND} swap with --replace.`,
    )
  }
  return active[0]
}

export async function goChatWiring(
  registry: GoApiRegistry,
  packages: string[],
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  const providers = selectedChats(registry, packages)
  if (!providers.length) return { imports: '', setup: '' }
  const backends = [...new Set(providers.map(({ kind }) => kind))]
  const imports = backends.map((kind) => {
    const path = kind === 'compatible' ? 'opencompat' : kind
    return `\tchat${kind} "${registry.module}/bonds/ai/${path}"\n`
  })
  const installations = await Promise.all(
    providers.map(async (provider) => {
      if (provider.kind === 'compatible') {
        return (await template('chat_compatible.go')).replaceAll('{{CHAT_NAME}}', provider.profile)
      }
      return (await template('chat_native.go'))
        .replaceAll('{{CHAT_NAME}}', provider.kind)
        .replaceAll('{{CHAT_KEY_ENV}}', provider.apiKeyEnv)
        .replaceAll('{{CHAT_BASE_ENV}}', provider.baseUrlEnv)
        .replaceAll('{{CHAT_MODEL_ENV}}', provider.modelEnv)
    }),
  )
  return {
    imports: `\tchatcore "${registry.module}/core/ai"\n${imports.join('')}`,
    setup:
      '\tconfig.ChatProviders = make(map[string]chatcore.Provider)\n' +
      installations.join('') +
      (await template('chat_default.go')),
  }
}

export function goChatEnvironment(registry: GoApiRegistry, packages: string[]): string[] {
  const providers = selectedChats(registry, packages)
  if (!providers.length) return []
  const settings = providers.flatMap((provider) =>
    provider.kind === 'compatible'
      ? provider.settings
      : [provider.apiKeyEnv, provider.baseUrlEnv, provider.modelEnv],
  )
  return [
    '',
    '# Choose a named default for application calls that omit a chat provider.',
    'AI_CHAT_DEFAULT_PROVIDER=',
    ...[...new Set(settings)].map((name) => `${name}=`),
  ]
}
