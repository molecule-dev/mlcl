/**
 * Zero-examples compatibility types and inert stubs for retired example-slice discovery.
 *
 * Example slices have moved into package documentation (`mlcl search` and `mlcl docs`).
 * All ranking and recommendation helpers here return empty/false/undefined without reading
 * the filesystem or suggesting retired example slices.
 *
 * @module
 */

/**
 * Auto-recommendable example slices. Always empty in zero-examples mode: package contracts,
 * generated resource clients, and package documentation are authoritative.
 */
export const AUTO_RECOMMENDABLE_EXAMPLE_SLUGS: ReadonlySet<string> = new Set()

/** Compatibility shape describing an example-slice record. */
export interface ExampleSearchEntry {
  category: string
  feature: string
  /** Legacy path of a slice directory. */
  path: string
  name: string
  intent: string
  keywords: string[]
  /** Whole, multiword feature phrases previously associated with a slice. */
  planPhrases?: string[]
  /** Base `@molecule/*` packages imported by the slice. */
  packages?: string[]
  /** Exact `@molecule/<pkg>/<subpath>` composite imports used by the slice. */
  compositeImports?: string[]
}

/** Compatibility input shape for context-aware example lookup. */
export interface ExampleContextInput {
  intent?: string
  packages?: readonly string[]
  isAllowedPackage?: (pkgName: string) => boolean
  isAvailableSubpath?: (importPath: string) => boolean
  isEligibleExample?: (entry: ExampleSearchEntry) => boolean
  limit?: number
}

/** Compatibility match shape for context-aware example lookup. */
export interface ExampleContextMatch<T extends ExampleSearchEntry = ExampleSearchEntry> {
  entry: T
  score: number
  matchedImport?: string
  matchedPackages: string[]
  intentMatched: boolean
}

/** Compatibility recommendation shape. Never emitted in zero-examples mode. */
export interface SurfacedExampleMatch {
  slice: string
  import?: string
  call: string
}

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
 * Whether an example slice is eligible for automatic recommendation.
 * Always `false` in zero-examples mode.
 */
export function isAutoRecommendableExample(
  _entryOrSlug: Pick<ExampleSearchEntry, 'category' | 'feature'> | string,
): boolean {
  return false
}

/**
 * Compatibility filter: always returns `[]` in zero-examples mode.
 */
export function filterAutoRecommendableExamples<T extends ExampleSearchEntry>(
  _examples: readonly T[],
): T[] {
  return []
}

/**
 * Compatibility stub: returns `{}` because example-slice frontmatter ranking is retired.
 */
export function parseExampleFrontmatter(
  _md: string,
): Partial<Pick<ExampleSearchEntry, 'name' | 'intent' | 'keywords' | 'planPhrases'>> {
  return {}
}

/**
 * Compatibility stub: returns `[]` because example-slice ranking is retired.
 */
export function rankExamples<T extends ExampleSearchEntry>(
  _examples: readonly T[],
  _query: string,
  _limit = 6,
  _options?: { autoRecommendOnly?: boolean },
): T[] {
  return []
}

/**
 * Compatibility stub: returns `[]` because automatic example recommendations are retired.
 */
export function rankAutoRecommendableExamples<T extends ExampleSearchEntry>(
  _examples: readonly T[],
  _query: string,
  _limit = 6,
): T[] {
  return []
}

/**
 * Compatibility stub: returns `[]` because context-based example ranking is retired.
 */
export function rankExamplesForContext<T extends ExampleSearchEntry>(
  _examples: readonly T[],
  _context: ExampleContextInput,
): ExampleContextMatch<T>[] {
  return []
}

/**
 * Compatibility stub: always returns `undefined` because proactive example suggestions are retired.
 */
export function pickBestExampleMatch<T extends ExampleSearchEntry>(
  _examples: readonly T[],
  _context: ExampleContextInput,
): SurfacedExampleMatch | undefined {
  return undefined
}
