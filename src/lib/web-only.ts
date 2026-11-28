/**
 * Renderer requirements for app features and provider bonds. `webOnlyReason` describes a
 * capability that needs the browser. `reactNativeRequires` names the dependencies the device
 * implementation uses. Add, create and swap check these against the planned dependency graph.
 *
 * @module
 */

import { packageFramework } from './package-search.js'
import { loadAppFrameworks } from './registry.js'
import type { InferredPackage } from './schema.js'

/** The dependency chain from a request to a package the renderer cannot run. */
export interface WebOnlyChain {
  /** The requested package first and the incompatible package last. */
  chain: string[]
  /** The capability or dependency the renderer lacks. */
  reason: string
}

/** Metadata used to decide whether a package can load on a device. */
export interface ReactNativePackage {
  webOnlyReason?: string
  reactNativeRequires?: readonly string[]
  moleculePeers?: readonly string[]
}

/** The reason a selected package is unavailable on the project's React Native host. */
export function reactNativeRefusal(
  pkg: ReactNativePackage,
  declared: ReadonlySet<string>,
): string | undefined {
  if (pkg.webOnlyReason) return pkg.webOnlyReason
  const missing = pkg.reactNativeRequires?.filter((name) => !declared.has(name))
  if (missing?.length) return `requires ${missing.join(', ')} in a React Native project`
}

/** The parts of a project manifest that say what it renders with. */
export interface RendererManifest {
  molecule?: { framework?: unknown }
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

/**
 * The project's renderer. Scaffolds record it as `molecule.framework`, including browser projects
 * that use another framework's UI bindings. For an existing app, look at its direct dependencies.
 *
 * @param manifest - The project's `package.json`.
 * @returns The renderer key, or undefined when the manifest does not identify one.
 */
export function rendererFramework(manifest: RendererManifest): string | undefined {
  const framework = manifest.molecule?.framework
  if (typeof framework === 'string' && framework) return framework

  const deps = { ...manifest.dependencies, ...manifest.devDependencies }
  if ('react-native' in deps) return 'react-native'
  if ('react-native-web' in deps) return 'react-native-web'

  const inferred = packageFramework({ runtimeDependencies: Object.keys(deps) }, loadAppFrameworks())
  // A shared dependency such as Expo does not establish a device target by itself.
  return inferred === 'react-native' ? undefined : inferred
}

/** Whether the manifest identifies a device renderer. */
export function rendersOnReactNative(manifest: RendererManifest): boolean {
  return rendererFramework(manifest) === 'react-native'
}

/**
 * The web-only packages each requested package is or requires, through the registry's
 * `moleculePeers` (the peers every install of it declares), with the shortest chain to each. Each
 * web-only package is reported once, by the first requested package that reaches it.
 *
 * @param names - The requested package names.
 * @param registryPackages - The registry by name.
 * @returns One entry per web-only package reached, in request order.
 */
export function webOnlyChains(
  names: readonly string[],
  registryPackages: ReadonlyMap<string, InferredPackage>,
): WebOnlyChain[] {
  const peers = (name: string): readonly string[] =>
    registryPackages.get(name)?.molecule?.moleculePeers ?? []
  return rendererRefusalChains(names, peers, (name) => {
    const reason = registryPackages.get(name)?.molecule?.webOnlyReason
    return reason ? [{ chain: [name], reason }] : []
  })
}

/** Follow required peers and selected defaults, reporting each refused package once. */
export function rendererRefusalChains(
  names: Iterable<string>,
  peers: (name: string) => readonly string[],
  refusalsAt: (name: string) => readonly WebOnlyChain[],
): WebOnlyChain[] {
  const found: WebOnlyChain[] = []
  const visited = new Set<string>()
  for (const name of names) {
    const queue: Array<{ at: string; parents: string[] }> = [{ at: name, parents: [] }]
    for (const { at, parents } of queue) {
      if (visited.has(at)) continue
      visited.add(at)
      for (const { chain, reason } of refusalsAt(at)) {
        found.push({ chain: [...parents, ...chain], reason })
      }
      for (const peer of peers(at)) queue.push({ at: peer, parents: [...parents, at] })
    }
  }
  return found
}

/**
 * The packages a React Native project could install although they render only in a browser: each
 * of `names` (packages that still render DOM elements) that neither carries a `webOnlyReason` nor
 * requires, through its `moleculePeers`, a package that does. `mlcl add` and `mlcl create` refuse
 * every other one in a React Native project.
 *
 * @param names - Package names that render DOM elements.
 * @param registryPackages - The registry by name.
 * @returns The names nothing refuses in a React Native project, in the given order.
 */
export function unrefusedOnReactNative(
  names: readonly string[],
  registryPackages: ReadonlyMap<string, InferredPackage>,
): string[] {
  return names.filter((name) => webOnlyChains([name], registryPackages).length === 0)
}

/**
 * The dependency paths and reasons printed when a device project cannot use a package.
 *
 * @param chains - The chains {@link webOnlyChains} found.
 * @returns One line per chain.
 */
export function describeWebOnlyChains(chains: readonly WebOnlyChain[]): string {
  return chains
    .map(
      ({ chain, reason }) =>
        `  ${chain.map((n) => n.replace(/^@molecule\//, '')).join(' → ')}: ${reason}`,
    )
    .join('\n')
}
