import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type WebContent = NonNullable<GoApiRegistry['packages'][string]['webContent']>

export function goWebContentPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.webContent)
  if (others.length) {
    throw new Error(
      `Select one Go web content provider. Use ${CLI_COMMAND} swap to change providers.`,
    )
  }
  return selected
}

export async function goWebContentWiring(
  module: string,
  content: WebContent | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string }> {
  if (!content) return { imports: '', setup: '', bond: '' }
  const imports = `\twebcontentbackend "${module}/${content.path}"\n\t"${module}/core/webcontent"\n`
  let setup = await readTemplate(`web_content_${content.kind}.go`)
  let definitions = ''
  if (content.kind === 'molecule') {
    setup = setup
      .replace('{{WEB_CONTENT_KEY_ENV}}', JSON.stringify(content.apiKeyEnv))
      .replace('{{WEB_CONTENT_URL_ENV}}', JSON.stringify(content.servicesUrlEnv))
    definitions = await readTemplate('web_content_secret.go')
  }
  const bond = (await readTemplate('web_content_bond.go')).replace(
    '{{WEB_CONTENT_DEFINITIONS}}\n',
    definitions,
  )
  return { imports, setup, bond }
}

export function goWebContentEnvironment(content?: WebContent): string[] {
  if (content?.kind !== 'molecule') return []
  return [
    '',
    '# Hosted web content requires a Molecule project key with broker or broker:web-content scope.',
    `${content.apiKeyEnv}=`,
    `${content.servicesUrlEnv}=`,
  ]
}
