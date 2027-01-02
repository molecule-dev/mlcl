/**
 * What `mlcl add` says about using the package it added: the API the app's code calls, and the
 * environment variables the package reads.
 *
 * A provider is called through its core, and the provider's README mostly repeats the core's
 * types, so the core is the API to read. In the 2026-11-23 add eval, an agent that had already
 * read `@molecule/api-uploads` was sent on to `@molecule/api-uploads-filesystem`'s README as well,
 * one more model turn for nothing it used.
 *
 * A core does nothing until a provider is bonded to it. When the project has none of the core's
 * providers, the lines name them: in the same eval an agent added `@molecule/api-uploads`, was told
 * nothing about a provider, and found out it needed one from the provider's README.
 *
 * The API line carries that API's Quick Start from the registry, the same code a search hit shows:
 * in the 2026-11-24 add evals every agent's next step after the add was to read the core's doc for
 * the calls to write, one model turn each.
 *
 * After the Quick Start come the declarations of what it imports and of the package's types those
 * name, read from the installed package. In the r18 add eval Claude still read the doc in 3 of 5
 * runs, for what `getUploads` returns and what `getFile` resolves to, which the Quick Start's code
 * does not show.
 *
 * @module
 */

import * as fs from 'node:fs'
import { dirname, join } from 'node:path'

import { CLI_COMMAND } from '#cli-command'
import chalk from 'chalk'

import { t } from './i18n.js'
import { resolvePackageContract } from './package-contract-resolver.js'
import { readDocDeclarations } from './package-doc-files.js'
import { isOfferedPackage } from './package-search.js'
import { getRawRegistry, packageSupersedes } from './registry.js'
import { declarationsIn } from './scanner.js'
import type { Registry } from './schema.js'

/** The most declaration text the add result prints: the Quick Start's calls and their types. */
export const DECLARATIONS_MAX_CHARS = 2_400

/** How many steps from the Quick Start's imports a named type may be (a call -> return type -> member type -> nested item type). */
const DECLARATION_DEPTH = 4

/**
 * The installed copy of a package, found the way Node resolves it from a directory.
 *
 * @param name - The package name.
 * @param from - The directory to resolve from.
 * @returns Its directory, or null when it is not installed.
 */
export function installedPackageDir(name: string, from: string): string | null {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', name)
    if (fs.existsSync(join(candidate, 'package.json'))) return fs.realpathSync(candidate)
    if (dirname(dir) === dir) return null
  }
}

/**
 * Flatten a resolved {@link PackageContract}'s symbol declarations, expanded shapes,
 * and followed input/output types into bounded whole declarations without slicing.
 */
function flattenContractDeclarations(
  contract: ReturnType<typeof resolvePackageContract>,
  maxChars: number,
  skipNames: ReadonlySet<string> = new Set(),
): string[] {
  const out: string[] = []
  let used = 0
  const push = (text: string): boolean => {
    const clean = text.trim()
    if (!clean || out.includes(clean)) return false
    if (used + clean.length > maxChars) return false
    out.push(clean)
    used += clean.length
    return true
  }

  for (const sym of contract.symbols) {
    if (skipNames.has(sym.name)) continue
    const combined = sym.declarations.join('\n').trim()
    if (!combined) continue
    if (!push(combined)) continue
    if (sym.expanded?.declaration) {
      push(`// ${sym.expanded.label} for ${sym.name}:\n${sym.expanded.declaration}`)
    }
  }

  for (const refType of contract.referencedTypes) {
    if (skipNames.has(refType.name)) continue
    push(refType.declaration)
  }

  return out
}

/**
 * The declarations a Quick Start's code relies on: each name it imports from its package, then
 * the types those declarations name (including cross-package types, aliases, overloads, and
 * mapped types), up to {@link DECLARATION_DEPTH} steps away, resolved via the shared TypeScript
 * contract engine and kept under {@link DECLARATIONS_MAX_CHARS}.
 *
 * @param quickStart - The Quick Start's code.
 * @param api - The package it imports from.
 * @param exported - The package's export names (its registry entry).
 * @param packageDir - The installed package.
 * @returns Declaration texts, the imports first, or none when nothing could be read.
 */
export function quickStartDeclarations(
  quickStart: string,
  api: string,
  exported: readonly string[],
  packageDir: string,
): string[] {
  const escaped = api.replace(/[.*+?^${}()|[\]\\/]/g, (char) => `\\${char}`)
  const from = new RegExp(`import\\s*(?:type\\s*)?\\{([^}]*)\\}\\s*from\\s*['"]${escaped}['"]`, 'g')
  const imported = [...quickStart.matchAll(from)].flatMap((match) =>
    match[1]!
      .split(',')
      .map(
        (part) =>
          part
            .trim()
            .replace(/^type\s+/, '')
            .split(/\s+as\s+/)[0]!,
      )
      .filter(Boolean),
  )
  if (imported.length === 0) return []
  const uniqueImported = [...new Set(imported)]
  try {
    const contract = resolvePackageContract(
      {
        name: api,
        symbols: uniqueImported,
        maxDepth: DECLARATION_DEPTH,
        references: 'transitive',
      },
      { packageDir, fromDir: packageDir },
    )
    const fromContract = flattenContractDeclarations(contract, DECLARATIONS_MAX_CHARS)
    if (fromContract.length > 0) return fromContract
  } catch (_error) {
    // Fall back to direct file scan when an incomplete fixture has no resolvable entry point.
  }
  const sources = readDocDeclarations(packageDir, fs).declarations
  const known = new Set(exported)
  const shown = new Map<string, string>()
  let next = uniqueImported
  let used = 0
  for (let depth = 0; depth < DECLARATION_DEPTH && next.length > 0; depth++) {
    const found = declarationsIn(sources, next)
    const named: string[] = []
    for (const name of next) {
      const text = found[name]
      if (!text || used + text.length > DECLARATIONS_MAX_CHARS) continue
      shown.set(name, text)
      used += text.length
      for (const [word] of text.matchAll(/\b[A-Z]\w*\b/g))
        if (known.has(word) && !shown.has(word) && !named.includes(word)) named.push(word)
    }
    next = named
  }
  return [...shown.values()]
}

/** Maximum provider-specific declaration text appended alongside core declarations. */
export const PROVIDER_DECLARATIONS_MAX_CHARS = 1_200

/**
 * Extract a provider package's own factory (`createProvider`, `createReader`, etc.), helper
 * functions, config/options types, and referenced helper return/parameter types (such as
 * `LoadedTranscriptFile`) using the shared installed-version contract resolver so adding
 * providers surfaces exact callable signatures and shapes.
 */
export function providerDeclarations(
  name: string,
  from: string,
  registry: Registry = getRawRegistry(),
): string[] {
  const api = registry.packages[name]?.implements ?? name
  if (name === api) return []
  const out: string[] = []
  try {
    const providerDir = installedPackageDir(name, from)
    const providerEntry = registry.packages[name]
    if (providerDir) {
      const priority = (providerEntry?.exports ?? []).filter(
        (sym) => /^create[A-Z]/.test(sym) && !/Cache$/.test(sym),
      )
      const configTypes = (providerEntry?.exports ?? []).filter((sym) =>
        /(?:Config|Options)$/.test(sym),
      )
      const helpers = (providerEntry?.exports ?? []).filter(
        (sym) =>
          sym !== 'provider' &&
          sym !== 'default' &&
          !priority.includes(sym) &&
          !configTypes.includes(sym) &&
          /^[a-z][A-Za-z0-9]*$/.test(sym),
      )
      const requestedSymbols = [...priority, ...configTypes, ...helpers]
      const contract = resolvePackageContract(
        {
          name,
          ...(requestedSymbols.length > 0
            ? { symbols: requestedSymbols.slice(0, 10) }
            : { maxAutoSymbols: 6 }),
          maxDepth: 2,
        },
        { packageDir: providerDir, fromDir: from },
      )
      const fromContract = flattenContractDeclarations(
        contract,
        PROVIDER_DECLARATIONS_MAX_CHARS,
        new Set(['provider', 'default']),
      )
      if (fromContract.length > 0) return fromContract
    }
    if (providerDir && providerEntry?.exports?.length) {
      const providerSources = readDocDeclarations(providerDir, fs).declarations
      const known = new Set(providerEntry.exports)
      const priority = providerEntry.exports.filter(
        (sym) => /^create[A-Z]/.test(sym) || /(?:Config|Options)$/.test(sym),
      )
      const helpers = providerEntry.exports.filter(
        (sym) =>
          sym !== 'provider' &&
          sym !== 'default' &&
          !priority.includes(sym) &&
          /^[a-z][A-Za-z0-9]*$/.test(sym),
      )
      const targets = [...priority, ...helpers]
      if (targets.length > 0) {
        const found = declarationsIn(providerSources, targets)
        const shown = new Set<string>()
        const referencedTypes: string[] = []
        let used = 0
        for (const sym of targets) {
          const text = found[sym]
          if (!text || out.includes(text) || used + text.length > PROVIDER_DECLARATIONS_MAX_CHARS)
            continue
          out.push(text)
          shown.add(sym)
          used += text.length
          for (const [word] of text.matchAll(/\b[A-Z]\w*\b/g)) {
            if (known.has(word) && !shown.has(word) && !referencedTypes.includes(word)) {
              referencedTypes.push(word)
            }
          }
        }
        if (referencedTypes.length > 0 && used < PROVIDER_DECLARATIONS_MAX_CHARS) {
          const nested = declarationsIn(providerSources, referencedTypes)
          for (const sym of referencedTypes) {
            const text = nested[sym]
            if (!text || out.includes(text) || used + text.length > PROVIDER_DECLARATIONS_MAX_CHARS)
              continue
            out.push(text)
            used += text.length
          }
        }
      }
    }
  } catch (_error) {
    // Non-fatal: core declarations remain sufficient when provider types are absent.
  }
  return out
}

/** Extract `@molecule/*` package imports referenced by a Quick Start snippet. */
function moleculeImportsIn(quickStart: string): string[] {
  return [...quickStart.matchAll(/from\s+['"](@molecule\/[a-z0-9-]+)(?:\/[^'"]*)?['"]/g)].map(
    (m) => m[1],
  )
}

/**
 * Pick the most helpful Quick Start for an added package: prefer the provider's own Quick Start
 * when it has fewer missing `@molecule/*` imports against `installed` (e.g. a provider that uses
 * installed OpenAI/DeepSeek instead of a core example naming an uninstalled vendor), or when the
 * core Quick Start demonstrates a different sibling provider for the same core while the added
 * provider's Quick Start demonstrates itself.
 */
function selectQuickStart(
  name: string,
  api: string,
  installed: readonly string[],
  registry: Registry,
  options: { coreAlreadyShown?: boolean } = {},
): { source: string; quickStart?: string } {
  const providerQs = name !== api ? registry.packages[name]?.quickStart : undefined
  const providerSelfContained = Boolean(providerQs && moleculeImportsIn(providerQs).includes(name))
  // When another provider of the same core was already shown in this batch, keep this provider's
  // own distinct self-contained Quick Start (if any) instead of dropping it alongside the core.
  if (options.coreAlreadyShown) {
    return providerSelfContained
      ? { source: name, quickStart: providerQs }
      : { source: api, quickStart: undefined }
  }
  const coreQs = registry.packages[api]?.quickStart
  if (!coreQs) {
    // Only fall back to a provider Quick Start when it is a self-contained runnable example
    // importing the provider (never bare `setProvider(provider)` wiring stubs).
    return providerSelfContained
      ? { source: name, quickStart: providerQs }
      : { source: api, quickStart: undefined }
  }
  if (!providerQs) return { source: api, quickStart: coreQs }
  const installedSet = new Set([...installed, name, api])
  const coreImports = moleculeImportsIn(coreQs)
  const providerImports = moleculeImportsIn(providerQs)
  const coreMissing = coreImports.filter((pkg) => !installedSet.has(pkg)).length
  const providerMissing = providerImports.filter((pkg) => !installedSet.has(pkg)).length
  if (coreMissing > 0 && providerMissing < coreMissing) {
    return { source: name, quickStart: providerQs }
  }
  const coreUsesDifferentSibling = coreImports.some(
    (pkg) => pkg !== api && pkg !== name && registry.packages[pkg]?.implements === api,
  )
  const providerUsesSelf = providerImports.includes(name)
  if (providerMissing <= coreMissing && coreUsesDifferentSibling && providerUsesSelf) {
    return { source: name, quickStart: providerQs }
  }
  return { source: api, quickStart: coreQs }
}

/** Marker line emitted in {@link addedDeclarations} to preserve owning package boundaries. */
const DECLARATION_OWNER_RE = /^\/\/\s*from\s+(@molecule\/[a-z0-9-]+)\s*$/

/** Group a flat declaration list by its owning package name (`// from @molecule/...`). */
function groupDeclarationsByOwner(
  declarations: readonly string[],
  defaultPkg: string,
): Array<{ pkg: string; items: string[] }> {
  const groups: Array<{ pkg: string; items: string[] }> = []
  let current = { pkg: defaultPkg, items: [] as string[] }
  for (const raw of declarations) {
    const ownerMatch = DECLARATION_OWNER_RE.exec(raw.trim())
    if (ownerMatch?.[1]) {
      if (current.items.length > 0) groups.push(current)
      current = { pkg: ownerMatch[1], items: [] }
      continue
    }
    if (!current.items.includes(raw)) current.items.push(raw)
  }
  if (current.items.length > 0) groups.push(current)
  return groups
}

/**
 * {@link quickStartDeclarations} for a package `mlcl add` just installed: its API's (the core a
 * provider implements), when the registry records a Quick Start for it, plus any provider-specific
 * `createProvider` / helper / config option declarations clearly attributed to `name` when `name`
 * is a provider.
 *
 * @param name - The added package.
 * @param from - The directory it was installed from.
 * @param registry - The registry to read (default: the CLI's own).
 * @returns Declaration texts (with `// from <provider>` markers before provider-owned entries).
 */
export function addedDeclarations(
  name: string,
  from: string,
  registry: Registry = getRawRegistry(),
  options: { includeCore?: boolean } = {},
): string[] {
  const api = registry.packages[name]?.implements ?? name
  const entry = registry.packages[api]
  const providerQs = name !== api ? registry.packages[name]?.quickStart : undefined
  const providerSelfContained = Boolean(providerQs && moleculeImportsIn(providerQs).includes(name))
  const out: string[] = []
  if (options.includeCore !== false) {
    if (entry?.quickStart) {
      try {
        const dir = installedPackageDir(api, from)
        if (dir)
          out.push(...quickStartDeclarations(entry.quickStart, api, entry.exports ?? [], dir))
      } catch (_error) {
        // Unreadable types: the guidance points at the doc instead.
      }
    } else if (name === api || !providerSelfContained) {
      // Even when a package has no registry Quick Start, resolve its primary installed callables
      // and input/output types via the shared contract engine so callers do not need a follow-up doc read.
      try {
        const dir = installedPackageDir(api, from)
        if (dir) {
          const contract = resolvePackageContract(
            { name: api, maxAutoSymbols: 5, maxDepth: 3 },
            { packageDir: dir, fromDir: from },
          )
          out.push(...flattenContractDeclarations(contract, DECLARATIONS_MAX_CHARS))
        }
      } catch (_error) {
        // Non-fatal: guidance falls back to doc pointer when declarations are unavailable.
      }
    }
  }
  const providerDecls = providerDeclarations(name, from, registry)
  const uniqueProviderDecls: string[] = []
  let providerUsed = 0
  const pushProviderDecl = (text: string): void => {
    if (out.includes(text) || uniqueProviderDecls.includes(text)) return
    if (providerUsed + text.length > PROVIDER_DECLARATIONS_MAX_CHARS) return
    uniqueProviderDecls.push(text)
    providerUsed += text.length
  }
  if (name !== api) {
    const providerEntry = registry.packages[name]
    if (providerEntry?.quickStart) {
      try {
        const providerDir = installedPackageDir(name, from)
        if (providerDir) {
          for (const text of quickStartDeclarations(
            providerEntry.quickStart,
            name,
            providerEntry.exports ?? [],
            providerDir,
          )) {
            pushProviderDecl(text)
          }
        }
      } catch (_error) {
        // Non-fatal: fall through to providerDeclarations.
      }
    }
  }
  for (const text of providerDecls) {
    pushProviderDecl(text)
  }
  if (uniqueProviderDecls.length > 0 && name !== api) {
    out.push(`// from ${name}`, ...uniqueProviderDecls)
  } else {
    out.push(...uniqueProviderDecls)
  }
  return out
}

/**
 * The packages a manifest declares, as dependencies or devDependencies.
 *
 * @param manifest - A package.json.
 * @param manifest.dependencies - Its dependencies.
 * @param manifest.devDependencies - Its devDependencies.
 * @returns Their names.
 */
export function declaredNames(manifest: {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}): string[] {
  return [
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.devDependencies ?? {}),
  ]
}

/**
 * The lines `mlcl add` prints about using a package once it is in.
 *
 * @param name - The added package.
 * @param installed - The packages the project declares once the add is done.
 * @param registry - The registry to read (default: the CLI's own).
 * @param declarations - What the Quick Start's code relies on ({@link quickStartDeclarations}):
 *   printed after it, in place of the pointer to the rest of the doc.
 * @returns The API the code calls (the core a provider implements, else the package itself), with
 *   its Quick Start when the registry records one, the core's providers when the project has none
 *   of them, then the environment variables the package reads, when it reads any (optional ones
 *   marked).
 */
/** Options controlling Quick Start and shared-core deduplication in {@link afterAddGuidance}. */
export interface AfterAddGuidanceOptions {
  /** Omit the Quick Start block (e.g. when already shown in the same command). */
  omitQuickStart?: boolean
  /** Omit shared core Quick Start and core declarations when another provider of the same core was already shown. */
  omitCore?: boolean
  /** Mutable set of core APIs already rendered in a batch add; updated in place. */
  seenApis?: Set<string>
  /** Mutable set of Quick Start texts already rendered in a batch add; updated in place. */
  seenQuickStarts?: Set<string>
}

/**
 * Extract exported callable hook, function, and const names from a generated
 * app resource client module (`app/src/resources/<name>.ts`).
 */
export function extractResourceClientExports(source: string): string[] {
  const names: string[] = []
  const re = /^\s*export\s+(?:async\s+)?(?:function|const)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/gm
  for (const match of source.matchAll(re)) {
    const sym = match[1]
    if (sym && !names.includes(sym)) names.push(sym)
  }
  return names
}

/**
 * Format the one-line notice telling users and agents about a generated or existing
 * typed app resource client and its exported hooks/helpers.
 */
export function formatGeneratedResourceClientLine(
  path: string,
  exports: readonly string[],
  status: 'generated' | 'existing' = 'generated',
): string {
  const prefix =
    status === 'generated'
      ? `Generated app resource client: ${path}`
      : `Existing app resource client: ${path}`
  if (exports.length === 0) {
    return `${prefix}. Import this typed client instead of writing raw http.get wrappers.`
  }
  return `${prefix} (exports: ${exports.join(', ')}). Import these typed hooks/helpers instead of writing raw http.get wrappers.`
}

/**
 * Format a one-line overlap note when an added package supersedes one or more
 * packages already declared in the project's `package.json`.
 */
export function supersedesGuidanceLine(
  name: string,
  installed: readonly string[],
  registry?: Registry,
): string | undefined {
  const superseded = packageSupersedes(name, registry).filter(
    (pkg) => pkg !== name && installed.includes(pkg),
  )
  if (superseded.length === 0) return undefined
  const removeCmd = `${CLI_COMMAND} remove ${superseded.join(' ')}`
  if (
    name === '@molecule/api-resource-article' &&
    superseded.length === 1 &&
    superseded[0] === '@molecule/api-resource-tag'
  ) {
    return `Note: ${name} already includes built-in article tags (overlaps @molecule/api-resource-tag). If you do not need standalone cross-resource tags, remove the overlap with: ${removeCmd}`
  }
  const activeRegistry = registry ?? getRawRegistry()
  const isResourceOverlap =
    activeRegistry.packages[name]?.type === 'resource' || name.startsWith('@molecule/api-resource-')
  if (isResourceOverlap) {
    const targetPhrase =
      superseded.length === 1 ? 'that standalone resource' : 'those standalone resources'
    return `Note: ${name} already includes overlapping built-in functionality (${superseded.join(', ')} already installed). If you do not need ${targetPhrase}, remove the overlap with: ${removeCmd}`
  }
  return `Note: ${name} supersedes ${superseded.join(', ')} (already installed). Remove the overlap with: ${removeCmd}`
}

export function afterAddGuidance(
  name: string,
  installed: readonly string[] = [],
  registry?: Registry,
  declarations: readonly string[] = [],
  options: AfterAddGuidanceOptions = {},
): string[] {
  const activeRegistry = registry ?? getRawRegistry()
  const entry = activeRegistry.packages[name]
  const core = entry?.implements
  const api = core ?? name
  const command = chalk.cyan(`${CLI_COMMAND} docs ${api}`)
  const coreAlreadyShown = Boolean(core && (options.omitCore || options.seenApis?.has(api)))
  const { source, quickStart } = selectQuickStart(name, api, installed, activeRegistry, {
    coreAlreadyShown,
  })
  const rawGroups = groupDeclarationsByOwner(declarations, api)
  const groups = coreAlreadyShown ? rawGroups.filter((group) => group.pkg !== api) : rawGroups
  const formatGroups = (forOmittedQuickStart: boolean): string[] => {
    const rendered: string[] = []
    for (let i = 0; i < groups.length; i++) {
      const group = groups[i]!
      const header =
        !forOmittedQuickStart && i === 0 && group.pkg === api
          ? t('commands.add.messages.declarations')
          : `${group.pkg} declarations:`
      rendered.push(
        header,
        ...group.items.flatMap((text) => text.split('\n')).map((line) => `    ${line}`),
      )
    }
    return rendered
  }
  const envOmitted = new Set(
    (process.env.MLCL_OMIT_QUICK_STARTS ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  )
  const trimmedQs = quickStart?.trim() ?? ''
  const dupQuickStart = Boolean(trimmedQs && options.seenQuickStarts?.has(trimmedQs))
  const omitQuickStart = options.omitQuickStart === true || envOmitted.has(source) || dupQuickStart
  if (!coreAlreadyShown) {
    options.seenApis?.add(api)
  }
  if (trimmedQs && !omitQuickStart) options.seenQuickStarts?.add(trimmedQs)
  const lines = coreAlreadyShown
    ? quickStart && !omitQuickStart
      ? [
          `Quick Start (${source}):`,
          ...quickStart.split('\n').map((line) => (line ? `    ${line}` : '')),
          ...formatGroups(true),
        ]
      : formatGroups(true)
    : quickStart && omitQuickStart
      ? groups.length > 0
        ? formatGroups(true)
        : []
      : quickStart
        ? [
            core
              ? t('commands.add.messages.useCoreQuickStart', { core })
              : t('commands.add.messages.quickStart'),
            ...quickStart.split('\n').map((line) => (line ? `    ${line}` : '')),
            ...(groups.length > 0
              ? formatGroups(false)
              : [t('commands.add.messages.fullApi', { command })]),
          ]
        : [
            core
              ? t('commands.add.messages.useCore', { core, command })
              : t('commands.add.messages.readDocs', { command }),
            ...formatGroups(true),
          ]
  const providers = Object.entries(activeRegistry.packages).filter(
    ([, other]) => other.implements === name && isOfferedPackage(other),
  )
  if (providers.length > 0 && !providers.some(([provider]) => installed.includes(provider)))
    lines.push(
      t('commands.add.messages.needsProvider', {
        command: chalk.cyan(`${CLI_COMMAND} add <provider> --inject`),
        providers: providers.map(([provider, other]) => `${provider} (${other.label})`).join(', '),
      }),
    )
  const secrets = entry?.secrets ?? []
  if (secrets.length > 0) {
    const names = secrets.map((secret) =>
      secret.required === false
        ? t('commands.add.messages.envVarOptional', { name: secret.name })
        : secret.name,
    )
    lines.push(t('commands.add.messages.envVars', { names: names.join(', ') }))
  }
  const supersedesLine = supersedesGuidanceLine(name, installed, registry)
  if (supersedesLine) lines.push(supersedesLine)
  return lines
}

/** Aggregate character budget for multi-package `batchAfterAddGuidance` output. */
export const BATCH_ADD_GUIDANCE_MAX_CHARS = 7_200

/** Options controlling aggregate batch guidance rendering in {@link batchAfterAddGuidance}. */
export interface BatchAfterAddGuidanceOptions {
  /** Aggregate character budget across multi-package batches (default {@link BATCH_ADD_GUIDANCE_MAX_CHARS}). */
  maxChars?: number
  /** Emit a 1-line startup wiring hint for every provider package (also on single-package calls). */
  includeWiringLines?: boolean
}

/**
 * Crisp 1-line startup wiring hint for a provider package implementing a core interface.
 *
 * @param name - The provider package name.
 * @param registry - Registry to inspect.
 * @returns Wiring line, or undefined when `name` is not a provider.
 */
export function providerWiringLine(
  name: string,
  registry: Registry = getRawRegistry(),
): string | undefined {
  const entry = registry.packages[name]
  const api = entry?.implements
  if (!api || api === name) return undefined
  const providerExports = entry.exports ?? []
  const factory =
    providerExports.find((sym) => sym === 'createProvider') ??
    providerExports.find((sym) => /^create[A-Z]/.test(sym))
  const factoryHint = factory ? ` (or ${factory}(...))` : ''
  return `Wire ${name} into ${api} at startup: import { setProvider } from '${api}'; import { provider } from '${name}'; setProvider(provider)${factoryHint}`
}

interface BatchGuidanceItem {
  name: string
  core?: string
  api: string
  coreFirstTime: boolean
  wiringLine?: string
  quickStart?: string
  quickStartOwner: string
  qsDroppedForBudget: boolean
  coreDecls: string[]
  providerGroups: Array<{ pkg: string; items: string[] }>
  needsProviderLine?: string
  envLine?: string
  supersedesLine?: string
  noQuickStartFallback?: string
  showDocPointer: boolean
}

/**
 * Render after-add guidance for a batch of added packages while deduplicating identical shared core
 * Quick Starts and core declarations across providers that implement the same core interface
 * (while preserving distinct provider-specific Quick Starts and explicit package ownership),
 * preserving every package's wiring and environment variables, and enforcing a single unified
 * aggregate budget (`<= maxChars`, default 7,200 chars) without cutting code blocks or declarations
 * mid-statement.
 *
 * @param names - Added packages in batch order.
 * @param installed - Packages declared in the project manifest after the add.
 * @param registry - Registry to read (default: CLI's own).
 * @param declarationsFor - Optional callback returning declarations for a given package name.
 * @param options - Optional aggregate budget and wiring-line controls.
 * @returns Combined guidance lines bounded cleanly within the batch budget.
 */
export function batchAfterAddGuidance(
  names: readonly string[],
  installed: readonly string[] = [],
  registry: Registry = getRawRegistry(),
  declarationsFor: (
    name: string,
    options: { includeCore: boolean },
  ) => readonly string[] = () => [],
  options: BatchAfterAddGuidanceOptions = {},
): string[] {
  const uniqueNames = [...new Set(names)]
  if (uniqueNames.length === 0) return []
  if (uniqueNames.length === 1 && options.maxChars === undefined) {
    const only = uniqueNames[0]!
    const out: string[] = []
    if (options.includeWiringLines) {
      const wiring = providerWiringLine(only, registry)
      if (wiring) out.push(wiring)
    }
    const declarations = declarationsFor(only, { includeCore: true })
    out.push(...afterAddGuidance(only, installed, registry, declarations))
    return out
  }

  const maxChars = options.maxChars ?? BATCH_ADD_GUIDANCE_MAX_CHARS
  if (maxChars <= 0) return []
  const envOmitted = new Set(
    (process.env.MLCL_OMIT_QUICK_STARTS ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  )
  const seenApis = new Set<string>()
  const seenQuickStarts = new Set<string>()
  const items: BatchGuidanceItem[] = []

  for (const name of uniqueNames) {
    const entry = registry.packages[name]
    const core = entry?.implements
    const api = core ?? name
    const coreFirstTime = !seenApis.has(api)
    if (coreFirstTime) seenApis.add(api)

    const declarations = declarationsFor(name, { includeCore: coreFirstTime })
    const rawGroups = groupDeclarationsByOwner(declarations, api)
    const coreDecls: string[] = []
    const providerGroups: Array<{ pkg: string; items: string[] }> = []
    for (const group of rawGroups) {
      if (group.pkg === api) {
        if (coreFirstTime) coreDecls.push(...group.items)
      } else {
        providerGroups.push({ pkg: group.pkg, items: [...group.items] })
      }
    }

    const { source, quickStart: rawQs } = selectQuickStart(name, api, installed, registry, {
      coreAlreadyShown: !coreFirstTime,
    })
    const trimmedQs = rawQs?.trim() ?? ''
    let quickStart: string | undefined
    if (trimmedQs && !envOmitted.has(source) && !seenQuickStarts.has(trimmedQs)) {
      quickStart = rawQs
      seenQuickStarts.add(trimmedQs)
    }

    const command = chalk.cyan(`${CLI_COMMAND} docs ${api}`)
    const noQuickStartFallback =
      coreFirstTime && !rawQs
        ? core
          ? t('commands.add.messages.useCore', { core, command })
          : t('commands.add.messages.readDocs', { command })
        : undefined

    const providers = Object.entries(registry.packages).filter(
      ([, other]) => other.implements === name && isOfferedPackage(other),
    )
    const needsProviderLine =
      providers.length > 0 && !providers.some(([provider]) => installed.includes(provider))
        ? t('commands.add.messages.needsProvider', {
            command: chalk.cyan(`${CLI_COMMAND} add <provider> --inject`),
            providers: providers
              .map(([provider, other]) => `${provider} (${other.label})`)
              .join(', '),
          })
        : undefined

    const secrets = entry?.secrets ?? []
    const envLine =
      secrets.length > 0
        ? t('commands.add.messages.envVars', {
            names: secrets
              .map((secret) =>
                secret.required === false
                  ? t('commands.add.messages.envVarOptional', { name: secret.name })
                  : secret.name,
              )
              .join(', '),
          })
        : undefined

    items.push({
      name,
      core,
      api,
      coreFirstTime,
      wiringLine:
        uniqueNames.length > 1 || options.includeWiringLines
          ? providerWiringLine(name, registry)
          : undefined,
      quickStart,
      quickStartOwner: source,
      qsDroppedForBudget: false,
      coreDecls,
      providerGroups,
      needsProviderLine,
      envLine,
      supersedesLine: supersedesGuidanceLine(name, installed, registry),
      noQuickStartFallback,
      showDocPointer: true,
    })
  }

  const renderLines = (): string[] => {
    const out: string[] = []
    for (const item of items) {
      if (item.wiringLine) out.push(item.wiringLine)
      const hasAnyDecls =
        item.coreDecls.length > 0 || item.providerGroups.some((g) => g.items.length > 0)
      if (item.quickStart) {
        const qsHeader =
          item.quickStartOwner !== item.api
            ? `Quick Start (${item.quickStartOwner}):`
            : item.core
              ? t('commands.add.messages.useCoreQuickStart', { core: item.core })
              : `Quick Start (${item.api}):`
        out.push(
          qsHeader,
          ...item.quickStart.split('\n').map((line) => (line ? `    ${line}` : '')),
        )
        if (!hasAnyDecls) {
          out.push(
            t('commands.add.messages.fullApi', {
              command: chalk.cyan(`${CLI_COMMAND} docs ${item.quickStartOwner}`),
            }),
          )
        }
      } else if (item.qsDroppedForBudget && item.showDocPointer) {
        out.push(
          `Quick Start omitted for budget (${item.quickStartOwner}): call read_package_doc({ name: "${item.quickStartOwner}", section: "Quick Start" }) or ${CLI_COMMAND} docs ${item.quickStartOwner} --section "Quick Start"`,
        )
      } else if (item.noQuickStartFallback) {
        out.push(item.noQuickStartFallback)
      }

      if (item.coreDecls.length > 0) {
        out.push(
          `${item.api} declarations:`,
          ...item.coreDecls.flatMap((text) => text.split('\n')).map((line) => `    ${line}`),
        )
      }
      for (const group of item.providerGroups) {
        if (group.items.length === 0) continue
        out.push(
          `${group.pkg} declarations:`,
          ...group.items.flatMap((text) => text.split('\n')).map((line) => `    ${line}`),
        )
      }
      if (item.needsProviderLine) out.push(item.needsProviderLine)
      if (item.envLine) out.push(item.envLine)
      if (item.supersedesLine) out.push(item.supersedesLine)
    }
    return out
  }

  let lines = renderLines()
  const measure = (ls: readonly string[]): number => ls.join('\n').length
  if (measure(lines) <= maxChars) return lines

  // Step 1: trim trailing deeply-nested/secondary core declarations whole (largest list first),
  // preserving required callable signatures and primary input/output declarations (first 2 entries
  // per package, e.g. callable + direct input/output contract) BEFORE touching any example.
  const totalLenOf = (list: readonly string[]): number =>
    list.reduce((sum, text) => sum + text.length, 0)
  while (measure(lines) > maxChars) {
    let pick: BatchGuidanceItem | null = null
    let bestSize = 0
    for (const item of items) {
      if (item.coreDecls.length > 2) {
        const size = totalLenOf(item.coreDecls)
        if (size > bestSize) {
          pick = item
          bestSize = size
        }
      }
    }
    if (!pick) break
    pick.coreDecls.pop()
    lines = renderLines()
  }
  if (measure(lines) <= maxChars) return lines

  // Step 2: trim trailing secondary provider declarations whole (largest group first), preserving
  // the leading factory and config/options declarations (first 2 entries per provider group).
  while (measure(lines) > maxChars) {
    let pickGroup: { pkg: string; items: string[] } | null = null
    let bestSize = 0
    for (const item of items) {
      for (const group of item.providerGroups) {
        if (group.items.length > 2) {
          const size = totalLenOf(group.items)
          if (size > bestSize) {
            pickGroup = group
            bestSize = size
          }
        }
      }
    }
    if (!pickGroup) break
    pickGroup.items.pop()
    lines = renderLines()
  }
  if (measure(lines) <= maxChars) return lines

  // Step 3: allocate required callable signatures and input/output contracts BEFORE examples.
  // Drop overflowing Quick Start examples WHOLE (longest first, NEVER slicing runnable code
  // mid-statement or dropping primary declarations to keep an example), replacing each dropped
  // example with a precise read_package_doc example reference.
  while (measure(lines) > maxChars) {
    let pick: BatchGuidanceItem | null = null
    let bestLen = 0
    for (const item of items) {
      if (item.quickStart && item.quickStart.length > bestLen) {
        pick = item
        bestLen = item.quickStart.length
      }
    }
    if (!pick) break
    pick.quickStart = undefined
    pick.qsDroppedForBudget = true
    lines = renderLines()
  }
  if (measure(lines) <= maxChars) return lines

  // Step 4: only after ALL examples have been replaced by 1-line references, trim secondary
  // declarations down to 1 primary callable per package, and only under extreme budgets shed
  // remaining declarations whole (longest first) while keeping wiring and env vars.
  while (measure(lines) > maxChars) {
    let pickCore: BatchGuidanceItem | null = null
    let bestCore = 0
    for (const item of items) {
      if (item.coreDecls.length > 1) {
        const size = totalLenOf(item.coreDecls)
        if (size > bestCore) {
          pickCore = item
          bestCore = size
        }
      }
    }
    if (pickCore) {
      pickCore.coreDecls.pop()
      lines = renderLines()
      continue
    }
    let pickGroup: { pkg: string; items: string[] } | null = null
    let bestGroup = 0
    for (const item of items) {
      for (const group of item.providerGroups) {
        if (group.items.length > 1) {
          const size = totalLenOf(group.items)
          if (size > bestGroup) {
            pickGroup = group
            bestGroup = size
          }
        }
      }
    }
    if (!pickGroup) break
    pickGroup.items.pop()
    lines = renderLines()
  }
  if (measure(lines) <= maxChars) return lines

  // Step 5: drop optional example-omitted pointer lines before ever dropping the last callable
  // declaration of any capability.
  for (let i = items.length - 1; i >= 0 && measure(lines) > maxChars; i--) {
    items[i]!.showDocPointer = false
    lines = renderLines()
  }
  if (measure(lines) <= maxChars) return lines

  // Step 6: under very tight budgets (e.g. 500 or 1,200 chars), drop remaining single declarations
  // whole (longest first) before shedding prose and wiring.
  while (measure(lines) > maxChars) {
    let pickCore: BatchGuidanceItem | null = null
    let bestCore = 0
    for (const item of items) {
      if (item.coreDecls.length > 0) {
        const size = totalLenOf(item.coreDecls)
        if (size > bestCore) {
          pickCore = item
          bestCore = size
        }
      }
    }
    if (pickCore) {
      pickCore.coreDecls.pop()
      lines = renderLines()
      continue
    }
    let pickGroup: { pkg: string; items: string[] } | null = null
    let bestGroup = 0
    for (const item of items) {
      for (const group of item.providerGroups) {
        if (group.items.length > 0) {
          const size = totalLenOf(group.items)
          if (size > bestGroup) {
            pickGroup = group
            bestGroup = size
          }
        }
      }
    }
    if (!pickGroup) break
    pickGroup.items.pop()
    lines = renderLines()
  }
  if (measure(lines) <= maxChars) return lines

  // Step 7: enforce maxChars as a strict hard ceiling even under tight budgets (e.g. 500 or 1,200
  // chars): shed secondary prose (overlap notes, read-docs fallbacks, long provider lists), then
  // shorten verbose wiring hints before dropping trailing lines cleanly.
  for (let i = items.length - 1; i >= 0 && measure(lines) > maxChars; i--) {
    if (items[i]!.supersedesLine) {
      items[i]!.supersedesLine = undefined
      lines = renderLines()
    }
  }
  if (measure(lines) <= maxChars) return lines

  for (let i = items.length - 1; i >= 0 && measure(lines) > maxChars; i--) {
    if (items[i]!.noQuickStartFallback) {
      items[i]!.noQuickStartFallback = undefined
      lines = renderLines()
    }
  }
  if (measure(lines) <= maxChars) return lines

  for (let i = items.length - 1; i >= 0 && measure(lines) > maxChars; i--) {
    if (items[i]!.needsProviderLine) {
      items[i]!.needsProviderLine = undefined
      lines = renderLines()
    }
  }
  if (measure(lines) <= maxChars) return lines

  for (let i = items.length - 1; i >= 0 && measure(lines) > maxChars; i--) {
    const item = items[i]!
    if (item.wiringLine && item.core) {
      const compactWiring = `Wire ${item.name} -> ${item.core}`
      if (compactWiring.length < item.wiringLine.length) {
        item.wiringLine = compactWiring
        lines = renderLines()
      }
    }
  }
  if (measure(lines) <= maxChars) return lines

  // Step 8: final hard ceiling: keep as many whole lines as fit within maxChars (dropping tail
  // lines whole, never splitting mid-statement), bounding a single oversized line if necessary.
  const kept: string[] = []
  let used = 0
  for (const line of lines) {
    const add = (kept.length > 0 ? 1 : 0) + line.length
    if (used + add <= maxChars) {
      kept.push(line)
      used += add
    } else {
      break
    }
  }
  if (kept.length === 0 && lines.length > 0 && maxChars >= 16) {
    const first = lines[0]!
    const slice = first.slice(0, maxChars - 3)
    const cut = slice.lastIndexOf(' ')
    const clean = (cut > slice.length / 2 ? slice.slice(0, cut) : slice).trimEnd()
    kept.push(`${clean}...`)
  }
  return kept
}
