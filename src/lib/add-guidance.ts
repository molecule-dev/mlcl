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
 * The declarations a Quick Start's code relies on: each name it imports from its package, then
 * the package's own exported types those declarations name, up to {@link DECLARATION_DEPTH} steps
 * away, read from the installed `.d.ts` files and kept under {@link DECLARATIONS_MAX_CHARS}.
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
  const sources = readDocDeclarations(packageDir, fs).declarations
  const known = new Set(exported)
  const shown = new Map<string, string>()
  let next = [...new Set(imported)]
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
 * `LoadedTranscriptFile`) so adding providers surfaces exact callable signatures and shapes.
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
    if (providerDir && providerEntry?.exports?.length) {
      const providerSources = readDocDeclarations(providerDir, fs).declarations
      const known = new Set(providerEntry.exports)
      const priority = providerEntry.exports.filter(
        (sym) => /^create[A-Z]/.test(sym) || /(?:Config|Options)$/.test(sym),
      )
      // Include exported helper functions (camelCase verbs/readers/builders, excluding generic
      // `provider` singleton re-exports) after config/factory types so callers know exact signatures.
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
): { source: string; quickStart?: string } {
  const coreQs = registry.packages[api]?.quickStart
  const providerQs = name !== api ? registry.packages[name]?.quickStart : undefined
  if (!coreQs) {
    // Only fall back to a provider Quick Start when it is a self-contained runnable example
    // importing the provider (never bare `setProvider(provider)` wiring stubs).
    return providerQs && moleculeImportsIn(providerQs).includes(name)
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
  const out: string[] = []
  if (options.includeCore !== false && entry?.quickStart) {
    try {
      const dir = installedPackageDir(api, from)
      if (dir) out.push(...quickStartDeclarations(entry.quickStart, api, entry.exports ?? [], dir))
    } catch (_error) {
      // Unreadable types: the guidance points at the doc instead.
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
  const { source, quickStart } = selectQuickStart(name, api, installed, activeRegistry)
  const coreAlreadyShown = Boolean(core && (options.omitCore || options.seenApis?.has(api)))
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
    if (trimmedQs && !omitQuickStart) options.seenQuickStarts?.add(trimmedQs)
  }
  const lines = coreAlreadyShown
    ? formatGroups(true)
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

/**
 * Render after-add guidance for a batch of added packages while deduplicating shared core
 * Quick Starts and core declarations across providers that implement the same core interface
 * (e.g. `@molecule/api-ai-deepseek` + `@molecule/api-ai-openai` print `@molecule/api-ai` once).
 *
 * @param names - Added packages in batch order.
 * @param installed - Packages declared in the project manifest after the add.
 * @param registry - Registry to read (default: CLI's own).
 * @param declarationsFor - Optional callback returning declarations for a given package name.
 * @returns Combined guidance lines with shared core blocks emitted once.
 */
export function batchAfterAddGuidance(
  names: readonly string[],
  installed: readonly string[] = [],
  registry: Registry = getRawRegistry(),
  declarationsFor: (
    name: string,
    options: { includeCore: boolean },
  ) => readonly string[] = () => [],
): string[] {
  const seenApis = new Set<string>()
  const seenQuickStarts = new Set<string>()
  const out: string[] = []
  for (const name of names) {
    const api = registry.packages[name]?.implements ?? name
    const includeCore = !seenApis.has(api)
    const declarations = declarationsFor(name, { includeCore })
    out.push(
      ...afterAddGuidance(name, installed, registry, declarations, {
        seenApis,
        seenQuickStarts,
      }),
    )
  }
  return out
}
