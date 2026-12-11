import type { GoApiRegistry } from './schema.js'

/** Keep selected libraries and their public entry points in the scaffold's build. */
export function goLibraryWiring(
  registry: GoApiRegistry,
  packages: string[],
): { imports: string; checks: string } {
  const libraries = packages
    .map((name) => registry.packages[name]?.library)
    .filter((library) => library !== undefined)
  if (!libraries.length) return { imports: '', checks: '' }

  const aliases = [...new Set(libraries.map(({ path }) => path))].map(
    (path, index) => [path, `goLibrary${index}`] as const,
  )
  const byPath = new Map(aliases)
  const imports = aliases.map(([path, alias]) => `\t${alias} "${registry.module}/${path}"\n`)
  const checks = libraries.map(
    ({ path, entryPoint }) => `\t_ = ${byPath.get(path)}.${entryPoint}\n`,
  )
  return { imports: imports.join(''), checks: `var (\n${checks.join('')})\n\n` }
}
