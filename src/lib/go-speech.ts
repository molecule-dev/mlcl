import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type Speech = NonNullable<GoApiRegistry['packages'][string]['speech']>

export function goSpeechPackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.speech)
  if (others.length) {
    throw new Error(`Select one Go speech provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export async function goSpeechWiring(
  module: string,
  provider: Speech | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  if (!provider) return { imports: '', setup: '' }
  const imports = `\tspeechbackend "${module}/${provider.path}"\n`
  const endpoint =
    provider.kind === 'molecule'
      ? 'ServicesURL: speechbackend.DefaultServicesURL,'
      : 'BaseURL: "https://api.openai.com",'
  const setup = (await template('speech.go'))
    .replace('{{SPEECH_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
    .replace('{{SPEECH_ENDPOINT}}', endpoint)
  return { imports, setup }
}

export function goSpeechEnvironment(provider?: Speech): string[] {
  if (!provider) return []
  const name = provider.kind === 'molecule' ? 'Molecule project' : 'OpenAI API'
  return ['', `# Speech requires a server-side ${name} key.`, `${provider.apiKeyEnv}=`]
}
