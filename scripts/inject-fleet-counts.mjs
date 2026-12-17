#!/usr/bin/env node
/**
 * Keep the fleet-size claims in mlcl's own docs true — the package count in
 * README.md and docs/LISTINGS.md (and the template count beside it), derived
 * from registry.json / templates/apps so a "900+" never rots past the 1,000th
 * package again.
 *
 * Runs automatically in `prepack` (the README ships with the tarball) and on
 * demand via `npm run sync:fleet-counts`. package.json's own `description` is
 * deliberately NOT touched: npm parses the manifest before scripts run, so a
 * prepack mutation could not reach the published metadata — that string is
 * kept number-free instead.
 *
 * Idempotent; exits 0 with a report either way. `--check` fails when a claim
 * is stale (for CI/pre-commit use).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import prettier from 'prettier'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const check = process.argv.includes('--check')

const registry = JSON.parse(readFileSync(join(root, 'registry.json'), 'utf8'))
const packages = Object.keys(registry.packages ?? {}).length
if (!packages) {
  console.error('inject-fleet-counts: registry.json has no packages — refusing to write 0')
  process.exit(1)
}
const templatesDir = join(root, 'templates', 'apps')
// Prefer the generated site catalog (molecule-dev sibling) — the user-visible
// count: dirs with a template.json minus "unlisted", PLUS the blank-react
// marketplace preset the catalog generator declares. Fall back to the dir
// filter alone (the marketplace preset costs one template of precision).
function countTemplates() {
  const catalogPath = resolve(
    root,
    '..',
    'molecule-dev',
    'app',
    'src',
    'data',
    'templates-catalog.json',
  )
  if (existsSync(catalogPath)) {
    try {
      const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'))
      if (Array.isArray(catalog)) return catalog.length
    } catch (_error) {
      // Fall through to the dir filter.
    }
  }
  if (!existsSync(templatesDir)) return null
  return readdirSync(templatesDir).filter((slug) => {
    const manifest = join(templatesDir, slug, 'template.json')
    if (!existsSync(manifest)) return false
    try {
      return JSON.parse(readFileSync(manifest, 'utf8')).unlisted !== true
    } catch (_error) {
      // Malformed manifest — not countable (the site catalog throws instead;
      // a count script has no business failing the release over it).
      return false
    }
  }).length
}
const templates = countTemplates()

/** Replace every count claim with the true count; staleness = the text changed. */
async function syncClaims(text, relPath) {
  const fullPath = join(root, relPath)
  let claims = 0
  let out = text.replace(/\blist \d+ flagship app templates/g, () => {
    claims++
    return `list ${templates} flagship app templates`
  })
  // Order-tolerant: catches "150 flagship", "150+ flagship", and any earlier
  // run's mangling of either.
  out = out.replace(/\b\d+\s*\+?\s*flagship/g, () => {
    claims++
    return `${templates}+ flagship`
  })
  out = out.replace(/\b\d[\d,]*\+ composable/g, () => {
    claims++
    return `${packages.toLocaleString('en-US')}+ composable`
  })
  if (out !== text && relPath.endsWith('.md')) {
    const config = (await prettier.resolveConfig(fullPath)) ?? {}
    out = await prettier.format(out, { ...config, filepath: fullPath })
  }
  if (out === text) {
    if (check) console.log(`inject-fleet-counts: ${relPath} current`)
    return false
  }
  if (check) {
    console.error(
      `inject-fleet-counts: ${relPath} holds stale count claim(s) — run npm run sync:fleet-counts`,
    )
    process.exitCode = 1
    return true
  }
  writeFileSync(fullPath, out)
  console.log(`inject-fleet-counts: ${relPath} — ${claims} claim site(s) refreshed`)
  return true
}

let changed = false
for (const relPath of ['README.md', 'docs/LISTINGS.md', 'docs/FROM-VIBECODING.md']) {
  const fullPath = join(root, relPath)
  if (existsSync(fullPath)) {
    changed = (await syncClaims(readFileSync(fullPath, 'utf8'), relPath)) || changed
  }
}
if (!check && !changed) console.log('inject-fleet-counts: all claims already current')
