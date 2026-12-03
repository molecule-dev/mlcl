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

/** Strip single-line and block comments while preserving string literals and line numbers. */
function stripCommentsPreservingLines(source: string): string {
  return source.replace(
    /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g,
    (match) => (match.startsWith('/') ? match.replace(/[^\n]/g, ' ') : match),
  )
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
const FINALLY_AWAIT_BEFORE_SET_RE =
  /finally\s*\{[^}]*\bawait\b[^}]*\bset(?:Pending|Busy|Submitting|Loading|Saving|Deleting|Working|Action\w*)\w*\s*\(/i
const HARDCODED_CSS_COLOR_RE = /:[^{};]*?(?:\brgba?\s*\(\s*\d|#[0-9a-fA-F]{3,8}\b)/
const HARDCODED_LARGE_LIMIT_RE = /(?:\blimit\s*[:=]\s*(?:50|100)\b|[?&]limit=(?:50|100)\b)/
const HANDLER_CATCH_BLOCK_RE = /\bcatch\s*(?:\([^)]*\))?\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g
const STATUS_UPDATE_SQL_RE =
  /\bUPDATE\s+["'`]?\w+["'`]?\s+SET\s+[\s\S]{0,200}?\b["'`]?status["'`]?\s*=\s*(?:\$\d+|\?|['"]\w+['"])[\s\S]{0,200}?\bWHERE\b([^\n;`,)]+)/gi
const STATE_MACHINE_HINT_RE =
  /\b(?:pending|approved|declined|decided_at|decidedAt|cancelled|canceled)\b/
const PLACEHOLDER_README_TITLE_RE = /^#\s+(?:project|my-app)\s*$/i
const PLACEHOLDER_HTML_TITLE_RE = /<title>\s*(?:Project|Molecule App)\s*<\/title>/i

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
  const codeFiles = walkFiles(srcDir, (_, name) => /\.[cm]?[jt]sx?$/.test(name)).filter(inScope)
  const scannedTestFiles: Array<{ file: string; stripped: string }> = []

  for (const file of codeFiles) {
    const raw = readFileSync(file, 'utf8')
    const relInSrc = relative(srcDir, file).replace(/\\/g, '/')
    const stripped = stripCommentsPreservingLines(raw)

    if (TEST_FILE_RE.test(file)) {
      scannedTestFiles.push({ file, stripped })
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
      const finallyAwaitMatch = FINALLY_AWAIT_BEFORE_SET_RE.exec(stripped)
      if (finallyAwaitMatch) {
        reportError(
          file,
          lineAt(stripped, finallyAwaitMatch.index),
          'Awaiting inside finally before a state reset leaves buttons stuck disabled if the awaited call rejects — reset pending state before awaiting refetch() or inside an inner finally.',
        )
      }
      if (relInSrc.startsWith('pages/')) {
        const limitMatch = HARDCODED_LARGE_LIMIT_RE.exec(stripped)
        if (limitMatch && !/\b(?:Pagination|useListRoute|offset)\b/.test(stripped)) {
          reportError(
            file,
            lineAt(stripped, limitMatch.index),
            'Hardcoded limit=50/100 without Pagination silently truncates records — wire Pagination / useListRoute (or offset controls) for lists.',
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

      if (
        relInSrc.startsWith('handlers/') &&
        relInSrc !== 'handlers/index.ts' &&
        relInSrc !== 'handlers/auth.ts'
      ) {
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

        // Catch fat unlayered handlers mixing HTTP routing and direct DB queries with no services/ or repositories/.
        const lineCount = raw.split('\n').length
        if (
          lineCount > 180 &&
          /@molecule\/api-database\b/.test(stripped) &&
          !existsSync(join(srcDir, 'services')) &&
          !existsSync(join(srcDir, 'repositories'))
        ) {
          reportError(
            file,
            1,
            `Fat API handler (${lineCount} lines) mixes HTTP routing with direct database queries with no services/ or repositories/ layer — extract domain rules into api/src/services/ and DB/search persistence into api/src/repositories/.`,
          )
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
      ).filter(inScope)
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
  }

  if (hasMoleculeReact) {
    const apiDtsFile = join(srcDir, 'types', 'api.d.ts')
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

    // Reject untouched placeholder <title>Project</title> in app/index.html once custom pages exist.
    const indexHtml = join(dir, 'index.html')
    if (inScopePages.length > 0 && existsSync(indexHtml)) {
      const html = readFileSync(indexHtml, 'utf8')
      const titleMatch = PLACEHOLDER_HTML_TITLE_RE.exec(html)
      if (titleMatch) {
        reportError(
          indexHtml,
          lineAt(html, titleMatch.index),
          "app/index.html still has the placeholder '<title>Project</title>' — set the real application title.",
        )
      }
    }
  }

  if (hasMoleculeUi) {
    const cssFiles = walkFiles(
      srcDir,
      (_, name) =>
        name.endsWith('.css') &&
        name !== 'index.css' &&
        name !== 'theme.css' &&
        !name.startsWith('generated-'),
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
        }
      }
    }
  }

  if (hasMoleculeReact && scannedTestFiles.length > 0) {
    const allUiTestAndHelperFiles = walkFiles(
      srcDir,
      (rel, name) =>
        /\.[cm]?[jt]sx?$/.test(name) && (TEST_FILE_RE.test(name) || rel.includes('__tests__/')),
    )
    const mountsComponent = allUiTestAndHelperFiles.some((file) =>
      /\b(?:createRoot|render)\s*\(/.test(stripCommentsPreservingLines(readFileSync(file, 'utf8'))),
    )
    if (!mountsComponent) {
      reportError(
        scannedTestFiles[0].file,
        1,
        'Frontend test suite never mounts a React component — mount the app with createRoot() and act() in jsdom to exercise pages, forms, and error/retry states.',
      )
    }
  }

  if (hasMoleculeApi && hasUserResource && hasSqliteDb && scannedTestFiles.length > 0) {
    const scopedHttpTestFiles = scannedTestFiles.filter(
      ({ stripped }) => /\bcreate\s*\(/.test(stripped) && /\bfetch\s*\(/.test(stripped),
    )
    if (scopedHttpTestFiles.length > 0) {
      const allApiTestAndHelperFiles = walkFiles(
        srcDir,
        (rel, name) =>
          /\.[cm]?[jt]sx?$/.test(name) && (TEST_FILE_RE.test(name) || rel.includes('__tests__/')),
      )
      const combined = allApiTestAndHelperFiles
        .map((file) => stripCommentsPreservingLines(readFileSync(file, 'utf8')))
        .join('\n')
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
      if (!/\bcloseDefaultPool\b/.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API SQLite HTTP tests never call closeDefaultPool() — close and reopen SQLite to verify persistence across restarts and clean teardown.',
        )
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
    if (hasBuiltDomainApi && PLACEHOLDER_README_TITLE_RE.test(firstHeading)) {
      reportError(
        readmePath,
        1,
        "README.md still has the untouched '# project' template title — update README.md with the app name, features, and local run/test commands.",
      )
    }
    if (!rootScoped || rootScoped.has(resolve(readmePath))) {
      const rootPkgPath = join(root, 'package.json')
      if (existsSync(rootPkgPath)) {
        try {
          const rootPkg = JSON.parse(readFileSync(rootPkgPath, 'utf8')) as {
            scripts?: Record<string, string>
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
