/**
 * Ranking the example slices (`templates/.agents/skills/examples/<category>/<name>/`, each a
 * working, tested feature to copy and adapt) for a request such as "let people log in with
 * Google".
 *
 * mlcl owns this module: `mlcl examples` and the MCP `find_example` tool use it, and the
 * Molecule harness's own `find_example` tool runs a byte-identical copy, so one query finds the
 * same slices in every harness. It is pure and reads no files.
 *
 * @module
 */

import { phraseInText } from './text-match.js'

/**
 * Auto-recommendable example slices. Empty in zero-examples mode: package contracts,
 * generated resource clients, and package documentation are always authoritative.
 */
export const AUTO_RECOMMENDABLE_EXAMPLE_SLUGS: ReadonlySet<string> = new Set()

/**
 * Normalize an example entry, relative/sandbox path, or slug into `<category>/<feature>`.
 *
 * @param entryOrSlug - An {@link ExampleSearchEntry}, a path, or a `<category>/<feature>` slug.
 * @returns Normalized lowercase `<category>/<feature>` slug, or `''` if unparseable.
 */
export function normalizeExampleSlug(
  entryOrSlug: Pick<ExampleSearchEntry, 'category' | 'feature'> | string,
): string {
  if (typeof entryOrSlug !== 'string') {
    return `${entryOrSlug.category}/${entryOrSlug.feature}`.toLowerCase()
  }
  const trimmed = entryOrSlug.trim().replace(/^\/+|\/+$/g, '')
  if (!trimmed) return ''
  const marker = '.agents/skills/examples/'
  const idx = trimmed.indexOf(marker)
  const rel = idx >= 0 ? trimmed.slice(idx + marker.length) : trimmed
  const parts = rel.split('/').filter(Boolean)
  return parts.length >= 2 ? `${parts[0]}/${parts[1]}`.toLowerCase() : ''
}

/**
 * Whether an example slice is eligible for automatic/implicit recommendation (such as
 * `search_packages` hints, `scaffold_project` suggestions, or automated plan enrichment).
 *
 * Returns `false` for all retired/superseded CRUD and package-owned slices so generated
 * resource clients and package contracts always take precedence.
 *
 * @param entryOrSlug - An example entry, path, or `<category>/<feature>` slug.
 * @returns True only for verified cross-package integration slices.
 */
export function isAutoRecommendableExample(
  entryOrSlug: Pick<ExampleSearchEntry, 'category' | 'feature'> | string,
): boolean {
  return AUTO_RECOMMENDABLE_EXAMPLE_SLUGS.has(normalizeExampleSlug(entryOrSlug))
}

/**
 * Filter example slices to only those eligible for automatic/implicit recommendation.
 *
 * @param examples - Candidate example slices.
 * @returns Eligible cross-package integration slices in original order.
 */
export function filterAutoRecommendableExamples<T extends ExampleSearchEntry>(
  examples: readonly T[],
): T[] {
  return examples.filter((entry) => isAutoRecommendableExample(entry))
}

/** The fields of an example slice that ranking reads. */
export interface ExampleSearchEntry {
  category: string
  feature: string
  /** Where the slice lives: `.agents/skills/examples/<category>/<feature>`. */
  path: string
  name: string
  intent: string
  keywords: string[]
  /** Whole, multiword feature phrases the slice explicitly matches in plan steps. */
  planPhrases?: string[]
  /** Base `@molecule/*` packages imported by the slice's working code files. */
  packages?: string[]
  /** Exact `@molecule/<pkg>/<subpath>` composite imports used by the slice's working code files. */
  compositeImports?: string[]
}

/**
 * Extract the known search fields from a README's YAML frontmatter.
 * @param md - The README markdown content.
 * @returns The parsed frontmatter fields (best-effort).
 */
export function parseExampleFrontmatter(
  md: string,
): Partial<Pick<ExampleSearchEntry, 'name' | 'intent' | 'keywords' | 'planPhrases'>> {
  const block = md.match(/^---\s*\n([\s\S]*?)\n---/)
  if (!block) return {}
  const fm = block[1]
  const name = fm.match(/^name:\s*(.+)$/m)?.[1]?.trim()
  // `intent` is usually a block scalar (`intent: |`) with indented bullet lines.
  const blockIntent = fm.match(/^intent:\s*\|?\s*\n((?:[ \t]+.*\n?)+)/m)
  let intent: string
  if (blockIntent) {
    intent = blockIntent[1]
      .split('\n')
      .map((l) =>
        l
          .trim()
          .replace(/^-\s*/, '')
          .replace(/^["']|["']$/g, ''),
      )
      .filter(Boolean)
      .join('; ')
  } else {
    intent = fm.match(/^intent:\s*(.+)$/m)?.[1]?.trim() ?? ''
  }
  const list = (value = ''): string[] =>
    value
      .split(',')
      .map((item) => item.trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean)
  const keywords = list(fm.match(/^keywords:\s*\[([^\]]*)\]/m)?.[1])
  const planPhrases = list(fm.match(/^planPhrases:\s*\[([^\]]*)\]/m)?.[1]).filter((phrase) =>
    /\S+\s+\S+/.test(phrase),
  )
  return { name, intent, keywords, planPhrases }
}

// Function words plus the PROCESS verbs a plan step is made of ("verify the
// built site", "adapt vite.config.ts", "extend the parser", "exercise the
// reader flow"). None of them says what a slice is about; counting them let
// two of them in a long intent clear the score floor (backlog G4).
const STOPWORDS = new Set([
  'a',
  'adapt',
  'add',
  'an',
  'and',
  'app',
  'build',
  'check',
  'click',
  'confirm',
  'create',
  'end',
  'ensure',
  'exercise',
  'extend',
  'for',
  'i',
  'in',
  'let',
  'make',
  'me',
  'my',
  'needed',
  'of',
  'only',
  'open',
  'run',
  'so',
  'sure',
  'that',
  'the',
  'then',
  'this',
  'to',
  'use',
  'users',
  'verify',
  'want',
  'wire',
  'with',
  // the rest of a plan step's scaffolding — verbs of adaptation and function
  // words; none says what a slice is about
  'able',
  'adjust',
  'after',
  'again',
  'all',
  'already',
  'also',
  'alongside',
  'any',
  'before',
  'behavior',
  'behaviour',
  'both',
  'but',
  'can',
  'default',
  'do',
  'does',
  'down',
  'during',
  'each',
  'emit',
  'etc',
  'every',
  'existing',
  'expose',
  'from',
  'get',
  'has',
  'have',
  'here',
  'how',
  'if',
  'into',
  'just',
  'least',
  'less',
  'like',
  'more',
  'most',
  'must',
  'need',
  'needs',
  'never',
  'new',
  'no',
  'not',
  'off',
  'once',
  'one',
  'other',
  'our',
  'out',
  'over',
  'own',
  'people',
  'per',
  'preserve',
  'put',
  'requested',
  'respecting',
  'retain',
  'same',
  'see',
  'set',
  'should',
  'show',
  'some',
  'still',
  'such',
  'supplied',
  'than',
  'their',
  'them',
  'there',
  'these',
  'they',
  'those',
  'through',
  'up',
  'used',
  'user',
  'using',
  'very',
  'via',
  'was',
  'we',
  'well',
  'were',
  'what',
  'when',
  'where',
  'which',
  'while',
  'who',
  'why',
  'will',
  'within',
  'without',
  'would',
  'you',
  'your',
  // function words and file extensions a plan step is full of
  'are',
  'as',
  'at',
  'be',
  'by',
  'is',
  'it',
  'its',
  'on',
  'or',
  'ts',
  'tsx',
  'js',
  'mjs',
  'cjs',
  'md',
  'json',
  'css',
  'html',
])

/** Whole-word presence of a token (with a simple plural) in a text. */
function hasWord(text: string, tok: string): boolean {
  const esc = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${esc}(s|es)?(?=$|[^a-z0-9])`).test(text)
}

/**
 * "log in" is the concept "login" (so are "sign in" / "sign up"): a slice named
 * `oauth-google-login` is named by a step that says "log in with Google", and the
 * stopword filter would otherwise drop the "in" and leave a bare "log".
 * @param text - Lowercased text.
 * @returns The text with those two-word verbs joined.
 */
function joinVerbPhrases(text: string): string {
  return text
    .replace(/\blog[ -]in\b/g, 'login')
    .replace(/\bsign[ -]in\b/g, 'signin')
    .replace(/\bsign[ -]up\b/g, 'signup')
}

/** Crude singular form for concept comparison ("tags" → "tag", "invoices" → "invoice"). */
function stem(tok: string): string {
  return tok.length > 3 ? tok.replace(/([^s])s$/, '$1') : tok
}

/**
 * The concepts a short text is made of: lowercase words split on space, `/`
 * and `-` (so `markdown-blog` is two concepts), stopwords dropped, singular.
 * @param text - A slice name, feature, or intent line.
 * @returns Distinct concept tokens.
 */
function conceptTokens(text: string): string[] {
  return [
    ...new Set(
      text
        .toLowerCase()
        .replace(/[^\da-z\s/-]/g, ' ')
        .split(/[\s/-]+/)
        .filter((t) => t.length >= 2 && !STOPWORDS.has(t))
        .map(stem),
    ),
  ]
}

/**
 * Rank example slices for a desired outcome or a plan step.
 * @param examples - The slices to rank.
 * @param query - What the user wants (e.g. "let people log in with Google").
 * @param limit - Max results (default 6).
 * @returns The matching slices, best first (empty if nothing matches or there are none).
 */
function rankExamplesScored<T extends ExampleSearchEntry>(
  examples: readonly T[],
  query: string,
  limit = 6,
): Array<{ entry: T; score: number }> {
  if (examples.length === 0 || !query.trim()) return []
  // "log in" is the concept "login" for every comparison below, the curated keywords included:
  // compared with the raw query, the keyword `log` (audit-log) matched "let people log in with
  // Google" and offered the audit log as a sign-in example.
  const queryJoined = joinVerbPhrases(query.toLowerCase())
  const tokens = queryJoined
    .replace(/[^\da-z\s/-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t))
  if (tokens.length === 0) return []
  const queryStems = new Set(tokens.map(stem))
  // A long query is a plan step, not a one-line ask. A step touches many
  // concepts, so one shared word ("tags", "link", "section", "document") is
  // not evidence it is ABOUT the slice: rehearsal 5's plan pointed at
  // tags-input, comment-threads, pdf-invoices and passwordless-magic-link on
  // exactly one such word each (G4, second round). A step is matched only when
  // it names the slice (most of its name's concepts) or states one of the
  // slice's own intent lines / multi-word keywords whole. A short query is the
  // concept itself and keeps the looser rule below.
  const isPlanStep = tokens.length > 3

  const scored = examples.map((e) => {
    // Two haystacks: the slice's IDENTITY (name, feature, category, curated
    // keywords) and its free-text intent. A token found only in the intent prose
    // still scores, but a match must also touch the identity at least once —
    // otherwise two everyday words in a long intent ("confirm", "open", "run",
    // "end") turn a plan step like "verify the built site end to end" into a
    // confident pointer at email-verification (observed in every X0 rehearsal,
    // backlog G4). Concept overlap with what the slice IS, never with how its
    // intent happens to be phrased.
    const identity = joinVerbPhrases(
      [e.name, e.feature, e.category, ...e.keywords].join(' ').toLowerCase(),
    )
    const intentText = joinVerbPhrases((e.intent ?? '').toLowerCase())
    let score = 0
    let identityHits = 0
    let phraseHit = false
    for (const tok of tokens) {
      if (hasWord(identity, tok)) {
        score += 1
        identityHits += 1
      } else if (hasWord(intentText, tok)) score += 1
    }
    // Word-boundary match, NOT `queryJoined.includes(kw)`: a short keyword buried in a
    // larger word (chat⊂chatbot, pay⊂paypal) would hand out a confident +2 that clears
    // the score>=2 floor and points the executor at the wrong slice. See text-match.ts.
    for (const kw of e.keywords) {
      const kwTokens = kw.toLowerCase().split(/\s+/).filter(Boolean)
      if (kwTokens.every((t) => STOPWORDS.has(t))) continue
      if (phraseInText(queryJoined, joinVerbPhrases(kw.toLowerCase()))) {
        score += 2
        identityHits += 1
        if (kwTokens.length >= 2) phraseHit = true
      }
    }
    if (e.feature.replace(/-/g, ' ').includes(tokens.join(' '))) {
      score += 2
      identityHits += 1
      phraseHit = true
    }
    // An intent line the query states whole ("log in with google" ⊇ "Log in
    // with Google") is the slice's author anticipating this ask. Two concepts
    // at least — a one-word line ("Add AI") is no more than a keyword.
    if (!phraseHit) {
      for (const line of intentText.split('; ')) {
        const lineTokens = conceptTokens(line)
        if (lineTokens.length >= 2 && lineTokens.every((t) => queryStems.has(t))) {
          score += 2
          phraseHit = true
          break
        }
      }
    }
    // Does the query NAME the slice? More than half of the name's concepts
    // (`csv-import` is not named by "import … data"; `oauth-google-login` is
    // named by "google … log in").
    const nameTokens = conceptTokens(`${e.name} ${e.feature}`)
    const named = nameTokens.filter((t) => queryStems.has(t)).length
    const nameCovered = named > 0 && named * 2 > nameTokens.length
    // Or does it hit TWO of the slice's own one-word keywords? A list of
    // concepts ("blog articles comments favorites follow") is long like a plan
    // step but is about the slice it shares two curated keywords with — it
    // matched nothing (X1 sol-m02, 2026-10-14) while "blog" alone found
    // markdown-blog. One shared word in a long step stays the noise G4 guards.
    const keywordStems = new Set(
      e.keywords.filter((kw) => !/\s/.test(kw.trim())).map((kw) => stem(kw.toLowerCase())),
    )
    const keywordConcepts = [...keywordStems].filter((k) => queryStems.has(k)).length
    const grounded = isPlanStep
      ? phraseHit || nameCovered || keywordConcepts >= 2
      : identityHits >= 1
    return { e, score, grounded }
  })
  // Require score >= 2, not just > 0. A score of 1 means exactly ONE query token
  // incidentally appeared in the joined haystack with NO curated-keyword hit (+2)
  // and NO feature-phrase hit (+2) — a lone word overlap that is almost always
  // noise (e.g. "show charts" -> paginated-user-list, "map with markers" ->
  // csv-export, "send an SMS" -> transactional-emails). For the weak executor a
  // confident wrong pointer ("copy + adapt this slice") is worse than no match:
  // it adapts unrelated code instead of falling through to find_package /
  // build-from-scratch. Suppressing score-1 hits also lets the caller's
  // found === 0 branch fire trackCapabilityGap for genuinely-uncovered outcomes.
  // A real match hits a keyword or shares >= 2 tokens, so it clears this floor —
  // and is grounded in the slice's identity (see above).
  return scored
    .filter((s) => s.score >= 2 && s.grounded)
    .sort((a, b) => b.score - a.score || a.e.path.localeCompare(b.e.path))
    .slice(0, limit)
    .map((s) => ({ entry: s.e, score: s.score }))
}

/**
 * Rank example slices for a desired outcome or a plan step.
 * @param examples - The slices to rank.
 * @param query - What the user wants (e.g. "let people log in with Google").
 * @param limit - Max results (default 6).
 * @param options - Optional eligibility controls (`autoRecommendOnly` restricts ranking to
 *   verified cross-package integration slices before scoring).
 * @returns The matching slices, best first (empty if nothing matches or there are none).
 */
export function rankExamples<T extends ExampleSearchEntry>(
  examples: readonly T[],
  query: string,
  limit = 6,
  options?: { autoRecommendOnly?: boolean },
): T[] {
  const pool = options?.autoRecommendOnly ? filterAutoRecommendableExamples(examples) : examples
  return rankExamplesScored(pool, query, limit).map((s) => s.entry)
}

/**
 * Rank only verified cross-package integration slices eligible for automatic recommendation.
 * Applies {@link isAutoRecommendableExample} before scoring so retired/superseded slices never
 * displace valid integrations or override generated resource clients and package docs.
 *
 * @param examples - Candidate slices.
 * @param query - Plain-words capability intent or plan step.
 * @param limit - Max results (default 6).
 * @returns Eligible matching integration slices, best first.
 */
export function rankAutoRecommendableExamples<T extends ExampleSearchEntry>(
  examples: readonly T[],
  query: string,
  limit = 6,
): T[] {
  return rankExamples(examples, query, limit, { autoRecommendOnly: true })
}

/**
 * Foundational packages shared across ordinary scaffolds that are NOT distinctive feature
 * signals on their own (e.g. a plain static site with `@molecule/api-static-site` and
 * `@molecule/api-content-markdown` must not spuriously match specialized feature slices).
 */
const GENERIC_BASE_PACKAGES = new Set([
  '@molecule/api-bond',
  '@molecule/app-bond',
  '@molecule/api-i18n',
  '@molecule/app-i18n',
  '@molecule/api-database',
  '@molecule/api-database-sqlite',
  '@molecule/api-database-postgresql',
  '@molecule/api-database-mysql',
  '@molecule/api-database-cloudflare-d1',
  '@molecule/api-config',
  '@molecule/api-http',
  '@molecule/app-http',
  '@molecule/app-ui',
  '@molecule/app-ui-react',
  '@molecule/app-ui-tailwind',
  '@molecule/app-react',
  '@molecule/app-query',
  '@molecule/app-query-react',
  '@molecule/app-routing',
  '@molecule/app-routing-react-router',
  '@molecule/api-static-site',
  '@molecule/api-static-verify',
  '@molecule/api-content',
  '@molecule/api-content-markdown',
  '@molecule/app-markdown',
  '@molecule/app-markdown-marked',
  '@molecule/app-markdown-react-markdown',
  '@molecule/app-e2e-fixtures-default',
  '@molecule/api-middleware-validation',
  '@molecule/api-rate-limit-memory',
  '@molecule/api-server-default-express',
  '@molecule/api-resource',
  '@molecule/api-resource-user',
  '@molecule/app-auth',
])

/** Generic architecture/stack words that cannot distinguish a feature slice by themselves. */
const GENERIC_FRAMING_TOKENS = new Set([
  'static',
  'site',
  'web',
  'website',
  'app',
  'api',
  'node',
  'react',
  'full',
  'stack',
  'fullstack',
  'page',
  'plain',
  'simple',
  'basic',
  'starter',
  'project',
  'custom',
  'feature',
])

/** Input for context-aware example slice ranking across intent + selected packages. */
export interface ExampleContextInput {
  /** Explicit capability intent or search query text (optional). */
  intent?: string
  /** Selected or matched `@molecule/*` package names or subpath specifiers (optional). */
  packages?: readonly string[]
  /** Optional predicate verifying a base `@molecule/*` package is offered (not hidden/replaced). */
  isAllowedPackage?: (pkgName: string) => boolean
  /** Optional predicate verifying a `@molecule/<pkg>/<subpath>` exists before surfacing it. */
  isAvailableSubpath?: (importPath: string) => boolean
  /**
   * Optional predicate controlling which slices are eligible for automatic surfacing.
   * Defaults to {@link isAutoRecommendableExample} so retired/superseded CRUD and
   * package-owned slices are never auto-recommended over generated resource clients or
   * package docs.
   */
  isEligibleExample?: (entry: ExampleSearchEntry) => boolean
  /** Maximum ranked matches to return (default 3). */
  limit?: number
}

/** Ranked example slice match enriched with its verified composite or primary feature import. */
export interface ExampleContextMatch<T extends ExampleSearchEntry = ExampleSearchEntry> {
  entry: T
  score: number
  /** Verified `@molecule/<pkg>/<subpath>` composite import or distinctive primary feature import. */
  matchedImport?: string
  matchedPackages: string[]
  intentMatched: boolean
}

/** Compact surfaced recommendation for MCP search and scaffold responses. */
export interface SurfacedExampleMatch {
  slice: string
  import?: string
  call: string
}

function basePackageOf(specifier: string): string {
  const trimmed = specifier.trim()
  if (!trimmed.startsWith('@')) return trimmed.split('/')[0] ?? trimmed
  const parts = trimmed.split('/')
  return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : trimmed
}

function isSubpathSpecifier(specifier: string): boolean {
  return specifier.startsWith('@') ? specifier.split('/').length > 2 : specifier.includes('/')
}

/**
 * True when an intent query touches at least one distinctive feature concept of `entry`
 * beyond pure generic architecture/stack framing (so "plain static site" never spuriously
 * matches a specialized static-site slice solely via the keyword "static site").
 */
function hasDistinctiveIntentSignal(entry: ExampleSearchEntry, intent: string): boolean {
  const queryJoined = joinVerbPhrases(intent.toLowerCase())
  const queryTokens = queryJoined
    .replace(/[^\da-z\s/-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t))
  const distinctiveQueryStems = new Set(
    queryTokens.map(stem).filter((tok) => !GENERIC_FRAMING_TOKENS.has(tok)),
  )
  if (distinctiveQueryStems.size === 0) return false

  if (entry.planPhrases?.length) {
    for (const phrase of entry.planPhrases) {
      if (phraseInText(queryJoined, joinVerbPhrases(phrase.toLowerCase()))) return true
    }
  }
  const distinctiveNameStems = conceptTokens(`${entry.name} ${entry.feature}`).filter(
    (tok) => !GENERIC_FRAMING_TOKENS.has(tok),
  )
  if (distinctiveNameStems.some((tok) => distinctiveQueryStems.has(tok))) return true

  for (const kw of entry.keywords) {
    const kwStems = conceptTokens(kw).filter((tok) => !GENERIC_FRAMING_TOKENS.has(tok))
    if (kwStems.length === 0) continue
    if (phraseInText(queryJoined, joinVerbPhrases(kw.toLowerCase()))) return true
    if (kwStems.length === 1 && distinctiveQueryStems.has(kwStems[0]!)) return true
  }
  return false
}

function selectSurfacedImport(
  entry: ExampleSearchEntry,
  selectedSpecifiers: ReadonlySet<string>,
  selectedBasePkgs: ReadonlySet<string>,
  intentText: string,
  isAllowedPackage?: (pkgName: string) => boolean,
  isAvailableSubpath?: (importPath: string) => boolean,
): string | undefined {
  const allowedBase = (spec: string): boolean => {
    const base = basePackageOf(spec)
    return !isAllowedPackage || isAllowedPackage(base)
  }
  const validCompositeImports = (entry.compositeImports ?? []).filter(
    (imp) => allowedBase(imp) && (!isAvailableSubpath || isAvailableSubpath(imp)),
  )
  if (validCompositeImports.length > 0) {
    const explicitSelected = validCompositeImports.find((imp) => selectedSpecifiers.has(imp))
    if (explicitSelected) return explicitSelected
    const asksForTesting = /\b(?:test|testing|e2e|playwright|assertion|assertions)\b/i.test(
      intentText,
    )
    const runtimeComposite = validCompositeImports.find((imp) => !/\/testing(?:\/|$)/.test(imp))
    if (!asksForTesting && runtimeComposite) return runtimeComposite
    return validCompositeImports[0]
  }
  const distinctivePkgs = (entry.packages ?? []).filter(
    (pkg) => !GENERIC_BASE_PACKAGES.has(pkg) && allowedBase(pkg),
  )
  if (distinctivePkgs.length === 0) return undefined
  const matchedPkg = distinctivePkgs.find((pkg) => selectedBasePkgs.has(pkg))
  return matchedPkg ?? distinctivePkgs[0]
}

/**
 * Rank example slices generally against explicit capability intent and/or selected `@molecule/*`
 * packages (across all categories: annotated docs, billing, search, blog, auth, etc.).
 * Rejects plain-scaffold base-only matches, generic framing-only queries, hidden/unoffered
 * packages, and missing composite subpaths.
 */
export function rankExamplesForContext<T extends ExampleSearchEntry>(
  examples: readonly T[],
  context: ExampleContextInput,
): ExampleContextMatch<T>[] {
  const limit = Math.max(1, context.limit ?? 3)
  const cleanIntent = context.intent?.trim() ?? ''
  const rawSpecs = (context.packages ?? []).map((p) => p.trim()).filter(Boolean)
  const selectedSpecifiers = new Set(rawSpecs)
  const selectedBasePkgs = new Set(rawSpecs.map(basePackageOf))
  const selectedDistinctivePkgs = new Set(
    [...selectedBasePkgs].filter((pkg) => !GENERIC_BASE_PACKAGES.has(pkg)),
  )
  const selectedSubpaths = new Set(rawSpecs.filter(isSubpathSpecifier))

  if (!cleanIntent && selectedDistinctivePkgs.size === 0 && selectedSubpaths.size === 0) {
    return []
  }

  const isEligible = context.isEligibleExample ?? isAutoRecommendableExample
  const eligibleExamples = examples.filter(isEligible)
  if (eligibleExamples.length === 0) return []

  const intentRanked = cleanIntent
    ? rankExamplesScored(eligibleExamples, cleanIntent, Math.max(10, limit * 3))
    : []
  const intentRankIndex = new Map<string, number>()
  let prevScore: number | undefined
  let currentRank = 0
  for (let i = 0; i < intentRanked.length; i++) {
    const { entry: item, score: rawScore } = intentRanked[i]!
    if (prevScore !== undefined && rawScore < prevScore) {
      currentRank = i
    }
    prevScore = rawScore
    if (hasDistinctiveIntentSignal(item, cleanIntent)) {
      intentRankIndex.set(item.path, currentRank)
    }
  }

  const matches: ExampleContextMatch<T>[] = []
  for (const entry of eligibleExamples) {
    const slicePkgs = (entry.packages ?? []).filter(
      (pkg) => !context.isAllowedPackage || context.isAllowedPackage(pkg),
    )
    if ((entry.packages?.length ?? 0) > 0 && slicePkgs.length === 0) continue

    const sliceDistinctive = slicePkgs.filter((pkg) => !GENERIC_BASE_PACKAGES.has(pkg))
    const matchedDistinctive = sliceDistinctive.filter((pkg) => selectedDistinctivePkgs.has(pkg))
    const matchedComposites = (entry.compositeImports ?? []).filter(
      (imp) =>
        selectedSubpaths.has(imp) &&
        (!context.isAllowedPackage || context.isAllowedPackage(basePackageOf(imp))) &&
        (!context.isAvailableSubpath || context.isAvailableSubpath(imp)),
    )
    const intentIdx = intentRankIndex.get(entry.path)
    const intentMatched = intentIdx !== undefined

    // Require strong grounding:
    // - explicit distinctive intent match, OR
    // - explicit composite subpath match, OR
    // - package-only match covering >= 2 distinctive packages (or 1 when the slice has only 1 distinctive package).
    const strongPkgMatch =
      matchedComposites.length > 0 ||
      matchedDistinctive.length >= 2 ||
      (matchedDistinctive.length === 1 && sliceDistinctive.length === 1)

    if (!intentMatched && !strongPkgMatch) continue

    let score = 0
    if (intentMatched) {
      score += Math.max(4, 14 - intentIdx! * 2)
    }
    score += matchedComposites.length * 10
    score += matchedDistinctive.length * 5
    if (sliceDistinctive.length > 0 && matchedDistinctive.length > 0) {
      score += Math.round((matchedDistinctive.length / sliceDistinctive.length) * 4)
    }
    const matchedImport = selectSurfacedImport(
      entry,
      selectedSpecifiers,
      selectedBasePkgs,
      cleanIntent,
      context.isAllowedPackage,
      context.isAvailableSubpath,
    )
    matches.push({
      entry,
      score,
      ...(matchedImport ? { matchedImport } : {}),
      matchedPackages: [...new Set([...matchedComposites, ...matchedDistinctive])],
      intentMatched,
    })
  }

  return matches
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.matchedPackages.length - a.matchedPackages.length ||
        a.entry.path.localeCompare(b.entry.path),
    )
    .slice(0, limit)
}

/**
 * Pick at most ONE high-confidence, unambiguous example slice and its exact `find_example`
 * invocation for proactive surfacing in `search_packages` or `scaffold_project`.
 * Returns `undefined` when no slice clearly matches or when top candidates tie ambiguously.
 */
export function pickBestExampleMatch<T extends ExampleSearchEntry>(
  examples: readonly T[],
  context: ExampleContextInput,
): SurfacedExampleMatch | undefined {
  const ranked = rankExamplesForContext(examples, { ...context, limit: 3 })
  if (ranked.length === 0) return undefined
  const top = ranked[0]!
  const runnerUp = ranked[1]
  if (
    runnerUp &&
    runnerUp.score === top.score &&
    runnerUp.matchedPackages.length === top.matchedPackages.length
  ) {
    // Ambiguous tie with zero package or intent signal distinguishing the winner: stay silent.
    return undefined
  }
  const slug = `${top.entry.category}/${top.entry.feature}`
  return {
    slice: slug,
    ...(top.matchedImport ? { import: top.matchedImport } : {}),
    call: `find_example({ slice: ${JSON.stringify(slug)} })`,
  }
}
