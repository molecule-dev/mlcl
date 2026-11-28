import type { InferredPackage } from './schema.js'
import {
  type ReactNativePackage,
  reactNativeRefusal,
  rendererRefusalChains,
  type WebOnlyChain,
} from './web-only.js'

/** Registry fields that determine whether an interface gets an automatic provider. */
interface ProviderEntry extends ReactNativePackage {
  type?: string
  implements?: string
  defaultProvider?: string
  autoInstallRequires?: readonly string[]
  framework?: string
}

type DefaultProviderChoice = {
  provider?: string
  unavailable?: WebOnlyChain
}

/** Read the declared scope, even when the package view inferred a framework for discovery. */
export function defaultProviderEntries(
  packages: Iterable<InferredPackage>,
): Map<string, ProviderEntry> {
  const entries = new Map<string, ProviderEntry>()
  for (const { name, molecule, frameworkInferred } of packages) {
    if (!molecule) continue
    entries.set(name, frameworkInferred ? { ...molecule, framework: undefined } : molecule)
  }
  return entries
}

/**
 * Choose the automatic provider for an interface. An explicitly scoped default requires the
 * exact project renderer. An unscoped default keeps the preference for a renderer-specific
 * implementation, when the registry offers one. An existing implementation always wins.
 *
 * @param core - The interface package's name.
 * @param entries - The registry metadata by package name.
 * @param present - Packages the project or request already includes.
 * @param framework - The project's renderer, if known.
 * @param projectDependencies - Names declared by the project, including external packages.
 * @returns The provider to add, if any.
 */
export function defaultProviderFor(
  core: string,
  entries: ReadonlyMap<string, ProviderEntry>,
  present: Iterable<string>,
  framework: string | undefined,
  projectDependencies?: ReadonlySet<string>,
): string | undefined {
  return defaultProviderChoice(core, entries, present, framework, projectDependencies).provider
}

/** Select a default and retain an explanation if the device has no eligible replacement. */
export function defaultProviderChoice(
  core: string,
  entries: ReadonlyMap<string, ProviderEntry>,
  present: Iterable<string>,
  framework: string | undefined,
  projectDependencies?: ReadonlySet<string>,
): DefaultProviderChoice {
  const name = entries.get(core)?.defaultProvider
  if (!name) return {}
  const fallback = entries.get(name)
  if (!fallback || (fallback.framework && fallback.framework !== framework)) return {}
  const native = framework === 'react-native'

  const selectedPackages = new Set(present)
  const declared = projectDependencies ?? selectedPackages
  const supported = (entry: ProviderEntry): boolean =>
    !entry.autoInstallRequires?.some((dependency) => !declared.has(dependency))

  for (const selected of selectedPackages) {
    const entry = entries.get(selected)
    // Framework bindings can implement the interface without supplying its bond.
    if (selected === name || (entry?.implements === core && entry.type !== 'framework')) return {}
  }

  const refusal = (provider: string): WebOnlyChain | undefined => {
    if (!native) return undefined
    return rendererRefusalChains(
      [provider],
      (pkg) => entries.get(pkg)?.moleculePeers ?? [],
      (pkg) => {
        const entry = entries.get(pkg)
        const reason = entry && reactNativeRefusal(entry, declared)
        return reason ? [{ chain: [pkg], reason }] : []
      },
    )[0]
  }
  const unavailable = refusal(name)
  let scopedRefusal: WebOnlyChain | undefined
  if (framework && (!fallback.framework || unavailable)) {
    for (const [candidate, entry] of entries) {
      if (
        entry.type === 'provider' &&
        entry.implements === core &&
        entry.framework === framework &&
        supported(entry)
      ) {
        const issue = refusal(candidate)
        if (!issue) return { provider: candidate }
        scopedRefusal ??= issue
      }
    }
  }
  if (unavailable) return { unavailable: scopedRefusal ?? unavailable }
  return supported(fallback) ? { provider: name } : {}
}
