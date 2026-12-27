/**
 * Fast, general static quality checks run alongside `mlcl check` lint steps.
 *
 * Catches concrete defect classes that TypeScript and ESLint alone allow:
 * - Hardcoded Tailwind palette / hex colors in ClassMap apps (breaks dark mode)
 * - Loose HTTP status assertions (`res.ok === false`, `>= 400`, `[403, 404]`) that pass on 500s
 * - Flaky `setTimeout` sleep loops or `any`/`eslint-disable` in tests
 * - Static query `principal` strings that leak cached data across accounts
 * - Invalid nested `<Link><Button>` or `<Button onClick={navigate}>` patterns
 * - `aria-label` on roleless `<div>`/`<li>`, missing `*` 404 route, >150-line parallel CSS
 * - Seed `INSERT INTO` rows inside schema migrations
 * - Module-global `indexReady` / `resetSearchIndexCache` latches (`@molecule/api-search-sqlite`
 *   already memoizes `createIndex()` per active DB pool and auto-resets on pool swap)
 *
 * @module
 */

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { basename, dirname, join, relative, resolve } from 'node:path'

import { CLI_COMMAND } from '#cli-command'

import { findUnbondedCores } from './capability-map.js'
import { getRawRegistry } from './registry.js'
import { findUnusedMoleculePackages } from './remove-package.js'

const IGNORED_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  '.svelte-kit',
  '.vite',
  '.next',
  '.astro',
  '.nuxt',
  '.output',
  'coverage',
  '.git',
])
const NODE_BUILTINS = new Set(builtinModules)

/** Extract npm package name from a module specifier, or null for relative/builtin/virtual paths. */
function barePackageName(specifier: string): string | null {
  if (!specifier || specifier.startsWith('.') || specifier.startsWith('/')) return null
  if (
    specifier.startsWith('node:') ||
    specifier.startsWith('#') ||
    specifier.startsWith('$') ||
    specifier.startsWith('~') ||
    specifier.startsWith('@/')
  ) {
    return null
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(specifier)) return null
  const parts = specifier.split('/')
  const name = specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
  if (!name || NODE_BUILTINS.has(name)) return null
  return name
}

/**
 * Resolve git-changed file paths under `dir`, or `null` when not in a git repo or
 * when the full directory should be scanned.
 *
 * When a repo has an uncommitted staged baseline (`git init && git add .`) plus
 * newer working-tree edits, scopes to the working-tree edits so untouched baseline
 * files are not re-flagged.
 */
function gitScopedFiles(dir: string): Set<string> | null {
  try {
    const top = execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    if (!top) return null
    let hasHead = false
    try {
      execFileSync('git', ['rev-parse', '--verify', 'HEAD'], {
        cwd: dir,
        stdio: ['ignore', 'ignore', 'ignore'],
      })
      hasHead = true
    } catch (_error) {
      hasHead = false
    }
    if (hasHead) {
      // When the repo carries a scaffold/agent baseline commit, scope strictly to
      // files changed or added since that baseline (including committed edits) so
      // untouched flagship templates return an empty scope instead of scanning the
      // whole pre-existing app.
      let scaffoldBase: string | null = null
      try {
        const log = execFileSync('git', ['log', '--format=%H\t%s', '-n', '50'], {
          cwd: top,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        })
        for (const line of log.split('\n')) {
          const tab = line.indexOf('\t')
          if (tab === -1) continue
          const sha = line.slice(0, tab).trim()
          const subj = line.slice(tab + 1).trim()
          if (/^(?:Initial scaffold|chore:\s*(?:workspace )?agent configuration)\b/i.test(subj)) {
            scaffoldBase = sha
            break
          }
        }
      } catch (_error) {
        scaffoldBase = null
      }
      if (scaffoldBase) {
        const changedSinceBase = new Set<string>()
        const diffRaw = execFileSync('git', ['diff', '--name-only', '-z', scaffoldBase], {
          cwd: top,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        })
        for (const relPath of diffRaw.split('\0').filter(Boolean)) {
          changedSinceBase.add(resolve(top, relPath))
        }
        const untrackedRaw = execFileSync(
          'git',
          ['ls-files', '--others', '--exclude-standard', '-z'],
          {
            cwd: top,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
          },
        )
        for (const relPath of untrackedRaw.split('\0').filter(Boolean)) {
          changedSinceBase.add(resolve(top, relPath))
        }
        return changedSinceBase
      }
    }
    const raw = execFileSync(
      'git',
      ['status', '--porcelain', '--untracked-files=all', '-z', '--', '.'],
      {
        cwd: dir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      },
    )
    if (!raw) return null
    const entries = raw.split('\0').filter(Boolean)
    const allChanged = new Set<string>()
    const worktreeChanged = new Set<string>()
    let hasStagedOnly = false
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i]
      const x = entry[0]
      const y = entry[1]
      const relPath = entry.slice(3)
      if (x === 'R' || x === 'C' || y === 'R' || y === 'C') i++
      const abs = resolve(top, relPath)
      allChanged.add(abs)
      if (y !== ' ') worktreeChanged.add(abs)
      else if (x !== ' ' && x !== '?') hasStagedOnly = true
    }
    if (!hasHead && hasStagedOnly && worktreeChanged.size > 0) return worktreeChanged
    return allChanged
  } catch (_error) {
    return null
  }
}

/** Recursively list files under `dir` matching `predicate`. */
function walkFiles(dir: string, predicate: (rel: string, name: string) => boolean): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  const visit = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) visit(join(current, entry.name))
      } else if (entry.isFile()) {
        const full = join(current, entry.name)
        const rel = relative(dir, full).replace(/\\/g, '/')
        if (predicate(rel, entry.name)) out.push(full)
      }
    }
  }
  visit(dir)
  return out.sort()
}

/** Return 1-based line number of character offset `index` inside `source`. */
function lineAt(source: string, index: number): number {
  let line = 1
  for (let i = 0; i < index && i < source.length; i++) {
    if (source.charCodeAt(i) === 10) line++
  }
  return line
}

/** Read dependency sets from `<dir>/package.json`, or empty sets if absent/invalid. */
function readPackageManifest(dir: string): {
  all: Set<string>
  runtime: Set<string>
  hasManifest: boolean
  isStatic: boolean
} {
  const manifestPath = join(dir, 'package.json')
  if (!existsSync(manifestPath))
    return { all: new Set(), runtime: new Set(), hasManifest: false, isStatic: false }
  try {
    const raw = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
      peerDependencies?: Record<string, string>
      optionalDependencies?: Record<string, string>
      molecule?: { projectType?: string }
    }
    const runtime = new Set([
      ...Object.keys(raw.dependencies ?? {}),
      ...Object.keys(raw.peerDependencies ?? {}),
      ...Object.keys(raw.optionalDependencies ?? {}),
    ])
    const all = new Set([...runtime, ...Object.keys(raw.devDependencies ?? {})])
    return { all, runtime, hasManifest: true, isStatic: raw.molecule?.projectType === 'static' }
  } catch (_error) {
    return { all: new Set(), runtime: new Set(), hasManifest: false, isStatic: false }
  }
}

/** Strip single-line and block comments while preserving string literals and line numbers. */
function stripCommentsPreservingLines(source: string): string {
  return source.replace(
    /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g,
    (match) => (match.startsWith('/') ? match.replace(/[^\n]/g, ' ') : match),
  )
}

const TEST_FILE_RE = /\.(?:test|spec)\.[cm]?[jt]sx?$/
const TEST_HELPER_DIR_RE = /(?:^|\/)(?:__tests__|tests|test-utils)\//
const STATIC_CONTENT_FILE_RE = /^(?:lib\/)?(?:content|markdown|posts|articles)(?:[./_-]|$)/i
const PRERENDERED_STATIC_HTML_RE =
  /^(?:(post|block|piece|section|article|page)\??\.html|renderedHtml|sanitizedHtml|markdownHtml)$/

function hasUnsafeMarkdownSanitize(src: string): boolean {
  return /\bsanitize\s*:\s*false\b/.test(src)
}

function usesSafeMarkdownBond(src: string): boolean {
  return (
    /@molecule\/app-markdown(?:-marked)?\b/.test(src) &&
    /(?:\b(?:render|parseMarkdownBlocks|sanitize)\s*\(|\bsanitize\s*:\s*true\b)/.test(src) &&
    !hasUnsafeMarkdownSanitize(src)
  )
}

function findMatchingDelimiter(
  src: string,
  openIdx: number,
  openCh: string,
  closeCh: string,
): number {
  let depth = 0
  let quote: string | null = null
  const tmplExprBraceDepth: number[] = []
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i]
    if (quote === "'" || quote === '"') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (quote === '`') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === '`') {
        quote = null
        continue
      }
      if (ch === '$' && src[i + 1] === '{') {
        tmplExprBraceDepth.push(1)
        quote = null
        i++
        continue
      }
      continue
    }
    if (tmplExprBraceDepth.length > 0) {
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
        continue
      }
      if (ch === '{') {
        tmplExprBraceDepth[tmplExprBraceDepth.length - 1]++
        continue
      }
      if (ch === '}') {
        tmplExprBraceDepth[tmplExprBraceDepth.length - 1]--
        if (tmplExprBraceDepth[tmplExprBraceDepth.length - 1] === 0) {
          tmplExprBraceDepth.pop()
          quote = '`'
        }
        continue
      }
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === openCh) depth++
    else if (ch === closeCh) {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

function stripOuterParens(raw: string): string {
  let s = raw.trim()
  while (s.startsWith('(') && findMatchingDelimiter(s, 0, '(', ')') === s.length - 1) {
    s = s.slice(1, -1).trim()
  }
  return s
}

function normalizeHtmlExpr(raw: string): string {
  let s = stripOuterParens(raw)
  const strippedFallback = s.replace(/\s*(?:\?\?|\|\|)\s*(?:''|""|``)\s*$/, '').trim()
  if (strippedFallback !== s) s = stripOuterParens(strippedFallback)
  return s
}

function hasTopLevelConcatOrTemplateInterp(raw: string): boolean {
  const s = stripOuterParens(raw)
  if (!s) return false
  if (/^String\s*\(/.test(s)) return true
  let depth = 0
  let quote: string | null = null
  const tmplExprBraceDepth: number[] = []
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (quote === "'" || quote === '"') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (quote === '`') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === '`') {
        quote = null
        continue
      }
      if (ch === '$' && s[i + 1] === '{') {
        if (depth === 0) return true
        tmplExprBraceDepth.push(1)
        quote = null
        i++
        continue
      }
      continue
    }
    if (tmplExprBraceDepth.length > 0) {
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
        continue
      }
      if (ch === '{') {
        tmplExprBraceDepth[tmplExprBraceDepth.length - 1]++
        continue
      }
      if (ch === '}') {
        tmplExprBraceDepth[tmplExprBraceDepth.length - 1]--
        if (tmplExprBraceDepth[tmplExprBraceDepth.length - 1] === 0) {
          tmplExprBraceDepth.pop()
          quote = '`'
        }
        continue
      }
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1)
    else if (depth === 0 && ch === '+') return true
  }
  return false
}

function extractMarkdownBindings(stripped: string): Set<string> {
  const bindings = new Set<string>()
  const importRe =
    /\bimport\s+([\s\S]{1,240}?)\s+from\s+['"]@molecule\/app-markdown(?:-marked)?['"]/g
  let m: RegExpExecArray | null
  while ((m = importRe.exec(stripped)) !== null) {
    const clause = m[1].trim()
    const braceMatch = /\{([^}]*)\}/.exec(clause)
    if (braceMatch) {
      for (const part of braceMatch[1].split(',')) {
        const cleaned = part.replace(/^\s*type\s+/, '').trim()
        if (!cleaned) continue
        const asMatch = /^[A-Za-z_$][\w$]*\s+as\s+([A-Za-z_$][\w$]*)$/.exec(cleaned)
        if (asMatch) bindings.add(asMatch[1])
        else if (/^[A-Za-z_$][\w$]*$/.test(cleaned)) bindings.add(cleaned)
      }
    }
    const nsMatch = /\*\s+as\s+([A-Za-z_$][\w$]*)/.exec(clause)
    if (nsMatch) bindings.add(nsMatch[1])
    const defMatch = /^([A-Za-z_$][\w$]*)(?:\s*,|\s*$)/.exec(clause)
    if (defMatch && defMatch[1] !== 'type') bindings.add(defMatch[1])
  }
  return bindings
}

interface SafeHtmlCheckContext {
  hasDomPurifyDep: boolean
  hasMarkdownDep: boolean
  importsMarkdownPkg: boolean
  markdownBindings: Set<string>
}

type SafeExprKind = 'string' | 'markdown' | 'blocks' | 'htmlObj'

function isDirectSafeHtmlCall(rawExpr: string, ctx: SafeHtmlCheckContext): SafeExprKind | null {
  const expr = normalizeHtmlExpr(rawExpr)
  if (!expr || hasTopLevelConcatOrTemplateInterp(expr) || hasUnsafeMarkdownSanitize(expr)) {
    return null
  }
  const matchCall = (prefixRe: RegExp): { suffix: string; groups: RegExpExecArray } | null => {
    const m = prefixRe.exec(expr)
    if (!m) return null
    const openParen = m[0].length - 1
    const closeParen = findMatchingDelimiter(expr, openParen, '(', ')')
    if (closeParen === -1) return null
    return { suffix: expr.slice(closeParen + 1).trim(), groups: m }
  }
  if (ctx.hasDomPurifyDep) {
    const dp = matchCall(/^(?:DOMPurify|dompurify)\s*\.\s*sanitize\s*\(/)
    if (dp && dp.suffix === '') return 'string'
  }
  const sh = matchCall(/^sanitizeHtml\s*\(/)
  if (sh && sh.suffix === '') return 'string'

  const pmb = matchCall(/^parseMarkdownBlocks\s*\(/)
  if (pmb) {
    if (pmb.suffix === '') return 'blocks'
    if (/^(?:\?\.\[[^\]]+\]|\[[^\]]+\])?\??\.html$/.test(pmb.suffix)) return 'string'
  }
  const rm = matchCall(/^renderMarkdown\s*\(/)
  if (rm) {
    if (rm.suffix === '') return 'markdown'
    if (/^\??\.html$/.test(rm.suffix)) return 'string'
  }
  if (ctx.hasMarkdownDep || ctx.importsMarkdownPkg) {
    const reqProv = matchCall(/^(?:requireProvider|getProvider)\s*\(\s*\)\s*\.\s*render\s*\(/)
    if (reqProv) {
      if (reqProv.suffix === '') return 'markdown'
      if (/^\??\.html$/.test(reqProv.suffix)) return 'string'
    }
    const objRender = matchCall(/^([A-Za-z_$][\w$]*)\s*\.\s*render\s*\(/)
    if (objRender) {
      const ident = objRender.groups[1]
      if (
        ctx.markdownBindings.has(ident) ||
        /^(?:markdown|md|markdownProvider|mdProvider|markdownRenderer)$/i.test(ident)
      ) {
        if (objRender.suffix === '') return 'markdown'
        if (/^\??\.html$/.test(objRender.suffix)) return 'string'
      }
    }
    if (ctx.markdownBindings.has('render')) {
      const bareRender = matchCall(/^render\s*\(/)
      if (bareRender) {
        if (bareRender.suffix === '') return 'markdown'
        if (/^\??\.html$/.test(bareRender.suffix)) return 'string'
      }
    }
  }
  return null
}

function readExpressionEnd(src: string, startIdx: number): number {
  let depth = 0
  let quote: string | null = null
  const tmplExprBraceDepth: number[] = []
  for (let i = startIdx; i < src.length; i++) {
    const ch = src[i]
    if (quote === "'" || quote === '"') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (quote === '`') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === '`') {
        quote = null
        continue
      }
      if (ch === '$' && src[i + 1] === '{') {
        tmplExprBraceDepth.push(1)
        quote = null
        i++
        continue
      }
      continue
    }
    if (tmplExprBraceDepth.length > 0) {
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
        continue
      }
      if (ch === '{') {
        tmplExprBraceDepth[tmplExprBraceDepth.length - 1]++
        continue
      }
      if (ch === '}') {
        tmplExprBraceDepth[tmplExprBraceDepth.length - 1]--
        if (tmplExprBraceDepth[tmplExprBraceDepth.length - 1] === 0) {
          tmplExprBraceDepth.pop()
          quote = '`'
        }
        continue
      }
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') {
      depth++
      continue
    }
    if (ch === ')' || ch === ']' || ch === '}') {
      if (depth === 0) return i
      depth--
      continue
    }
    if (depth === 0) {
      if (ch === ';' || ch === ',') return i
      if (ch === '\n') {
        const beforeNl = src.slice(startIdx, i).trimEnd()
        const rest = src.slice(i + 1).trimStart()
        const continuesBefore = /(?:[+\-?:,=]|&&|\|\||\?\?|=>|\?\.|\.)\s*$/.test(beforeNl)
        const continuesAfter = /^(?:\.(?!\.\.)|\?\.|[?:+)]|&&|\|\||\?\?)/.test(rest)
        if (!continuesBefore && !continuesAfter) return i
      }
    }
  }
  return src.length
}

function splitTopLevelFirstArg(argsText: string): string {
  let depth = 0
  let quote: string | null = null
  for (let i = 0; i < argsText.length; i++) {
    const ch = argsText[i]
    if (quote) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1)
    else if (depth === 0 && ch === ',') return argsText.slice(0, i).trim()
  }
  return argsText.trim()
}

function splitTopLevelTernary(expr: string): [string, string] | null {
  let depth = 0
  let quote: string | null = null
  let qIdx = -1
  let nestedTernary = 0
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]
    if (quote) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1)
    else if (depth === 0) {
      if (ch === '?' && expr[i + 1] !== '?' && expr[i + 1] !== '.') {
        if (qIdx === -1) qIdx = i
        else nestedTernary++
      } else if (ch === ':' && qIdx !== -1) {
        if (nestedTernary === 0) {
          return [expr.slice(qIdx + 1, i).trim(), expr.slice(i + 1).trim()]
        }
        nestedTernary--
      }
    }
  }
  return null
}

function isNeutralEmptyLiteral(raw: string): boolean {
  const s = stripOuterParens(raw)
  return s === "''" || s === '""' || s === '``' || s === 'null' || s === 'undefined'
}

function classifySafeExpr(
  rawExpr: string,
  ctx: SafeHtmlCheckContext,
  safeVars: ReadonlySet<string>,
  safeRenderObjects: ReadonlySet<string>,
  safeBlockArrays: ReadonlySet<string>,
  depthLimit = 0,
): SafeExprKind | null {
  if (depthLimit > 4) return null
  const expr = normalizeHtmlExpr(rawExpr)
  if (!expr || hasTopLevelConcatOrTemplateInterp(expr) || hasUnsafeMarkdownSanitize(expr)) {
    return null
  }
  const direct = isDirectSafeHtmlCall(expr, ctx)
  if (direct) return direct

  if (expr.startsWith('{') && expr.endsWith('}')) {
    const innerObj = expr.slice(1, -1).trim()
    const htmlProp = /^__html\s*:\s*([\s\S]+?)(?:,\s*)?$/.exec(innerObj)
    if (htmlProp) {
      const innerKind = classifySafeExpr(
        htmlProp[1],
        ctx,
        safeVars,
        safeRenderObjects,
        safeBlockArrays,
        depthLimit + 1,
      )
      if (innerKind === 'string' || innerKind === 'markdown') return 'htmlObj'
    }
    return null
  }

  const memoMatch = /^(?:React\s*\.\s*)?useMemo\s*\(/.exec(expr)
  if (memoMatch) {
    const openParen = memoMatch[0].length - 1
    const closeParen = findMatchingDelimiter(expr, openParen, '(', ')')
    if (closeParen === expr.length - 1) {
      const cb = splitTopLevelFirstArg(expr.slice(openParen + 1, closeParen))
      const arrowHead = /^(?:\(\s*\)\s*=>|function\s*\(\s*\))\s*/.exec(cb)
      if (arrowHead) {
        const body = cb.slice(arrowHead[0].length).trim()
        if (body.startsWith('{') && findMatchingDelimiter(body, 0, '{', '}') === body.length - 1) {
          const stmts = body.slice(1, -1)
          const retRe = /\breturn\b/g
          let rm: RegExpExecArray | null
          let foundSafe: SafeExprKind | null = null
          while ((rm = retRe.exec(stmts)) !== null) {
            const retStart = rm.index + rm[0].length
            const retEnd = readExpressionEnd(stmts, retStart)
            const retExpr = stmts.slice(retStart, retEnd).trim()
            if (!retExpr || isNeutralEmptyLiteral(retExpr)) continue
            const rk = classifySafeExpr(
              retExpr,
              ctx,
              safeVars,
              safeRenderObjects,
              safeBlockArrays,
              depthLimit + 1,
            )
            if (!rk) return null
            foundSafe = rk
          }
          return foundSafe
        }
        return classifySafeExpr(
          body,
          ctx,
          safeVars,
          safeRenderObjects,
          safeBlockArrays,
          depthLimit + 1,
        )
      }
    }
    return null
  }

  const ternary = splitTopLevelTernary(expr)
  if (ternary) {
    const [thenBranch, elseBranch] = ternary
    const thenNeutral = isNeutralEmptyLiteral(thenBranch)
    const elseNeutral = isNeutralEmptyLiteral(elseBranch)
    const thenKind = thenNeutral
      ? null
      : classifySafeExpr(
          thenBranch,
          ctx,
          safeVars,
          safeRenderObjects,
          safeBlockArrays,
          depthLimit + 1,
        )
    const elseKind = elseNeutral
      ? null
      : classifySafeExpr(
          elseBranch,
          ctx,
          safeVars,
          safeRenderObjects,
          safeBlockArrays,
          depthLimit + 1,
        )
    if ((thenNeutral || thenKind) && (elseNeutral || elseKind)) {
      return thenKind ?? elseKind
    }
    return null
  }

  if (/^[A-Za-z_$][\w$]*$/.test(expr)) {
    if (safeRenderObjects.has(expr)) return 'markdown'
    if (safeVars.has(expr)) return 'string'
    if (safeBlockArrays.has(expr)) return 'blocks'
    return null
  }
  const propHtml = /^([A-Za-z_$][\w$]*)\??\.html$/.exec(expr)
  if (propHtml && safeRenderObjects.has(propHtml[1])) return 'string'
  const indexedHtml = /^([A-Za-z_$][\w$]*)(?:\?\.\[[^\]]+\]|\[[^\]]+\])\??\.html$/.exec(expr)
  if (indexedHtml && safeBlockArrays.has(indexedHtml[1])) return 'string'
  return null
}

function collectSafeLocalHtmlBindings(
  stripped: string,
  ctx: SafeHtmlCheckContext,
): {
  safeVars: Set<string>
  safeRenderObjects: Set<string>
  safeBlockArrays: Set<string>
  safeHtmlObjs: Set<string>
  taintedVars: Set<string>
  spoofedStaticObjs: Set<string>
} {
  const safeVars = new Set<string>()
  const safeRenderObjects = new Set<string>()
  const safeBlockArrays = new Set<string>()
  const safeHtmlObjs = new Set<string>()
  const taintedVars = new Set<string>()
  const spoofedStaticObjs = new Set<string>()
  const mutableVars = new Set<string>()

  interface BindingDecl {
    kind: 'ident' | 'destructuredHtml'
    name: string
    rhs: string
    isMutable: boolean
  }
  const decls: BindingDecl[] = []

  const simpleDeclRe =
    /\b(const|let|var)\s+([A-Za-z_$][\w$]*)(?:\s*:\s*(?:[^=;\n]|=>)+)?\s*=(?![=>])/g
  let m: RegExpExecArray | null
  while ((m = simpleDeclRe.exec(stripped)) !== null) {
    const isMutable = m[1] !== 'const'
    const name = m[2]
    if (isMutable) mutableVars.add(name)
    const rhsStart = m.index + m[0].length
    const rhsEnd = readExpressionEnd(stripped, rhsStart)
    const rhs = stripped.slice(rhsStart, rhsEnd).trim()
    decls.push({ kind: 'ident', name, rhs, isMutable })
  }

  const destructDeclRe = /\b(const|let|var)\s*\{([^}]+)\}(?:\s*:\s*(?:[^=;\n]|=>)+)?\s*=(?![=>])/g
  while ((m = destructDeclRe.exec(stripped)) !== null) {
    const isMutable = m[1] !== 'const'
    const rhsStart = m.index + m[0].length
    const rhsEnd = readExpressionEnd(stripped, rhsStart)
    const rhs = stripped.slice(rhsStart, rhsEnd).trim()
    for (const part of m[2].split(',')) {
      const cleaned = part.trim()
      const aliasMatch = /^html(?:\s*:\s*([A-Za-z_$][\w$]*))?(?:\s*=.*)?$/.exec(cleaned)
      if (aliasMatch) {
        const localName = aliasMatch[1] ?? 'html'
        if (isMutable) mutableVars.add(localName)
        decls.push({ kind: 'destructuredHtml', name: localName, rhs, isMutable })
      }
    }
  }

  const reassignments: Array<{ name: string; rhs: string }> = []
  if (mutableVars.size > 0) {
    const assignRe = /(?<![.\w$])([A-Za-z_$][\w$]*)\s*=(?![=>])/g
    while ((m = assignRe.exec(stripped)) !== null) {
      const name = m[1]
      if (!mutableVars.has(name)) continue
      const before = stripped.slice(Math.max(0, m.index - 16), m.index)
      if (/\b(?:const|let|var)\s+$/.test(before)) continue
      const rhsStart = m.index + m[0].length
      const rhsEnd = readExpressionEnd(stripped, rhsStart)
      const rhs = stripped.slice(rhsStart, rhsEnd).trim()
      reassignments.push({ name, rhs })
    }
  }

  for (let pass = 0; pass < 2; pass++) {
    for (const d of decls) {
      if (taintedVars.has(d.name)) continue
      const kind = classifySafeExpr(d.rhs, ctx, safeVars, safeRenderObjects, safeBlockArrays)
      if (d.kind === 'destructuredHtml') {
        if (kind === 'markdown') safeVars.add(d.name)
      } else if (kind === 'string') {
        safeVars.add(d.name)
      } else if (kind === 'markdown') {
        safeVars.add(d.name)
        safeRenderObjects.add(d.name)
      } else if (kind === 'blocks') {
        safeBlockArrays.add(d.name)
      } else if (kind === 'htmlObj') {
        safeHtmlObjs.add(d.name)
      }
    }
    for (const r of reassignments) {
      if (taintedVars.has(r.name) || isNeutralEmptyLiteral(r.rhs)) continue
      const kind = classifySafeExpr(r.rhs, ctx, safeVars, safeRenderObjects, safeBlockArrays)
      if (kind === 'string') safeVars.add(r.name)
      else if (kind === 'markdown') {
        safeVars.add(r.name)
        safeRenderObjects.add(r.name)
      } else if (kind === 'blocks') safeBlockArrays.add(r.name)
      else if (kind === 'htmlObj') safeHtmlObjs.add(r.name)
    }
  }

  // Mark any variable with an unsafe declaration or reassignment as tainted so a
  // later unsafe value or shadowed static name cannot slip through.
  for (const d of decls) {
    if (d.isMutable && isNeutralEmptyLiteral(d.rhs)) continue
    const kind = classifySafeExpr(d.rhs, ctx, safeVars, safeRenderObjects, safeBlockArrays)
    const isSafeDecl = d.kind === 'destructuredHtml' ? kind === 'markdown' : kind !== null
    if (!isSafeDecl) {
      if (
        d.kind === 'ident' &&
        /^(?:post|block|piece|section|article|page)$/.test(d.name) &&
        d.rhs.startsWith('{') &&
        /\bhtml\s*:/.test(d.rhs)
      ) {
        spoofedStaticObjs.add(d.name)
      }
      taintedVars.add(d.name)
      safeVars.delete(d.name)
      safeRenderObjects.delete(d.name)
      safeBlockArrays.delete(d.name)
      safeHtmlObjs.delete(d.name)
    }
  }
  for (const r of reassignments) {
    if (isNeutralEmptyLiteral(r.rhs)) continue
    const kind = classifySafeExpr(r.rhs, ctx, safeVars, safeRenderObjects, safeBlockArrays)
    if (!kind) {
      taintedVars.add(r.name)
      safeVars.delete(r.name)
      safeRenderObjects.delete(r.name)
      safeBlockArrays.delete(r.name)
      safeHtmlObjs.delete(r.name)
    }
  }

  // Track `.map((block) => ...)` / `.forEach((block) => ...)` over parseMarkdownBlocks(...)
  const mapSources = [
    'parseMarkdownBlocks\\s*\\([^)]*\\)',
    ...[...safeBlockArrays].map((b) => `\\b${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
  ]
  const blockMapRe = new RegExp(
    `(?:${mapSources.join('|')})\\s*\\.(?:map|forEach)\\s*\\(\\s*\\(\\s*(?:([A-Za-z_$][\\w$]*)|\\{([^}]+)\\})`,
    'g',
  )
  while ((m = blockMapRe.exec(stripped)) !== null) {
    if (m[1] && !taintedVars.has(m[1])) {
      safeRenderObjects.add(m[1])
    } else if (m[2]) {
      for (const part of m[2].split(',')) {
        const aliasMatch = /^html(?:\s*:\s*([A-Za-z_$][\w$]*))?(?:\s*=.*)?$/.exec(part.trim())
        if (aliasMatch) {
          const localName = aliasMatch[1] ?? 'html'
          if (!taintedVars.has(localName)) safeVars.add(localName)
        }
      }
    }
  }

  return {
    safeVars,
    safeRenderObjects,
    safeBlockArrays,
    safeHtmlObjs,
    taintedVars,
    spoofedStaticObjs,
  }
}

function extractDangerouslySetInnerHtmlSinks(
  stripped: string,
): Array<{ index: number; expr: string; isObjectProp: boolean }> {
  const sinks: Array<{ index: number; expr: string; isObjectProp: boolean }> = []
  const re = /\bdangerouslySetInnerHTML\b/g
  let m: RegExpExecArray | null
  while ((m = re.exec(stripped)) !== null) {
    let pos = m.index + m[0].length
    while (pos < stripped.length && /\s/.test(stripped[pos])) pos++
    const sep = stripped[pos]
    if (sep !== '=' && sep !== ':') continue
    pos++
    while (pos < stripped.length && /\s/.test(stripped[pos])) pos++
    if (stripped[pos] !== '{') continue
    const closeIdx = findMatchingDelimiter(stripped, pos, '{', '}')
    if (closeIdx === -1) {
      sinks.push({ index: m.index, expr: '', isObjectProp: false })
      continue
    }
    const inner = stripped.slice(pos + 1, closeIdx).trim()
    if (sep === ':') {
      if (/^__html\s*:\s*string\s*;?$/.test(inner)) continue
      const htmlProp = /^__html\s*:\s*([\s\S]+?)(?:,\s*)?$/.exec(inner)
      sinks.push({
        index: m.index,
        expr: htmlProp ? htmlProp[1].trim() : inner,
        isObjectProp: !htmlProp,
      })
    } else if (inner.startsWith('{') && inner.endsWith('}')) {
      const objBody = inner.slice(1, -1).trim()
      const htmlProp = /^__html\s*:\s*([\s\S]+?)(?:,\s*)?$/.exec(objBody)
      sinks.push({
        index: m.index,
        expr: htmlProp ? htmlProp[1].trim() : objBody,
        isObjectProp: !htmlProp,
      })
    } else {
      sinks.push({ index: m.index, expr: inner, isObjectProp: true })
    }
  }
  return sinks
}

/**
 * Resolve which non-test helper files in `candidates` are transitively imported
 * by at least one actual test file in `seedTestFiles`. Ensures an unused helper
 * file (such as an unreferenced `test-utils/` helper) never satisfies test
 * coverage gates on its own.
 */
function collectImportedTestHelpers(
  seedTestFiles: ReadonlyArray<{ file: string; stripped: string }>,
  candidates: ReadonlyArray<{ file: string; stripped: string }>,
): Set<string> {
  const byNoExt = new Map<string, { file: string; stripped: string }>()
  for (const entry of candidates) {
    const abs = resolve(entry.file)
    byNoExt.set(abs.replace(/\.[cm]?[jt]sx?$/i, ''), entry)
  }
  const active = new Set<string>(seedTestFiles.map((e) => resolve(e.file)))
  const queue = [...seedTestFiles]
  const importSpecRe =
    /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)['"](\.[^'"\n]+)['"]/g
  while (queue.length > 0) {
    const current = queue.pop()!
    const dir = dirname(current.file)
    importSpecRe.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = importSpecRe.exec(current.stripped)) !== null) {
      const targetNoExt = resolve(dir, m[1]).replace(/\.[cm]?[jt]sx?$/i, '')
      const matched = byNoExt.get(targetNoExt) ?? byNoExt.get(join(targetNoExt, 'index'))
      if (matched) {
        const abs = resolve(matched.file)
        if (!active.has(abs)) {
          active.add(abs)
          queue.push(matched)
        }
      }
    }
  }
  return active
}

/**
 * Whether `theme.css` defines a real dark-mode selector or media query outside comments
 * (`[data-mol-mode='dark']`, `[data-theme="dark"]`, `.dark`, or `prefers-color-scheme: dark`),
 * ignoring comments, ordinary color tokens containing `dark`, and unrelated class names like `.dark-mode-toggle`.
 */
function hasDarkThemeSelector(css: string): boolean {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '')
  return /(?:\[data-(?:theme|mol-mode)\s*=\s*['"]?dark['"]?\]|(?:^|[,\s>~+]|(?<=html|:root|body))\.dark(?=(?:\s*[{,.:#[>~+]|\s+[a-zA-Z*]))|prefers-color-scheme\s*:\s*dark\b)/m.test(
    stripped,
  )
}

const LOOSE_STATUS_RE =
  /expect\([^)\n]*\.ok\)\s*\.toBe\(\s*false\s*\)|expect\([^)\n]*\.status\)\s*\.toBeGreaterThanOrEqual\(\s*40\d\s*\)|expect\([^)\n]*\.status\)\s*\.not\.toBe\(\s*200\s*\)|expect\(\s*\[\s*40\d(?:\s*,\s*40\d)+\s*\]\s*\)\s*\.toContain\(|expect\([^)\n]*\.status\s*(?:>=|!==|>|<)\s*\d+\s*\)/

const SLEEP_IN_TEST_RE = /new\s+Promise(?:\s*<[^>\n]+>)?\s*\([^\n]*\bsetTimeout\b/
const ANY_IN_CODE_RE = /(?::\s*any\b|\bas\s+any\b|\btype\s+\w+\s*=\s*any\b)/
const ESLINT_DISABLE_RE = /\beslint-disable\b/

const HARDCODED_LIGHT_NEUTRAL_RE =
  /(?:['"`][^'"`\n]*?)(\b(?:bg|text|border|ring|from|to|via)-(?:white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))\b|\b(?:bg|text|border)-\[#[0-9a-fA-F]{3,8}\])/

const STATIC_PRINCIPAL_RE =
  /\bprincipal\s*:\s*['"](?:editor|author|studio|private|owner|user|me|admin)['"]/

const NESTED_LINK_BUTTON_RE = /<Link\b[^>]*>(?:(?!<\/Link>)[\s\S]){0,200}<Button\b/
const BUTTON_NAVIGATE_RE = /<Button\b[^>]*onClick=\{[^}]*\bnavigate\s*\(/
const ROLELESS_DIV_ARIA_LABEL_RE = /<(?:div|li)\b(?![^>]*\brole=)[^>]*\baria-label=/
const SEARCH_CACHE_LATCH_RE =
  /\blet\s+\w*(?:indexReady|searchReady|searchAvailable|searchInitialized|indexedPool|initializedPool|searchPoolKey|indexedDbPath|searchIndexPool)\b|\bfunction\s+resetSearchIndex\w*/
const FINALLY_AWAIT_BEFORE_SET_RE =
  /finally\s*\{[^}]*\bawait\b[^}]*\bset(?:Pending|Busy|Submitting|Loading|Saving|Deleting|Working|Action\w*)\w*\s*\(/i
const HARDCODED_CSS_COLOR_RE = /:[^{};]*?(?:\brgba?\s*\(\s*\d|#[0-9a-fA-F]{3,8}\b)/
const HARDCODED_LARGE_LIMIT_RE =
  /(?:\b(?:[A-Z_]*LIMIT|limit|perPage|pageSize|PAGE_SIZE)\s*[:=]\s*(?:[5-9]\d|[1-9]\d{2,})\b|[?&](?:limit|perPage|pageSize)=(?:[5-9]\d|[1-9]\d{2,})\b)/
const PAGE_FIXED_LIMIT_RE =
  /(?:\b(?:(?:DEFAULT|PAGE|LIST|QUERY|ITEMS|FETCH|RESULTS|TOOLS|REQUESTS|ARTICLES|POSTS|COMMENTS|MY_[A-Z]+)_LIMIT|limit|perPage|pageSize|PAGE_SIZE)\s*[:=]\s*['"]?(?:1[0-9]|[2-9]\d|[1-9]\d{2,})['"]?|\.\s*set\s*\(\s*['"](?:limit|perPage|pageSize)['"]\s*,\s*['"]?(?:1[0-9]|[2-9]\d|[1-9]\d{2,})['"]?\s*\)|[?&](?:limit|perPage|pageSize)=(?:1[0-9]|[2-9]\d|[1-9]\d{2,})\b)/
const HANDLER_CATCH_BLOCK_RE = /\bcatch\s*(?:\([^)]*\))?\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g
const STATUS_UPDATE_SQL_RE =
  /\bUPDATE\s+["'`]?\w+["'`]?\s+SET\s+[\s\S]{0,200}?\b["'`]?status["'`]?\s*=\s*(?:\$\d+|\?|['"]\w+['"])[\s\S]{0,200}?\bWHERE\b([^\n;`,)]+)/gi
const STATE_MACHINE_HINT_RE =
  /\b(?:pending|approved|declined|decided_at|decidedAt|cancelled|canceled)\b/
const PLACEHOLDER_README_TITLE_RE = /^#\s+(?:project|my-app)\s*$/i
const PLACEHOLDER_HTML_TITLE_RE = /<title>\s*(?:Project|Molecule App|App)\s*<\/title>/i

/** Result of {@link runStaticQualityChecks}. */
export interface StaticQualityResult {
  /** Blocking defects that fail the `lint` check step. */
  errors: string[]
  /** Actionable non-blocking quality warnings reported alongside lint output. */
  warnings: string[]
}

/**
 * Scan one workspace package directory for general static quality issues.
 *
 * @param root - Project root (used to format relative paths).
 * @param dir - Package directory being linted (`api/`, `app/`, or `.`).
 * @returns Blocking `errors` and actionable `warnings` (`path:line: message`).
 */
export function runStaticQualityChecks(root: string, dir: string): StaticQualityResult {
  const {
    all: deps,
    runtime: runtimeDeps,
    hasManifest,
    isStatic: dirIsStatic,
  } = readPackageManifest(dir)
  const rootManifest = dir !== root ? readPackageManifest(root) : null
  const isStatic = dirIsStatic || Boolean(rootManifest?.isStatic)
  const hasMoleculeUi = deps.has('@molecule/app-ui')
  const hasMoleculeReact = deps.has('@molecule/app-react')
  const hasMoleculeApi = [...deps].some((d) => d.startsWith('@molecule/api-'))
  const hasUserResource = deps.has('@molecule/api-resource-user')
  const hasSqliteDb = deps.has('@molecule/api-database-sqlite')
  const errors: string[] = []
  const warnings: string[] = []

  const reportError = (file: string, line: number, message: string): void => {
    const rel = relative(root, file).replace(/\\/g, '/')
    errors.push(`${rel}:${line}: ${message}`)
  }
  const reportWarning = (file: string, line: number, message: string): void => {
    const rel = relative(root, file).replace(/\\/g, '/')
    warnings.push(`${rel}:${line}: ${message}`)
  }

  const scoped = gitScopedFiles(dir)
  const inScope = (file: string): boolean => !scoped || scoped.has(resolve(file))

  const srcDir = join(dir, 'src')
  const allSrcFiles = walkFiles(srcDir, (_, name) => /\.[cm]?[jt]sx?$/.test(name))
  const codeFiles = allSrcFiles.filter(inScope)
  const scannedTestFiles: Array<{ file: string; stripped: string }> = []

  const hasStaticMarkdownDep =
    deps.has('@molecule/app-markdown-marked') || deps.has('@molecule/app-markdown')
  const staticPipelineSources: string[] = []
  if (isStatic && hasStaticMarkdownDep) {
    for (const f of allSrcFiles) {
      const r = relative(srcDir, f).replace(/\\/g, '/')
      if (TEST_FILE_RE.test(f) || TEST_HELPER_DIR_RE.test(r)) continue
      if (!STATIC_CONTENT_FILE_RE.test(r)) continue
      staticPipelineSources.push(stripCommentsPreservingLines(readFileSync(f, 'utf8')))
    }
    for (const pluginName of [
      'vite-content-plugin.ts',
      'vite-content-plugin.js',
      'vite-content-plugin.mjs',
    ]) {
      const pluginPath = join(dir, pluginName)
      if (existsSync(pluginPath)) {
        staticPipelineSources.push(stripCommentsPreservingLines(readFileSync(pluginPath, 'utf8')))
      }
    }
  }
  const hasStaticContentMarkdown =
    isStatic &&
    hasStaticMarkdownDep &&
    staticPipelineSources.some((src) => usesSafeMarkdownBond(src)) &&
    !staticPipelineSources.some((src) => hasUnsafeMarkdownSanitize(src))

  for (const file of codeFiles) {
    const raw = readFileSync(file, 'utf8')
    const relInSrc = relative(srcDir, file).replace(/\\/g, '/')
    const stripped = stripCommentsPreservingLines(raw)

    const isTestHelper = TEST_HELPER_DIR_RE.test(relInSrc)
    if (TEST_FILE_RE.test(file) || isTestHelper) {
      if (TEST_FILE_RE.test(file)) scannedTestFiles.push({ file, stripped })
      const looseMatch = LOOSE_STATUS_RE.exec(stripped)
      if (looseMatch) {
        reportError(
          file,
          lineAt(stripped, looseMatch.index),
          'Loose HTTP status assertion can silently pass on 500 errors — assert the exact expected status code (e.g. expect(res.status).toBe(403)).',
        )
      }
      const sleepMatch = SLEEP_IN_TEST_RE.exec(stripped)
      if (sleepMatch) {
        reportError(
          file,
          lineAt(stripped, sleepMatch.index),
          'Avoid setTimeout sleep loops in tests — await act(async () => { await Promise.resolve() }) or wait on a real promise/DOM condition.',
        )
      }
      const anyMatch = ANY_IN_CODE_RE.exec(stripped)
      if (anyMatch) {
        reportError(
          file,
          lineAt(stripped, anyMatch.index),
          "Avoid 'any' in tests — use typed helpers or narrow from unknown.",
        )
      }
      const disableMatch = ESLINT_DISABLE_RE.exec(raw)
      if (disableMatch) {
        reportError(
          file,
          lineAt(raw, disableMatch.index),
          "Avoid 'eslint-disable' in tests — fix the underlying lint issue instead.",
        )
      }
      const condVitest = /\bif\s*\(\s*(?:isVitest|runningUnderVitest|inVitest)\s*\)/.exec(stripped)
      if (condVitest) {
        reportError(
          file,
          lineAt(stripped, condVitest.index),
          'Do not wrap test suites in if (isVitest/runningUnderVitest) — register describe()/it() unconditionally so Vitest cannot silently pass 0 tests.',
        )
      }
      const nulMatch = /\\u0000|\\x00|\0/.exec(raw)
      if (nulMatch) {
        reportError(
          file,
          lineAt(raw, nulMatch.index),
          'Test contains a NUL byte (\\u0000) which can make negative assertions vacuously pass — remove the stray NUL character.',
        )
      }
      if (hasMoleculeUi) {
        const uiDblCast = /\bas\s+unknown\s+as\b/.exec(stripped)
        if (uiDblCast) {
          reportError(
            file,
            lineAt(stripped, uiDblCast.index),
            "Avoid 'as unknown as' double-casts in frontend tests — use properly typed helpers or runtime type guards.",
          )
        }
        const lsClear = /\b(?:window\.)?localStorage\.clear\s*\(/.exec(stripped)
        if (lsClear) {
          reportError(
            file,
            lineAt(stripped, lsClear.index),
            'Do not call localStorage.clear() in frontend tests — auth uses memory storage and Node 25+ native localStorage shadows jsdom, crashing localStorage.clear(). Reset getQueryClient().clear() and auth state instead.',
          )
        }
        const unawaitedLogout = /(?<!await\s)\bauthClient\.logout\s*\(/.exec(stripped)
        if (unawaitedLogout) {
          reportError(
            file,
            lineAt(stripped, unawaitedLogout.index),
            'Await authClient.logout() in tests before unstubbing fetch so async teardown does not leak across tests.',
          )
        }
        if (deps.has('@molecule/app-query')) {
          const testCaseCount = (stripped.match(/\b(?:it|test)\s*\(/g) ?? []).length
          const rendersApp = /\bMemoryRouter\b|<App\b/.test(stripped)
          if (
            testCaseCount >= 2 &&
            rendersApp &&
            !/\.(?:clear|reset)\s*\(/.test(stripped) &&
            !/\bclearQueryCache\s*\(/.test(stripped)
          ) {
            reportError(
              file,
              1,
              'Multi-test frontend suite mounts <App> without clearing the shared @molecule/app-query cache — call getQueryClient().clear() (or getProvider().clear()) in beforeEach/afterEach so cached responses cannot bleed across tests.',
            )
          }
        }
      }
      if (hasMoleculeApi) {
        const hardLocal = /['"`]https?:\/\/(?:localhost|127\.0\.0\.1):(?:4000|3000|5173)\b/.exec(
          stripped,
        )
        if (hardLocal) {
          reportError(
            file,
            lineAt(stripped, hardLocal.index),
            `API test hardcodes a live dev server URL (${hardLocal[0].slice(1)}) — start an ephemeral in-process HTTP server (server.listen(0)) against a temp SQLite DB so npm test runs standalone without ECONNREFUSED.`,
          )
        }
        const envLoad =
          /\b(?:process\.)?loadEnvFile\s*\(|readFileSync\s*\([^\n)]{0,120}\.env['"`)]/.exec(
            stripped,
          )
        if (envLoad) {
          reportError(
            file,
            lineAt(stripped, envLoad.index),
            'API test reads gitignored .env directly — exported repos omit .env, causing ENOENT in npm test. Set test env defaults in code or rely on auto-generated dev keys.',
          )
        }
      }
      continue
    }

    if (hasManifest && (hasMoleculeApi || hasMoleculeUi) && runtimeDeps.size >= 4) {
      const staticImportRe =
        /^\s*(?:import|export)\s+(?!type\b)(?:[^'";]*?\s+from\s+)?['"]([^'"\n]+)['"]/gm
      let impMatch: RegExpExecArray | null
      while ((impMatch = staticImportRe.exec(stripped)) !== null) {
        const clause = impMatch[0]
        // Skip `import { type Foo, type Bar } from '...'` where every specifier is type-only.
        const brace = /\{([^}]*)\}/.exec(clause)
        if (brace) {
          const items = brace[1]
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
          if (items.length > 0 && items.every((s) => s.startsWith('type '))) continue
        }
        const pkg = barePackageName(impMatch[1])
        if (!pkg || runtimeDeps.has(pkg)) continue
        // On static sites (`projectType: 'static'`), build-time Node generators
        // (`content-loader.ts`, `entry-server.tsx`, Vite plugins) legitimately
        // declare `@molecule/api-*` and build-time libs in `devDependencies`.
        if (isStatic && deps.has(pkg)) continue
        reportError(
          file,
          lineAt(stripped, impMatch.index),
          `Imports '${pkg}' without declaring it in ${relative(root, join(dir, 'package.json')).replace(/\\/g, '/')} dependencies — add '${pkg}' to dependencies so strict/non-hoisted builds do not break.`,
        )
      }
    }

    if (hasMoleculeUi) {
      const isThemeOrBond =
        relInSrc.startsWith('bonds/') ||
        relInSrc.startsWith('locales/') ||
        basename(file).toLowerCase().startsWith('theme')
      if (!isThemeOrBond) {
        const lines = stripped.split('\n')
        for (let idx = 0; idx < lines.length; idx++) {
          const line = lines[idx]
          if (line.includes('dark:')) continue
          const twMatch = HARDCODED_LIGHT_NEUTRAL_RE.exec(line)
          if (twMatch && twMatch[1] !== 'text-white') {
            reportError(
              file,
              idx + 1,
              `Hardcoded Tailwind color '${twMatch[1]}' breaks dark mode and ClassMap theming — use getClassMap() semantic tokens (cm.surface, cm.bg, cm.textMuted, cm.border) or @molecule/app-ui-react components.`,
            )
            break
          }
        }
      }
      const principalMatch = STATIC_PRINCIPAL_RE.exec(stripped)
      if (principalMatch) {
        reportError(
          file,
          lineAt(stripped, principalMatch.index),
          "Static query principal leaks cached data across signed-in accounts — pass viewer ? String(viewer) : 'public'.",
        )
      }
      const nestedMatch = NESTED_LINK_BUTTON_RE.exec(stripped)
      if (nestedMatch) {
        reportError(
          file,
          lineAt(stripped, nestedMatch.index),
          'Do not nest <Button> inside <Link> — style <Link> directly with cm.button(...) instead.',
        )
      }
      const spanBtnMatch = /<span\b[^>]*className=\{[^}]*\bcm\.button\s*\(/.exec(stripped)
      if (spanBtnMatch) {
        reportError(
          file,
          lineAt(stripped, spanBtnMatch.index),
          'Do not style a non-interactive <span> with cm.button(...) — use cm.badge(...) for status/tag pills or <Button>/<Link> for interactive controls.',
        )
      }
      const linkTabMatch = /<(?:Link|NavLink)\b[^>]*\brole\s*=\s*\{?['"]tab['"]\}?/.exec(stripped)
      if (linkTabMatch) {
        reportError(
          file,
          lineAt(stripped, linkTabMatch.index),
          "Do not put role='tab' on router <Link>/<NavLink> elements without full tabpanel/aria-controls/arrow-key wiring — use <nav> with aria-current='page' (or <Tabs> from @molecule/app-ui-react).",
        )
      }
      const uncheckedEventCast =
        /\b(?:e|event)\.target\.value\s+as\s+[A-Z]\w+|\b(?:value|val)\s+as\s+[A-Z][A-Za-z0-9_]+/.exec(
          stripped,
        )
      if (uncheckedEventCast) {
        reportError(
          file,
          lineAt(stripped, uncheckedEventCast.index),
          `Unchecked 'as Type' assertion (${uncheckedEventCast[0]}) — narrow with a runtime type guard helper instead.`,
        )
      }
      const uiDblCastProd = /\bas\s+unknown\s+as\b/.exec(stripped)
      if (uiDblCastProd && !relInSrc.startsWith('bonds/')) {
        reportError(
          file,
          lineAt(stripped, uiDblCastProd.index),
          "Avoid 'as unknown as' double-casts — use properly typed helpers or runtime type guards.",
        )
      }
      const uiErrCast = /\b(?:err|error|caught|e)\s+as\s+\{[^}\n]{1,60}\}/.exec(stripped)
      if (uiErrCast && !relInSrc.startsWith('bonds/')) {
        reportError(
          file,
          lineAt(stripped, uiErrCast.index),
          "Avoid casting caught errors with 'as { ... }' — use isHttpError(err) from '@molecule/app-http' or err instanceof Error instead.",
        )
      }
      if (!relInSrc.startsWith('bonds/') && !relInSrc.startsWith('locales/')) {
        const twImportant =
          /(?:^|[\s'"`])!(?:bg|text|border|px|py|pt|pb|pl|pr|p|m|mx|my|mt|mb|rounded|shadow|ring|font)-[a-z0-9[\]-]+/.exec(
            stripped,
          )
        if (twImportant) {
          reportError(
            file,
            lineAt(stripped, twImportant.index),
            `Avoid Tailwind !important override '${twImportant[0].trim()}' fighting getClassMap() — style consistently via @molecule/app-ui-react props, getClassMap(), and theme.css variables.`,
          )
        }
      }
      if (relInSrc.startsWith('pages/') || relInSrc.startsWith('components/')) {
        const bareErrorP =
          /<p\b(?![^>]*\brole\s*=)[^>]*>\s*\{[^}\n]{0,60}\b(?:error|Error|formError|submitError|saveError|actionError|deleteError)\b[^}\n]{0,40}\}\s*<\/p>/.exec(
            stripped,
          )
        if (bareErrorP) {
          reportError(
            file,
            lineAt(stripped, bareErrorP.index),
            'Error message rendered in a plain <p> without role="alert" — use <Alert status="error"> or add role="alert" so screen readers announce form/mutation errors.',
          )
        }
        const statusRoleError =
          /role\s*=\s*\{?['"]status['"]\}?[^>]*>\s*\{[^}\n]{0,60}\b(?:error|Error|formError|submitError|saveError|actionError|deleteError|borrowError|requestError)\b/.exec(
            stripped,
          )
        if (statusRoleError) {
          reportError(
            file,
            lineAt(stripped, statusRoleError.index),
            'Error message rendered with role="status" instead of role="alert" — use <Alert status="error"> or role="alert" so failures are announced with error styling and semantics.',
          )
        }
        const unlabeledNav = /<nav\b(?![^>]*\baria-label(?:ledby)?\s*=)[^>]*>/.exec(stripped)
        if (unlabeledNav) {
          reportError(
            file,
            lineAt(stripped, unlabeledNav.index),
            `<nav> landmark in ${relInSrc} omits aria-label — add a descriptive aria-label (e.g. aria-label="Pagination" or aria-label="Primary") for assistive technology.`,
          )
        }
        if (
          /\bset\w*Error\s*\(/.test(stripped) &&
          /<(?:Form|form)\b/.test(stripped) &&
          !/\bnoValidate\b/.test(stripped)
        ) {
          const htmlRequired =
            /<(?:Input|Textarea|Select|input|textarea|select)\b[^>]*\brequired(?=\s|\/?>|=)/.exec(
              stripped,
            )
          if (htmlRequired) {
            reportError(
              file,
              lineAt(stripped, htmlRequired.index),
              "Form mixes JS validation with native HTML 'required' without noValidate: use <Form noValidate onFormSubmit={...}> from '@molecule/app-ui-react' (or remove HTML 'required') instead of a raw <form> so custom per-field errors work uniformly on Submit and Save-draft buttons.",
            )
          }
        }
        const labelForRe = /<(?:Label|label)\b[^>]*\bhtmlFor\s*=\s*['"]([a-zA-Z0-9_-]+)['"]/g
        let lfm = labelForRe.exec(stripped)
        while (lfm) {
          const targetId = lfm[1]
          if (targetId && !new RegExp(`\\bid\\s*=\\s*\\{?['"]${targetId}['"]\\}?`).test(stripped)) {
            reportError(
              file,
              lineAt(stripped, lfm.index),
              `Label htmlFor='${targetId}' has no matching id='${targetId}' in ${relInSrc} — pass id='${targetId}' to the target control so label association works.`,
            )
            break
          }
          lfm = labelForRe.exec(stripped)
        }
        const navLabelRe = /<nav\b[^>]*\baria-label\s*=\s*(?:['"]([^'"]+)['"]|\{([^}\n]+)\})/g
        const seenNavLabels = new Set<string>()
        let nlm = navLabelRe.exec(stripped)
        while (nlm) {
          const lbl = (nlm[1] ?? nlm[2] ?? '').trim()
          if (lbl && seenNavLabels.has(lbl)) {
            reportError(
              file,
              lineAt(stripped, nlm.index),
              `Duplicate <nav aria-label> landmark ('${lbl}') in ${relInSrc} — give distinct accessible names to navigation tabs vs pagination landmarks.`,
            )
            break
          }
          if (lbl) seenNavLabels.add(lbl)
          nlm = navLabelRe.exec(stripped)
        }
      }
      if (
        relInSrc.startsWith('components/') &&
        (/Form/i.test(basename(file)) || /<Form\b/.test(stripped))
      ) {
        const constDomId = /\bconst\s+[A-Z0-9_]+_ID\s*=\s*['"][a-z0-9-]+['"]/.exec(stripped)
        if (constDomId) {
          reportError(
            file,
            lineAt(stripped, constDomId.index),
            "Do not hardcode a module-constant form control ID in a reusable form component — call React's useId() so multiple mounted forms never produce duplicate DOM IDs.",
          )
        }
      }
      const unencodedApiPath =
        /\.\s*(?:get|post|put|patch|delete)\s*(?:<[^>]*>)?\s*\(\s*`\/[^`?\n]*\/\$\{(?!\s*encodeURIComponent\s*\()(?![^}]*\b(?:path|url|endpoint|route)\b)[^}\n]+\}/.exec(
          stripped,
        )
      if (unencodedApiPath) {
        reportError(
          file,
          lineAt(stripped, unencodedApiPath.index),
          'Dynamic API URL path interpolates a parameter without encodeURIComponent(...) — wrap path parameters with encodeURIComponent().',
        )
      }
      const noSignalQuery =
        /\buseQuery\s*(?:<[^>]*>)?\s*\([\s\S]{0,220}?\bfetch\s*:\s*(?:async\s*)?\(\s*\)\s*=>/.exec(
          stripped,
        )
      if (noSignalQuery) {
        reportError(
          file,
          lineAt(stripped, noSignalQuery.index),
          'useQuery fetch callback omits the AbortSignal parameter — accept (signal) and forward { signal } to http.get(...) so stale requests cancel on navigation.',
        )
      }
      if (relInSrc.startsWith('components/')) {
        const compLim = HARDCODED_LARGE_LIMIT_RE.exec(stripped)
        if (
          compLim &&
          !/\b(?:Pagination|useListRoute|setPage|setOffset|hasMore|loadMore)\b|\.pageSize\b|\.offset\b/.test(
            stripped,
          )
        ) {
          reportError(
            file,
            lineAt(stripped, compLim.index),
            `Hardcoded limit/perPage >= 50 in ${relInSrc} without pagination silently truncates lists — wire Pagination or Load More controls.`,
          )
        }
      } else if (relInSrc.startsWith('lib/')) {
        const compLim = HARDCODED_LARGE_LIMIT_RE.exec(stripped)
        if (
          compLim &&
          !/\b(?:Pagination|useListRoute|setPage|setOffset|hasMore|loadMore|offset|page)\b/.test(
            stripped,
          )
        ) {
          reportError(
            file,
            lineAt(stripped, compLim.index),
            `Hardcoded limit/perPage >= 50 in ${relInSrc} without pagination silently truncates lists — accept offset/page and wire Pagination or Load More controls.`,
          )
        }
      }
      if (relInSrc.startsWith('components/') && /\buseQuery\s*(?:<[^>]*>)?\s*\(/.test(stripped)) {
        const uqRe = /\bconst\s+([a-zA-Z_$][\w$]*)\s*=\s*useQuery\s*(?:<[^>]*>)?\s*\(/g
        let uqm = uqRe.exec(stripped)
        while (uqm) {
          const qv = uqm[1]
          const errRe = new RegExp(
            `\\b${qv}(?:\\.error\\b|\\.status\\s*(?:===|!==)\\s*['"]error['"])`,
          )
          if (!errRe.test(stripped)) {
            reportError(
              file,
              lineAt(stripped, uqm.index),
              `useQuery result '${qv}' in ${relInSrc} never handles its error state — render an error Alert (with Retry) when ${qv}.status === 'error'.`,
            )
            break
          }
          uqm = uqRe.exec(stripped)
        }
        if (!/\.refetch\b/.test(stripped)) {
          reportError(
            file,
            1,
            `Component ${relInSrc} calls useQuery() without wiring a Retry button (query.refetch()) on its error state — users need a way to recover from failed fetches without reloading.`,
          )
        }
      }
      if (relInSrc === 'components/Header.tsx') {
        const navMatches = stripped.match(/<nav\b/g) ?? []
        if (navMatches.length >= 2) {
          reportError(
            file,
            1,
            `Header.tsx mounts ${navMatches.length} <nav> landmarks simultaneously — render a single <nav> (or use AppHeader's navigation prop) so assistive technology does not see duplicate navigation landmarks.`,
          )
        }
        const hasUnconditionalUserMenu = [...stripped.matchAll(/<UserMenu\b/g)].some((match) => {
          const before = stripped.slice(Math.max(0, (match.index ?? 0) - 140), match.index ?? 0)
          return !/\b(?:isAuthenticated|user)\s*(?:\?|&&)[^:;{}]*$/.test(before)
        })
        if (
          hasUnconditionalUserMenu &&
          /(?:(?:to|href|path)\s*[:=]\s*(?:\{\s*)?['"]\/(?:login|signup)['"]|['"]\/(?:login|signup)['"]\s*:\s*\{|\bnavigate\s*\(\s*['"]\/(?:login|signup)['"])/.test(
            stripped,
          )
        ) {
          reportError(
            file,
            1,
            'Header.tsx adds /login or /signup links alongside <UserMenu /> — UserMenu already renders Log in / Sign up when signed out, so adding them to navigation duplicates auth links.',
          )
        }
      }
      const finallyAwaitMatch = FINALLY_AWAIT_BEFORE_SET_RE.exec(stripped)
      if (finallyAwaitMatch) {
        reportError(
          file,
          lineAt(stripped, finallyAwaitMatch.index),
          'Awaiting inside finally before a state reset leaves buttons stuck disabled if the awaited call rejects — reset pending state before awaiting refetch() or inside an inner finally.',
        )
      }
      const dsihSinks = extractDangerouslySetInnerHtmlSinks(stripped)
      if (dsihSinks.length > 0) {
        if (deps.has('@molecule/app-markdown-react-markdown')) {
          reportError(
            file,
            lineAt(stripped, dsihSinks[0].index),
            "Avoid dangerouslySetInnerHTML when @molecule/app-markdown-react-markdown is installed (rule: safe-html). Fix: render Markdown safely as React elements with <MarkdownContent markdown={...} /> imported from '../bonds/index.js' (or '@molecule/app-markdown-react-markdown').",
          )
        } else if (hasUnsafeMarkdownSanitize(stripped)) {
          reportError(
            file,
            lineAt(stripped, dsihSinks[0].index),
            'Avoid dangerouslySetInnerHTML when markdown sanitization is disabled with sanitize: false (rule: safe-html). Fix: remove sanitize: false so Markdown HTML stays sanitized, or sanitize with DOMPurify.sanitize(...) (with dompurify >= 3.5.1 in package.json).',
          )
        } else {
          const safeHtmlCtx: SafeHtmlCheckContext = {
            hasDomPurifyDep: deps.has('dompurify') || deps.has('isomorphic-dompurify'),
            hasMarkdownDep: hasStaticMarkdownDep,
            importsMarkdownPkg: /@molecule\/app-markdown(?:-marked)?\b/.test(stripped),
            markdownBindings: extractMarkdownBindings(stripped),
          }
          const bindings = collectSafeLocalHtmlBindings(stripped, safeHtmlCtx)
          for (const sink of dsihSinks) {
            const expr = normalizeHtmlExpr(sink.expr)
            let isSafe = false
            if (expr && !hasTopLevelConcatOrTemplateInterp(sink.expr)) {
              if (sink.isObjectProp) {
                isSafe = bindings.safeHtmlObjs.has(expr)
              } else {
                const kind = classifySafeExpr(
                  expr,
                  safeHtmlCtx,
                  bindings.safeVars,
                  bindings.safeRenderObjects,
                  bindings.safeBlockArrays,
                )
                if (kind === 'string' || kind === 'markdown') {
                  isSafe = true
                } else if (hasStaticContentMarkdown) {
                  const staticField = PRERENDERED_STATIC_HTML_RE.exec(expr)
                  if (staticField) {
                    const objName = staticField[1]
                    isSafe = objName
                      ? !bindings.spoofedStaticObjs.has(objName)
                      : !bindings.taintedVars.has(expr)
                  }
                }
              }
            }
            if (!isSafe) {
              reportError(
                file,
                lineAt(stripped, sink.index),
                'Avoid dangerouslySetInnerHTML without per-sink verified sanitization (rule: safe-html). Fix: pass a direct DOMPurify.sanitize(...) call (with dompurify >= 3.5.1 in package.json) or a sanitized @molecule/app-markdown render result without sanitize: false or raw string interpolation, or render safe React elements (<MarkdownContent />).',
              )
            }
          }
        }
      }
      if (
        /from\s+['"]rehype-raw['"]/.test(stripped) &&
        !deps.has('rehype-sanitize') &&
        !deps.has('dompurify')
      ) {
        reportError(
          file,
          1,
          'Importing rehype-raw without rehype-sanitize or DOMPurify exposes raw HTML XSS — remove rehype-raw so Markdown renders safely as React elements.',
        )
      }
      if (
        deps.has('@molecule/app-markdown-react-markdown') &&
        !relInSrc.startsWith('bonds/') &&
        /from\s+['"]react-markdown['"]/.test(stripped)
      ) {
        reportError(
          file,
          1,
          "Import <MarkdownContent markdown={...} /> from '../bonds/index.js' instead of importing 'react-markdown' directly so Markdown rendering stays behind the molecule bond.",
        )
      }
      if (
        deps.has('@molecule/app-markdown-react-markdown') &&
        !relInSrc.startsWith('bonds/') &&
        (/from\s+['"]html-react-parser['"]/.test(stripped) ||
          (/@molecule\/app-markdown\b/.test(stripped) && /DOMPurify\.sanitize\s*\(/.test(stripped)))
      ) {
        reportError(
          file,
          1,
          "Do not round-trip Markdown through HTML strings + DOMPurify/html-react-parser when @molecule/app-markdown-react-markdown is installed — render safe React elements directly with <MarkdownContent markdown={...} /> from '../bonds/index.js'.",
        )
      }
      const domHtmlSink =
        /\bcreateContextualFragment\s*\(|\.(?:innerHTML|outerHTML)\s*=|\binsertAdjacentHTML\s*\(/.exec(
          stripped,
        )
      if (domHtmlSink) {
        reportError(
          file,
          lineAt(stripped, domHtmlSink.index),
          "Avoid executable DOM HTML injection (createContextualFragment/innerHTML/insertAdjacentHTML) — render safe React elements (e.g. <MarkdownContent markdown={...} /> from '../bonds/index.js').",
        )
      }
      const nPlusOneFetch =
        /\b(?:for|while)\s*\([^)]*\)\s*\{[\s\S]{0,600}?\b(?:http\.get|getClient\(\)\.get|fetch)\s*\(/.exec(
          stripped,
        )
      if (nPlusOneFetch) {
        reportError(
          file,
          lineAt(stripped, nPlusOneFetch.index),
          'N+1 HTTP GET inside a for-loop or while-loop — fetch the list in one paginated request or load child details on demand instead of firing a request per row.',
        )
      }
      const gridMatch = /\bcm\.grid\s*\(\s*\{([^}]{0,120})\}\s*\)/.exec(stripped)
      if (
        gridMatch &&
        /\bcols\s*:\s*[2-9]\b/.test(gridMatch[1] ?? '') &&
        !/\bresponsive\b/.test(gridMatch[1] ?? '')
      ) {
        reportError(
          file,
          lineAt(stripped, gridMatch.index),
          'Multi-column cm.grid({ cols: ... }) omits responsive: true — pass responsive: true so narrow/mobile viewports stack cleanly.',
        )
      }
      const manualI18nReplace =
        /\bt\s*\([^)\n]{1,140}\)\s*\.replace\s*\(\s*(?:['"]\{\{|\/\\?\{\\?\{)/.exec(stripped)
      if (manualI18nReplace) {
        reportError(
          file,
          lineAt(stripped, manualI18nReplace.index),
          "Do not chain .replace('{{...}}', ...) on t(...) — pass interpolation values as the second argument: t('key', { param: value }, { defaultValue: '...' }).",
        )
      }
      if (
        (relInSrc.startsWith('pages/') || relInSrc.startsWith('components/')) &&
        ![
          'Header.tsx',
          'Footer.tsx',
          'SettingsPanel.tsx',
          'Login.tsx',
          'Signup.tsx',
          'UserMenu.tsx',
          'ConfirmButton.tsx',
          'AppLayout.tsx',
        ].includes(basename(file))
      ) {
        const nestedPagNav = /<nav\b[^>]*>[\s\S]{0,160}<Pagination\b/.exec(stripped)
        if (nestedPagNav) {
          reportError(
            file,
            lineAt(stripped, nestedPagNav.index),
            '<Pagination> already renders its own <nav> landmark — do not wrap <Pagination> inside another <nav>.',
          )
        }
        const cappedLoadMore = /\bMath\.min\s*\([^)\n]{1,60}\+\s*\d+\s*,\s*(?:50|100)\s*\)/.exec(
          stripped,
        )
        if (cappedLoadMore) {
          reportError(
            file,
            lineAt(stripped, cappedLoadMore.index),
            'Do not cap incremental Load More limits at Math.min(... + N, 100) — use page/perPage pagination with <Pagination> so lists past 100 rows stay reachable.',
          )
        }
        const mapIdx = stripped.search(/\.map\s*\(/)
        if (mapIdx !== -1) {
          const afterMap = stripped.slice(mapIdx)
          const rowBtnRe =
            /<(Button|ConfirmButton)\b((?:[^>{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)>([\s\S]{0,180}?)<\/\1>/g
          let rbm = rowBtnRe.exec(afterMap)
          while (rbm) {
            const props = rbm[2] ?? ''
            const body = rbm[3] ?? ''
            if (
              !/\baria-label\s*=/.test(props) &&
              !/\btype\s*=\s*\{?['"]submit['"]\}?/.test(props) &&
              /\b(?:edit|delete|remove|approve|decline|cancel|publish|unpublish|revoke)\b/i.test(
                body,
              )
            ) {
              reportError(
                file,
                lineAt(stripped, mapIdx + rbm.index),
                'Repeated row/card action button inside .map() omits a disambiguating aria-label — pass aria-label={t(..., { name: item.name })} so screen readers and tests can distinguish buttons across rows.',
              )
              break
            }
            rbm = rowBtnRe.exec(afterMap)
          }
          const selfClosingConfirmRe = /<ConfirmButton\b((?:[^>{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\/>/g
          let scm = selfClosingConfirmRe.exec(afterMap)
          while (scm) {
            const props = scm[1] ?? ''
            if (!/\baria-label\s*=/.test(props)) {
              reportError(
                file,
                lineAt(stripped, mapIdx + scm.index),
                'Repeated <ConfirmButton /> inside .map() omits a disambiguating aria-label — pass aria-label={t(..., { name: item.name })} so screen readers and tests can distinguish delete buttons across rows.',
              )
              break
            }
            scm = selfClosingConfirmRe.exec(afterMap)
          }
        }
        for (const tagInputMatch of stripped.matchAll(
          /<TagInput\b((?:[^>{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\/?>/g,
        )) {
          const tiProps = tagInputMatch[1] ?? ''
          const literalId = /\bid\s*=\s*['"]([a-zA-Z0-9_-]+)['"]/.exec(tiProps)?.[1]
          const exprId = /\bid\s*=\s*\{\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\}/.exec(tiProps)?.[1]
          const hasLabelFor = Boolean(
            (literalId && new RegExp(`\\bhtmlFor\\s*=\\s*['"]${literalId}['"]`).test(stripped)) ||
            (exprId && new RegExp(`\\bhtmlFor\\s*=\\s*\\{\\s*${exprId}\\s*\\}`).test(stripped)),
          )
          if (!/\baria-label(?:ledby)?\s*=/.test(tiProps) && !hasLabelFor) {
            reportError(
              file,
              lineAt(stripped, tagInputMatch.index ?? 0),
              '<TagInput> omits an accessible label — pass aria-label={...} (or associate id with a <Label htmlFor>) so assistive technology identifies the tag input.',
            )
          }
        }
        if (
          !/^(?:Settings|AuthCallback|NotFound)\.tsx$/.test(basename(file)) &&
          /<(?:Form|form)\b/.test(stripped) &&
          /\bon(?:Form)?Submit\s*=/.test(stripped) &&
          /<(?:Input|Textarea|FloatingInput)\b/.test(stripped) &&
          /\.(?:post|put|patch)\s*(?:<[^>]*>)?\s*\(/.test(stripped) &&
          !/\.trim\s*\(\s*\)/.test(stripped)
        ) {
          reportError(
            file,
            1,
            "Create/edit form submits text fields without client-side .trim() validation: trim and validate required inputs before POST/PUT/PATCH and show inline field errors using <Form noValidate onFormSubmit={...}> from '@molecule/app-ui-react'.",
          )
        }
      }
      if (relInSrc.startsWith('bonds/')) {
        const hiddenBondNav =
          /\b\w*nav\w*\s*[:=][^\n;]{0,60}\bhidden\s+(?:sm|md|lg):(?:block|flex|inline-flex)\b/i.exec(
            stripped,
          )
        if (hiddenBondNav) {
          reportError(
            file,
            lineAt(stripped, hiddenBondNav.index),
            `Bond/style token in ${relInSrc} hides primary navigation on mobile (hidden sm:/md:/lg:) — keep header navigation reachable on narrow viewports.`,
          )
        }
      }
      if (relInSrc.startsWith('pages/')) {
        const keystrokeSearch =
          /\bon(?:Change|ValueChange)=\{\s*\([^)]*\)\s*=>\s*(?:\{\s*)?[^{};]*\bsetFilters\s*\(\s*\{\s*(?:q|search|query)\s*:/.exec(
            stripped,
          )
        if (keystrokeSearch) {
          reportError(
            file,
            lineAt(stripped, keystrokeSearch.index),
            'Do not call setFilters({ q/search/query }) on every keystroke inside onChange — bind search input to local state synced with URL filters and submit via <Form role="search" onFormSubmit={...}>.',
          )
        }
        if (
          deps.has('@molecule/app-routing-react-router') &&
          (/\brole\s*=\s*\{?['"]search['"]\}?/.test(stripped) ||
            /\btype\s*=\s*\{?['"]search['"]\}?/.test(stripped) ||
            /\bplaceholder\s*=\s*(?:\{[^}]*search[^}]*\}|['"][^'"]*search[^'"]*['"])/i.test(
              stripped,
            )) &&
          /\buseQuery\s*(?:<[^>]*>)?\s*\(/.test(stripped) &&
          !/\b(?:useListRoute|useSearchParams)\b/.test(stripped)
        ) {
          reportError(
            file,
            1,
            "Search/list page stores filters or pagination in local useState instead of URL search params — use useListRoute(...) from '@molecule/app-routing-react-router' so filters, search query, and page survive reload and back/forward navigation.",
          )
        }
        const limitMatch = PAGE_FIXED_LIMIT_RE.exec(stripped)
        const hasPaginationControl =
          /<Pagination\b|\.href\s*\(\s*\{\s*page\b|\bsetPage\b|\bsetOffset\b|\bloadMore\b|\bhasMore\b|\bpage\s*[-+]\s*1\b/.test(
            stripped,
          )
        if (limitMatch && !hasPaginationControl) {
          reportError(
            file,
            lineAt(stripped, limitMatch.index),
            'Hardcoded fixed limit/perPage without Pagination silently truncates records — wire <Pagination> or Previous/Next page controls for lists.',
          )
        } else if (/\buseListRoute\s*\(/.test(stripped) && !hasPaginationControl) {
          reportError(
            file,
            1,
            'Page calls useListRoute(...) without rendering Pagination or Previous/Next controls — records past page 1 are unreachable in the UI.',
          )
        }
        const gatedPagination =
          /\.length\s*>\s*0\s*(?:\?|&&)\s*\(?[\s\S]{0,240}?(?:<Pagination\b|list\.page\s*>\s*1\b)/.exec(
            stripped,
          )
        if (gatedPagination) {
          reportError(
            file,
            lineAt(stripped, gatedPagination.index),
            'Pagination / Previous-page controls are gated inside items.length > 0 — users on an empty Page 2+ (or after deleting the last item on Page 2) get trapped with no Previous link. Render Previous whenever page > 1.',
          )
        }
        const pageGt1Pagination =
          /(?:\b(?:current[Pp]age|page)\b|\.\s*page\b)\s*>\s*1\s*(?:&&|\?)\s*(?:\([^)]{0,120}\)\s*)?[\s\S]{0,120}<Pagination\b/.exec(
            stripped,
          )
        if (pageGt1Pagination) {
          const pre = stripped.slice(
            Math.max(0, pageGt1Pagination.index - 80),
            pageGt1Pagination.index,
          )
          if (!/(?:totalPages|pageCount|pages|total)\s*>\s*\d+\s*\|\|/.test(pre)) {
            reportError(
              file,
              lineAt(stripped, pageGt1Pagination.index),
              '<Pagination> is gated on page > 1 without totalPages > 1 — on page 1, users can never navigate to page 2+. Gate on (totalPages > 1 || page > 1).',
            )
          }
        }
        if (
          deps.has('@molecule/app-ui-react') &&
          !/<Pagination\b/.test(stripped) &&
          /\b\w*[Pp]age\w*\s*-\s*1\b/.test(stripped) &&
          /\b\w*[Pp]age\w*\s*\+\s*1\b/.test(stripped)
        ) {
          reportError(
            file,
            1,
            "Page hand-rolls Previous/Next pagination controls instead of using <Pagination page={...} totalPages={...} onChange={...} /> from '@molecule/app-ui-react' — use the bonded <Pagination> component to avoid duplicated pagination markup.",
          )
        }
        if (
          /<(?:Form|form)\b/.test(stripped) &&
          /(?:\bplaceholder\s*=\s*(?:\{[^}]*search[^}]*\}|['"][^'"]*search[^'"]*['"])|\bname\s*=\s*['"](?:q|search|query)['"])/i.test(
            stripped,
          ) &&
          (!/\brole\s*=\s*\{?['"]search['"]\}?/.test(stripped) ||
            !/\btype\s*=\s*\{?['"]search['"]\}?/.test(stripped))
        ) {
          reportError(
            file,
            1,
            'Search form omits role="search" or <Input type="search"> — use <Form role="search" ...> and <Input type="search" ...> for accessible search landmarks.',
          )
        }
        if (
          deps.has('@molecule/app-routing-react-router') &&
          /<Pagination\b/.test(stripped) &&
          /\bconst\s*\[\s*\w*[Pp]age\w*\s*,\s*set\w*[Pp]age\w*\s*\]\s*=\s*useState\s*(?:<[^>]*>)?\s*\(\s*1\s*\)/.test(
            stripped,
          ) &&
          !/\b(?:useListRoute|useSearchParams)\b/.test(stripped)
        ) {
          reportError(
            file,
            1,
            "Paginated page stores page number in local useState(1) instead of URL search params — use useListRoute(...) from '@molecule/app-routing-react-router' so pagination survives reload and stays consistent across pages.",
          )
        }
        const condQueryRe =
          /\bconst\s+([a-zA-Z_$][\w$]*)\s*=\s*useQuery\s*(?:<[^>]*>)?\s*\([^;{]{0,120}\?(?:\s*null\b|[\s\S]{0,700}?:\s*null\s*\))/g
        let cqm = condQueryRe.exec(stripped)
        while (cqm) {
          const qv = cqm[1]
          const idleRe = new RegExp(`\\b${qv}\\.status\\s*===\\s*['"]idle['"]`, 'g')
          let im = idleRe.exec(stripped)
          while (im) {
            const before = stripped.slice(Math.max(0, im.index - 45), im.index)
            if (!/&&\s*\(?\s*$/.test(before)) {
              reportError(
                file,
                lineAt(stripped, im.index),
                `Conditional useQuery '${qv}' stays status === 'idle' when disabled (e.g. create mode) — guard '${qv}.status === "idle"' with the enabling condition (e.g. editing && (${qv}.status === 'idle' || ${qv}.status === 'loading')) — never omit 'idle' on enabled queries or detail/edit pages flash errors/empty forms on render 1.`,
              )
              break
            }
            im = idleRe.exec(stripped)
          }
          cqm = condQueryRe.exec(stripped)
        }
        const idleErrorFlash = /\bif\s*\(\s*\w+\.status\s*===\s*['"]error['"]\s*\|\|\s*!\w+\b/.exec(
          stripped,
        )
        if (
          idleErrorFlash &&
          /\buseQuery\s*(?:<[^>]*>)?\s*\(/.test(stripped) &&
          !/\.status\s*===\s*['"]idle['"]/.test(stripped)
        ) {
          reportError(
            file,
            lineAt(stripped, idleErrorFlash.index),
            "Detail/edit page checks 'if (query.status === \"error\" || !data)' without handling query.status === 'idle' first — on initial render before fetch starts, !data is true and flashes an error alert. Guard enabled && (query.status === 'idle' || query.status === 'loading') above the error check.",
          )
        }
        const disabledSubmitEmpty =
          /<Button\b[^>]*\btype=\{?['"]submit['"]\}?[^>]*\bdisabled=\{[^}]*!\s*(?:name|title|body|description)\b|<Button\b[^>]*\bdisabled=\{[^}]*!\s*(?:name|title|body|description)\b[^>]*\btype=\{?['"]submit['"]\}?/.exec(
            stripped,
          )
        if (disabledSubmitEmpty) {
          reportError(
            file,
            lineAt(stripped, disabledSubmitEmpty.index),
            'Do not disable the Submit button when required fields are empty — allow submit and show inline per-field validation errors.',
          )
        }
        const httpDeleteCall =
          /(?:\b(?:http|httpClient|client|api|axios)\b|getClient\s*\(\s*\))\s*\.delete\s*(?:<[^>]*>)?\s*\(/.exec(
            stripped,
          )
        if (httpDeleteCall) {
          if (
            !/<ConfirmButton\b|\bconfirm(?:ing|Id|Delete|Slug|Target|Open)\b|<Modal\b|<Dialog\b/i.test(
              stripped,
            )
          ) {
            reportError(
              file,
              lineAt(stripped, httpDeleteCall.index),
              'Page calls HTTP DELETE without a confirmation step — use <ConfirmButton> from @molecule/app-ui-react (or an inline two-step confirm + Cancel / <Modal>) so destructive deletes cannot fire on a single click.',
            )
          }
          if (!/\btry\s*\{/.test(stripped)) {
            reportError(
              file,
              lineAt(stripped, httpDeleteCall.index),
              'Page calls HTTP DELETE without try/catch error handling — catch failures and surface an error Alert so failed deletes never fail silently.',
            )
          }
        }
        const localPaginatedIface =
          /\binterface\s+\w*(?:Page|ListResponse)\s*\{[^}]{0,180}\b(?:data|items)\s*:\s*\w+\[\][^}]{0,80}\btotal\s*:\s*number/.exec(
            stripped,
          )
        if (
          localPaginatedIface &&
          existsSync(join(root, 'api', 'src', 'types', 'contracts.ts')) &&
          /\bPaginatedResponse\b/.test(
            readFileSync(join(root, 'api', 'src', 'types', 'contracts.ts'), 'utf8'),
          )
        ) {
          reportError(
            file,
            lineAt(stripped, localPaginatedIface.index),
            'Page re-declares a local paginated response interface — import PaginatedResponse<T> from ../types/api.js instead.',
          )
        }
        const notFoundOrNoData =
          /\bif\s*\(\s*(?:notFound|isNotFound|is404)\s*\|\|\s*![\w.]+\.data\b/.exec(stripped)
        if (notFoundOrNoData) {
          reportError(
            file,
            lineAt(stripped, notFoundOrNoData.index),
            "Checking 'if (notFound || !query.data)' treats HTTP 500/network errors as 'Not found' — handle query.status === 'error' (404 -> NotFound, other errors -> Alert + Retry) BEFORE checking !query.data.",
          )
        } else if (
          /\buseParams\b/.test(stripped) &&
          /\buseQuery\s*(?:<[^>]*>)?\s*\(/.test(stripped) &&
          /(?:\.status\s*===\s*['"]error['"]|\.error\b|not\s+found)/i.test(stripped) &&
          !/\b404\b/.test(stripped)
        ) {
          reportError(
            file,
            1,
            "Detail/edit page handles query errors without distinguishing HTTP 404 (isHttpError(err) && err.status === 404 -> Not found) from 500/network failures — show 'Not found' only on 404 and an error Alert with Retry otherwise.",
          )
        }
        if (/\buseQuery\s*(?:<[^>]*>)?\s*\(/.test(stripped)) {
          if (
            /(?:\.status\s*===\s*['"]loading['"]|\.isFetching\b)/.test(stripped) &&
            !/\brole\s*=\s*\{?['"]status['"]\}?|<Spinner\b|<Skeleton\b/.test(stripped)
          ) {
            reportError(
              file,
              1,
              'Page renders a loading state without role="status" (or <Spinner>/<Skeleton>) — add role="status" on loading indicators for screen-reader accessibility.',
            )
          }
          const pageLines = raw.split('\n').length
          if (pageLines > 320) {
            const customComponents = walkFiles(
              join(srcDir, 'components'),
              (_, name) =>
                /\.[cm]?[jt]sx?$/.test(name) &&
                !TEST_FILE_RE.test(name) &&
                ![
                  'Header.tsx',
                  'AppLayout.tsx',
                  'AuthGuard.tsx',
                  'UserMenu.tsx',
                  'Footer.tsx',
                  'SettingsPanel.tsx',
                  'LoadErrorBanner.tsx',
                  'ConfirmButton.tsx',
                  'BrandLogo.tsx',
                  'ThemeToggle.tsx',
                  'LanguageSelector.tsx',
                  'ProtectedRoute.tsx',
                  'RouteAccess.tsx',
                ].includes(name),
            )
            if (customComponents.length === 0) {
              reportError(
                file,
                1,
                `Monolithic page ${relInSrc} (${pageLines} lines) with no reusable domain components in app/src/components/ — extract reusable domain cards, forms, actions, or comment sections into app/src/components/.`,
              )
            }
          }
          const uqRe = /\bconst\s+([a-zA-Z_$][\w$]*)\s*=\s*useQuery\s*(?:<[^>]*>)?\s*\(/g
          let uqm = uqRe.exec(stripped)
          while (uqm) {
            const qv = uqm[1]
            const errRe = new RegExp(
              `\\b${qv}(?:\\.error\\b|\\.status\\s*(?:===|!==)\\s*['"]error['"])`,
            )
            if (!errRe.test(stripped)) {
              reportError(
                file,
                lineAt(stripped, uqm.index),
                `useQuery result '${qv}' never handles its error state — render an error Alert (with Retry) when ${qv}.status === 'error'.`,
              )
              break
            }
            uqm = uqRe.exec(stripped)
          }
          if (!/\.refetch\b/.test(stripped)) {
            reportError(
              file,
              1,
              'Page calls useQuery() without wiring a Retry button (query.refetch()) on its error state — users need a way to recover from failed fetches without reloading.',
            )
          }
        }
        const maskedErr = /\.status\s*===\s*['"]error['"]\s*&&\s*![\w.]*data\b/.exec(stripped)
        if (maskedErr) {
          reportError(
            file,
            lineAt(stripped, maskedErr.index),
            "Gating error Alert on !data silently hides refetch/pagination errors behind stale cached rows — show the error Alert whenever status === 'error'.",
          )
        }
        const emptyOnError = /\.status\s*!==\s*['"]loading['"][^\n]{0,120}\.length\s*===\s*0/.exec(
          stripped,
        )
        if (
          emptyOnError &&
          !/status\s*!==\s*['"]error['"]|status\s*===\s*['"]success['"]/.test(emptyOnError[0])
        ) {
          reportError(
            file,
            lineAt(stripped, emptyOnError.index),
            "Empty-state check uses status !== 'loading' without excluding 'error' — check status === 'success' (or status !== 'error') so an empty state never renders underneath an API error banner.",
          )
        }
        if (
          /\bkeepPreviousData\s*:\s*true\b/.test(stripped) &&
          /\b(?:tab|direction|view|mode)\s*===\s*['"]/.test(stripped)
        ) {
          reportError(
            file,
            1,
            'Avoid keepPreviousData: true on tabbed/mode-switched lists where row labels or action buttons depend on the active tab — stale rows from the previous tab briefly render under the new tab actions.',
          )
        }
        if (
          /\bkeepPreviousData\s*:\s*true\b/.test(stripped) &&
          /!\s*\w+\.isPreviousData\b/.test(stripped)
        ) {
          reportError(
            file,
            1,
            'Gating list rendering on !query.isPreviousData while keepPreviousData: true is set blanks the page with no loading indicator during refetches — keep showing previous rows or drop keepPreviousData.',
          )
        }
        const siblingPageImportRe = /from\s+['"]\.\/([A-Z][A-Za-z0-9_-]*)(?:\.[cm]?[jt]sx?)?['"]/g
        let spm = siblingPageImportRe.exec(stripped)
        while (spm) {
          const targetBase = spm[1]
          if (targetBase && existsSync(join(srcDir, 'pages', `${targetBase}.tsx`))) {
            reportError(
              file,
              lineAt(stripped, spm.index),
              `Page imports directly from sibling page './${targetBase}' — extract shared components or formatters into app/src/components/ or app/src/lib/.`,
            )
            break
          }
          spm = siblingPageImportRe.exec(stripped)
        }
        const wcMatch = /\bwindow\.confirm\b/.exec(stripped)
        if (wcMatch) {
          reportError(
            file,
            lineAt(stripped, wcMatch.index),
            'Avoid window.confirm — use an inline two-step confirmation button (or Modal) so destructive actions are accessible and testable.',
          )
        }
        const keyInputMatch =
          /<(?:Input|input)\b[^>]*\bkey=\{[^}]+\}[^>]*\bvalue=|<(?:Input|input)\b[^>]*\bvalue=[^>]*\bkey=\{[^}]+\}/.exec(
            stripped,
          )
        if (keyInputMatch) {
          reportError(
            file,
            lineAt(stripped, keyInputMatch.index),
            'Do not pass a changing key prop on a controlled <Input>/<input> — remounting on state updates drops keyboard focus.',
          )
        }
        const tagSliceCap = /\btags\b[^;\n]{0,40}\.slice\s*\(\s*0\s*,\s*(?:[1-9]|1\d|20)\s*\)/.exec(
          stripped,
        )
        if (
          tagSliceCap &&
          !/\b(?:showAll|allTags|expanded|toggleTags|showMore)\b/i.test(stripped)
        ) {
          reportError(
            file,
            lineAt(stripped, tagSliceCap.index),
            'Tag filter bar silently truncates tags with .slice(0, N) — render all tags (or add a Show all toggle) so older tags stay discoverable.',
          )
        }
      }
      const btnNavMatch = BUTTON_NAVIGATE_RE.exec(stripped)
      if (btnNavMatch) {
        reportWarning(
          file,
          lineAt(stripped, btnNavMatch.index),
          'Use <Link to="..."> (styled with cm.button(...) if needed) instead of <Button onClick={() => navigate(...)}> for navigation.',
        )
      }
      const ariaDivMatch = ROLELESS_DIV_ARIA_LABEL_RE.exec(stripped)
      if (ariaDivMatch) {
        reportWarning(
          file,
          lineAt(stripped, ariaDivMatch.index),
          'aria-label on a roleless <div> or <li> is ignored by screen readers — use a semantic landmark (<section>, <nav>, <aside>) or add a role.',
        )
      }
      if (relInSrc === 'App.tsx' && /\b(?:routes|Routes|Route)\b/.test(stripped)) {
        const routesFile = join(srcDir, 'routes.tsx')
        const routesSrc = existsSync(routesFile)
          ? stripCommentsPreservingLines(readFileSync(routesFile, 'utf8'))
          : ''
        if (
          !/path\s*[:=]\s*['"]\*['"]/.test(stripped) &&
          !/path\s*[:=]\s*['"]\*['"]/.test(routesSrc)
        ) {
          reportWarning(file, 1, "App.tsx is missing a wildcard '*' 404 fallback route.")
        }
      }
    }

    if (hasMoleculeApi) {
      const cacheLatchMatch = SEARCH_CACHE_LATCH_RE.exec(stripped)
      if (cacheLatchMatch) {
        reportError(
          file,
          lineAt(stripped, cacheLatchMatch.index),
          '@molecule/api-search-sqlite already memoizes createIndex() per active DB pool and auto-resets on pool swap — call await createIndex(...) directly without module-global cache flags.',
        )
      }

      // Catch TOCTOU status-transition SQL UPDATEs missing a prior-status guard in WHERE.
      if (STATE_MACHINE_HINT_RE.test(stripped)) {
        STATUS_UPDATE_SQL_RE.lastIndex = 0
        let updMatch = STATUS_UPDATE_SQL_RE.exec(stripped)
        while (updMatch) {
          const whereClause = updMatch[1] ?? ''
          if (!/\bstatus\b/i.test(whereClause)) {
            reportError(
              file,
              lineAt(stripped, updMatch.index),
              'Status-transition UPDATE guards only by id (TOCTOU race) — include the expected prior status in the WHERE clause (e.g. AND "status" = \'pending\') and verify affected rows.',
            )
            break
          }
          updMatch = STATUS_UPDATE_SQL_RE.exec(stripped)
        }
      }

      if (!relInSrc.startsWith('bonds/') && relInSrc !== 'server.ts' && relInSrc !== 'index.ts') {
        const rlGlobalMut =
          /import\s+\{[^}]*\b(?:configure|setProvider|createRateLimitMiddleware)\b[^}]*\}\s+from\s+['"]@molecule\/api-rate-limit['"]|\bconfigure\s*\(\s*\{[^}]{0,120}\b(?:windowMs|max)\b|\bcreateRateLimitMiddleware\s*\(/.exec(
            stripped,
          )
        if (rlGlobalMut) {
          reportError(
            file,
            lineAt(stripped, rlGlobalMut.index),
            `Do not call @molecule/api-rate-limit configure()/setProvider()/createRateLimitMiddleware() inside ${relInSrc} — it mutates the process-wide rate limiter and weakens auth brute-force protection under concurrent requests. Use rateLimitResourceRoute("resource:write", getUserId) from @molecule/api-resource.`,
          )
        }
      }

      if (
        relInSrc.startsWith('services/') ||
        relInSrc.startsWith('handlers/') ||
        relInSrc.startsWith('repositories/')
      ) {
        if (hasSqliteDb || !deps.has('@molecule/api-bonds-default-express')) {
          const defaultBundle =
            /from\s+['"]@molecule\/[a-z0-9-]+-bonds-default(?:-[a-z0-9-]+)?(?:\/[^'"]*)?['"]/.exec(
              stripped,
            )
          if (defaultBundle) {
            reportError(
              file,
              lineAt(stripped, defaultBundle.index),
              `Do not import meta-bundle '@molecule/*-bonds-default-*' in ${relInSrc} — it drags 30+ unrelated backend provider peers into api/package.json. Import getUserId/requireUser/getParamId/rateLimitResourceRoute from '@molecule/api-resource' instead.`,
            )
          }
        }
        const offsetSlice =
          /\b(?:perPage|limit)\s*:\s*(?:Math\.(?:min|max)\s*\(\s*)?(?:[\w.]+\.)?offset\s*\+|\bMath\.min\s*\(\s*(?:[\w.]+\.)?offset\s*\+\s*(?:[\w.]+\.)?(?:limit|perPage|pageSize)\b/.exec(
            stripped,
          )
        if (offsetSlice) {
          reportError(
            file,
            lineAt(stripped, offsetSlice.index),
            `Do not compute perPage/limit as offset + limit and slice in memory in ${relInSrc} — bound offset <= 10000 and paginate via page/perPage or SQL LIMIT/OFFSET.`,
          )
        }
        const rawLikePattern = /`%\$\{[^}\n]+\}%`/.exec(stripped)
        if (
          rawLikePattern &&
          /\bLIKE\b/i.test(stripped) &&
          !/\bESCAPE\b/i.test(stripped) &&
          !/\.replace\s*\(\s*\/[^/\n]*[%_]/.test(stripped)
        ) {
          reportError(
            file,
            lineAt(stripped, rawLikePattern.index),
            `SQL LIKE query in ${relInSrc} interpolates user input into '%\${...}%' without escaping wildcard characters ('%' and '_') — escape '\\', '%', and '_' before building the LIKE pattern and add ESCAPE '\\'.`,
          )
        }
        const searchNoPage =
          /\bsearch\s*(?:<[^>]*>)?\s*\([^()]{0,180}\{[^}]{0,160}\bperPage\s*:\s*(\d+)[^}]{0,160}\}/.exec(
            stripped,
          )
        if (searchNoPage && (!/\bpage\b/.test(searchNoPage[0]) || Number(searchNoPage[1]) >= 100)) {
          reportError(
            file,
            lineAt(stripped, searchNoPage.index),
            `search(..., { perPage: ${searchNoPage[1]} }) in ${relInSrc} silently truncates matches beyond ${searchNoPage[1]} — pass page/perPage bounded to the request page size instead of a fixed global hit cap.`,
          )
        }
        const unsafeGenericCast = /\bas\s+(?:Promise|Map|Set)\s*</.exec(stripped)
        if (unsafeGenericCast) {
          reportError(
            file,
            lineAt(stripped, unsafeGenericCast.index),
            `Avoid unsafe '${unsafeGenericCast[0]}...>' cast in ${relInSrc} — narrow nullability with an explicit guard or type the helper signature accurately.`,
          )
        }
        if (relInSrc !== 'handlers/auth.ts' && relInSrc !== 'handlers/index.ts') {
          const unsafeAsCast =
            /\b[a-zA-Z_$][\w$.?]*\s+as\s+(?!const\b|unknown\b|Error\b)[A-Z][A-Za-z0-9_]{2,}\b/.exec(
              stripped,
            )
          if (unsafeAsCast) {
            reportError(
              file,
              lineAt(stripped, unsafeAsCast.index),
              `Avoid unsafe type assertion '${unsafeAsCast[0]}' in ${relInSrc} — narrow with a runtime type guard or Zod schema instead of casting.`,
            )
          }
        }
        const nonNullAssert = /(?<![=!<>])(?:\b[a-zA-Z_$][\w$]*|\])!(?=\.|\[|(?:\s*[,;)]))/.exec(
          stripped,
        )
        if (nonNullAssert) {
          reportError(
            file,
            lineAt(stripped, nonNullAssert.index),
            `Avoid non-null assertion '${nonNullAssert[0]}' in ${relInSrc} — narrow nullability with an explicit guard (if (!value) ...) so TypeScript verifies safety.`,
          )
        }
        const sqliteOnly = /\b(?:json_each|instr)\s*\(/i.exec(stripped)
        if (sqliteOnly) {
          reportError(
            file,
            lineAt(stripped, sqliteOnly.index),
            `SQLite-only function ${sqliteOnly[0]} inside ${relInSrc} breaks swappable database bonds — use standard SQL (WHERE id IN (...) / LOWER(...) LIKE ...) or @molecule/api-search.`,
          )
        }
        const delIdx = /\bdeleteIndex\s*\(/.exec(stripped)
        if (delIdx) {
          reportError(
            file,
            lineAt(stripped, delIdx.index),
            `Do not call deleteIndex() in ${relInSrc} — SQLite FTS5 persists across restarts; deleting and rebuilding the full search index on cold start creates an O(N) startup hazard. Call createIndex() and update documents incrementally with indexDocument()/deleteDocument().`,
          )
        }
        if (/@molecule\/api-search\b/.test(stripped)) {
          const silentSearchCatch =
            /\btry\s*\{[\s\S]{0,360}?\b(?:indexDocument|deleteDocument|search)\s*\([\s\S]{0,180}?\}\s*catch\s*(?:\([^)]*\))?\s*\{([^{}]*)\}/.exec(
              stripped,
            )
          if (
            silentSearchCatch &&
            !/\blogger\.(?:error|warn)\b|\bthrow\b|\bnext\s*\(/.test(silentSearchCatch[1] ?? '')
          ) {
            reportError(
              file,
              lineAt(stripped, silentSearchCatch.index),
              `Do not silently swallow @molecule/api-search errors in ${relInSrc} — log with logger.error(...) before falling back or rethrowing so search index drift is visible to operators.`,
            )
          }
        }
        const dynCol = /["'`]\$\{[^}]*\b(?:field|key|col|column|prop)\b[^}]*\}["'`]\s*=\s*\$/i.exec(
          stripped,
        )
        if (
          dynCol &&
          !/\b(?:ALLOWED_|ALLOWLIST|COLUMN_MAP|ALLOWED_COLUMNS)\b|new\s+Set\s*\(/.test(stripped)
        ) {
          reportError(
            file,
            lineAt(stripped, dynCol.index),
            `Dynamic SQL column interpolation without an explicit allowlist in ${relInSrc} — construct SET clauses explicitly per validated field instead of interpolating object keys.`,
          )
        }
        const broadConstraint =
          /\.(?:startsWith|includes)\s*\(\s*['"]SQLITE_CONSTRAINT['"]\s*\)|===?\s*['"]SQLITE_CONSTRAINT['"]|\/[^/\n]*\|constraint\b[^/\n]*\//i.exec(
            stripped,
          )
        if (broadConstraint) {
          reportError(
            file,
            lineAt(stripped, broadConstraint.index),
            "Over-broad constraint match ('SQLITE_CONSTRAINT' / '|constraint') misclassifies foreign-key/CHECK/NOT NULL failures as 409 Conflict — match 'SQLITE_CONSTRAINT_UNIQUE' (and Postgres '23505') specifically.",
          )
        }
        const unsafeErrCast = /\(\s*(error|err)\s+as\s+\{[^}\n]{1,80}\}\s*\)\./.exec(stripped)
        if (unsafeErrCast) {
          const winStart = Math.max(0, unsafeErrCast.index - 220)
          const before = stripped.slice(winStart, unsafeErrCast.index)
          if (!/\btypeof\s+(?:error|err)\s*===\s*['"]object['"]|\binstanceof\b/.test(before)) {
            reportError(
              file,
              lineAt(stripped, unsafeErrCast.index),
              `Null-unsafe cast '(${unsafeErrCast[1]} as {...}).' throws TypeError when ${unsafeErrCast[1]} is null/primitive — guard with 'if (!${unsafeErrCast[1]} || typeof ${unsafeErrCast[1]} !== "object") return false' first.`,
            )
          }
        }
        if (relInSrc.startsWith('services/') || relInSrc.startsWith('repositories/')) {
          const expLeak = /from\s+['"]express['"]/.exec(stripped)
          if (expLeak) {
            reportError(
              file,
              lineAt(stripped, expLeak.index),
              `Express types/imports leaked into ${relInSrc} — keep HTTP request/response handling in api/src/handlers/ and pass plain typed values to services/repositories.`,
            )
          }
        }
        if (relInSrc.startsWith('services/')) {
          const dbInternalLeak = /\bgetPool\s*\(\s*\)|process\.env\.SQLITE_PATH\b/.exec(stripped)
          if (dbInternalLeak) {
            reportError(
              file,
              lineAt(stripped, dbInternalLeak.index),
              `Service ${relInSrc} accesses DB pool/path internals (${dbInternalLeak[0]}) — keep database configuration in api/src/bonds/ and persistence in repositories/ (@molecule/api-search-sqlite already memoizes createIndex() per pool).`,
            )
          }
          HANDLER_CATCH_BLOCK_RE.lastIndex = 0
          let svcCatch = HANDLER_CATCH_BLOCK_RE.exec(stripped)
          while (svcCatch) {
            const body = svcCatch[1] ?? ''
            if (
              /(?:\bfail\s*\(\s*400\b|\bstatus\s*:\s*400\b)/.test(body) &&
              !/\b(?:if|switch|instanceof|ZodError|UNIQUE|SQLITE_CONSTRAINT|23505)\b|\.(?:code|errno|issues)\b|\?/.test(
                body,
              )
            ) {
              reportError(
                file,
                lineAt(stripped, svcCatch.index),
                `Service catch block in ${relInSrc} maps all unexpected errors to HTTP 400 — let unexpected DB/infrastructure errors propagate as 500 and only map specific validation/constraint errors.`,
              )
              break
            }
            svcCatch = HANDLER_CATCH_BLOCK_RE.exec(stripped)
          }
          const svcLines = raw.split('\n').length
          const repoSibling = join(srcDir, 'repositories', basename(file))
          if (
            svcLines > 150 &&
            /@molecule\/api-database\b/.test(stripped) &&
            (!existsSync(join(srcDir, 'repositories')) || !existsSync(repoSibling))
          ) {
            reportError(
              file,
              1,
              `Fat service file (${svcLines} lines) mixes domain rules with direct SQL queries without a matching api/src/repositories/${basename(file)} — extract SQL/search persistence into api/src/repositories/.`,
            )
          } else if (
            existsSync(join(srcDir, 'repositories')) &&
            /@molecule\/api-database\b/.test(stripped) &&
            /\b(?:create|updateById|updateMany|deleteById|deleteMany|findById|findMany|findOne|query)\s*(?:<[^>]*>)?\s*\(/.test(
              stripped,
            )
          ) {
            reportError(
              file,
              1,
              `Service ${relInSrc} calls @molecule/api-database directly despite api/src/repositories/ existing — keep all database reads and writes inside repositories/ so persistence is not split across layers.`,
            )
          }
        }
        if (relInSrc.startsWith('repositories/')) {
          if (
            /\bownerId\b/.test(stripped) &&
            /\b(?:updateById|deleteById)\s*(?:<[^>]*>)?\s*\(/.test(stripped) &&
            !/\bwithTransaction\s*\(/.test(stripped)
          ) {
            const unsafeRepoWrite = /\b(?:updateById|deleteById)\s*(?:<[^>]*>)?\s*\(/.exec(stripped)
            if (unsafeRepoWrite) {
              reportError(
                file,
                lineAt(stripped, unsafeRepoWrite.index),
                `Repository ${relInSrc} mutates an owner-scoped table via ${unsafeRepoWrite[0]}...) without enforcing ownerId in SQL WHERE — use query('UPDATE/DELETE ... WHERE "id" = $1 AND "ownerId" = $2') or updateMany/deleteMany with both id and ownerId.`,
              )
            }
          }
          const listFnRe =
            /\bexport\s+(?:async\s+)?function\s+((?:list[A-Z]\w*|(?:find|get)[A-Z]\w*s))\s*\([^)]*\)[^{]*\{/g
          let lfn = listFnRe.exec(stripped)
          while (lfn) {
            const bodySlice = stripped.slice(lfn.index, lfn.index + 900)
            if (
              /\bSELECT\b[\s\S]{0,360}\bORDER\s+BY\b/i.test(bodySlice) &&
              !/\bLIMIT\b|\blimit\b|\bperPage\b/i.test(bodySlice)
            ) {
              reportError(
                file,
                lineAt(stripped, lfn.index),
                `Repository list query '${lfn[1]}' in ${relInSrc} omits LIMIT/OFFSET pagination — paginate list queries with bounded limit and offset.`,
              )
              break
            }
            lfn = listFnRe.exec(stripped)
          }
        }
        if (/SQLITE_CONSTRAINT_UNIQUE/.test(stripped) && !/['"]23505['"]/.test(stripped)) {
          reportError(
            file,
            1,
            `Unique-constraint check in ${relInSrc} matches SQLITE_CONSTRAINT_UNIQUE without PostgreSQL '23505' — handle both so swapping database bonds preserves 409 Conflict handling.`,
          )
        }
        if (
          /@molecule\/api-search\b/.test(stripped) &&
          /\bMath\.floor\s*\(\s*(?:[\w.]+\.)?offset\s*\//.test(stripped)
        ) {
          const floorMatch = /\bMath\.floor\s*\(\s*(?:[\w.]+\.)?offset\s*\//.exec(stripped)
          if (floorMatch) {
            reportError(
              file,
              lineAt(stripped, floorMatch.index),
              `Computing FTS search page as Math.floor(offset / limit) + 1 in ${relInSrc} drops or shifts rows for non-multiple offsets — paginate search via integer page/perPage directly or fetch the exact slice.`,
            )
          }
        }
        if (
          !deps.has('@molecule/api-search-sqlite') &&
          !deps.has('@molecule/api-search') &&
          /LOWER\s*\([^)\n]+\)\s+LIKE\b[^\n;]*\bOR\s+LOWER\s*\([^)\n]+\)\s+LIKE\b/i.test(stripped)
        ) {
          reportError(
            file,
            1,
            `Unindexed multi-column LOWER(...) LIKE full-table scan in ${relInSrc} — add and wire @molecule/api-search-sqlite (FTS5 via @molecule/api-search) for text search.`,
          )
        }
      }

      if (relInSrc.startsWith('middleware/') || relInSrc.startsWith('lib/')) {
        if (
          /rate[-_]?limit/i.test(basename(file)) &&
          /\bnew\s+Map\b/.test(stripped) &&
          !/@molecule\/api-(?:rate-limit|resource)\b/.test(stripped)
        ) {
          reportError(
            file,
            1,
            `Do not hand-roll an in-memory Map rate limiter in ${relInSrc} — it leaks memory and bypasses the swappable @molecule/api-rate-limit bond. Use rateLimitResourceRoute('resource:write', getUserId) from @molecule/api-resource.`,
          )
        }
      }
      if (relInSrc.startsWith('lib/') || relInSrc.startsWith('utils/')) {
        const helper500Lib =
          /\bfunction\s+\w*Error\w*\s*\([^)]*\)[^{]*\{[\s\S]{0,600}?\.status\(\s*500\s*\)[\s\S]{0,200}?\}/.exec(
            stripped,
          )
        if (helper500Lib && !/\blogger\.error\b|\bnext\s*\(/.test(helper500Lib[0])) {
          reportError(
            file,
            lineAt(stripped, helper500Lib.index),
            `Error helper in ${relInSrc} returns HTTP 500 without calling logger.error(error) or next(error) — production 500s would be invisible in logs.`,
          )
        }
        const dynErrLib =
          /\bfunction\s+\w*Error\w*\s*\([^)]*\)[^{]*\{[\s\S]{0,600}?\.status\s*\(\s*\w+\.(?:status|statusCode)\s*\)[\s\S]{0,200}?\}/.exec(
            stripped,
          )
        if (
          dynErrLib &&
          !/\blogger\.error\b|\bnext\s*\(/.test(dynErrLib[0]) &&
          (/\binstanceof\s+\w*Error\b|\b500\b/.test(dynErrLib[0]) ||
            (existsSync(join(srcDir, 'services')) &&
              walkFiles(
                join(srcDir, 'services'),
                (_, n) => /\.[cm]?[jt]s$/.test(n) && !TEST_FILE_RE.test(n),
              ).some((sf) =>
                /\bnew\s+\w*HttpError\s*\(\s*500\b|\bstatus\s*:\s*500\b/.test(
                  readFileSync(sf, 'utf8'),
                ),
              )))
        ) {
          reportError(
            file,
            lineAt(stripped, dynErrLib.index),
            `Error helper in ${relInSrc} forwards error status (including 500) without calling logger.error(...) or next(error) — log 5xx errors with logger.error before responding so production failures stay visible.`,
          )
        }
      }

      if (
        relInSrc.startsWith('handlers/') &&
        relInSrc !== 'handlers/index.ts' &&
        relInSrc !== 'handlers/auth.ts'
      ) {
        const hasRateLimitPkg = [...deps].some(
          (d) => d.startsWith('@molecule/api-rate-limit') || d.startsWith('@molecule/api-resource'),
        )
        if (
          hasRateLimitPkg &&
          /\.\s*(?:post|put|patch|delete)\s*\(\s*['"`]\//.test(stripped) &&
          !/\b(?:rateLimit|rateLimitResourceRoute|Limiter|createRateLimiter)\b/.test(stripped)
        ) {
          reportError(
            file,
            1,
            'Domain write handler defines POST/PUT/PATCH/DELETE routes without rate limiting — wire rateLimitResourceRoute() from @molecule/api-resource (or @molecule/api-rate-limit).',
          )
        }
        const unboundedPag =
          /\b(offset|page)\s*:\s*z\.coerce\.number\s*\(\s*\)[^\n;,}]{0,120}\.min\s*\(\s*[01]\s*\)[^\n;,}]{0,80}(?=[,}\n;])/.exec(
            stripped,
          )
        if (unboundedPag && !/\.max\s*\(/.test(unboundedPag[0])) {
          reportError(
            file,
            lineAt(stripped, unboundedPag.index),
            `Zod ${unboundedPag[1]} query schema omits a .max(...) upper bound — add .max(10000) to prevent deep-pagination DoS.`,
          )
        }
        const patchCreateSchema =
          /\.patch\s*\([\s\S]{0,420}?\bcreate[A-Z]\w*Schema\.safeParse\s*\(/.exec(stripped)
        if (patchCreateSchema) {
          reportError(
            file,
            lineAt(stripped, patchCreateSchema.index),
            'PATCH handler validates with a full create schema instead of a .partial() update schema — PATCH must update only provided fields without overwriting omitted fields.',
          )
        }
        if (/\b(?:requireUser|getUserId|verifySession)\b/.test(stripped)) {
          const rlMissingActor = /\brateLimitResourceRoute\s*\(\s*['"][^'"]+['"]\s*\)/.exec(
            stripped,
          )
          if (rlMissingActor) {
            reportError(
              file,
              lineAt(stripped, rlMissingActor.index),
              "rateLimitResourceRoute(...) omits its second key-extractor argument (getUserId) on an authenticated handler — pass rateLimitResourceRoute('resource:write', getUserId) so authenticated users do not share one IP rate-limit bucket.",
            )
          }
        }
        // Catch handler catch blocks that silently swallow 500s or unconditionally mask all errors as 409.
        HANDLER_CATCH_BLOCK_RE.lastIndex = 0
        let catchMatch = HANDLER_CATCH_BLOCK_RE.exec(stripped)
        while (catchMatch) {
          const body = catchMatch[1] ?? ''
          if (/\.status\(\s*500\s*\)/.test(body) && !/\blogger\.error\b|\bnext\s*\(/.test(body)) {
            reportError(
              file,
              lineAt(stripped, catchMatch.index),
              'Handler catch block returns HTTP 500 without logging or forwarding — call next(error) or logger.error(...) so server failures are never silently dropped.',
            )
          } else if (
            /\.status\(\s*409\s*\)/.test(body) &&
            !/\b(?:if|switch|instanceof|UNIQUE|SQLITE_CONSTRAINT)\b|\.(?:code|errno|message|statusCode)\b|\?/.test(
              body,
            )
          ) {
            reportError(
              file,
              lineAt(stripped, catchMatch.index),
              'Catch block unconditionally returns 409 Conflict for all errors — inspect the specific conflict/constraint error and forward unexpected failures to next(error).',
            )
          }
          catchMatch = HANDLER_CATCH_BLOCK_RE.exec(stripped)
        }

        // Catch local error-sender helpers inside handlers that drop 500 error logs.
        const helper500Match =
          /\bfunction\s+\w*Error\w*\s*\([^)]*\)[^{]*\{[\s\S]{0,400}?\.status\(\s*500\s*\)[\s\S]{0,200}?\}/.exec(
            stripped,
          )
        if (helper500Match && !/\blogger\.error\b|\bnext\s*\(/.test(helper500Match[0])) {
          reportError(
            file,
            lineAt(stripped, helper500Match.index),
            'Local handler error helper returns HTTP 500 without logging or forwarding — call next(error) or logger.error(...) before responding.',
          )
        }
        const dynErrHandler =
          /\bfunction\s+\w*Error\w*\s*\([^)]*\)[^{]*\{[\s\S]{0,600}?\.status\s*\(\s*\w+\.(?:status|statusCode)\s*\)[\s\S]{0,200}?\}/.exec(
            stripped,
          )
        if (
          dynErrHandler &&
          !/\blogger\.error\b|\bnext\s*\(/.test(dynErrHandler[0]) &&
          (/\binstanceof\s+\w*Error\b|\b500\b/.test(dynErrHandler[0]) ||
            (existsSync(join(srcDir, 'services')) &&
              walkFiles(
                join(srcDir, 'services'),
                (_, n) => /\.[cm]?[jt]s$/.test(n) && !TEST_FILE_RE.test(n),
              ).some((sf) =>
                /\bnew\s+\w*HttpError\s*\(\s*500\b|\bstatus\s*:\s*500\b/.test(
                  readFileSync(sf, 'utf8'),
                ),
              )))
        ) {
          reportError(
            file,
            lineAt(stripped, dynErrHandler.index),
            `Error helper in ${relInSrc} forwards error status (including 500) without calling logger.error(...) or next(error) — log 5xx errors with logger.error before responding so production failures stay visible.`,
          )
        }

        // Catch fat unlayered handlers mixing HTTP routing and direct DB queries with no services/ or bypassing services/repositories.
        const lineCount = raw.split('\n').length
        if (
          lineCount > 180 &&
          /@molecule\/api-database\b/.test(stripped) &&
          !existsSync(join(srcDir, 'services'))
        ) {
          reportError(
            file,
            1,
            `Fat API handler (${lineCount} lines) mixes HTTP routing with direct database queries with no api/src/services/ layer — extract domain rules into api/src/services/ and DB/search persistence into api/src/repositories/.`,
          )
        }
        if (
          /@molecule\/api-database\b/.test(stripped) &&
          (existsSync(join(srcDir, 'services')) || existsSync(join(srcDir, 'repositories')))
        ) {
          reportError(
            file,
            1,
            'API handler imports @molecule/api-database directly despite api/src/services/ or api/src/repositories/ existing — move SQL queries into repositories and call services so handlers stay thin HTTP adapters.',
          )
        }
        if (
          existsSync(join(srcDir, 'services')) &&
          /from\s+['"]\.\.?\/repositories\//.test(stripped)
        ) {
          reportError(
            file,
            1,
            'API handler imports directly from ../repositories/ despite api/src/services/ existing — route both reads and writes through api/src/services/ so layering stays consistent.',
          )
        }
        const json204 = /\.status\s*\(\s*204\s*\)\s*\.json\s*\(/.exec(stripped)
        if (json204) {
          reportError(
            file,
            lineAt(stripped, json204.index),
            'HTTP 204 No Content must not send a JSON body — use res.status(204).end().',
          )
        }
        const rawHandlerCast =
          /(?:\braw\b|\bvalue\b|\bval\b|\bparam\b)\s+as\s+[A-Z][A-Za-z0-9_]+/.exec(stripped)
        if (rawHandlerCast) {
          reportError(
            file,
            lineAt(stripped, rawHandlerCast.index),
            `Avoid unchecked '${rawHandlerCast[0]}' cast in ${relInSrc} — validate query/request values with a Zod schema (.safeParse) so invalid inputs return 400.`,
          )
        }
        if (deps.has('@molecule/api-resource')) {
          const dupRequireAuth =
            /\bfunction\s+require(?:Caller|Auth|Authenticated|Session|Member)\s*\(/.exec(stripped)
          if (dupRequireAuth) {
            reportError(
              file,
              lineAt(stripped, dupRequireAuth.index),
              `Do not hand-roll '${dupRequireAuth[0].trim()}...)' in ${relInSrc} — import requireUser(res) from '@molecule/api-resource'.`,
            )
          }
        }
        const rawZodIssues =
          /\.json\s*\([^)\n]{0,160}(?:\bissues\s*:\s*[\w.?]+\.issues\b|\.error\.issues\b|\.error\.flatten\s*\(\s*\))/.exec(
            stripped,
          )
        if (rawZodIssues) {
          reportError(
            file,
            lineAt(stripped, rawZodIssues.index),
            `Handler leaks raw Zod validation error structure in ${relInSrc} — return a clean { error: message } string (e.g. parsed.error.issues[0]?.message ?? 'Invalid input.') or use sendValidationError().`,
          )
        }
        const scopeMine =
          /\bscope\s*===\s*['"]mine['"]|\bmine\s*===\s*(?:['"]1['"]|['"]true['"]|true)\b/.exec(
            stripped,
          )
        if (scopeMine) {
          const slice = stripped.slice(Math.max(0, scopeMine.index - 220), scopeMine.index + 420)
          if (!/\b401\b|\bsendUnauthorized\b|\brequireUser\b/.test(slice)) {
            reportError(
              file,
              lineAt(stripped, scopeMine.index),
              `Handler accepts '${scopeMine[0]}' without returning 401 Unauthorized for unauthenticated callers — check userId and return 401 instead of an empty 200 list.`,
            )
          }
        }
      }
    }
  }

  // Enforce shared API contracts when contracts.ts / types/api.d.ts exist and custom domain code was written.
  if (hasMoleculeApi) {
    const contractsFile = join(srcDir, 'types', 'contracts.ts')
    if (existsSync(contractsFile)) {
      const customHandlers = walkFiles(
        join(srcDir, 'handlers'),
        (_, name) =>
          /\.[cm]?[jt]s$/.test(name) &&
          !TEST_FILE_RE.test(name) &&
          name !== 'index.ts' &&
          name !== 'auth.ts',
      )
        .filter(inScope)
        // Scaffolded wrappers around @molecule/api-resource-* packages use those
        // packages' own exported types rather than custom DTOs in contracts.ts.
        .filter((f) => !/from\s+['"]@molecule\/api-resource-/.test(readFileSync(f, 'utf8')))
      if (customHandlers.length > 0) {
        const apiDomainFiles = walkFiles(
          srcDir,
          (rel, name) =>
            /\.[cm]?[jt]s$/.test(name) &&
            !TEST_FILE_RE.test(name) &&
            (rel.startsWith('handlers/') ||
              rel.startsWith('services/') ||
              rel.startsWith('repositories/')),
        )
        const usesContracts = apiDomainFiles.some((f) =>
          /from\s+['"][^'"]*types\/contracts(?:\.js)?['"]/.test(readFileSync(f, 'utf8')),
        )
        if (!usesContracts) {
          reportError(
            contractsFile,
            1,
            'api/src/types/contracts.ts is unused — define shared request/response DTOs in api/src/types/contracts.ts and import them in your API handlers/services (and in app/src via types/api) instead of duplicating types.',
          )
        }
      }
    }
    const searchBonds = walkFiles(join(srcDir, 'bonds'), (_, name) =>
      /^(?:api-)?search-.*\.[cm]?[jt]s$/.test(name),
    )
    const hasSearchCap =
      searchBonds.length > 0 ||
      deps.has('@molecule/api-search-sqlite') ||
      deps.has('@molecule/api-search')
    if (hasSearchCap && !deps.has('@molecule/api-resource-article')) {
      const customHandlers = walkFiles(
        join(srcDir, 'handlers'),
        (_, name) =>
          /\.[cm]?[jt]s$/.test(name) &&
          !TEST_FILE_RE.test(name) &&
          name !== 'index.ts' &&
          name !== 'auth.ts',
      )
        .filter(inScope)
        // Scaffolded wrappers around @molecule/api-resource-* packages use those
        // packages' own exported types rather than custom DTOs in contracts.ts.
        .filter((f) => !/from\s+['"]@molecule\/api-resource-/.test(readFileSync(f, 'utf8')))
      if (customHandlers.length > 0) {
        const apiDomainFiles = walkFiles(
          srcDir,
          (rel, name) =>
            /\.[cm]?[jt]s$/.test(name) &&
            !TEST_FILE_RE.test(name) &&
            (rel.startsWith('handlers/') ||
              rel.startsWith('services/') ||
              rel.startsWith('repositories/')),
        )
        const usesSearch = apiDomainFiles.some((f) =>
          /@molecule\/api-search\b/.test(readFileSync(f, 'utf8')),
        )
        if (!usesSearch) {
          reportError(
            searchBonds[0] ?? join(dir, 'package.json'),
            1,
            'Search provider bond (@molecule/api-search-sqlite) is installed/wired in api/src/bonds/ but never used — call search/indexDocument/deleteDocument from @molecule/api-search in your repository/service instead of unindexed LIKE table scans.',
          )
        }
      }
    }
  }

  if (hasMoleculeReact) {
    const appManifestPath = join(dir, 'package.json')
    if (existsSync(appManifestPath)) {
      try {
        const appManifest = JSON.parse(readFileSync(appManifestPath, 'utf8')) as {
          dependencies?: Record<string, string>
          devDependencies?: Record<string, string>
        }
        const dpVer = appManifest.dependencies?.dompurify ?? appManifest.devDependencies?.dompurify
        if (typeof dpVer === 'string' && /^\D*3\.(?:[0-3]\.|4\.(?:[0-9]|1[0-7])\b)/.test(dpVer)) {
          reportError(
            appManifestPath,
            1,
            `Pinned dompurify@${dpVer} has a moderate XSS advisory (GHSA-qm7q-q8h9-jg8q) that fails npm audit — upgrade to dompurify 3.5.1 or render Markdown safely as React elements.`,
          )
        }
        const allAppDeps = {
          ...(appManifest.dependencies ?? {}),
          ...(appManifest.devDependencies ?? {}),
        }
        if (
          ('@testing-library/react' in allAppDeps || '@testing-library/user-event' in allAppDeps) &&
          !('@testing-library/dom' in allAppDeps)
        ) {
          reportError(
            appManifestPath,
            1,
            'app/package.json declares @testing-library/react or @testing-library/user-event without its required peer "@testing-library/dom": "10.4.2" — exported projects use legacy-peer-deps=true and will fail npm test/tsc unless @testing-library/dom is listed in devDependencies.',
          )
        }
      } catch (_error) {
        // Invalid package.json is handled elsewhere.
      }
    }
    const apiDtsFile = join(srcDir, 'types', 'api.d.ts')
    const apiTsFile = join(srcDir, 'types', 'api.ts')
    if (existsSync(apiDtsFile) && existsSync(apiTsFile)) {
      reportError(
        apiTsFile,
        1,
        'app/src/types/api.ts shadows the shared app/src/types/api.d.ts bridge — delete api.ts and re-export all shared DTOs from api/src/types/contracts.ts via api.d.ts.',
      )
    }
    const contractsFile = join(root, 'api', 'src', 'types', 'contracts.ts')
    const inScopePages = codeFiles.filter(
      (f) => !TEST_FILE_RE.test(f) && relative(srcDir, f).replace(/\\/g, '/').startsWith('pages/'),
    )
    if (existsSync(apiDtsFile) && existsSync(contractsFile) && inScopePages.length > 0) {
      const allAppCode = walkFiles(
        srcDir,
        (_, name) => /\.[cm]?[jt]sx?$/.test(name) && !TEST_FILE_RE.test(name),
      )
      const importsApiTypes = allAppCode.some((f) =>
        /from\s+['"][^'"]*types\/api(?:\.js)?['"]/.test(readFileSync(f, 'utf8')),
      )
      if (!importsApiTypes) {
        reportError(
          apiDtsFile,
          1,
          'Frontend never imports shared API contracts from app/src/types/api — import shared request/response DTOs from types/api instead of duplicating backend interfaces.',
        )
      }
      const hasBaseUrlKey = allAppCode.some((f) =>
        /\bkey\s*:\s*\[\s*http\.baseURL\b/.test(
          stripCommentsPreservingLines(readFileSync(f, 'utf8')),
        ),
      )
      if (hasBaseUrlKey) {
        for (const f of allAppCode) {
          const s = stripCommentsPreservingLines(readFileSync(f, 'utf8'))
          const inv = /\.invalidate\s*\(\s*\[\s*['"]/.exec(s)
          if (inv) {
            reportError(
              f,
              lineAt(s, inv.index),
              'Query cache invalidation prefix does not match [http.baseURL, ...] query keys — drop http.baseURL from useQuery keys (start with the resource noun) or include http.baseURL in invalidate().',
            )
            break
          }
        }
      }
    }

    // Reject vacuous 0-test frontend suites when package.json declares a test script and pages were written.
    const appPkgPath = join(dir, 'package.json')
    let hasTestScript = false
    if (existsSync(appPkgPath)) {
      try {
        const pkg = JSON.parse(readFileSync(appPkgPath, 'utf8')) as {
          scripts?: Record<string, string>
        }
        hasTestScript = Boolean(pkg.scripts?.test)
      } catch (_error) {
        hasTestScript = false
      }
    }
    if (hasTestScript && inScopePages.length > 0) {
      const allUiTestFiles = walkFiles(
        srcDir,
        (_, name) => /\.[cm]?[jt]sx?$/.test(name) && TEST_FILE_RE.test(name),
      )
      if (allUiTestFiles.length === 0) {
        reportError(
          inScopePages[0],
          1,
          'No frontend unit test files found in app/src/ (vitest would exit 0 vacuously) — add a Vitest + jsdom test that mounts the app with createRoot() and act() to exercise pages, forms, and error/retry states.',
        )
      }
    }

    // Catch missing 404 route, missing header navigation / aria-current="page", and duplicate <nav>.
    const appTsxFile = join(srcDir, 'App.tsx')
    if (existsSync(appTsxFile)) {
      const appSrc = stripCommentsPreservingLines(readFileSync(appTsxFile, 'utf8'))
      const routeCount = (appSrc.match(/\bpath\s*[:=]/g) ?? []).length
      if (inScope(appTsxFile)) {
        if (routeCount > 0 && !/path\s*[:=]\s*['"]\*['"]/.test(appSrc)) {
          reportError(
            appTsxFile,
            1,
            "App.tsx defines routes without a catch-all '*' 404 route — add a fallback NotFound route.",
          )
        }
        const privateRootRoute =
          /path\s*:\s*['"]\/['"][^}]{0,120}access\s*:\s*['"]private['"]|access\s*:\s*['"]private['"][^}]{0,120}path\s*:\s*['"]\/['"]/.exec(
            appSrc,
          )
        if (privateRootRoute && existsSync(join(root, 'api', 'src', 'handlers'))) {
          const publicApiHandlers = walkFiles(
            join(root, 'api', 'src', 'handlers'),
            (_, name) =>
              /\.[cm]?[jt]s$/.test(name) &&
              !TEST_FILE_RE.test(name) &&
              name !== 'index.ts' &&
              name !== 'auth.ts',
          )
          const hasPublicCatalogGet = publicApiHandlers.some((hf) => {
            const hs = stripCommentsPreservingLines(readFileSync(hf, 'utf8'))
            const gm = /\.get\s*\(\s*['"]\/['"]\s*,([\s\S]{0,260})/.exec(hs)
            const body = gm?.[1] ?? ''
            return Boolean(
              gm &&
              !/\b(?:requireUser|verifySession)\b/.test(body) &&
              !/\bgetUserId\b[\s\S]{0,140}\.status\s*\(\s*401\s*\)/.test(body),
            )
          })
          if (hasPublicCatalogGet) {
            reportError(
              appTsxFile,
              lineAt(appSrc, privateRootRoute.index),
              "App.tsx marks path: '/' as access: 'private' even though the catalog API GET / endpoint is public — keep '/' public (access: 'public') so visitors can browse and search without signing in first.",
            )
          }
        }
      }
      const headerTsxFile = join(srcDir, 'components', 'Header.tsx')
      if (routeCount >= 3 && existsSync(headerTsxFile) && inScope(headerTsxFile)) {
        const hdrSrc = stripCommentsPreservingLines(readFileSync(headerTsxFile, 'utf8'))
        if (!/<(?:Link|NavLink|a)\b|\bnavigation\s*=/.test(hdrSrc)) {
          reportError(
            headerTsxFile,
            1,
            'Header.tsx renders no navigation links (<Link>/<NavLink> or AppHeader navigation prop) despite multiple routes in App.tsx — add primary navigation links to the header.',
          )
        } else if (!/<NavLink\b|aria-current/.test(hdrSrc)) {
          reportError(
            headerTsxFile,
            1,
            'Header.tsx navigation links omit aria-current="page" — mark the active route with aria-current={pathname === to ? "page" : undefined} or use <NavLink>.',
          )
        }
        const rawInternalAnchor = /<a\b[^>]*\bhref\s*=\s*['"]\/(?!\/)[^'"]*['"]/.exec(hdrSrc)
        if (rawInternalAnchor) {
          reportError(
            headerTsxFile,
            lineAt(hdrSrc, rawInternalAnchor.index),
            "Header.tsx uses native <a href='/...'> for internal navigation (causes full-page reloads) — use <Link to='/...'> from '@molecule/app-routing-react-router' or AppHeader navigation prop.",
          )
        }
        const hiddenHeaderNav =
          /\bhidden\b[^'"`\n]{0,60}\b(?:sm|md|lg):(?:block|flex|inline-flex)\b/.exec(hdrSrc)
        if (
          hiddenHeaderNav &&
          !/\b(?:menuOpen|mobileMenu|drawer|MobileNav|aria-expanded)\b/i.test(hdrSrc)
        ) {
          reportError(
            headerTsxFile,
            lineAt(hdrSrc, hiddenHeaderNav.index),
            'Header.tsx hides primary navigation on mobile (hidden ... sm:/md:/lg:) without a mobile menu toggle — keep nav links visible/wrapped on small viewports or wire an accessible mobile menu button.',
          )
        }
        if (
          !isStatic &&
          /<AppHeader\b/.test(hdrSrc) &&
          /<nav\b/.test(hdrSrc) &&
          !/\bnavigation\s*=/.test(hdrSrc)
        ) {
          reportError(
            headerTsxFile,
            1,
            "Header.tsx renders a custom <nav> alongside <AppHeader> instead of passing AppHeader's navigation prop — pass navigation={{ label, links }} directly to <AppHeader> so desktop and mobile navigation stay consistent.",
          )
        }
        const themeCssFile = join(srcDir, 'theme.css')
        if (
          /\bthemeToggle\s*=\s*\{\s*null\s*\}/.test(hdrSrc) &&
          existsSync(themeCssFile) &&
          hasDarkThemeSelector(readFileSync(themeCssFile, 'utf8'))
        ) {
          reportError(
            headerTsxFile,
            1,
            'Header.tsx disables themeToggle={null} while theme.css defines a dark-mode selector ([data-mol-mode="dark"], [data-theme="dark"], .dark, or prefers-color-scheme: dark): remove themeToggle={null} so users can switch light/dark mode, or remove the dark-mode rule from theme.css if the app is single-theme.',
          )
        }
        const layoutTsxFile = join(srcDir, 'components', 'AppLayout.tsx')
        if (existsSync(layoutTsxFile)) {
          const laySrc = stripCommentsPreservingLines(readFileSync(layoutTsxFile, 'utf8'))
          if (/<nav\b/.test(hdrSrc) && /<nav\b/.test(laySrc)) {
            reportError(
              layoutTsxFile,
              1,
              'Both Header.tsx and AppLayout.tsx render <nav> landmarks simultaneously — use AppHeader navigation={{ label, links: { "/path": { children: ... } } }} in Header.tsx instead of duplicating a second <nav> in AppLayout.tsx.',
            )
          }
        }
      }
    }

    // Cross-stack check: when custom API handlers expose DELETE routes, verify app/src wires at least one HTTP DELETE call.
    const apiHandlersDir = join(root, 'api', 'src', 'handlers')
    if (inScopePages.length > 0 && existsSync(apiHandlersDir)) {
      const customApiHandlers = walkFiles(
        apiHandlersDir,
        (_, name) =>
          /\.[cm]?[jt]s$/.test(name) &&
          !TEST_FILE_RE.test(name) &&
          name !== 'index.ts' &&
          name !== 'auth.ts',
      )
      const apiExposesDelete = customApiHandlers.some((hf) =>
        /\.delete\s*\(|method\s*:\s*['"]delete['"]/i.test(
          stripCommentsPreservingLines(readFileSync(hf, 'utf8')),
        ),
      )
      if (apiExposesDelete) {
        const allAppCodeFiles = walkFiles(
          srcDir,
          (_, name) => /\.[cm]?[jt]sx?$/.test(name) && !TEST_FILE_RE.test(name),
        )
        const appCallsDelete = allAppCodeFiles.some((f) =>
          /(?:\b(?:http|httpClient|client|api|axios)\b|getClient\s*\(\s*\))\s*\.delete\s*(?:<[^>]*>)?\s*\(|\bmethod\s*:\s*['"]DELETE['"]/i.test(
            stripCommentsPreservingLines(readFileSync(f, 'utf8')),
          ),
        )
        if (!appCallsDelete) {
          reportError(
            existsSync(appTsxFile) ? appTsxFile : inScopePages[0],
            1,
            'API handlers expose DELETE endpoints, but no file in app/src/ ever calls HTTP DELETE — wire user-facing delete actions (with inline two-step confirmation) into the UI.',
          )
        }
      }
    }

    // Reject untouched placeholder <title>Project</title> in app/index.html once custom pages exist.
    const indexHtml = join(dir, 'index.html')
    if (inScopePages.length > 0 && existsSync(indexHtml)) {
      const html = readFileSync(indexHtml, 'utf8')
      const titleMatch = PLACEHOLDER_HTML_TITLE_RE.exec(html)
      if (titleMatch) {
        reportError(
          indexHtml,
          lineAt(html, titleMatch.index),
          `app/index.html still has placeholder '${titleMatch[0]}' — set the real application title.`,
        )
      }
    }
  }

  if (hasMoleculeUi && !isStatic) {
    const cssFiles = walkFiles(
      srcDir,
      (rel, name) =>
        name.endsWith('.css') &&
        name !== 'index.css' &&
        name !== 'theme.css' &&
        !name.startsWith('generated-') &&
        !rel.startsWith('supplied-styles/'),
    ).filter(inScope)
    for (const file of cssFiles) {
      const css = readFileSync(file, 'utf8')
      const lines = css.split('\n').length
      if (lines > 150) {
        reportError(
          file,
          1,
          `Large custom stylesheet (${lines} lines) bypasses ClassMap/UI kit — use @molecule/app-ui-react components and getClassMap() tokens.`,
        )
      } else {
        const strippedCss = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
        const colorMatch = HARDCODED_CSS_COLOR_RE.exec(strippedCss)
        if (colorMatch) {
          reportError(
            file,
            lineAt(strippedCss, colorMatch.index),
            'Custom stylesheet hardcodes raw RGB/hex colors that break dark mode — style with @molecule/app-ui-react components, getClassMap(), or CSS variables in theme.css.',
          )
        } else {
          const customClassMatch = /\.[a-zA-Z_-][\w-]*\s*[,{]/.exec(strippedCss)
          if (customClassMatch) {
            reportError(
              file,
              lineAt(strippedCss, customClassMatch.index),
              'Custom page/component stylesheet defines bespoke CSS classes outside theme.css — style with @molecule/app-ui-react components and getClassMap() tokens (theme.css holds only design-token variables).',
            )
          }
        }
      }
    }
  }

  if (hasMoleculeReact && !isStatic && scannedTestFiles.length > 0) {
    const allUiTestAndHelperFiles = walkFiles(
      srcDir,
      (rel, name) =>
        /\.[cm]?[jt]sx?$/.test(name) && (TEST_FILE_RE.test(name) || TEST_HELPER_DIR_RE.test(rel)),
    )
    const mountsComponent = allUiTestAndHelperFiles.some((file) =>
      /\b(?:createRoot|mountApp|render(?:[A-Z]\w*)?)\s*\(/.test(
        stripCommentsPreservingLines(readFileSync(file, 'utf8')),
      ),
    )
    if (!mountsComponent) {
      reportError(
        scannedTestFiles[0].file,
        1,
        'Frontend test suite never mounts a React component: mount the app with createRoot() (or import renderApp from ../test-utils/renderApp.js) and act() in jsdom to exercise pages, forms, and error/retry states.',
      )
    } else {
      const uiTestEntries = allUiTestAndHelperFiles.map((file) => ({
        file,
        src: stripCommentsPreservingLines(readFileSync(file, 'utf8')),
      }))
      const duplicateCreateRootFiles = uiTestEntries.filter(
        (e) => TEST_FILE_RE.test(basename(e.file)) && /\bcreateRoot\s*\(/.test(e.src),
      )
      if (duplicateCreateRootFiles.length >= 3) {
        reportError(
          duplicateCreateRootFiles[0].file,
          1,
          `${duplicateCreateRootFiles.length} frontend test files each repeat local createRoot() mount boilerplate — extract one shared mount helper (e.g. app/src/test-utils/renderApp.tsx) and import it across tests.`,
        )
      }
      const combinedUiTests = uiTestEntries.map((e) => e.src).join('\n')
      const mountedUiTests = uiTestEntries
        .filter((e) => /\b(?:createRoot|mountApp|render(?:[A-Z]\w*)?)\s*\(/.test(e.src))
        .map((e) => e.src)
        .join('\n')
      const hasInteraction =
        /\b(?:fireEvent|userEvent|dispatchEvent)\b|\.click\s*\(|\.submit\s*\(/.test(combinedUiTests)
      if (!hasInteraction) {
        reportError(
          scannedTestFiles[0].file,
          1,
          'Frontend unit tests only statically mount components without simulating user interactions — add click/submit/input interaction assertions (and error/retry assertions) via dispatchEvent/click/fireEvent.',
        )
      }
      const domainPages = walkFiles(
        join(srcDir, 'pages'),
        (_, name) =>
          /\.[cm]?[jt]sx?$/.test(name) &&
          !TEST_FILE_RE.test(name) &&
          ![
            'Home.tsx',
            'Login.tsx',
            'Signup.tsx',
            'AuthCallback.tsx',
            'Settings.tsx',
            'About.tsx',
            'NotFound.tsx',
          ].includes(name),
      ).map((p) => basename(p, p.slice(p.lastIndexOf('.'))))
      if (domainPages.length >= 1) {
        const pageNoun = domainPages.length === 1 ? 'domain page' : 'domain pages'
        const minUiCases = domainPages.length >= 3 ? 4 : 3
        const testCaseCount = (mountedUiTests.match(/\b(?:it|test)\s*(?:\.\w+\s*)?\(/g) ?? [])
          .length
        if (testCaseCount > 0 && testCaseCount < minUiCases) {
          reportError(
            scannedTestFiles[0].file,
            1,
            `Frontend unit suite has only ${testCaseCount} test case(s) across ${domainPages.length} ${pageNoun} — add at least ${minUiCases} interactive tests covering core pages, form/action flows, and error/retry recovery.`,
          )
        }
        const mountsRoutedApp = /<App\b/.test(mountedUiTests)
        if (
          /\bfetch\b/.test(mountedUiTests) &&
          /\bstatus\s*:\s*401\b/.test(mountedUiTests) &&
          !/\b(?:status\s*:\s*20[01]|ok\s*:\s*true|jsonResponse\s*\(|mockResponse\s*\(|Response\.json\s*\()|new\s+Response\s*\([^)]*(?:200|201)/i.test(
            mountedUiTests,
          )
        ) {
          reportError(
            scannedTestFiles[0].file,
            1,
            'Frontend unit tests stub fetch to return only 401 Unauthorized without exercising authenticated 200/201 UI flows — add interactive tests covering authenticated browsing, search, form submission, and action/error recovery.',
          )
        }
        const covered = domainPages.filter((n) => new RegExp(`\\b${n}\\b`).test(mountedUiTests))
        if (mountsRoutedApp) {
          const navSnippets: string[] = [
            ...(mountedUiTests.match(
              /(?:initialEntries\s*[:=]\s*\{?\s*\[[^\]]*\]|(?:pushState|replaceState|navigate)\s*\([^)]*\))/g,
            ) ?? []),
          ]
          // Resolve local and cross-file imported helper functions wrapping `initialEntries={[param]}`,
          // matching exact relative module paths and named/aliased/default bindings.
          const helperRe =
            /(?:(?:async\s+)?function\s+(\w+)|(?:const|let)\s+(\w+)\s*=\s*(?:async\s*)?)\s*\(\s*(\w+)[^)]*\)(?:[^{=>]*=>|[^{]*\{)[\s\S]{0,600}?initialEntries\s*[:=]\s*\{?\s*\[\s*\3\b/g
          const normalizeModuleKey = (filePath: string): string =>
            filePath.replace(/\\/g, '/').replace(/\.(?:[cm]?[jt]sx?)$/, '')
          const exportedHelpersByModule = new Map<
            string,
            { named: Set<string>; hasDefault: boolean }
          >()
          const localHelpersByFile = new Map<string, Set<string>>()
          for (const entry of uiTestEntries) {
            const fileHelpers = new Set<string>()
            const named = new Set<string>()
            let hasDefault = false
            for (const hm of entry.src.matchAll(helperRe)) {
              const fnName = hm[1] ?? hm[2]
              if (!fnName) continue
              fileHelpers.add(fnName)
              const before = entry.src.slice(Math.max(0, (hm.index ?? 0) - 24), hm.index ?? 0)
              if (/\bexport\s+default\s+$/.test(before)) {
                hasDefault = true
              } else if (/\bexport\s+$/.test(before)) {
                named.add(fnName)
              }
              for (const expBlock of entry.src.matchAll(/\bexport\s*\{([^}]+)\}/g)) {
                for (const rawItem of expBlock[1]!.split(',')) {
                  const item = rawItem.trim()
                  const alias = new RegExp(`^${fnName}\\s+as\\s+(\\w+)$`).exec(item)
                  if (alias?.[1]) {
                    if (alias[1] === 'default') hasDefault = true
                    else named.add(alias[1])
                  } else if (item === fnName) {
                    named.add(fnName)
                  }
                }
              }
              if (new RegExp(`\\bexport\\s+default\\s+${fnName}\\b`).test(entry.src)) {
                hasDefault = true
              }
            }
            localHelpersByFile.set(entry.file, fileHelpers)
            if (named.size > 0 || hasDefault) {
              exportedHelpersByModule.set(normalizeModuleKey(entry.file), { named, hasDefault })
            }
          }
          const importRe =
            /\bimport\s+(?:(\w+)\s*,\s*)?(?:(\w+)|\{([^}]+)\})\s+from\s+['"](\.[^'"]+)['"]/g
          for (const entry of uiTestEntries) {
            const activeHelpers = new Set(localHelpersByFile.get(entry.file) ?? [])
            const baseDir = dirname(entry.file)
            for (const im of entry.src.matchAll(importRe)) {
              const spec = im[4]
              if (!spec) continue
              const targetKey = normalizeModuleKey(resolve(baseDir, spec))
              const mod = exportedHelpersByModule.get(targetKey)
              if (!mod) continue
              const defaultAlias = im[1] ?? im[2]
              if (defaultAlias && mod.hasDefault) activeHelpers.add(defaultAlias)
              if (im[3]) {
                for (const rawSpec of im[3].split(',')) {
                  const cleaned = rawSpec.trim().replace(/^type\s+/, '')
                  const asMatch = /^(\w+)\s+as\s+(\w+)$/.exec(cleaned)
                  if (asMatch) {
                    if (mod.named.has(asMatch[1]!)) activeHelpers.add(asMatch[2]!)
                  } else if (cleaned && mod.named.has(cleaned)) {
                    activeHelpers.add(cleaned)
                  }
                }
              }
            }
            for (const fnName of activeHelpers) {
              const callRe = new RegExp(`\\b${fnName}\\s*\\([^)]*\\)`, 'g')
              navSnippets.push(...(entry.src.match(callRe) ?? []))
            }
          }
          const testedRoutes = new Set(
            (
              navSnippets
                .join('\n')
                .match(/['"]\/(?!api\/|login\b|signup\b|register\b)[a-z][a-z0-9/_:-]*['"]/gi) ?? []
            ).map((s) => s.slice(1, -1)),
          )
          const requiredPages = Math.min(domainPages.length >= 4 ? 3 : 2, domainPages.length)
          if (covered.length < requiredPages && testedRoutes.size < requiredPages) {
            reportError(
              scannedTestFiles[0].file,
              1,
              `Frontend unit tests cover only ${Math.max(covered.length, testedRoutes.size)} of ${domainPages.length} ${pageNoun} (${domainPages.slice(0, 5).join(', ')}) — exercise at least ${requiredPages} core domain routes/pages and interactive flows.`,
            )
          }
        } else {
          const requiredPages = Math.min(4, domainPages.length)
          if (covered.length < requiredPages) {
            reportError(
              scannedTestFiles[0].file,
              1,
              `Frontend unit tests cover only ${covered.length} of ${domainPages.length} ${pageNoun} (${domainPages.slice(0, 5).join(', ')}) — add tests covering at least ${requiredPages} core ${requiredPages === 1 ? 'domain page' : 'domain pages'} and interactive flows.`,
            )
          }
        }
      }
      const homePagePath = join(srcDir, 'pages', 'Home.tsx')
      if (
        existsSync(homePagePath) &&
        /\buseQuery\s*(?:<[^>]*>)?\s*\(/.test(
          stripCommentsPreservingLines(readFileSync(homePagePath, 'utf8')),
        ) &&
        !/\bHome\b|<App\b/.test(combinedUiTests)
      ) {
        reportError(
          scannedTestFiles[0].file,
          1,
          "Home.tsx is a primary data-fetching page (calls useQuery) with zero frontend unit test coverage — mount <App /> at '/' or <Home /> in your frontend unit tests to cover browsing, search, and error/retry states.",
        )
      }
      for (const tf of scannedTestFiles) {
        const libMock = /\bvi\.mock\s*\(\s*['"]\.\.?\/(?:\.\.\/)*lib\//.exec(tf.stripped)
        if (libMock) {
          reportError(
            tf.file,
            lineAt(tf.stripped, libMock.index),
            'Frontend test mocks its own app/src/lib/ client module instead of stubbing globalThis.fetch — stub fetch at the network boundary so request paths, query params, and error handling are exercised.',
          )
        }
      }
      if (domainPages.length >= 1) {
        if (
          /\bfetch\b/.test(mountedUiTests) &&
          !/(?:\b50[023]\b|mockRejectedValue|Promise\.reject|new\s+Error\s*\()/i.test(
            mountedUiTests,
          )
        ) {
          reportError(
            scannedTestFiles[0].file,
            1,
            'Frontend unit tests never simulate an API 500/network failure and Retry recovery — stub a 500 response and assert the error alert + Retry refetch succeeds.',
          )
        }
        if (
          existsSync(join(srcDir, 'components', 'AuthGuard.tsx')) &&
          domainPages.length >= 2 &&
          !/<App\b|\bAuthGuard\b|\bRouteAccess\b/.test(mountedUiTests)
        ) {
          reportError(
            scannedTestFiles[0].file,
            1,
            'Frontend unit tests mount isolated pages without <App /> / RouteAccess / AuthGuard — mount the real routed <App /> inside <MemoryRouter> so protected-route redirects and navigation wiring are exercised.',
          )
        }
        const appNonTestSrc = walkFiles(
          srcDir,
          (rel, name) =>
            /\.[cm]?[jt]sx?$/.test(name) &&
            !TEST_FILE_RE.test(name) &&
            !TEST_HELPER_DIR_RE.test(rel),
        )
          .map((f) => stripCommentsPreservingLines(readFileSync(f, 'utf8')))
          .join('\n')
        // Match real HTTP DELETE calls (client.delete('/...') or fetch method:'DELETE'),
        // not Map.prototype.delete() / Set.prototype.delete() / URLSearchParams.delete().
        const hasHttpDelete =
          /\.delete\s*(?:<[^>]*>)?\s*\(\s*['"`/]|\bmethod\s*:\s*['"]DELETE['"]/.test(appNonTestSrc)
        if (hasHttpDelete && !/\b(?:DELETE|delete|confirm|Cancel)\b/i.test(mountedUiTests)) {
          reportError(
            scannedTestFiles[0].file,
            1,
            'App implements HTTP DELETE actions that are never exercised in frontend unit tests — add a UI test covering the two-step delete confirmation flow.',
          )
        }
      }
    }
  }

  if (hasMoleculeUi && existsSync(join(root, 'api', 'src', 'handlers'))) {
    const apiDomainHandlers = walkFiles(
      join(root, 'api', 'src', 'handlers'),
      (_, name) =>
        /\.[cm]?[jt]s$/.test(name) &&
        !TEST_FILE_RE.test(name) &&
        !['index.ts', 'auth.ts', 'comments.ts', 'devices.ts', 'articles.ts'].includes(name),
    )
    if (apiDomainHandlers.length > 0) {
      const appProdFiles = walkFiles(
        srcDir,
        (rel, name) =>
          /\.[cm]?[jt]sx?$/.test(name) && !TEST_FILE_RE.test(name) && !TEST_HELPER_DIR_RE.test(rel),
      ).map((f) => stripCommentsPreservingLines(readFileSync(f, 'utf8')))
      for (const hf of apiDomainHandlers) {
        const hBase = basename(hf)
        const stem = hBase
          .replace(/\.[cm]?[jt]s$/, '')
          .replace(/[-_]/g, '')
          .replace(/s$/, '')
        if (!stem || stem.length < 3) continue
        const hSrc = stripCommentsPreservingLines(readFileSync(hf, 'utf8'))
        const putStemRe = new RegExp(
          `\\.(?:put|patch)\\s*(?:<[^>]*>)?\\s*\\([^),;\\n]{0,80}${stem}`,
          'i',
        )
        const delStemRe = new RegExp(`\\.delete\\s*(?:<[^>]*>)?\\s*\\([^),;\\n]{0,80}${stem}`, 'i')
        if (
          /\.(?:put|patch)\s*\(\s*['"]\/:[a-zA-Z]+['"]/.test(hSrc) &&
          !appProdFiles.some((src) => putStemRe.test(src))
        ) {
          reportError(
            hf,
            1,
            `API handler ${hBase} exposes PUT/PATCH item editing, but no frontend page or client in app/src/ calls .put()/.patch() for '${stem}' — wire the edit UI or remove unused endpoints.`,
          )
        }
        if (
          /\.delete\s*\(\s*['"]\/:[a-zA-Z]+['"]/.test(hSrc) &&
          !appProdFiles.some((src) => delStemRe.test(src))
        ) {
          reportError(
            hf,
            1,
            `API handler ${hBase} exposes DELETE, but no frontend page or client in app/src/ calls .delete() for '${stem}' — wire the delete/cancel UI or remove unused endpoints.`,
          )
        }
      }
    }
  }

  if (hasMoleculeApi && hasUserResource && hasSqliteDb) {
    const apiPkgPath = join(dir, 'package.json')
    let apiHasTestScript = false
    if (existsSync(apiPkgPath)) {
      try {
        const apiPkg = JSON.parse(readFileSync(apiPkgPath, 'utf8')) as {
          scripts?: Record<string, string>
        }
        apiHasTestScript = Boolean(apiPkg.scripts?.test)
      } catch (_error) {
        apiHasTestScript = false
      }
    }
    const allApiCustomHandlers = walkFiles(
      join(srcDir, 'handlers'),
      (_, name) =>
        /\.[cm]?[jt]s$/.test(name) &&
        !TEST_FILE_RE.test(name) &&
        name !== 'index.ts' &&
        name !== 'auth.ts',
    )
    const allApiTestFiles = walkFiles(
      srcDir,
      (_, name) => /\.[cm]?[jt]sx?$/.test(name) && TEST_FILE_RE.test(name),
    )
    if (apiHasTestScript && allApiCustomHandlers.length > 0 && allApiTestFiles.length === 0) {
      const hasTestServerHelper = existsSync(join(srcDir, 'test-utils', 'testServer.ts'))
      reportError(
        allApiCustomHandlers[0],
        1,
        hasTestServerHelper
          ? 'No API unit/integration test files found in api/src/ (vitest exits 0 vacuously when passWithNoTests is enabled). Add real HTTP + temp SQLite integration tests in api/src/__tests__/ using startTestApi() from ../test-utils/testServer.js.'
          : 'No API unit/integration test files found in api/src/ (vitest exits 0 vacuously when passWithNoTests is enabled). Add real HTTP + temp SQLite integration tests in api/src/__tests__/ booting create(0) from ../server.js.',
      )
    }
  }

  if (hasMoleculeApi && hasUserResource && hasSqliteDb && scannedTestFiles.length > 0) {
    const hasServerCreate =
      existsSync(join(srcDir, 'server.ts')) &&
      /\bexport\s+(?:async\s+)?function\s+create\b/.test(
        readFileSync(join(srcDir, 'server.ts'), 'utf8'),
      )
    const allApiTestAndHelperEntries = walkFiles(
      srcDir,
      (rel, name) =>
        /\.[cm]?[jt]sx?$/.test(name) && (TEST_FILE_RE.test(name) || TEST_HELPER_DIR_RE.test(rel)),
    ).map((file) => ({
      file,
      stripped: stripCommentsPreservingLines(readFileSync(file, 'utf8')),
    }))
    const importedApiFiles = collectImportedTestHelpers(
      scannedTestFiles,
      allApiTestAndHelperEntries,
    )
    if (hasServerCreate) {
      for (const tf of allApiTestAndHelperEntries) {
        if (
          /\bexpress\s*\(\s*\)/.test(tf.stripped) &&
          !/(?:from\s+|import\s*\(\s*)['"][^'"]*server(?:\.js)?['"]/.test(tf.stripped)
        ) {
          reportError(
            tf.file,
            1,
            'API HTTP integration test/helper mounts router on a bare express() app instead of booting create(0) from ../server.js — boot the real create(0) server so security headers, auth middleware, CSRF, and JSON error handling are exercised.',
          )
        }
      }
    }
    const helperBootsServer = allApiTestAndHelperEntries.some(
      ({ stripped }) =>
        /\bcreate\s*\(/.test(stripped) &&
        /(?:from\s+|import\s*\(\s*)['"][^'"]*server(?:\.js)?['"]/.test(stripped),
    )
    const starterTestServerRe = /[\\/]test-utils[\\/]testServer\.[cm]?[jt]sx?$/
    const scopedHttpTestFiles = helperBootsServer
      ? scannedTestFiles
      : scannedTestFiles.filter(
          ({ stripped }) => /\bcreate\s*\(/.test(stripped) && /\bfetch\s*\(/.test(stripped),
        )
    if (scopedHttpTestFiles.length > 0) {
      const authoredApiTests = allApiTestAndHelperEntries.filter(
        (e) => !starterTestServerRe.test(e.file) && importedApiFiles.has(resolve(e.file)),
      )
      const combined = authoredApiTests.map((e) => e.stripped).join('\n')
      const helperClosesSqlitePool = allApiTestAndHelperEntries.some((e) =>
        /\bcloseDefaultPool\s*\(/.test(e.stripped),
      )
      if (!/log-in/.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API HTTP integration tests never exercise POST /api/users/log-in — cover login (valid + invalid credentials) alongside signup.',
        )
      }
      if (!/\b(?:400|401|403|404|409)\b/.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API HTTP integration tests only cover happy paths — add negative/authorization assertions (400/401/403/404/409).',
        )
      }
      if (!/\b401\b/.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API HTTP integration tests never assert 401 Unauthorized on protected endpoints — add unauthenticated negative assertions.',
        )
      }
      const customHandlerFiles = walkFiles(
        join(srcDir, 'handlers'),
        (_, name) =>
          /\.[cm]?[jt]s$/.test(name) &&
          !TEST_FILE_RE.test(name) &&
          name !== 'index.ts' &&
          name !== 'auth.ts',
      )
      if (customHandlerFiles.length > 0) {
        if (!/\b400\b/.test(combined)) {
          reportError(
            scopedHttpTestFiles[0].file,
            1,
            'API HTTP integration tests never assert 400 Bad Request on invalid/blank payloads — add validation negative assertions.',
          )
        }
        const authHandlerPath = join(srcDir, 'handlers', 'auth.ts')
        const combinedForLogout = combined
          .replace(
            /\b(?:describe|it|test)\s*(?:\.\w+\s*)?\(\s*(['"`])(?:\\.|(?!\1)[^\\\n])*\1/g,
            'it("")',
          )
          .replace(
            /\bexpect\s*\(\s*\d+(?:\s*===?\s*\d+)?\s*\)\s*(?:\.\s*not)?\s*\.\s*(?:toBe|toEqual|toStrictEqual)\s*\(\s*(?:\d+|true|false)\s*\)|\bassert\.(?:strictEqual|notStrictEqual|equal|notEqual|deepEqual|deepStrictEqual)\s*\(\s*\d+\s*,\s*\d+\s*\)/g,
            '',
          )
        const hasRevocationHelperCall = /\b(?:assertLogoutRevokes|verifyLogoutRevokes)\s*\(/.test(
          combinedForLogout,
        )
        let hasLogoutRevocation = hasRevocationHelperCall
        if (!hasLogoutRevocation) {
          for (const logoutMatch of combinedForLogout.matchAll(/(?:log-out|logout)/gi)) {
            const start = logoutMatch.index ?? 0
            const afterStart = start + logoutMatch[0].length
            const afterWindow = combinedForLogout.slice(afterStart, afterStart + 700)
            const first401 = /\b401\b/.exec(afterWindow)
            if (!first401) continue
            let last401Index = first401.index
            for (const match401 of afterWindow.matchAll(/\b401\b/g)) {
              if (match401.index !== undefined) last401Index = match401.index
            }
            const afterSpan = afterWindow.slice(0, last401Index)
            const beforeSpan = combinedForLogout.slice(Math.max(0, start - 400), start)
            const postReplaysRequest =
              /(?:\.(?:get|post|put|patch|delete|request)\s*(?:<[^>]*>)?\s*\(|\bfetch\s*\(|\bsupertest\s*\()/.test(
                afterSpan,
              )
            if (!postReplaysRequest) continue
            const postPassesCredential =
              /(?:authorization|bearer|token|cookie|headers|authHeaders)/i.test(afterSpan) ||
              /\bcreateClient\s*\(\s*\{[\s\S]{0,160}?\b(?:headers|authorization|bearer|cookie|token)\b/i.test(
                afterSpan,
              )
            let preClientUsedAfter = false
            if (!postPassesCredential) {
              const clientDeclRe =
                /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;\n]*\bcreateClient\s*\(\s*\{[\s\S]{0,200}?\b(?:headers|authorization|bearer|cookie)\b/gi
              const setCookieClientRe = /\b([A-Za-z_$][\w$]*)\s*\.\s*setCookies\s*\(/gi
              const declaredClients = [
                ...[...beforeSpan.matchAll(clientDeclRe)].map((d) => d[1]),
                ...[...beforeSpan.matchAll(setCookieClientRe)].map((d) => d[1]),
              ]
              if (declaredClients.length > 0) {
                preClientUsedAfter = declaredClients.some((clientName) =>
                  new RegExp(`\\b${clientName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\.`).test(
                    afterSpan,
                  ),
                )
              }
              if (!preClientUsedAfter) {
                const optsDeclRe =
                  /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*\{[\s\S]{0,160}?\b(?:authorization|cookie)\b/gi
                const declaredOpts = [...beforeSpan.matchAll(optsDeclRe)].map((d) => d[1])
                if (declaredOpts.length > 0) {
                  preClientUsedAfter = declaredOpts.some((optName) =>
                    new RegExp(`\\b${optName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(
                      afterSpan,
                    ),
                  )
                }
              }
            }
            if (postReplaysRequest && (postPassesCredential || preClientUsedAfter)) {
              hasLogoutRevocation = true
              break
            }
          }
        }
        if (
          existsSync(authHandlerPath) &&
          /log-out|logout/i.test(readFileSync(authHandlerPath, 'utf8')) &&
          !hasLogoutRevocation
        ) {
          reportError(
            scopedHttpTestFiles[0].file,
            1,
            'API HTTP integration tests never exercise logout and server-side token revocation (rule: logout-revocation). Fix: call api.assertLogoutRevokes(accessToken), or capture a credentialed client via api.createClient({ headers: { Authorization: `Bearer ${accessToken}` }, cookies: false }) before POST /api/users/logout and send the revoked Bearer token/cookie to GET /api/users/me asserting 401 (a plain cookie-jar logout followed by api.get() does not prove server-side revocation).',
          )
        }
      }
      if (customHandlerFiles.length > 0 && !/\b403\b/.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          "API HTTP integration tests never assert 403 Forbidden for cross-user authorization — create a second user and assert they cannot edit, delete, or read another user's private resources.",
        )
      }
      const apiCaseCount = (combined.match(/\b(?:it|test)\s*(?:\.\w+\s*)?\(/g) ?? []).length
      if (customHandlerFiles.length > 0 && apiCaseCount > 0 && apiCaseCount < 4) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          `API HTTP test suite has only ${apiCaseCount} test case(s) across custom domain handlers — add at least 4 focused integration tests covering auth/validation, CRUD + search, cross-user authorization (403/404), state transitions/409 conflicts, and restart persistence.`,
        )
      }
      const hasDeleteRoute = customHandlerFiles.some((hf) =>
        /\.delete\s*\(|method\s*:\s*['"]delete['"]/i.test(
          stripCommentsPreservingLines(readFileSync(hf, 'utf8')),
        ),
      )
      if (hasDeleteRoute && !/['"]DELETE['"]|\.delete\s*\(/.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API handlers expose DELETE endpoints that are never exercised in API HTTP tests — add DELETE + non-owner 403/404 assertions.',
        )
      }
      const hasUpdateRoute = customHandlerFiles.some((hf) =>
        /\.(?:put|patch)\s*\(|method\s*:\s*['"](?:put|patch)['"]/i.test(
          stripCommentsPreservingLines(readFileSync(hf, 'utf8')),
        ),
      )
      if (hasUpdateRoute && !/['"](?:PUT|PATCH)['"]|\.(?:put|patch)\s*\(/.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API handlers expose PUT/PATCH update endpoints that are never exercised in API HTTP tests — add owner update + non-owner 403/404 assertions.',
        )
      }
      const closePoolCalls = (combined.match(/\bcloseDefaultPool\s*\(/g) ?? []).length
      const usesStarterRestart =
        helperClosesSqlitePool &&
        /\bstartTestApi\s*\(/.test(combined) &&
        /\.restart\s*\(/.test(combined)
      const usesStarterOnly =
        helperClosesSqlitePool && /\bstartTestApi\s*\(/.test(combined) && !usesStarterRestart
      if (usesStarterRestart) {
        // Starter testServer.restart() closes the active pool and reboots against the same temp SQLite file.
      } else if (usesStarterOnly) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API SQLite HTTP tests use startTestApi() without verifying restart persistence — add a test that writes data, calls api.restart(), and verifies data survives.',
        )
      } else if (closePoolCalls === 0) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API SQLite HTTP tests never call closeDefaultPool() — close and reopen SQLite to verify persistence across restarts and clean teardown.',
        )
      } else if (closePoolCalls === 1 && !/\b(?:restart|reopen)\w*\b/i.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API SQLite HTTP tests only call closeDefaultPool() once (teardown) without verifying restart persistence — add a test that writes data, calls closeDefaultPool(), restarts against the same SQLite file, and verifies data survives.',
        )
      }
      if (existsSync(join(srcDir, 'types', 'contracts.ts'))) {
        for (const tf of scopedHttpTestFiles) {
          const usesContracts = /types\/contracts(?:\.js)?['"]/.test(tf.stripped)
          if (!usesContracts) {
            reportError(
              tf.file,
              1,
              'API HTTP tests ignore api/src/types/contracts.ts — import shared DTOs from ../types/contracts.js instead of re-declaring local interfaces or casting JSON so contract drift fails tsc.',
            )
          }
          const dblCast = /\bas\s+unknown\s+as\b/.exec(tf.stripped)
          if (dblCast) {
            reportError(
              tf.file,
              lineAt(tf.stripped, dblCast.index),
              "Avoid 'as unknown as' double-casts in API tests — parse JSON into shared contract types via runtime type guards or narrowed helpers.",
            )
          }
        }
      }
      for (const tf of scopedHttpTestFiles) {
        const touchesDbOrServer =
          /\b(?:create\s*\(|startTestApi\s*\(|SQLITE_PATH|runMigrations|fetch\s*\(|closeDefaultPool)\b/.test(
            tf.stripped,
          )
        const caseCount = (tf.stripped.match(/\b(?:it|test)\s*(?:\.\w+\s*)?\(/g) ?? []).length
        if (
          touchesDbOrServer &&
          /\bbeforeAll\s*\(/.test(tf.stripped) &&
          !/\bbeforeEach\s*\(/.test(tf.stripped) &&
          caseCount >= 2
        ) {
          reportError(
            tf.file,
            1,
            'API HTTP test suite shares one beforeAll() database/server across multiple tests without beforeEach() isolation — create a fresh temp SQLite database per test in beforeEach/afterEach so tests never depend on execution order.',
          )
        }
      }
    }
  }

  const checkRootReadme =
    resolve(dir) === resolve(root) ||
    hasMoleculeUi ||
    (!existsSync(join(root, 'app', 'package.json')) && hasMoleculeApi)
  const readmePath = join(root, 'README.md')
  if (checkRootReadme && existsSync(readmePath)) {
    const rootScoped = gitScopedFiles(root)
    if (!rootScoped || rootScoped.has(resolve(readmePath))) {
      const readmeLines = readFileSync(readmePath, 'utf8').split('\n')
      const firstHeading = readmeLines.find((l) => l.trim().length > 0)?.trim() ?? ''
      const hasBuiltDomainApi =
        existsSync(join(root, 'api', 'src', 'handlers')) &&
        walkFiles(
          join(root, 'api', 'src', 'handlers'),
          (_, name) =>
            /\.[cm]?[jt]s$/.test(name) &&
            !TEST_FILE_RE.test(name) &&
            name !== 'index.ts' &&
            name !== 'auth.ts',
        ).length > 0
      const hasBuiltAppProject =
        !existsSync(join(root, 'api')) &&
        (existsSync(join(root, 'app', 'src', 'pages')) ||
          existsSync(join(root, 'app', 'vite-content-plugin.ts')) ||
          existsSync(join(root, 'posts')))
      const hasBuiltProject = hasBuiltDomainApi || hasBuiltAppProject
      const readmeText = readmeLines.join('\n')
      if (hasBuiltProject && PLACEHOLDER_README_TITLE_RE.test(firstHeading)) {
        reportError(
          readmePath,
          1,
          "README.md still has the untouched '# project' template title — update README.md with the app name, features, and local run/test commands.",
        )
      } else if (hasBuiltDomainApi) {
        if (
          !/\bnpm\s+run\s+build\b/.test(readmeText) ||
          !/\bnpm\s+(?:run\s+)?start\b/.test(readmeText)
        ) {
          reportError(
            readmePath,
            1,
            'README.md omits production build/start instructions (`npm run build` and `NODE_ENV=production npm start`) — document both local development and production startup.',
          )
        }
        const apiDeps = readPackageManifest(join(root, 'api')).all
        if (
          apiDeps.has('@molecule/api-database-sqlite') &&
          !apiDeps.has('@molecule/api-database-postgresql') &&
          !apiDeps.has('pg')
        ) {
          const fakePg =
            /\bPostgreSQL\s+when\s+DATABASE_URL|\bDATABASE_URL\b[^\n]{0,60}\bPostgreSQL\b|\bPostgreSQL\b[^\n]{0,60}\bDATABASE_URL\b/i.exec(
              readmeText,
            )
          if (fakePg) {
            reportError(
              readmePath,
              lineAt(readmeText, fakePg.index),
              'README.md claims runtime PostgreSQL / DATABASE_URL support, but api/package.json only installs @molecule/api-database-sqlite — document the actual SQLite configuration (SQLITE_PATH) accurately.',
            )
          }
        }
        const fakeCommittedEnv =
          /\b(?:already\s+(?:exists|populated|created|present|generated)|inspect|see)\b[^\n]{0,40}`?api\/\.env`?(?!\.example)|`?api\/\.env`?(?!\.example)[^\n]{0,40}\balready\s+(?:exists|populated|created|present|generated)\b/i.exec(
            readmeText,
          )
        if (fakeCommittedEnv) {
          reportError(
            readmePath,
            lineAt(readmeText, fakeCommittedEnv.index),
            'README.md refers to gitignored api/.env as already present — reference api/.env.example (committed template) instead.',
          )
        }
        const sandboxJargon = /\bmolecule\s+sandbox\b|\bpreview\s+port\b/i.exec(readmeText)
        if (sandboxJargon) {
          reportError(
            readmePath,
            lineAt(readmeText, sandboxJargon.index),
            'README.md leaks internal sandbox jargon ("molecule sandbox" / "preview port") — write standalone local and production instructions for a developer cloning the repo.',
          )
        }
        if (
          apiDeps.has('@molecule/api-resource-user') &&
          !/\bJWT_PRIVATE_KEY\b|\.env\.example\b/.test(readmeText)
        ) {
          reportError(
            readmePath,
            1,
            'README.md omits required production environment variables (JWT_PRIVATE_KEY, JWT_PUBLIC_KEY, SQLITE_PATH, or api/.env.example) — document required env vars for NODE_ENV=production npm start.',
          )
        }
      } else if (hasBuiltAppProject) {
        if (!/\bnpm\s+run\s+build\b/.test(readmeText)) {
          reportError(
            readmePath,
            1,
            'README.md omits production build instructions (`npm run build`) — document both local development and production build commands.',
          )
        }
        const sandboxJargon = /\bmolecule\s+sandbox\b|\bpreview\s+port\b/i.exec(readmeText)
        if (sandboxJargon) {
          reportError(
            readmePath,
            lineAt(readmeText, sandboxJargon.index),
            'README.md leaks internal sandbox jargon ("molecule sandbox" / "preview port") — write standalone local and production instructions for a developer cloning the repo.',
          )
        }
      }
      if (hasBuiltProject) {
        const appDeps = readPackageManifest(join(root, 'app')).all
        if (
          /\bVITE_POSTHOG_KEY\b/.test(readmeText) &&
          !appDeps.has('@molecule/app-analytics-posthog')
        ) {
          const match = /\bVITE_POSTHOG_KEY\b/.exec(readmeText)
          reportError(
            readmePath,
            match ? lineAt(readmeText, match.index) : 1,
            'README.md mentions VITE_POSTHOG_KEY, but @molecule/app-analytics-posthog is not installed — remove stale template env vars.',
          )
        }
        if (/`app\/content\/`/.test(readmeText) && !existsSync(join(root, 'app', 'content'))) {
          const match = /`app\/content\/`/.exec(readmeText)
          reportError(
            readmePath,
            match ? lineAt(readmeText, match.index) : 1,
            'README.md documents `app/content/`, which does not exist in this project — update README.md to document the actual content directory.',
          )
        }
      }
      const rootPkgPath = join(root, 'package.json')
      if (existsSync(rootPkgPath)) {
        try {
          const rootPkg = JSON.parse(readFileSync(rootPkgPath, 'utf8')) as {
            name?: string
            scripts?: Record<string, string>
          }
          if (
            hasBuiltProject &&
            typeof rootPkg.name === 'string' &&
            /^(?:project|my-app|app)$/i.test(rootPkg.name.trim())
          ) {
            reportError(
              rootPkgPath,
              1,
              `Root package.json still has placeholder name '${rootPkg.name}' — set a descriptive app package name.`,
            )
          }
          const rootScripts = rootPkg.scripts ?? {}
          const seenMissingScripts = new Set<string>()
          for (let i = 0; i < readmeLines.length; i++) {
            const line = readmeLines[i]
            if (/\b(?:cd\s+(?:api|app)|--workspace|-w\b|--prefix)\b/.test(line)) continue
            const npmRunRe = /\bnpm\s+run\s+([a-zA-Z0-9:_-]+)/g
            let rm = npmRunRe.exec(line)
            while (rm) {
              const scriptName = rm[1]
              if (
                !Object.prototype.hasOwnProperty.call(rootScripts, scriptName) &&
                !seenMissingScripts.has(scriptName)
              ) {
                seenMissingScripts.add(scriptName)
                reportError(
                  readmePath,
                  i + 1,
                  `README.md documents 'npm run ${scriptName}' which does not exist in root package.json — fix the command or add the script.`,
                )
              }
              rm = npmRunRe.exec(line)
            }
          }
        } catch (_error) {
          // Invalid root package.json is handled elsewhere.
        }
      }
      const seen = new Set<string>()
      for (let i = 0; i < readmeLines.length; i++) {
        const m = /^##\s+(.+?)\s*$/.exec(readmeLines[i])
        if (!m) continue
        const normalized = m[1]
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, ' ')
          .trim()
        if (seen.has(normalized)) {
          reportWarning(
            readmePath,
            i + 1,
            `Duplicate README section '## ${m[1]}' — edit the existing section in place instead of appending a duplicate.`,
          )
          break
        }
        seen.add(normalized)
      }
    }
  }

  if (hasMoleculeApi && existsSync(join(srcDir, 'repositories'))) {
    const repoFiles = walkFiles(
      join(srcDir, 'repositories'),
      (_, name) => /\.[cm]?[jt]s$/.test(name) && !TEST_FILE_RE.test(name),
    ).filter(inScope)
    if (repoFiles.length > 0) {
      const allApiFiles = walkFiles(srcDir, (_, name) => /\.[cm]?[jt]s$/.test(name)).map((f) => ({
        file: resolve(f),
        src: stripCommentsPreservingLines(readFileSync(f, 'utf8')),
      }))
      for (const rf of repoFiles) {
        const rfAbs = resolve(rf)
        const rfSrc = stripCommentsPreservingLines(readFileSync(rf, 'utf8'))
        const expFnRe = /\bexport\s+(?:async\s+)?function\s+([a-zA-Z_$][\w$]*)\s*\(/g
        let ef = expFnRe.exec(rfSrc)
        while (ef) {
          const fnName = ef[1]
          const refRe = new RegExp(`\\b${fnName}\\b`)
          const usedElsewhere = allApiFiles.some(
            (other) => other.file !== rfAbs && refRe.test(other.src),
          )
          if (!usedElsewhere) {
            reportError(
              rf,
              lineAt(rfSrc, ef.index),
              `Exported repository function '${fnName}' is never referenced anywhere in api/src/ — wire it into a service or remove dead code.`,
            )
          }
          ef = expFnRe.exec(rfSrc)
        }
      }
    }
  }

  if (hasMoleculeApi) {
    const envExamplePath = join(dir, '.env.example')
    if (existsSync(envExamplePath) && inScope(envExamplePath)) {
      const envRaw = readFileSync(envExamplePath, 'utf8')
      const prodEnvMatch = /^\s*NODE_ENV\s*=\s*production\s*$/m.exec(envRaw)
      if (
        prodEnvMatch &&
        (/^\s*JWT_PRIVATE_KEY\s*=\s*$/m.test(envRaw) || /^\s*JWT_PUBLIC_KEY\s*=\s*$/m.test(envRaw))
      ) {
        reportError(
          envExamplePath,
          lineAt(envRaw, prodEnvMatch.index),
          'api/.env.example sets NODE_ENV=production with blank JWT_PRIVATE_KEY/JWT_PUBLIC_KEY — copying .env.example to .env will crash local boot; set NODE_ENV=development or comment out NODE_ENV=production.',
        )
      }
    }
    const zodSourceFiles = walkFiles(
      srcDir,
      (_, name) => /\.[cm]?[jt]s$/.test(name) && !TEST_FILE_RE.test(name),
    ).filter(inScope)
    for (const zf of zodSourceFiles) {
      const zSrc = stripCommentsPreservingLines(readFileSync(zf, 'utf8'))
      if (!zSrc.includes('.partial(') || !zSrc.includes('.default(')) continue
      const schemasWithDefaults = new Set<string>()
      const namedSchemaRe =
        /\b(?:const|let|var)\s+([a-zA-Z_$][\w$]*)\s*=\s*z\.object\s*\(\s*\{([\s\S]*?)\}\s*\)/g
      let sm = namedSchemaRe.exec(zSrc)
      while (sm) {
        if (sm[2].includes('.default(')) schemasWithDefaults.add(sm[1])
        sm = namedSchemaRe.exec(zSrc)
      }
      const inlinePartialRe = /z\.object\s*\(\s*\{([\s\S]*?)\}\s*\)\s*\.partial\s*\(/g
      let ipm = inlinePartialRe.exec(zSrc)
      while (ipm) {
        if (ipm[1].includes('.default(')) {
          reportError(
            zf,
            lineAt(zSrc, ipm.index),
            'Zod .partial() on a schema containing .default(...) still applies defaults to omitted keys on PATCH, silently overwriting existing columns — define PATCH fields with .optional() without .default().',
          )
          break
        }
        ipm = inlinePartialRe.exec(zSrc)
      }
      for (const schemaName of schemasWithDefaults) {
        const partialCall = new RegExp(`\\b${schemaName}\\.partial\\s*\\(`).exec(zSrc)
        if (partialCall) {
          reportError(
            zf,
            lineAt(zSrc, partialCall.index),
            `Zod '${schemaName}.partial()' inherits .default(...) values from '${schemaName}', silently overwriting omitted fields on PATCH — omit .default(...) from the base schema or build a separate update schema with .optional().`,
          )
        }
      }
    }
    const allMigrations = walkFiles(join(dir, 'migrations'), (_, name) => name.endsWith('.sql'))
    const seenTimestamps = new Map<string, string>()
    for (const mf of allMigrations) {
      const mbase = basename(mf)
      const tsm = /^(\d+)_/.exec(mbase)
      if (tsm) {
        if (seenTimestamps.has(tsm[1])) {
          reportError(
            mf,
            1,
            `Duplicate migration timestamp ${tsm[1]} collides with ${seenTimestamps.get(tsm[1])} — use distinct strictly increasing timestamps so migration order is deterministic.`,
          )
        } else {
          seenTimestamps.set(tsm[1], mbase)
        }
      }
    }
    const allMigrationsText = allMigrations.map((mf) => readFileSync(mf, 'utf8')).join('\n')
    const migrations = allMigrations.filter(inScope)
    for (const file of migrations) {
      const raw = readFileSync(file, 'utf8')
      const mbase = basename(file)
      if (
        hasSqliteDb &&
        !/comment_.*_triggers\.sql$/i.test(mbase) &&
        /\bCREATE\s+(?:TEMP\s+|TEMPORARY\s+)?TRIGGER\b[\s\S]{0,200}?\bBEGIN\b/i.test(raw)
      ) {
        reportError(
          file,
          1,
          'Custom migration uses SQLite-only CREATE TRIGGER ... BEGIN ... END; syntax which breaks swappable PostgreSQL bonds — keep write synchronization in application services/transactions instead of dialect-specific triggers.',
        )
      }
      const textUserFk =
        /\b["'`]?\w+["'`]?\s+TEXT\b[^\n;]*\bREFERENCES\s+["'`]?users["'`]?\s*\(\s*["'`]?id["'`]?\s*\)/i.exec(
          raw,
        )
      if (textUserFk) {
        reportError(
          file,
          lineAt(raw, textUserFk.index),
          'Foreign key referencing users(id) is declared TEXT, but users.id is uuid on PostgreSQL — declare the column uuid (SQLite rewrites uuid automatically).',
        )
      }
      if (hasUserResource) {
        if (
          !raw.includes("package's own setup SQL") &&
          !/create_(?:users|devices|articles|comments)\b/i.test(mbase)
        ) {
          const userColRe =
            /^\s*["'`]?(ownerId|authorId|userId|borrowerId|creatorId|memberId|requesterId|owner_id|author_id|user_id|borrower_id)["'`]?\s+(?:uuid|text|varchar\([^)]*\))\s+NOT\s+NULL\b([^\n]*)$/gim
          let ucm = userColRe.exec(raw)
          while (ucm) {
            const colName = ucm[1]
            const restOfLine = ucm[2] ?? ''
            const hasTableFk = new RegExp(
              `FOREIGN\\s+KEY\\s*\\(\\s*["'\`]?${colName}["'\`]?\\s*\\)\\s*REFERENCES\\s+["'\`]?users["'\`]?`,
              'i',
            ).test(raw)
            if (!/\bREFERENCES\s+["'`]?users["'`]?/i.test(restOfLine) && !hasTableFk) {
              reportError(
                file,
                lineAt(raw, ucm.index),
                `Column "${colName}" in custom migration omits REFERENCES "users"("id") ON DELETE CASCADE — enforce referential integrity with a foreign key to "users"("id").`,
              )
              break
            }
            ucm = userColRe.exec(raw)
          }
        }
      }
      const withoutTriggersAndComments = raw
        .replace(
          /\bCREATE\s+(?:TEMP\s+|TEMPORARY\s+)?TRIGGER\b[\s\S]*?\bBEGIN\b[\s\S]*?\bEND\s*;/gi,
          (m) => m.replace(/[^\n]/g, ' '),
        )
        .replace(/--[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '))
      const insertMatch = /\bINSERT\s+INTO\b/i.exec(withoutTriggersAndComments)
      if (insertMatch) {
        reportWarning(
          file,
          lineAt(withoutTriggersAndComments, insertMatch.index),
          'Migrations must be schema-only — remove seed INSERT INTO statements from migrations/*.sql.',
        )
      }
      const dropTableRe =
        /\bDROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?["'`]?([a-zA-Z_][a-zA-Z0-9_]*)["'`]?/gi
      let dtm = dropTableRe.exec(withoutTriggersAndComments)
      while (dtm) {
        const droppedTbl = dtm[1]
        const createTblRe = new RegExp(
          `\\bCREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?["'\`]?${droppedTbl}["'\`]?\\b`,
          'i',
        )
        if (droppedTbl && !createTblRe.test(allMigrationsText)) {
          reportError(
            file,
            lineAt(withoutTriggersAndComments, dtm.index),
            `Migration drops table '${droppedTbl}' which is never created by any migration in api/migrations/ — remove leftover scratch-cleanup migrations.`,
          )
          break
        }
        dtm = dropTableRe.exec(withoutTriggersAndComments)
      }
      const uniqueActiveIdxRe =
        /\bCREATE\s+UNIQUE\s+INDEX\b[\s\S]*?\bON\s+["'`]?([a-zA-Z_][a-zA-Z0-9_]*)["'`]?\b[\s\S]*?\bWHERE\s+["'`]?status["'`]?\s*=\s*'(approved|active)'/gi
      let uim = uniqueActiveIdxRe.exec(withoutTriggersAndComments)
      while (uim) {
        const tbl = uim[1]
        const activeState = uim[2]
        const tableDefRe = new RegExp(
          `\\bCREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?["'\`]?${tbl}["'\`]?\\s*\\(([\\s\\S]*?)\\);`,
          'i',
        )
        const tableDef = tableDefRe.exec(allMigrationsText)
        if (tableDef) {
          const checkInRe = /\bCHECK\s*\([^)]*\bstatus\b[^)]*\bIN\s*\(([^)]+)\)/i
          const checkIn = checkInRe.exec(tableDef[1])
          if (checkIn) {
            const allowedStates = checkIn[1].toLowerCase()
            const hasReleaseState =
              /'(?:returned|completed|released|closed|ended|finished|revoked|expired|cancelled|canceled)'/.test(
                allowedStates,
              )
            if (!hasReleaseState) {
              reportError(
                file,
                lineAt(withoutTriggersAndComments, uim.index),
                `Unique partial index on "${tbl}" (WHERE status = '${activeState}') has no release status (e.g. 'returned', 'completed', 'released', or 'closed') in "${tbl}"'s CHECK constraint — once approved/active, rows can never be released.`,
              )
            }
          }
        }
        uim = uniqueActiveIdxRe.exec(withoutTriggersAndComments)
      }
    }
  }

  const manifestPath = join(dir, 'package.json')
  const hasBondsBundle = [...deps].some((d) => /^@molecule\/(?:app|api)-bonds-default\b/.test(d))
  if (
    hasManifest &&
    (hasMoleculeApi || hasMoleculeUi) &&
    runtimeDeps.size >= 4 &&
    !hasBondsBundle &&
    (codeFiles.length > 0 || inScope(manifestPath))
  ) {
    const registry = getRawRegistry()
    const unusedMolecules = findUnusedMoleculePackages(dir, registry)
    if (unusedMolecules.length > 0) {
      reportWarning(
        manifestPath,
        1,
        `Installed @molecule/* package(s) are never imported in this workspace: ${unusedMolecules.join(', ')} — wire them if the app needs that capability, otherwise remove them directly with \`${CLI_COMMAND} remove ${unusedMolecules.join(' ')}\` (or \`${CLI_COMMAND} remove --unused\`).`,
      )
    }
    const unbondedCores = findUnbondedCores(isStatic ? deps : runtimeDeps, registry).filter(
      ({ core }) => !(isStatic && core === '@molecule/api-secrets'),
    )
    for (const { core, providers } of unbondedCores) {
      const alternatives = providers.length > 1 ? ` (or ${providers.slice(1, 3).join(', ')})` : ''
      reportWarning(
        manifestPath,
        1,
        `Core package ${core} is installed without a provider bond — run \`${CLI_COMMAND} add ${providers[0]} --inject\`${alternatives} so it works at runtime.`,
      )
    }
  }

  return { errors, warnings }
}
