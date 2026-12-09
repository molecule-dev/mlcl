import type { GoApiRegistry } from './schema.js'

type Summarization = NonNullable<GoApiRegistry['packages'][string]['summarization']>

export function goSummarizationProvider(
  registry: GoApiRegistry,
  packages: string[],
): Summarization | undefined {
  const providers = packages.flatMap((name) => {
    const provider = registry.packages[name]?.summarization
    return provider ? [provider] : []
  })
  if (providers.length > 1) throw new Error('Select one Go summarization provider.')
  return providers[0]
}

export async function goSummarizationWiring(
  module: string,
  provider: Summarization | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  if (!provider) return { imports: '', setup: '' }
  const imports = `\tsummarizationbackend "${module}/${provider.path}"\n`
  const setup = (await template('summarization_molecule.go')).replace(
    '{{SUMMARIZATION_KEY_ENV}}',
    JSON.stringify(provider.apiKeyEnv),
  )
  return { imports, setup }
}

export function goSummarizationEnvironment(provider?: Summarization): string[] {
  return provider
    ? [
        '',
        '# Hosted summarization requires a server-side Molecule project key.',
        `${provider.apiKeyEnv}=`,
      ]
    : []
}
