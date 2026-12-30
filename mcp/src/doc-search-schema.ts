/**
 * The `view`, `symbols`, `members`, `subpath`, `search`, `section`, `max_chars`, and `page`
 * inputs of `read_package_doc`, shared on the stdio and hosted servers.
 *
 * Keep schema descriptions crisp so the compact MCP tool list stays strictly below 12,000 UTF-8 bytes.
 *
 * @module
 */

import { z } from 'zod'

import { DOC_MAX_CHARS_HARD_CAP } from './package-contract.js'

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
export const docViewSchema = viewValue

/** Optional character budget for `read_package_doc` (500 to hard ceiling; defaults stay compact). */
export const docMaxCharsSchema = z
  .number()
  .int()
  .min(500)
  .max(DOC_MAX_CHARS_HARD_CAP)
  .describe(`Budget (500-${DOC_MAX_CHARS_HARD_CAP})`)

/** Optional 1-indexed page number for deterministic `view: "full"` pagination. */
export const docPageSchema = z.number().int().min(1).describe('Page (1+)')

/** Exported symbols to resolve in contract view. */
export const docSymbolsSchema = symbolsValue

/** Member names to inspect on the selected symbols (props, return values, or object shapes). */
export const docMembersSchema = membersValue

/** Optional package export subpath. */
export const docSubpathSchema = subpathValue

/** The same bounded search input on stdio and hosted MCP. */
export const docSearchSchema = searchValue

/** One README section to read in full: a heading, or an exported function or type. */
export const docSectionSchema = sectionValue

/** Multiple README sections or exported symbols to read in one call. */
export const docSectionsSchema = sectionsValue

/** One entry in a batched `read_package_doc` request (`name` inherits top-level `name` when omitted). */
export const docPackageRequestSchema = z.object({
  name: z.string().max(200).refine(nonEmptyTrimmed).optional(),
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
  .describe('<=8 packages')
