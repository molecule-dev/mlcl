// GENERATED FILE — DO NOT EDIT.
//
// Byte-for-byte copy of `mlcl/src/lib/browser-readiness.ts`, made standalone so this package keeps its own
// build and deploy closure. Regenerate after ANY edit to the owner:
//   node scripts/generate-mcp-package-docs.mjs
// Drift fails src/lib/__tests__/mcp-doc-owner-drift.test.ts.

/**
 * Project-local Playwright browser readiness probing, launch failure diagnosis, and
 * quiet non-escalating remediation shared by `mlcl check`, `check-serve`, and MCP.
 *
 * Pure Node built-ins only so `scripts/generate-mcp-package-docs.mjs` can mirror this
 * module verbatim into standalone `molecule-mcp`.
 *
 * @module
 */

import { execFile } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { stripVTControlCharacters } from 'node:util'

import { CLI_COMMAND } from '#cli-command'

/** Structured compact diagnostic for a Playwright browser launch failure. */
export interface PlaywrightLaunchDiagnostic {
  kind: 'missing-libs' | 'missing-binary'
  browser: string
  missingLibs?: string[]
  fixCommand: string
  diagnostic: string
}

/**
 * Extract missing Linux shared library filenames (e.g. `libnspr4.so`, `libnss3.so`)
 * from Playwright launch errors, boxed `Missing libraries:` banners, or `ldd` output.
 */
export function extractMissingPlaywrightSharedLibs(rawLog: string): string[] {
  const clean = stripVTControlCharacters(rawLog)
  const libs: string[] = []
  const add = (lib: string): void => {
    const trimmed = lib.trim()
    if (trimmed && !libs.includes(trimmed)) libs.push(trimmed)
  }
  for (const m of clean.matchAll(/error while loading shared libraries:\s*([^\s:]+)/gi)) {
    add(m[1]!)
  }
  for (const m of clean.matchAll(
    /\b([A-Za-z0-9._+-]+\.so(?:\.[0-9A-Za-z._-]+)?):\s*cannot open shared object file/gi,
  )) {
    add(m[1]!)
  }
  for (const m of clean.matchAll(
    /^\s*([A-Za-z0-9._+-]+\.so(?:\.[0-9A-Za-z._-]+)?)\s*=>\s*not found\s*$/gim,
  )) {
    add(m[1]!)
  }
  let inMissingBlock = false
  for (const rawLine of clean.split(/\r?\n/)) {
    const line = rawLine.replace(/[║│]/g, ' ')
    if (/Missing libraries:/i.test(line)) {
      inMissingBlock = true
      continue
    }
    if (inMissingBlock) {
      const m = /^\s*([A-Za-z0-9._+-]+\.so(?:\.[0-9A-Za-z._-]+)?)\s*$/.exec(line)
      if (m) add(m[1]!)
      else if (line.trim()) inMissingBlock = false
    }
  }
  return libs
}

/**
 * Wrap a Linux `playwright install-deps` remediation command so running it stays silent on
 * success, writes verbose apt/dnf output to `/tmp/pw-install.log`, and on failure prints only
 * the last 40 lines while preserving the exact non-zero exit status. Never injects `sudo`.
 */
export function formatBoundedInstallDepsCommand(rawCommand: string): string {
  const trimmed = rawCommand.replace(/\s+/g, ' ').trim()
  if (!trimmed) return trimmed
  if (/(?:\|\s*tail\b|>\s*\/dev\/null|pipefail|pw-install\.log)/i.test(trimmed)) return trimmed
  const escaped = trimmed.replace(/'/g, "'\\''")
  return `bash -c '( ${escaped} ) >/tmp/pw-install.log 2>&1 || { rc=$?; tail -n 40 /tmp/pw-install.log; exit "$rc"; }'`
}

const BROWSER_SHARED_LIB_RE =
  /^(?:libnspr4|libnss3|libnssutil3|libatk(?:-1\.0|-bridge-2\.0)?|libcups|libdrm|libxkbcommon|libxcomposite|libxdamage|libxfixes|libxrandr|libgbm|libpango(?:-1\.0|cairo-1\.0)?|libcairo|libasound|libatspi|libgtk-3|libgdk-3|libx11(?:-xcb)?|libxcb|libxext|libxshmfence|libdbus(?:-1)?|libwayland|libgstreamer|libgst|libwebkit|libxul|libwoff2|libharfbuzz-icu|libenchant|libsecret-1|libhyphen|libmanette|libepoxy|libflite|libglesv2|libegl|libgl)\.so(?:\.[0-9A-Za-z._-]+)?$/i

const NON_BROWSER_NATIVE_LIB_RE =
  /(?:libsqlite|better_sqlite|libpq|libmysql|libmariadb|libvips|sharp|libnode|libpython|libduckdb)/i

function isPureLddOutput(clean: string): boolean {
  const nonEmpty = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (nonEmpty.length === 0) return false
  return nonEmpty.every(
    (line) =>
      /=>\s*(?:not found|\/|0x)/i.test(line) ||
      /^(?:linux-vdso|ld-linux|\/lib|statically linked\b)/i.test(line),
  )
}

function hasDemonstrableBrowserSharedLibFailure(
  clean: string,
  missingLibs: readonly string[],
): boolean {
  if (/Host system is missing dependencies to run browsers/i.test(clean)) return true
  if (missingLibs.length === 0) return false

  const hasBrowserLib = missingLibs.some((lib) => BROWSER_SHARED_LIB_RE.test(lib))
  const allNonBrowserNative = missingLibs.every((lib) => NON_BROWSER_NATIVE_LIB_RE.test(lib))
  if (allNonBrowserNative) return false

  if (
    /(?:^|[\s/\\])(?:chrome-headless-shell|chrome|chromium(?:[-_]headless[-_]shell)?|headless_shell|firefox|webkit|minibrowser|wpewebprocess|webkitwebprocess)\s*:\s*(?:error while loading shared libraries|cannot open shared object file)/im.test(
      clean,
    ) ||
    /[\\/]ms-playwright[\\/][^\r\n:]+:\s*(?:error while loading shared libraries|cannot open shared object file)/i.test(
      clean,
    )
  ) {
    return true
  }

  const loaderLines = clean
    .split(/\r?\n/)
    .filter((line) =>
      /(?:error while loading shared libraries|cannot open shared object file)/i.test(line),
    )
  const nonBrowserLoaderSubjectRe =
    /(?:^|[\s/\\])([a-z0-9._+-]+)\s*:\s*(?:error while loading shared libraries|cannot open shared object file)/i
  const browserSubjectNameRe =
    /^(?:chrome-headless-shell|chrome|chromium(?:[-_]headless[-_]shell)?|headless_shell|firefox|webkit|minibrowser|wpewebprocess|webkitwebprocess)$/i
  const allLoaderLinesAreNonBrowser =
    loaderLines.length > 0 &&
    loaderLines.every((line) => {
      if (/[\\/]ms-playwright[\\/]/i.test(line)) return false
      const subjectMatch = nonBrowserLoaderSubjectRe.exec(line)
      if (!subjectMatch) return false
      return !browserSubjectNameRe.test(subjectMatch[1]!)
    })
  const hasBoxedPlaywrightMissingDeps =
    /[╔═║]/.test(clean) &&
    (/\bplaywright\s+install-deps\b/i.test(clean) ||
      (/Missing libraries:/i.test(clean) && /\bplaywright\b/i.test(clean)))
  if (hasBoxedPlaywrightMissingDeps) return true
  if (allLoaderLinesAreNonBrowser) return false
  if (/\bplaywright\s+install-deps\b/i.test(clean)) return true
  if (hasBrowserLib && (isPureLddOutput(clean) || loaderLines.length > 0)) {
    return true
  }

  const hasPlaywrightLaunchContext =
    /browserType\.launch/i.test(clean) ||
    /\bFailed to launch\b[^\r\n]*(?:the\s+)?(?:browser|chromium|chrome(?:-headless-shell)?|firefox|webkit|ms-playwright|headless[_-]shell)/i.test(
      clean,
    ) ||
    (/\bFailed to launch\b/i.test(clean) &&
      !allLoaderLinesAreNonBrowser &&
      (hasBrowserLib || /chrome-headless-shell|[\\/]ms-playwright[\\/]/i.test(clean))) ||
    (/\bBrowser logs:/i.test(clean) &&
      /[\\/]ms-playwright[\\/]|<launching>|chrome-headless-shell/i.test(clean)) ||
    (/Missing libraries:/i.test(clean) && /[╔═║]/.test(clean) && /\bplaywright\b/i.test(clean))
  if (hasPlaywrightLaunchContext) {
    if (hasBrowserLib) return true
    if (
      /(?:browserType\.launch|Failed to launch)[^\r\n]*(?:shared libraries|cannot open shared object)/i.test(
        clean,
      )
    ) {
      return true
    }
    const browserLogSlice = /\bBrowser logs:[\s\S]{0,4000}/.exec(clean)?.[0] ?? ''
    if (
      browserLogSlice &&
      /(?:error while loading shared libraries|cannot open shared object file)/i.test(
        browserLogSlice,
      ) &&
      !NON_BROWSER_NATIVE_LIB_RE.test(browserLogSlice)
    ) {
      return true
    }
  }

  return false
}

/**
 * Detect Playwright browser launch failures caused by missing Linux shared libraries
 * (e.g. `libnspr4.so`) or a missing browser binary (`Executable doesn't exist at ...`),
 * returning a compact 1-line actionable diagnostic instead of multi-KB raw logs.
 * Only collapses shared-library failures when the failure is demonstrably browser-related.
 */
export function diagnosePlaywrightLaunchFailure(
  rawLog: string,
  options?: { stepKind?: 'e2e' | 'serve' | 'unit' | 'preflight-browser' },
): PlaywrightLaunchDiagnostic | null {
  const clean = stripVTControlCharacters(rawLog)
  const missingLibs = extractMissingPlaywrightSharedLibs(clean)
  if (hasDemonstrableBrowserSharedLibFailure(clean, missingLibs)) {
    const browser = /\bwebkit\b/i.test(clean)
      ? 'webkit'
      : /\bfirefox\b/i.test(clean)
        ? 'firefox'
        : 'chromium'
    const listed = missingLibs.slice(0, 4).join(', ')
    const extra = missingLibs.length > 4 ? `, +${missingLibs.length - 4} more` : ''
    const detail = missingLibs.length > 0 ? ` (${listed}${extra})` : ''
    const fixCommand = formatBoundedInstallDepsCommand(`npx playwright install-deps ${browser}`)
    const rerunSuffix =
      options?.stepKind === 'serve' ||
      options?.stepKind === 'unit' ||
      options?.stepKind === 'preflight-browser'
        ? ''
        : ' e2e'
    return {
      kind: 'missing-libs',
      browser,
      ...(missingLibs.length > 0 ? { missingLibs } : {}),
      fixCommand,
      diagnostic: boundBrowserDiagnosticSummary(
        `Playwright browser launch failed due to missing Linux shared libraries${detail}. Run \`${CLI_COMMAND} doctor --fix\` (or \`${fixCommand}\`) and re-run${rerunSuffix}.`,
      ),
    }
  }

  const execMatches = [
    ...clean.matchAll(
      /Executable doesn't exist at [^\r\n]*?[\\/](chromium(?:_headless_shell)?|firefox|webkit|ffmpeg)-\d+[\\/]/gi,
    ),
  ]
  const genericMissingExec =
    /browserType\.launch:\s*Executable doesn't exist/i.test(clean) ||
    (/Executable doesn't exist at\b/i.test(clean) && /playwright/i.test(clean))
  if (execMatches.length > 0 || genericMissingExec) {
    const found = new Set(execMatches.map((m) => m[1]!.toLowerCase()))
    const browser = found.has('webkit') ? 'webkit' : found.has('firefox') ? 'firefox' : 'chromium'
    const installArgs =
      found.has('chromium_headless_shell') && !found.has('chromium')
        ? '--only-shell chromium'
        : found.has('chromium') && !found.has('chromium_headless_shell')
          ? '--no-shell chromium'
          : browser
    const fixCommand = `npx playwright install ${installArgs}`
    return {
      kind: 'missing-binary',
      browser,
      fixCommand,
      diagnostic: boundBrowserDiagnosticSummary(
        `Playwright ${browser} cannot launch (Executable doesn't exist). Run \`${CLI_COMMAND} doctor --fix\` (or \`${fixCommand}\`) and re-run.`,
      ),
    }
  }
  return null
}

/** Resolved project-local Playwright runtime metadata (exact version, browser revision, CLI, and binary). */
export interface ProjectPlaywrightInstallation {
  projectDir: string
  packageName: 'playwright-core' | 'playwright' | '@playwright/test'
  playwrightVersion?: string
  browser: string
  revision?: string
  /** Other cached browser revisions present on disk when the expected revision is absent. */
  cachedRevisions?: string[]
  /** True when cached browser binaries exist only for a different Playwright revision. */
  revisionMismatch?: boolean
  cliPath?: string
  runtimeEntryPath?: string
  browsersPath: string
  executablePath?: string
  executableExists: boolean
}

/** Primary structured MCP action for quiet, bounded browser remediation. */
const QUIET_PREFLIGHT_NEXT_ACTION = 'check_project({ steps: "preflight-browser", fix: true })'

/** Primary quiet CLI command for repairing browser binaries and OS libraries without noisy installer dumps. */
const QUIET_DOCTOR_BROWSER_FIX_COMMAND = `${CLI_COMMAND} doctor --only browser-runtime --fix`

/** Compact readiness result suitable for fast preflight probes and `scaffold_project` output. */
export interface FastBrowserReadinessResult {
  status:
    'ready' | 'missing-binary' | 'missing-libs' | 'not-installed' | 'skipped' | 'not-applicable'
  reason?: 'api-only' | 'opt-out' | 'no-tooling' | 'remote-provider'
  browser?: string
  playwrightVersion?: string
  revision?: string
  /** Cached browser revisions found on disk that do not match `revision`. */
  cachedRevisions?: string[]
  /** True when the browser cache contains a mismatched revision instead of `revision`. */
  revisionMismatch?: boolean
  executablePath?: string
  missingLibs?: string[]
  /** True when missing Linux OS shared libraries require privileged (root/admin) installation. */
  requiresPrivilegedInstall?: boolean
  /** Preferred quiet remediation action when automatic preflight can proceed without failing. */
  nextAction?: string
  /** Compact CLI command to remediate missing browser prerequisites quietly (e.g. `mlcl doctor --only browser-runtime --fix` or `npm install`). */
  fixCommand?: string
  summary: string
}

/** Command execution result for injectable browser readiness tests. */
export interface BrowserCommandResult {
  exitCode: number
  stdout: string
  stderr: string
  error?: string
  timedOut?: boolean
}

/** Injectable OS and process seam for deterministic browser-readiness testing. */
export interface BrowserReadinessDeps {
  platform: NodeJS.Platform
  env: NodeJS.ProcessEnv
  uid: number | null
  runCommand: (
    file: string,
    args: readonly string[],
    options: { cwd: string; timeoutMs: number; env?: NodeJS.ProcessEnv; signal?: AbortSignal },
  ) => Promise<BrowserCommandResult>
  probeLaunch?: (
    installation: ProjectPlaywrightInstallation,
    signal?: AbortSignal,
  ) => Promise<{ ok: boolean; executablePath?: string; error?: string }>
}

const PLAYWRIGHT_CONFIG_NAMES = [
  'playwright.config.ts',
  'playwright.config.js',
  'playwright.config.mts',
  'playwright.config.mjs',
  'playwright.config.cts',
  'playwright.config.cjs',
] as const

const PLAYWRIGHT_DEP_NAMES = [
  '@molecule/app-e2e-playwright',
  '@playwright/test',
  'playwright',
  'playwright-core',
] as const

function readJsonSafe(filePath: string): Record<string, unknown> | null {
  if (!existsSync(filePath)) return null
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
  } catch (_error) {
    return null
  }
}

function declaresAnyPlaywrightPkg(dir: string): boolean {
  const pkg = readJsonSafe(join(dir, 'package.json'))
  if (!pkg) return false
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies'] as const) {
    const deps = pkg[field]
    if (!deps || typeof deps !== 'object') continue
    for (const name of PLAYWRIGHT_DEP_NAMES) {
      if (Object.hasOwn(deps, name)) return true
    }
  }
  return false
}

function hasPlaywrightConfigIn(dir: string): boolean {
  return PLAYWRIGHT_CONFIG_NAMES.some((name) => existsSync(join(dir, name)))
}

const UI_FRAMEWORK_DEPS = new Set([
  'react',
  'react-dom',
  'vue',
  'svelte',
  'solid-js',
  'preact',
  '@angular/core',
  'vite',
  'next',
  'nuxt',
  'astro',
])

const API_ONLY_SIGNAL_DEPS = new Set(['express', 'fastify', 'hono', 'koa', '@hapi/hapi'])

function isApiOnlyProject(projectRoot: string): boolean {
  const absRoot = resolve(projectRoot)
  if (
    existsSync(join(absRoot, 'app', 'package.json')) ||
    existsSync(join(absRoot, 'web', 'package.json')) ||
    existsSync(join(absRoot, 'index.html'))
  ) {
    return false
  }
  const pkg = readJsonSafe(join(absRoot, 'package.json'))
  if (!pkg) return false
  const moleculeMeta = pkg.molecule as { projectType?: unknown } | undefined
  if (moleculeMeta?.projectType === 'api') return true
  if (
    moleculeMeta?.projectType === 'app' ||
    moleculeMeta?.projectType === 'full-stack' ||
    moleculeMeta?.projectType === 'static'
  ) {
    return false
  }
  if (Array.isArray(pkg.workspaces)) {
    const ws = pkg.workspaces.filter((w): w is string => typeof w === 'string')
    if (ws.some((w) => /(?:^|\/)(?:app|web)$/.test(w))) return false
  }
  let hasApiDep = false
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies'] as const) {
    const deps = pkg[field]
    if (!deps || typeof deps !== 'object') continue
    for (const name of Object.keys(deps as Record<string, unknown>)) {
      if (name.startsWith('@molecule/app-') || UI_FRAMEWORK_DEPS.has(name)) return false
      if (name.startsWith('@molecule/api-') || API_ONLY_SIGNAL_DEPS.has(name)) hasApiDep = true
    }
  }
  if (hasApiDep) return true
  return (
    existsSync(join(absRoot, 'src', 'server.ts')) ||
    existsSync(join(absRoot, 'src', 'handlers')) ||
    (typeof pkg.name === 'string' && /(?:^|[-_])api(?:[-_]|$)/i.test(pkg.name))
  )
}

function isExplicitBrowserOptOut(optOut: boolean | undefined, env: NodeJS.ProcessEnv): boolean {
  if (optOut === true) return true
  const provider = env.MOL_E2E_PROVIDER?.trim().toLowerCase()
  return provider === 'none' || provider === 'off' || env.MOL_E2E_SKIP === '1'
}

/** Keep user-facing browser readiness summaries strictly single-line, bounded, and free of em-dashes. */
function boundBrowserDiagnosticSummary(summary: string, maxChars = 320): string {
  const normalized = stripVTControlCharacters(summary)
    .replace(/\u2014/g, ':')
    .replace(/\s+/g, ' ')
    .trim()
  if (normalized.length <= maxChars) return normalized
  return `${normalized.slice(0, maxChars - 3).trimEnd()}...`
}

/** Candidate project directories checked for Playwright tooling (root + common app/e2e workspaces). */
export function candidatePlaywrightDirs(root: string, stepDir?: string): string[] {
  const absRoot = resolve(root)
  const raw = [
    ...(stepDir ? [resolve(stepDir)] : []),
    join(absRoot, 'app'),
    join(absRoot, 'web'),
    join(absRoot, 'e2e'),
    absRoot,
  ]
  const out: string[] = []
  for (const dir of raw) {
    if (!out.includes(dir) && existsSync(dir)) out.push(dir)
  }
  return out
}

/** Resolve the active Playwright browser cache directory from `env`. */
export function resolvePlaywrightBrowsersPath(env: NodeJS.ProcessEnv = process.env): string {
  const fromEnv = env.PLAYWRIGHT_BROWSERS_PATH?.trim()
  if (fromEnv && fromEnv !== '0') return fromEnv
  return join(env.HOME?.trim() || homedir(), '.cache', 'ms-playwright')
}

function readBrowserRevisionFromCoreDir(coreDir: string, browser: string): string | undefined {
  const browsersJson = readJsonSafe(join(coreDir, 'browsers.json'))
  const list = Array.isArray(browsersJson?.browsers) ? browsersJson.browsers : []
  const preferredNames =
    browser === 'chromium' ? ['chromium-headless-shell', 'chromium'] : [browser]
  for (const wanted of preferredNames) {
    for (const item of list) {
      if (
        item &&
        typeof item === 'object' &&
        (item as { name?: unknown }).name === wanted &&
        typeof (item as { revision?: unknown }).revision === 'string'
      ) {
        return (item as { revision: string }).revision
      }
    }
  }
  return undefined
}

function extractRevisionFromExecutablePath(
  execPath: string | undefined,
  browser: string,
): string | undefined {
  if (!execPath) return undefined
  const pattern =
    browser === 'chromium'
      ? /(?:^|[\\/])chromium(?:_headless_shell)?-(\d+)(?:[\\/]|$)/i
      : browser === 'firefox'
        ? /(?:^|[\\/])firefox-(\d+)(?:[\\/]|$)/i
        : /(?:^|[\\/])webkit-(\d+)(?:[\\/]|$)/i
  return pattern.exec(execPath)?.[1]
}

function findCachedRevisionsInCache(
  browsersPath: string,
  browser: string,
  expectedRevision?: string,
): string[] {
  if (!existsSync(browsersPath)) return []
  const dirPattern =
    browser === 'chromium'
      ? /^chromium(?:_headless_shell)?-(\d+)$/i
      : browser === 'firefox'
        ? /^firefox-(\d+)$/i
        : /^webkit-(\d+)$/i
  const found: string[] = []
  try {
    for (const entry of readdirSync(browsersPath)) {
      const m = dirPattern.exec(entry)
      const rev = m?.[1]
      if (!rev || rev === expectedRevision) continue
      if (!found.includes(rev)) found.push(rev)
    }
  } catch (_error) {
    return []
  }
  return found.sort()
}

function findRevisionExecutableInCache(
  browsersPath: string,
  browser: string,
  revision: string,
): string | undefined {
  if (!existsSync(browsersPath)) return undefined
  const candidates: string[] =
    browser === 'chromium'
      ? [
          join(
            browsersPath,
            `chromium_headless_shell-${revision}`,
            'chrome-headless-shell-linux64',
            'chrome-headless-shell',
          ),
          join(
            browsersPath,
            `chromium_headless_shell-${revision}`,
            'chrome-headless-shell-linux-arm64',
            'chrome-headless-shell',
          ),
          join(
            browsersPath,
            `chromium_headless_shell-${revision}`,
            'chrome-linux',
            'headless_shell',
          ),
          join(
            browsersPath,
            `chromium_headless_shell-${revision}`,
            'chrome-headless-shell-mac-arm64',
            'chrome-headless-shell',
          ),
          join(
            browsersPath,
            `chromium_headless_shell-${revision}`,
            'chrome-headless-shell-mac-x64',
            'chrome-headless-shell',
          ),
          join(browsersPath, `chromium-${revision}`, 'chrome-linux', 'chrome'),
          join(browsersPath, `chromium-${revision}`, 'chrome-linux64', 'chrome'),
          join(browsersPath, `chromium-${revision}`, 'chrome-linux-arm64', 'chrome'),
          join(
            browsersPath,
            `chromium-${revision}`,
            'chrome-mac',
            'Chromium.app',
            'Contents',
            'MacOS',
            'Chromium',
          ),
        ]
      : browser === 'firefox'
        ? [
            join(browsersPath, `firefox-${revision}`, 'firefox', 'firefox'),
            join(
              browsersPath,
              `firefox-${revision}`,
              'firefox',
              'Nightly.app',
              'Contents',
              'MacOS',
              'firefox',
            ),
          ]
        : [
            join(browsersPath, `webkit-${revision}`, 'pw_run.sh'),
            join(browsersPath, `webkit-${revision}`, 'minibrowser-gtk', 'MiniBrowser'),
          ]
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }
  return undefined
}

/**
 * Resolve the project's actual installed Playwright version, browser revision (from
 * `playwright-core/browsers.json`), local CLI path, and expected browser executable.
 * Never falls back to an unrelated global `npx` download.
 */
export function resolveProjectPlaywrightInstallation(
  root: string,
  stepDir?: string,
  browser = 'chromium',
  env: NodeJS.ProcessEnv = process.env,
): ProjectPlaywrightInstallation | null {
  const dirs = candidatePlaywrightDirs(root, stepDir)
  const browsersPath = resolvePlaywrightBrowsersPath(env)

  for (const dir of dirs) {
    const pkgJsonPath = join(dir, 'package.json')
    if (!existsSync(pkgJsonPath)) continue
    let req: NodeRequire
    try {
      req = createRequire(pkgJsonPath)
    } catch (_error) {
      continue
    }

    for (const pkgName of ['playwright-core', '@playwright/test', 'playwright'] as const) {
      let resolvedPkgJson: string
      try {
        resolvedPkgJson = req.resolve(`${pkgName}/package.json`)
      } catch (_error) {
        continue
      }
      const pkgDir = dirname(resolvedPkgJson)
      const manifest = readJsonSafe(resolvedPkgJson)
      const manifestVersion = typeof manifest?.version === 'string' ? manifest.version : undefined

      // Always prefer playwright-core for exact `browsers.json` revision and CLI resolution.
      let coreDir = pkgName === 'playwright-core' ? pkgDir : undefined
      let coreVersion = pkgName === 'playwright-core' ? manifestVersion : undefined
      if (!coreDir) {
        try {
          const nestedReq = createRequire(resolvedPkgJson)
          const corePkgJson = nestedReq.resolve('playwright-core/package.json')
          coreDir = dirname(corePkgJson)
          const coreManifest = readJsonSafe(corePkgJson)
          if (typeof coreManifest?.version === 'string') coreVersion = coreManifest.version
        } catch (_error) {
          // Use outer package metadata when playwright-core is not resolved separately.
        }
      }

      const cliCandidates = [
        ...(pkgName !== 'playwright-core' ? [join(pkgDir, 'cli.js')] : []),
        ...(coreDir ? [join(coreDir, 'cli.js')] : []),
        join(pkgDir, 'cli.js'),
      ]
      const cliPath = cliCandidates.find((p) => existsSync(p))
      const revision = coreDir ? readBrowserRevisionFromCoreDir(coreDir, browser) : undefined
      let runtimeEntryPath: string | undefined
      try {
        runtimeEntryPath = req.resolve(pkgName)
      } catch (_error) {
        runtimeEntryPath = undefined
      }

      let executablePath: string | undefined
      if (revision) {
        executablePath = findRevisionExecutableInCache(browsersPath, browser, revision)
      }
      const cachedRevisions: string[] = []
      let revisionMismatch = false
      if (!executablePath && runtimeEntryPath) {
        try {
          const mod = req(pkgName) as Record<string, { executablePath?: () => string }>
          const execCandidate = mod?.[browser]?.executablePath?.()
          if (typeof execCandidate === 'string' && execCandidate.trim()) {
            const candidateRev = extractRevisionFromExecutablePath(execCandidate, browser)
            if (revision && candidateRev && candidateRev !== revision) {
              revisionMismatch = true
              cachedRevisions.push(candidateRev)
            } else {
              executablePath = execCandidate
            }
          }
        } catch (_error) {
          // Executable path falls back to revision cache check above.
        }
      }

      const executableExists = Boolean(
        !revisionMismatch && executablePath && existsSync(executablePath),
      )
      if (!executableExists && revision) {
        for (const rev of findCachedRevisionsInCache(browsersPath, browser, revision)) {
          if (!cachedRevisions.includes(rev)) cachedRevisions.push(rev)
        }
        if (cachedRevisions.length > 0) revisionMismatch = true
      }
      return {
        projectDir: dir,
        packageName: pkgName,
        playwrightVersion: coreVersion ?? manifestVersion,
        browser,
        ...(revision ? { revision } : {}),
        ...(cachedRevisions.length > 0 ? { cachedRevisions } : {}),
        ...(revisionMismatch ? { revisionMismatch: true } : {}),
        ...(cliPath ? { cliPath } : {}),
        ...(runtimeEntryPath ? { runtimeEntryPath } : {}),
        browsersPath,
        ...(executablePath ? { executablePath } : {}),
        executableExists,
      }
    }
  }
  return null
}

function defaultRunCommand(
  file: string,
  args: readonly string[],
  options: { cwd: string; timeoutMs: number; env?: NodeJS.ProcessEnv; signal?: AbortSignal },
): Promise<BrowserCommandResult> {
  return new Promise((resolvePromise) => {
    execFile(
      file,
      [...args],
      {
        cwd: options.cwd,
        env: options.env ?? process.env,
        timeout: options.timeoutMs,
        maxBuffer: 8 * 1024 * 1024,
        signal: options.signal,
      },
      (err, stdout, stderr) => {
        const outStr = typeof stdout === 'string' ? stdout : String(stdout ?? '')
        const errStr = typeof stderr === 'string' ? stderr : String(stderr ?? '')
        if (!err) {
          resolvePromise({ exitCode: 0, stdout: outStr, stderr: errStr })
          return
        }
        const e = err as NodeJS.ErrnoException & { killed?: boolean; code?: number | string }
        const timedOut =
          e.killed === true || e.name === 'AbortError' || /timed ?out/i.test(e.message)
        const code = typeof e.code === 'number' ? e.code : 1
        resolvePromise({
          exitCode: code,
          stdout: outStr,
          stderr: errStr,
          error: e.message,
          timedOut,
        })
      },
    )
  })
}

async function defaultProbeLaunchInSubprocess(
  installation: ProjectPlaywrightInstallation,
  env: NodeJS.ProcessEnv,
  signal?: AbortSignal,
): Promise<{ ok: boolean; executablePath?: string; error?: string }> {
  if (!installation.runtimeEntryPath) {
    return {
      ok: false,
      error: `Could not locate Playwright runtime entry for ${installation.packageName}.`,
    }
  }
  const script = [
    'const { createRequire } = require("node:module");',
    'const req = createRequire(process.argv[1]);',
    'const mod = req(process.argv[2]);',
    'const bt = mod[process.argv[3]];',
    'if (!bt || typeof bt.launch !== "function") { console.error("Missing browser type: " + process.argv[3]); process.exit(2); }',
    'let execPath = "";',
    'try { execPath = typeof bt.executablePath === "function" ? bt.executablePath() : ""; } catch {}',
    'bt.launch({ headless: true }).then(async (b) => { await b.close(); console.log(JSON.stringify({ ok: true, executablePath: execPath })); }).catch((err) => { console.error(err && err.stack ? err.stack : String(err)); process.exit(1); });',
  ].join(' ')
  const res = await defaultRunCommand(
    process.execPath,
    [
      '-e',
      script,
      join(installation.projectDir, 'package.json'),
      installation.runtimeEntryPath,
      installation.browser,
    ],
    { cwd: installation.projectDir, timeoutMs: 20_000, env, signal },
  )
  if (res.exitCode === 0) {
    try {
      const parsed = JSON.parse(res.stdout.trim().split('\n').at(-1) ?? '{}') as {
        executablePath?: string
      }
      return { ok: true, executablePath: parsed.executablePath || installation.executablePath }
    } catch (_error) {
      return { ok: true, executablePath: installation.executablePath }
    }
  }
  const combined = [res.stderr, res.stdout, res.error].filter(Boolean).join('\n').trim()
  return {
    ok: false,
    executablePath: installation.executablePath,
    error:
      combined || `Headless ${installation.browser} launch probe failed (exit ${res.exitCode}).`,
  }
}

function defaultReadinessDeps(overrides?: Partial<BrowserReadinessDeps>): BrowserReadinessDeps {
  return {
    platform: overrides?.platform ?? process.platform,
    env: overrides?.env ?? process.env,
    uid: overrides?.uid !== undefined ? overrides.uid : (process.getuid?.() ?? null),
    runCommand: overrides?.runCommand ?? defaultRunCommand,
    probeLaunch: overrides?.probeLaunch,
  }
}

function versionTag(installation: ProjectPlaywrightInstallation): string {
  const parts: string[] = []
  if (installation.playwrightVersion) parts.push(`playwright ${installation.playwrightVersion}`)
  if (installation.revision) parts.push(`rev ${installation.revision}`)
  return parts.length > 0 ? ` (${parts.join(', ')})` : ''
}

function localInstallCommand(
  installation: ProjectPlaywrightInstallation,
  kind: 'install' | 'install-deps',
): string {
  const browserArg =
    kind === 'install' && installation.browser === 'chromium'
      ? '--only-shell chromium'
      : installation.browser
  return `npx --no-install playwright ${kind} ${browserArg}`
}

/** Project-pinned Playwright setup guidance when no Playwright package is installed in node_modules. */
export interface ProjectPinnedPlaywrightSetup {
  /** True when a workspace package.json already declares a Playwright dependency. */
  declared: boolean
  /** Concrete project-pinned setup command (never an unpinned temporary `npx playwright` install). */
  fixCommand: string
  /** Concise single-line guidance with zero em-dashes and zero raw installer output. */
  summary: string
}

/**
 * Compute concrete project-pinned setup guidance when Playwright is absent from `node_modules`.
 * Preflight never installs npm packages on its own; callers pin Playwright in the project first,
 * then re-run `check_project({ steps: "preflight-browser" })`.
 */
export function projectPinnedPlaywrightSetupGuidance(
  projectRoot: string,
  stepDir?: string,
): ProjectPinnedPlaywrightSetup {
  const absRoot = resolve(projectRoot)
  const dirs = candidatePlaywrightDirs(absRoot, stepDir)
  const declaredDir = dirs.find((dir) => declaresAnyPlaywrightPkg(dir))
  const prefixFor = (dir: string): string => {
    if (dir === join(absRoot, 'app')) return ' --prefix app'
    if (dir === join(absRoot, 'web')) return ' --prefix web'
    if (dir === join(absRoot, 'e2e')) return ' --prefix e2e'
    return ''
  }
  if (declaredDir) {
    const fixCommand = `npm${prefixFor(declaredDir)} install`
    return {
      declared: true,
      fixCommand,
      summary: `Playwright is declared in package.json but not installed in node_modules (preflight cannot install npm packages). Run \`${fixCommand}\` and then ${QUIET_PREFLIGHT_NEXT_ACTION}.`,
    }
  }
  const hasAppWorkspace = existsSync(join(absRoot, 'app', 'package.json'))
  const fixCommand = hasAppWorkspace
    ? 'npm --prefix app install -D @playwright/test'
    : 'npm install -D @playwright/test'
  return {
    declared: false,
    fixCommand,
    summary: `Playwright (@playwright/test) is not installed in this project (preflight cannot supply a missing npm package; never install Playwright in /tmp). Pin Playwright to this project with \`${fixCommand}\`, then run ${QUIET_PREFLIGHT_NEXT_ACTION}.`,
  }
}

const REQUIRED_HOST_LINUX_BROWSER_LIBS: Record<string, readonly string[]> = {
  chromium: ['libnspr4.so', 'libnss3.so', 'libgbm.so.1', 'libatk-1.0.so.0', 'libxkbcommon.so.0'],
  firefox: ['libnspr4.so', 'libnss3.so', 'libgtk-3.so.0', 'libasound.so.2'],
  webkit: ['libgtk-3.so.0', 'libgstreamer-1.0.so.0'],
}

/**
 * Fast (<600ms) strictly read-only check of Linux dynamic linker cache (`ldconfig -p`)
 * when a browser binary is not yet downloaded, so missing host shared libraries (e.g. `libnspr4.so`)
 * are reported BEFORE the caller wastes a cycle installing Chromium only to crash on launch.
 * Returns `[]` whenever `ldconfig` is unavailable or returns non-cache output (zero false positives).
 */
async function probeHostLinuxBrowserSharedLibs(
  browser: string,
  cwd: string,
  env: NodeJS.ProcessEnv,
  deps: BrowserReadinessDeps,
  signal?: AbortSignal,
): Promise<string[]> {
  if (deps.platform !== 'linux') return []
  const required =
    REQUIRED_HOST_LINUX_BROWSER_LIBS[browser] ?? REQUIRED_HOST_LINUX_BROWSER_LIBS.chromium!
  let res = await deps.runCommand('ldconfig', ['-p'], {
    cwd,
    timeoutMs: 600,
    env,
    signal,
  })
  if (res.exitCode !== 0 && /ENOENT|not found/i.test(`${res.stderr} ${res.error ?? ''}`)) {
    res = await deps.runCommand('/sbin/ldconfig', ['-p'], {
      cwd,
      timeoutMs: 600,
      env,
      signal,
    })
  }
  if (res.exitCode !== 0 || !/=>\s*\//.test(res.stdout)) return []
  const available = new Set<string>()
  for (const m of res.stdout.matchAll(/^\s*([A-Za-z0-9._+-]+\.so(?:\.[0-9A-Za-z._-]+)?)\s+\(/gm)) {
    if (m[1]) available.add(m[1].toLowerCase())
  }
  if (available.size === 0) return []
  return required.filter((lib) => {
    const target = lib.toLowerCase()
    if (available.has(target)) return false
    for (const entry of available) {
      if (entry.startsWith(`${target}.`)) return false
    }
    return true
  })
}

/**
 * Fast, strictly read-only browser readiness probe for `scaffold_project` and early checks.
 * Never installs binaries, never installs OS packages, and never invokes `sudo`.
 */
export async function probeFastBrowserReadiness(
  projectRoot: string,
  options: {
    stepDir?: string
    browser?: string
    force?: boolean
    optOut?: boolean
    projectType?: string
    sandboxMarkerPath?: string
    deps?: Partial<BrowserReadinessDeps>
  } = {},
): Promise<FastBrowserReadinessResult> {
  const deps = defaultReadinessDeps(options.deps)
  const env = deps.env

  if (isExplicitBrowserOptOut(options.optOut, env)) {
    return {
      status: 'skipped',
      reason: 'opt-out',
      summary: 'Browser E2E checks explicitly opted out.',
    }
  }

  const dirs = candidatePlaywrightDirs(projectRoot, options.stepDir)
  const hasExplicitTooling = dirs.some(
    (dir) => declaresAnyPlaywrightPkg(dir) || hasPlaywrightConfigIn(dir),
  )
  const hasTooling = options.force === true || hasExplicitTooling

  if (
    !hasExplicitTooling &&
    (options.projectType === 'api' || (!hasTooling && isApiOnlyProject(projectRoot)))
  ) {
    return {
      status: 'not-applicable',
      reason: 'api-only',
      summary: 'API-only project; browser E2E runtime is not applicable.',
    }
  }
  if (!hasTooling) {
    return {
      status: 'not-applicable',
      reason: 'no-tooling',
      summary:
        'No browser E2E tooling selected. Pass e2e: true at scaffold or pin @playwright/test locally + check_project({ steps: "preflight-browser,e2e" }) instead of installing Playwright in /tmp.',
    }
  }
  if (
    env.MOL_E2E_PROVIDER?.trim() === 'preview' ||
    env.PW_TEST_CONNECT_WS_ENDPOINT ||
    env.SELENIUM_REMOTE_URL
  ) {
    return {
      status: 'skipped',
      reason: 'remote-provider',
      summary: 'Remote or preview E2E provider configured.',
    }
  }

  const browser = options.browser?.trim() || env.MOL_E2E_BROWSER?.trim() || 'chromium'
  const installation = resolveProjectPlaywrightInstallation(
    projectRoot,
    options.stepDir,
    browser,
    env,
  )
  if (!installation) {
    const setup = projectPinnedPlaywrightSetupGuidance(projectRoot, options.stepDir)
    return {
      status: 'not-installed',
      browser,
      fixCommand: setup.fixCommand,
      summary: boundBrowserDiagnosticSummary(setup.summary),
    }
  }

  const tag = versionTag(installation)
  const isNonRootPosix = deps.platform !== 'win32' && deps.uid !== 0
  if (!installation.executableExists || !installation.executablePath) {
    const mismatchMeta = {
      ...(installation.cachedRevisions?.length
        ? { cachedRevisions: installation.cachedRevisions }
        : {}),
      ...(installation.revisionMismatch ? { revisionMismatch: true } : {}),
    }
    const mismatchClause =
      installation.revisionMismatch && installation.cachedRevisions?.length
        ? `revision mismatch (cached rev ${installation.cachedRevisions.slice(0, 2).join(', ')}, need rev ${installation.revision ?? 'pinned'})`
        : ''
    const missingHostLibs = await probeHostLinuxBrowserSharedLibs(
      browser,
      installation.projectDir,
      env,
      deps,
    )
    if (missingHostLibs.length > 0) {
      const listed = missingHostLibs.slice(0, 3).join(', ')
      const extra = missingHostLibs.length > 3 ? `, +${missingHostLibs.length - 3} more` : ''
      if (isNonRootPosix) {
        return {
          status: 'missing-binary',
          browser,
          ...(installation.playwrightVersion
            ? { playwrightVersion: installation.playwrightVersion }
            : {}),
          ...(installation.revision ? { revision: installation.revision } : {}),
          ...mismatchMeta,
          missingLibs: missingHostLibs,
          requiresPrivilegedInstall: true,
          fixCommand: QUIET_DOCTOR_BROWSER_FIX_COMMAND,
          summary: boundBrowserDiagnosticSummary(
            `Playwright ${browser}${tag} ${mismatchClause ? `${mismatchClause}, ` : ''}binary and Linux libs (${listed}${extra}) missing; root/admin required (refusing automatic sudo). Run \`${QUIET_DOCTOR_BROWSER_FIX_COMMAND}\`.`,
          ),
        }
      }
      return {
        status: 'missing-binary',
        browser,
        ...(installation.playwrightVersion
          ? { playwrightVersion: installation.playwrightVersion }
          : {}),
        ...(installation.revision ? { revision: installation.revision } : {}),
        ...mismatchMeta,
        missingLibs: missingHostLibs,
        requiresPrivilegedInstall: true,
        nextAction: QUIET_PREFLIGHT_NEXT_ACTION,
        fixCommand: QUIET_DOCTOR_BROWSER_FIX_COMMAND,
        summary: boundBrowserDiagnosticSummary(
          `Playwright ${browser}${tag} ${mismatchClause ? `${mismatchClause}, ` : ''}binary and Linux libs (${listed}${extra}) missing. Run \`${QUIET_DOCTOR_BROWSER_FIX_COMMAND}\` or ${QUIET_PREFLIGHT_NEXT_ACTION}.`,
        ),
      }
    }
    return {
      status: 'missing-binary',
      browser,
      ...(installation.playwrightVersion
        ? { playwrightVersion: installation.playwrightVersion }
        : {}),
      ...(installation.revision ? { revision: installation.revision } : {}),
      ...mismatchMeta,
      requiresPrivilegedInstall: false,
      nextAction: QUIET_PREFLIGHT_NEXT_ACTION,
      summary: boundBrowserDiagnosticSummary(
        mismatchClause
          ? `Playwright ${browser}${tag} ${mismatchClause}. Run \`${CLI_COMMAND} doctor --fix\` or ${QUIET_PREFLIGHT_NEXT_ACTION} to install quietly.`
          : `Playwright ${browser}${tag} binary is missing. Run \`${CLI_COMMAND} doctor --fix\` or ${QUIET_PREFLIGHT_NEXT_ACTION} to install quietly.`,
      ),
    }
  }

  if (deps.platform === 'linux') {
    const lddRes = await deps.runCommand('ldd', [installation.executablePath], {
      cwd: installation.projectDir,
      timeoutMs: 1_200,
      env,
    })
    const combined = `${lddRes.stdout}\n${lddRes.stderr}`
    const missingLibs = extractMissingPlaywrightSharedLibs(combined)
    if (missingLibs.length > 0) {
      const listed = missingLibs.slice(0, 4).join(', ')
      const extra = missingLibs.length > 4 ? `, +${missingLibs.length - 4} more` : ''
      if (isNonRootPosix) {
        return {
          status: 'missing-libs',
          browser,
          ...(installation.playwrightVersion
            ? { playwrightVersion: installation.playwrightVersion }
            : {}),
          ...(installation.revision ? { revision: installation.revision } : {}),
          executablePath: installation.executablePath,
          missingLibs,
          requiresPrivilegedInstall: true,
          fixCommand: QUIET_DOCTOR_BROWSER_FIX_COMMAND,
          summary: boundBrowserDiagnosticSummary(
            `Playwright ${browser}${tag} missing Linux libs (${listed}${extra}); root/admin required (refusing automatic sudo). Run \`${QUIET_DOCTOR_BROWSER_FIX_COMMAND}\`.`,
          ),
        }
      }
      return {
        status: 'missing-libs',
        browser,
        ...(installation.playwrightVersion
          ? { playwrightVersion: installation.playwrightVersion }
          : {}),
        ...(installation.revision ? { revision: installation.revision } : {}),
        executablePath: installation.executablePath,
        missingLibs,
        requiresPrivilegedInstall: true,
        nextAction: QUIET_PREFLIGHT_NEXT_ACTION,
        fixCommand: QUIET_DOCTOR_BROWSER_FIX_COMMAND,
        summary: boundBrowserDiagnosticSummary(
          `Playwright ${browser}${tag} missing Linux libs (${listed}${extra}). Run \`${QUIET_DOCTOR_BROWSER_FIX_COMMAND}\` or ${QUIET_PREFLIGHT_NEXT_ACTION} to install quietly.`,
        ),
      }
    }
  }

  return {
    status: 'ready',
    browser,
    ...(installation.playwrightVersion
      ? { playwrightVersion: installation.playwrightVersion }
      : {}),
    ...(installation.revision ? { revision: installation.revision } : {}),
    executablePath: installation.executablePath,
    requiresPrivilegedInstall: false,
    summary: boundBrowserDiagnosticSummary(
      `Playwright ${browser}${tag} is ready. Reuse project-local Playwright via check_project({ steps: "e2e" }) instead of installing in /tmp.`,
    ),
  }
}

/** Result of full standalone browser readiness preflight & optional quiet remediation. */
export interface StandaloneBrowserPreflightResult {
  ready: boolean
  skipped?: boolean
  installed: boolean
  installedDeps: boolean
  browser: string
  playwrightVersion?: string
  revision?: string
  cachedRevisions?: string[]
  revisionMismatch?: boolean
  executablePath?: string
  reason?:
    | 'missing-binary'
    | 'missing-libs'
    | 'launch-failed'
    | 'not-installed'
    | 'install-failed'
    | 'opt-out'
    | 'api-only'
  missingLibs?: string[]
  fixCommand?: string
  requiresPrivilegedInstall: boolean
  summary: string
  /** Captured installer/probe log lines written locally to the check log file (bounded in summary). */
  capturedLog: string
}

/**
 * Full preflight + quiet remediation for standalone Playwright projects (without
 * `@molecule/app-e2e-playwright` or invoked explicitly via `preflight-browser`):
 * - Resolves the project's exact Playwright version and browser revision (never arbitrary npx).
 * - Quietly installs a missing browser binary when `autoInstall !== false`.
 * - Permits quiet OS-dependency remediation (`installDeps: true`) ONLY when explicitly authorized
 *   AND running with root privileges (`uid === 0` on POSIX): NEVER silently invokes `sudo`.
 * - Re-probes actual headless browser launch after remediation.
 * - Captures verbose installer output in `capturedLog` while keeping `summary` compact and bounded.
 */
export async function runStandalonePlaywrightPreflight(
  root: string,
  stepDir: string,
  options: {
    browser?: string
    autoInstall?: boolean
    installDeps?: boolean
    optOut?: boolean
    projectType?: string
    signal?: AbortSignal
    note?: (text: string) => void
    deps?: Partial<BrowserReadinessDeps>
  } = {},
): Promise<StandaloneBrowserPreflightResult> {
  const deps = defaultReadinessDeps(options.deps)
  const env = deps.env
  const browser = options.browser?.trim() || env.MOL_E2E_BROWSER?.trim() || 'chromium'
  const logChunks: string[] = []
  const recordLog = (label: string, text: string): void => {
    if (!text.trim()) return
    logChunks.push(`=== ${label} ===\n${text.trim()}`)
  }

  if (isExplicitBrowserOptOut(options.optOut, env)) {
    return {
      ready: true,
      skipped: true,
      installed: false,
      installedDeps: false,
      browser,
      reason: 'opt-out',
      requiresPrivilegedInstall: false,
      summary: 'Browser E2E preflight skipped by explicit opt-out.',
      capturedLog: '',
    }
  }

  let installation = resolveProjectPlaywrightInstallation(root, stepDir, browser, env)
  if (!installation) {
    if (options.projectType === 'api' || isApiOnlyProject(root)) {
      return {
        ready: true,
        skipped: true,
        installed: false,
        installedDeps: false,
        browser,
        reason: 'api-only',
        requiresPrivilegedInstall: false,
        summary: 'API-only project; browser E2E preflight is not applicable.',
        capturedLog: '',
      }
    }
    const setup = projectPinnedPlaywrightSetupGuidance(root, stepDir)
    return {
      ready: false,
      installed: false,
      installedDeps: false,
      browser,
      reason: 'not-installed',
      fixCommand: setup.fixCommand,
      requiresPrivilegedInstall: false,
      summary: boundBrowserDiagnosticSummary(setup.summary),
      capturedLog: '',
    }
  }

  const tag = versionTag(installation)
  const probeLaunch = (
    inst: ProjectPlaywrightInstallation,
  ): Promise<{ ok: boolean; executablePath?: string; error?: string }> =>
    deps.probeLaunch
      ? deps.probeLaunch(inst, options.signal)
      : defaultProbeLaunchInSubprocess(inst, env, options.signal)

  const checkLddMissingLibs = async (execPath: string | undefined): Promise<string[]> => {
    if (deps.platform !== 'linux' || !execPath || !existsSync(execPath)) return []
    const lddRes = await deps.runCommand('ldd', [execPath], {
      cwd: installation!.projectDir,
      timeoutMs: 5_000,
      env,
      signal: options.signal,
    })
    const combined = `${lddRes.stdout}\n${lddRes.stderr}`
    const libs = extractMissingPlaywrightSharedLibs(combined)
    if (libs.length > 0) recordLog(`ldd ${execPath}`, combined)
    return libs
  }

  let installedBinary = false

  // 1. Missing binary check (including mismatched browser revision for this project's Playwright).
  if (!installation.executableExists) {
    const installFixCmd = localInstallCommand(installation, 'install')
    const mismatchMeta = {
      ...(installation.cachedRevisions?.length
        ? { cachedRevisions: installation.cachedRevisions }
        : {}),
      ...(installation.revisionMismatch ? { revisionMismatch: true } : {}),
    }
    const mismatchClause =
      installation.revisionMismatch && installation.cachedRevisions?.length
        ? `revision mismatch (cached rev ${installation.cachedRevisions.slice(0, 2).join(', ')}, need rev ${installation.revision ?? 'pinned'})`
        : ''
    if (options.autoInstall === false || env.MOL_E2E_SKIP_BROWSER_INSTALL === '1') {
      const missingHostLibs = await probeHostLinuxBrowserSharedLibs(
        browser,
        installation.projectDir,
        env,
        deps,
        options.signal,
      )
      if (missingHostLibs.length > 0) {
        const combinedFixCmd = formatBoundedInstallDepsCommand(
          `${installFixCmd} && ${localInstallCommand(installation, 'install-deps')}`,
        )
        const listed = missingHostLibs.slice(0, 3).join(', ')
        const extra = missingHostLibs.length > 3 ? `, +${missingHostLibs.length - 3} more` : ''
        const isNonRootPosix = deps.platform !== 'win32' && deps.uid !== 0
        return {
          ready: false,
          installed: false,
          installedDeps: false,
          browser,
          ...(installation.playwrightVersion
            ? { playwrightVersion: installation.playwrightVersion }
            : {}),
          ...(installation.revision ? { revision: installation.revision } : {}),
          ...mismatchMeta,
          reason: 'missing-binary',
          missingLibs: missingHostLibs,
          fixCommand: combinedFixCmd,
          requiresPrivilegedInstall: true,
          summary: boundBrowserDiagnosticSummary(
            isNonRootPosix
              ? `Playwright ${browser}${tag} ${mismatchClause ? `${mismatchClause}, ` : ''}binary and Linux libs (${listed}${extra}) are missing; root/admin setup is required for OS libs (refusing automatic sudo). Run \`${CLI_COMMAND} doctor --fix\` or have an admin run fixCommand.`
              : `Playwright ${browser}${tag} ${mismatchClause ? `${mismatchClause}, ` : ''}binary and Linux libs (${listed}${extra}) are missing. Run \`${CLI_COMMAND} doctor --fix\` or ${QUIET_PREFLIGHT_NEXT_ACTION}.`,
          ),
          capturedLog: logChunks.join('\n\n'),
        }
      }
      return {
        ready: false,
        installed: false,
        installedDeps: false,
        browser,
        ...(installation.playwrightVersion
          ? { playwrightVersion: installation.playwrightVersion }
          : {}),
        ...(installation.revision ? { revision: installation.revision } : {}),
        ...mismatchMeta,
        reason: 'missing-binary',
        fixCommand: installFixCmd,
        requiresPrivilegedInstall: false,
        summary: boundBrowserDiagnosticSummary(
          mismatchClause
            ? `Playwright ${browser}${tag} ${mismatchClause}. Run \`${CLI_COMMAND} doctor --fix\` or ${QUIET_PREFLIGHT_NEXT_ACTION}.`
            : `Playwright ${browser}${tag} executable is not installed. Run \`${CLI_COMMAND} doctor --fix\` or ${QUIET_PREFLIGHT_NEXT_ACTION}.`,
        ),
        capturedLog: logChunks.join('\n\n'),
      }
    }
    if (!installation.cliPath) {
      return {
        ready: false,
        installed: false,
        installedDeps: false,
        browser,
        ...(installation.playwrightVersion
          ? { playwrightVersion: installation.playwrightVersion }
          : {}),
        ...(installation.revision ? { revision: installation.revision } : {}),
        ...mismatchMeta,
        reason: 'install-failed',
        fixCommand: installFixCmd,
        requiresPrivilegedInstall: false,
        summary: boundBrowserDiagnosticSummary(
          `Playwright ${browser}${tag} binary is missing and local Playwright CLI could not be resolved. Run \`${CLI_COMMAND} doctor --fix\` or \`${installFixCmd}\`.`,
        ),
        capturedLog: logChunks.join('\n\n'),
      }
    }

    options.note?.(`installing Playwright ${browser}${tag} quietly`)
    const installArgs =
      browser === 'chromium'
        ? [installation.cliPath, 'install', '--only-shell', 'chromium']
        : [installation.cliPath, 'install', browser]
    const installRes = await deps.runCommand(process.execPath, installArgs, {
      cwd: installation.projectDir,
      timeoutMs: 180_000,
      env,
      signal: options.signal,
    })
    recordLog(
      `playwright install ${browser}`,
      [installRes.stdout, installRes.stderr, installRes.error].filter(Boolean).join('\n'),
    )
    if (installRes.exitCode !== 0) {
      const reasonText = installRes.timedOut
        ? 'timed out'
        : `exited with status ${installRes.exitCode}`
      return {
        ready: false,
        installed: false,
        installedDeps: false,
        browser,
        ...(installation.playwrightVersion
          ? { playwrightVersion: installation.playwrightVersion }
          : {}),
        ...(installation.revision ? { revision: installation.revision } : {}),
        ...mismatchMeta,
        reason: 'install-failed',
        fixCommand: installFixCmd,
        requiresPrivilegedInstall: false,
        summary: boundBrowserDiagnosticSummary(
          `Playwright ${browser}${tag} installation failed (${reasonText}). Run \`${CLI_COMMAND} doctor --fix\` or \`${installFixCmd}\`.`,
        ),
        capturedLog: logChunks.join('\n\n'),
      }
    }
    installedBinary = true
    const refreshed = resolveProjectPlaywrightInstallation(root, stepDir, browser, env)
    if (refreshed) installation = refreshed
  }

  // 2. Check Linux shared libraries + real revision-aware headless launch probe.
  let missingLibs = await checkLddMissingLibs(installation.executablePath)
  let launchProbe: { ok: boolean; executablePath?: string; error?: string } | null = null

  if (missingLibs.length === 0) {
    launchProbe = await probeLaunch(installation)
    if (launchProbe.ok) {
      const launchedExec = launchProbe.executablePath || installation.executablePath
      const launchedRev = extractRevisionFromExecutablePath(launchedExec, browser)
      if (installation.revision && launchedRev && launchedRev !== installation.revision) {
        return {
          ready: false,
          installed: installedBinary,
          installedDeps: false,
          browser,
          ...(installation.playwrightVersion
            ? { playwrightVersion: installation.playwrightVersion }
            : {}),
          revision: installation.revision,
          cachedRevisions: [launchedRev],
          revisionMismatch: true,
          ...(launchedExec ? { executablePath: launchedExec } : {}),
          reason: 'missing-binary',
          fixCommand: localInstallCommand(installation, 'install'),
          requiresPrivilegedInstall: false,
          summary: boundBrowserDiagnosticSummary(
            `Playwright ${browser}${tag} launch evidence revision mismatch (launched rev ${launchedRev}, expected rev ${installation.revision}). Run \`${CLI_COMMAND} doctor --fix\` or ${QUIET_PREFLIGHT_NEXT_ACTION}.`,
          ),
          capturedLog: logChunks.join('\n\n'),
        }
      }
      return {
        ready: true,
        installed: installedBinary,
        installedDeps: false,
        browser,
        ...(installation.playwrightVersion
          ? { playwrightVersion: installation.playwrightVersion }
          : {}),
        ...(installation.revision ? { revision: installation.revision } : {}),
        ...(launchedExec ? { executablePath: launchedExec } : {}),
        requiresPrivilegedInstall: false,
        summary: boundBrowserDiagnosticSummary(
          installedBinary
            ? `Playwright ${browser}${tag} installed and verified ready (headless launch verified).`
            : `Playwright ${browser}${tag} is ready (headless launch verified).`,
        ),
        capturedLog: logChunks.join('\n\n'),
      }
    }
    if (launchProbe.error) {
      recordLog(`launch probe ${browser}`, launchProbe.error)
      missingLibs = extractMissingPlaywrightSharedLibs(launchProbe.error)
    }
  }

  const rawFailureText =
    launchProbe?.error ??
    (missingLibs.length > 0
      ? `Host system is missing dependencies to run browsers.\nMissing libraries:\n${missingLibs.join('\n')}`
      : '')
  const diagnosed = diagnosePlaywrightLaunchFailure(rawFailureText, {
    stepKind: 'preflight-browser',
  })

  // 3. Missing Linux OS shared libraries: permit quiet remediation ONLY when explicitly authorized
  //    (`installDeps: true`) AND running with root privileges (`uid === 0` on POSIX). NEVER run sudo!
  if (missingLibs.length > 0 || diagnosed?.kind === 'missing-libs') {
    const libs = missingLibs.length > 0 ? missingLibs : (diagnosed?.missingLibs ?? [])
    const rawDepsCmd = localInstallCommand(installation, 'install-deps')
    const boundedDepsCmd = formatBoundedInstallDepsCommand(rawDepsCmd)
    const libsSummary =
      libs.length > 0
        ? ` (${libs.slice(0, 4).join(', ')}${libs.length > 4 ? `, +${libs.length - 4} more` : ''})`
        : ''

    const allowInstallDeps =
      options.installDeps === true ||
      (options.installDeps !== false && env.MOL_E2E_INSTALL_DEPS === '1')
    const isNonRootPosix = deps.platform !== 'win32' && deps.uid !== 0
    if (!allowInstallDeps) {
      return {
        ready: false,
        installed: installedBinary,
        installedDeps: false,
        browser,
        ...(installation.playwrightVersion
          ? { playwrightVersion: installation.playwrightVersion }
          : {}),
        ...(installation.revision ? { revision: installation.revision } : {}),
        ...(installation.executablePath ? { executablePath: installation.executablePath } : {}),
        reason: 'missing-libs',
        ...(libs.length > 0 ? { missingLibs: libs } : {}),
        fixCommand: boundedDepsCmd,
        requiresPrivilegedInstall: true,
        summary: boundBrowserDiagnosticSummary(
          isNonRootPosix
            ? `Playwright ${browser}${tag} missing Linux libs${libsSummary}; root/admin privileges are required (refusing automatic sudo). Run \`${CLI_COMMAND} doctor --fix\` or have an admin run fixCommand.`
            : `Playwright ${browser}${tag} missing Linux libs${libsSummary}. Run \`${CLI_COMMAND} doctor --fix\` or ${QUIET_PREFLIGHT_NEXT_ACTION} and re-run.`,
        ),
        capturedLog: logChunks.join('\n\n'),
      }
    }

    if (isNonRootPosix) {
      return {
        ready: false,
        installed: installedBinary,
        installedDeps: false,
        browser,
        ...(installation.playwrightVersion
          ? { playwrightVersion: installation.playwrightVersion }
          : {}),
        ...(installation.revision ? { revision: installation.revision } : {}),
        ...(installation.executablePath ? { executablePath: installation.executablePath } : {}),
        reason: 'missing-libs',
        ...(libs.length > 0 ? { missingLibs: libs } : {}),
        fixCommand: boundedDepsCmd,
        requiresPrivilegedInstall: true,
        summary: boundBrowserDiagnosticSummary(
          `Playwright ${browser}${tag} needs root to install Linux libs${libsSummary}; refusing to run sudo automatically. Run \`${CLI_COMMAND} doctor --fix\` or have an admin run fixCommand.`,
        ),
        capturedLog: logChunks.join('\n\n'),
      }
    }

    if (!installation.cliPath) {
      return {
        ready: false,
        installed: installedBinary,
        installedDeps: false,
        browser,
        ...(installation.playwrightVersion
          ? { playwrightVersion: installation.playwrightVersion }
          : {}),
        ...(installation.revision ? { revision: installation.revision } : {}),
        reason: 'missing-libs',
        ...(libs.length > 0 ? { missingLibs: libs } : {}),
        fixCommand: boundedDepsCmd,
        requiresPrivilegedInstall: true,
        summary: boundBrowserDiagnosticSummary(
          `Playwright ${browser}${tag} cannot install missing Linux shared libraries${libsSummary}: local Playwright CLI not found. Run \`${CLI_COMMAND} doctor --fix\` or \`${boundedDepsCmd}\`.`,
        ),
        capturedLog: logChunks.join('\n\n'),
      }
    }

    options.note?.(`installing Playwright ${browser}${tag} OS dependencies quietly`)
    const depsRes = await deps.runCommand(
      process.execPath,
      [installation.cliPath, 'install-deps', browser],
      {
        cwd: installation.projectDir,
        timeoutMs: 240_000,
        env: { ...env, DEBIAN_FRONTEND: 'noninteractive' },
        signal: options.signal,
      },
    )
    recordLog(
      `playwright install-deps ${browser}`,
      [depsRes.stdout, depsRes.stderr, depsRes.error].filter(Boolean).join('\n'),
    )
    if (depsRes.exitCode !== 0) {
      const reasonText = depsRes.timedOut ? 'timed out' : `exited with status ${depsRes.exitCode}`
      return {
        ready: false,
        installed: installedBinary,
        installedDeps: false,
        browser,
        ...(installation.playwrightVersion
          ? { playwrightVersion: installation.playwrightVersion }
          : {}),
        ...(installation.revision ? { revision: installation.revision } : {}),
        reason: 'missing-libs',
        ...(libs.length > 0 ? { missingLibs: libs } : {}),
        fixCommand: boundedDepsCmd,
        requiresPrivilegedInstall: true,
        summary: boundBrowserDiagnosticSummary(
          `Playwright ${browser}${tag} OS dependency install failed (${reasonText}; missing${libsSummary}). Run \`${CLI_COMMAND} doctor --fix\` or \`${boundedDepsCmd}\`.`,
        ),
        capturedLog: logChunks.join('\n\n'),
      }
    }

    // Re-probe actual executable launch after quiet OS dependency installation!
    const reprobe = await probeLaunch(installation)
    if (reprobe.ok) {
      return {
        ready: true,
        installed: installedBinary,
        installedDeps: true,
        browser,
        ...(installation.playwrightVersion
          ? { playwrightVersion: installation.playwrightVersion }
          : {}),
        ...(installation.revision ? { revision: installation.revision } : {}),
        ...(reprobe.executablePath || installation.executablePath
          ? { executablePath: reprobe.executablePath || installation.executablePath }
          : {}),
        requiresPrivilegedInstall: false,
        summary: boundBrowserDiagnosticSummary(
          `Playwright ${browser}${tag} installed missing Linux shared libraries${libsSummary} and verified headless launch.`,
        ),
        capturedLog: logChunks.join('\n\n'),
      }
    }
    if (reprobe.error) recordLog(`re-probe launch ${browser}`, reprobe.error)
    const remainingLibs = reprobe.error ? extractMissingPlaywrightSharedLibs(reprobe.error) : libs
    return {
      ready: false,
      installed: installedBinary,
      installedDeps: true,
      browser,
      ...(installation.playwrightVersion
        ? { playwrightVersion: installation.playwrightVersion }
        : {}),
      ...(installation.revision ? { revision: installation.revision } : {}),
      reason: remainingLibs.length > 0 ? 'missing-libs' : 'launch-failed',
      ...(remainingLibs.length > 0 ? { missingLibs: remainingLibs } : {}),
      fixCommand: boundedDepsCmd,
      requiresPrivilegedInstall: remainingLibs.length > 0,
      summary: boundBrowserDiagnosticSummary(
        `Playwright ${browser}${tag} failed launch re-probe after OS deps install${remainingLibs.length > 0 ? ` (still missing: ${remainingLibs.slice(0, 4).join(', ')})` : ''}.`,
      ),
      capturedLog: logChunks.join('\n\n'),
    }
  }

  // 4. Other launch failure (or missing-binary detected by launch error).
  if (diagnosed) {
    return {
      ready: false,
      installed: installedBinary,
      installedDeps: false,
      browser,
      ...(installation.playwrightVersion
        ? { playwrightVersion: installation.playwrightVersion }
        : {}),
      ...(installation.revision ? { revision: installation.revision } : {}),
      reason: diagnosed.kind,
      fixCommand: diagnosed.fixCommand,
      requiresPrivilegedInstall: false,
      summary: boundBrowserDiagnosticSummary(diagnosed.diagnostic),
      capturedLog: logChunks.join('\n\n'),
    }
  }

  const firstErrLine = stripVTControlCharacters(launchProbe?.error ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean)
  return {
    ready: false,
    installed: installedBinary,
    installedDeps: false,
    browser,
    ...(installation.playwrightVersion
      ? { playwrightVersion: installation.playwrightVersion }
      : {}),
    ...(installation.revision ? { revision: installation.revision } : {}),
    reason: 'launch-failed',
    requiresPrivilegedInstall: false,
    summary: boundBrowserDiagnosticSummary(
      `Playwright ${browser}${tag} failed headless launch check${firstErrLine ? `: ${firstErrLine.slice(0, 180)}` : '.'}`,
    ),
    capturedLog: logChunks.join('\n\n'),
  }
}
