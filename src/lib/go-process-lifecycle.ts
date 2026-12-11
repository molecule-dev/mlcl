import type { GoApiRegistry } from './schema.js'

type Lifecycle = NonNullable<GoApiRegistry['packages'][string]['processLifecycle']>
type ReadTemplate = (name: string) => Promise<string>

export function goProcessLifecyclePackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.processLifecycle)
  if (others.length) throw new Error('Select one Go process lifecycle provider.')
  return selected
}

export function goDefaultProcessLifecycle(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  if (goProcessLifecyclePackage(registry, packages)) return undefined
  const selected = packages
    .map((name) => registry.packages[name]?.defaultProcessLifecycleProvider)
    .find((name) => name !== undefined)
  if (!selected) return undefined
  if (registry.packages[selected]?.processLifecycle?.kind !== 'nethttp') {
    throw new Error('The Go process lifecycle interface requires its net/http provider.')
  }
  return selected
}

export async function goProcessLifecycleWiring(
  module: string,
  provider: Lifecycle | undefined,
  readTemplate: ReadTemplate,
): Promise<{ imports: string; bond: string; helpers: string }> {
  if (!provider) return { imports: '', bond: '', helpers: '' }
  return {
    imports:
      `\tlifecyclebackend "${module}/${provider.path}"\n` +
      `\t"${module}/core/processlifecycle"\n` +
      `\t"${module}/infrastructure/bond"\n`,
    bond: await readTemplate('process_lifecycle_bond.go'),
    helpers: '\n' + (await readTemplate('process_lifecycle.go')),
  }
}

export async function goMainSource(
  readTemplate: ReadTemplate,
  lifecycle: boolean,
): Promise<string> {
  const serving = await readTemplate(lifecycle ? 'main_lifecycle_http.go' : 'main_http.go')
  return (await readTemplate('main.go')).replace('{{SERVE_HTTP}}\n', () => serving)
}

/** Replace the old stock serving block without touching surrounding application code. */
export async function enableGoProcessLifecycle(
  source: string,
  readTemplate: ReadTemplate,
): Promise<string | undefined> {
  if (/^\s*return\s+serveScaffoldHTTP\s*\(/m.test(source)) return undefined

  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  const plain = (await readTemplate('main_http.go')).replaceAll('\n', newline)
  const index = source.indexOf(plain)
  if (index === -1 || source.indexOf(plain, index + plain.length) !== -1) {
    throw new Error(
      'This Go main.go has a custom server. Integrate serveScaffoldHTTP as shown in docs/GO-BACKEND.md before enabling process lifecycle.',
    )
  }
  const serving = (await readTemplate('main_lifecycle_http.go')).replaceAll('\n', newline)
  return source.slice(0, index) + serving + source.slice(index + plain.length)
}
