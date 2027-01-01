/**
 * The `@molecule/*` packages a manifest must declare NEXT TO the ones it already
 * declares: the registry `moleculePeers` + `defaultProvider` closure, with each
 * package's companion locale bonds.
 *
 * Every scaffold installs with `--legacy-peer-deps` (the project's `.npmrc`),
 * which installs no peers, so a package declared without its required peers is
 * absent from `node_modules` everywhere but a workspace that hoists the fleet —
 * the app builds in the sandbox and fails to resolve an import once it is
 * installed anywhere else. Anything that declares a `@molecule/*` package
 * (`mlcl create`, the activity-capture step, `mlcl add`, a platform export of a
 * project whose manifest was edited by hand) closes over this.
 *
 * Kept free of the scaffold module graph so a host process (molecule.dev's
 * project export) can load it on its own.
 *
 * @module
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import { defaultProviderChoice, defaultProviderEntries } from './default-provider.js'
import { resolveLocalePackages } from './features.js'
import {
  getMoleculeVersion,
  getRawRegistry,
  loadRegistry,
  requirePackageByRole,
} from './registry.js'
import type { InferredPackage } from './schema.js'
import {
  reactNativeRefusal,
  rendererFramework,
  type RendererManifest,
  rendererRefusalChains,
  type WebOnlyChain,
} from './web-only.js'

/** Policy options separating required runtime `moleculePeers` from optional wiring companions. */
export interface MoleculePeerClosureOptions {
  /** Only expand peer closure starting from `requested` packages rather than all declared packages. */
  scopeToRequested?: boolean
  /**
   * Include companion locale bonds (`@molecule/{api,app}-locales-*`) needed by generated bond
   * wiring (`mlcl inject`). Defaults to `true`; framework-free Node static projects
   * (`projectType === 'static' && framework === 'none'`) have no generated bond installation and
   * omit unrequested companion locale bonds.
   */
  includeCompanionLocales?: boolean
  /**
   * Automatically select registry `defaultProvider` packages for unbonded cores. Defaults to
   * `true`; framework-free Node static projects omit unrequested default providers unless
   * explicitly requested, imported by generated code, or required as a direct runtime peer.
   */
  includeDefaultProviders?: boolean
  /**
   * Optional workspace or project directory used to inspect installed `node_modules/<pkg>/package.json`
   * manifests for required (non-optional) `@molecule/*` `peerDependencies`. Peers marked
   * `optional: true` in `peerDependenciesMeta` are always ignored.
   */
  projectDir?: string
}

interface InstalledPeerManifest {
  version?: string
  peerDependencies?: Record<string, string>
  optionalPeers: Set<string>
}

function readInstalledManifest(name: string, projectDir: string): InstalledPeerManifest | null {
  let cur = resolve(projectDir)
  const parts = name.split('/')
  for (;;) {
    const candidate = join(cur, 'node_modules', ...parts, 'package.json')
    if (existsSync(candidate)) {
      try {
        const raw = JSON.parse(readFileSync(candidate, 'utf8')) as {
          version?: unknown
          peerDependencies?: Record<string, unknown>
          peerDependenciesMeta?: Record<string, { optional?: unknown }>
        }
        const peerDependencies: Record<string, string> = {}
        if (raw.peerDependencies && typeof raw.peerDependencies === 'object') {
          for (const [k, v] of Object.entries(raw.peerDependencies)) {
            if (typeof v === 'string') peerDependencies[k] = v
          }
        }
        const optionalPeers = new Set<string>()
        if (raw.peerDependenciesMeta && typeof raw.peerDependenciesMeta === 'object') {
          for (const [k, meta] of Object.entries(raw.peerDependenciesMeta)) {
            if (meta && typeof meta === 'object' && meta.optional === true) {
              optionalPeers.add(k)
            }
          }
        }
        return {
          version: typeof raw.version === 'string' ? raw.version : undefined,
          peerDependencies,
          optionalPeers,
        }
      } catch (_error) {
        return null
      }
    }
    const parent = dirname(cur)
    if (parent === cur) return null
    cur = parent
  }
}

function readInstalledRequiredMoleculePeers(name: string, projectDir: string): string[] {
  const manifest = readInstalledManifest(name, projectDir)
  if (!manifest?.peerDependencies) return []
  const required: string[] = []
  for (const peer of Object.keys(manifest.peerDependencies)) {
    if (!peer.startsWith('@molecule/')) continue
    if (manifest.optionalPeers.has(peer)) continue
    required.push(peer)
  }
  return required
}

/**
 * Resolve the exact version pin for a required `@molecule/*` peer: uses the registry pin when
 * known to the registry, otherwise falls back to the installed `node_modules/<name>/package.json`
 * version when `projectDir` is provided.
 */
export function resolveMoleculePeerPin(
  name: string,
  registryPackages?: ReadonlyMap<string, InferredPackage>,
  projectDir?: string,
): string {
  const inRegistry = registryPackages
    ? registryPackages.has(name)
    : Object.hasOwn(getRawRegistry().packages, name)
  if (inRegistry) {
    return getMoleculeVersion(name)
  }
  if (projectDir) {
    const installed = readInstalledManifest(name, projectDir)
    if (installed?.version) return installed.version
  }
  return getMoleculeVersion(name)
}

/**
 * True when a manifest represents a framework-free Node static generator
 * (`molecule.projectType === 'static'` and `molecule.framework === 'none'`) with no generated
 * bond installation.
 */
export function isFrameworkFreeStaticNodeManifest(
  manifest: MoleculePeerManifest | undefined,
): boolean {
  const molecule = manifest?.molecule as { projectType?: unknown; framework?: unknown } | undefined
  return molecule?.projectType === 'static' && molecule?.framework === 'none'
}

/**
 * Derive peer-closure companion policy from a project manifest.
 * Required runtime `moleculePeers` ALWAYS stay enabled; only optional wiring companions
 * (companion locale bonds and unrequested default providers) are suppressed for framework-free
 * Node static projects.
 */
export function peerClosureOptionsForManifest(
  manifest: MoleculePeerManifest | undefined,
): Pick<MoleculePeerClosureOptions, 'includeCompanionLocales' | 'includeDefaultProviders'> {
  if (isFrameworkFreeStaticNodeManifest(manifest)) {
    return { includeCompanionLocales: false, includeDefaultProviders: false }
  }
  return { includeCompanionLocales: true, includeDefaultProviders: true }
}

/**
 * The `@molecule/*` packages a dependency set is missing from its registry
 * `moleculePeers` closure (and, when enabled, optional `defaultProvider` + companion-locale
 * wiring companions).
 *
 * A scoped default is eligible on its own renderer, and any existing provider for the core
 * suppresses an automatic choice.
 *
 * Each package's companion locale bonds count when generated bond wiring is active
 * (`resolveLocalePackages`, the rule `mlcl create` selects them by): `mlcl inject` plans the
 * locale bond of every `@molecule` package a manifest declares and refuses one that is not
 * installed. A peers-only closure gave every full-stack scaffold `@molecule/api-uploads` (a peer
 * of `@molecule/api-bonds-default-express`) without `@molecule/api-locales-uploads`, and
 * `mlcl inject -p api` then exited 1 on a freshly installed project.
 *
 * @param names - The declared dependency names (non-`@molecule` names are ignored).
 * @param registryPackages - The registry by name; read from `registry.json` when omitted.
 * @param framework - The renderer of the manifest being closed, if known.
 * @param options - Optional closure policy flags.
 * @returns The missing package names, in discovery order.
 */
export function missingMoleculePeers(
  names: Iterable<string>,
  registryPackages?: ReadonlyMap<string, InferredPackage>,
  framework?: string,
  options?: MoleculePeerClosureOptions,
): string[] {
  return inspectMoleculePeers(names, registryPackages, framework, [], [], options).missing
}

/**
 * Compute ONLY the missing required runtime `@molecule/*` peers for `names` (transitively
 * following registry `moleculePeers` and, when `options.projectDir` is set, non-optional
 * `@molecule/*` `peerDependencies` from installed manifests). Never includes optional peers,
 * unrequested companion locale bonds, or unrequested default providers.
 */
export function requiredMoleculePeers(
  names: Iterable<string>,
  registryPackages?: ReadonlyMap<string, InferredPackage>,
  options?: Omit<MoleculePeerClosureOptions, 'includeCompanionLocales' | 'includeDefaultProviders'>,
  requested: readonly string[] = [],
): string[] {
  return inspectMoleculePeers(names, registryPackages, undefined, requested, [], {
    ...options,
    includeCompanionLocales: false,
    includeDefaultProviders: false,
  }).missing
}

/** A dependency closure and the chains that make it unusable on the target renderer. */
interface MoleculePeerClosure {
  missing: string[]
  refused: WebOnlyChain[]
}

/**
 * Plan the installation before writing the manifest. Start explanations at requested packages
 * and follow defaults already chosen by the wiring planner as well as those chosen here.
 */
export function inspectMoleculePeers(
  names: Iterable<string>,
  registryPackages: ReadonlyMap<string, InferredPackage> = new Map(
    loadRegistry().map((p) => [p.name, p]),
  ),
  framework?: string,
  requested: readonly string[] = [],
  wiringDefaults: readonly string[] = [],
  options: MoleculePeerClosureOptions = {},
): MoleculePeerClosure {
  const includeCompanionLocales = options.includeCompanionLocales ?? true
  const includeDefaultProviders = options.includeDefaultProviders ?? true
  const declared = new Set(names)
  const have = new Set([...declared].filter((d) => d.startsWith('@molecule/')))
  const queue =
    options.scopeToRequested && requested.length > 0
      ? [...new Set(requested.filter((d) => d.startsWith('@molecule/')))]
      : [...have]
  const missing: string[] = []
  const packages = [...registryPackages.values()]
  const pending = getRawRegistry().pendingPackages ?? {}
  const entries = defaultProviderEntries(packages)
  // Recognize explicitly declared pendingPackages (e.g. local runtime packs awaiting first publish)
  // as already supplying their core so peer closure does not install a conflicting default provider.
  for (const name of have) {
    if (!entries.has(name) && Object.hasOwn(pending, name)) {
      entries.set(name, pending[name])
    }
  }
  const selectedDefaults = new Map<string, string>()
  for (const provider of wiringDefaults) {
    const core = entries.get(provider)?.implements
    if (core && have.has(provider)) selectedDefaults.set(core, provider)
  }
  const projectDir = options.projectDir
  const installedPeerCache = new Map<
    string,
    { found: boolean; version?: string; peers: string[] }
  >()
  const peers = (name: string): readonly string[] => {
    const regPkg = registryPackages.get(name)
    const regPeers =
      regPkg?.molecule?.moleculePeers ??
      (have.has(name) && Object.hasOwn(pending, name) ? pending[name].moleculePeers : undefined) ??
      []
    if (!projectDir) return regPeers
    let installed = installedPeerCache.get(name)
    if (!installed) {
      const manifest = readInstalledManifest(name, projectDir)
      installed = {
        found: manifest !== null,
        version: manifest?.version,
        peers: readInstalledRequiredMoleculePeers(name, projectDir),
      }
      installedPeerCache.set(name, installed)
    }
    // When an older/different pinned version is installed on disk, trust its own
    // manifest peerDependencies rather than merging peers from a different registry version.
    if (
      installed.found &&
      installed.version &&
      regPkg?.version &&
      installed.version !== regPkg.version
    ) {
      return installed.peers
    }
    if (installed.peers.length === 0) return regPeers
    if (regPeers.length === 0) return installed.peers
    const merged = [...regPeers]
    for (const peer of installed.peers) {
      if (!merged.includes(peer)) merged.push(peer)
    }
    return merged
  }
  const add = (name: string): void => {
    if (have.has(name)) return
    const eligible =
      registryPackages.has(name) ||
      (Boolean(projectDir) &&
        !Object.hasOwn(pending, name) &&
        readInstalledManifest(name, projectDir!) !== null)
    if (!eligible) return
    have.add(name)
    queue.push(name)
    missing.push(name)
  }

  let visited = 0
  for (;;) {
    // 1. Always close the required runtime `peerDependencies` (`moleculePeers`) graph first so a
    //    provider reached by a deeper peer can suppress a default and `--legacy-peer-deps` never
    //    misses a direct runtime peer.
    for (; visited < queue.length; visited++) {
      for (const peer of peers(queue[visited])) add(peer)
    }
    // 2. Optional wiring companions: companion locale bonds (`@molecule/{api,app}-locales-*`).
    if (includeCompanionLocales) {
      for (const locale of resolveLocalePackages(queue, packages)) add(locale)
    }
    if (visited < queue.length) continue

    // 3. Optional wiring companions: unrequested registry `defaultProvider` choices.
    const unavailable = new Map<string, WebOnlyChain>()
    if (includeDefaultProviders) {
      for (let index = 0; index < visited; index++) {
        const core = queue[index]
        const choice = defaultProviderChoice(core, entries, have, framework, declared)
        if (choice.provider) {
          selectedDefaults.set(core, choice.provider)
          add(choice.provider)
        }
        if (choice.unavailable) {
          unavailable.set(core, {
            chain: [core, ...choice.unavailable.chain],
            reason: `no compatible React Native provider for ${core}. This provider ${choice.unavailable.reason}`,
          })
        }
      }
    }
    if (visited < queue.length) continue
    if (framework !== 'react-native') return { missing, refused: [] }
    const refused = rendererRefusalChains(
      [...requested, ...queue],
      (name) => {
        const provider = selectedDefaults.get(name)
        return provider ? [...peers(name), provider] : peers(name)
      },
      (name) => {
        const entry = entries.get(name)
        const reason = entry && reactNativeRefusal(entry, declared)
        const missingProvider = unavailable.get(name)
        return [
          ...(reason ? [{ chain: [name], reason }] : []),
          ...(missingProvider ? [missingProvider] : []),
        ]
      },
    )
    return { missing, refused }
  }
}

/**
 * The package that registers the app's service worker, when a package the user chose needs it.
 *
 * Web push (`generates: ['service-worker-push']`, `@molecule/app-push`) works only in an app
 * that registers a service worker, and the PWA package that registers it is an OPTIONAL peer:
 * a required peer can provide settings controls without a web worker. The worker and its build
 * toolchain come with a deliberate choice of the push package (`mlcl create --packages`,
 * `mlcl add`).
 *
 * @param chosen - The packages the user named, before any peer closure.
 * @param registryPackages - The registry by name; read from `registry.json` when omitted.
 * @returns The worker package's name when a chosen package needs it, else `undefined`.
 */
export function serviceWorkerPackageFor(
  chosen: Iterable<string>,
  registryPackages: Map<string, InferredPackage> = new Map(loadRegistry().map((p) => [p.name, p])),
): string | undefined {
  const needsWorker = [...chosen].some((name) =>
    (registryPackages.get(name)?.molecule?.generates ?? []).includes('service-worker-push'),
  )
  return needsWorker ? requirePackageByRole('app', 'feature', 'pwa-default') : undefined
}

/** Peer types whose wiring is a project file: a provider's bond setup, a locale bond's registration. */
const WIRED_PEER_TYPES = new Set(['provider', 'locales'])

/**
 * The packages `mlcl add --inject` hands to `mlcl inject`: the one the user named, then the
 * `@molecule/*` packages `add` declared with it whose wiring is a project file: each provider
 * (its bond setup) and locale bond (its registration), and the service worker package push needs.
 * Cores, middleware cores and infrastructure have no wiring of their own; their providers do it.
 *
 * Injecting the named package alone left its required providers installed but never bonded:
 * `mlcl add @molecule/api-uploads-filesystem --inject` declared the body parser and its Express
 * provider, and the first upload failed with "No upload parser factory has been bonded".
 *
 * @param named - The package the user named.
 * @param declared - The packages `add` declared with it (its missing peers, and the worker).
 * @param registryPackages - The registry by name; read from `registry.json` when omitted.
 * @returns The named package first, then the declared ones to wire, in declaration order.
 */
export function moleculesToInject(
  named: string,
  declared: Iterable<string>,
  registryPackages: Map<string, InferredPackage> = new Map(loadRegistry().map((p) => [p.name, p])),
): string[] {
  const worker = serviceWorkerPackageFor([named], registryPackages)
  const wired = [...declared].filter(
    (name) =>
      name !== named &&
      (name === worker || WIRED_PEER_TYPES.has(registryPackages.get(name)?.molecule?.type ?? '')),
  )
  return [named, ...new Set(wired)]
}

/** A `package.json`, as far as the closure reads and writes it. */
export interface MoleculePeerManifest extends RendererManifest {
  [field: string]: unknown
}

/**
 * Declare a manifest's missing `@molecule/*` peers at the registry pins (exact
 * versions), keeping dependency maps sorted and preserving dependency scope:
 * peers reachable from `dependencies` go into `dependencies`, while peers
 * required solely by `devDependencies` (such as build-only `@molecule/api-*`
 * tools on a static site) go into `devDependencies`. A peer already declared in
 * either dependency map is never declared again.
 *
 * @param manifest - The parsed `package.json`; changed in place.
 * @param registryPackages - The registry by name, when already loaded by the caller.
 * @returns The names added (empty when the manifest was already closed).
 */
export function closeMoleculePeers(
  manifest: MoleculePeerManifest,
  registryPackages?: ReadonlyMap<string, InferredPackage>,
  options?: MoleculePeerClosureOptions,
): string[] {
  const framework = rendererFramework(manifest)
  const closureOptions: MoleculePeerClosureOptions = {
    ...peerClosureOptionsForManifest(manifest),
    ...options,
  }
  const runtimeKeys = Object.keys(manifest.dependencies ?? {})
  const devKeys = Object.keys(manifest.devDependencies ?? {})
  const allMissing = missingMoleculePeers(
    [...runtimeKeys, ...devKeys],
    registryPackages,
    framework,
    closureOptions,
  )
  if (allMissing.length === 0) return []

  const declared = new Set([...runtimeKeys, ...devKeys])
  const runtimeMissing = new Set(
    missingMoleculePeers(runtimeKeys, registryPackages, framework, closureOptions).filter(
      (name) => !declared.has(name),
    ),
  )

  const depsToAdd = allMissing.filter((name) => runtimeMissing.has(name))
  const devToAdd = allMissing.filter((name) => !runtimeMissing.has(name))

  if (depsToAdd.length > 0) {
    const deps = { ...manifest.dependencies }
    for (const name of depsToAdd) {
      deps[name] = resolveMoleculePeerPin(name, registryPackages, closureOptions.projectDir)
    }
    manifest.dependencies = Object.fromEntries(
      Object.entries(deps).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    )
  }
  if (devToAdd.length > 0) {
    const devDeps = { ...manifest.devDependencies }
    for (const name of devToAdd) {
      devDeps[name] = resolveMoleculePeerPin(name, registryPackages, closureOptions.projectDir)
    }
    manifest.devDependencies = Object.fromEntries(
      Object.entries(devDeps).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    )
  }
  return allMissing
}

/**
 * Declare ONLY the missing required runtime `@molecule/*` peers in `manifest` at exact pins,
 * keeping optional peers strictly optional and omitting unrequested companion locales and
 * default providers. Preserves `dependencies` vs `devDependencies` scope.
 */
export function closeRequiredMoleculePeers(
  manifest: MoleculePeerManifest,
  registryPackages?: ReadonlyMap<string, InferredPackage>,
  options?: Omit<MoleculePeerClosureOptions, 'includeCompanionLocales' | 'includeDefaultProviders'>,
): string[] {
  return closeMoleculePeers(manifest, registryPackages, {
    ...options,
    includeCompanionLocales: false,
    includeDefaultProviders: false,
  })
}
