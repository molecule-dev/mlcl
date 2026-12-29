/**
 * The `view`, `symbols`, `members`, `subpath`, `search`, and `section` inputs of
 * `read_package_doc`, shared on the stdio and hosted servers.
 *
 * @module
 */

import { z } from 'zod'

const nonEmptyTrimmed = (value: string): boolean => value.trim().length > 0

const searchTerm = z.string().max(200).refine(nonEmptyTrimmed)

const searchValue = z.union([
  searchTerm,
  z
    .array(searchTerm)
    .max(6)
    .refine((terms) => terms.length > 0),
])

const sectionValue = z.string().max(200).refine(nonEmptyTrimmed)

const sectionsValue = z
  .array(sectionValue)
  .max(10)
  .refine((items) => items.length > 0)

const symbolNameValue = z.string().max(120).refine(nonEmptyTrimmed)

const symbolsValue = z
  .array(symbolNameValue)
  .max(20)
  .refine((items) => items.length > 0)

const membersValue = z
  .array(symbolNameValue)
  .max(20)
  .refine((items) => items.length > 0)

const subpathValue = z.string().max(120).refine(nonEmptyTrimmed)

const viewValue = z.enum(['contract', 'doc', 'full'])

/** Output view mode for `read_package_doc`. */
export const docViewSchema = viewValue.describe('contract|doc|full')

/** Optional character budget override for `read_package_doc`. */
export const docMaxCharsSchema = z
  .number()
  .int()
  .min(500)
  .max(40_000)
  .describe('Optional max chars (500-40000)')

/** Exported symbols to resolve in contract view. */
export const docSymbolsSchema = symbolsValue.describe('Contract symbols')

/** Member names to inspect on the selected symbols (props, return values, or object shapes). */
export const docMembersSchema = membersValue.describe('Symbol members')

/** Optional package export subpath. */
export const docSubpathSchema = subpathValue.describe('Subpath')

/** The same bounded search input on stdio and hosted MCP. */
export const docSearchSchema = searchValue.describe('Search term(s)')

/** One README section to read in full: a heading, or an exported function or type. */
export const docSectionSchema = sectionValue.describe('Section')

/** Multiple README sections or exported symbols to read in one call. */
export const docSectionsSchema = sectionsValue.describe('Sections')

/** One entry in a batched `read_package_doc` request. */
export const docPackageRequestSchema = z.object({
  name: z.string().max(200),
  subpath: subpathValue.optional(),
  symbols: symbolsValue.optional(),
  members: membersValue.optional(),
  view: viewValue.optional(),
  search: searchValue.optional(),
  section: sectionValue.optional(),
  sections: sectionsValue.optional(),
})

/** Up to 8 packages to read in one batched `read_package_doc` call (strings or per-package objects). */
export const docPackagesBatchSchema = z
  .array(z.union([z.string().max(200).refine(nonEmptyTrimmed), docPackageRequestSchema]))
  .max(8)
  .refine((items) => items.length > 0)
  .describe('Batch <=8 packages')
