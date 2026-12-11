import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

export const goDefaultPassword = '@molecule/api-password-bcrypt'

export function goPasswordPackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.passwordHash)
  if (others.length) {
    throw new Error(`Select one Go password provider. Use ${CLI_COMMAND} swap to enable scrypt.`)
  }
  return selected
}

export function goPasswordWiring(
  registry: GoApiRegistry,
  packages: string[],
): { imports: string; config: string } {
  const selected = goPasswordPackage(registry, packages)
  const kind = selected && registry.packages[selected]?.passwordHash
  if (!kind) return { imports: '', config: '' }
  return {
    imports: `\tpasswordbackend "${registry.module}/bonds/password/${kind}"\n`,
    config: '\t\tPasswords: passwordbackend.Provider{},\n',
  }
}
