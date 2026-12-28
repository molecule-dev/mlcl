/**
 * The `view`, `symbols`, `members`, `subpath`, `search`, and `section` inputs of
 * `read_package_doc`, shared on the stdio and hosted servers.
 *
 * @module
 */

import { z } from 'zod'

const searchValue = z.union([
  z
    .string()
    .min(1)
    .max(200)
    .refine((term) => !!term.trim()),
  z
    .array(
      z
        .string()
        .min(1)
        .max(200)
        .refine((term) => !!term.trim()),
    )
    .min(1)
    .max(6),
])

const sectionValue = z
  .string()
  .min(1)
  .max(200)
  .refine((section) => !!section.trim())

const sectionsValue = z.array(sectionValue).min(1).max(10)

const symbolNameValue = z
  .string()
  .min(1)
  .max(120)
  .refine((sym) => !!sym.trim())

const symbolsValue = z.array(symbolNameValue).min(1).max(20)

const membersValue = z.array(symbolNameValue).min(1).max(20)

const subpathValue = z
  .string()
  .min(1)
  .max(120)
  .refine((sub) => !!sub.trim())

const viewValue = z.enum(['contract', 'doc'])

/** Output view mode for `read_package_doc`. */
export const docViewSchema = viewValue.describe(
  'View mode: "contract" resolves installed TypeScript signatures and follows input/output and cross-package types; "doc" (default) returns README overview/sections/search.',
)

/** Exported symbols to resolve in contract view. */
export const docSymbolsSchema = symbolsValue.describe(
  'Up to 20 exported symbols to resolve with their input/output and cross-package types (activates contract view when omitted with no section/search).',
)

/** Member names to inspect on the selected symbols (props, return values, or object shapes). */
export const docMembersSchema = membersValue.describe(
  'Up to 20 member names to focus on for selected symbols (for example ["locale", "formatDate"] on useTranslation).',
)

/** Optional package export subpath. */
export const docSubpathSchema = subpathValue.describe(
  'Optional package export subpath (for example "./elements" or "./link").',
)

/** The same bounded search input on stdio and hosted MCP. */
export const docSearchSchema = searchValue.describe(
  'Literal string or up to 6 terms; returns matching README/example context and installed .d.ts declarations.',
)

/** One README section to read in full: a heading, or an exported function or type. */
export const docSectionSchema = sectionValue.describe(
  'Heading or exported symbol to read in full (omit for overview + section index).',
)

/** Multiple README sections or exported symbols to read in one call. */
export const docSectionsSchema = sectionsValue.describe(
  'Up to 10 headings/exports to read in one call.',
)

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
  .array(z.union([z.string().min(1).max(200), docPackageRequestSchema]))
  .min(1)
  .max(8)
  .describe(
    'Batch up to 8 packages (package name strings or `{ name, symbols?, members?, subpath?, view?, section?, sections?, search? }` objects).',
  )
