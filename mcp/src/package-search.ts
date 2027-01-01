// GENERATED FILE — DO NOT EDIT.
//
// Byte-for-byte copy of `mlcl/src/lib/package-search.ts` (the canonical search
// owner shared with `mlcl search` and the stdio MCP), made standalone so this
// package keeps its own build/deploy closure: mcp/Dockerfile builds `mcp/`
// alone and mcp/scripts/deploy-remote.sh ships only this package, so this file
// must not import the CLI, oclif, node:fs or any @molecule/* package.
//
// Regenerate after ANY edit to the owner:
//   node scripts/generate-mcp-package-search.mjs
// Drift fails src/lib/__tests__/mcp-search-owner-drift.test.ts.

/**
 * The canonical package-search contract shared by `mlcl search` and the hosted
 * MCP server.
 *
 * This module is PURE — registry-shaped data in, ranked hits out: no filesystem,
 * no registry loader, no oclif/CLI, and no vendor or `@molecule/*` import. That
 * is what lets the standalone hosted MCP (`mcp/src/package-search.ts`, which
 * must build from the `mcp/` package alone — its Dockerfile and
 * `scripts/deploy-remote.sh` ship no CLI or workspace) carry the SAME ranking,
 * stack filtering and DTO instead of hand-maintaining a second scorer.
 *
 * The copy under `mcp/src/` is generated from this file by
 * `scripts/generate-mcp-package-search.mjs`; `src/lib/__tests__/mcp-search-owner-drift.test.ts`
 * fails when the two diverge. Edit this file, then regenerate — never the copy.
 *
 * Input is the loose registry-entry shape, because the two readers hold
 * different views of one registry: the CLI adapts `loadRegistry()`'s
 * `InferredPackage` (flattening its `molecule` metadata), and the hosted server
 * passes the raw registry entry. Both therefore reach the same scorer.
 *
 * @module
 */

/**
 * One package as either registry reader can hand it to the search contract.
 *
 * Every metadata field is optional because the hosted side reads an
 * UNVALIDATED registry document: an entry missing a label, or carrying a
 * non-array `exports`, must degrade to a score (or no match), never throw
 * inside the tool handler.
 */
/**
 * Whether a project can be offered this package. Not the dev tooling every scaffold installs
 * (`stack: 'tooling'`, such as the shared ESLint config), not a package renamed to another
 * (`replacedBy`: projects that installed the old name keep it, nothing offers it again), and not
 * a package that composes the scaffolds (`selection: 'scaffold-only'`, such as the flagship
 * templates' bond bundle: naming one in a custom stack installs every provider it wires). Search,
 * the catalogs, the create menu and the role lookups all apply this one rule.
 *
 * @param entry - A registry entry, or a package's registry metadata.
 * @param entry.stack - Its declared stack.
 * @param entry.replacedBy - The package that replaced it, if any.
 * @param entry.selection - `scaffold-only` for a package only the scaffolds choose.
 * @returns True when it may be offered.
 */
import { CLI_COMMAND } from '#cli-command'

export function isOfferedPackage(entry: {
  stack?: string
  replacedBy?: string
  selection?: string
}): boolean {
  return entry.stack !== 'tooling' && !entry.replacedBy && entry.selection !== 'scaffold-only'
}

export interface SearchSourceEntry {
  /** Full package name, e.g. `@molecule/api-payments-stripe`. */
  name: string
  /** Declared stack. Absent only in a malformed/legacy registry entry. */
  stack?: 'api' | 'app' | 'tooling'
  /** The package that took this one's place under a new name, when it was renamed. */
  replacedBy?: string
  /** Optional list of standalone packages whose capability is already built into this package. */
  supersedes?: readonly string[]
  /** `scaffold-only` for a package only the scaffolds choose (see {@link isOfferedPackage}). */
  selection?: string
  category?: string
  label?: string
  description?: string
  exports?: readonly string[]
  /** Its kind (`core`, `provider`, …), as the registry records it. */
  type?: string
  /** The interface package a provider implements. */
  implements?: string
  /** The provider an add of this interface package also declares when the project has none. */
  defaultProvider?: string
  /** The `@molecule/*` packages an add declares with this one. */
  moleculePeers?: readonly string[]
  /**
   * The UI framework the package is written for (`react`, `vue`, `svelte`, `solid`,
   * `angular`, `react-native`); absent for a framework-neutral package.
   */
  framework?: string
  /** Dependencies and peers, as sync-registry records them; {@link packageFramework} reads them. */
  runtimeDependencies?: readonly string[]
  intentHints?: readonly string[]
  /** Optional package-authored decision guidance in the registry. */
  decisionGuide?: {
    configuration?: readonly string[]
  }
  /** Its README's Quick Start code, as sync-registry records it ({@link quickStartOf}). */
  quickStart?: string
  /** The environment variables it reads, as the registry declares them (`required` defaults to true). */
  secrets?: readonly { name?: unknown; required?: unknown }[]
  /** Optional higher-level or companion capabilities related to this package. */
  relatedCapabilities?: readonly ({ package?: unknown; when?: unknown } | string)[]
  /** Optional shorthand list of related package names. */
  related?: readonly string[]
}

/** Compact pointer to a higher-level or companion capability attached to a search hit. */
export interface RelatedCapabilityHint {
  package: string
  when?: string
}

/**
 * One ranked discovery hit, as both transports return it.
 *
 * This is the shared DTO shape: transports add only their own `install`
 * command, so a consumer reading `label` (or any other field) gets the same
 * answer over the CLI, stdio MCP and hosted MCP.
 */
export interface SearchHit {
  name: string
  stack: 'api' | 'app'
  category: string
  label: string
  description: string
  /** Concrete common-shape configuration, when this package declares it. */
  configuration?: string[]
  /** Its README's Quick Start code (the import and the call), on the first {@link QUICK_START_HITS} hits. */
  quickStart?: string
  /** Key exported functions and types from the package, on the first {@link EXPORTS_HITS} hits. */
  exports?: string[]
  /**
   * The environment variables it reads, an optional one marked `(optional)`. Asked which email
   * package to use, Codex searched and then read the provider's README for these names alone
   * (harness eval `find`, 2026-11-24).
   */
  envVars?: string[]
  /**
   * The other package one add of this one installs and wires: a provider's core, or an interface's
   * default provider. Shown on both hits, an agent ran one add for the core and another for its
   * provider, the second a no-op (harness eval `add`, 2026-11-25: every CLI path ran two).
   */
  includes?: string
  /**
   * Standalone packages whose functionality is already built into this package, so callers can
   * avoid installing redundant overlaps while still keeping explicit choices available.
   */
  supersedes?: string[]
  /**
   * Offered packages that already supersede this package (include its capability built in).
   */
  supersededBy?: string[]
  /**
   * Compact pointer(s) to higher-level or companion capabilities declared via
   * `relatedCapabilities` / `related`, attached without displacing primary hits.
   */
  related?: RelatedCapabilityHint[]
  /**
   * Optional matched cross-package integration example slice (with verified composite import
   * and exact `find_example` invocation), attached to at most one top hit only when the slice
   * is an eligible multi-package integration (never for superseded CRUD or single-package slices).
   */
  exampleSlice?: {
    slice: string
    import?: string
    call: string
  }
}

/**
 * Auto-recommendable example slices attached to `search_packages` hits. Empty in zero-examples
 * mode: package contracts and Quick Starts are authoritative. Must stay aligned with
 * `AUTO_RECOMMENDABLE_EXAMPLE_SLUGS` in `mlcl/src/lib/example-search.ts`.
 */
export const AUTO_RECOMMENDABLE_EXAMPLE_SLUGS: ReadonlySet<string> = new Set()

/**
 * Whether a slice slug may be attached automatically to `search_packages` output.
 *
 * @param slug - Candidate `<category>/<feature>` slice slug.
 * @returns True only for verified cross-package integration slices.
 */
export function isAutoRecommendableExampleSlug(slug: string): boolean {
  return AUTO_RECOMMENDABLE_EXAMPLE_SLUGS.has(
    slug
      .trim()
      .replace(/^\/+|\/+$/g, '')
      .toLowerCase(),
  )
}

/**
 * The environment variable names an entry declares, an optional one marked `(optional)`.
 *
 * @param secrets - The entry's `secrets`, unvalidated: an entry without a string name is skipped.
 * @returns The names, in declared order.
 */
export function envVarsOf(secrets: SearchSourceEntry['secrets']): string[] {
  if (!Array.isArray(secrets)) return []
  return secrets.flatMap((secret) =>
    secret && typeof secret.name === 'string' && secret.name
      ? [secret.required === false ? `${secret.name} (optional)` : secret.name]
      : [],
  )
}

/**
 * How many of the first hits carry their Quick Start: enough for a capability's core and its first
 * providers. Asked which package to use and how to call it, both harnesses used to search and then
 * read one or two READMEs only to copy their Quick Start: a model turn per README (harness eval
 * `find`, 2026-11-23).
 */
export const QUICK_START_HITS = 3

/**
 * How many of the first hits carry their compact exported symbol list (`exports`) by default.
 * Sibling providers sharing the top hit's category or `implements` target also keep their
 * `exports` + `quickStart` so multi-provider queries stay complete while lower-ranked noise hits
 * stay compact.
 */
export const EXPORTS_HITS = 3

/**
 * The code of a README's Quick Start: the first fenced block under its `## Quick Start` heading.
 *
 * @param readme - A generated package README.
 * @returns The block's code without its fence, or undefined when the README has none.
 */
export function quickStartOf(readme: string): string | undefined {
  const section = /^## Quick Start\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(readme)?.[1]
  const code = section && /^```[^\n]*\n([\s\S]*?)^```/m.exec(section)?.[1]
  return code ? code.replace(/\n+$/, '') : undefined
}

/** What a caller may narrow before ranking and the limit cutoff. */
export interface SearchOptions {
  /**
   * Restrict to one stack. Applied BEFORE scoring/ranking/truncation, so a
   * crowded query cannot lose same-stack matches to the limit window being
   * filled by higher-scoring packages of the other stack.
   *
   * Matches the registry's DECLARED `stack` (the rule `loadRegistry(stack)`
   * applies), not the name-derived display fallback below.
   */
  stack?: 'api' | 'app'
  /**
   * The project's app framework (its `molecule.framework`). Applied BEFORE
   * ranking, like `stack`: a package written for a framework the project cannot
   * import is left out, framework-neutral packages stay. Every framework binding
   * exports the same hook names (`useProfileForm`, …), so without it a symbol
   * query returns each framework's package with the same score, and only the
   * caller knows which one its project can import. Without it, a feature's
   * framework counterparts share one place in the ranking (React's first) and
   * the others follow every other hit (see {@link onePlacePerFeature}).
   */
  framework?: string
  /**
   * The registry's `appFrameworks`, which say which package frameworks a project
   * framework can import ({@link frameworksAcceptedBy}). Without them only
   * packages declaring exactly `framework` are kept.
   */
  appFrameworks?: Record<string, AppFrameworkInstalls>
  /** Maximum number of hits. */
  limit?: number
}

/** What a registry `appFrameworks` entry says about the projects it scaffolds. */
export interface AppFrameworkInstalls {
  /** The UI package set its projects render with, when it is another framework's (react-native-web → react-native). */
  uiFramework?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

/**
 * The package frameworks a project of one app framework can import.
 *
 * Its own, the UI set it renders with (`uiFramework`), and every framework whose
 * identifying runtime the project installs in full. A framework is identified by
 * its `dependencies`, or by its `devDependencies` when it has none (the rule
 * `getAppFrameworkDeps` reads). A framework that renders with another
 * framework's UI set is identified by that set, so its packages are never
 * accepted by runtime alone. So a react-native-web project (react, react-dom,
 * react-router) imports React packages, a react-native one (no react-dom) does
 * not, and a React project does not import react-native-web packages.
 *
 * @param project - The project's framework key (`molecule.framework`).
 * @param appFrameworks - The registry's `appFrameworks`.
 * @returns The accepted package frameworks, the project's own first; just the
 *   project's key when the registry does not know it.
 */
export function frameworksAcceptedBy(
  project: string,
  appFrameworks: Record<string, AppFrameworkInstalls>,
): string[] {
  const own = appFrameworks[project]
  // The hosted reader passes an unvalidated registry document.
  if (!own || typeof own !== 'object') return [project]
  const installed = new Set([
    ...Object.keys(own.dependencies ?? {}),
    ...Object.keys(own.devDependencies ?? {}),
  ])
  const accepted = [project]
  if (own.uiFramework && own.uiFramework !== project) accepted.push(own.uiFramework)
  for (const [key, identifying] of runtimeFrameworks(appFrameworks)) {
    if (accepted.includes(key)) continue
    if ([...identifying].every((dep) => installed.has(dep))) accepted.push(key)
  }
  return accepted
}

/**
 * The frameworks that are a runtime of their own, each with the dependencies that
 * identify it: its `dependencies`, or its `devDependencies` when it has none (the
 * rule `getAppFrameworkDeps` reads). A framework that renders with another
 * framework's UI set (react-native-web) is not one: it is identified by that set.
 *
 * @param appFrameworks - The registry's `appFrameworks` (unvalidated on the hosted side).
 * @returns Framework key → identifying dependency names, frameworks with none left out.
 */
function runtimeFrameworks(
  appFrameworks: Record<string, AppFrameworkInstalls>,
): Array<[string, Set<string>]> {
  const runtimes: Array<[string, Set<string>]> = []
  for (const [key, fw] of Object.entries(appFrameworks)) {
    if (!fw || typeof fw !== 'object') continue
    if (fw.uiFramework && fw.uiFramework !== key) continue
    const runtime = Object.keys(fw.dependencies ?? {})
    const identifying = runtime.length > 0 ? runtime : Object.keys(fw.devDependencies ?? {})
    if (identifying.length > 0) runtimes.push([key, new Set(identifying)])
  }
  return runtimes
}

/**
 * The framework a package is written for: its registry `framework`, else the one
 * its `runtimeDependencies` (dependencies and peers, as sync-registry records
 * them) name.
 *
 * A dependency names a framework when it identifies a runtime framework (react,
 * react-dom, vue, solid-js, svelte, …). The package is written for the framework
 * with the fewest identifying dependencies that still has every one the package
 * names: `react` alone is react, `react` with `react-native` is react-native.
 * The registry `framework` covers a package whose dependencies name none, like a
 * bond over `@react-native-clipboard/clipboard`.
 *
 * @param entry - The package's registry entry.
 * @param appFrameworks - The registry's `appFrameworks`.
 * @returns The framework key, or undefined for a framework-neutral package (and for
 *   dependencies two frameworks fit equally, which the registry tests refuse).
 */
export function packageFramework(
  entry: {
    stack?: unknown
    framework?: unknown
    runtimeDependencies?: unknown
    alwaysInclude?: unknown
  },
  appFrameworks: Record<string, AppFrameworkInstalls>,
): string | undefined {
  if (typeof entry.framework === 'string' && entry.framework) return entry.framework
  // UI frameworks are the app stack's: an API package that peers react (to render an
  // email, say) is not a React binding. Likewise, an alwaysInclude core package without
  // an explicit framework (such as @molecule/app-http, which has an optional expo peer
  // for its native streaming subpath) is framework-neutral and serves every app framework.
  if (
    entry.stack === 'api' ||
    entry.alwaysInclude === true ||
    !Array.isArray(entry.runtimeDependencies)
  ) {
    return undefined
  }
  const runtimes = runtimeFrameworks(appFrameworks)
  const named = entry.runtimeDependencies.filter(
    (dep): dep is string =>
      typeof dep === 'string' && runtimes.some(([, identifying]) => identifying.has(dep)),
  )
  if (named.length === 0) return undefined
  const fits = runtimes
    .filter(([, identifying]) => named.every((dep) => identifying.has(dep)))
    .sort((a, b) => a[1].size - b[1].size)
  if (fits.length === 0 || (fits.length > 1 && fits[1][1].size === fits[0][1].size))
    return undefined
  return fits[0][0]
}

/** Result count both `mlcl search` and `search_packages` use when none is given. */
export const DEFAULT_SEARCH_LIMIT = 20

/**
 * The stack a hit reports. A declared stack wins; a legacy/malformed entry
 * falls back to the package-name convention (the same rule both readers used
 * before the contract was shared).
 *
 * @param entry - A registry-shaped package.
 * @returns The stack to report on the hit.
 */
function resolveStack(entry: SearchSourceEntry): 'api' | 'app' {
  if (entry.stack === 'api' || entry.stack === 'app') return entry.stack
  return entry.name.includes('/app-') ? 'app' : 'api'
}

/** Function words ignored when checking non-adjacent multi-word hint coverage or query breadth. */
const HINT_STOP_WORDS = new Set(
  'a an and as at by for from in into is it of on or that the to with'.split(' '),
)

const hasVowel = (value: string): boolean => /[aeiouy]/.test(value)

/** Add common English verb/noun suffix roots (`-ing`, `-ed`, `-er`, `-tion`/`-ation`). */
function addSuffixRoots(word: string, out: Set<string>): void {
  const undouble = (stem: string): void => {
    if (stem.length >= 4 && /([bcdfghjklmnpqrstvwxyz])\1$/.test(stem)) {
      const trimmed = stem.slice(0, -1)
      if (trimmed.length >= 3 && hasVowel(trimmed)) out.add(trimmed)
    }
  }
  if (word.endsWith('ing') && word.length >= 6) {
    const stem = word.slice(0, -3)
    if (stem.length >= 3 && hasVowel(stem)) {
      out.add(stem)
      out.add(`${stem}e`)
      undouble(stem)
    }
  }
  if (word.endsWith('ed') && !word.endsWith('eed') && word.length >= 5) {
    if (word.endsWith('ied')) {
      const stem = word.slice(0, -3)
      if (stem.length >= 2 && hasVowel(stem)) out.add(`${stem}y`)
    } else {
      const stem = word.slice(0, -2)
      if (stem.length >= 3 && hasVowel(stem)) {
        out.add(stem)
        out.add(`${stem}e`)
        undouble(stem)
      }
    }
  }
  if (word.endsWith('er') && word.length >= 6) {
    const stem = word.slice(0, -2)
    if (stem.length >= 4 && hasVowel(stem)) {
      out.add(stem)
      out.add(`${stem}e`)
      undouble(stem)
    }
  }
  if (word.endsWith('tion') && word.length >= 7) {
    if (word.endsWith('ification') && word.length >= 11) {
      const stem = word.slice(0, -9)
      if (stem.length >= 2 && hasVowel(stem)) out.add(`${stem}ify`)
    }
    if (word.endsWith('ation') && word.length >= 8) {
      const stem = word.slice(0, -5)
      if (stem.length >= 3 && hasVowel(stem)) out.add(`${stem}e`)
    }
    const stemTe = `${word.slice(0, -3)}e`
    if (stemTe.length >= 4 && hasVowel(stemTe)) out.add(stemTe)
    const stemT = word.slice(0, -4)
    if (stemT.length >= 4 && hasVowel(stemT)) out.add(stemT)
  }
}

/**
 * A query word and its common English inflectional/derivational roots: plurals (`users` → `user`,
 * `classes` → `class`, `categories` → `category`, `cookies` → `cookie`), participles/agents
 * (`publishing` → `publish`, `logger` → `log`, `tagging` → `tag`), and nominalizations
 * (`attribution` → `attribute`, `summarization` → `summarize`). A word of three letters or fewer,
 * or one ending in `ss`, stays whole.
 *
 * @param word - A lowercase query word.
 * @returns The word first, then its normalized root forms.
 */
function wordForms(word: string): string[] {
  const out = new Set<string>([word])
  if (word.length <= 3) return [word]
  if (word.endsWith('s') && !word.endsWith('ss')) {
    if (word.endsWith('ies')) {
      out.add(`${word.slice(0, -3)}y`)
      out.add(word.slice(0, -1))
    } else {
      const singular = word.slice(0, -1)
      out.add(singular)
      if (/(s|x|z|ch|sh)es$/.test(word)) out.add(word.slice(0, -2))
      if (singular.length >= 6) addSuffixRoots(singular, out)
    }
  }
  addSuffixRoots(word, out)
  return [...out]
}

/** True when two lowercase words are identical or share a normalized morphological root. */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true
  const formsA = wordForms(a)
  const formsB = wordForms(b)
  return formsA.some((form) => formsB.includes(form))
}

/**
 * Score a package against the query tokens. Higher = more relevant.
 * Exact names, exported symbols and complete capability phrases outrank
 * incidental name substrings ("form" in "formula"). The existing token scores
 * remain useful for partial package names and broad category/provider queries.
 *
 * @param entry - A registry-shaped package.
 * @param q - Package name, exported symbol or natural capability query.
 * @returns Relevance score; zero means no match.
 */
export function scoreSearchEntry(entry: SearchSourceEntry, q: string): number {
  const name = entry.name.replace('@molecule/', '')
  const rawTokens = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (rawTokens.length === 0) return 0
  // Deduplicate normalized query tokens (keeping order) so repeating a word ("transcript")
  // never double-scores one capability.
  const tokens: string[] = []
  for (const rawTok of rawTokens) {
    const stripped = rawTok.replace(/^[^\p{L}\p{N}_$@/-]+|[^\p{L}\p{N}_$-]+$/gu, '')
    const tok = stripped || rawTok
    const isDuplicate = tokens.some(
      (prev) => prev === tok || (!prev.includes('-') && !tok.includes('-') && sameWord(prev, tok)),
    )
    if (!isDuplicate) tokens.push(tok)
  }
  // Locale bonds translate another package and are installed automatically alongside it; keep them
  // out of general capability searches unless the caller explicitly asks for locales/i18n.
  if (
    entry.type === 'locales' &&
    !/\b(?:locale|locales|i18n|translation|translations|language|languages)\b/i.test(q) &&
    !q.toLowerCase().includes('locales')
  ) {
    return 0
  }
  let score = 0
  const phrase = (value: string): string =>
    value
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
  const query = phrase(q)
  const symbolQuery = q.trim().replace(/\(\)$/, '').toLowerCase()
  // The hosted server scores an unvalidated document, so `exports` may not be
  // the string[] the registry contract says: treat anything else as no export
  // list rather than throwing inside the tool handler.
  const exportsList: readonly unknown[] = Array.isArray(entry.exports) ? entry.exports : []
  const exactSymbol =
    /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(symbolQuery) &&
    exportsList.some((symbol) => typeof symbol === 'string' && symbol.toLowerCase() === symbolQuery)
  if (!query && !exactSymbol) return 0
  const containsPhrase = (text: string, candidate: string): boolean => {
    if (` ${text} `.includes(` ${candidate} `)) return true
    const haystack = text.split(' ')
    const needle = candidate.split(' ')
    if (needle.length === 0 || needle.length > haystack.length) return false
    for (let i = 0; i <= haystack.length - needle.length; i++) {
      if (needle.every((word, offset) => sameWord(haystack[i + offset], word))) return true
    }
    return false
  }
  const hints = (entry.intentHints ?? []).map(phrase)
  const nameWords = name.toLowerCase().split('-')
  // The words of the name past its stack prefix: `api-resource-user` → resource, user.
  const capabilityWords =
    nameWords[0] === 'api' || nameWords[0] === 'app' ? nameWords.slice(1) : nameWords
  if (
    q.trim().toLowerCase() === entry.name.toLowerCase() ||
    q.trim().toLowerCase() === name.toLowerCase()
  ) {
    score += 400
  }
  const ownWords = capabilityWords.filter(
    (word, index) => index > 0 || typeof entry.type !== 'string' || !sameWord(word, entry.type),
  )
  const namesPackage =
    entry.type !== 'locales' &&
    /^[\p{Ll}\p{N}]+$/u.test(q.trim()) &&
    ownWords.length === 1 &&
    sameWord(query, ownWords[0])
  if (namesPackage) score += 170
  else if (exactSymbol || (entry.category && phrase(entry.category) === query)) score += 160
  const rawQueryWords = query ? query.split(' ') : []
  const uniqueQueryWords: string[] = []
  for (const word of rawQueryWords) {
    if (!uniqueQueryWords.some((prev) => sameWord(prev, word))) uniqueQueryWords.push(word)
  }
  if (uniqueQueryWords.length <= 1) {
    const single = uniqueQueryWords[0] ?? query
    // An exact single-word intentHint (e.g. "postgres" on api-database-postgresql) distinguishes
    // the primary capability owner from partial name matches without overriding exact categories/symbols.
    if (single && hints.includes(single)) score += 40
  } else {
    const queryWords = uniqueQueryWords
    if (hints.includes(query)) score += 120
    // A full multi-word intentHint present in the query OR an exact query phrase inside the
    // package's own name/category/label/description (or capability words in any order) is
    // stronger evidence than the query appearing as a sub-phrase inside a more specific hint
    // (e.g. "blog posts" inside "provenance of a blog post" or "markdown blog posts").
    else if (
      hints.some((hint) => hint.includes(' ') && containsPhrase(query, hint)) ||
      [name, entry.category, entry.label, entry.description].some(
        (field) => field && containsPhrase(phrase(field), query),
      ) ||
      queryWords.every((word) => capabilityWords.some((other) => sameWord(word, other)))
    )
      score += 80
    else if (hints.some((hint) => hint.includes(' ') && containsPhrase(hint, query))) score += 65
    // Non-adjacent multi-word hint coverage: when a multi-capability query contains all substantive
    // words of a package's multi-word intentHint (e.g. "blog publishing" inside
    // "blog posts publishing tags comments"), award strong hint evidence below contiguous phrase
    // and above a single name word (+20).
    else if (
      hints.some((hint) => {
        const hintWords = hint
          .split(' ')
          .filter((word) => word.length >= 2 && !HINT_STOP_WORDS.has(word))
        return (
          hintWords.length >= 2 &&
          hintWords.every((hw) => queryWords.some((qw) => sameWord(hw, qw)))
        )
      })
    )
      score += 40
    // A hint holding every word of the query, in any order or with words between ("url backed
    // pagination filters" for "URL pagination filters"), is weaker evidence than the phrase (a
    // "favorite unfavorite button" hint holds both words of "favorite button") and stronger than
    // a word of the name: once a plural query word matched its singular in names, the filter-bar
    // components outranked the router that hint is for.
    else if (
      hints.some((hint) =>
        queryWords.every((word) => hint.split(' ').some((other) => sameWord(word, other))),
      )
    )
      score += 30
  }
  const isStrongPrefix = (form: string, word: string): boolean =>
    word.startsWith(form) &&
    (form.length >= 5 || (form.length >= 4 && form.length / word.length >= 0.6))
  const descLead = entry.description?.split(/[:—–.(]|\s-\s/)[0]
  const hasCamelCaseQuery = /[a-z][A-Z]/.test(q)
  // Score exact surface-form word matches above morphological inflections, and tighten word-start
  // prefix matches (len >= 5 or prefix ratio >= 0.6) so short prefixes like "post" never match
  // unrelated provider names like PostgreSQL/PostHog/Postmark.
  const fieldMatch = (
    forms: string[],
    tok: string,
  ): { score: number; exactIdentity: boolean; exactDescLead: boolean } => {
    const matchLevel = (text: string | undefined): 0 | 1 | 2 | 3 => {
      if (text === undefined) return 0
      const lower = text.toLowerCase()
      const textWords = lower.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
      let best: 0 | 1 | 2 | 3 = 0
      for (const form of forms) {
        if (form.includes('-')) {
          if (lower.includes(form)) return 3
          continue
        }
        for (const word of textWords) {
          if (word === tok) return 3
          if (sameWord(word, form)) best = best < 2 ? 2 : best
          else if (isStrongPrefix(form, word)) best = best < 1 ? 1 : best
        }
      }
      return best
    }
    const catLevel = matchLevel(entry.category)
    let hintLevel: 0 | 1 | 2 | 3 = 0
    for (const h of entry.intentHints ?? []) {
      const hLower = h.toLowerCase()
      if (!hasCamelCaseQuery && hLower.length >= 5 && tok.startsWith(hLower)) {
        hintLevel = 3
        break
      }
      const level = matchLevel(h)
      if (level > hintLevel) hintLevel = level
      if (hintLevel === 3) break
    }
    const descLevel = matchLevel(entry.description)
    const descLeadLevel = descLevel === 3 ? matchLevel(descLead) : 0
    const labelLevel = matchLevel(entry.label)
    return {
      score:
        (catLevel >= 2 ? 8 : catLevel === 1 ? 3 : 0) +
        (hintLevel === 3 ? 6 : hintLevel === 2 ? 4 : hintLevel === 1 ? 1 : 0) +
        (descLevel === 3 ? 4 : descLevel === 2 ? 3 : descLevel === 1 ? 1 : 0) +
        (labelLevel === 3 ? 4 : labelLevel === 2 ? 3 : labelLevel === 1 ? 1 : 0),
      exactIdentity: catLevel >= 2 || hintLevel >= 2,
      exactDescLead: descLeadLevel === 3,
    }
  }
  const fieldScore = (forms: string[], tok: string): number => fieldMatch(forms, tok).score
  let exactIdentityTokens = 0
  let matchedDescLead = false
  for (const tok of tokens) {
    const forms = wordForms(tok)
    const slugWords = tok.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    if (slugWords[0] === 'molecule') slugWords.shift()
    if (slugWords.length > 1 && (slugWords[0] === 'api' || slugWords[0] === 'app')) {
      slugWords.shift()
    }
    const isHyphenatedSlug =
      (tok.includes('-') || tok.startsWith('@molecule/')) && slugWords.length > 0
    const matchesSlugInName =
      isHyphenatedSlug &&
      slugWords.every((word) => wordForms(word).some((form) => nameWords.includes(form)))
    const exactCapabilitySlug =
      matchesSlugInName &&
      slugWords.length === capabilityWords.length &&
      slugWords.every((word, idx) => sameWord(word, capabilityWords[idx]))
    let exactNameHit = false
    if (name === tok) {
      score += 40
      exactNameHit = true
    } else if (exactCapabilitySlug) {
      score += 160 + slugWords.reduce((sum, word) => sum + fieldScore(wordForms(word), word), 0)
      exactNameHit = true
    } else if (forms.some((form) => nameWords.some((word) => sameWord(word, form)))) {
      score += 20
      exactNameHit = true
    } else if (matchesSlugInName) {
      score += 40 + slugWords.reduce((sum, word) => sum + fieldScore(wordForms(word), word), 0)
      exactNameHit = true
    } else if (forms.some((form) => nameWords.some((word) => isStrongPrefix(form, word)))) {
      score += 5
    } else if (forms.some((form) => form.length >= 5 && name.includes(form))) {
      score += 3
    }
    const fm = fieldMatch(forms, tok)
    score += fm.score
    if (fm.exactDescLead) matchedDescLead = true
    if (exactNameHit || fm.exactIdentity) exactIdentityTokens++
  }
  // Reward an exact surface-form match in the opening definition clause of the package's own
  // description (once per package so long multi-word descriptions never outweigh name matches).
  if (matchedDescLead) score += 3
  // Reward matching multiple distinct query concepts across structured identity fields
  // (name, category, intentHints) so genuine multi-term capability matches outrank single-term hits.
  if (exactIdentityTokens >= 2) {
    score += (exactIdentityTokens - 1) * 8
  }
  return score
}

/**
 * Whether a query names a provider's vendor and the capability it provides: every word that sets
 * the provider's name apart from its interface's (`s3` of api-uploads-s3, which implements
 * api-uploads) is a word of the query, and the query's other words match that interface. "file
 * uploads s3" then leads with the S3 provider, where the upload widgets' words had outranked it,
 * and "queue redis" names the Redis queue, not the Redis cache.
 *
 * @param entry - A registry-shaped package.
 * @param interfaces - Every entry by name, to find the interface the provider implements.
 * @param words - The query's lowercase words.
 * @returns True when the query names both.
 */
function namesVendorAndCapability(
  entry: SearchSourceEntry,
  interfaces: ReadonlyMap<string, SearchSourceEntry>,
  words: readonly string[],
): boolean {
  if (entry.type !== 'provider' || typeof entry.implements !== 'string') return false
  const core = interfaces.get(entry.implements)
  if (!core) return false
  const own = entry.name.replace('@molecule/', '').split('-')
  const base = core.name.replace('@molecule/', '').split('-')
  if (own.length <= base.length || base.some((word, index) => own[index] !== word)) return false
  const vendor = own.slice(base.length)
  if (!vendor.every((word) => words.includes(word))) return false
  const rest = words.filter((word) => !vendor.includes(word))
  if (rest.length === 0) return false
  const coreCapWords = base[0] === 'api' || base[0] === 'app' ? base.slice(1) : base
  // Require meaningful capability evidence against the core's own name words,
  // category words, or intentHints before granting vendor promotion.
  // Multi-word sub-capabilities require ALL core words or a full hint; single-word
  // cores also accept any matching hint word (e.g. "billing" for payments, "feeds" for sitemap)
  // while blocking unrelated vendor matches triggered only by incidental description words.
  const allCoreWordsMatched =
    coreCapWords.length > 0 &&
    coreCapWords.every((cw) =>
      rest.some(
        (rw) =>
          sameWord(cw, rw) ||
          (rw.length >= 4 && cw.startsWith(rw)) ||
          (cw.length >= 4 && rw.startsWith(cw)),
      ),
    )
  const categoryWords =
    typeof core.category === 'string'
      ? core.category
          .toLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, ' ')
          .trim()
          .split(' ')
          .filter(Boolean)
      : []
  const categoryMatched =
    categoryWords.length > 0 && categoryWords.every((cw) => rest.some((rw) => sameWord(cw, rw)))
  const hintMatched = (core.intentHints ?? []).some((hint) => {
    const hintWords = hint
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
      .split(' ')
      .filter(Boolean)
    if (hintWords.length === 0) return false
    if (hintWords.every((hw) => rest.some((rw) => sameWord(hw, rw)))) return true
    // On short focused queries (e.g. "stripe billing", "XML feeds"), allow a single-word core
    // to match when EVERY non-vendor query word matches a substantive hint word, while long
    // multi-capability queries cannot trigger vendor promotion from one incidental word ("export").
    if (coreCapWords.length === 1 && rest.length <= 2) {
      return rest.every((rw) => hintWords.some((hw) => hw.length >= 4 && sameWord(hw, rw)))
    }
    return false
  })
  if (!allCoreWordsMatched && !categoryMatched && !hintMatched) return false
  return scoreSearchEntry(core, rest.join(' ')) > 0
}

/**
 * Rank a registry into the shared discovery DTO.
 *
 * The stack filter is applied to the SOURCE entries first — before any scoring,
 * sorting or truncation — because the limit window is otherwise claimed by the
 * highest-scoring packages of BOTH stacks and a stack-restricted caller can be
 * left with none of its own.
 *
 * @param entries - Registry-shaped packages, from either reader.
 * @param query - Package name, exported symbol or natural capability query.
 * @param options - Optional stack and framework restrictions and result limit.
 * @returns Ranked hits (score stripped), at most `limit` of them.
 */
/** Static-site / plain-HTML framing words stripped when measuring residual UI/interaction relevance. */
const STATIC_BUILD_FRAMING_WORDS = new Set([
  'static',
  'site',
  'sites',
  'website',
  'websites',
  'web',
  'html',
  'build',
  'builds',
  'builder',
  'building',
  'generate',
  'generator',
  'generated',
  'ssg',
  'node',
  'nodejs',
  'plain',
  'vanilla',
  'js',
  'javascript',
  'framework',
  'frameworks',
  'free',
  'agnostic',
  'less',
  'none',
  'no',
  'without',
  'zero',
  'page',
  'pages',
  'react',
  'vue',
  'svelte',
  'solid',
  'angular',
  'native',
])

/** Broad, generic web UI / browser interaction terms used to gate static-site app discovery. */
const UI_INTERACTION_SIGNAL_WORDS = new Set([
  'ui',
  'ux',
  'dom',
  'browser',
  'client',
  'interactive',
  'interaction',
  'widget',
  'component',
  'layout',
  'reading',
  'guide',
  'tour',
  'stepper',
  'navigation',
  'nav',
  'menu',
  'tab',
  'accordion',
  'drawer',
  'sidebar',
  'modal',
  'dialog',
  'overlay',
  'popover',
  'tooltip',
  'dropdown',
  'callout',
  'disclosure',
  'collapsible',
  'expandable',
  'toggle',
  'switcher',
  'filter',
  'search',
  'palette',
  'scroll',
  'scrollspy',
  'toc',
  'outline',
  'footnote',
  'sidenote',
  'annotation',
  'margin',
  'note',
  'highlight',
  'focus',
  'keyboard',
  'shortcut',
  'gesture',
  'drag',
  'pointer',
  'gallery',
  'carousel',
  'lightbox',
  'chart',
  'diagram',
  'map',
  'editor',
  'theme',
  'dark',
  'copy',
  'clipboard',
  'toast',
  'banner',
  'badge',
  'card',
  'table',
  'grid',
  'tree',
  'viewer',
  'preview',
  'panel',
  'split',
  'progress',
])

/** True when a query explicitly requests a UI framework (ignoring negated forms like "without react"). */
function queryExplicitlyRequestsUiFramework(query: string, frameworks: readonly string[]): boolean {
  if (frameworks.length === 0) return false
  const withoutNegated = query
    .toLowerCase()
    .replace(/\b(?:without|no|not|non|zero)[-\s]+(?:a\s+)?[a-z0-9-]+(?:\s+native)?\b/g, ' ')
  const positiveWords = withoutNegated
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
  return frameworks.some((fw) => fw.split('-').every((part) => positiveWords.includes(part)))
}

/** True when a query targets a static site / plain HTML / framework-free web build. */
function isStaticSiteBuildQuery(query: string, words: readonly string[]): boolean {
  if (
    /\b(?:static\s+(?:site|sites|html|page|pages|web|website|build|generator|docs|guide|blog|export)|plain\s+html|ssg|vanilla\s+(?:js|html|dom)|no[- ]framework|framework[- ](?:free|agnostic|less)|without\s+(?:react|vue|svelte|angular|solid|a\s+framework))\b/i.test(
      query,
    )
  ) {
    return true
  }
  return (
    words.includes('static') &&
    words.some((w) =>
      [
        'site',
        'sites',
        'html',
        'page',
        'pages',
        'website',
        'build',
        'generator',
        'docs',
        'guide',
        'blog',
      ].includes(w),
    )
  )
}

/** Non-static capability words remaining after removing static-site / framework framing words. */
function extractResidualStaticQueryWords(words: readonly string[]): string[] {
  const out: string[] = []
  for (const w of words) {
    if (w.length < 2 || HINT_STOP_WORDS.has(w) || STATIC_BUILD_FRAMING_WORDS.has(w)) continue
    if (w.length === 2 && !UI_INTERACTION_SIGNAL_WORDS.has(w)) continue
    if (!out.some((prev) => sameWord(prev, w))) out.push(w)
  }
  return out
}

/** True when residual query terms carry genuine UI or browser interaction intent. */
function hasUiOrInteractionSignal(residualWords: readonly string[]): boolean {
  return residualWords.some((w) => {
    for (const signal of UI_INTERACTION_SIGNAL_WORDS) {
      if (sameWord(w, signal)) return true
    }
    return false
  })
}

function stripSearchEmDashes(text: string): string {
  return text.replace(/\s*\u2014\s*/g, ': ').replace(/\u2014/g, '-')
}

/**
 * Remove em-dashes (`\u2014`) strictly inside JS/TS comments (`//` and `/* ... *\/`) while
 * preserving literal string data (`'...'`, `"..."`, template literals).
 */
export function stripCodeCommentEmDashes(code: string): string {
  if (!code.includes('\u2014')) return code
  let out = ''
  let i = 0
  const len = code.length
  while (i < len) {
    const ch = code[i]!
    const next = code[i + 1]
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch
      out += ch
      i++
      while (i < len) {
        const c = code[i]!
        out += c
        i++
        if (c === '\\' && i < len) {
          out += code[i]!
          i++
          continue
        }
        if (c === quote) break
      }
      continue
    }
    if (ch === '/' && next === '/') {
      const start = i
      i += 2
      while (i < len && code[i] !== '\n') i++
      out += stripSearchEmDashes(code.slice(start, i))
      continue
    }
    if (ch === '/' && next === '*') {
      const start = i
      i += 2
      while (i < len) {
        if (code[i] === '*' && code[i + 1] === '/') {
          i += 2
          break
        }
        i++
      }
      out += stripSearchEmDashes(code.slice(start, i))
      continue
    }
    out += ch
    i++
  }
  return out
}

function relatedOf(
  entry: SearchSourceEntry,
  byName: ReadonlyMap<string, SearchSourceEntry>,
  stack: 'api' | 'app' | undefined,
  accepted: ReadonlySet<string> | null,
  appFrameworks: Record<string, AppFrameworkInstalls> | undefined,
): RelatedCapabilityHint[] {
  const out: RelatedCapabilityHint[] = []
  const seen = new Set<string>()
  const pushRaw = (raw: unknown): void => {
    if (out.length >= 4 || raw === null || raw === undefined) return
    let pkg = ''
    let when: string | undefined
    if (typeof raw === 'string') {
      pkg = raw.trim()
    } else if (typeof raw === 'object') {
      const rec = raw as { package?: unknown; when?: unknown }
      if (typeof rec.package === 'string') pkg = rec.package.trim()
      if (typeof rec.when === 'string' && rec.when.trim()) {
        when = stripSearchEmDashes(rec.when.trim())
      }
    }
    if (!pkg || pkg === entry.name || seen.has(pkg)) return
    const basePkg = pkg.startsWith('@') ? pkg.split('/').slice(0, 2).join('/') : pkg.split('/')[0]!
    const target = byName.get(pkg) ?? byName.get(basePkg)
    if (target) {
      if (!isOfferedPackage(target)) return
      if (stack && target.stack && target.stack !== stack) return
      if (accepted) {
        const written = appFrameworks
          ? packageFramework(target, appFrameworks)
          : typeof target.framework === 'string'
            ? target.framework
            : undefined
        if (written && !accepted.has(written)) return
      }
    }
    seen.add(pkg)
    out.push(when ? { package: pkg, when } : { package: pkg })
  }
  const collectFrom = (source: SearchSourceEntry | undefined): void => {
    if (!source) return
    if (Array.isArray(source.relatedCapabilities)) {
      for (const item of source.relatedCapabilities) pushRaw(item)
    }
    if (Array.isArray(source.related)) {
      for (const item of source.related) pushRaw(item)
    }
  }
  collectFrom(entry)
  if (entry.type === 'provider' && typeof entry.implements === 'string' && entry.implements) {
    collectFrom(byName.get(entry.implements))
  }
  return out
}

export function searchPackages(
  entries: Iterable<SearchSourceEntry>,
  query: string,
  options: SearchOptions = {},
): SearchHit[] {
  const { stack, framework, appFrameworks, limit = DEFAULT_SEARCH_LIMIT } = options
  const accepted = framework
    ? new Set(appFrameworks ? frameworksAcceptedBy(framework, appFrameworks) : [framework])
    : null
  const ranked: Array<
    SearchHit & {
      score: number
      dependsOn: readonly unknown[]
      namedCore: boolean
      namedVendor: boolean
      aggregatesNamedSiblings: boolean
      isProvider: boolean
      implementsTarget?: string
    }
  > = []
  const named = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
  const words = named.split(' ').filter(Boolean)
  const all = [...entries]
  const byName = new Map(all.map((entry) => [entry.name, entry]))
  const supersededByMap = new Map<string, string[]>()
  const defaultProviders = new Set<string>()
  for (const entry of all) {
    if (stack && entry.stack !== stack) continue
    if (!isOfferedPackage(entry)) continue
    if (accepted) {
      const written = appFrameworks
        ? packageFramework(entry, appFrameworks)
        : typeof entry.framework === 'string'
          ? entry.framework
          : undefined
      if (written && !accepted.has(written)) continue
    }
    if (typeof entry.defaultProvider === 'string' && entry.defaultProvider) {
      defaultProviders.add(entry.defaultProvider)
    }
    if (!Array.isArray(entry.supersedes)) continue
    for (const rawTarget of entry.supersedes) {
      if (typeof rawTarget !== 'string' || !rawTarget || rawTarget === entry.name) continue
      const list = supersededByMap.get(rawTarget) ?? []
      if (!list.includes(entry.name)) list.push(entry.name)
      supersededByMap.set(rawTarget, list)
    }
  }
  for (const entry of all) {
    // The rule `loadRegistry(stack)` applies — declared stack equality — kept
    // here so the transport that has no loader (hosted MCP) filters identically.
    if (stack && entry.stack !== stack) continue
    if (!isOfferedPackage(entry)) continue
    if (accepted) {
      const written = appFrameworks
        ? packageFramework(entry, appFrameworks)
        : typeof entry.framework === 'string'
          ? entry.framework
          : undefined
      if (written && !accepted.has(written)) continue
    }
    const score = scoreSearchEntry(entry, query)
    if (score <= 0) continue
    const configuration = Array.isArray(entry.decisionGuide?.configuration)
      ? entry.decisionGuide.configuration.filter(
          (line): line is string => typeof line === 'string' && line.length > 0,
        )
      : []
    const envVars = envVarsOf(entry.secrets)
    const exportedNames = Array.isArray(entry.exports)
      ? rankExportsForQuery(
          entry.exports.filter(
            (n): n is string => typeof n === 'string' && n.length > 0 && !n.startsWith('_'),
          ),
          query,
        ).slice(0, 16)
      : []
    const supersedes = Array.isArray(entry.supersedes)
      ? [
          ...new Set(
            entry.supersedes.filter((target): target is string => {
              if (typeof target !== 'string' || !target || target === entry.name) return false
              const targetEntry = byName.get(target)
              return targetEntry === undefined || isOfferedPackage(targetEntry)
            }),
          ),
        ].sort((a, b) => a.localeCompare(b))
      : []
    const supersededBy = [...(supersededByMap.get(entry.name) ?? [])].sort((a, b) =>
      a.localeCompare(b),
    )
    const related = relatedOf(entry, byName, stack, accepted, appFrameworks)
    ranked.push({
      name: entry.name,
      stack: resolveStack(entry),
      category: entry.category ?? '',
      label: stripSearchEmDashes(entry.label ?? entry.name),
      description: stripSearchEmDashes(entry.description ?? ''),
      ...(configuration.length > 0
        ? { configuration: configuration.map(stripSearchEmDashes) }
        : {}),
      ...(typeof entry.quickStart === 'string' && entry.quickStart
        ? { quickStart: stripCodeCommentEmDashes(entry.quickStart) }
        : {}),
      ...(exportedNames.length > 0 ? { exports: exportedNames } : {}),
      ...(envVars.length > 0 ? { envVars } : {}),
      ...includesOf(entry, byName),
      ...(supersedes.length > 0 ? { supersedes } : {}),
      ...(supersededBy.length > 0 ? { supersededBy } : {}),
      ...(related.length > 0 ? { related } : {}),
      score,
      dependsOn: Array.isArray(entry.runtimeDependencies) ? entry.runtimeDependencies : [],
      namedCore:
        entry.type === 'core' &&
        typeof entry.category === 'string' &&
        entry.category
          .toLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, ' ')
          .trim() === named,
      namedVendor: namesVendorAndCapability(entry, byName, words),
      aggregatesNamedSiblings: false,
      isProvider: entry.type === 'provider',
      ...(typeof entry.implements === 'string' && entry.implements
        ? { implementsTarget: entry.implements }
        : {}),
    })
  }
  // When a query explicitly names 2+ sibling providers of the same core interface
  // (e.g. "Claude Code ... Codex ... Molecule IDE"), promote any offered aggregator provider
  // implementing that same core whose runtimeDependencies bundle those named siblings so the
  // aggregator leads the family ahead of individual providers it already bundles.
  const namedSiblingsByCore = new Map<string, Set<string>>()
  for (const hit of ranked) {
    if (!hit.implementsTarget) continue
    const core = byName.get(hit.implementsTarget)
    if (!core) continue
    const own = hit.name.replace('@molecule/', '').split('-')
    const base = core.name.replace('@molecule/', '').split('-')
    if (own.length <= base.length || base.some((word, index) => own[index] !== word)) continue
    const vendor = own.slice(base.length)
    if (vendor.length > 0 && vendor.every((vw) => words.some((qw) => sameWord(vw, qw)))) {
      const set = namedSiblingsByCore.get(hit.implementsTarget) ?? new Set<string>()
      set.add(hit.name)
      namedSiblingsByCore.set(hit.implementsTarget, set)
    }
  }
  for (const hit of ranked) {
    if (!hit.implementsTarget) continue
    const namedSiblings = namedSiblingsByCore.get(hit.implementsTarget)
    if (!namedSiblings || namedSiblings.size < 2) continue
    const covered = hit.dependsOn.filter(
      (dep): dep is string => typeof dep === 'string' && dep !== hit.name && namedSiblings.has(dep),
    )
    if (covered.length >= 2) {
      hit.score += 30 * covered.length
      hit.aggregatesNamedSiblings = true
    }
  }
  // Equal relevance goes to the package more of the other matches build on: the core before the
  // templates, providers and features that require it ("transactional email" tied
  // @molecule/api-email-templates with @molecule/api-emails, and the name put templates first).
  const dependents = new Map<string, number>()
  for (const hit of ranked)
    for (const name of hit.dependsOn)
      if (typeof name === 'string') dependents.set(name, (dependents.get(name) ?? 0) + 1)
  const builtOn = (hit: { name: string }): number => dependents.get(hit.name) ?? 0
  // A query that names a category (`payments`) leads with its core, the interface the app codes
  // against: the category bonus ties it with every provider, and the in-memory capture provider's
  // field words had put it first, three points ahead. Of two equal matches the shorter name holds
  // more of the query (`stripe`: api-payments-stripe before api-kyc-stripe-identity). Ahead of both
  // goes an aggregator covering 2+ named sibling providers, then a provider whose vendor and
  // capability the query names ({@link namesVendorAndCapability}).
  const wantsCaptureStub = /\b(?:capture|mock|stub|fake|offline|simulate)\b/i.test(query)
  const isCaptureStub = (hit: { name: string; isProvider: boolean }): number =>
    !wantsCaptureStub && hit.isProvider && hit.name.endsWith('-capture') ? 1 : 0
  const isDefaultProvider = (hit: { name: string }): number =>
    defaultProviders.has(hit.name) ? 1 : 0
  const nameLength = (hit: { name: string }): number => hit.name.split('-').length
  ranked.sort(
    (a, b) =>
      Number(b.aggregatesNamedSiblings) - Number(a.aggregatesNamedSiblings) ||
      Number(b.namedVendor) - Number(a.namedVendor) ||
      Number(b.namedCore) - Number(a.namedCore) ||
      isCaptureStub(a) - isCaptureStub(b) ||
      b.score - a.score ||
      builtOn(b) - builtOn(a) ||
      nameLength(a) - nameLength(b) ||
      isDefaultProvider(b) - isDefaultProvider(a) ||
      a.name.localeCompare(b.name),
  )
  const frameworkKeys = Object.keys(appFrameworks ?? {})
  const staticBuildQuery = isStaticSiteBuildQuery(query, words)
  const requestsUiFramework = queryExplicitlyRequestsUiFramework(query, frameworkKeys)
  const ordered = accepted
    ? ranked
    : onePlacePerFeature(ranked, frameworkKeys, query, staticBuildQuery && !requestsUiFramework)
  // For multi-capability queries (4+ distinct substantive words spanning multiple categories)
  // that do not name a single exact package, symbol, or single category without secondary
  // requested capabilities, reserve slots for independently matched capability categories and
  // cap any single category/family to at most Math.ceil(limit / 2) slots during top-limit
  // selection so secondary requested capabilities earn visibility inside the result window.
  const distinctSubstantiveWords: string[] = []
  for (const word of words) {
    if (word.length < 3 || HINT_STOP_WORDS.has(word)) continue
    if (!distinctSubstantiveWords.some((prev) => sameWord(prev, word))) {
      distinctSubstantiveWords.push(word)
    }
  }
  const familyOf = (hit: { name: string; category: string; implementsTarget?: string }): string =>
    hit.category || hit.implementsTarget || hit.name
  const structuredIdentityWordsOf = (entry: SearchSourceEntry | undefined): string[] => {
    if (!entry) return []
    const out: string[] = []
    const pushTokens = (raw: string | undefined): void => {
      if (!raw) return
      for (const tok of raw
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim()
        .split(' ')) {
        if (
          tok.length >= 3 &&
          !HINT_STOP_WORDS.has(tok) &&
          tok !== 'molecule' &&
          tok !== 'api' &&
          tok !== 'app'
        ) {
          out.push(tok)
        }
      }
    }
    pushTokens(entry.name)
    pushTokens(entry.category)
    for (const hint of entry.intentHints ?? []) pushTokens(hint)
    return out
  }
  const STRUCTURAL_CAPABILITY_TOKENS = new Set([
    'resource',
    'resources',
    'provider',
    'providers',
    'client',
    'clients',
    'adapter',
    'adapters',
    'default',
    'core',
    'express',
    'fastify',
    'koa',
    'hono',
    'nestjs',
    'react',
    'vue',
    'svelte',
    'solid',
    'angular',
    'native',
    'html',
    'bond',
    'bonds',
    'utilities',
    'utility',
    'utils',
    'util',
    'helper',
    'helpers',
    'middleware',
    'plugin',
    'plugins',
    'module',
    'modules',
  ])
  const stripStructuralCapabilityTokens = (
    tokens: readonly string[],
    entryType?: string,
  ): string[] => {
    if (tokens.length <= 1) return [...tokens]
    const filtered = tokens.filter((tok, idx) => {
      if (tok === 'locales' || tok === 'locale') return true
      if (STRUCTURAL_CAPABILITY_TOKENS.has(tok)) return false
      if (
        idx === 0 &&
        typeof entryType === 'string' &&
        entryType !== 'locales' &&
        sameWord(tok, entryType)
      ) {
        return false
      }
      return true
    })
    return filtered.length > 0 ? filtered : [...tokens]
  }
  const coreCapabilityWordsOf = (entry: SearchSourceEntry | undefined): string[] => {
    if (!entry) return []
    const targetName =
      typeof entry.implements === 'string' && entry.implements ? entry.implements : entry.name
    const raw = targetName
      .replace(/^@molecule\//, '')
      .toLowerCase()
      .split('-')
      .filter((w) => w.length >= 3 && w !== 'api' && w !== 'app' && !HINT_STOP_WORDS.has(w))
    return stripStructuralCapabilityTokens(raw, entry.type)
  }
  const categoryCapabilityWordsOf = (entry: SearchSourceEntry | undefined): string[] => {
    if (!entry || typeof entry.category !== 'string' || !entry.category) return []
    const raw = entry.category
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
      .split(' ')
      .filter((w) => w.length >= 3 && w !== 'api' && w !== 'app' && !HINT_STOP_WORDS.has(w))
    return stripStructuralCapabilityTokens(raw, entry.type)
  }

  const exactSecondaryFamilies = new Set<string>()
  const weakSecondaryFamilies = new Set<string>()
  if (ordered.length > 0 && distinctSubstantiveWords.length >= 4) {
    const primaryFamily = familyOf(ordered[0]!)
    const primaryCoveredWords: string[] = []
    for (const hit of ordered) {
      if (familyOf(hit) !== primaryFamily) continue
      const idWords = structuredIdentityWordsOf(byName.get(hit.name))
      for (const qw of distinctSubstantiveWords) {
        if (
          !primaryCoveredWords.some((prev) => sameWord(prev, qw)) &&
          idWords.some((iw) => sameWord(iw, qw))
        ) {
          primaryCoveredWords.push(qw)
        }
      }
    }
    const unexplainedWords = distinctSubstantiveWords.filter(
      (qw) => !primaryCoveredWords.some((cw) => sameWord(cw, qw)),
    )
    if (unexplainedWords.length > 0) {
      for (const hit of ordered) {
        const fam = familyOf(hit)
        if (fam === primaryFamily || exactSecondaryFamilies.has(fam)) continue
        const entry = byName.get(hit.name)
        const idWords = structuredIdentityWordsOf(entry)
        if (idWords.length === 0) continue
        const unexplainedHits = unexplainedWords.filter((uw) =>
          idWords.some((iw) => sameWord(iw, uw)),
        )
        if (unexplainedHits.length === 0) continue
        const totalIdHits = distinctSubstantiveWords.filter((qw) =>
          idWords.some((iw) => sameWord(iw, qw)),
        )
        const coreCapWords = coreCapabilityWordsOf(entry)
        const catCapWords = categoryCapabilityWordsOf(entry)
        const isLocaleBundle = entry?.type === 'locales'
        const exactCoreCapMatched =
          !isLocaleBundle &&
          coreCapWords.length > 0 &&
          coreCapWords.every((cw) => distinctSubstantiveWords.some((qw) => sameWord(cw, qw))) &&
          coreCapWords.some((cw) => unexplainedWords.some((uw) => sameWord(cw, uw)))
        const exactCategoryMatched =
          !isLocaleBundle &&
          catCapWords.length > 0 &&
          catCapWords.every((cw) => distinctSubstantiveWords.some((qw) => sameWord(cw, qw))) &&
          catCapWords.some((cw) => unexplainedWords.some((uw) => sameWord(cw, uw)))
        if (unexplainedHits.length >= 2 || exactCoreCapMatched || exactCategoryMatched) {
          exactSecondaryFamilies.add(fam)
          weakSecondaryFamilies.delete(fam)
        } else if (totalIdHits.length >= 2) {
          weakSecondaryFamilies.add(fam)
        }
      }
    }
  }

  const independentSecondaryFamilies = new Set([
    ...exactSecondaryFamilies,
    ...weakSecondaryFamilies,
  ])
  const hasIndependentSecondaryFamilies = independentSecondaryFamilies.size > 0
  const namedVendorFamilies = new Set(
    ordered.filter((hit) => hit.namedVendor).map((hit) => familyOf(hit)),
  )
  const isExactSingleTarget =
    ordered.length === 0 ||
    ordered[0]!.score >= 400 ||
    (ordered.some((hit) => hit.namedCore) && !hasIndependentSecondaryFamilies)
  const isFocusedSingleVendorOnly =
    namedVendorFamilies.size === 1 && !hasIndependentSecondaryFamilies
  const distinctFamilies = new Set(ordered.map((hit) => familyOf(hit)))
  const shouldDiversify =
    limit >= 4 &&
    distinctSubstantiveWords.length >= 4 &&
    distinctFamilies.size >= 2 &&
    !isExactSingleTarget &&
    !isFocusedSingleVendorOnly
  const sliced = shouldDiversify
    ? diversifyByFamily(ordered, limit, exactSecondaryFamilies, weakSecondaryFamilies)
    : ordered.slice(0, limit)

  // When an unfiltered (or framework-free) query targets a static site/build AND expresses
  // UI/interaction intent beyond static-build framing, offer ONE separate, deduplicated
  // framework-free (`framework: "none"`) app package if none with genuine positive residual
  // relevance already survived inside `limit`. Preserves exact matches, explicit `stack: "api"`,
  // explicit UI frameworks, visibility filters (`isOfferedPackage`), and `limit`.
  let promotedNeutralAppName: string | undefined
  if (
    stack === undefined &&
    (framework === undefined || framework === 'none') &&
    limit >= 2 &&
    !isExactSingleTarget &&
    staticBuildQuery &&
    !requestsUiFramework
  ) {
    const residualWords = extractResidualStaticQueryWords(words)
    if (residualWords.length > 0 && hasUiOrInteractionSignal(residualWords)) {
      const residualQuery = residualWords.join(' ')
      const isFrameworkFreeAppEntry = (entry: SearchSourceEntry | undefined): boolean => {
        if (!entry || !isOfferedPackage(entry) || resolveStack(entry) !== 'app') return false
        const written = appFrameworks
          ? packageFramework(entry, appFrameworks)
          : typeof entry.framework === 'string'
            ? entry.framework
            : undefined
        return !written || written === 'none'
      }
      const hasRelevantNeutralInWindow = sliced.some((hit) => {
        const entry = byName.get(hit.name)
        return isFrameworkFreeAppEntry(entry) && scoreSearchEntry(entry!, residualQuery) >= 12
      })
      if (!hasRelevantNeutralInWindow) {
        const neutralCandidates = searchPackages(all, residualQuery, {
          stack: 'app',
          framework: 'none',
          appFrameworks,
          limit: 8,
        })
        const slicedNames = new Set(sliced.map((h) => h.name))
        const topNeutral = neutralCandidates.find((cand) => {
          if (slicedNames.has(cand.name)) return false
          const entry = byName.get(cand.name)
          return isFrameworkFreeAppEntry(entry) && scoreSearchEntry(entry!, residualQuery) >= 12
        })
        if (topNeutral) {
          const existingRanked = ordered.find((h) => h.name === topNeutral.name)
          const entry = byName.get(topNeutral.name)!
          const promotedHit = existingRanked ?? {
            name: topNeutral.name,
            stack: 'app' as const,
            category: topNeutral.category,
            label: topNeutral.label,
            description: topNeutral.description,
            ...(topNeutral.configuration ? { configuration: topNeutral.configuration } : {}),
            ...(typeof entry.quickStart === 'string' && entry.quickStart
              ? { quickStart: entry.quickStart }
              : {}),
            ...(topNeutral.exports ? { exports: topNeutral.exports } : {}),
            ...(topNeutral.envVars ? { envVars: topNeutral.envVars } : {}),
            ...includesOf(entry, byName),
            ...(topNeutral.supersedes ? { supersedes: topNeutral.supersedes } : {}),
            ...(topNeutral.supersededBy ? { supersededBy: topNeutral.supersededBy } : {}),
            ...(topNeutral.related ? { related: topNeutral.related } : {}),
            score: scoreSearchEntry(entry, residualQuery),
            dependsOn: Array.isArray(entry.runtimeDependencies) ? entry.runtimeDependencies : [],
            namedCore: false,
            namedVendor: false,
            aggregatesNamedSiblings: false,
            isProvider: entry.type === 'provider',
            ...(typeof entry.implements === 'string' && entry.implements
              ? { implementsTarget: entry.implements }
              : {}),
          }
          if (sliced.length < limit) {
            sliced.push(promotedHit)
            promotedNeutralAppName = promotedHit.name
          } else {
            let replaceIdx = -1
            for (let idx = sliced.length - 1; idx >= 1; idx--) {
              const cur = sliced[idx]!
              if (
                cur.score < 400 &&
                !cur.namedCore &&
                !cur.namedVendor &&
                !cur.aggregatesNamedSiblings
              ) {
                replaceIdx = idx
                break
              }
            }
            if (replaceIdx >= 1) {
              sliced[replaceIdx] = promotedHit
              promotedNeutralAppName = promotedHit.name
            }
          }
        }
      }
    }
  }

  const topCategory = sliced[0]?.category
  const topImplements = sliced[0]?.implementsTarget ?? sliced[0]?.name
  const quickStartFamilies = new Set<string>()
  return sliced.map(
    (
      {
        score: _score,
        dependsOn: _dependsOn,
        namedCore: _namedCore,
        namedVendor: _namedVendor,
        aggregatesNamedSiblings: _aggregatesNamedSiblings,
        isProvider: _isProvider,
        implementsTarget,
        quickStart,
        exports: exportedNames,
        ...hit
      },
      index,
    ) => {
      const fam = hit.category || implementsTarget || hit.name
      const isPromotedNeutral = hit.name === promotedNeutralAppName
      const isSiblingProvider =
        index < 3 &&
        (Boolean(topCategory && hit.category === topCategory) ||
          Boolean(topImplements && implementsTarget === topImplements))
      const includeExports =
        index < EXPORTS_HITS ||
        isSiblingProvider ||
        isPromotedNeutral ||
        (shouldDiversify && independentSecondaryFamilies.has(fam) && !quickStartFamilies.has(fam))
      const eligibleForQuickStart =
        Boolean(quickStart) &&
        !quickStartFamilies.has(fam) &&
        quickStartFamilies.size < QUICK_START_HITS &&
        (index < QUICK_START_HITS ||
          isPromotedNeutral ||
          (shouldDiversify && independentSecondaryFamilies.has(fam)))
      if (eligibleForQuickStart) quickStartFamilies.add(fam)
      if (!includeExports && !eligibleForQuickStart) return hit
      return {
        ...hit,
        ...(eligibleForQuickStart ? { quickStart } : {}),
        ...(includeExports && exportedNames ? { exports: exportedNames } : {}),
      }
    },
  )
}

function rankExportsForQuery(exports: readonly string[], query: string): string[] {
  const tokens = query
    .toLowerCase()
    .replace(/[()]/g, ' ')
    .split(/[^a-z0-9_$-]+/)
    .filter((t) => t.length >= 2)
  if (tokens.length === 0) return [...exports]
  const scored = exports.map((sym, idx) => {
    const lower = sym.toLowerCase()
    let tier = 2
    for (const tok of tokens) {
      if (lower === tok) {
        tier = 0
        break
      }
      if (tok.length >= 3 && (lower.includes(tok) || (lower.length >= 4 && tok.includes(lower)))) {
        tier = Math.min(tier, 1)
      }
    }
    return { sym, tier, idx }
  })
  scored.sort((a, b) => a.tier - b.tier || a.idx - b.idx)
  return scored.map((entry) => entry.sym)
}

/**
 * What one add of an entry also installs and wires: the core a provider implements (when the provider
 * declares it), any sibling providers bundled by an aggregator provider (such as
 * `@molecule/api-agent-transcript-autodetect`), and an interface's default provider (declared only
 * when nothing in the project implements the interface, as `mlcl add` decides).
 *
 * @param entry - A registry entry.
 * @param byName - Optional lookup of all registry entries by package name.
 * @returns `{ includes }`, or nothing when the add brings none.
 */
function includesOf(
  entry: SearchSourceEntry,
  byName?: ReadonlyMap<string, SearchSourceEntry>,
): { includes?: string } {
  const peers = Array.isArray(entry.moleculePeers) ? entry.moleculePeers : []
  const deps = Array.isArray(entry.runtimeDependencies) ? entry.runtimeDependencies : []
  const bundledSiblings =
    entry.type === 'provider' && entry.implements && byName
      ? deps.filter((dep) => {
          if (typeof dep !== 'string' || dep === entry.name || dep === entry.implements) {
            return false
          }
          const target = byName.get(dep)
          return (
            target !== undefined &&
            target.implements === entry.implements &&
            isOfferedPackage(target)
          )
        })
      : []
  const compactBundledList = (siblings: readonly string[], coreName?: string): string => {
    if (siblings.length <= 1 || !coreName) return siblings.join(', ')
    const prefix = `${coreName}-`
    const prefixed: string[] = []
    const other: string[] = []
    for (const s of siblings) {
      if (s.startsWith(prefix)) prefixed.push(s.slice(prefix.length))
      else other.push(s)
    }
    if (prefixed.length >= 2) {
      const group = `${prefix}{${prefixed.join(', ')}}`
      return other.length > 0 ? `${group}, ${other.join(', ')}` : group
    }
    return siblings.join(', ')
  }
  const bundledSuffix =
    bundledSiblings.length > 0
      ? `; bundles: ${compactBundledList(bundledSiblings, entry.implements)}`
      : ''
  if (entry.type === 'provider' && entry.implements && peers.includes(entry.implements))
    return {
      includes: `${entry.implements}, its interface (your code imports it): one add installs both${bundledSuffix}`,
    }
  if (bundledSiblings.length > 0) {
    return { includes: `bundles: ${compactBundledList(bundledSiblings, entry.implements)}` }
  }
  if (entry.defaultProvider)
    return {
      includes: `${entry.defaultProvider}, its default provider, unless the project has a provider for it: one add installs both`,
    }
  return {}
}

/**
 * The command that installs and wires a hit, as every search surface prints it. `npx mlcl` is how
 * every doc and skill spells the CLI: it runs with or without a global install, where a bare
 * `mlcl add` fails in a home that has none.
 *
 * @param name - Full package name.
 * @returns The command line.
 */
export function installCommand(name: string): string {
  return `${CLI_COMMAND} add ${name} --inject`
}

/** Maximum Quick Start characters serialized per search hit before clean statement truncation. */
export const QUICK_START_MAX_CHARS = 600

interface QuickStartScanState {
  depth: number
  inBlockComment: boolean
  inTemplate: boolean
  templateBraceDepths: number[]
  openJsxTag: boolean
  jsxElementDepth: number
}

/**
 * Scan one TypeScript/TSX line while preserving multi-line block-comment,
 * template-literal, and JSX tag/element nesting state, updating net delimiter
 * balance (`{}`, `()`, `[]`) and returning the uncommented code portion.
 */
function scanQuickStartLine(line: string, state: QuickStartScanState): string {
  let quote: string | null = null
  let code = ''
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    const next = line[i + 1]
    if (state.inBlockComment) {
      if (ch === '*' && next === '/') {
        state.inBlockComment = false
        i++
      }
      continue
    }
    if (state.inTemplate) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === '`') {
        state.inTemplate = false
        continue
      }
      if (ch === '$' && next === '{') {
        state.inTemplate = false
        state.templateBraceDepths.push(1)
        state.depth++
        code += '${'
        i++
        continue
      }
      continue
    }
    if (quote) {
      code += ch
      if (ch === '\\') {
        if (next !== undefined) code += next
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '/' && next === '/') break
    if (ch === '/' && next === '*') {
      state.inBlockComment = true
      i++
      continue
    }
    // Skip JS/TS regex literals (`/pattern/flags`) so slashes, quotes, or brackets inside a regex
    // (for example `/^https?:\/\//` or `/['"{}()]/`) never corrupt brace depth or comment scanning.
    if (ch === '/' && !state.openJsxTag) {
      const prevTrimmed = code.trimEnd()
      const prevCh = prevTrimmed.slice(-1)
      const canStartRegex =
        prevTrimmed === '' ||
        '([,{;:?!=&|^~+-*%<>'.includes(prevCh) ||
        /\b(?:return|case|throw|in|of|typeof|void|delete|new|yield|await|else|do)$/.test(
          prevTrimmed,
        )
      if (canStartRegex) {
        let j = i + 1
        let inCharClass = false
        let closed = false
        while (j < line.length) {
          const rc = line[j]
          if (rc === '\\') {
            j += 2
            continue
          }
          if (rc === '[' && !inCharClass) {
            inCharClass = true
            j++
            continue
          }
          if (rc === ']' && inCharClass) {
            inCharClass = false
            j++
            continue
          }
          if (rc === '/' && !inCharClass) {
            closed = true
            j++
            while (j < line.length && /[a-z]/i.test(line[j]!)) j++
            break
          }
          j++
        }
        if (closed) {
          code += line.slice(i, j)
          i = j - 1
          continue
        }
      }
    }
    if (ch === "'" || ch === '"') {
      quote = ch
      code += ch
      continue
    }
    if (ch === '`') {
      state.inTemplate = true
      code += ch
      continue
    }
    if (ch === '=' && next === '>') {
      code += '=>'
      i++
      continue
    }
    // Track top-level JSX opening tags (`<Comp ...>` / `<Comp .../>`), fragments (`<>`),
    // and closing tags (`</Comp>` / `</>`) while ignoring expression braces (`depth > 0`).
    if (state.depth === 0) {
      if (ch === '<' && next === '/') {
        const closeEnd = line.indexOf('>', i + 2)
        if (closeEnd !== -1) {
          code += line.slice(i, closeEnd + 1)
          state.jsxElementDepth = Math.max(0, state.jsxElementDepth - 1)
          i = closeEnd
          continue
        }
      } else if (ch === '<' && next === '>') {
        code += '<>'
        state.jsxElementDepth++
        i++
        continue
      } else if (!state.openJsxTag && ch === '<' && next !== undefined && /[A-Za-z]/.test(next)) {
        const prevNonSpace = code.trimEnd().slice(-1)
        const looksLikeJsxStart =
          prevNonSpace === '' ||
          prevNonSpace === ';' ||
          prevNonSpace === '(' ||
          prevNonSpace === '=' ||
          prevNonSpace === ':' ||
          prevNonSpace === '?' ||
          prevNonSpace === ',' ||
          prevNonSpace === '>' ||
          /\b(?:return|export|default)$/.test(code.trimEnd())
        if (looksLikeJsxStart) {
          state.openJsxTag = true
        }
      } else if (state.openJsxTag && ch === '/' && next === '>') {
        code += '/>'
        state.openJsxTag = false
        i++
        continue
      } else if (state.openJsxTag && ch === '>') {
        code += '>'
        state.openJsxTag = false
        state.jsxElementDepth++
        continue
      }
    }
    code += ch
    if (ch === '{') {
      state.depth++
      if (state.templateBraceDepths.length > 0) {
        state.templateBraceDepths[state.templateBraceDepths.length - 1]++
      }
    } else if (ch === '}') {
      state.depth = Math.max(0, state.depth - 1)
      if (state.templateBraceDepths.length > 0) {
        state.templateBraceDepths[state.templateBraceDepths.length - 1]--
        if (state.templateBraceDepths[state.templateBraceDepths.length - 1] === 0) {
          state.templateBraceDepths.pop()
          state.inTemplate = true
        }
      }
    } else if (ch === '(' || ch === '[') {
      state.depth++
    } else if (ch === ')' || ch === ']') {
      state.depth = Math.max(0, state.depth - 1)
    }
  }
  return code
}

/** True when a trimmed code snippet/statement is an incomplete control-flow or statement head. */
function isIncompleteStatementHead(code: string): boolean {
  const trimmed = code.trim()
  if (!trimmed) return false
  if (/[;}]$/.test(trimmed)) return false
  if (
    /^(?:(?:else\s+)?if|while|for(?:\s+await)?|with|catch|switch)\s*\([\s\S]*\)\s*$/.test(trimmed)
  ) {
    return true
  }
  if (
    /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function(?:\s*\*|\s+[A-Za-z_$][\w$]*)?\s*(?:<[\s\S]*>)?\s*\([\s\S]*\)\s*(?::[\s\S]*)?$/.test(
      trimmed,
    )
  ) {
    return true
  }
  if (/^(?:export\s+)?(?:abstract\s+)?class\b[\s\S]*$/.test(trimmed) && !trimmed.includes('{')) {
    return true
  }
  if (/^(?:else|do|try|finally)\s*$/.test(trimmed)) return true
  if (/^(?:case\s+[^:]+|default)\s*:$/.test(trimmed)) return true
  if (
    /(?:[,=:+?*&|^~!<>/%-]|\b(?:return|throw|await|yield|new|typeof|void|delete|in|instanceof|of|extends|implements|as|satisfies|const|let|var|export|default|async|function|class|type|interface))\s*$/.test(
      trimmed,
    )
  ) {
    return true
  }
  return false
}

/** Leading indentation width (spaces) of a line. */
function lineIndent(line: string): number {
  let count = 0
  for (let i = 0; i < line.length; i++) {
    if (line[i] === ' ') count++
    else if (line[i] === '\t') count += 2
    else break
  }
  return count
}

/** True when the next non-empty, non-comment line continues the current statement. */
function nextLineContinuesStatement(
  lines: readonly string[],
  currentIdx: number,
  currentCode: string,
): boolean {
  const currentTrimmed = currentCode.trim()
  const currentTerminated = /[;}]$/.test(currentTrimmed)
  const currentIndent = lineIndent(lines[currentIdx]!)
  for (let j = currentIdx + 1; j < lines.length; j++) {
    const rawNext = lines[j]!
    const trimmed = rawNext.trim()
    if (!trimmed || trimmed.startsWith('//')) continue
    if (
      /^(?:\.(?!\.\.)|\?\.|\b(?:else|catch|finally)\b|&&|\|\||\?\?|[?:,)\]}])/.test(trimmed) ||
      (!currentTerminated && trimmed.startsWith('{'))
    ) {
      return true
    }
    // An indented line after an unterminated statement (e.g. `if (!result.valid)\n  return res`)
    // is a braceless body or multiline continuation, never a clean statement boundary.
    if (!currentTerminated && currentTrimmed.length > 0 && lineIndent(rawNext) > currentIndent) {
      return true
    }
    return false
  }
  return false
}

/** Strip trailing blank and comment-only lines so truncation never leaves an orphaned header comment. */
function stripTrailingCommentsAndBlanks(lines: string[]): void {
  while (lines.length > 0) {
    const t = lines[lines.length - 1].trim()
    if (t === '' || t.startsWith('//')) {
      lines.pop()
      continue
    }
    break
  }
}

/**
 * True when a trimmed snippet has at least one executable runtime statement beyond comments,
 * imports, re-exports, ambient `declare` statements, and TypeScript `interface`/`type` declarations.
 */
function hasExecutableCode(lines: readonly string[]): boolean {
  let inBlockComment = false
  let inImport = false
  let nonExecMode: 'none' | 'awaitBrace' | 'braceBlock' | 'typeAlias' = 'none'
  let nonExecDepth = 0
  let awaitAngleDepth = 0
  let awaitParenDepth = 0
  let prevTypeLineContinues = false
  let pendingExport: 'none' | 'export' | 'exportDefault' = 'none'
  const scanTopLevelBodyBrace = (
    text: string,
    initAngles = 0,
    initParens = 0,
  ): { braceIdx: number; angleDepth: number; parenDepth: number } => {
    let angleDepth = initAngles
    let parenDepth = initParens
    let quote: string | null = null
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]!
      const next = text[i + 1]
      if (quote) {
        if (ch === '\\') {
          i++
          continue
        }
        if (ch === quote) quote = null
        continue
      }
      if (ch === '/' && next === '/') break
      if (ch === '/' && next === '*') {
        const end = text.indexOf('*/', i + 2)
        if (end === -1) break
        i = end + 1
        continue
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
        continue
      }
      if (ch === '<') angleDepth++
      else if (ch === '>' && text[i - 1] !== '=' && angleDepth > 0) angleDepth--
      else if (ch === '(' || ch === '[') parenDepth++
      else if ((ch === ')' || ch === ']') && parenDepth > 0) parenDepth--
      else if (ch === '{' && angleDepth === 0 && parenDepth === 0) {
        return { braceIdx: i, angleDepth, parenDepth }
      }
    }
    return { braceIdx: -1, angleDepth, parenDepth }
  }
  const countDelims = (text: string, includeAngles = false): number => {
    let delta = 0
    let quote: string | null = null
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]!
      const next = text[i + 1]
      if (quote) {
        if (ch === '\\') {
          i++
          continue
        }
        if (ch === quote) quote = null
        continue
      }
      if (ch === '/' && next === '/') break
      if (ch === '/' && next === '*') {
        const end = text.indexOf('*/', i + 2)
        if (end === -1) break
        i = end + 1
        continue
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
        continue
      }
      if (ch === '{' || ch === '(' || ch === '[') delta++
      else if (ch === '}' || ch === ')' || ch === ']') delta--
      else if (includeAngles && ch === '<') delta++
      else if (includeAngles && ch === '>' && text[i - 1] !== '=') delta--
    }
    return delta
  }
  const countBraces = (text: string): number => {
    let delta = 0
    let quote: string | null = null
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]!
      const next = text[i + 1]
      if (quote) {
        if (ch === '\\') {
          i++
          continue
        }
        if (ch === quote) quote = null
        continue
      }
      if (ch === '/' && next === '/') break
      if (ch === '/' && next === '*') {
        const end = text.indexOf('*/', i + 2)
        if (end === -1) break
        i = end + 1
        continue
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
        continue
      }
      if (ch === '{') delta++
      else if (ch === '}') delta--
    }
    return delta
  }
  const stripLineComments = (rawLine: string): string => {
    let out = ''
    let quote: string | null = null
    let i = 0
    while (i < rawLine.length) {
      if (inBlockComment) {
        const end = rawLine.indexOf('*/', i)
        if (end === -1) return out.trim()
        inBlockComment = false
        out += ' '
        i = end + 2
        continue
      }
      const ch = rawLine[i]!
      const next = rawLine[i + 1]
      if (quote) {
        out += ch
        if (ch === '\\' && i + 1 < rawLine.length) {
          out += rawLine[i + 1]!
          i += 2
          continue
        }
        if (ch === quote) quote = null
        i++
        continue
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
        out += ch
        i++
        continue
      }
      if (ch === '/' && next === '/') break
      if (ch === '/' && next === '*') {
        const end = rawLine.indexOf('*/', i + 2)
        if (end === -1) {
          inBlockComment = true
          break
        }
        out += ' '
        i = end + 2
        continue
      }
      out += ch
      i++
    }
    return out.trim()
  }
  const stripTrailingLineComment = (text: string): string => text.trimEnd()
  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    let line = stripLineComments(lines[lineIdx]!)
    if (!line) continue
    if (inImport) {
      if (/\bfrom\s+['"]/.test(line) || line.endsWith(';')) inImport = false
      continue
    }
    if (nonExecMode === 'awaitBrace') {
      const codeOnly = stripTrailingLineComment(line)
      const { braceIdx, angleDepth, parenDepth } = scanTopLevelBodyBrace(
        codeOnly,
        awaitAngleDepth,
        awaitParenDepth,
      )
      awaitAngleDepth = angleDepth
      awaitParenDepth = parenDepth
      if (braceIdx !== -1) {
        const afterBrace = codeOnly.slice(braceIdx)
        nonExecDepth = countBraces(afterBrace)
        nonExecMode = nonExecDepth > 0 ? 'braceBlock' : 'none'
        awaitAngleDepth = 0
        awaitParenDepth = 0
      } else if (awaitAngleDepth === 0 && awaitParenDepth === 0 && codeOnly.endsWith(';')) {
        nonExecMode = 'none'
      }
      continue
    }
    if (nonExecMode === 'braceBlock') {
      nonExecDepth += countBraces(line)
      if (nonExecDepth <= 0) {
        nonExecMode = 'none'
        nonExecDepth = 0
      }
      continue
    }
    if (nonExecMode === 'typeAlias') {
      const codeOnly = stripTrailingLineComment(line)
      if (nonExecDepth > 0 || prevTypeLineContinues || /^[|&?:,>}\])]/.test(codeOnly)) {
        nonExecDepth = Math.max(0, nonExecDepth + countDelims(codeOnly, true))
        prevTypeLineContinues =
          /(?:[=|&,:?({[<]|\b(?:extends|infer|keyof|typeof|readonly|unique|asserts|is|in|out)\b)\s*$/.test(
            codeOnly,
          )
        if (nonExecDepth === 0 && !prevTypeLineContinues && codeOnly.endsWith(';')) {
          nonExecMode = 'none'
        }
        continue
      }
      nonExecMode = 'none'
    }
    if (/^import\b/.test(line)) {
      if (!/\bfrom\s+['"]/.test(line) && !/^import\s+['"]/.test(line)) inImport = true
      continue
    }
    // Skip standalone directive prologues (`'use client'`, `'use server'`, `'use strict'`, `'use cache'`).
    if (/^['"]use\s+[a-z]+['"];?$/i.test(line)) {
      continue
    }
    if (pendingExport !== 'none') {
      const prefix = pendingExport === 'exportDefault' ? 'export default ' : 'export '
      pendingExport = 'none'
      line = `${prefix}${line}`
    }
    const strippedExportLine = stripTrailingLineComment(line)
    if (strippedExportLine === 'export') {
      pendingExport = 'export'
      continue
    }
    if (/^export\s+default$/.test(strippedExportLine)) {
      pendingExport = 'exportDefault'
      continue
    }
    if (/^export\s+(?:type\s+)?(?:\*|\{)/.test(line)) {
      if (!/\bfrom\s+['"]/.test(line) && !line.endsWith(';') && !line.includes('}')) {
        inImport = true
      }
      continue
    }
    if (/^(?:export\s+(?:default\s+)?)?(?:declare\s+)?interface\b/.test(line)) {
      const codeOnly = stripTrailingLineComment(line)
      const { braceIdx, angleDepth, parenDepth } = scanTopLevelBodyBrace(codeOnly)
      if (braceIdx !== -1) {
        const delta = countBraces(codeOnly.slice(braceIdx))
        if (delta > 0) {
          nonExecMode = 'braceBlock'
          nonExecDepth = delta
        }
      } else {
        nonExecMode = 'awaitBrace'
        awaitAngleDepth = angleDepth
        awaitParenDepth = parenDepth
      }
      continue
    }
    if (/^(?:export\s+)?(?:declare\s+)?type\s+[A-Za-z_$][\w$]*/.test(line)) {
      const codeOnly = stripTrailingLineComment(line)
      const delta = countDelims(codeOnly, true)
      const continues =
        /(?:[=|&,:?({[<]|\b(?:extends|infer|keyof|typeof|readonly|unique|asserts|is|in|out)\b)\s*$/.test(
          codeOnly,
        )
      if (delta > 0 || continues || !codeOnly.endsWith(';')) {
        nonExecMode = 'typeAlias'
        nonExecDepth = Math.max(0, delta)
        prevTypeLineContinues = continues
      }
      continue
    }
    if (/^(?:export\s+)?declare\b/.test(line)) {
      const codeOnly = stripTrailingLineComment(line)
      const { braceIdx, angleDepth, parenDepth } = scanTopLevelBodyBrace(codeOnly)
      if (braceIdx !== -1) {
        const delta = countBraces(codeOnly.slice(braceIdx))
        if (delta > 0) {
          nonExecMode = 'braceBlock'
          nonExecDepth = delta
        }
      } else if (angleDepth > 0 || parenDepth > 0) {
        nonExecMode = 'awaitBrace'
        awaitAngleDepth = angleDepth
        awaitParenDepth = parenDepth
      } else if (!codeOnly.endsWith(';')) {
        let peekIdx = lineIdx + 1
        while (peekIdx < lines.length) {
          const peek = lines[peekIdx]!.trim()
          if (!peek || peek.startsWith('//')) {
            peekIdx++
            continue
          }
          if (peek.startsWith('{')) {
            lineIdx = peekIdx
            const nextDelta = countBraces(peek)
            if (nextDelta > 0) {
              nonExecMode = 'braceBlock'
              nonExecDepth = nextDelta
            }
          }
          break
        }
      }
      continue
    }
    // Type-only namespaces (`namespace Foo { export type Bar = string; export interface Baz {} }`)
    // emit no runtime code; inspect the namespace body recursively before counting it as executable.
    if (/^(?:export\s+)?(?:namespace|module)\s+(?:[A-Za-z_$][\w$.]*|['"][^'"]+['"])/.test(line)) {
      let braceIdx = line.indexOf('{')
      let activeLine = line
      if (braceIdx === -1) {
        let peekIdx = lineIdx + 1
        while (peekIdx < lines.length) {
          const peek = lines[peekIdx]!.trim()
          if (!peek || peek.startsWith('//')) {
            peekIdx++
            continue
          }
          if (peek.startsWith('{')) {
            lineIdx = peekIdx
            activeLine = peek
            braceIdx = 0
          }
          break
        }
      }
      if (braceIdx !== -1) {
        const innerLines: string[] = []
        let trailingAfterClose = ''
        const afterOpen = activeLine.slice(braceIdx + 1)
        let nsDepth = 1 + countBraces(afterOpen)
        if (nsDepth <= 0) {
          const closeIdx = afterOpen.lastIndexOf('}')
          const inner = closeIdx >= 0 ? afterOpen.slice(0, closeIdx) : afterOpen
          if (inner.trim()) innerLines.push(inner)
          if (closeIdx >= 0) trailingAfterClose = afterOpen.slice(closeIdx + 1).trim()
        } else {
          if (afterOpen.trim()) innerLines.push(afterOpen)
          while (lineIdx + 1 < lines.length && nsDepth > 0) {
            lineIdx++
            const nextRaw = lines[lineIdx]!
            const nextTrim = nextRaw.trim()
            const delta = countBraces(nextTrim)
            if (nsDepth + delta <= 0) {
              const closeIdx = nextRaw.lastIndexOf('}')
              const beforeClose = closeIdx >= 0 ? nextRaw.slice(0, closeIdx) : ''
              if (beforeClose.trim()) innerLines.push(beforeClose)
              if (closeIdx >= 0) trailingAfterClose = nextRaw.slice(closeIdx + 1).trim()
              nsDepth = 0
            } else {
              nsDepth += delta
              innerLines.push(nextRaw)
            }
          }
        }
        if (hasExecutableCode(innerLines)) return true
        if (
          trailingAfterClose &&
          trailingAfterClose !== ';' &&
          hasExecutableCode([trailingAfterClose])
        ) {
          return true
        }
        continue
      }
    }
    return true
  }
  return false
}

const SETUP_ONLY_BINDING_RE =
  /^(?:set(?:Provider|NativeProvider|Client|Sink|Pool|ClassMap|Logger|Router|Store|Auth|Theme|I18n|Transport|Adapter|Backend|Handler|Driver|Engine|Queue|Cache|Database|Mailer|Storage|Registry|Config|Options|Defaults|Instance|Factory)|register(?:Provider|NativeProvider|Handler|Plugin|Adapter|Driver|Client|Sink|Pool|Transport|Theme|Locale|Routes?|Plans?)|bond|unbond|getProvider|hasProvider|requireProvider|setup[A-Z]\w*|init[A-Z]\w*|create[A-Z]\w*(?:Provider|Client|Pool|Sink|Store|Backend|Router|Adapter|Transport|Driver|Config)|create(?:Provider|LocalBackend|HttpSink|Sink|Client|Pool|Config|Store|Router|Adapter|Transport|Driver)|provider|define[A-Z]\w*(?:Hooks|Config|Options|Routes)|resolve[A-Z]\w*(?:Config|Provider\w*)|loadEnv\w*|load[A-Z]\w*Config|configure[A-Z]\w*)$/

function escapeRegExpLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function stripImportStatements(code: string): string {
  const lines = code.split('\n')
  const out: string[] = []
  let inImport = false
  for (const line of lines) {
    const trimmed = line.trim()
    if (inImport) {
      if (/\bfrom\s+['"]/.test(trimmed) || trimmed.endsWith(';')) inImport = false
      continue
    }
    if (/^import\b/.test(trimmed)) {
      if (!/\bfrom\s+['"]/.test(trimmed) && !/^import\s+['"]/.test(trimmed)) inImport = true
      continue
    }
    out.push(line)
  }
  return out.join('\n')
}

/**
 * Single-pass lexical stripper for Quick Start capability checks:
 * - Removes `//` and block comments ONLY outside string/template literals (so `"https://..."`
 *   never breaks string parsing or turns following code into an unterminated string).
 * - Optionally replaces single/double/template literal text with empty quotes (`''` / `` `` ``)
 *   while preserving `${...}` template expressions recursively.
 */
function stripCommentsAndStrings(code: string, redactStrings: boolean): string {
  let out = ''
  let i = 0
  const len = code.length
  while (i < len) {
    const ch = code[i]!
    const next = code[i + 1]
    // Line comment outside strings
    if (ch === '/' && next === '/') {
      i += 2
      while (i < len && code[i] !== '\n') i++
      continue
    }
    // Block comment outside strings
    if (ch === '/' && next === '*') {
      i += 2
      while (i < len && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') out += '\n'
        i++
      }
      i += 2
      continue
    }
    // Single or double quoted string
    if (ch === "'" || ch === '"') {
      const quote = ch
      const start = i
      i++
      while (i < len) {
        if (code[i] === '\\') {
          i += 2
          continue
        }
        if (code[i] === quote) {
          i++
          break
        }
        if (code[i] === '\n') break
        i++
      }
      out += redactStrings ? "''" : code.slice(start, i)
      continue
    }
    // Template literal
    if (ch === '`') {
      out += '`'
      i++
      while (i < len) {
        if (code[i] === '\\') {
          if (!redactStrings) out += code.slice(i, i + 2)
          i += 2
          continue
        }
        if (code[i] === '`') {
          out += '`'
          i++
          break
        }
        if (code[i] === '$' && code[i + 1] === '{') {
          out += '${'
          i += 2
          const exprStart = i
          let depth = 1
          while (i < len && depth > 0) {
            const ec = code[i]!
            if (ec === "'" || ec === '"' || ec === '`') {
              const q = ec
              i++
              while (i < len) {
                if (code[i] === '\\') {
                  i += 2
                  continue
                }
                if (code[i] === q) {
                  i++
                  break
                }
                i++
              }
              continue
            }
            if (ec === '{') depth++
            else if (ec === '}') depth--
            if (depth > 0) i++
            else break
          }
          out += stripCommentsAndStrings(code.slice(exprStart, i), redactStrings)
          if (i < len && code[i] === '}') {
            out += '}'
            i++
          }
          continue
        }
        if (!redactStrings || code[i] === '\n') out += code[i]!
        i++
      }
      continue
    }
    out += ch
    i++
  }
  return out
}

function stripCommentsAndDirectives(code: string): string[] {
  return stripCommentsAndStrings(code, false)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^['"]use\s+[a-z]+['"];?$/i.test(line))
}

function extractCommentAndStringFreeCode(code: string): string {
  return stripCommentsAndStrings(code, true)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n')
}

function extractMoleculeImportedBindings(
  code: string,
): Array<{ importedName: string; localName: string; spec: string }> {
  const bindings: Array<{ importedName: string; localName: string; spec: string }> = []
  const importRe =
    /^\s*import\s+(?!type\b)((?:(?!\bfrom\b)[\s\S])*?)\s+from\s+['"](@molecule\/[^'"]+)['"]\s*;?\s*$/gm
  let m: RegExpExecArray | null
  while ((m = importRe.exec(code)) !== null) {
    const clause = m[1]!.trim()
    const spec = m[2]!
    const braceIdx = clause.indexOf('{')
    const defaultPart = (braceIdx >= 0 ? clause.slice(0, braceIdx) : clause)
      .replace(/,\s*$/, '')
      .trim()
    if (defaultPart) {
      const nsMatch = /^\*\s+as\s+([A-Za-z_$][\w$]*)$/.exec(defaultPart)
      if (nsMatch) {
        bindings.push({ importedName: '*', localName: nsMatch[1]!, spec })
      } else if (/^[A-Za-z_$][\w$]*$/.test(defaultPart)) {
        bindings.push({ importedName: 'default', localName: defaultPart, spec })
      }
    }
    const namedMatch = /\{([\s\S]*?)\}/.exec(clause)
    if (namedMatch) {
      for (const rawItem of namedMatch[1]!.split(',')) {
        const cleaned = rawItem.trim()
        if (!cleaned || /^type\s+/.test(cleaned)) continue
        const asMatch = /^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/.exec(cleaned)
        const importedName = asMatch ? asMatch[1]! : cleaned
        const localName = asMatch ? asMatch[2]! : cleaned
        if (/^[A-Za-z_$][\w$]*$/.test(localName)) {
          bindings.push({ importedName, localName, spec })
        }
      }
    }
  }
  return bindings
}

function invokesBinding(body: string, name: string): boolean {
  const esc = escapeRegExpLiteral(name)
  return new RegExp(
    `(?:\\b${esc}\\s*(?:<[^(\\n;]+>)?\\s*(?:\\(|\`)|<\\s*${esc}(?:\\s|/|\\.|>)|\\bnew\\s+${esc}\\b|\\b${esc}\\.[A-Za-z_$][\\w$]*\\s*(?:<[^(\\n;]+>)?\\s*\\()`,
  ).test(body)
}

function invokesMethodOnBinding(body: string, name: string): boolean {
  const esc = escapeRegExpLiteral(name)
  return new RegExp(`\\b${esc}\\.[A-Za-z_$][\\w$]*\\s*(?:<[^(\\n;]+>)?\\s*\\(`).test(body)
}

function isBondPackageSpec(spec: string): boolean {
  return spec === '@molecule/api-bond' || spec === '@molecule/app-bond'
}

function isSetupOnlyLine(line: string): boolean {
  return (
    /^(?:await\s+)?(?:set(?:Provider|NativeProvider|Client|Sink|Pool|ClassMap|Logger|Router|Store|Auth|Theme|I18n|Transport|Adapter|Backend|Handler|Driver|Engine|Queue|Cache|Database|Mailer|Storage|Registry|Config|Options|Defaults|Instance|Factory)|register(?:Provider|NativeProvider|Handler|Plugin|Adapter|Driver|Client|Sink|Pool|Transport|Theme|Locale|Routes?)|bond|unbond|configure[A-Z]\w*|setup[A-Z]\w*|init[A-Z]\w*)\s*\(/.test(
      line,
    ) ||
    /^(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*(?:await\s+)?(?:create(?:Provider|LocalBackend|HttpSink|Sink|Client|Pool|Config|Store|Router|Adapter|Transport|Driver)|resolve[A-Z]\w*Config|define[A-Z]\w*(?:Hooks|Config|Options|Routes)|load(?:Env\w*|[A-Z]\w*Config)|getProvider|requireProvider)\s*\(/.test(
      line,
    )
  )
}

/**
 * Verify that a truncated Quick Start retains an actual runnable capability invocation
 * (rather than only directive prologues, setup/config/bond wiring such as `setProvider(...)`,
 * or data literals after the primary call was cut).
 */
function hasRunnableCapabilityInvocation(keptLines: readonly string[], fullText: string): boolean {
  const keptText = keptLines.join('\n')
  const keptBody = stripImportStatements(keptText)
  const fullBody = stripImportStatements(fullText)
  const keptBindings = extractMoleculeImportedBindings(keptText)
  const fullBindings = extractMoleculeImportedBindings(fullText)

  // Reject directive-only or comment-only fragments in all cases, and evaluate all
  // symbol invocation checks against comment-stripped code so comments like
  // `// sendToDevices() later` never satisfy runnable capability detection.
  const nonDirectiveLines = stripCommentsAndDirectives(keptBody)
  if (nonDirectiveLines.length === 0) return false
  const keptExecBody = extractCommentAndStringFreeCode(keptBody)
  const fullExecBody = extractCommentAndStringFreeCode(fullBody)

  // If the full Quick Start imports from `@molecule/*` but truncation cut before any
  // `@molecule/*` import survived (e.g. directive-only `'use client'` or prelude setup), reject.
  if (fullBindings.length > 0 && keptBindings.length === 0) return false

  if (keptBindings.length === 0) {
    // Reject wiring-only prefixes even without `@molecule/*` imports.
    if (nonDirectiveLines.every(isSetupOnlyLine)) return false
    return true
  }

  // Only treat `@molecule/api-bond` / `@molecule/app-bond` calls (`bond(...)`, etc.) as
  // primary capabilities when the full Quick Start is demonstrating the bond package itself,
  // NOT when a capability package uses `bond(...)` solely as startup wiring before invoking
  // another `@molecule/*` capability or `requireProvider`/`getProvider`.
  const hasNonBondCapabilityInFull = fullBindings.some(({ importedName, localName, spec }) => {
    if (isBondPackageSpec(spec)) return false
    if (importedName === 'requireProvider' || importedName === 'getProvider') return true
    const isSetup =
      SETUP_ONLY_BINDING_RE.test(importedName) || SETUP_ONLY_BINDING_RE.test(localName)
    if (!isSetup) return invokesBinding(fullExecBody, localName)
    return invokesMethodOnBinding(fullExecBody, localName)
  })
  const fullCallsNonBondProviderMethod =
    /\b(?:requireProvider|getProvider)\s*(?:<[^\n>]*>)?\s*\([^)]*\)\s*\.\s*[A-Za-z_$][\w$]*\s*(?:<[^(\\n;]+>)?\s*\(/.test(
      fullExecBody,
    )
  const treatBondAsSetupOnly = hasNonBondCapabilityInFull || fullCallsNonBondProviderMethod

  const capabilitySymbols: string[] = []
  const providerBindings: string[] = []

  for (const { importedName, localName, spec } of keptBindings) {
    const isBondPkg = isBondPackageSpec(spec)
    const matchesSetupName =
      SETUP_ONLY_BINDING_RE.test(importedName) || SETUP_ONLY_BINDING_RE.test(localName)
    const isSetupOnly = isBondPkg ? treatBondAsSetupOnly && matchesSetupName : matchesSetupName
    if (!isSetupOnly) {
      if (invokesBinding(fullExecBody, localName)) {
        capabilitySymbols.push(localName)
      }
    } else if (invokesMethodOnBinding(fullExecBody, localName)) {
      providerBindings.push(localName)
    }
  }

  const keptCallsProviderMethod =
    /\b(?:requireProvider|getProvider)\s*(?:<[^\n>]*>)?\s*\([^)]*\)\s*\.\s*[A-Za-z_$][\w$]*\s*(?:<[^(\\n;]+>)?\s*\(/.test(
      keptExecBody,
    )

  if (capabilitySymbols.some((sym) => invokesBinding(keptExecBody, sym))) return true
  if (providerBindings.some((sym) => invokesMethodOnBinding(keptExecBody, sym))) return true
  if (keptCallsProviderMethod) return true

  // Never emit a truncated wiring-only fragment (e.g. `setProvider(provider)` or `bond(...)`
  // before the capability call); returning false lets callers fall back cleanly to `quickStartDoc`.
  return false
}

/**
 * Bound a Quick Start snippet without slicing mid-identifier, mid-statement,
 * mid-block, mid-template, or mid-JSX tag. Snippets within `maxChars` stay
 * verbatim (unless directive-only); longer ones break cleanly at the last
 * complete top-level statement boundary within `maxChars`. If no complete
 * executable statement with a runnable capability invocation fits (or only
 * imports/setup remain), returns `''` so callers omit incomplete snippets
 * and fall back to the `quickStartDoc` pointer.
 *
 * @param quickStart - The raw Quick Start code snippet.
 * @param maxChars - Soft character budget before top-level statement truncation.
 * @returns The full or syntactically complete bounded Quick Start snippet, or `''`.
 */
export function trimQuickStart(
  quickStart: string,
  maxChars = QUICK_START_MAX_CHARS,
  validateSyntax?: (code: string) => boolean,
): string {
  const trimmed = quickStart.trim()
  if (!trimmed) return ''
  if (trimmed.length <= maxChars) {
    // Reject pure directive-only snippets (e.g. `'use client'`) with no imports or executable code.
    if (!/^\s*import\b/m.test(trimmed) && stripCommentsAndDirectives(trimmed).length === 0) {
      return ''
    }
    return trimmed
  }
  const lines = trimmed.split('\n')
  const kept: string[] = []
  let used = 0
  let inDecorator = false
  const balancedCuts: number[] = []
  let currentStmtLines: string[] = []
  const state: QuickStartScanState = {
    depth: 0,
    inBlockComment: false,
    inTemplate: false,
    templateBraceDepths: [],
    openJsxTag: false,
    jsxElementDepth: 0,
  }
  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx]
    const add = (kept.length > 0 ? 1 : 0) + line.length
    if (used + add > maxChars) break
    kept.push(line)
    used += add
    const depthBeforeLine = state.depth
    const code = scanQuickStartLine(line, state).trimEnd()
    const codeTrimmed = code.trim()
    if (codeTrimmed) currentStmtLines.push(codeTrimmed)
    if (!state.inBlockComment && !state.inTemplate) {
      if (depthBeforeLine === 0 && /^\s*@[A-Za-z_$]/.test(code)) {
        inDecorator = true
      }
      if (
        inDecorator &&
        state.depth === 0 &&
        /^\s*(?:export\s+)?(?:abstract\s+)?class\b/.test(code)
      ) {
        inDecorator = false
      }
      if (
        state.depth === 0 &&
        state.templateBraceDepths.length === 0 &&
        !state.openJsxTag &&
        state.jsxElementDepth === 0 &&
        !inDecorator &&
        !isIncompleteStatementHead(currentStmtLines.join('\n')) &&
        !isIncompleteStatementHead(code) &&
        !nextLineContinuesStatement(lines, idx, code)
      ) {
        balancedCuts.push(kept.length)
        currentStmtLines = []
      }
    }
  }
  for (let i = balancedCuts.length - 1; i >= 0; i--) {
    const cut = balancedCuts[i]!
    const prevCut = i > 0 ? balancedCuts[i - 1]! : 0
    // Drop orphaned trailing type-only/import/comment segments (e.g. `export default /* doc */\ninterface Item {}`)
    // that appear after earlier executable code right before the truncation boundary.
    if (!hasExecutableCode(kept.slice(prevCut, cut))) continue
    const finalLines = kept.slice(0, cut)
    stripTrailingCommentsAndBlanks(finalLines)
    if (finalLines.length === 0 || !hasExecutableCode(finalLines)) continue
    if (!hasRunnableCapabilityInvocation(finalLines, trimmed)) continue
    const candidate = `${finalLines.join('\n')}\n// ... (full example: read_package_doc)`
    if (!validateSyntax || validateSyntax(candidate)) {
      return candidate
    }
  }
  return ''
}

/** Bounded Quick Start output shared by CLI plain text, CLI JSON, and MCP search responses. */
export interface FormattedHitQuickStart {
  quickStart?: string
  quickStartDoc?: string
}

/**
 * Format a single search hit's Quick Start through the shared 600-char bounded formatter:
 * emits a complete runnable snippet when one fits, or a documentation pointer otherwise.
 */
export function formatHitQuickStart(
  hit: Pick<SearchHit, 'name' | 'quickStart'>,
  options: {
    maxChars?: number
    validateQuickStart?: (code: string) => boolean
    toolStyle?: 'mcp' | 'cli'
  } = {},
): FormattedHitQuickStart {
  const rawQuickStart = hit.quickStart ? stripCodeCommentEmDashes(hit.quickStart.trim()) : ''
  if (!rawQuickStart) return {}
  const maxChars = options.maxChars ?? QUICK_START_MAX_CHARS
  const trimmed = trimQuickStart(rawQuickStart, maxChars, options.validateQuickStart)
  if (trimmed) return { quickStart: trimmed }
  const quickStartDoc =
    options.toolStyle === 'cli'
      ? `${CLI_COMMAND} docs ${hit.name} --section "Quick Start"`
      : `read_package_doc({ name: ${JSON.stringify(hit.name)}, section: "Quick Start" })`
  return { quickStartDoc }
}

/**
 * Search hits as the JSON text `mlcl search --json` prints and both MCP servers return.
 *
 * @param hits - Ranked hits from {@link searchPackages}.
 * @param options - Optional syntax validator for trimmed Quick Starts.
 * @returns Compact JSON: one array of hits, each with its {@link installCommand} and bounded Quick Start.
 */
export function searchResultsJson(
  hits: readonly SearchHit[],
  options: { validateQuickStart?: (code: string) => boolean } = {},
): string {
  return JSON.stringify(
    hits.map(({ includes, quickStart, ...hit }) => {
      const formatted = formatHitQuickStart(
        { name: hit.name, quickStart },
        { validateQuickStart: options.validateQuickStart, toolStyle: 'mcp' },
      )
      return {
        ...hit,
        ...(formatted.quickStart ? { quickStart: formatted.quickStart } : {}),
        ...(formatted.quickStartDoc ? { quickStartDoc: formatted.quickStartDoc } : {}),
        install: installCommand(hit.name),
        ...(includes ? { includes } : {}),
      }
    }),
  )
}

/** Maximum serialized JSON characters across a multi-query `search_packages` batch. */
export const BATCH_SEARCH_MAX_CHARS = 6_000

/** Concise batch-install guidance preserved once per `formatBatchSearchResults()` response. */
export const BATCH_SEARCH_INSTALL_GUIDANCE = `Batch install via add_package({ names }) or \`${CLI_COMMAND} add\` (resolves exact required peers under legacy-peer-deps=true, including direct-import static projects without bond injection); pass selected packages to scaffold_project.packages.`

const BATCH_SEARCH_INSTALL_COMPACT =
  'Use add_package({ names }) (resolves exact required peers under legacy-peer-deps=true, including static without bond injection) or scaffold_project.packages.'

/** Options for {@link formatBatchSearchResults}. */
export interface BatchSearchOptions {
  /** Maximum total serialized JSON characters for multi-query batches (default {@link BATCH_SEARCH_MAX_CHARS}). */
  maxChars?: number
  /** Maximum distinct Quick Starts emitted per query in multi-query batches (default `2`, shedding secondary hits before #1 hits). */
  maxQuickStartsPerQuery?: number
  /** Optional parser predicate verifying a trimmed Quick Start parses with zero syntax errors. */
  validateQuickStart?: (code: string) => boolean
}

/** Trim plain prose at a clean word boundary without em-dashes, never exceeding maxChars. */
function trimSearchProse(text: string, maxChars: number): string {
  if (maxChars <= 0) return ''
  if (text.length <= maxChars) return text
  if (maxChars <= 3) return text.slice(0, maxChars)
  const budget = maxChars - 3
  const slice = text.slice(0, budget)
  const cut = slice.lastIndexOf(' ')
  const clean = (cut > budget / 2 ? slice.slice(0, cut) : slice).replace(/[\s,;:-]+$/, '')
  return `${clean}...`
}

/** Extract a concise `bundles: ...` clause from `includes` when present. */
function bundlesClauseOf(includes: unknown): string | undefined {
  if (typeof includes !== 'string') return undefined
  const idx = includes.indexOf('bundles:')
  return idx >= 0 ? includes.slice(idx) : undefined
}

/**
 * Format a grouped `search_packages` batch while preserving every ranked hit per query,
 * deduplicating repeated packages across queries (`{ name, seenIn }`), emitting at most
 * one complete untruncated Quick Start per query (preferring the #1 hit that has one),
 * selected `exports` for the top 2 hits, compact `{ name, label, description }` for
 * remaining hits, and enforcing a strict total serialized JSON budget (`<= maxChars`,
 * default 6,000 chars) without ever cutting a Quick Start mid-statement.
 *
 * @param rawResults - Ordered map of query keys to parsed hit arrays (or raw error strings).
 * @param options - Optional serialized character budget override.
 * @returns Compact JSON string representing the grouped batch response.
 */
export function formatBatchSearchResults(
  rawResults: ReadonlyMap<string, Array<Record<string, unknown>> | string>,
  options: BatchSearchOptions = {},
): string {
  const maxChars = options.maxChars ?? BATCH_SEARCH_MAX_CHARS
  const grouped: Record<string, unknown> = Object.create(null) as Record<string, unknown>

  // Pass 1: choose the canonical owner query for each package across queries (preferring higher
  // rank and occurrences that carry quickStart or exports).
  const bestOwner = new Map<string, { query: string; priority: number }>()
  for (const [q, value] of rawResults.entries()) {
    if (!Array.isArray(value)) continue
    for (let idx = 0; idx < value.length; idx++) {
      const hit = value[idx]!
      const name = typeof hit.name === 'string' ? hit.name : ''
      if (!name) continue
      const rankTier = idx === 0 ? 3 : idx === 1 ? 2 : 1
      const hasQs = typeof hit.quickStart === 'string' && hit.quickStart.trim().length > 0 ? 1 : 0
      const hasExp = Array.isArray(hit.exports) && hit.exports.length > 0 ? 1 : 0
      const priority = rankTier * 4 + (idx === 0 ? hasQs * 2 : 0) + (idx < 2 ? hasExp : 0)
      const prev = bestOwner.get(name)
      if (!prev || priority > prev.priority) {
        bestOwner.set(name, { query: q, priority })
      }
    }
  }

  // Pass 2: build compact hits with up to `maxQsPerQuery` distinct Quick Starts per query,
  // top-2 exports, compact { name, label, description } for remaining hits, and { name, seenIn } for duplicates.
  const maxQsPerQuery = Math.max(1, options.maxQuickStartsPerQuery ?? 2)
  const seenQuickStarts = new Set<string>()
  const emittedFull = new Set<string>()
  const hitRows: Array<{ hit: Record<string, unknown>; idx: number; isRef: boolean }> = []
  let installOwnerHit: Record<string, unknown> | null = null

  for (const [q, value] of rawResults.entries()) {
    if (!Array.isArray(value)) {
      grouped[q] = value
      continue
    }
    let qsCountInQuery = 0
    const seenQsFamiliesInQuery = new Set<string>()
    const list: Array<Record<string, unknown>> = []
    for (let idx = 0; idx < value.length; idx++) {
      const raw = value[idx]!
      const name = typeof raw.name === 'string' ? raw.name : ''
      const owner = name ? bestOwner.get(name) : undefined
      if (name && (emittedFull.has(name) || (owner && owner.query !== q))) {
        const ref: Record<string, unknown> = { name, seenIn: owner ? owner.query : q }
        list.push(ref)
        hitRows.push({ hit: ref, idx, isRef: true })
        continue
      }
      if (name) emittedFull.add(name)
      const out: Record<string, unknown> = { name }
      if (!installOwnerHit) {
        out.install = BATCH_SEARCH_INSTALL_GUIDANCE
        installOwnerHit = out
      }
      if (typeof raw.label === 'string' && raw.label) out.label = stripSearchEmDashes(raw.label)
      if (typeof raw.description === 'string' && raw.description) {
        out.description = stripSearchEmDashes(raw.description)
      }
      if (Array.isArray(raw.envVars) && raw.envVars.length > 0) out.envVars = raw.envVars
      if (Array.isArray(raw.supersedes) && raw.supersedes.length > 0) {
        out.supersedes = raw.supersedes
      }
      if (Array.isArray(raw.supersededBy) && raw.supersededBy.length > 0) {
        out.supersededBy = raw.supersededBy
      }
      if (idx < 3 && Array.isArray(raw.related) && raw.related.length > 0) {
        out.related = raw.related
      }
      if (
        raw.exampleSlice &&
        typeof raw.exampleSlice === 'object' &&
        !Array.isArray(raw.exampleSlice) &&
        typeof (raw.exampleSlice as { slice?: unknown }).slice === 'string' &&
        isAutoRecommendableExampleSlug((raw.exampleSlice as { slice: string }).slice)
      ) {
        out.exampleSlice = raw.exampleSlice
      }

      const bundlesClause = bundlesClauseOf(raw.includes)
      if (idx < 2) {
        if (Array.isArray(raw.exports) && raw.exports.length > 0) {
          out.exports = raw.exports.slice(0, 8)
        }
        if (typeof raw.includes === 'string' && raw.includes) {
          out.includes = stripSearchEmDashes(raw.includes)
        }
        if (idx === 0 && Array.isArray(raw.configuration)) {
          const firstCfg = raw.configuration.find(
            (line): line is string => typeof line === 'string' && line.length > 0,
          )
          if (firstCfg) out.configuration = [trimSearchProse(stripSearchEmDashes(firstCfg), 140)]
        }
      } else if (bundlesClause) {
        out.includes = stripSearchEmDashes(bundlesClause)
      }

      const qs =
        typeof raw.quickStart === 'string' ? stripCodeCommentEmDashes(raw.quickStart.trim()) : ''
      const rawCat = typeof raw.category === 'string' && raw.category ? raw.category : ''
      const qsFamily = rawCat || name
      if (
        qsCountInQuery < maxQsPerQuery &&
        qs.length > 0 &&
        !seenQuickStarts.has(qs) &&
        !seenQsFamiliesInQuery.has(qsFamily)
      ) {
        out.quickStart = qs
        qsCountInQuery++
        seenQuickStarts.add(qs)
        seenQsFamiliesInQuery.add(qsFamily)
      } else if (typeof raw.quickStartDoc === 'string' && raw.quickStartDoc && idx < 2) {
        out.quickStartDoc = raw.quickStartDoc
      }

      list.push(out)
      hitRows.push({ hit: out, idx, isRef: false })
    }
    grouped[q] = list
  }

  // Pass 3: enforce strict total serialized budget (<= maxChars) by progressively shedding
  // lower-priority fields whole, never dropping a hit and never cutting a Quick Start mid-statement.
  const serialize = (): string => JSON.stringify(grouped)
  let serialized = serialize()
  if (serialized.length <= maxChars) return serialized

  const tighten = (step: () => void): boolean => {
    step()
    serialized = serialize()
    return serialized.length <= maxChars
  }

  // 1. Drop configuration snippets.
  if (
    tighten(() => {
      for (const { hit } of hitRows) delete hit.configuration
    })
  ) {
    return serialized
  }

  // 2. Replace verbose includes with bundles-only (or omit when no bundled siblings).
  if (
    tighten(() => {
      for (const { hit } of hitRows) {
        if (typeof hit.includes !== 'string') continue
        const bundlesClause = bundlesClauseOf(hit.includes)
        if (bundlesClause) hit.includes = bundlesClause
        else delete hit.includes
      }
    })
  ) {
    return serialized
  }

  // 3. Trim descriptions on idx >= 2 to 65 chars, then idx < 2 to 95 chars.
  if (
    tighten(() => {
      for (const { hit, idx, isRef } of hitRows) {
        if (!isRef && idx >= 2 && typeof hit.description === 'string') {
          hit.description = trimSearchProse(hit.description, 65)
        }
      }
    })
  ) {
    return serialized
  }
  if (
    tighten(() => {
      for (const { hit, idx, isRef } of hitRows) {
        if (!isRef && idx < 2 && typeof hit.description === 'string') {
          hit.description = trimSearchProse(hit.description, 95)
        }
      }
    })
  ) {
    return serialized
  }

  // 4. Trim exports counts on top-2 hits to 5 (keeping selected exports on BOTH top 2 hits).
  if (
    tighten(() => {
      for (const { hit, idx } of hitRows) {
        if (idx === 1 && Array.isArray(hit.exports) && hit.exports.length > 5) {
          hit.exports = hit.exports.slice(0, 5)
        }
      }
    })
  ) {
    return serialized
  }
  if (
    tighten(() => {
      for (const { hit, idx } of hitRows) {
        if (idx === 0 && Array.isArray(hit.exports) && hit.exports.length > 5) {
          hit.exports = hit.exports.slice(0, 5)
        }
      }
    })
  ) {
    return serialized
  }

  // 4b. Shed ALL low-rank secondary hit metadata (idx >= 2 descriptions, includes, envVars, labels),
  // then secondary (idx > 0) Quick Starts BEFORE touching top-2 exports or any #1 Quick Start.
  const prePrimaryQuickStartSteps: Array<() => void> = [
    () => {
      for (const { hit, idx, isRef } of hitRows) {
        if (!isRef && idx >= 2 && typeof hit.description === 'string') {
          hit.description = trimSearchProse(hit.description, 45)
        }
      }
    },
    () => {
      for (const { hit, idx, isRef } of hitRows) {
        if (!isRef && idx >= 2) delete hit.description
      }
    },
    () => {
      for (const { hit, idx, isRef } of hitRows) {
        if (!isRef && idx >= 2) {
          delete hit.includes
          delete hit.envVars
        }
      }
    },
    () => {
      for (const { hit, idx, isRef } of hitRows) {
        if (!isRef && idx >= 2) delete hit.label
      }
    },
  ]
  for (const step of prePrimaryQuickStartSteps) {
    if (tighten(step)) return serialized
  }

  // Drop secondary (idx > 0) Quick Starts (longest first) while preserving every query's #1 Quick Start
  // and top-2 exports intact.
  while (serialized.length > maxChars) {
    let longestSecondary: Record<string, unknown> | null = null
    let longestLen = 0
    for (const { hit, idx } of hitRows) {
      if (idx > 0 && typeof hit.quickStart === 'string' && hit.quickStart.length > longestLen) {
        longestSecondary = hit
        longestLen = hit.quickStart.length
      }
    }
    if (!longestSecondary) break
    delete longestSecondary.quickStart
    serialized = serialize()
  }
  if (serialized.length <= maxChars) return serialized

  // Shed remaining top-2 prose/secondary exports BEFORE compacting or dropping any #1 Quick Start.
  const preTopQuickStartSteps: Array<() => void> = [
    () => {
      for (const { hit, idx, isRef } of hitRows) {
        if (!isRef && idx < 2 && typeof hit.description === 'string') {
          hit.description = trimSearchProse(hit.description, 65)
        }
      }
    },
    () => {
      for (const { hit, idx, isRef } of hitRows) {
        if (!isRef && idx === 1) delete hit.description
      }
    },
    () => {
      for (const { hit, idx, isRef } of hitRows) {
        if (!isRef && idx === 0) delete hit.description
      }
    },
    () => {
      for (const { hit } of hitRows) delete hit.includes
    },
    () => {
      for (const { hit, idx } of hitRows) {
        if (idx === 1 && Array.isArray(hit.exports) && hit.exports.length > 3) {
          hit.exports = hit.exports.slice(0, 3)
        }
      }
    },
    () => {
      for (const { hit, idx } of hitRows) {
        if (idx === 1) delete hit.exports
      }
    },
    () => {
      if (installOwnerHit && typeof installOwnerHit.install === 'string') {
        installOwnerHit.install = BATCH_SEARCH_INSTALL_COMPACT
      }
    },
  ]
  for (const step of preTopQuickStartSteps) {
    if (tighten(step)) return serialized
  }

  // 5a. Compact overflowing Quick Starts cleanly at a syntax-validated top-level statement
  // boundary (preserving a minimal runnable example) before ever dropping a Quick Start whole.
  const compactedHits = new Set<Record<string, unknown>>()
  while (serialized.length > maxChars) {
    let longest: Record<string, unknown> | null = null
    let longestLen = 0
    for (const { hit } of hitRows) {
      if (
        !compactedHits.has(hit) &&
        typeof hit.quickStart === 'string' &&
        hit.quickStart.length > longestLen
      ) {
        longest = hit
        longestLen = hit.quickStart.length
      }
    }
    if (!longest) break
    compactedHits.add(longest)
    const rawQs = longest.quickStart as string
    const overage = serialized.length - maxChars
    const targetCap = Math.max(220, rawQs.length - overage - 60)
    let minimal = trimQuickStart(rawQs, targetCap, options.validateQuickStart)
    if (!minimal || minimal.length >= rawQs.length) {
      const midCap = Math.floor(rawQs.length * 0.58)
      if (midCap > targetCap) {
        minimal = trimQuickStart(rawQs, midCap, options.validateQuickStart)
      }
    }
    if (!minimal || minimal.length >= rawQs.length) {
      minimal = trimQuickStart(
        rawQs,
        Math.min(360, Math.floor(rawQs.length * 0.5)),
        options.validateQuickStart,
      )
    }
    if (minimal && minimal.length < rawQs.length) {
      longest.quickStart = minimal
      serialized = serialize()
    }
  }
  if (serialized.length <= maxChars) return serialized

  // 5b. Last resort for Quick Starts: drop secondary Quick Starts (idx > 0) before #1 hits,
  // longest first, only when minimal statement-boundary compaction cannot fit.
  while (serialized.length > maxChars) {
    let longest: Record<string, unknown> | null = null
    let longestLen = 0
    let longestIdx = -1
    for (const { hit, idx } of hitRows) {
      if (typeof hit.quickStart !== 'string') continue
      const len = hit.quickStart.length
      if (
        !longest ||
        (idx > 0 && longestIdx === 0) ||
        (idx > 0 === longestIdx > 0 && len > longestLen)
      ) {
        longest = hit
        longestLen = len
        longestIdx = idx
      }
    }
    if (!longest) break
    delete longest.quickStart
    serialized = serialize()
  }
  if (serialized.length <= maxChars) return serialized

  // 6. Final fallback for large batches (e.g. 6 queries x 20-100 hits): shed remaining non-name
  // fields (preserving concise batch-install peer-closure guidance), then trim lowest-ranked tail
  // hits from the largest query arrays so total serialized JSON ALWAYS stays strictly <= maxChars.
  const finalSteps: Array<() => void> = [
    () => {
      if (installOwnerHit && typeof installOwnerHit.install === 'string') {
        installOwnerHit.install = BATCH_SEARCH_INSTALL_COMPACT
      }
    },
    () => {
      for (const { hit } of hitRows) delete hit.exports
    },
    () => {
      for (const { hit } of hitRows) delete hit.envVars
    },
    () => {
      for (const { hit, isRef } of hitRows) {
        if (!isRef) delete hit.label
      }
    },
    () => {
      for (const { hit } of hitRows) {
        delete hit.description
        delete hit.includes
        delete hit.configuration
        delete hit.supersedes
        delete hit.supersededBy
        delete hit.related
        delete hit.exampleSlice
      }
    },
  ]
  for (const step of finalSteps) {
    if (tighten(step)) return serialized
  }
  const queryEntries = Object.entries(grouped)
  const reconcileSeenInRefs = (): void => {
    const presentByQuery = new Map<string, Set<string>>()
    const firstOwner = new Map<string, string>()
    for (const [q, val] of queryEntries) {
      if (!Array.isArray(val)) continue
      const namesInQ = new Set<string>()
      for (const hit of val as Array<Record<string, unknown>>) {
        if (typeof hit.name !== 'string' || typeof hit.seenIn === 'string') continue
        namesInQ.add(hit.name)
        if (!firstOwner.has(hit.name)) firstOwner.set(hit.name, q)
      }
      presentByQuery.set(q, namesInQ)
    }
    for (const [q, val] of queryEntries) {
      if (!Array.isArray(val)) continue
      const namesInQ = presentByQuery.get(q) ?? new Set<string>()
      presentByQuery.set(q, namesInQ)
      for (const hit of val as Array<Record<string, unknown>>) {
        if (typeof hit.name !== 'string' || typeof hit.seenIn !== 'string') continue
        if (presentByQuery.get(hit.seenIn)?.has(hit.name)) continue
        const survivingOwner = firstOwner.get(hit.name)
        if (survivingOwner && survivingOwner !== q) {
          hit.seenIn = survivingOwner
        } else {
          delete hit.seenIn
          namesInQ.add(hit.name)
          if (!firstOwner.has(hit.name)) firstOwner.set(hit.name, q)
        }
      }
    }
  }

  while (serialized.length > maxChars) {
    let largestList: Array<Record<string, unknown>> | null = null
    let largestLen = 1
    for (const [, val] of queryEntries) {
      if (Array.isArray(val) && val.length > largestLen) {
        largestList = val
        largestLen = val.length
      }
    }
    if (!largestList) break
    largestList.pop()
    reconcileSeenInRefs()
    serialized = serialize()
  }
  reconcileSeenInRefs()
  serialized = serialize()
  if (serialized.length <= maxChars) return serialized

  // Bound any oversized non-array string entries or duplicate refs if still over maxChars.
  for (const [k, val] of queryEntries) {
    if (typeof val === 'string' && val.length > 120) {
      grouped[k] = trimSearchProse(val, 120)
    } else if (Array.isArray(val)) {
      for (const hit of val) {
        delete hit.seenIn
      }
    }
  }
  serialized = serialize()
  if (serialized.length <= maxChars) return serialized

  if (installOwnerHit && typeof installOwnerHit.install === 'string') {
    delete installOwnerHit.install
    serialized = serialize()
    if (serialized.length <= maxChars) return serialized
  }

  const keys = Object.keys(grouped)
  while (serialized.length > maxChars && keys.length > 1) {
    const dropKey = keys.pop()!
    delete grouped[dropKey]
    reconcileSeenInRefs()
    serialized = serialize()
  }
  return serialized
}

/**
 * The refusal for a framework the registry does not list, or undefined when it lists it.
 *
 * @param framework - The framework the caller asked for.
 * @param appFrameworks - The registry's `appFrameworks`.
 * @returns The message every search surface shows, or undefined.
 */
export function unknownFrameworkMessage(
  framework: string,
  appFrameworks: Record<string, unknown>,
): string | undefined {
  if (framework === 'none') return undefined
  return Object.hasOwn(appFrameworks, framework)
    ? undefined
    : `Unknown framework "${framework}". Known: ${Object.keys(appFrameworks).join(', ')}`
}

/** Where a project declares its framework, relative to its root: the app half first. */
export const FRAMEWORK_MANIFESTS: readonly string[] = ['app/package.json', 'package.json']

/**
 * The UI framework a project declares: the `molecule.framework` marker `mlcl create` writes into
 * every app's package.json, read from its app half (a full-stack project) or the root's own
 * package.json. Dependencies are not consulted: a package that merely depends on React (mlcl
 * itself, for its tests) is not a React app.
 *
 * @param readManifest - Reads one of {@link FRAMEWORK_MANIFESTS}; undefined when it is absent.
 * @returns The declared framework key, or undefined when no manifest declares one.
 */
export function declaredFramework(
  readManifest: (relativePath: string) => string | undefined,
): string | undefined {
  for (const manifest of FRAMEWORK_MANIFESTS) {
    const source = readManifest(manifest)
    if (source === undefined) continue
    let pkg: unknown
    try {
      pkg = JSON.parse(source)
    } catch (_error) {
      // An unreadable manifest declares nothing; search then ranks every framework's packages,
      // as it does outside a project.
      continue
    }
    const framework = (pkg as { molecule?: { framework?: unknown } } | null)?.molecule?.framework
    if (typeof framework === 'string' && framework) return framework
  }
  return undefined
}

/**
 * Without a framework filter, give a feature's framework counterparts one place in the ranking.
 *
 * Counterparts are packages whose names differ only in a trailing framework key of the registry's
 * `appFrameworks` (`…-react`, `…-vue`, `…-svelte`, …). The group takes the place of its best hit,
 * led by its best-scoring member and, among equal scores, by the framework `appFrameworks` lists
 * first (React). Its other members follow every other hit. Otherwise each matching feature fills
 * five places of the limit window, and a caller that names no framework sees a fifth as many
 * capabilities. A query that names a framework (`waveform angular`) still leads with that one,
 * since its name scores higher.
 *
 * @param ranked - Hits sorted by score, then name.
 * @param frameworks - The registry's `appFrameworks` keys, in its order.
 * @returns The same hits, each feature's counterparts after its leading one.
 */
function onePlacePerFeature<T extends { name: string; score: number }>(
  ranked: T[],
  frameworks: string[],
  query = '',
  preferFrameworkFree = false,
): T[] {
  if (frameworks.length === 0) return ranked
  // Recognize `-html` and `-dom` alongside the UI framework keys so a framework-agnostic
  // variant shares its feature slot with framework bindings and leads when no UI framework
  // is requested or named in the query.
  const allKeys = [...frameworks]
  for (const neutralSuffix of ['html', 'dom']) {
    if (!allKeys.includes(neutralSuffix)) allKeys.push(neutralSuffix)
  }
  // The longest key first, so `-react-native-web` is not read as `-web` or `-react`.
  const suffixes = [...allKeys].sort((a, b) => b.length - a.length)
  const queryNamesUiFramework = queryExplicitlyRequestsUiFramework(query, frameworks)
  const counterpart = (
    name: string,
  ): { feature: string; rank: number; isAgnostic: boolean } | undefined => {
    const key = suffixes.find((framework) => name.endsWith(`-${framework}`))
    if (!key) return undefined
    const isAgnostic = key === 'html' || key === 'dom'
    return {
      feature: name.slice(0, -key.length - 1),
      rank: isAgnostic ? -1 : frameworks.indexOf(key),
      isAgnostic,
    }
  }
  const groups = new Map<string, Array<{ hit: T; rank: number; isAgnostic: boolean }>>()
  for (const hit of ranked) {
    const found = counterpart(hit.name)
    if (!found) continue
    const members = groups.get(found.feature) ?? []
    members.push({ hit, rank: found.rank, isAgnostic: found.isAgnostic })
    groups.set(found.feature, members)
  }
  const leading: T[] = []
  const following: T[] = []
  const placed = new Set<string>()
  for (const hit of ranked) {
    const found = counterpart(hit.name)
    if (!found) {
      leading.push(hit)
      continue
    }
    if (placed.has(found.feature)) continue
    placed.add(found.feature)
    const members = groups.get(found.feature) ?? []
    const bestScore = members.reduce((max, item) => Math.max(max, item.hit.score), 0)
    const [lead, ...others] = [...members]
      .sort((a, b) => {
        if (!queryNamesUiFramework && a.isAgnostic !== b.isAgnostic) {
          const threshold = preferFrameworkFree ? 0.5 : 0.8
          const aClose = a.isAgnostic && a.hit.score >= bestScore * threshold
          const bClose = b.isAgnostic && b.hit.score >= bestScore * threshold
          if (aClose !== bClose) return aClose ? -1 : 1
        }
        return b.hit.score - a.hit.score || a.rank - b.rank
      })
      .map(({ hit: member }) => member)
    leading.push(lead)
    following.push(...others)
  }
  return [...leading, ...following]
}

/**
 * Cap any single capability family (`category`, or `implements` / `name` when absent) to at most
 * `Math.ceil(limit / 2)` slots inside the top-`limit` result window, reserving slots for
 * independently requested exact category/capability families BEFORE weak multi-word hint matches
 * and backfilling from deferred hits in score order if other families do not fill `limit`.
 */
function diversifyByFamily<T extends { name: string; category: string; implementsTarget?: string }>(
  ordered: readonly T[],
  limit: number,
  exactSecondaryFamilies?: ReadonlySet<string>,
  weakSecondaryFamilies?: ReadonlySet<string>,
): T[] {
  const maxPerFamily = Math.ceil(limit / 2)
  const familyOf = (hit: T): string => hit.category || hit.implementsTarget || hit.name
  const primaryFamily = ordered.length > 0 ? familyOf(ordered[0]!) : ''
  // Reserve the single strongest hit for each independently requested exact category/capability
  // family FIRST (bounded to floor(limit / 2) so primary family keeps up to ceil(limit / 2)),
  // then fill any remaining reservation slots with weak multi-word hint families.
  const strongReserved: T[] = []
  const strongReservedSet = new Set<T>()
  const weakReserved: T[] = []
  const weakReservedSet = new Set<T>()
  const maxReserved = Math.floor(limit / 2)
  const seenFam = new Set<string>()
  if (exactSecondaryFamilies && exactSecondaryFamilies.size > 0) {
    for (const hit of ordered) {
      if (strongReserved.length >= maxReserved) break
      const fam = familyOf(hit)
      if (fam === primaryFamily || !exactSecondaryFamilies.has(fam) || seenFam.has(fam)) {
        continue
      }
      seenFam.add(fam)
      strongReserved.push(hit)
      strongReservedSet.add(hit)
    }
  }
  if (weakSecondaryFamilies && weakSecondaryFamilies.size > 0) {
    for (const hit of ordered) {
      if (strongReserved.length + weakReserved.length >= maxReserved) break
      const fam = familyOf(hit)
      if (fam === primaryFamily || !weakSecondaryFamilies.has(fam) || seenFam.has(fam)) {
        continue
      }
      seenFam.add(fam)
      weakReserved.push(hit)
      weakReservedSet.add(hit)
    }
  }

  const picked: T[] = []
  const pickedSet = new Set<T>()
  const deferred: T[] = []
  const counts = new Map<string, number>()

  // Walk `ordered` strictly in score order, reserving open slots for not-yet-placed exact
  // capability hits (and letting weak multi-word hint hits displace only duplicate members of
  // already-represented families, never a higher-scoring first hit of a distinct capability).
  let unplacedStrong = strongReserved.length
  let unplacedWeak = weakReserved.length
  for (const hit of ordered) {
    if (picked.length >= limit) break
    const isStrong = strongReservedSet.has(hit)
    const isWeak = weakReservedSet.has(hit)
    const fam = familyOf(hit)
    const count = counts.get(fam) ?? 0
    if (!isStrong && picked.length + unplacedStrong >= limit) {
      deferred.push(hit)
      continue
    }
    if (
      !isStrong &&
      !isWeak &&
      count >= 1 &&
      picked.length + unplacedStrong + unplacedWeak >= limit
    ) {
      deferred.push(hit)
      continue
    }
    if (count < maxPerFamily) {
      picked.push(hit)
      pickedSet.add(hit)
      counts.set(fam, count + 1)
      if (isStrong) unplacedStrong--
      else if (isWeak) unplacedWeak--
    } else {
      deferred.push(hit)
    }
  }
  for (const hit of strongReserved) {
    if (picked.length >= limit) break
    if (pickedSet.has(hit)) continue
    picked.push(hit)
    pickedSet.add(hit)
    const fam = familyOf(hit)
    counts.set(fam, (counts.get(fam) ?? 0) + 1)
  }
  for (const hit of weakReserved) {
    if (picked.length >= limit) break
    if (pickedSet.has(hit)) continue
    picked.push(hit)
    pickedSet.add(hit)
    const fam = familyOf(hit)
    counts.set(fam, (counts.get(fam) ?? 0) + 1)
  }
  for (const hit of deferred) {
    if (picked.length >= limit) break
    if (pickedSet.has(hit)) continue
    picked.push(hit)
    pickedSet.add(hit)
  }
  return picked
}
