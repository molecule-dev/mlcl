/**
 * Compatibility stub for example-slice discovery in `molecule-mcp`.
 *
 * Example slices have moved into package documentation (`search_packages` and `read_package_doc`).
 * Auto-recommendations are disabled (`AUTO_RECOMMENDABLE_EXAMPLE_SLUGS` is empty) and no
 * filesystem scan of `templates/.agents/skills/examples/` is ever performed.
 *
 * Keeps `mcp/` standalone (no imports outside `mcp/src/` and Node built-ins).
 *
 * @module
 */

export interface McpExampleSlice {
  category: string
  feature: string
  path: string
  name: string
  intent: string
  keywords: string[]
  planPhrases: string[]
  packages: string[]
  compositeImports: string[]
}

export interface MatchedExampleSlice {
  slice: string
  import?: string
  call: string
}

/**
 * Auto-recommendable example slices. Empty in zero-examples mode.
 * Stays aligned with `AUTO_RECOMMENDABLE_EXAMPLE_SLUGS` in `mlcl/src/lib/example-search.ts`
 * and `mlcl/src/lib/package-search.ts`.
 */
export const AUTO_RECOMMENDABLE_EXAMPLE_SLUGS: ReadonlySet<string> = new Set()

/**
 * Normalize an example entry, relative/sandbox path, or slug into `<category>/<feature>`.
 */
export function normalizeExampleSlug(
  entryOrSlug: Pick<McpExampleSlice, 'category' | 'feature'> | string,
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
 * Whether an example slice is eligible for automatic/implicit recommendation.
 * Always `false` in zero-examples mode.
 */
export function isAutoRecommendableExample(
  entryOrSlug: Pick<McpExampleSlice, 'category' | 'feature'> | string,
): boolean {
  return AUTO_RECOMMENDABLE_EXAMPLE_SLUGS.has(normalizeExampleSlug(entryOrSlug))
}

/**
 * Compatibility discovery entry point: returns `undefined` without scanning disk because
 * example slices are retired and package documentation is authoritative.
 */
export function findMatchedExampleSlice(_options: {
  intent?: string
  packages?: readonly string[]
  registryFile?: string
  templatesDir?: string
  projectDir?: string
  catalog?: Record<string, unknown>
  slices?: readonly McpExampleSlice[]
}): MatchedExampleSlice | undefined {
  return undefined
}
