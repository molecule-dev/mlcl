/** Select the OAuth providers for a Go API and render their startup wiring. */

import type { GoApiRegistry } from './schema.js'

type GoOAuth = NonNullable<GoApiRegistry['packages'][string]['oauth']>

function providers(registry: GoApiRegistry, packages: string[]): GoOAuth[] {
  return packages.map((name) => registry.packages[name]?.oauth).filter((item) => item !== undefined)
}

/** Replace a specific named bond when multiple OAuth providers are active. */
export function goOAuthSwapSource(
  registry: GoApiRegistry,
  packages: string[],
  next: string,
  replace?: string,
): string | undefined {
  const active = packages.filter((name) => registry.packages[name]?.oauth)
  if (active.length === 0) return undefined
  if (replace !== undefined && !active.includes(replace)) {
    throw new Error(`The active Go OAuth providers are ${active.join(', ')}.`)
  }
  if (replace === undefined && active.length > 1) {
    throw new Error(
      `Use --replace with one of the active Go OAuth providers: ${active.join(', ')}.`,
    )
  }
  const current = replace ?? active[0]
  if (next !== current && active.includes(next)) {
    throw new Error(`${next} is already an active Go OAuth provider.`)
  }
  return current
}

export function goOAuthEnvironment(registry: GoApiRegistry, packages: string[]): string[] {
  const selected = providers(registry, packages)
  return selected.length
    ? [
        '',
        '# OAuth requires the application origin and provider credentials.',
        'APP_ORIGIN=',
        ...selected.flatMap(({ clientIdEnv, clientSecretEnv, appleSigning }) => {
          const keys = [clientIdEnv, clientSecretEnv]
          if (appleSigning) {
            keys.push(appleSigning.teamIdEnv, appleSigning.keyIdEnv, appleSigning.privateKeyEnv)
          }
          return keys.map((key) => `${key}=`)
        }),
      ]
    : []
}

export async function goOAuthWiring(
  registry: GoApiRegistry,
  packages: string[],
  template: (file: string) => Promise<string>,
): Promise<{ imports: string; coreImport: string; setup: string; helpers: string }> {
  const selected = providers(registry, packages)
  if (selected.length === 0) return { imports: '', coreImport: '', setup: '', helpers: '' }
  const providerTemplate = await template('oauth_provider.go')
  const appleTemplate = selected.some(({ appleSigning }) => appleSigning)
    ? await template('oauth_apple.go')
    : ''
  const imports = selected.map(({ name, path }) => `\toauth${name} "${registry.module}/${path}"\n`)
  const entries = selected.map(({ name, clientIdEnv, clientSecretEnv, appleSigning }) => {
    const source = appleSigning
      ? appleTemplate
          .replaceAll('{{TEAM_ID_ENV}}', appleSigning.teamIdEnv)
          .replaceAll('{{KEY_ID_ENV}}', appleSigning.keyIdEnv)
          .replaceAll('{{PRIVATE_KEY_ENV}}', appleSigning.privateKeyEnv)
      : providerTemplate
    return source
      .replaceAll('{{NAME}}', name)
      .replaceAll('{{CLIENT_ID_ENV}}', clientIdEnv)
      .replaceAll('{{CLIENT_SECRET_ENV}}', clientSecretEnv)
  })
  const helpers = (await template('oauth.go')).replace('{{PROVIDERS}}\n', entries.join(''))
  return {
    imports: imports.join(''),
    coreImport: `\t"${registry.module}/core/oauth"\n`,
    setup: '\tif err := configureOAuth(&config, setting); err != nil {\n\t\treturn nil, err\n\t}\n',
    helpers,
  }
}
