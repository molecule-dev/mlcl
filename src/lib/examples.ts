/**
 * Zero-examples compatibility layer for `mlcl examples`.
 *
 * Example slices have moved into package documentation (`mlcl search` and `mlcl docs`).
 * This module performs no filesystem lookups under `templates/.agents/skills/examples/`
 * and keeps pure helper exports intact for compatibility callers.
 *
 * @module
 */

import { join } from 'node:path'

import { CLI_COMMAND } from '#cli-command'

import type { ExampleSearchEntry } from './example-search.js'

/** Canonical CLI migration message for retired example slices. */
export const EXAMPLES_RETIRED_CLI_MESSAGE = `Example slices have moved into package documentation. Use ${CLI_COMMAND} search and ${CLI_COMMAND} docs to find the current implementation.`

/** Canonical MCP migration message for retired example slices. */
export const EXAMPLES_RETIRED_MCP_MESSAGE =
  'Example slices have moved into package documentation. Use search_packages and read_package_doc to find the current implementation.'

/** Legacy path of the retired examples directory inside a templates tree. */
export function examplesDir(templatesDir: string): string {
  return join(templatesDir, '.agents', 'skills', 'examples')
}

/**
 * Extract unique base `@molecule/<pkg>` package names and exact `@molecule/<pkg>/<subpath>` composite
 * imports from JS/TS source strings (ignoring comments).
 */
export function extractSliceMoleculeImports(sources: readonly string[]): {
  packages: string[]
  compositeImports: string[]
} {
  const pkgs = new Set<string>()
  const composites = new Set<string>()
  for (const raw of sources) {
    const clean = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    for (const m of clean.matchAll(
      /(?:\bfrom\s+|\bimport\s*\(\s*|\brequire\s*\(\s*)['"](@molecule\/[a-z0-9-]+(?:\/[a-z0-9._-]+)?)['"]/g,
    )) {
      const spec = m[1]!
      const parts = spec.split('/')
      if (parts.length >= 2) {
        pkgs.add(`${parts[0]}/${parts[1]}`)
        if (parts.length > 2) composites.add(spec)
      }
    }
  }
  return {
    packages: [...pkgs].sort(),
    compositeImports: [...composites].sort(),
  }
}

/**
 * Compatibility loader: returns an empty list without touching the filesystem because
 * example slices have moved into package documentation.
 *
 * @param _templatesDir - Unused compatibility argument.
 * @returns Always `[]`.
 */
export function loadExampleSlices(_templatesDir?: string): ExampleSearchEntry[] {
  return []
}

/**
 * A slice's `<category>/<name>` slug.
 *
 * @param entry - The slice.
 * @returns The slug.
 */
export function exampleSlug(entry: ExampleSearchEntry): string {
  return `${entry.category}/${entry.feature}`
}

/**
 * Compatibility lookup: always returns `null` without scanning the filesystem.
 *
 * @param _templatesDir - Unused compatibility argument.
 * @param _slug - Unused compatibility argument.
 * @returns Always `null`.
 */
export function exampleSliceDir(_templatesDir: string, _slug: string): string | null {
  return null
}

/**
 * Compatibility helper: returns an empty list without scanning the filesystem.
 *
 * @param _dir - Unused compatibility argument.
 * @returns Always `[]`.
 */
export function exampleSliceFiles(_dir: string): string[] {
  return []
}

/**
 * Compatibility helper: always returns `null` without reading the filesystem.
 *
 * @param _dir - Unused compatibility argument.
 * @param _file - Unused compatibility argument.
 * @returns Always `null`.
 */
export function readExampleSliceFile(_dir: string, _file: string): string | null {
  return null
}
