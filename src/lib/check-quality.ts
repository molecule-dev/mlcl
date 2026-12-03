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
import { basename, join, relative, resolve } from 'node:path'

const IGNORED_DIRS = new Set(['node_modules', 'dist', '.vite', 'coverage', '.git'])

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

/** Read dependency names from `<dir>/package.json`, or empty set if absent/invalid. */
function packageDependencies(dir: string): Set<string> {
  const manifestPath = join(dir, 'package.json')
  if (!existsSync(manifestPath)) return new Set()
  try {
    const raw = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }
    return new Set([
      ...Object.keys(raw.dependencies ?? {}),
      ...Object.keys(raw.devDependencies ?? {}),
    ])
  } catch (_error) {
    return new Set()
  }
}

/** Strip single-line and block comments while preserving newlines so line numbers stay exact. */
function stripCommentsPreservingLines(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (match) => match.replace(/[^\n]/g, ' '))
}

const TEST_FILE_RE = /\.(?:test|spec)\.[cm]?[jt]sx?$/

const LOOSE_STATUS_RE =
  /expect\([^)\n]*\.ok\)\s*\.toBe\(\s*false\s*\)|expect\([^)\n]*\.status\)\s*\.toBeGreaterThanOrEqual\(\s*40\d\s*\)|expect\([^)\n]*\.status\)\s*\.not\.toBe\(\s*200\s*\)|expect\(\s*\[\s*40\d(?:\s*,\s*40\d)+\s*\]\s*\)\s*\.toContain\(|expect\([^)\n]*\.status\s*(?:>=|!==|>|<)\s*\d+\s*\)/

const SLEEP_IN_TEST_RE = /new\s+Promise(?:\s*<[^>\n]+>)?\s*\([^\n]*\bsetTimeout\b/
const ANY_IN_CODE_RE = /(?::\s*any\b|\bas\s+any\b|\btype\s+\w+\s*=\s*any\b)/
const ESLINT_DISABLE_RE = /\beslint-disable\b/

const HARDCODED_LIGHT_NEUTRAL_RE =
  /(?:['"`][^'"`\n]*?)(\b(?:bg|text|border)-(?:white|(?:slate|gray|zinc|neutral|stone)-(?:50|100|200|300|600|700|800|900))\b|\b(?:bg|text|border)-\[#[0-9a-fA-F]{3,8}\])/

const STATIC_PRINCIPAL_RE =
  /\bprincipal\s*:\s*['"](?:editor|author|studio|private|owner|user|me|admin)['"]/

const NESTED_LINK_BUTTON_RE = /<Link\b[^>]*>(?:(?!<\/Link>)[\s\S]){0,200}<Button\b/
const BUTTON_NAVIGATE_RE = /<Button\b[^>]*onClick=\{[^}]*\bnavigate\s*\(/
const ROLELESS_DIV_ARIA_LABEL_RE = /<(?:div|li)\b(?![^>]*\brole=)[^>]*\baria-label=/
const SEARCH_CACHE_LATCH_RE =
  /\blet\s+\w*(?:indexReady|searchReady|searchAvailable|searchInitialized)\b|\bfunction\s+resetSearchIndex\w*/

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
  const deps = packageDependencies(dir)
  const hasMoleculeUi = deps.has('@molecule/app-ui')
  const hasMoleculeApi = [...deps].some((d) => d.startsWith('@molecule/api-'))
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
  const codeFiles = walkFiles(srcDir, (_, name) => /\.[cm]?[jt]sx?$/.test(name)).filter(inScope)

  for (const file of codeFiles) {
    const raw = readFileSync(file, 'utf8')
    const relInSrc = relative(srcDir, file).replace(/\\/g, '/')
    const stripped = stripCommentsPreservingLines(raw)

    if (TEST_FILE_RE.test(file)) {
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
      continue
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
    }
  }

  if (hasMoleculeUi) {
    const cssFiles = walkFiles(
      srcDir,
      (_, name) => name.endsWith('.css') && name !== 'index.css' && name !== 'theme.css',
    ).filter(inScope)
    for (const file of cssFiles) {
      const lines = readFileSync(file, 'utf8').split('\n').length
      if (lines > 150) {
        reportError(
          file,
          1,
          `Large custom stylesheet (${lines} lines) bypasses ClassMap/UI kit — use @molecule/app-ui-react components and getClassMap() tokens.`,
        )
      }
    }
  }

  if (hasMoleculeApi) {
    const migrations = walkFiles(join(dir, 'migrations'), (_, name) =>
      name.endsWith('.sql'),
    ).filter(inScope)
    for (const file of migrations) {
      const raw = readFileSync(file, 'utf8')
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
    }
  }

  return { errors, warnings }
}
