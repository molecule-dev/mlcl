/**
 * The `view`, `symbols`, `members`, `subpath`, `search`, `section`, `max_chars`, and `page`
 * inputs of `read_package_doc`, shared on the stdio and hosted servers.
 *
 * Keep schema descriptions crisp so the compact MCP tool list stays strictly below 12,000 UTF-8 bytes.
 *
 * @module
 */

import { z } from 'zod'

const nonEmptyTrimmed = (value: string): boolean => value.trim().length > 0

const searchTermStrict = z.string().max(200).refine(nonEmptyTrimmed)

const searchValueStrict = z.union([
  searchTermStrict,
  z
    .array(searchTermStrict)
    .max(6)
    .refine((terms) => terms.length > 0),
])

const optionalSearchTerm = z.string().max(200)

const optionalSearchValue = z.union([optionalSearchTerm, z.array(optionalSearchTerm).max(6)])

const sectionValue = z.string().max(200)

const sectionsValue = z.array(sectionValue).max(10)

const symbolNameValue = z.string().max(120)

/** Maximum unique symbol or member selectors accepted in a single request after deduplication. */
export const DOC_SELECTOR_MAX = 256

const DOC_SELECTOR_RAW_MAX = 512

function countUniqueTrimmed(values: readonly string[]): number {
  const unique = new Set<string>()
  for (const raw of values) {
    const clean = raw.trim()
    if (clean) unique.add(clean)
  }
  return unique.size
}

const symbolsValue = z
  .array(symbolNameValue)
  .max(DOC_SELECTOR_RAW_MAX)
  .refine(
    (items) => countUniqueTrimmed(items) <= DOC_SELECTOR_MAX,
    `At most ${DOC_SELECTOR_MAX} unique symbols per request`,
  )

const membersValue = z
  .array(symbolNameValue)
  .max(DOC_SELECTOR_RAW_MAX)
  .refine(
    (items) => countUniqueTrimmed(items) <= DOC_SELECTOR_MAX,
    `At most ${DOC_SELECTOR_MAX} unique members per request`,
  )

const subpathValue = z.string().max(120)

const cursorValue = z.string().max(1024)

const viewValue = z.enum(['contract', 'doc', 'full'])

const referencesValue = z.enum(['default', 'transitive'])

const positiveInt = z.number().min(1).refine(Number.isInteger, 'Expected integer')

/** Output view mode for `read_package_doc`. */
export const docViewSchema = viewValue

/** Reference traversal mode for `read_package_doc` (`'default'` semantic boundary vs `'transitive'` closure). */
export const docReferencesSchema = referencesValue

/** Optional bypass for delivery-aware deduplication on tracked MCP sessions (forces fresh delivery). */
export const docRefreshSchema = z.boolean()

/** Optional shared output ceiling for `read_package_doc` (omit for complete contracts within transport limits). */
export const docMaxCharsSchema = positiveInt.describe(
  'Optional outer ceiling (500-100000) shared across all packages[] entries; omit for complete contracts. Mixed example: {packages:[{name:"pkg",symbols:["fn"]},{name:"pkg",subpath:"./sub",section:"Quick Start"}]}.',
)

/** Optional 1-indexed page number for explicit `view: "full"` pagination. */
export const docPageSchema = positiveInt

/** Optional opaque continuation cursor returned when a response hits the transport ceiling. */
export const docCursorSchema = cursorValue

/** Exported symbols to resolve in contract view. */
export const docSymbolsSchema = symbolsValue

/** Member names to inspect on the selected symbols (props, return values, or object shapes). */
export const docMembersSchema = membersValue

/** Optional package export subpath. */
export const docSubpathSchema = subpathValue

/** Strict bounded search input (rejects bare blank search on remote schemas without sibling selectors). */
export const docSearchSchema = searchValueStrict

/** Optional-blank-tolerant search input normalized by `resolveReadPackageDocRawInputs`. */
export const docOptionalSearchSchema = optionalSearchValue

/** One README section to read in full: a heading, or an exported function or type. */
export const docSectionSchema = sectionValue

/** Multiple README sections or exported symbols to read in one call. */
export const docSectionsSchema = sectionsValue

/** One entry in a batched `read_package_doc` request (`name` inherits top-level `name` when omitted). */
export const docPackageRequestSchema = z.object({
  name: z.string().max(200).optional(),
  subpath: subpathValue.optional(),
  symbols: symbolsValue.optional(),
  members: membersValue.optional(),
  view: viewValue.optional(),
  references: referencesValue.optional(),
  search: optionalSearchValue.optional(),
  section: sectionValue.optional(),
  sections: sectionsValue.optional(),
  max_chars: positiveInt.optional(),
})

/** Up to 8 packages to read in one batched `read_package_doc` call (strings or per-package objects). */
export const docPackagesBatchSchema = z
  .array(z.union([z.string().max(200).refine(nonEmptyTrimmed), docPackageRequestSchema]))
  .max(8)
  .refine((items) => items.length > 0)
