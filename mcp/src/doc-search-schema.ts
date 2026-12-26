/**
 * The `search` and `section` inputs of `read_package_doc`, the same on the stdio and hosted servers.
 *
 * @module
 */

import { z } from 'zod'

/** The same bounded search input on stdio and hosted MCP. */
export const docSearchSchema = z
  .union([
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
  .describe(
    'Case-insensitive literal string or up to 6 terms. Returns one complete bounded matching fenced example, README context/headings and available installed dist/**/*.d.ts declarations; never implementation JS.',
  )

/** One README section to read in full: a heading, or an exported function or type. */
export const docSectionSchema = z
  .string()
  .min(1)
  .max(200)
  .refine((section) => !!section.trim())
  .describe(
    'A heading, or an exported function or type (findMany, DataStore), to read in full. Omit it to get a short README whole, or a long one as its overview and section index.',
  )

/** Multiple README sections or exported symbols to read in one call. */
export const docSectionsSchema = z
  .array(docSectionSchema)
  .min(1)
  .max(10)
  .describe(
    'Up to 10 headings or exported functions/types to read from this package in one call instead of repeated calls.',
  )

/** One entry in a batched `read_package_doc` request. */
export const docPackageRequestSchema = z.object({
  name: z.string().max(200).describe('Package name, with or without the @molecule/ scope'),
  search: docSearchSchema.optional(),
  section: docSectionSchema.optional(),
  sections: docSectionsSchema.optional(),
})

/** Up to 8 packages to read in one batched `read_package_doc` call. */
export const docPackagesBatchSchema = z
  .array(docPackageRequestSchema)
  .min(1)
  .max(8)
  .describe(
    'Batch up to 8 packages in one call (each with EITHER `section`/`sections` OR `search`, never both on the same entry) instead of making sequential `read_package_doc` calls.',
  )
