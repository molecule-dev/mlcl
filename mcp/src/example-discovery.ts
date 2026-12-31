/**
 * Standalone example-slice discovery for `molecule-mcp` (`search_packages` and `scaffold_project`).
 *
 * Reads existing example metadata (`templates/.agents/skills/examples/<category>/<name>/README.md`
 * plus actual `@molecule/*` imports in each slice's working code files) from the resolved `mlcl`
 * package root, ranks against explicit capability intent and/or selected packages, verifies
 * offered packages and available subpaths, and returns at most ONE compact recommendation with
 * its matched composite/feature import and exact `find_example` invocation.
 *
 * Keeps `mcp/` standalone (no imports outside `mcp/src/` and Node built-ins).
 *
 * @module
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'

import {
  inspectInstalledPackageSubpaths,
  resolveLocalOverlayPackageDoc,
} from './package-contract-resolver.js'
import { isOfferedPackage } from './package-search.js'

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

function joinVerbPhrases(text: string): string {
  return text
    .replace(/\blog[ -]in\b/g, 'login')
    .replace(/\bsign[ -]in\b/g, 'signin')
    .replace(/\bsign[ -]up\b/g, 'signup')
}

function stem(tok: string): string {
  return tok.length > 3 ? tok.replace(/([^s])s$/, '$1') : tok
}

function hasWord(text: string, tok: string): boolean {
  const esc = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${esc}(s|es)?(?=$|[^a-z0-9])`).test(text)
}

function phraseInText(haystack: string, phrase: string): boolean {
  const clean = phrase.trim()
  if (!clean) return false
  const esc = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  return new RegExp(`(^|[^a-z0-9])${esc}(?=$|[^a-z0-9])`).test(haystack)
}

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

function basePackageOf(specifier: string): string {
  const trimmed = specifier.trim()
  if (!trimmed.startsWith('@')) return trimmed.split('/')[0] ?? trimmed
  const parts = trimmed.split('/')
  return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : trimmed
}

function isSubpathSpecifier(specifier: string): boolean {
  return specifier.startsWith('@') ? specifier.split('/').length > 2 : specifier.includes('/')
}

function parseFrontmatter(md: string): {
  name?: string
  intent: string
  keywords: string[]
  planPhrases: string[]
} {
  const block = md.match(/^---\s*\n([\s\S]*?)\n---/)
  if (!block) return { intent: '', keywords: [], planPhrases: [] }
  const fm = block[1]!
  const name = fm.match(/^name:\s*(.+)$/m)?.[1]?.trim()
  const blockIntent = fm.match(/^intent:\s*\|?\s*\n((?:[ \t]+.*\n?)+)/m)
  let intent: string
  if (blockIntent) {
    intent = blockIntent[1]!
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

function extractImportsFromDir(sliceDir: string): {
  packages: string[]
  compositeImports: string[]
} {
  const pkgs = new Set<string>()
  const composites = new Set<string>()
  const walk = (cur: string): void => {
    for (const entry of readdirSync(cur, { withFileTypes: true })) {
      const abs = join(cur, entry.name)
      if (entry.isDirectory()) {
        walk(abs)
        continue
      }
      if (!entry.isFile() || !/\.(?:ts|tsx|js|mjs|cjs|jsx)$/.test(entry.name)) continue
      try {
        if (statSync(abs).size > 131_072) continue
        const clean = readFileSync(abs, 'utf8')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/^\s*\/\/.*$/gm, '')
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
      } catch (_error) {
        // Ignore unreadable slice file.
      }
    }
  }
  try {
    walk(sliceDir)
  } catch (_error) {
    // Non-fatal.
  }
  return { packages: [...pkgs].sort(), compositeImports: [...composites].sort() }
}

const sliceCache = new Map<string, McpExampleSlice[]>()

/** Resolve the `templates/.agents/skills/examples` directory next to `registryFile` or `mlcl`. */
export function resolveExamplesRoot(
  registryFile?: string,
  templatesDir?: string,
): string | undefined {
  const candidates = [
    templatesDir ? join(templatesDir, '.agents', 'skills', 'examples') : undefined,
    templatesDir && existsSync(join(templatesDir, 'auth')) ? templatesDir : undefined,
    registryFile
      ? join(dirname(registryFile), 'templates', '.agents', 'skills', 'examples')
      : undefined,
    join(import.meta.dirname, '..', '..', 'templates', '.agents', 'skills', 'examples'),
  ].filter((p): p is string => Boolean(p))
  return candidates.find((p) => existsSync(p))
}

/** Load and cache example slice metadata from an examples directory. */
export function loadMcpExampleSlices(examplesRoot: string): McpExampleSlice[] {
  const cached = sliceCache.get(examplesRoot)
  if (cached) return cached
  const entries: McpExampleSlice[] = []
  try {
    for (const category of readdirSync(examplesRoot, { withFileTypes: true })) {
      if (!category.isDirectory()) continue
      for (const feature of readdirSync(join(examplesRoot, category.name), {
        withFileTypes: true,
      })) {
        if (!feature.isDirectory()) continue
        const sliceDir = join(examplesRoot, category.name, feature.name)
        const readmePath = join(sliceDir, 'README.md')
        if (!existsSync(readmePath)) continue
        const fm = parseFrontmatter(readFileSync(readmePath, 'utf8'))
        const { packages, compositeImports } = extractImportsFromDir(sliceDir)
        const rel = relative(examplesRoot, sliceDir).split(sep).join('/')
        entries.push({
          category: category.name,
          feature: feature.name,
          path: `.agents/skills/examples/${rel}`,
          name: fm.name ?? feature.name,
          intent: fm.intent,
          keywords: fm.keywords,
          planPhrases: fm.planPhrases,
          packages,
          compositeImports,
        })
      }
    }
  } catch (_error) {
    return []
  }
  entries.sort((a, b) => a.path.localeCompare(b.path))
  sliceCache.set(examplesRoot, entries)
  return entries
}

function rankByIntent(
  examples: readonly McpExampleSlice[],
  query: string,
  limit: number,
): Array<{ entry: McpExampleSlice; score: number }> {
  if (examples.length === 0 || !query.trim()) return []
  const queryJoined = joinVerbPhrases(query.toLowerCase())
  const tokens = queryJoined
    .replace(/[^\da-z\s/-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t))
  if (tokens.length === 0) return []
  const queryStems = new Set(tokens.map(stem))
  const isPlanStep = tokens.length > 3

  const scored = examples.map((e) => {
    const identity = joinVerbPhrases(
      [e.name, e.feature, e.category, ...e.keywords].join(' ').toLowerCase(),
    )
    const intentText = joinVerbPhrases(e.intent.toLowerCase())
    let score = 0
    let identityHits = 0
    let phraseHit = false
    for (const tok of tokens) {
      if (hasWord(identity, tok)) {
        score += 1
        identityHits += 1
      } else if (hasWord(intentText, tok)) score += 1
    }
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
    const nameTokens = conceptTokens(`${e.name} ${e.feature}`)
    const named = nameTokens.filter((t) => queryStems.has(t)).length
    const nameCovered = named > 0 && named * 2 > nameTokens.length
    const keywordStems = new Set(
      e.keywords.filter((kw) => !/\s/.test(kw.trim())).map((kw) => stem(kw.toLowerCase())),
    )
    const keywordConcepts = [...keywordStems].filter((k) => queryStems.has(k)).length
    const grounded = isPlanStep
      ? phraseHit || nameCovered || keywordConcepts >= 2
      : identityHits >= 1
    return { e, score, grounded }
  })

  return scored
    .filter((s) => s.score >= 2 && s.grounded)
    .sort((a, b) => b.score - a.score || a.e.path.localeCompare(b.e.path))
    .slice(0, limit)
    .map((s) => ({ entry: s.e, score: s.score }))
}

function hasDistinctiveIntentSignal(entry: McpExampleSlice, intent: string): boolean {
  const queryJoined = joinVerbPhrases(intent.toLowerCase())
  const queryTokens = queryJoined
    .replace(/[^\da-z\s/-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t))
  const distinctiveQueryStems = new Set(
    queryTokens.map(stem).filter((tok) => !GENERIC_FRAMING_TOKENS.has(tok)),
  )
  if (distinctiveQueryStems.size === 0) return false
  for (const phrase of entry.planPhrases) {
    if (phraseInText(queryJoined, joinVerbPhrases(phrase.toLowerCase()))) return true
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

/**
 * Verify that a composite subpath import (`@molecule/<short>/<subpath>`) is not broken when
 * the package is installed locally or present in an active local dev overlay.
 */
function verifySubpathAvailable(importPath: string, projectDir?: string): boolean {
  if (!isSubpathSpecifier(importPath)) return true
  const basePkg = basePackageOf(importPath)
  const short = basePkg.replace(/^@molecule\//, '')
  const sub = `./${importPath.slice(basePkg.length + 1)}`
  if (projectDir) {
    const installed = inspectInstalledPackageSubpaths(short, projectDir)
    if (installed) {
      return installed.subpathStatus(sub) === 'found'
    }
  }
  const overlay = resolveLocalOverlayPackageDoc(short, sub)
  if (overlay) {
    return overlay.subpathStatus === 'found'
  }
  return true
}

/**
 * Find at most ONE unambiguous working example slice matching an explicit capability intent
 * and/or selected `@molecule/*` packages, with its verified composite or feature import and
 * exact `find_example` invocation. Never surfaces hidden templates/packages or missing subpaths.
 */
export function findMatchedExampleSlice(options: {
  intent?: string
  packages?: readonly string[]
  registryFile?: string
  templatesDir?: string
  projectDir?: string
  catalog?: Record<string, { stack?: string; replacedBy?: string; selection?: string }>
  slices?: readonly McpExampleSlice[]
  isAvailableSubpath?: (importPath: string) => boolean
}): MatchedExampleSlice | undefined {
  const examples =
    options.slices ??
    (() => {
      const root = resolveExamplesRoot(options.registryFile, options.templatesDir)
      return root ? loadMcpExampleSlices(root) : []
    })()
  if (examples.length === 0) return undefined

  const cleanIntent = options.intent?.trim() ?? ''
  const rawSpecs = (options.packages ?? []).map((p) => p.trim()).filter(Boolean)
  const selectedSpecifiers = new Set(rawSpecs)
  const selectedBasePkgs = new Set(rawSpecs.map(basePackageOf))
  const selectedDistinctivePkgs = new Set(
    [...selectedBasePkgs].filter((pkg) => !GENERIC_BASE_PACKAGES.has(pkg)),
  )
  const selectedSubpaths = new Set(rawSpecs.filter(isSubpathSpecifier))

  if (!cleanIntent && selectedDistinctivePkgs.size === 0 && selectedSubpaths.size === 0) {
    return undefined
  }

  const isAllowedPackage = (pkgName: string): boolean => {
    const entry = options.catalog?.[pkgName]
    return entry ? isOfferedPackage(entry) : true
  }
  const isAvailableSubpath = (importPath: string): boolean =>
    options.isAvailableSubpath
      ? options.isAvailableSubpath(importPath)
      : verifySubpathAvailable(importPath, options.projectDir)

  const intentRanked = cleanIntent ? rankByIntent(examples, cleanIntent, 10) : []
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

  const candidates: Array<{
    entry: McpExampleSlice
    score: number
    matchedImport?: string
    matchedCount: number
  }> = []

  for (const entry of examples) {
    const slicePkgs = entry.packages.filter(isAllowedPackage)
    if (entry.packages.length > 0 && slicePkgs.length === 0) continue

    const sliceDistinctive = slicePkgs.filter((pkg) => !GENERIC_BASE_PACKAGES.has(pkg))
    const matchedDistinctive = sliceDistinctive.filter((pkg) => selectedDistinctivePkgs.has(pkg))
    const matchedComposites = entry.compositeImports.filter(
      (imp) =>
        selectedSubpaths.has(imp) &&
        isAllowedPackage(basePackageOf(imp)) &&
        isAvailableSubpath(imp),
    )
    const intentIdx = intentRankIndex.get(entry.path)
    const intentMatched = intentIdx !== undefined
    const strongPkgMatch =
      matchedComposites.length > 0 ||
      matchedDistinctive.length >= 2 ||
      (matchedDistinctive.length === 1 && sliceDistinctive.length === 1)

    if (!intentMatched && !strongPkgMatch) continue

    let score = 0
    if (intentMatched) score += Math.max(4, 14 - intentIdx! * 2)
    score += matchedComposites.length * 10
    score += matchedDistinctive.length * 5
    if (sliceDistinctive.length > 0 && matchedDistinctive.length > 0) {
      score += Math.round((matchedDistinctive.length / sliceDistinctive.length) * 4)
    }

    const validComposites = entry.compositeImports.filter(
      (imp) => isAllowedPackage(basePackageOf(imp)) && isAvailableSubpath(imp),
    )
    let matchedImport: string | undefined
    if (validComposites.length > 0) {
      const explicitSelected = validComposites.find((imp) => selectedSpecifiers.has(imp))
      const asksForTesting = /\b(?:test|testing|e2e|playwright|assertion|assertions)\b/i.test(
        cleanIntent,
      )
      const runtimeComposite = validComposites.find((imp) => !/\/testing(?:\/|$)/.test(imp))
      matchedImport =
        explicitSelected ??
        (!asksForTesting && runtimeComposite ? runtimeComposite : validComposites[0])
    } else if (sliceDistinctive.length > 0) {
      matchedImport =
        sliceDistinctive.find((pkg) => selectedBasePkgs.has(pkg)) ?? sliceDistinctive[0]
    }

    candidates.push({
      entry,
      score,
      ...(matchedImport ? { matchedImport } : {}),
      matchedCount: new Set([...matchedComposites, ...matchedDistinctive]).size,
    })
  }

  if (candidates.length === 0) return undefined
  candidates.sort(
    (a, b) =>
      b.score - a.score ||
      b.matchedCount - a.matchedCount ||
      a.entry.path.localeCompare(b.entry.path),
  )
  const top = candidates[0]!
  const runnerUp = candidates[1]
  if (runnerUp && runnerUp.score === top.score && runnerUp.matchedCount === top.matchedCount) {
    return undefined
  }
  const slug = `${top.entry.category}/${top.entry.feature}`
  return {
    slice: slug,
    ...(top.matchedImport ? { import: top.matchedImport } : {}),
    call: `find_example({ slice: ${JSON.stringify(slug)} })`,
  }
}
