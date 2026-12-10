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
): Promise<{ imports: string; setup: string; managed: boolean }> {
  if (!provider) return { imports: '', setup: '', managed: false }
  const imports = `\tspeechbackend "${module}/${provider.path}"\n`
  if (provider.kind === 'whistle') {
    const setup = (await template('speech_whistle.go'))
      .replace('{{WHISTLE_NODE_DIR_ENV}}', JSON.stringify(provider.nodeDirEnv))
      .replace('{{WHISTLE_ENGINE_PATH_ENV}}', JSON.stringify(provider.enginePathEnv))
      .replace('{{WHISTLE_WASM_PATH_ENV}}', JSON.stringify(provider.wasmPathEnv))
      .replace('{{WHISTLE_WEIGHTS_PATH_ENV}}', JSON.stringify(provider.weightsPathEnv))
    return { imports, setup, managed: true }
  }
  const endpoint =
    provider.kind === 'molecule'
      ? 'ServicesURL: speechbackend.DefaultServicesURL,'
      : 'BaseURL: "https://api.openai.com",'
  const setup = (await template('speech.go'))
    .replace('{{SPEECH_KEY_ENV}}', JSON.stringify(provider.apiKeyEnv))
    .replace('{{SPEECH_ENDPOINT}}', endpoint)
  return { imports, setup, managed: false }
}

export function goSpeechEnvironment(provider?: Speech): string[] {
  if (!provider) return []
  if (provider.kind === 'whistle') {
    return [
      '',
      '# Whistle requires a local Node package installation and three trusted engine files.',
      `${provider.nodeDirEnv}=`,
      `${provider.enginePathEnv}=`,
      `${provider.wasmPathEnv}=`,
      `${provider.weightsPathEnv}=`,
    ]
  }
  const name = provider.kind === 'molecule' ? 'Molecule project' : 'OpenAI API'
  return ['', `# Speech requires a server-side ${name} key.`, `${provider.apiKeyEnv}=`]
}
