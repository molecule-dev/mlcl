import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type WebSearch = NonNullable<GoApiRegistry['packages'][string]['webSearch']>

export function goWebSearchPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.webSearch)
  if (others.length) {
    throw new Error(
      `Select one Go web search provider. Use ${CLI_COMMAND} swap to change providers.`,
    )
  }
  return selected
}

export async function goWebSearchWiring(
  module: string,
  webSearch: WebSearch | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string }> {
  if (!webSearch) return { imports: '', setup: '', bond: '' }
  const core = `\t"${module}/core/websearch"\n`
  const secrets = webSearch.kind === 'molecule' ? `\t"${module}/core/secrets"\n` : ''
  const imports = `\twebsearchbackend "${module}/${webSearch.path}"\n${secrets}${core}`
  const credentials = (await readTemplate('web_search_credentials.go')).replace(
    '{{WEB_SEARCH_KEY_ENV}}',
    JSON.stringify(webSearch.apiKeyEnv),
  )
  const setup = credentials + (await readTemplate(`web_search_${webSearch.kind}.go`))
  const bond = await readTemplate('web_search_bond.go')
  return { imports, setup, bond }
}

export function goWebSearchEnvironment(webSearch?: WebSearch): string[] {
  if (!webSearch) return []
  const provider = webSearch.kind === 'brave' ? 'Brave Search' : 'hosted Molecule web search'
  return ['', `# ${provider} requires a server-side key.`, `${webSearch.apiKeyEnv}=`]
}
