/**
 * `mlcl docs <package...>`: read a `@molecule/*` package's installed TypeScript contract or README
 * without printing a whole generated README.
 *
 * Parity with MCP `read_package_doc` via the shared contract engine:
 * - `--view contract` (or implicit when `--symbols`/`--members` are passed): resolves the
 *   installed package's exact TypeScript signatures, direct input/output types, member contracts,
 *   subpaths (`--subpath` or inline `pkg/subpath`), and concise runtime behavior notes.
 * - `--view doc` (default without `--symbols`/`--members`): returns a short README whole, a long
 *   README as overview + Quick Start + section index, `--section` in full, or `--search` matches.
 * - Coalesces repeated `(package, subpath)` requests, waits boundedly when an active project
 *   install lock is held, and honors combined contract + `--section`/`--search` selectors.
 *
 * @module
 */

import { Args, Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'

import {
  type BatchDeclarationLedger,
  clampDocMaxChars,
  CONTRACT_BATCH_HARD_MAX_CHARS,
  CONTRACT_BATCH_MAX_CHARS,
  CONTRACT_EXPLICIT_BATCH_DEFAULT_MAX_CHARS,
  CONTRACT_SINGLE_HARD_MAX_CHARS,
  CONTRACT_SINGLE_MAX_CHARS,
  DOC_ALLOWANCE_BARE_PROSPECTIVE,
  DOC_ALLOWANCE_TYPES_VIEW,
  DOC_BATCH_HARD_MAX_CHARS,
  DOC_MAX_CHARS_HARD_CAP,
  DOC_MAX_SELECTORS,
  DOC_SERIALIZED_TYPES_SINGLE_BYTES,
  DOC_TRANSPORT_MAX_CHARS,
  extractImportSpecifiersFromCode,
  extractQuickStartImportSymbols,
  findClosestReadmeHeadings,
  fingerprintContractBlock,
  type MissingSymbolOwner,
  type NormalizedPackageDocRequest,
  normalizePackageDocRequests,
  normalizePackageSpecifier,
  type PackageContract,
  type PackageDocReferencesMode,
  type PackageDocView,
  type PackageWiringInfo,
  paginateTextWithContinuationCursor,
  type RawPackageDocRequest,
  resolveDocBatchBudgets,
  SCALAR_DOC_DEFAULT_MAX_CHARS,
  SCALAR_DOC_FULL_MAX_CHARS,
  stripCommentEmDashes,
  validateDocPageRequest,
} from '../lib/package-contract.js'
import {
  estimateContractRequiredFloor,
  formatContractInheritedSummary,
  type JointBatchDocItem,
  renderJointDocBatch,
  renderPackageContractsBatch,
} from '../lib/package-contract-renderer.js'
import {
  inspectInstalledPackageSubpaths,
  type PackageTypesViewResult,
  type RegistrySymbolMetaLike,
  resolveLocalOverlayPackageDoc,
  resolvePackageContract,
  resolvePackageContractAsync,
  resolvePackageTypesView,
  resolvePackageTypesViewAsync,
  waitForActiveProjectInstall,
} from '../lib/package-contract-resolver.js'
import { fetchPublishedReadme, localPackageDoc, npmRegistryUrl } from '../lib/package-doc-files.js'
import { parseDocSearch, searchPackageDoc } from '../lib/package-doc-search.js'
import {
  BATCH_DOC_DEFAULT_MAX_CHARS,
  boundedAtCleanBoundary,
  estimateProspectiveReadmeFloor,
  extractAvailableSectionHeadings,
  extractDocumentedSubpathsFromReadme,
  extractSubpathDocSection,
  formatCompactMissingSectionResponse,
  packageDocView,
  paginateDocAtCleanBoundary,
  repackWholeUnitsForSerializedBudget,
  stripGeneratedReferenceBoilerplate,
} from '../lib/package-doc-view.js'
import { planPackageWiring, wiringInfoFromPlan } from '../lib/package-wiring-plan.js'
import { getRawRegistry } from '../lib/registry.js'

/** The most packages one call reads. */
const MAX_PACKAGES = 8

/** How long the npm request for a package that is not installed may take. */
const NPM_TIMEOUT_MS = 15_000

/** One package's docs, as `--json` prints them. */
interface PackageDocResult {
  package: string
  importPath?: string
  subpath?: string
  view?: 'contract' | 'types' | 'doc'
  source: 'installed' | 'local-overlay' | 'npm' | null
  version?: string
  overlayDigest?: string
  deliveredSymbols?: string[]
  remainingSymbols?: string[]
  omittedReferencedTypes?: string[]
  missingSymbols?: string[]
  missingSymbolOwners?: Record<string, MissingSymbolOwner[]>
  truncated?: boolean
  nextRequest?: Record<string, unknown>
  found: boolean
  text: string
}

function getRegistryPackagesSafe(): Readonly<Record<string, RegistrySymbolMetaLike>> | undefined {
  try {
    return getRawRegistry().packages as Readonly<Record<string, RegistrySymbolMetaLike>>
  } catch (_error) {
    return undefined
  }
}

/**
 * A package's published README and latest version, from the registry npm uses in the current
 * directory ({@link npmRegistryUrl}).
 *
 * @param name - The package name without its scope.
 * @returns The README and version, or null when npm has no README for it.
 */
async function publishedReadme(name: string): Promise<{ readme: string; version?: string } | null> {
  return fetchPublishedReadme(name, {
    timeoutMs: NPM_TIMEOUT_MS,
    registry: npmRegistryUrl(process.env, process.cwd()),
  })
}

/** npm's name shape, one path segment: a word outside it cannot be a package name. */
const PACKAGE_NAME = /^[a-z0-9][a-z0-9._-]*$/

/**
 * A word that names a package (with optional inline subpath): the `@scope/pkg` form, or npm's
 * name shape with a hyphen, which every `@molecule/*` name has (`api-database`, `eslint-config`).
 * `translations` in an unquoted `--section Editing translations` is a word of the heading.
 *
 * @param word - One argument.
 * @returns Whether it names a package.
 */
function namesPackage(word: string): boolean {
  if (word.startsWith('@')) {
    return normalizePackageSpecifier(word).valid
  }
  const base = word.split('/')[0] ?? ''
  if (!base.includes('-') || !PACKAGE_NAME.test(base)) return false
  return normalizePackageSpecifier(word, undefined, { defaultScope: '@molecule' }).valid
}

/**
 * Split repeated or comma-separated `--symbols` / `--members` flag values into a clean list.
 */
function parseIdentifierList(
  rawValues: readonly string[] | undefined,
  flagName: string,
): string[] | undefined {
  if (!rawValues || rawValues.length === 0) return undefined
  const out: string[] = []
  for (const raw of rawValues) {
    for (const piece of raw.split(',')) {
      const clean = piece.trim()
      if (!clean) continue
      if (clean.length > 120) {
        throw new Error(`--${flagName} entries must be at most 120 characters.`)
      }
      if (!out.includes(clean)) out.push(clean)
    }
  }
  if (out.length === 0) {
    throw new Error(`--${flagName} requires at least one non-empty identifier.`)
  }
  if (out.length > DOC_MAX_SELECTORS) {
    throw new Error(`--${flagName} accepts at most ${DOC_MAX_SELECTORS} unique identifiers.`)
  }
  return out
}

/**
 * A section name the shell split into words. `mlcl docs api-uploads --section Quick Start` reached
 * the command as the section `Quick` and a second package `Start`, which it refused (harness eval
 * `add`, 2026-11-25, Codex). The words right after a `--section` value that do not name a package
 * ({@link namesPackage}) continue it.
 *
 * @param raw - The command's raw arguments.
 * @param sections - The parsed `--section` values.
 * @param positional - The parsed package arguments.
 * @returns The sections and the package arguments without the words that belong to them.
 */
function joinSplitSections(
  raw: readonly string[],
  sections: readonly string[] | undefined,
  positional: readonly string[],
): { sections: string[] | undefined; names: string[] } {
  const names = [...positional]
  if (!sections || sections.length === 0) return { sections: undefined, names }
  const out = [...sections]
  let sectionIdx = 0
  for (let at = 0; at < raw.length && sectionIdx < out.length; at++) {
    const arg = raw[at]!
    if (arg !== '--section' && !arg.startsWith('--section=')) continue
    const words: string[] = []
    for (let i = arg === '--section' ? at + 2 : at + 1; i < raw.length; i++) {
      const word = raw[i]!
      if (word.startsWith('-') || namesPackage(word)) break
      words.push(word)
      const posIdx = names.lastIndexOf(word)
      if (posIdx >= 0) names.splice(posIdx, 1)
    }
    if (words.length > 0) {
      out[sectionIdx] = [out[sectionIdx]!, ...words].join(' ')
    }
    sectionIdx++
  }
  return { sections: out, names }
}

/** Look up optional wiring, runnable example, and verified Quick Start priority symbols from the local registry. */
function registryMetadataForContract(
  pkgName: string,
  importPath: string,
  includeExample: boolean,
  targetSymbols?: readonly string[],
): {
  wiring?: PackageWiringInfo
  example?: PackageContract['example']
  prioritySymbols?: string[]
} {
  try {
    const registry = getRawRegistry()
    const entry = registry.packages[pkgName]
    if (!entry) return {}
    const isSubpath = importPath !== pkgName
    const core = entry.implements
    const coreEntry = core ? registry.packages[core] : undefined
    const plan = planPackageWiring(pkgName, entry, coreEntry)
    const wiring = wiringInfoFromPlan(plan)
    const providerExports = entry.exports ?? []
    const factory = !isSubpath
      ? (providerExports.find((sym) => sym === 'createProvider') ??
        providerExports.find((sym) =>
          /^create[A-Z].*(?:Router|Handlers|Provider|Client)$/.test(sym),
        ) ??
        providerExports.find((sym) => /^create[A-Z]/.test(sym)))
      : undefined
    const qsSource = entry.quickStart ? pkgName : coreEntry?.quickStart ? core! : undefined
    const qsCode = entry.quickStart ?? coreEntry?.quickStart
    const matchesImportPath = Boolean(
      qsCode && (!isSubpath || extractImportSpecifiersFromCode(qsCode).includes(importPath)),
    )
    const matchesTarget =
      !targetSymbols?.length ||
      Boolean(
        qsCode &&
        targetSymbols.some((sym) =>
          new RegExp(`\\b${sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(qsCode),
        ),
      )
    const rawEntryVersion = (entry as { version?: unknown }).version
    const entryVersion = typeof rawEntryVersion === 'string' ? rawEntryVersion : undefined
    const example =
      includeExample && matchesImportPath && matchesTarget && qsSource && qsCode?.trim()
        ? {
            sourcePackage: qsSource,
            importPath: isSubpath ? importPath : qsSource,
            ...(entryVersion ? { version: entryVersion } : {}),
            source: 'registry' as const,
            code: stripCommentEmDashes(qsCode),
          }
        : undefined
    const prioritySymbols: string[] = []
    if (qsCode && matchesImportPath) {
      for (const sym of extractQuickStartImportSymbols(qsCode, importPath).values) {
        if (!prioritySymbols.includes(sym)) prioritySymbols.push(sym)
      }
    }
    if (!isSubpath) {
      if (factory && !prioritySymbols.includes(factory)) prioritySymbols.push(factory)
      for (const sym of providerExports) {
        if (
          /^create[A-Z].*(?:Router|Handlers|Provider|Client)$/.test(sym) &&
          !prioritySymbols.includes(sym)
        ) {
          prioritySymbols.push(sym)
        }
      }
    }
    return {
      wiring,
      example,
      ...(prioritySymbols.length > 0 ? { prioritySymbols } : {}),
    }
  } catch (_error) {
    return {}
  }
}

export default class Docs extends Command {
  static override description =
    "Read a @molecule/* package's installed TypeScript contract (`--view contract`) or bounded README (`--section` / `--search`)"

  static override examples = [
    '<%= config.bin %> docs @molecule/api-database',
    '<%= config.bin %> docs @molecule/api-resource-article --view contract',
    '<%= config.bin %> docs @molecule/app-ui --view types --symbols UIClassMap',
    '<%= config.bin %> docs @molecule/api-resource-article --subpath ./express --symbols createArticleRouter',
    '<%= config.bin %> docs @molecule/app-react --symbols useTranslation --members locale,formatDate',
    '<%= config.bin %> docs api-database --section findMany',
    '<%= config.bin %> docs @molecule/api-payments-stripe --search webhook',
    '<%= config.bin %> docs api-database app-ui --json',
  ]

  static override args = {
    packages: Args.string({
      description: `Package names or subpaths, with or without the @molecule/ scope (up to ${MAX_PACKAGES})`,
      required: true,
    }),
  }

  static override strict = false

  static override flags = {
    view: Flags.string({
      description:
        'Output view mode: "contract" (installed TypeScript contract), "types" (comment-stripped TypeScript declarations + compact behavior/wiring), "doc" (bounded README), or "full" (expanded README)',
      options: ['contract', 'types', 'doc', 'full'],
    }),
    references: Flags.string({
      description:
        'Reference expansion mode for contract/types views: "default" (semantic depth-1 boundary) or "transitive" (full closure)',
      options: ['default', 'transitive'],
    }),
    'max-chars': Flags.integer({
      description: `Optional character budget ceiling (500-${DOC_TRANSPORT_MAX_CHARS}); omit for complete contracts within transport limits`,
      min: 1,
    }),
    version: Flags.string({
      description: 'Optional expected package version for version-bound continuations',
    }),
    page: Flags.integer({
      description: '1-indexed page number for deterministic --view full pagination (1+)',
      min: 1,
    }),
    cursor: Flags.string({
      description: 'Opaque continuation cursor returned when output hits the transport ceiling',
    }),
    symbols: Flags.string({
      description:
        'Exported symbol(s) to resolve in contract view (comma-separated or repeat flag)',
      multiple: true,
      multipleNonGreedy: true,
    }),
    members: Flags.string({
      description:
        'Member name(s) to inspect on selected contract symbols (comma-separated or repeat flag)',
      multiple: true,
      multipleNonGreedy: true,
    }),
    subpath: Flags.string({
      description: 'Package export subpath (e.g. ./express or express)',
    }),
    section: Flags.string({
      description: 'A heading, or an exported function or type, to print in full (repeatable)',
      multiple: true,
      multipleNonGreedy: true,
    }),
    search: Flags.string({
      description:
        'A literal term to find in the README and type declarations (repeat for up to 6)',
      multiple: true,
      multipleNonGreedy: true,
    }),
    json: Flags.boolean({
      description: 'Print one JSON array, one entry per package',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { argv, flags } = await this.parse(Docs)
    const split = joinSplitSections(this.argv, flags.section, argv as string[])
    const sections = split.sections
    const rawNames = split.names.map((name) => name.trim()).filter(Boolean)
    if (rawNames.length === 0)
      this.error(`Name a package to read: ${CLI_COMMAND} docs @molecule/<name> --view contract`, {
        exit: 2,
      })
    if (rawNames.length > MAX_PACKAGES)
      this.error(`Read at most ${MAX_PACKAGES} packages at once.`, { exit: 2 })

    let symbols: string[] | undefined
    let members: string[] | undefined
    try {
      symbols = parseIdentifierList(flags.symbols, 'symbols')
      members = parseIdentifierList(flags.members, 'members')
    } catch (error) {
      this.error(error instanceof Error ? error.message : String(error), { exit: 2 })
    }

    let search: string[] | undefined
    if (flags.search) {
      try {
        search = parseDocSearch(flags.search.length === 1 ? flags.search[0] : flags.search)
      } catch (error) {
        this.error(error instanceof Error ? error.message : String(error), { exit: 2 })
      }
    }

    const viewFlag = flags.view as PackageDocView | undefined
    const referencesFlag = flags.references as PackageDocReferencesMode | undefined
    const rawMaxCharsFlag = flags['max-chars']
    const pageFlag = flags.page
    const cursorFlag = flags.cursor?.trim() || undefined
    const versionFlag = flags.version?.trim() || undefined
    const pageCheck = validateDocPageRequest({
      page: pageFlag,
      view: viewFlag,
      isBatchCall: rawNames.length > 1,
      toolStyle: 'cli',
    })
    if (!pageCheck.ok) {
      this.error(pageCheck.error, { exit: 2 })
    }
    const rawInputs: RawPackageDocRequest[] = rawNames.map((rawName) => ({
      name: rawName,
      subpath: flags.subpath,
      view: viewFlag,
      ...(referencesFlag ? { references: referencesFlag } : {}),
      ...(versionFlag ? { version: versionFlag } : {}),
      symbols,
      members,
      sections,
      search,
    }))

    for (const req of rawInputs) {
      const spec = normalizePackageSpecifier(req.name, req.subpath, { defaultScope: '@molecule' })
      if (!spec.valid) {
        this.error(spec.error ?? `"${req.name}" is not a valid package specifier.`, { exit: 2 })
      }
    }

    const normalized = normalizePackageDocRequests(rawInputs, { defaultScope: '@molecule' })
    const singleHardCap =
      viewFlag === 'types' ? DOC_SERIALIZED_TYPES_SINGLE_BYTES : DOC_MAX_CHARS_HARD_CAP
    const maxCharsFlag =
      rawMaxCharsFlag !== undefined
        ? clampDocMaxChars(
            rawMaxCharsFlag,
            normalized.length > 1 ? DOC_BATCH_HARD_MAX_CHARS : singleHardCap,
            normalized.length > 1 ? DOC_BATCH_HARD_MAX_CHARS : singleHardCap,
          )
        : undefined

    // Multi-package non-JSON view (pure contract, types, OR mixed contract/doc): resolve once and allocate
    // jointly via the canonical `renderJointDocBatch` engine shared with MCP `read_package_doc`.
    if (!flags.json && normalized.length > 1) {
      const prepared = await Promise.all(
        normalized.map(async (req) => {
          const short = req.packageName.replace(/^@molecule\//, '')
          const wantsDocToo =
            (!req.includeContract && !req.typesView) ||
            req.sections.length > 0 ||
            req.search.length > 0
          const typesRes = req.typesView
            ? await this.resolveTypesView(req, DOC_ALLOWANCE_TYPES_VIEW)
            : undefined
          const contractRes = req.includeContract
            ? await this.resolveContract(req, DOC_MAX_CHARS_HARD_CAP)
            : undefined
          const docPart = wantsDocToo
            ? await this.readDocPart(short, req.subpath, req.sections, req.search, undefined, {
                preserveOverviewCap: viewFlag !== 'full',
              })
            : undefined
          return { req, short, typesRes, contractRes, docPart }
        }),
      )

      const allPureContract = normalized.every(
        (req) =>
          req.includeContract &&
          !req.typesView &&
          req.sections.length === 0 &&
          req.search.length === 0,
      )
      const budgetRequests = prepared.map(({ req, typesRes, contractRes, docPart }) => {
        const isProspective = req.typesView
          ? typesRes?.kind !== 'types'
          : req.includeContract
            ? contractRes?.kind !== 'contract' && contractRes?.source !== 'installed'
            : docPart?.source === 'npm'
        const requiredFloor =
          typesRes?.kind === 'types'
            ? Math.min(DOC_ALLOWANCE_TYPES_VIEW, typesRes.result.doc.length)
            : contractRes?.kind === 'contract'
              ? contractRes.requiredFloor +
                (req.sections.length > 0 || req.search.length > 0 ? 600 : 0)
              : contractRes?.kind === 'fallback'
                ? contractRes.requiredFloor
                : docPart
                  ? estimateProspectiveReadmeFloor(docPart.text)
                  : undefined
        return {
          ...req,
          prospective: isProspective,
          ...(requiredFloor !== undefined ? { requiredFloor } : {}),
        }
      })
      const {
        totalBudget: batchBudget,
        entryCaps,
        itemAllowances,
        serializedCap,
      } = resolveDocBatchBudgets(budgetRequests, rawMaxCharsFlag, {
        defaultSingle: CONTRACT_SINGLE_MAX_CHARS,
        defaultBatch: allPureContract ? CONTRACT_BATCH_MAX_CHARS : BATCH_DOC_DEFAULT_MAX_CHARS,
        defaultExplicitBatch: CONTRACT_EXPLICIT_BATCH_DEFAULT_MAX_CHARS,
        hardSingle: CONTRACT_SINGLE_HARD_MAX_CHARS,
        hardBatch: CONTRACT_BATCH_HARD_MAX_CHARS,
      })

      let anyMissing = false
      const jointItems: JointBatchDocItem[] = prepared.map(
        ({ req, short, typesRes, contractRes, docPart }, idx) => {
          const wantsDocSupplement = req.sections.length > 0 || req.search.length > 0
          const entryCap = entryCaps[idx]
          const allowance = itemAllowances[idx]
          if (typesRes && !typesRes.found) anyMissing = true
          if (contractRes && !contractRes.found) anyMissing = true
          if (docPart && !docPart.found) anyMissing = true

          if (req.typesView && typesRes) {
            if (typesRes.kind === 'types') {
              let lastHasRemaining =
                typesRes.result.remainingSymbols.length > 0 ||
                typesRes.result.omittedReferencedTypes.length > 0
              return {
                kind: 'types',
                short,
                ...(allowance !== undefined ? { allowance } : {}),
                ...(entryCap !== undefined ? { maxChars: entryCap } : {}),
                estimatedChars: typesRes.result.doc.length,
                hasRemaining: () => lastHasRemaining,
                renderToBudget: (budget: number, batchLedger?: BatchDeclarationLedger) => {
                  const rendered = typesRes.renderToBudget(budget, batchLedger)
                  lastHasRemaining =
                    rendered.remainingSymbols.length > 0 ||
                    rendered.omittedReferencedTypes.length > 0
                  if (!wantsDocSupplement || !docPart) return rendered.doc
                  const docBudget = Math.max(160, budget - rendered.doc.length - 7)
                  const docBody =
                    docPart.text.length > docBudget
                      ? boundedAtCleanBoundary(
                          docPart.text,
                          docBudget,
                          `run ${CLI_COMMAND} docs ${req.importPath} --section "<heading>"`,
                        )
                      : docPart.text
                  return `${rendered.doc}\n\n---\n\n${docBody}`
                },
              }
            }
            const labelVersion = typesRes.version ? `@${typesRes.version}` : ''
            const heading =
              typesRes.source === 'npm'
                ? `## ${req.importPath}${labelVersion} (prospective, Published README from npm)`
                : `## ${req.importPath}`
            return {
              kind: 'doc',
              short,
              heading,
              ...(allowance !== undefined ? { allowance } : {}),
              ...(entryCap !== undefined ? { maxChars: entryCap } : {}),
              estimatedChars: typesRes.estimatedChars,
              renderToBudget: (budget: number) =>
                typesRes.renderToBudget(budget, { inBatch: true }),
            }
          }

          if (req.includeContract && contractRes) {
            if (contractRes.kind === 'contract') {
              return {
                kind: 'contract',
                contract: contractRes.contract,
                ...(allowance !== undefined ? { allowance } : {}),
                ...(entryCap !== undefined ? { maxChars: entryCap } : {}),
                ...(wantsDocSupplement && docPart
                  ? {
                      docSupplement: {
                        estimatedChars: docPart.text.length,
                        renderToBudget: (budget: number) =>
                          docPart.text.length > budget
                            ? boundedAtCleanBoundary(
                                docPart.text,
                                budget,
                                `run ${CLI_COMMAND} docs ${req.importPath} --section "<heading>"`,
                              )
                            : docPart.text,
                      },
                    }
                  : {}),
              }
            }
            const labelVersion = contractRes.version ? `@${contractRes.version}` : ''
            const heading =
              contractRes.source === 'npm'
                ? `## ${req.importPath}${labelVersion} (prospective, Published README from npm)`
                : contractRes.source === 'local-overlay'
                  ? `## ${req.importPath}${labelVersion} (local-overlay)`
                  : `## ${req.importPath}`
            return {
              kind: 'doc',
              short,
              heading,
              ...(allowance !== undefined ? { allowance } : {}),
              ...(entryCap !== undefined ? { maxChars: entryCap } : {}),
              estimatedChars:
                contractRes.estimatedChars +
                (wantsDocSupplement && docPart ? docPart.text.length : 0),
              renderToBudget: (budget: number) => {
                const body = contractRes.renderToBudget(
                  wantsDocSupplement && docPart ? Math.max(200, Math.floor(budget * 0.65)) : budget,
                  { inBatch: true },
                )
                if (!wantsDocSupplement || !docPart) return body
                const docBudget = Math.max(120, budget - body.length - 7)
                const docBody =
                  docPart.text.length > docBudget
                    ? boundedAtCleanBoundary(
                        docPart.text,
                        docBudget,
                        `run ${CLI_COMMAND} docs ${req.importPath} --section "<heading>"`,
                      )
                    : docPart.text
                return `${body}\n\n---\n\n${docBody}`
              },
            }
          }

          const source = docPart?.source ?? null
          const version = docPart?.version
          const from =
            source === 'installed'
              ? 'installed copy'
              : source === 'local-overlay'
                ? `local-overlay${version ? `, ${version}` : ''}`
                : source === 'npm'
                  ? `npm${version ? `, ${version}` : ''}`
                  : 'not found'
          const body = (docPart?.text ?? '').trimEnd()
          return {
            kind: 'doc',
            short,
            heading: `## ${req.importPath} (${from})`,
            ...(allowance !== undefined ? { allowance } : {}),
            ...(entryCap !== undefined ? { maxChars: entryCap } : {}),
            estimatedChars: body.length,
            renderToBudget: (budget: number) =>
              body.length > budget
                ? boundedAtCleanBoundary(
                    body,
                    budget,
                    `run ${CLI_COMMAND} docs ${req.importPath} --section "<heading>"`,
                  )
                : body,
          }
        },
      )

      const renderedBatch = renderJointDocBatch(jointItems, {
        maxChars: Math.min(batchBudget, serializedCap),
        toolStyle: 'cli',
      }).trimEnd()
      if (cursorFlag !== undefined) {
        const paged = paginateTextWithContinuationCursor({
          fullText: renderedBatch,
          pkg: normalized.map((r) => r.importPath).join(','),
          view: viewFlag ?? 'contract',
          selHash: fingerprintContractBlock(JSON.stringify(normalized)),
          maxChars: Math.min(batchBudget, serializedCap),
          cursor: cursorFlag,
          formatHint: (nextCursor) =>
            `Continue with ${CLI_COMMAND} docs ${rawNames.join(' ')} --cursor ${JSON.stringify(nextCursor)}`,
        })
        if (paged.invalidCursor) {
          this.error(paged.error ?? 'Invalid continuation cursor.', { exit: 2 })
        }
        this.log(`${paged.text}\n`)
      } else {
        this.log(`${renderedBatch}\n`)
      }
      if (anyMissing) this.exit(1)
      return
    }

    const results: PackageDocResult[] = []
    // When `--json` + `--max-chars` are both set, reserve JSON envelope + escaping overhead
    // BEFORE rendering contracts/pagination so the final serialized JSON string strictly obeys
    // `serialized.length <= maxChars` without losing member-first priority or paginated bytes.
    const jsonEnvelopeReserve = flags.json && maxCharsFlag !== undefined ? 185 : 0
    for (const req of normalized) {
      results.push(
        await this.readOneNormalized(req, viewFlag, maxCharsFlag, pageFlag, {
          jsonMode: flags.json,
          jsonEnvelopeReserve,
        }),
      )
    }

    if (flags.json) {
      const jsonBudgetInfo = resolveDocBatchBudgets(
        normalized.map((req, idx) => ({
          ...req,
          prospective: results[idx]?.source !== 'installed',
        })),
        rawMaxCharsFlag,
        {
          hardSingle: CONTRACT_SINGLE_HARD_MAX_CHARS,
          hardBatch: CONTRACT_BATCH_HARD_MAX_CHARS,
        },
      )
      if (maxCharsFlag !== undefined) {
        const jsonHardCap =
          normalized.length > 1
            ? DOC_BATCH_HARD_MAX_CHARS
            : viewFlag === 'types'
              ? DOC_SERIALIZED_TYPES_SINGLE_BYTES
              : DOC_MAX_CHARS_HARD_CAP
        const cap = Math.max(500, Math.min(maxCharsFlag, jsonHardCap, jsonBudgetInfo.serializedCap))
        this.log(serializeDocsJsonWithinBudget(results, cap))
      } else if (normalized.length > 1) {
        this.log(serializeDocsJsonWithinBudget(results, jsonBudgetInfo.serializedCap))
      } else if (viewFlag === 'types') {
        this.log(serializeDocsJsonWithinBudget(results, jsonBudgetInfo.serializedCap))
      } else {
        this.log(JSON.stringify(results, null, 2))
      }
    } else if (results.length > 1) {
      // Multi-package non-JSON output (doc or mixed contract+doc): enforce one aggregate budget
      // so `--max-chars 500` across multiple packages NEVER exceeds 500 chars!
      const allProspective = results.every((r) => r.source !== 'installed')
      const budgetRequests = allProspective
        ? normalized.map((req) => ({ ...req, prospective: true }))
        : normalized
      const { totalBudget: batchBudget, entryCaps } = resolveDocBatchBudgets(
        budgetRequests,
        rawMaxCharsFlag,
        {
          defaultSingle: CONTRACT_SINGLE_MAX_CHARS,
          defaultBatch: BATCH_DOC_DEFAULT_MAX_CHARS,
          defaultExplicitBatch: CONTRACT_EXPLICIT_BATCH_DEFAULT_MAX_CHARS,
          hardSingle: CONTRACT_SINGLE_HARD_MAX_CHARS,
          hardBatch: CONTRACT_BATCH_HARD_MAX_CHARS,
          ...(allProspective ? { prospective: true } : {}),
        },
      )
      const jointItems: JointBatchDocItem[] = results.map((result, idx) => {
        const from =
          result.source === 'installed'
            ? 'installed copy'
            : result.source === 'npm'
              ? `npm${result.version ? `, ${result.version}` : ''}`
              : 'not found'
        const title = result.importPath ?? `@molecule/${result.package}`
        const body = result.text.trimEnd()
        const entryCap = entryCaps[idx]
        return {
          kind: 'doc',
          short: result.package,
          heading: `## ${title} (${from})`,
          ...(entryCap !== undefined ? { maxChars: entryCap } : {}),
          estimatedChars: body.length,
          renderToBudget: (budget) =>
            body.length > budget
              ? boundedAtCleanBoundary(
                  body,
                  budget,
                  `run ${CLI_COMMAND} docs ${title} --section "<heading>"`,
                )
              : body,
        }
      })
      this.log(
        `${renderJointDocBatch(jointItems, { maxChars: batchBudget, toolStyle: 'cli' }).trimEnd()}\n`,
      )
    } else {
      for (const result of results) {
        if (
          (result.view === 'contract' || result.view === 'types') &&
          (result.source === 'installed' || result.source === 'local-overlay')
        ) {
          const rawOut = result.text.trimEnd()
          if (cursorFlag !== undefined || rawOut.length > DOC_TRANSPORT_MAX_CHARS) {
            const paged = paginateTextWithContinuationCursor({
              fullText: rawOut,
              pkg: result.importPath ?? `@molecule/${result.package}`,
              ver: result.version ?? '',
              view: result.view,
              selHash: fingerprintContractBlock(JSON.stringify(normalized)),
              maxChars: maxCharsFlag ?? DOC_TRANSPORT_MAX_CHARS,
              cursor: cursorFlag,
              formatHint: (nextCursor) =>
                `Continue with ${CLI_COMMAND} docs ${result.importPath ?? result.package} --cursor ${JSON.stringify(nextCursor)}`,
            })
            if (paged.invalidCursor) {
              this.error(paged.error ?? 'Invalid continuation cursor.', { exit: 2 })
            }
            this.log(`${paged.text}\n`)
          } else {
            this.log(`${rawOut}\n`)
          }
        } else {
          const from =
            result.source === 'installed'
              ? 'installed copy'
              : result.source === 'local-overlay'
                ? `local-overlay${result.version ? `, ${result.version}` : ''}`
                : result.source === 'npm'
                  ? `npm${result.version ? `, ${result.version}` : ''}`
                  : 'not found'
          const title = result.importPath ?? `@molecule/${result.package}`
          const header = `# ${title} (${from})\n\n`
          let body = result.text.trimEnd()
          // When `view === 'full'`, pagination already subtracted `header.length` BEFORE slicing
          // pages so EVERY page recovers 100% of the section without post-clipping data loss!
          if (maxCharsFlag !== undefined && viewFlag !== 'full') {
            const cap = Math.max(500, Math.min(maxCharsFlag, DOC_MAX_CHARS_HARD_CAP))
            const avail = cap - header.length
            if (avail > 80 && body.length > avail) {
              body = boundedAtCleanBoundary(
                body,
                avail,
                `narrow --symbols/--members, --section, or --search (or increase --max-chars)`,
              )
            }
            const combined = `${header}${body}`
            this.log(
              `${(combined.length <= cap ? combined : boundedAtCleanBoundary(combined, cap, `narrow --symbols/--members, --section, or --search`)).trimEnd()}\n`,
            )
          } else {
            this.log(`${header}${body}\n`)
          }
        }
      }
    }
    if (results.some((result) => !result.found)) this.exit(1)
  }

  private async resolveContract(
    req: NormalizedPackageDocRequest,
    maxChars?: number,
  ): Promise<
    | {
        kind: 'contract'
        contract: PackageContract
        naturalChars: number
        requiredFloor: number
        found: boolean
      }
    | {
        kind: 'fallback'
        source: 'installed' | 'local-overlay' | 'npm' | null
        version?: string
        overlayDigest?: string
        found: boolean
        text: string
        estimatedChars: number
        requiredFloor?: number
        renderToBudget: (budget: number, opts?: { inBatch?: boolean }) => string
      }
  > {
    const useExplicitSymbols = !req.autoSelectSymbols && (req.symbols?.length ?? 0) > 0
    const meta = registryMetadataForContract(
      req.packageName,
      req.importPath,
      !useExplicitSymbols && !req.members?.length,
      useExplicitSymbols ? req.symbols : undefined,
    )
    const mergedPriorities = [
      ...(req.autoSelectSymbols && req.symbols ? req.symbols : []),
      ...(meta.prioritySymbols ?? []),
    ]
    const registryPackages = getRegistryPackagesSafe()
    const contract = await resolvePackageContractAsync(
      {
        name: req.packageName,
        subpath: req.subpath,
        ...(useExplicitSymbols ? { symbols: req.symbols } : {}),
        members: req.members,
        ...(req.references ? { references: req.references } : {}),
        ...(mergedPriorities.length > 0 ? { prioritySymbols: mergedPriorities } : {}),
        wiring: meta.wiring,
        example: meta.example,
      },
      { fromDir: process.cwd(), ...(registryPackages ? { registryPackages } : {}) },
    )
    const short = req.packageName.replace(/^@molecule\//, '')
    const isVerifiedLocal = contract.source === 'installed' || contract.source === 'local-overlay'
    const hasNoDecls =
      isVerifiedLocal &&
      contract.symbols.length === 0 &&
      contract.diagnostics.some((d) => d.code === 'no_declarations')
    if (!req.explicitContract && req.subpath === '.' && (!isVerifiedLocal || hasNoDecls)) {
      if (contract.source !== 'local-overlay') {
        const local = localPackageDoc(short, process.cwd())
        if (local?.readme) {
          const readmeText = local.readme
          const cap = maxChars ?? DOC_TRANSPORT_MAX_CHARS
          const renderToBudget = (budget: number, opts?: { inBatch?: boolean }): string =>
            packageDocView(readmeText, {
              sectionHint: `${CLI_COMMAND} docs ${req.packageName} --section "<heading>"`,
              maxChars: budget,
              ...(opts?.inBatch ? { omitTitle: true } : {}),
            }).text
          const textOut = renderToBudget(cap)
          return {
            kind: 'fallback',
            source: 'installed',
            found: true,
            text: textOut,
            estimatedChars: Math.min(readmeText.length, DOC_TRANSPORT_MAX_CHARS),
            requiredFloor: estimateProspectiveReadmeFloor(readmeText),
            renderToBudget,
          }
        }
      }
      if (contract.source === 'local-overlay') {
        const overlay = resolveLocalOverlayPackageDoc(short, '.')
        if (overlay?.readme) {
          const readmeText = overlay.readme
          const cap = maxChars ?? DOC_TRANSPORT_MAX_CHARS
          const renderToBudget = (budget: number, opts?: { inBatch?: boolean }): string =>
            packageDocView(readmeText, {
              sectionHint: `${CLI_COMMAND} docs ${req.packageName} --section "<heading>"`,
              maxChars: budget,
              ...(opts?.inBatch ? { omitTitle: true } : {}),
            }).text
          const textOut = renderToBudget(cap)
          return {
            kind: 'fallback',
            source: 'local-overlay',
            version: overlay.version,
            overlayDigest: overlay.overlayDigest,
            found: true,
            text: textOut,
            estimatedChars: Math.min(readmeText.length, DOC_TRANSPORT_MAX_CHARS),
            requiredFloor: estimateProspectiveReadmeFloor(readmeText),
            renderToBudget,
          }
        }
      }
    }
    if (isVerifiedLocal) {
      const hasFatalDiag = contract.diagnostics.some(
        (d) =>
          d.code === 'missing_subpath' ||
          d.code === 'no_declarations' ||
          d.code === 'invalid_specifier',
      )
      const allRequestedMissing = Boolean(useExplicitSymbols && contract.symbols.length === 0)
      const naturalChars = renderPackageContractsBatch([contract], {
        maxChars: CONTRACT_SINGLE_MAX_CHARS,
        toolStyle: 'cli',
      }).length
      return {
        kind: 'contract',
        contract,
        naturalChars,
        requiredFloor: estimateContractRequiredFloor(contract),
        found: !hasFatalDiag && !allRequestedMissing,
      }
    }
    let published: { readme: string; version?: string } | null
    try {
      published = await publishedReadme(short)
    } catch (error) {
      const msg = `Could not read ${req.packageName} from npm: ${error instanceof Error ? error.message : String(error)}`
      return {
        kind: 'fallback',
        source: null,
        found: false,
        text: msg,
        estimatedChars: msg.length,
        renderToBudget: () => msg,
      }
    }
    if (!published?.readme) {
      const msg = `${req.packageName} is not installed here and npm has no README for it. \`${CLI_COMMAND} search <capability>\` lists the packages.`
      return {
        kind: 'fallback',
        source: null,
        found: false,
        text: msg,
        estimatedChars: msg.length,
        renderToBudget: () => msg,
      }
    }
    // Never substitute root README when an unavailable subpath was requested.
    let targetReadme = published.readme
    if (req.subpath !== '.') {
      const subDoc = extractSubpathDocSection(published.readme, req.subpath)
      if (!subDoc.found || !subDoc.text) {
        const documented = extractDocumentedSubpathsFromReadme(published.readme)
        const availNote =
          documented.length > 0
            ? ` Documented subpaths in published README: ${documented.join(', ')}.`
            : ''
        const missingMsg =
          `Subpath "${req.subpath}" of ${req.packageName} is not installed here and has no dedicated section in the published README.${availNote} ` +
          `Root documentation is not substituted for an unavailable subpath; install ${req.packageName} to verify its package.json exports.`
        return {
          kind: 'fallback',
          source: 'npm',
          version: published.version,
          found: false,
          text: missingMsg,
          estimatedChars: missingMsg.length,
          renderToBudget: () => missingMsg,
        }
      }
      targetReadme = subDoc.text
    }
    const versionTag = published.version ? `@${published.version}` : ''
    const singleNote = `Prospective published README from npm (${req.importPath}${versionTag}).`
    const renderToBudget = (budget: number, opts?: { inBatch?: boolean }): string => {
      const inBatch = opts?.inBatch === true
      const prefix = inBatch ? '' : `${singleNote}\n\n`
      const avail = Math.max(180, budget - prefix.length)
      const body = req.symbols?.length
        ? searchPackageDoc(targetReadme, req.symbols.slice(0, 6), [], undefined, {
            maxTotalChars: avail,
          }).doc
        : packageDocView(targetReadme, {
            sectionHint: `${CLI_COMMAND} docs ${req.importPath} --section "<heading>"`,
            omitSectionIndex: true,
            omitTitle: true,
            maxChars: avail,
          }).text
      const combined = `${prefix}${body}`
      return combined.length > budget
        ? boundedAtCleanBoundary(
            combined,
            budget,
            `run ${CLI_COMMAND} docs ${req.importPath} --section "<heading>"`,
          )
        : combined
    }
    const defaultCap = maxChars ?? DOC_ALLOWANCE_BARE_PROSPECTIVE
    return {
      kind: 'fallback',
      source: 'npm',
      version: published.version,
      found: true,
      text: renderToBudget(defaultCap),
      estimatedChars: Math.min(targetReadme.length, DOC_MAX_CHARS_HARD_CAP),
      requiredFloor: estimateProspectiveReadmeFloor(targetReadme),
      renderToBudget,
    }
  }

  private async readDocPart(
    short: string,
    subpath: string,
    sections: readonly string[],
    search: readonly string[],
    maxChars?: number,
    options: {
      preserveOverviewCap?: boolean
      fullPaginate?: boolean
      page?: number
      pageHint?: (nextPage: number) => string
      outerOverhead?: number
      jsonMode?: boolean
    } = {},
  ): Promise<{
    source: 'installed' | 'local-overlay' | 'npm' | null
    version?: string
    overlayDigest?: string
    found: boolean
    text: string
  }> {
    const pkgName = `@molecule/${short}`
    const importPath = subpath === '.' ? pkgName : `${pkgName}/${subpath.slice(2)}`
    let local = localPackageDoc(short, process.cwd())
    if (!local || local.declarations.length === 0) {
      const waited = await waitForActiveProjectInstall(process.cwd(), {
        untilReady: () => {
          const probe = localPackageDoc(short, process.cwd())
          return Boolean(probe && probe.declarations.length > 0)
        },
      })
      if (waited.waited) {
        local = localPackageDoc(short, process.cwd())
      }
    }
    const installedInfo = inspectInstalledPackageSubpaths(short, process.cwd())
    let source: 'installed' | 'local-overlay' | 'npm' | null = null
    let readme: string | undefined
    let declarations: Array<{ path: string; text: string }> = []
    let note: string | undefined
    let version: string | undefined
    let overlayDigest: string | undefined
    let availableSubpaths: string[] = []

    const renderSubpathContractDoc = (
      targetSubpath: string,
      maxBudget = DOC_TRANSPORT_MAX_CHARS,
    ): string | null => {
      const resolved = resolvePackageContract(
        { name: pkgName, subpath: targetSubpath },
        { fromDir: process.cwd() },
      )
      if (
        (resolved.source !== 'installed' && resolved.source !== 'local-overlay') ||
        resolved.diagnostics.some(
          (d) =>
            d.code === 'missing_subpath' ||
            d.code === 'no_declarations' ||
            d.code === 'invalid_specifier',
        )
      ) {
        return null
      }
      return renderPackageContractsBatch([resolved], { maxChars: maxBudget, toolStyle: 'cli' })
    }

    if (local?.readme || installedInfo) {
      source = 'installed'
      version = installedInfo?.version
      declarations = local?.declarations ?? []
      note = local?.note
      availableSubpaths =
        installedInfo?.availableSubpaths ??
        (local?.readme ? extractDocumentedSubpathsFromReadme(local.readme) : [])
      if (subpath !== '.') {
        const subStatus = installedInfo?.subpathStatus(subpath)
        if (subStatus === 'missing_subpath' || subStatus === 'escaped') {
          const avail = availableSubpaths.length > 0 ? availableSubpaths.join(', ') : '.'
          return {
            source: 'installed',
            ...(version ? { version } : {}),
            found: false,
            text: `Subpath "${subpath}" is not exported by installed ${pkgName}. Available subpaths: ${avail}. Root documentation is not substituted for an unavailable subpath.`,
          }
        }
        const fromReadme = local?.readme
          ? extractSubpathDocSection(local.readme, subpath)
          : { found: false }
        if (fromReadme.found && fromReadme.text) {
          readme = fromReadme.text
        } else {
          const fromContract = renderSubpathContractDoc(
            subpath,
            maxChars ?? DOC_TRANSPORT_MAX_CHARS,
          )
          if (fromContract) {
            readme = fromContract
          } else {
            const avail = availableSubpaths.length > 0 ? availableSubpaths.join(', ') : '.'
            return {
              source: 'installed',
              ...(version ? { version } : {}),
              found: false,
              text: `Subpath "${subpath}" of installed ${pkgName} has no declarations or subpath docs. Available subpaths: ${avail}.`,
            }
          }
        }
      } else {
        readme = local?.readme
      }
    }

    if (!readme) {
      const overlay = resolveLocalOverlayPackageDoc(short, subpath)
      if (overlay) {
        source = 'local-overlay'
        version = overlay.version
        overlayDigest = overlay.overlayDigest
        declarations = overlay.declarations
        availableSubpaths = overlay.availableSubpaths
        note = `Local dev overlay (${pkgName}@${overlay.version}, digest ${overlay.overlayDigest}).`
        if (subpath !== '.') {
          if (overlay.subpathStatus === 'missing_subpath' || overlay.subpathStatus === 'escaped') {
            const avail =
              overlay.availableSubpaths.length > 0 ? overlay.availableSubpaths.join(', ') : '.'
            return {
              source: 'local-overlay',
              version: overlay.version,
              overlayDigest: overlay.overlayDigest,
              found: false,
              text: `Subpath "${subpath}" is not exported by local-overlay ${pkgName}@${overlay.version}. Available subpaths: ${avail}. Root documentation is not substituted for an unavailable subpath.`,
            }
          }
          const fromReadme = overlay.readme
            ? extractSubpathDocSection(overlay.readme, subpath)
            : { found: false }
          if (fromReadme.found && fromReadme.text) {
            readme = fromReadme.text
          } else if (overlay.subpathStatus === 'found') {
            const fromContract = renderSubpathContractDoc(
              subpath,
              maxChars ?? DOC_TRANSPORT_MAX_CHARS,
            )
            if (fromContract) readme = fromContract
          }
          if (!readme) {
            const avail =
              overlay.availableSubpaths.length > 0 ? overlay.availableSubpaths.join(', ') : '.'
            return {
              source: 'local-overlay',
              version: overlay.version,
              overlayDigest: overlay.overlayDigest,
              found: false,
              text: `Subpath "${subpath}" of local-overlay ${pkgName}@${overlay.version} has no subpath docs or declarations. Available subpaths: ${avail}.`,
            }
          }
        } else if (overlay.readme) {
          readme = overlay.readme
        }
      }
    }

    if (!readme) {
      try {
        const published = await publishedReadme(short)
        if (published?.readme) {
          source = 'npm'
          version = published.version
          availableSubpaths = extractDocumentedSubpathsFromReadme(published.readme)
          if (subpath !== '.') {
            const subDoc = extractSubpathDocSection(published.readme, subpath)
            if (!subDoc.found || !subDoc.text) {
              const availNote =
                availableSubpaths.length > 0
                  ? ` Documented subpaths: ${availableSubpaths.join(', ')}.`
                  : ''
              return {
                source: 'npm',
                ...(version ? { version } : {}),
                found: false,
                text: `Subpath "${subpath}" of ${pkgName} is not installed here and has no dedicated section in the published README.${availNote} Root documentation is not substituted for an unavailable subpath.`,
              }
            }
            readme = subDoc.text
          } else {
            readme = published.readme
          }
        }
      } catch (error) {
        return {
          source: null,
          found: false,
          text: `Could not read ${pkgName} from npm: ${error instanceof Error ? error.message : String(error)}`,
        }
      }
    }
    if (!readme || !source) {
      return {
        source: null,
        found: false,
        text: `${pkgName} is not installed here and npm has no README for it. \`${CLI_COMMAND} search <capability>\` lists the packages.`,
      }
    }
    const resolveSubpathSection =
      source === 'installed' || source === 'local-overlay'
        ? (matchedSubpath: string): string | null => renderSubpathContractDoc(matchedSubpath)
        : undefined
    const hasSections = sections.length > 0
    const hasSearch = search.length > 0
    const capHint = 'narrow --symbols/--members, --section, or --search (or increase --max-chars)'
    const availableHeadings = extractAvailableSectionHeadings(readme, 12)
    const attachClosest = (sec: string, view: { found: boolean; text: string }): string =>
      formatCompactMissingSectionResponse(
        sec,
        view,
        findClosestReadmeHeadings(sec, readme!, 3),
        availableHeadings,
      )

    if (options.fullPaginate) {
      const basePageCap = clampDocMaxChars(
        maxChars,
        SCALAR_DOC_FULL_MAX_CHARS,
        SCALAR_DOC_FULL_MAX_CHARS,
      )
      // Account for the CLI `# @molecule/<pkg> (<source>)\n\n` header (or JSON envelope + escaping)
      // BEFORE paginating so EVERY page stays strictly <= maxChars AND 100% of every character is
      // recovered across pages with zero post-clipping loss.
      const fromLabel =
        source === 'installed'
          ? 'installed copy'
          : source === 'local-overlay'
            ? `local-overlay${version ? `, ${version}` : ''}`
            : `npm${version ? `, ${version}` : ''}`
      const textHeaderLen = `# ${importPath} (${fromLabel})\n\n`.length
      const outerReserve = options.jsonMode
        ? Math.min(
            Math.floor(basePageCap * 0.4),
            Math.max(185, Math.ceil(basePageCap * 0.06) + 170),
          )
        : (options.outerOverhead ?? textHeaderLen)
      const pageCap = Math.max(240, basePageCap - outerReserve)
      let found = true
      let fullText: string
      if (hasSearch && !hasSections) {
        fullText = searchPackageDoc(readme, search.slice(0, 6), declarations, note, {
          maxTotalChars: 256_000,
        }).doc
      } else if (!hasSections && !hasSearch) {
        fullText = stripGeneratedReferenceBoilerplate(
          readme.replace(/^\s*<!--[\s\S]*?-->\s*/, ''),
        ).trimEnd()
      } else {
        const parts: string[] = []
        const missing: string[] = []
        for (const sec of sections) {
          const view = packageDocView(readme, {
            section: sec,
            sectionHint: `${CLI_COMMAND} docs ${importPath} --section "<heading>"`,
            maxChars: Number.MAX_SAFE_INTEGER,
            availableSubpaths,
            resolveSubpathSection,
          })
          if (view.found) {
            parts.push(attachClosest(sec, view))
          } else {
            found = false
            missing.push(sec)
          }
        }
        if (missing.length > 0) {
          const missingList = missing.map((s) => JSON.stringify(s)).join(', ')
          const closestNotes = missing
            .map((sec) => {
              const closest = findClosestReadmeHeadings(sec, readme!, 3)
              return closest.length > 0
                ? `${JSON.stringify(sec)} -> ${closest.map((h) => JSON.stringify(h)).join(', ')}`
                : null
            })
            .filter((x): x is string => x !== null)
          const missParts = [`No section ${missingList} in this README.`]
          if (closestNotes.length > 0)
            missParts.push(`Closest sections: ${closestNotes.join('; ')}.`)
          if (availableHeadings.length > 0) {
            missParts.push(`Available sections: ${availableHeadings.join(', ')}.`)
          }
          parts.push(missParts.join(' '))
        }
        fullText = parts.join('\n\n---\n\n')
        if (hasSearch) {
          const searchRes = searchPackageDoc(readme, search.slice(0, 6), declarations, note, {
            maxTotalChars: 256_000,
          })
          fullText = `${fullText}\n\n---\n\n${searchRes.doc}`
        }
      }
      const paged = paginateDocAtCleanBoundary(
        fullText,
        pageCap,
        options.page ?? 1,
        options.pageHint,
      )
      return {
        source,
        ...(version ? { version } : {}),
        ...(overlayDigest ? { overlayDigest } : {}),
        found,
        text: paged.text,
      }
    }

    if (hasSearch && !hasSections) {
      const res = searchPackageDoc(
        readme,
        search.slice(0, 6),
        declarations,
        note,
        maxChars !== undefined ? { maxTotalChars: maxChars } : undefined,
      )
      const textOut =
        maxChars !== undefined && res.doc.length > maxChars
          ? boundedAtCleanBoundary(res.doc, maxChars, capHint)
          : res.doc
      return {
        source,
        ...(version ? { version } : {}),
        ...(overlayDigest ? { overlayDigest } : {}),
        found: true,
        text: textOut,
      }
    }

    const sectionBudget =
      maxChars !== undefined
        ? hasSearch
          ? Math.max(
              180,
              maxChars - Math.min(2_000, Math.max(400, Math.floor(maxChars * 0.35))) - 7,
            )
          : maxChars
        : undefined
    let sectionTextOut: string
    let found = true
    if (sections.length > 1) {
      const parts: string[] = []
      const missing: string[] = []
      let remainingBudget = sectionBudget
      for (let i = 0; i < sections.length; i++) {
        const sec = sections[i]!
        const remainingCount = sections.length - i
        const sepReserve = Math.max(0, remainingCount - 1) * 7
        const perSec =
          remainingBudget !== undefined
            ? Math.max(160, Math.floor((remainingBudget - sepReserve) / remainingCount))
            : undefined
        const view = packageDocView(readme, {
          section: sec,
          sectionHint: `${CLI_COMMAND} docs ${importPath} --section "<heading>"`,
          availableSubpaths,
          resolveSubpathSection,
          ...(perSec !== undefined ? { maxChars: perSec } : {}),
        })
        if (view.found) {
          const part = attachClosest(sec, view)
          parts.push(part)
          if (remainingBudget !== undefined) {
            remainingBudget = Math.max(160, remainingBudget - part.length - 7)
          }
        } else {
          found = false
          missing.push(sec)
        }
      }
      if (missing.length > 0) {
        const missingList = missing.map((s) => JSON.stringify(s)).join(', ')
        const closestNotes = missing
          .map((sec) => {
            const closest = findClosestReadmeHeadings(sec, readme!, 3)
            return closest.length > 0
              ? `${JSON.stringify(sec)} -> ${closest.map((h) => JSON.stringify(h)).join(', ')}`
              : null
          })
          .filter((x): x is string => x !== null)
        const missParts = [`No section ${missingList} in this README.`]
        if (closestNotes.length > 0) missParts.push(`Closest sections: ${closestNotes.join('; ')}.`)
        if (availableHeadings.length > 0) {
          missParts.push(`Available sections: ${availableHeadings.join(', ')}.`)
        }
        parts.push(missParts.join(' '))
      }
      sectionTextOut = parts.join('\n\n---\n\n')
    } else {
      const singleCap = sectionBudget
      const view = packageDocView(readme, {
        section: sections[0],
        sectionHint: `${CLI_COMMAND} docs ${importPath} --section "<heading>"`,
        availableSubpaths,
        resolveSubpathSection,
        ...(singleCap !== undefined ? { maxChars: singleCap } : {}),
      })
      found = view.found
      sectionTextOut = sections[0] !== undefined ? attachClosest(sections[0], view) : view.text
      const reqSec = sections[0]?.trim()
      if (
        found &&
        reqSec &&
        /^[A-Za-z_$][\w$]*$/.test(reqSec) &&
        (source === 'installed' || source === 'local-overlay') &&
        !sectionTextOut.includes('### Inherited members') &&
        !sectionTextOut.includes('Inherited members (')
      ) {
        const resolved = await resolvePackageContractAsync(
          { name: pkgName, subpath, symbols: [reqSec] },
          { fromDir: process.cwd() },
        )
        const sym = resolved.symbols.find((s) => s.name === reqSec)
        if (sym?.inheritedGroups?.length) {
          const effectiveCap = singleCap ?? DOC_TRANSPORT_MAX_CHARS
          const summaryBudget =
            singleCap !== undefined && singleCap < 6_000
              ? Math.min(1_500, Math.floor(effectiveCap * 0.42))
              : effectiveCap
          const inhSummary = formatContractInheritedSummary(sym, {
            includeOwnIndex: Boolean(
              sym.ownMemberIndex && sectionTextOut.length >= effectiveCap * 0.8,
            ),
            includeInherited: true,
            maxChars: summaryBudget,
          })
          if (inhSummary) {
            const bodyCap = Math.max(200, effectiveCap - inhSummary.length - 2)
            const trimmedBody =
              sectionTextOut.length > bodyCap
                ? boundedAtCleanBoundary(sectionTextOut, bodyCap, capHint)
                : sectionTextOut
            sectionTextOut = `${trimmedBody}\n\n${inhSummary}`
          }
        }
      }
    }

    let combined = sectionTextOut
    if (hasSearch) {
      const searchBudget = maxChars !== undefined ? maxChars - sectionTextOut.length - 7 : undefined
      if (searchBudget !== undefined && searchBudget < 160) {
        combined = `${sectionTextOut}\n\n---\n\nSearch omitted for ${maxChars}-char budget: re-run with --search alone or increase --max-chars.`
      } else {
        const searchRes = searchPackageDoc(
          readme,
          search.slice(0, 6),
          declarations,
          note,
          searchBudget !== undefined ? { maxTotalChars: searchBudget } : undefined,
        )
        combined = `${sectionTextOut}\n\n---\n\n${searchRes.doc}`
      }
    }
    if (maxChars !== undefined && combined.length > maxChars) {
      combined = boundedAtCleanBoundary(combined, maxChars, capHint)
    }
    return {
      source,
      ...(version ? { version } : {}),
      ...(overlayDigest ? { overlayDigest } : {}),
      found,
      text: combined,
    }
  }

  private async resolveTypesView(
    req: NormalizedPackageDocRequest,
    maxChars?: number,
  ): Promise<
    | {
        kind: 'types'
        result: PackageTypesViewResult
        found: boolean
        renderToBudget: (
          budget: number,
          batchLedger?: BatchDeclarationLedger,
        ) => PackageTypesViewResult
      }
    | {
        kind: 'fallback'
        source: 'installed' | 'local-overlay' | 'npm' | null
        version?: string
        found: boolean
        text: string
        estimatedChars: number
        renderToBudget: (budget: number, opts?: { inBatch?: boolean }) => string
      }
  > {
    const meta = registryMetadataForContract(req.packageName, req.importPath, false)
    const registryPackages = getRegistryPackagesSafe()
    const baseOptions = {
      fromDir: process.cwd(),
      ...(registryPackages ? { registryPackages } : {}),
    }
    const baseRequest = {
      name: req.packageName,
      subpath: req.subpath,
      ...(req.symbols?.length ? { symbols: req.symbols } : {}),
      ...(req.members?.length ? { members: req.members } : {}),
      ...(req.references ? { references: req.references } : {}),
      ...(req.version ? { version: req.version } : {}),
      wiring: meta.wiring,
      toolStyle: 'cli' as const,
    }
    const resolved = await resolvePackageTypesViewAsync(
      { ...baseRequest, ...(maxChars !== undefined ? { maxChars } : {}) },
      baseOptions,
    )
    if (resolved.source === 'installed' || resolved.source === 'local-overlay') {
      return {
        kind: 'types',
        result: resolved,
        found: resolved.found && !resolved.missingSubpath,
        renderToBudget: (budget: number, batchLedger?: BatchDeclarationLedger) =>
          resolvePackageTypesView(
            { ...baseRequest, maxChars: budget },
            { ...baseOptions, ...(batchLedger ? { batchLedger } : {}) },
          ),
      }
    }
    // Not installed locally: fall back cleanly to published npm README (prospective).
    const short = req.packageName.replace(/^@molecule\//, '')
    let published: { readme: string; version?: string } | null
    try {
      published = await publishedReadme(short)
    } catch (error) {
      const msg = `Could not read ${req.packageName} from npm: ${error instanceof Error ? error.message : String(error)}`
      return {
        kind: 'fallback',
        source: null,
        found: false,
        text: msg,
        estimatedChars: msg.length,
        renderToBudget: () => msg,
      }
    }
    if (!published?.readme) {
      const msg = `${req.packageName} is not installed here and npm has no README for it. \`${CLI_COMMAND} search <capability>\` lists the packages.`
      return {
        kind: 'fallback',
        source: null,
        found: false,
        text: msg,
        estimatedChars: msg.length,
        renderToBudget: () => msg,
      }
    }
    let targetReadme = published.readme
    if (req.subpath !== '.') {
      const subDoc = extractSubpathDocSection(published.readme, req.subpath)
      if (!subDoc.found || !subDoc.text) {
        const documented = extractDocumentedSubpathsFromReadme(published.readme)
        const availNote =
          documented.length > 0
            ? ` Documented subpaths in published README: ${documented.join(', ')}.`
            : ''
        const missingMsg =
          `Subpath "${req.subpath}" of ${req.packageName} is not installed here and has no dedicated section in the published README.${availNote} ` +
          `Root documentation is not substituted for an unavailable subpath; install ${req.packageName} to verify its package.json exports.`
        return {
          kind: 'fallback',
          source: 'npm',
          version: published.version,
          found: false,
          text: missingMsg,
          estimatedChars: missingMsg.length,
          renderToBudget: () => missingMsg,
        }
      }
      targetReadme = subDoc.text
    }
    const versionTag = published.version ? `@${published.version}` : ''
    const singleNote = `Prospective published README from npm (${req.importPath}${versionTag}; install package for complete dist/**/*.d.ts declarations).`
    const renderToBudget = (budget: number, opts?: { inBatch?: boolean }): string => {
      const prefix = opts?.inBatch ? '' : `${singleNote}\n\n`
      const avail = Math.max(180, budget - prefix.length)
      const body = req.symbols?.length
        ? searchPackageDoc(targetReadme, req.symbols.slice(0, 6), [], undefined, {
            maxTotalChars: avail,
          }).doc
        : packageDocView(targetReadme, {
            sectionHint: `${CLI_COMMAND} docs ${req.importPath} --section "<heading>"`,
            omitSectionIndex: true,
            omitTitle: true,
            maxChars: avail,
          }).text
      const combined = `${prefix}${body}`
      return combined.length > budget
        ? boundedAtCleanBoundary(
            combined,
            budget,
            `run ${CLI_COMMAND} docs ${req.importPath} --section "<heading>"`,
          )
        : combined
    }
    const defaultCap = maxChars ?? DOC_ALLOWANCE_BARE_PROSPECTIVE
    return {
      kind: 'fallback',
      source: 'npm',
      version: published.version,
      found: true,
      text: renderToBudget(defaultCap),
      estimatedChars: Math.min(targetReadme.length, DOC_MAX_CHARS_HARD_CAP),
      renderToBudget,
    }
  }

  private async readOneNormalized(
    req: NormalizedPackageDocRequest,
    viewFlag?: PackageDocView,
    maxCharsFlag?: number,
    pageFlag?: number,
    outputMode: { jsonMode?: boolean; jsonEnvelopeReserve?: number } = {},
  ): Promise<PackageDocResult> {
    const short = req.packageName.replace(/^@molecule\//, '')
    const hasExplicitDocSelector = req.sections.length > 0 || req.search.length > 0
    const jsonReserve = outputMode.jsonEnvelopeReserve ?? 0
    if (req.typesView) {
      const typesBudgetInfo = resolveDocBatchBudgets([req], maxCharsFlag, {
        hardSingle: DOC_SERIALIZED_TYPES_SINGLE_BYTES,
      })
      const baseCap =
        jsonReserve > 0
          ? Math.max(400, typesBudgetInfo.totalBudget - jsonReserve)
          : typesBudgetInfo.totalBudget
      const res = await this.resolveTypesView(req, baseCap)
      if (res.kind === 'types') {
        const tv = res.result
        const source = tv.source === 'local-overlay' ? 'local-overlay' : 'installed'
        let fullText = tv.doc
        let found = res.found
        if (hasExplicitDocSelector) {
          const docBudget = Math.max(240, baseCap - fullText.length - 7)
          const docPart = await this.readDocPart(
            short,
            req.subpath,
            req.sections,
            req.search,
            docBudget,
            { jsonMode: outputMode.jsonMode },
          )
          if (!docPart.found) found = false
          fullText = `${fullText}\n\n---\n\n${docPart.text}`
        }
        return {
          package: short,
          importPath: tv.importPath,
          subpath: tv.subpath,
          view: 'types',
          source,
          ...(tv.version ? { version: tv.version } : {}),
          ...(tv.overlayDigest ? { overlayDigest: tv.overlayDigest } : {}),
          deliveredSymbols: tv.deliveredSymbols,
          remainingSymbols: tv.remainingSymbols,
          ...(tv.omittedReferencedTypes.length > 0
            ? { omittedReferencedTypes: tv.omittedReferencedTypes }
            : {}),
          ...(tv.missingSymbols.length > 0 ? { missingSymbols: tv.missingSymbols } : {}),
          ...(tv.missingSymbolOwners && Object.keys(tv.missingSymbolOwners).length > 0
            ? { missingSymbolOwners: tv.missingSymbolOwners }
            : {}),
          ...(tv.truncated ? { truncated: true } : {}),
          ...(tv.nextRequest ? { nextRequest: tv.nextRequest } : {}),
          found,
          text: fullText,
        }
      }
      return {
        package: short,
        importPath: req.importPath,
        subpath: req.subpath,
        view: 'doc',
        source: res.source,
        ...(res.version ? { version: res.version } : {}),
        found: res.found,
        text: res.text,
      }
    }
    const scalarCap =
      viewFlag === 'full'
        ? clampDocMaxChars(maxCharsFlag, SCALAR_DOC_FULL_MAX_CHARS, SCALAR_DOC_FULL_MAX_CHARS)
        : hasExplicitDocSelector
          ? clampDocMaxChars(
              maxCharsFlag,
              SCALAR_DOC_DEFAULT_MAX_CHARS,
              CONTRACT_SINGLE_HARD_MAX_CHARS,
            )
          : clampDocMaxChars(maxCharsFlag, DOC_TRANSPORT_MAX_CHARS, DOC_TRANSPORT_MAX_CHARS)
    const pageHint = (nextPage: number): string => {
      const parts: string[] = [`${CLI_COMMAND} docs ${req.importPath}`]
      for (const sec of req.sections) parts.push(`--section ${JSON.stringify(sec)}`)
      for (const term of req.search) parts.push(`--search ${JSON.stringify(term)}`)
      parts.push('--view full')
      if (maxCharsFlag !== undefined) parts.push(`--max-chars ${maxCharsFlag}`)
      if (outputMode.jsonMode) parts.push('--json')
      parts.push(`--page ${nextPage}`)
      return parts.join(' ')
    }
    if (req.includeContract) {
      const wantsDocToo = req.sections.length > 0 || req.search.length > 0
      const singleBudgetInfo = resolveDocBatchBudgets([req], maxCharsFlag, {
        hardSingle: CONTRACT_SINGLE_HARD_MAX_CHARS,
      })
      const baseCombinedCap = wantsDocToo
        ? clampDocMaxChars(
            maxCharsFlag,
            viewFlag === 'full' ? SCALAR_DOC_FULL_MAX_CHARS : SCALAR_DOC_DEFAULT_MAX_CHARS,
            CONTRACT_SINGLE_HARD_MAX_CHARS,
          )
        : singleBudgetInfo.totalBudget
      const combinedCap =
        jsonReserve > 0 ? Math.max(200, baseCombinedCap - jsonReserve) : baseCombinedCap
      const res = await this.resolveContract(req, combinedCap)
      const source =
        res.kind === 'contract'
          ? res.contract.source === 'local-overlay'
            ? 'local-overlay'
            : 'installed'
          : res.source
      const version = res.kind === 'contract' ? res.contract.version : res.version
      const overlayDigest = res.kind === 'contract' ? res.contract.overlayDigest : res.overlayDigest
      let found = res.found
      const contractCapHint =
        'narrow --symbols/--members, --section, or --search (or increase --max-chars)'
      let fullText: string
      if (res.kind === 'contract' && wantsDocToo && source !== null) {
        const docPart = await this.readDocPart(
          short,
          req.subpath,
          req.sections,
          req.search,
          combinedCap,
          { jsonMode: outputMode.jsonMode },
        )
        if (!docPart.found) found = false
        fullText = renderJointDocBatch(
          [
            {
              kind: 'contract',
              contract: res.contract,
              docSupplement: {
                estimatedChars: docPart.text.length,
                renderToBudget: (budget) =>
                  docPart.text.length > budget
                    ? boundedAtCleanBoundary(docPart.text, budget, contractCapHint)
                    : docPart.text,
              },
            },
          ],
          { maxChars: combinedCap, toolStyle: 'cli' },
        )
      } else {
        const contractCap = wantsDocToo
          ? Math.min(
              maxCharsFlag !== undefined
                ? CONTRACT_SINGLE_HARD_MAX_CHARS
                : CONTRACT_SINGLE_MAX_CHARS,
              Math.floor(combinedCap * 0.6),
            )
          : combinedCap
        const rawContractText =
          res.kind === 'contract'
            ? renderPackageContractsBatch([res.contract], {
                maxChars: contractCap,
                toolStyle: 'cli',
              })
            : res.renderToBudget(contractCap)
        const contractText =
          rawContractText.length > contractCap
            ? boundedAtCleanBoundary(rawContractText, contractCap, contractCapHint)
            : rawContractText
        fullText = contractText
        if (wantsDocToo && source !== null) {
          const docBudget = Math.max(120, combinedCap - contractText.length - 7)
          const docPart = await this.readDocPart(
            short,
            req.subpath,
            req.sections,
            req.search,
            docBudget,
            { jsonMode: outputMode.jsonMode },
          )
          if (!docPart.found) found = false
          fullText = `${contractText}\n\n---\n\n${docPart.text}`
          if (fullText.length > combinedCap) {
            fullText = boundedAtCleanBoundary(fullText, combinedCap, contractCapHint)
          }
        }
      }
      return {
        package: short,
        importPath: req.importPath,
        subpath: req.subpath,
        view: res.kind === 'contract' ? 'contract' : 'doc',
        source,
        ...(version ? { version } : {}),
        ...(overlayDigest ? { overlayDigest } : {}),
        found,
        text: fullText,
      }
    }

    const docPart = await this.readDocPart(
      short,
      req.subpath,
      req.sections,
      req.search,
      scalarCap,
      {
        preserveOverviewCap: viewFlag !== 'full',
        fullPaginate: viewFlag === 'full',
        page: pageFlag,
        pageHint,
        jsonMode: outputMode.jsonMode,
      },
    )
    return {
      package: short,
      ...(req.subpath !== '.' ? { importPath: req.importPath, subpath: req.subpath } : {}),
      source: docPart.source,
      ...(docPart.version ? { version: docPart.version } : {}),
      ...(docPart.overlayDigest ? { overlayDigest: docPart.overlayDigest } : {}),
      found: docPart.found,
      text: docPart.text,
    }
  }
}

/**
 * Serialize CLI `--json` results strictly within `maxChars` (accounting for JSON keys,
 * whitespace, and string-escape expansion) while preserving valid JSON output.
 */
function serializeDocsJsonWithinBudget(results: PackageDocResult[], maxChars: number): string {
  const pretty = JSON.stringify(results, null, 2)
  if (pretty.length <= maxChars) return pretty
  const compact = JSON.stringify(results)
  if (compact.length <= maxChars) return compact

  const working: PackageDocResult[] = results.map((r) => ({ ...r }))
  // Drop trailing packages cleanly if multi-package envelopes alone exceed `maxChars`.
  while (working.length > 1) {
    const emptyOverhead = JSON.stringify(working.map((r) => ({ ...r, text: '' }))).length
    if (emptyOverhead + 80 <= maxChars) break
    working.pop()
  }

  for (let pass = 0; pass < 6; pass++) {
    const serialized = JSON.stringify(working)
    if (serialized.length <= maxChars) return serialized
    const overflow = serialized.length - maxChars
    const perEntryTrim = Math.max(12, Math.ceil(overflow / working.length) + 8)
    let changed = false
    for (const item of working) {
      if (item.text.length <= 24) continue
      const nextTarget = Math.max(16, item.text.length - perEntryTrim)
      const trimmed =
        nextTarget >= 64
          ? boundedAtCleanBoundary(item.text, nextTarget, 'narrow selector')
          : `${item.text.slice(0, Math.max(8, nextTarget - 3)).trimEnd()}...`
      item.text = trimmed.length < item.text.length ? trimmed : item.text.slice(0, nextTarget)
      changed = true
    }
    if (!changed) break
  }

  // Final semantic repacking backstop if JSON string escaping pushed over `maxChars`:
  // repack whole semantic blocks so fences and continuations are NEVER cut mid-expression.
  while (working.length > 0 && JSON.stringify(working).length > maxChars) {
    const target = working[working.length - 1]!
    const repacked = repackWholeUnitsForSerializedBudget(
      target.text,
      maxChars,
      (candidate) => {
        const prev = target.text
        target.text = candidate
        const len = JSON.stringify(working).length
        target.text = prev
        return len
      },
      'narrow selector',
    )
    if (repacked.length < target.text.length) {
      target.text = repacked
      if (JSON.stringify(working).length <= maxChars) break
    }
    if (working.length > 1) {
      working.pop()
      continue
    }
    target.text = ''
    break
  }
  return JSON.stringify(working)
}
