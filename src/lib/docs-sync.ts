/**
 * Shared README.md generation orchestration.
 *
 * The single implementation behind both `mlcl sync-docs --generate/--check`
 * (oclif command, runs from dist) and the scoped pre-commit regenerator
 * (`scripts/regen-molecule-docs.mjs`, runs via tsx against source). Extracted
 * so the two callers can never drift — both produce byte-identical README.md
 * for a given (source, registry) state.
 *
 * @module
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import { CLI_COMMAND } from '#cli-command'
import { ts } from 'ts-morph'

import { createApiExtractionSession } from './api-extraction-session.js'
import { type ExtractedExport, type ExtractedModule, extractPackageApi } from './api-extractor.js'
import {
  buildEntryPointIndex,
  type EntryPointIndexItem,
  generateMoleculeMd,
  type PackageJson,
} from './docs-generator.js'
import { stripFrameworkSuffix } from './features.js'
import { formatGeneratedMarkdown } from './format.js'
import { type PackageWiringInfo, stripCommentEmDashes, stripEmDashes } from './package-contract.js'
import { planPackageWiring, wiringInfoFromPlan } from './package-wiring-plan.js'
import type { Registry, RegistryEntry } from './schema.js'

/** Summary of one public export in a generated machine-readable package contract artifact. */
export interface PackageDocContractExport {
  /** Exported identifier name. */
  name: string
  /** Export kind. */
  kind: ExtractedExport['kind']
  /** Compact signature text, when extracted. */
  signature?: string
  /** Complete TypeScript declaration text, when extracted. */
  declaration?: string
  /** Authored export description, when present. */
  description?: string
  /** Source file relative to `src/`, when owned by this package. */
  sourceFile?: string
  /** True when marked `@deprecated`. */
  deprecated?: boolean
}

/**
 * Structured machine-readable package contract emitted alongside README.md from the
 * same `(ExtractedModule, RegistryEntry, PackageJson)` source so tooling never drifts
 * from authored package documentation.
 */
export interface PackageDocContractArtifact {
  /** Schema version for forward-compatible consumers. */
  schemaVersion: 1
  /** Package name, e.g. `@molecule/api-logger`. */
  name: string
  /** Package version from `package.json`. */
  version: string
  /** Authored module summary from `src/index.ts` JSDoc or registry description. */
  summary: string
  /** Machine-readable entry-point index (root `.` plus concrete typed subpath exports). */
  entryPoints: EntryPointIndexItem[]
  /** Public exports extracted from the root entry point. */
  exports: PackageDocContractExport[]
  /** First executable example authored on the module, when present. */
  firstExample?: string
  /** Authored behavioral guarantees extracted from `Behavioral Guarantees` / `Key Contracts` sections. */
  behavioralGuarantees: string[]
  /** Canonical bond/provider wiring metadata derived from the registry entry. */
  wiring?: PackageWiringInfo
}

/** Default filename for persisted machine-readable package contract artifacts beside README.md. */
export const PACKAGE_DOC_CONTRACT_FILENAME = 'contract.json'

/** One generated package doc, not yet written to disk. */
export interface GeneratedDoc {
  /** Package name, e.g. `@molecule/api-logger`. */
  name: string
  /** The package's registry entry. */
  entry: RegistryEntry
  /**
   * Absolute path of the package's README.md — the single generated document.
   *
   * This was `MOLECULE.md` until 2026-08-04. The two files had become
   * byte-identical, and the bespoke name lost on every axis: npm renders only
   * README.md, GitHub shows only README.md, and a coding agent working in a
   * user's `node_modules` looks for README.md without having to learn anything
   * about molecule — which is what "AI-first" actually requires. The content was
   * always what made the doc AI-first; the filename never was.
   *
   * The one thing the old name conveyed for free — "this is generated, do not
   * hand-edit" — is now stated explicitly in the file's banner.
   */
  readmePath: string
  /** Full generated markdown content. */
  md: string
  /** Machine-readable entry-point index (root `.` plus any concrete typed subpath exports). */
  entryPoints?: EntryPointIndexItem[]
  /** Machine-readable contract artifact emitted from the same extracted API and registry source. */
  contract: PackageDocContractArtifact
  /** Absolute path for an optional persisted `contract.json` artifact alongside `README.md`. */
  contractPath: string
  /** Deterministic serialized JSON representation of {@link contract}. */
  contractJson: string
  /** Deterministic SHA-256 hex digest of {@link contractJson}. */
  contractDigest: string
}

/** Serialize a {@link PackageDocContractArtifact} deterministically with trailing newline. */
export function serializePackageDocContractArtifact(contract: PackageDocContractArtifact): string {
  return `${JSON.stringify(contract, null, 2)}\n`
}

/** Compute the deterministic SHA-256 hex digest of a {@link PackageDocContractArtifact}. */
export function computePackageDocContractDigest(contract: PackageDocContractArtifact): string {
  return createHash('sha256').update(serializePackageDocContractArtifact(contract)).digest('hex')
}

/**
 * Check whether an on-disk `contract.json` artifact differs from the deterministically generated
 * contract. Existing `contract.json` files are always validated; missing files are only flagged
 * stale when `requireFile` is `true` so repositories that opt into persisted contracts stay clean.
 */
export function isPackageDocContractStale(
  doc: Pick<GeneratedDoc, 'contractPath' | 'contractJson'>,
  options: { requireFile?: boolean } = {},
): boolean {
  if (!existsSync(doc.contractPath)) {
    return options.requireFile === true
  }
  try {
    return readFileSync(doc.contractPath, 'utf-8') !== doc.contractJson
  } catch (_error) {
    return true
  }
}

/**
 * Validate internal consistency between a generated package README and its machine-readable
 * {@link PackageDocContractArtifact} emitted from the same extraction pass.
 */
export function validatePackageDocContractConsistency(
  doc: Pick<GeneratedDoc, 'name' | 'md' | 'contract' | 'entryPoints'>,
): string[] {
  const issues: string[] = []
  if (doc.contract.schemaVersion !== 1) {
    issues.push(`unexpected contract schemaVersion ${String(doc.contract.schemaVersion)}`)
  }
  if (doc.contract.name !== doc.name) {
    issues.push(`contract name "${doc.contract.name}" does not match package "${doc.name}"`)
  }
  if (!doc.md.includes(`# ${doc.name}`)) {
    issues.push(`generated README heading missing package name "${doc.name}"`)
  }
  if (doc.contract.summary.includes('\u2014')) {
    issues.push('contract summary contains prohibited em-dash')
  }
  for (const guarantee of doc.contract.behavioralGuarantees) {
    if (guarantee.includes('\u2014')) {
      issues.push('contract behavioralGuarantees contains prohibited em-dash')
      break
    }
  }
  const expectedSubpaths = (doc.entryPoints ?? []).map((ep) => ep.subpath)
  const actualSubpaths = doc.contract.entryPoints.map((ep) => ep.subpath)
  if (
    expectedSubpaths.length !== actualSubpaths.length ||
    expectedSubpaths.some((sub, idx) => actualSubpaths[idx] !== sub)
  ) {
    issues.push('contract entryPoints drifted from generated entry-point index')
  }
  return issues
}

function extractGuaranteesFromDocSource(source: string | undefined): string[] {
  if (!source) return []
  const lines = source.split('\n')
  const out: string[] = []
  const seen = new Set<string>()
  let inFence = false
  let inGuaranteesLevel: number | null = null
  let current: string[] = []
  let currentIndent: number | null = null
  let parentPrefix: { indent: number; label: string } | null = null

  const flush = (): void => {
    if (current.length === 0) return
    const raw = current.join(' ').trim()
    const paraIndent = currentIndent ?? 0
    current = []
    currentIndent = null
    if (!raw || /^[-•*]\s+\[\s*\]/.test(raw)) return
    const cleaned = stripEmDashes(
      raw
        .replace(/^[-•*]\s+/, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    if (cleaned.length < 12) return
    if (/^[^:]{2,96}:\s*$/.test(cleaned)) {
      parentPrefix = { indent: paraIndent, label: cleaned.replace(/:\s*$/, '').trim() }
      return
    }
    let finalText = cleaned
    if (parentPrefix !== null && paraIndent > parentPrefix.indent) {
      finalText = `${parentPrefix.label}: ${cleaned}`
    } else if (parentPrefix !== null && paraIndent <= parentPrefix.indent) {
      parentPrefix = null
    }
    const key = finalText.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      out.push(finalText)
    }
  }

  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      flush()
      parentPrefix = null
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const heading = /^(#{2,4})\s+(.+?)\s*#*\s*$/.exec(line)
    if (heading) {
      flush()
      parentPrefix = null
      const level = heading[1]!.length
      const title = heading[2]!.replace(/[`*_]/g, '').trim()
      if (/^(?:behavioral\s+guarantees|key\s+contracts)\b/i.test(title)) {
        inGuaranteesLevel = level
      } else if (inGuaranteesLevel !== null && level <= inGuaranteesLevel) {
        inGuaranteesLevel = null
      }
      continue
    }
    if (inGuaranteesLevel === null) {
      if (/^\s*(?:behavioral\s+guarantees|key\s+contracts)\s*:\s*$/i.test(line)) {
        inGuaranteesLevel = 99
      }
      continue
    }
    const indent = line.match(/^[ \t]*/)?.[0].replace(/\t/g, '  ').length ?? 0
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('|')) {
      flush()
      parentPrefix = null
      continue
    }
    if (/^[-•*]\s+/.test(trimmed)) {
      flush()
      currentIndent = indent
      current.push(trimmed)
      continue
    }
    if (currentIndent === null) currentIndent = indent
    current.push(trimmed)
  }
  flush()
  return out
}

function normalizeFirstExampleCode(rawExample: string | undefined): string | undefined {
  if (!rawExample) return undefined
  const trimmed = rawExample.trim()
  if (!trimmed) return undefined
  const fenceMatch = /^```[^\n]*\n([\s\S]*?)```$/.exec(trimmed)
  const code = (fenceMatch?.[1] ?? trimmed).trim()
  return code ? stripCommentEmDashes(code) : undefined
}

/**
 * Build a machine-readable {@link PackageDocContractArtifact} from the same
 * `(ExtractedModule, RegistryEntry, PackageJson)` inputs used to generate README.md.
 */
export function buildPackageDocContractArtifact(
  name: string,
  extracted: ExtractedModule,
  entry: RegistryEntry,
  pkgJson: PackageJson,
  entryPoints: EntryPointIndexItem[],
  coreInterfaceEntry?: RegistryEntry,
): PackageDocContractArtifact {
  const summary = stripEmDashes((extracted.description || entry.description || '').trim())
  const firstExample = normalizeFirstExampleCode(extracted.examples?.[0])
  const guarantees: string[] = []
  const seenGuarantee = new Set<string>()
  const pushGuarantees = (items: readonly string[]): void => {
    for (const g of items) {
      const key = g.toLowerCase()
      if (!seenGuarantee.has(key)) {
        seenGuarantee.add(key)
        guarantees.push(g)
      }
    }
  }
  pushGuarantees(extractGuaranteesFromDocSource(extracted.description))
  pushGuarantees(extractGuaranteesFromDocSource(extracted.remarks))
  for (const sub of extracted.subpaths ?? []) {
    pushGuarantees(extractGuaranteesFromDocSource(sub.description))
    pushGuarantees(extractGuaranteesFromDocSource(sub.remarks))
  }
  const exportsList: PackageDocContractExport[] = extracted.exports.map((exp) => ({
    name: exp.name,
    kind: exp.kind,
    ...(exp.signature ? { signature: stripCommentEmDashes(exp.signature) } : {}),
    ...(exp.declaration ? { declaration: stripCommentEmDashes(exp.declaration) } : {}),
    ...(exp.description ? { description: stripEmDashes(exp.description.trim()) } : {}),
    ...(exp.sourceFile ? { sourceFile: exp.sourceFile } : {}),
    ...(exp.deprecated ? { deprecated: true } : {}),
  }))
  const wiringPlan = planPackageWiring(name, entry, coreInterfaceEntry)
  const wiring = wiringInfoFromPlan(wiringPlan)
  return {
    schemaVersion: 1,
    name,
    version: pkgJson.version ?? '0.0.0',
    summary,
    entryPoints,
    exports: exportsList,
    ...(firstExample ? { firstExample } : {}),
    behavioralGuarantees: guarantees,
    ...(wiring ? { wiring } : {}),
  }
}

/**
 * The registry the docs are generated from: the installable catalog plus the
 * declarations awaiting their first release (`pendingPackages`). A pending
 * package is source in this tree like any other: its README ships with its
 * first publish, and the packages it translates or re-exports name it. The
 * release moves entries between the two maps, so docs that read only
 * `packages` changed with each move and never checked a first publish. Keep the
 * canonical registry order so provider tables are stable before and after release.
 * An entry in both maps keeps its installable declaration.
 *
 * @param registry - The registry as read.
 * @returns The same registry with every pending package in `packages`.
 */
export function documentedRegistry(registry: Registry): Registry {
  const pending = registry.pendingPackages ?? {}
  if (Object.keys(pending).length === 0) return registry
  const packages = Object.fromEntries(
    Object.entries({ ...pending, ...registry.packages }).sort(([a], [b]) => a.localeCompare(b)),
  )
  return { ...registry, packages }
}

/**
 * Resolve a feature package's companion locale bond, if one exists. Tries the
 * exact suffix first, then with a trailing framework suffix stripped — locale
 * bonds are framework-agnostic, so a feature like
 * `@molecule/app-oauth-buttons-react` has companion
 * `@molecule/app-locales-oauth-buttons` (no `-react`). Same rule as
 * `resolveLocalePackages()` so docs and scaffolding never disagree.
 *
 * @param name - Feature package name
 * @param entry - The feature package's registry entry
 * @param registry - Full raw registry
 * @returns The companion locale package name, or undefined if none exists
 */
export function companionLocaleFor(
  name: string,
  entry: RegistryEntry,
  registry: Registry,
): string | undefined {
  const localeMatch = name.match(/^@molecule\/(api|app)-(.+)$/)
  if (!localeMatch || entry.type === 'locales') return undefined
  const [, stack, rest] = localeMatch
  const fwBase = stripFrameworkSuffix(rest)
  for (const suffix of fwBase ? [rest, fwBase] : [rest]) {
    const localeName = `@molecule/${stack}-locales-${suffix}`
    if (registry.packages[localeName]) return localeName
  }
  return undefined
}

/** Directories never scanned for re-exports: generated output and installed packages. */
const REEXPORT_SKIP_DIRS = new Set(['node_modules', 'dist'])

/**
 * A package's source re-exports another package's API, so its README embeds that
 * package's documentation: `@molecule/app-react-native` does `export * from
 * '@molecule/app-react'`, and api-resource's utilities barrel re-exports
 * `@molecule/api-utilities-validation`. A change to the re-exported package
 * therefore changes the re-exporter's README without touching its worktree — how
 * `react-native/README.md` drifted past the pre-commit hook on 2026-08-29.
 *
 * Discovered by reading the tree's own sources, NOT through `git grep`. The
 * relation decides which packages a scoped docs check must include, so it has to
 * be read from the SAME tree the docs are generated from — and that tree is not
 * always a git checkout. The release's gates generate from `git archive HEAD`
 * into `.release-committed/`, where `git grep` found nothing at all: it ran
 * against the surrounding workspace repo (which tracks no file under that
 * directory) and reported zero re-exports instead of failing, silently narrowing
 * the gate — and outright crashing with `fatal: not a git repository` when the
 * export sat outside any repo. Reading the sources has neither failure mode, and
 * uses the existing single filesystem walk over the source tree.
 *
 * TypeScript's parser also resolves the ordinary import-then-local-export shape:
 * `import type { Client } from '@molecule/app-auth'; export type { Client }`.
 * Framework bindings use this shape to publish core interfaces in their own
 * READMEs. Named aliases and multiline exports retain the same dependency.
 * Private imports do not add dependencies: only actual export declarations do.
 *
 * @param registry - Full raw registry (package name → repo-relative path).
 * @param moleculeDir - Absolute path of the molecule tree to read.
 * @returns Map of re-exported package name → the packages that embed it.
 * @throws When the tree has no `packages/` directory — a silently empty relation
 *   would weaken the check instead of failing it.
 */
export function discoverReexporters(
  registry: Registry,
  moleculeDir: string,
): Map<string, string[]> {
  const packagesRoot = join(moleculeDir, 'packages')
  if (!existsSync(packagesRoot) || !statSync(packagesRoot).isDirectory()) {
    throw new Error(`no packages/ directory under ${moleculeDir} — cannot discover re-exports`)
  }

  const nameByPath = new Map<string, string>()
  for (const [name, entry] of Object.entries(registry.packages)) {
    nameByPath.set(entry.path.replace(/\/+$/, ''), name)
  }

  const files: string[] = []
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (!REEXPORT_SKIP_DIRS.has(entry.name)) walk(path)
      } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))) {
        files.push(path)
      }
    }
  }
  walk(packagesRoot)

  const byTarget = new Map<string, string[]>()
  // A subpath still belongs to the registered package. Scope regeneration by
  // that owner, rather than silently dropping `@molecule/name/settings`.
  const registeredPackageOf = (specifier: string): string | undefined => {
    if (registry.packages[specifier]) return specifier
    const name = specifier
      .split('/')
      .slice(0, specifier.startsWith('@') ? 2 : 1)
      .join('/')
    return registry.packages[name] ? name : undefined
  }
  for (const file of files) {
    if (!file.includes(`${sep}src${sep}`)) continue
    const reexporter = nameByPath.get(
      relative(moleculeDir, file)
        .replace(/\/src\/.*$/, '')
        .replace(/\\/g, '/'),
    )
    if (!reexporter) continue
    const text = readFileSync(file, 'utf-8')
    if (!text.includes('@molecule/')) continue
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
    const imports = new Map<string, string>()
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
        continue
      const target = registeredPackageOf(statement.moduleSpecifier.text)
      if (!target) continue
      const clause = statement.importClause
      if (clause?.name) imports.set(clause.name.text, target)
      const bindings = clause?.namedBindings
      if (bindings && ts.isNamespaceImport(bindings)) imports.set(bindings.name.text, target)
      if (bindings && ts.isNamedImports(bindings))
        for (const binding of bindings.elements) imports.set(binding.name.text, target)
    }
    const targets = new Set<string>()
    for (const statement of source.statements) {
      if (!ts.isExportDeclaration(statement)) continue
      if (statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)) {
        const target = registeredPackageOf(statement.moduleSpecifier.text)
        if (target) targets.add(target)
      } else if (statement.exportClause && ts.isNamedExports(statement.exportClause)) {
        for (const binding of statement.exportClause.elements) {
          const target = imports.get((binding.propertyName ?? binding.name).text)
          if (target) targets.add(target)
        }
      }
    }
    for (const target of targets) {
      if (!target || target === reexporter || !registry.packages[target]) continue
      const list: string[] = byTarget.get(target) ?? []
      if (!list.includes(reexporter)) list.push(reexporter)
      byTarget.set(target, list)
    }
  }
  return byTarget
}

/** A `@molecule/<name>` mention: not a glob (`@molecule/api-*`) or a placeholder (`@molecule/{stack}-x`). */
const PACKAGE_MENTION = /@molecule\/([a-z0-9][a-z0-9-]*[a-z0-9])(?![a-z0-9-]|\*|\/\*)/g

/**
 * The `@molecule/<name>` mentions in a README that name no package in the docs registry, sorted.
 * A reader, most often an agent, runs `mlcl docs` or `npm install` on each name it is shown, so a
 * name that does not exist costs it a failed command and a search (harness eval `add`, 2026-11-23:
 * Codex ran `npx mlcl docs @molecule/utilities-files` after body-parser-express named it).
 *
 * @param md - Generated README text.
 * @param known - Every documented package name (`documentedRegistry(registry).packages`).
 * @returns The names that are not packages.
 */
export function unknownPackageMentions(md: string, known: ReadonlySet<string>): string[] {
  const unknown = new Set<string>()
  for (const match of md.matchAll(PACKAGE_MENTION)) {
    const name = `@molecule/${match[1]}`
    if (!known.has(name)) unknown.add(name)
  }
  return [...unknown].sort()
}

/**
 * Generate README.md content for the given packages (every registry package
 * when `packageNames` is omitted). Pure generation — callers decide whether to
 * write, diff, or check. Packages whose directory has no package.json are
 * skipped. Cross-package inputs (provider lists, companion locales, a core's
 * inherited `@e2e` text) always resolve against the FULL registry, so a scoped
 * call produces the same bytes a full regeneration would.
 *
 * Output is run through Prettier (markdown parser, config resolved from the
 * target path) before it is returned, so a generated doc is byte-identical to
 * what `prettier --check` expects. Without this the generator was the one writer
 * in the repo exempt from the formatting standard, and every README.md was
 * unformatted — invisible only because `*.md` was `.prettierignore`d.
 *
 * @param registry - Full raw registry (all packages, not just the scoped set)
 * @param moleculeDir - Absolute path to the molecule repo root
 * @param packageNames - Optional package-name scope; omit for the whole fleet
 * @returns Generated docs in registry order
 * @throws {Error} When a generated README names a `@molecule/*` package the registry does not have
 *   (`unknownPackageMentions`): every such README and name, with the fix.
 */
export async function generateDocs(
  registry: Registry,
  moleculeDir: string,
  packageNames?: Iterable<string>,
): Promise<GeneratedDoc[]> {
  registry = documentedRegistry(registry)
  const scope = packageNames ? new Set(packageNames) : undefined
  const entries = Object.entries(registry.packages).filter(([name]) => !scope || scope.has(name))
  // Resolve every sibling against THIS tree, even during scoped generation.
  // An index/archive export's node_modules can link to a different live tree
  // whose built declarations (and uncommitted source) are not documentation inputs.
  const sourcePackages = new Map(
    Object.entries(registry.packages)
      .filter(([, entry]) => existsSync(join(moleculeDir, entry.path, 'package.json')))
      .map(([name, entry]) => [name, join(moleculeDir, entry.path)]),
  )

  // Build a provider lookup: core package name -> list of providers
  const providersByCore = new Map<string, Array<{ name: string; entry: RegistryEntry }>>()
  for (const [name, entry] of Object.entries(registry.packages)) {
    if (entry.implements) {
      const existing = providersByCore.get(entry.implements) ?? []
      existing.push({ name, entry })
      providersByCore.set(entry.implements, existing)
    }
  }

  // Find bond infrastructure package names (for named bond wiring examples)
  const apiBondPkg = Object.entries(registry.packages).find(
    ([, e]) => e.type === 'infrastructure' && e.category === 'bond' && e.stack === 'api',
  )?.[0]
  const appBondPkg = Object.entries(registry.packages).find(
    ([, e]) => e.type === 'infrastructure' && e.category === 'bond' && e.stack === 'app',
  )?.[0]

  // All known package names — lets locale docs resolve the real (possibly
  // framework-suffixed) feature they translate.
  const knownPackages = new Set(Object.keys(registry.packages))

  // One read-only generation needs each package's API only once: its own
  // README and providers inheriting its @e2e text use the same extraction.
  // Keep this Map local so the next generation observes changed source.
  const session = createApiExtractionSession(sourcePackages)
  const extractedByPath = new Map<string, ExtractedModule>()
  const getExtracted = (entry: RegistryEntry): ExtractedModule => {
    let extracted = extractedByPath.get(entry.path)
    if (!extracted) {
      extracted = extractPackageApi(join(moleculeDir, entry.path), {
        rootDir: moleculeDir,
        sourcePackages,
        session,
      })
      extractedByPath.set(entry.path, extracted)
    }
    return extracted
  }

  const docs: GeneratedDoc[] = []
  const misnamed: string[] = []

  for (const [name, entry] of entries) {
    const pkgDir = join(moleculeDir, entry.path)
    const pkgJsonPath = join(pkgDir, 'package.json')

    if (!existsSync(pkgJsonPath)) continue

    const pkgJson: PackageJson = JSON.parse(readFileSync(pkgJsonPath, 'utf-8'))

    // Extract API from source. `rootDir` is the tree being documented (molecule's
    // own root) anchors section order; sourcePackages keeps sibling resolution
    // in the same tree. Neither depends on the live checkout's build output.
    const extracted = getExtracted(entry)

    const companionLocale = companionLocaleFor(name, entry, registry)

    // Look up core interface entry for provider packages (to derive setter names)
    let coreInterfaceEntry: RegistryEntry | undefined
    let coreInterfaceName: string | undefined
    if (entry.implements && registry.packages[entry.implements]) {
      coreInterfaceName = entry.implements
      coreInterfaceEntry = registry.packages[entry.implements]
    }

    // Select the correct bond package based on stack
    const bondPkg = entry.stack === 'app' ? appBondPkg : apiBondPkg

    // Providers without their own @e2e inherit the core interface's
    const coreE2e =
      !extracted.e2e && coreInterfaceName && coreInterfaceEntry
        ? getExtracted(coreInterfaceEntry).e2e
        : undefined

    const md = generateMoleculeMd(extracted, entry, pkgJson, {
      providers: providersByCore.get(name),
      companionLocale,
      moleculeDir,
      coreInterfaceEntry,
      coreInterfaceName,
      coreE2e,
      bondPkg,
      knownPackages,
    })

    const unknown = unknownPackageMentions(md, knownPackages)
    if (unknown.length) misnamed.push(`  ${entry.path}/README.md (${name}): ${unknown.join(', ')}`)

    const readmePath = join(pkgDir, 'README.md')
    const contractPath = join(pkgDir, PACKAGE_DOC_CONTRACT_FILENAME)
    const entryPoints = buildEntryPointIndex(name, extracted)
    const contract = buildPackageDocContractArtifact(
      name,
      extracted,
      entry,
      pkgJson,
      entryPoints,
      coreInterfaceEntry,
    )
    const contractJson = serializePackageDocContractArtifact(contract)
    const contractDigest = computePackageDocContractDigest(contract)
    docs.push({
      name,
      entry,
      readmePath,
      md: await formatGeneratedMarkdown(md, readmePath),
      ...(entryPoints.length > 0 ? { entryPoints } : {}),
      contract,
      contractPath,
      contractJson,
      contractDigest,
    })
  }

  if (misnamed.length)
    throw new Error(
      [
        'These READMEs name @molecule packages that registry.json does not have:',
        ...misnamed,
        `Use the real name (\`${CLI_COMMAND} search <capability>\` finds it) in the package JSDoc or registry description,`,
        'or describe the thing without a package name. A package added in this change needs its registry entry.',
      ].join('\n'),
    )

  return docs
}
