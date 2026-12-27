/**
 * `mlcl check` — run the project's own checks (typecheck, lint, build, unit
 * tests, e2e, a live service assertion), discovered from its package.json scripts, and return one
 * compact report with the first actionable errors.
 *
 * The policy, error extraction and report format are a local-execution port of
 * the IDE's `check` tool (`molecule-dev/api/src/ai/check-tool.ts` — Synthase's
 * verification primitive): an agent that works on a molecule project gets the
 * same one-call verification loop whether it runs inside the IDE sandbox or on
 * the user's machine. Keep the two behaviorally in sync; the sandbox original
 * carries the fuller narrative for why each rule exists.
 *
 * Local-execution differences, all deliberate:
 * - discovery reads the filesystem directly (no script-through-shell);
 * - steps run through `bash -c` with a Node-side timeout (macOS has no GNU
 *   `timeout`);
 * - no heap cap and no platform-env sourcing — the user's machine is not a
 *   1-CPU sandbox, and npm scripts load their own .env;
 * - logs land in `<root>/node_modules/.cache/mlcl-check/` (always ignored, no
 *   .gitignore churn).
 *
 * @module
 */

import type { Dirent } from 'node:fs'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:net'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { stripVTControlCharacters } from 'node:util'

import { CLI_COMMAND } from '#cli-command'

import { acquireCheckLock } from './check-lock.js'
import { spawnCheckCommand } from './check-process.js'
import { runStaticQualityChecks } from './check-quality.js'
import { readRustCheckPackage } from './check-rust.js'
import { runServeCheck } from './check-serve.js'
import { isFlutterApp } from './flutter-bonds.js'
import { isGoProject } from './go-project.js'
import { isJavaProject } from './java-project.js'
import { isKotlinApp } from './kotlin-bonds.js'
import { NPM_DIAGNOSTICS } from './npm-diagnostics.js'
import { isPhpProject, validatePhpProject } from './php-project.js'
import { isPythonProject, preparePythonRuntime } from './python-project.js'
import { isRubyProject } from './ruby-project.js'
import { isSwiftApp } from './swift-bonds.js'

const SCRIPT_CHECK_STEPS = ['typecheck', 'lint', 'build', 'unit', 'e2e'] as const
type ScriptCheckStepKind = (typeof SCRIPT_CHECK_STEPS)[number]

/** The kinds of step `check` can run, in report order. */
export const CHECK_STEP_KINDS = [...SCRIPT_CHECK_STEPS, 'serve'] as const

/**
 * The steps a check with no `steps` runs: the quick pass after an edit. The tests take minutes
 * (a machine's first e2e run installs its Playwright browser), so they run when asked for (`--steps unit,e2e`), as the
 * Molecule harness's `check` tool leaves them to its test runner.
 */
export const DEFAULT_CHECK_STEPS = ['typecheck', 'lint', 'build'] as const

/** One kind of check step. */
export type CheckStepKind = (typeof CHECK_STEP_KINDS)[number]

/** Default wall clock per step kind; each is also capped by the whole call's budget. */
export const CHECK_STEP_TIMEOUT_MS: Readonly<Record<ScriptCheckStepKind, number>> = {
  typecheck: 150_000,
  lint: 120_000,
  build: 240_000,
  unit: 180_000,
  e2e: 270_000,
}

// Without ext-scrypt the portable PHP password contract runs three memory-hard derivations.
const PHP_UNIT_TIMEOUT_MS = 600_000
const NATIVE_CHECK_STEP_TIMEOUT_MS = 600_000
/** The first Go command may compile the entire dependency graph from an empty cache. */
const GO_CHECK_STEP_TIMEOUT_MS = 300_000

/** Most errors a step's report lists. */
export const MAX_REPORTED_ERRORS = 5

/** Longest single error line in a report. */
export const MAX_ERROR_LINE_CHARS = 300

/** Most HTML pages a build step's manifest names (other files are counted by extension). */
export const MAX_MANIFEST_PATHS = 15

/** Where each step's full log is written, under the checked project's root. */
export const checkLogDir = (root: string): string =>
  join(root, 'node_modules', '.cache', 'mlcl-check')

/** One package the checks can run in, as discovery saw it. */
export interface CheckPackage {
  /** Native projects select their own toolchain instead of npm scripts. */
  runtime?: 'rust' | 'php' | 'ruby' | 'java' | 'elixir' | 'csharp' | 'kotlin' | 'flutter' | 'swift'
  /** A Kotlin starter keeps the app outside npm workspaces. */
  kotlinRoot?: boolean
  /** A Flutter starter keeps the app outside npm workspaces. */
  flutterRoot?: boolean
  /** Whether Cargo steps should pass `--locked` (default true for Rust API projects). */
  cargoLocked?: boolean
  /** Whether this Cargo package is a Tauri v2 desktop shell (`src-tauri/`). */
  tauri?: boolean
  /** Absolute path. */
  dir: string
  /** Path relative to the check root (`.` for the root itself). */
  rel: string
  /** A Go API workspace has compiler checks even without npm scripts. */
  go?: boolean
  /** The package.json `scripts`. */
  scripts: Record<string, string>
  /** Whether package.json declares `workspaces`. */
  workspaces: boolean
  /** Whether a tsconfig.json sits next to it. */
  hasTsconfig: boolean
  /** Whether that tsconfig is solution-style (`references`). */
  tsconfigReferences: boolean
  /** The playwright.config.* filename in this dir, if any. */
  playwrightConfig: string | null
  /** Whether this is an mlcl Python API project. */
  python?: boolean
}

interface CheckStepCommand {
  /** Display name, e.g. `typecheck (app)`. */
  name: string
  /** Absolute dir the command runs in. */
  dir: string
  /** The command, run in `dir`. */
  command: string
  /** Wall clock for this step. */
  timeoutMs: number
  /** Full log path. */
  logPath: string
}

interface ScriptCheckStep extends CheckStepCommand {
  kind: ScriptCheckStepKind
  /** Cargo steps share the build directory lock and run in sequence. */
  cargo?: true
  /** Gradle tasks share a project build directory. */
  kotlin?: true
  /** .NET build/test/format commands share obj/ and bin/ directories. */
  dotnet?: true
  /** Flutter pub, analyze, test and build share generated files. */
  flutter?: true
  /** Tauri desktop Cargo steps wait for the frontend build so `frontendDist` exists. */
  tauri?: true
  /** Build output dirs to list on success (build steps only). */
  outDirs?: string[]
  /** Extra environment variables passed to this check command. */
  extraEnv?: Record<string, string>
  /**
   * Set on a `build` step whose plain `&&` script chain provably runs an equivalent
   * `tsc` check over the same `tsconfig.json` as the workspace's `typecheck` step.
   */
  typecheckFromBuild?: true
  /**
   * Set on a `lint` step whose command or resolved npm script mutates workspace files
   * (for example `--fix` or `--write`) so compile/build/test steps wait for it.
   */
  mutatesFiles?: true
}

interface ServeCheckStep extends CheckStepCommand {
  kind: 'serve'
  ready: URL
  run: string
  requireOk?: boolean
}

/** A step `check` will run. */
export type PlannedCheckStep = ScriptCheckStep | ServeCheckStep

/** A step `check` did not run, and why. */
export interface SkippedCheckStep {
  kind: CheckStepKind
  name: string
  reason: string
}

/** What one step came to. */
export interface CheckStepResult {
  kind: CheckStepKind
  name: string
  status: 'passed' | 'failed' | 'timeout' | 'error' | 'skipped'
  durationMs: number
  /** The first few actionable errors, deduplicated and truncated. */
  errors: string[]
  /** How many distinct errors there were in total. */
  errorTotal: number
  /** A one-line tally, e.g. `Tests 3 failed | 40 passed (43)`. */
  summary?: string
  /** For a build: what its output dir now contains. */
  manifest?: string
  /** Selected Vite diagnostics, including warnings from passing builds. */
  buildWarnings?: string[]
  /** Why it was skipped (status `skipped`). */
  reason?: string
  logPath: string
}

/** Options for {@link planCheckSteps}. */
export interface PlanCheckOptions {
  /** A Kotlin app always includes its tests on the default pass. */
  kotlinUnit?: boolean
  /** A Flutter app always includes its tests on the default pass. */
  flutterUnit?: boolean
  /** Only these kinds (default: all script checks). */
  steps?: readonly CheckStepKind[]
  /** Include Swift unit tests by default, preserving explicit step selections. */
  swiftDefaults?: boolean
  /** Extra arguments for the e2e run (spec files, `--grep …`). */
  e2e?: string
  /** Auto-fix safe lint issues (such as ESLint import sorting) during the lint step. */
  fix?: boolean
  /** Validated inputs for the opt-in service check. */
  serve?: { ready: URL; run: string; start?: string; apiPort?: number }
  /** The whole call's budget; no step may exceed it. */
  budgetMs: number
}

/** Scripts that type-check, in preference order. */
const TYPECHECK_SCRIPTS = ['typecheck', 'type-check', 'check-types', 'tsc']

/**
 * A step name's filesystem-safe form, for its log file.
 *
 * @param name - The display name.
 * @returns A slug.
 */
function slug(name: string): string {
  return name
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
}

/**
 * Shell-split an e2e filter into quoted arguments.
 *
 * @param filter - What the caller passed (`e2e/auth.spec.ts --grep login`).
 * @returns The quoted argument string (leading space included), or ''.
 */
function e2eArgs(filter: string | undefined): string {
  const parts = (filter ?? '').split(/\s+/).filter(Boolean)
  return parts.length ? ` ${parts.map((p) => `'${p.replace(/'/g, `'\\''`)}'`).join(' ')}` : ''
}

/** A shell word holding `text` as it is. */
const shellWord = (text: string): string => `'${text.replace(/'/g, `'\\''`)}'`

const normalizeShellCommand = (command: string): string => command.trim().replace(/\s+/g, ' ')

const ENV_ASSIGNMENT_RE = /^[A-Za-z_][A-Za-z0-9_]*=.*$/
const CWD_OR_CONTROL_COMMANDS = new Set([
  'cd',
  'pushd',
  'popd',
  'builtin',
  'command',
  'eval',
  'exec',
  'source',
  '.',
  '!',
])

/**
 * Split a plain top-level `&&` command chain outside quotes whose failure in any step
 * fails the script, or return null for comments, subshells, command substitution, pipes,
 * background operators, semicolons, redirections, or unclosed quotes.
 */
function andChain(script: string): string[] | null {
  const trimmed = script.trim()
  if (!trimmed) return null
  const steps: string[] = []
  let current = ''
  let quote: "'" | '"' | null = null
  let escaped = false

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i]!
    const next = trimmed[i + 1]
    if (escaped) {
      if (ch === '\n' || ch === '\r') return null
      current += ch
      escaped = false
      continue
    }
    if (quote === "'") {
      if (ch === "'") quote = null
      current += ch
      continue
    }
    if (ch === '\\') {
      escaped = true
      current += ch
      continue
    }
    if (ch === '\n' || ch === '\r' || ch === '`') return null
    if (ch === '$' && next === '(') return null
    if (quote === '"') {
      if (ch === '"') quote = null
      current += ch
      continue
    }
    if (ch === "'" || ch === '"') {
      quote = ch
      current += ch
      continue
    }
    if (
      ch === '#' ||
      ch === '(' ||
      ch === ')' ||
      ch === ';' ||
      ch === '|' ||
      ch === '<' ||
      ch === '>'
    ) {
      return null
    }
    if (ch === '&') {
      if (next === '&' && trimmed[i + 2] !== '&') {
        const step = normalizeShellCommand(current)
        if (!step) return null
        steps.push(step)
        current = ''
        i++
        continue
      }
      return null
    }
    current += ch
  }

  if (quote !== null || escaped) return null
  const last = normalizeShellCommand(current)
  if (!last) return null
  steps.push(last)
  return steps
}

function commandWordOf(step: string): string | null {
  const words = normalizeShellCommand(step).split(' ').filter(Boolean)
  for (const word of words) {
    if (ENV_ASSIGNMENT_RE.test(word)) continue
    return word
  }
  return null
}

function changesDirectoryOrControl(step: string): boolean {
  const word = commandWordOf(step)
  if (!word) return true
  if (CWD_OR_CONTROL_COMMANDS.has(word)) return true
  if (word === 'env') {
    const words = normalizeShellCommand(step).split(' ')
    if (
      words.some(
        (w) => w === '-C' || w.startsWith('-C') || w === '--chdir' || w.startsWith('--chdir='),
      )
    ) {
      return true
    }
  }
  return false
}

function targetsOtherWorkspace(step: string): boolean {
  const words = normalizeShellCommand(step).split(' ').filter(Boolean)
  const first = commandWordOf(step)
  if (!first) return false
  if (first === 'npm') {
    return words.some(
      (w) =>
        w === '-w' ||
        w === '--workspace' ||
        w.startsWith('--workspace=') ||
        w === '--workspaces' ||
        w === '-ws' ||
        w === '--prefix' ||
        w.startsWith('--prefix='),
    )
  }
  if (first === 'pnpm' || first === 'yarn') {
    return words.some(
      (w) =>
        w === '-C' ||
        w === '--dir' ||
        w.startsWith('--dir=') ||
        w === '--filter' ||
        w.startsWith('--filter=') ||
        w === '--cwd' ||
        w.startsWith('--cwd='),
    )
  }
  return false
}

/**
 * Canonical identity for a plain `tsc` / `tsc --noEmit` / `tsc -b` invocation against the
 * workspace's default `tsconfig.json`. Returns null for any non-standard flags (such as
 * `--skipLibCheck`, `--noCheck`, `-p`/`--project`, or extra strictness flags), positional
 * file arguments, or quoted/wrapped forms so non-equivalent commands are never treated as
 * interchangeable.
 */
function tscTypecheckIdentity(command: string): 'tsc' | 'tsc -b' | null {
  if (/['"\\]/.test(command)) return null
  const words = normalizeShellCommand(command).split(' ').filter(Boolean)
  if (words.length === 0) return null

  let idx = 0
  if (words[idx] === 'npx') {
    idx++
    while (idx < words.length && (words[idx] === '--no-install' || words[idx] === '--no')) {
      idx++
    }
  }
  const bin = words[idx]
  if (bin !== 'tsc' && bin !== './node_modules/.bin/tsc' && bin !== 'node_modules/.bin/tsc') {
    return null
  }
  idx++

  let isBuildMode = false
  let hasNoEmit = false
  for (; idx < words.length; idx++) {
    const flag = words[idx]!
    if (flag === '--noEmit') {
      hasNoEmit = true
      continue
    }
    if (flag === '-b' || flag === '--build') {
      isBuildMode = true
      continue
    }
    if (flag === '--pretty=true' || flag === '--pretty=false') {
      continue
    }
    if (flag === '--pretty') {
      const next = words[idx + 1]
      if (next === 'true' || next === 'false') idx++
      continue
    }
    return null
  }

  if (isBuildMode && hasNoEmit) return null
  return isBuildMode ? 'tsc -b' : 'tsc'
}

function isLocalNpmRun(step: string, script: string): boolean {
  const words = normalizeShellCommand(step).split(' ')
  if (words[0] !== 'npm') return false
  let ran = false
  for (let i = 1; i < words.length; i++) {
    const word = words[i]
    if ((word === 'run' || word === 'run-script') && words[i + 1] === script && !ran) {
      ran = true
      i++
    } else if (word === '--silent' || word === '-s' || word === '--if-present') {
      continue
    } else {
      return false
    }
  }
  return ran
}

const MUTATING_LINT_FLAG_RE = /(?:^|\s)(?:--fix(?!-dry-run)|--write)(?=$|\s|=)/

function readScriptsForDir(
  dir: string,
  packagesByDir?: ReadonlyMap<string, CheckPackage>,
): Record<string, string> | null {
  const cached = packagesByDir?.get(dir)
  if (cached) return cached.scripts
  const manifestPath = join(dir, 'package.json')
  if (!existsSync(manifestPath)) return null
  try {
    const parsed = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      scripts?: Record<string, string>
    }
    return parsed.scripts ?? {}
  } catch (_error) {
    return null
  }
}

function resolveWorkspaceTargetDir(
  baseDir: string,
  workspaceSpec: string,
  packagesByDir?: ReadonlyMap<string, CheckPackage>,
): string {
  const direct = resolve(baseDir, workspaceSpec)
  if (existsSync(join(direct, 'package.json'))) return direct
  if (packagesByDir) {
    for (const [pkgDir, pkg] of packagesByDir) {
      if (pkg.rel === workspaceSpec) return pkgDir
      const manifestPath = join(pkgDir, 'package.json')
      if (!existsSync(manifestPath)) continue
      try {
        const parsed = JSON.parse(readFileSync(manifestPath, 'utf8')) as { name?: string }
        if (parsed.name === workspaceSpec) return pkgDir
      } catch (_error) {
        // Skip unreadable manifests.
      }
    }
  }
  return direct
}

function parseNpmRunTargets(
  command: string,
  baseDir: string,
  packagesByDir?: ReadonlyMap<string, CheckPackage>,
): Array<{ dir: string; script: string }> {
  const targets: Array<{ dir: string; script: string }> = []
  // Split conservatively on common shell separators so chains like `npm run a && npm run b` inspect every npm run.
  for (const part of command.split(/&&|\|\||;|\n/)) {
    const tokens = normalizeShellCommand(part).split(' ').filter(Boolean)
    let idx = 0
    while (idx < tokens.length && ENV_ASSIGNMENT_RE.test(tokens[idx]!)) idx++
    if (tokens[idx] !== 'npm') continue
    idx++

    let workspaceSpec: string | undefined
    let prefixSpec: string | undefined
    let scriptName: string | undefined
    for (; idx < tokens.length; idx++) {
      const tok = tokens[idx]!
      if (tok === '--') break
      if ((tok === '-w' || tok === '--workspace') && tokens[idx + 1]) {
        workspaceSpec = tokens[++idx]
      } else if (tok.startsWith('--workspace=')) {
        workspaceSpec = tok.slice('--workspace='.length)
      } else if (tok === '--prefix' && tokens[idx + 1]) {
        prefixSpec = tokens[++idx]
      } else if (tok.startsWith('--prefix=')) {
        prefixSpec = tok.slice('--prefix='.length)
      } else if (tok === 'run' || tok === 'run-script') {
        for (let j = idx + 1; j < tokens.length; j++) {
          const candidate = tokens[j]!
          if (candidate === '--') break
          if (candidate === '-w' || candidate === '--workspace') {
            workspaceSpec = tokens[++j]
            continue
          }
          if (candidate.startsWith('--workspace=')) {
            workspaceSpec = candidate.slice('--workspace='.length)
            continue
          }
          if (candidate === '--prefix') {
            prefixSpec = tokens[++j]
            continue
          }
          if (candidate.startsWith('--prefix=')) {
            prefixSpec = candidate.slice('--prefix='.length)
            continue
          }
          if (candidate.startsWith('-')) continue
          scriptName = candidate
          break
        }
        break
      }
    }
    if (!scriptName) continue
    const targetDir = prefixSpec
      ? resolve(baseDir, prefixSpec)
      : workspaceSpec
        ? resolveWorkspaceTargetDir(baseDir, workspaceSpec, packagesByDir)
        : baseDir
    targets.push({ dir: targetDir, script: scriptName })
  }
  return targets
}

/**
 * Return the workspace directories whose files a lint command will mutate (via `--fix`
 * or `--write`, either on the outer command line or inside a resolved `package.json`
 * script invoked by `npm run` / `npm --workspace ... run`).
 */
export function mutatingLintDirs(
  command: string,
  dir: string,
  packagesByDir?: ReadonlyMap<string, CheckPackage>,
): string[] {
  const dirs = new Set<string>()
  const visited = new Set<string>()

  const inspect = (cmd: string, currentDir: string, depth: number): boolean => {
    let mutates = MUTATING_LINT_FLAG_RE.test(cmd)
    if (mutates) dirs.add(currentDir)
    if (depth >= 5) return mutates
    for (const target of parseNpmRunTargets(cmd, currentDir, packagesByDir)) {
      const scripts = readScriptsForDir(target.dir, packagesByDir)
      if (!scripts) continue
      for (const hookName of [`pre${target.script}`, target.script, `post${target.script}`]) {
        const body = scripts[hookName]
        if (!body) continue
        const key = `${target.dir}\0${hookName}`
        if (visited.has(key)) continue
        visited.add(key)
        if (inspect(body, target.dir, depth + 1)) {
          mutates = true
          dirs.add(target.dir)
          dirs.add(currentDir)
        }
      }
    }
    return mutates
  }

  inspect(command, dir, 0)
  return [...dirs]
}

/**
 * Whether `p.scripts.build` provably executes an equivalent `tsc` typecheck over the
 * same `tsconfig.json` as the planned `typecheck` step. Conservative by design: returns
 * `false` for shell comments, subshells, non-`&&` chains (`||`, `;`, `|`, `&`), directory
 * changes (`cd`, `pushd`), extra/loosening flags (`--skipLibCheck`, `--noCheck`,
 * `-p`/`--project`), or non-`tsc` builds.
 */
export function buildCoversTscTypecheck(
  p: CheckPackage,
  typecheckScript: string | undefined,
): boolean {
  const build = p.scripts.build?.trim()
  if (!build) return false
  const buildSteps = andChain(build)
  if (!buildSteps) return false
  if (buildSteps.some(changesDirectoryOrControl)) return false
  const typecheckCmd = typecheckScript
    ? p.scripts[typecheckScript]?.trim()
    : p.hasTsconfig
      ? p.tsconfigReferences
        ? 'tsc -b'
        : 'tsc --noEmit'
      : undefined
  if (!typecheckCmd) return false
  const wanted = tscTypecheckIdentity(typecheckCmd)
  if (!wanted) return false
  for (let i = 0; i < buildSteps.length; i++) {
    const step = buildSteps[i]!
    const matches =
      tscTypecheckIdentity(step) === wanted ||
      (typecheckScript !== undefined && isLocalNpmRun(step, typecheckScript))
    if (matches) {
      return !buildSteps.slice(0, i).some(targetsOtherWorkspace)
    }
  }
  return false
}

/**
 * The build step's command. A build script often repeats what the check runs beside it: a
 * `prebuild` of `npm run lint`, or a script that opens with the typecheck command (`tsc --noEmit
 * && vite build`, which a scaffolded app has). The step then runs only the rest, through `npm exec`
 * so its binaries resolve as under `npm run`, with any other `prebuild` and the `postbuild` kept.
 * In a scaffolded app that took the app's build from 10.8 s to Vite's 4.5 s. `npm run build` itself
 * is unchanged.
 *
 * @param p - The package.
 * @param typecheckScript - The typecheck script the check runs for it, if any.
 * @param runsLint - Whether the check runs its lint script.
 * @returns The command.
 */
export function buildStepCommand(
  p: CheckPackage,
  typecheckScript: string | undefined,
  runsLint: boolean,
): string {
  const build = p.scripts.build.trim()
  const typecheck = typecheckScript ? p.scripts[typecheckScript]?.trim() : undefined
  const rest =
    typecheck && build.startsWith(`${typecheck} && `)
      ? build.slice(typecheck.length + 4).trim()
      : build
  const prebuild = p.scripts.prebuild?.trim()
  const lint = p.scripts.lint?.trim()
  const prebuildIsLint =
    runsLint &&
    prebuild !== undefined &&
    (/^npm run (--silent |-s )?lint$/.test(prebuild) || prebuild === lint)
  if (rest === build && !prebuildIsLint) return 'npm run --silent build'
  return [
    prebuild !== undefined && !prebuildIsLint ? 'npm run --silent prebuild' : null,
    `npm exec --silent --no -c ${shellWord(rest)}`,
    p.scripts.postbuild !== undefined ? 'npm run --silent postbuild' : null,
  ]
    .filter(Boolean)
    .join(' && ')
}

/**
 * Read one directory's package metadata for discovery.
 *
 * @param root - The project root.
 * @param dir - Absolute dir to read.
 * @param rel - Path relative to the root.
 * @returns The package info, or null when there is no readable package.json.
 */
function readPackage(root: string, dir: string, rel: string): CheckPackage | null {
  if (isKotlinApp(dir)) {
    return {
      dir,
      rel,
      runtime: 'kotlin',
      scripts: {},
      workspaces: false,
      hasTsconfig: false,
      tsconfigReferences: false,
      playwrightConfig: null,
    }
  }
  if (isFlutterApp(dir)) {
    return {
      dir,
      rel,
      runtime: 'flutter',
      scripts: {},
      workspaces: false,
      hasTsconfig: false,
      tsconfigReferences: false,
      playwrightConfig: null,
    }
  }
  const php = isPhpProject(dir)
  const ruby = isRubyProject(dir)
  const swift = isSwiftApp(dir)
  if (php || ruby || swift || isPythonProject(dir)) {
    return {
      dir,
      rel,
      scripts: {},
      workspaces: false,
      hasTsconfig: false,
      tsconfigReferences: false,
      playwrightConfig: null,
      ...(php
        ? { runtime: 'php' as const }
        : ruby
          ? { runtime: 'ruby' as const }
          : swift
            ? { runtime: 'swift' as const }
            : { python: true }),
    }
  }
  let pkg: { scripts?: unknown; workspaces?: unknown; molecule?: { framework?: string } }
  try {
    pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  } catch (_error) {
    // Not a readable package — discovery just skips this dir.
    return null
  }
  let ts: string | null = null
  try {
    ts = readFileSync(join(dir, 'tsconfig.json'), 'utf8')
  } catch (_error) {
    // no tsconfig — hasTsconfig stays false
  }
  const pw = [
    'playwright.config.ts',
    'playwright.config.js',
    'playwright.config.mjs',
    'playwright.config.cjs',
    'playwright.config.mts',
  ].find((f) => existsSync(join(dir, f)))
  return {
    dir,
    rel,
    scripts:
      pkg.scripts && typeof pkg.scripts === 'object' ? (pkg.scripts as Record<string, string>) : {},
    workspaces: Boolean(pkg.workspaces),
    ...(pkg.molecule?.framework === 'kotlin' ? { kotlinRoot: true } : {}),
    ...(pkg.molecule?.framework === 'flutter' ? { flutterRoot: true } : {}),
    hasTsconfig: ts !== null,
    tsconfigReferences: ts !== null && /"references"\s*:/.test(ts),
    playwrightConfig: pw ?? null,
  }
}

/**
 * Discover the packages to check: the root plus its immediate child
 * directories (a workspace's members), skipping node_modules and dot-dirs.
 *
 * @param root - The project root.
 * @returns The packages, root first.
 */
export function discoverPackages(root: string): CheckPackage[] {
  const out: CheckPackage[] = []
  const read = (dir: string, rel: string): CheckPackage | null =>
    (isJavaProject(dir)
      ? {
          dir,
          rel,
          scripts: {},
          workspaces: false,
          hasTsconfig: false,
          tsconfigReferences: false,
          playwrightConfig: null,
          runtime: 'java' as const,
        }
      : null) ??
    (existsSync(join(dir, 'molecule.elixir.json')) && existsSync(join(dir, 'mix.exs'))
      ? {
          dir,
          rel,
          runtime: 'elixir' as const,
          scripts: {},
          workspaces: false,
          hasTsconfig: false,
          tsconfigReferences: false,
          playwrightConfig: null,
        }
      : null) ??
    (existsSync(join(dir, 'molecule.csharp.json')) && existsSync(join(dir, 'Api.slnx'))
      ? {
          dir,
          rel,
          runtime: 'csharp' as const,
          scripts: {},
          workspaces: false,
          hasTsconfig: false,
          tsconfigReferences: false,
          playwrightConfig: null,
        }
      : null) ??
    readRustCheckPackage(dir, rel) ??
    (isGoProject(dir)
      ? {
          dir,
          rel,
          go: true,
          scripts: {},
          workspaces: false,
          hasTsconfig: false,
          tsconfigReferences: false,
          playwrightConfig: null,
        }
      : readPackage(root, dir, rel))
  const top = read(root, '.')
  if (top) out.push(top)
  let entries: Dirent[] = []
  try {
    entries = readdirSync(root, { withFileTypes: true })
  } catch (_error) {
    // unreadable root — the root entry (or nothing) is what we have
  }
  for (const e of entries) {
    if (!e.isDirectory() || e.name === 'node_modules' || e.name.startsWith('.')) continue
    const p = read(join(root, e.name), e.name)
    if (p) out.push(p)
  }
  return out
}

/**
 * Decide which steps to run from what the discovery found. Pure — the whole
 * policy lives here so it is unit-tested without running anything.
 *
 * @param packages - Every package.json found at the root and one level down.
 * @param options - Step subset, e2e filter, and the call's budget.
 * @returns The steps to run and the ones skipped (with the reason).
 */
export function planCheckSteps(
  packages: readonly CheckPackage[],
  options: PlanCheckOptions,
): { steps: PlannedCheckStep[]; skipped: SkippedCheckStep[] } {
  const wanted = new Set<CheckStepKind>(options.steps?.length ? options.steps : SCRIPT_CHECK_STEPS)
  const root = packages.find((p) => p.rel === '.')
  const members = packages.filter((p) => p.rel !== '.')
  // A workspaces root only orchestrates its members (its `build` is "build
  // each workspace"), so the members are what gets checked. A plain root is
  // the project.
  // A standalone Swift scaffold also has a project manifest to launch SwiftPM.
  // Run Swift directly so its tests are checked even without npm workspaces.
  const swiftApp = members.find((pkg) => pkg.rel === 'app' && pkg.runtime === 'swift')
  const selected =
    root?.kotlinRoot || root?.flutterRoot
      ? members.filter((pkg) => pkg.rel === 'app' || pkg.rel === 'api')
      : root && (!root.workspaces || members.length === 0)
        ? [swiftApp ?? root]
        : members
  const code = selected.filter(
    (pkg) => !pkg.runtime || pkg.runtime === 'kotlin' || pkg.runtime === 'flutter',
  )
  const label = (kind: CheckStepKind, p: CheckPackage): string =>
    p.rel === '.' ? kind : `${kind} (${p.rel})`
  const rootDir = root?.dir ?? process.cwd()
  const logDir = (name: string): string => join(checkLogDir(rootDir), `${slug(name)}.log`)

  const steps: PlannedCheckStep[] = []
  const skipped: SkippedCheckStep[] = []
  const add = (
    kind: ScriptCheckStepKind,
    p: CheckPackage,
    command: string,
    extra?: object,
  ): void => {
    const name = label(kind, p)
    steps.push({
      kind,
      name,
      dir: p.dir,
      command,
      timeoutMs: Math.min(
        p.runtime === 'php'
          ? kind === 'unit'
            ? PHP_UNIT_TIMEOUT_MS
            : CHECK_STEP_TIMEOUT_MS[kind]
          : p.runtime !== undefined
            ? NATIVE_CHECK_STEP_TIMEOUT_MS
            : p.go
              ? GO_CHECK_STEP_TIMEOUT_MS
              : CHECK_STEP_TIMEOUT_MS[kind],
        options.budgetMs,
      ),
      logPath: logDir(name),
      ...extra,
    })
  }
  const skip = (kind: CheckStepKind, name: string, reason: string): void => {
    skipped.push({ kind, name, reason })
  }

  const dotnet = {
    typecheck: 'dotnet build Api.slnx -warnaserror',
    lint: 'dotnet format Api.slnx --verify-no-changes',
    build: 'dotnet build Api.slnx -c Release -warnaserror',
    unit: 'dotnet test Api.slnx',
  } as const
  for (const pkg of selected.filter((item) => item.runtime === 'csharp')) {
    for (const kind of ['typecheck', 'lint', 'build', 'unit'] as const) {
      if (wanted.has(kind)) add(kind, pkg, dotnet[kind], { dotnet: true })
    }
  }

  for (const pkg of selected.filter((item) => item.runtime === 'ruby')) {
    const commands = {
      typecheck: 'bundle exec ruby -c config.ru',
      lint: 'bundle exec rubocop',
      build: 'bundle exec ruby -r ./config/environment -e "Rails.application.eager_load!"',
      unit: 'bundle exec rspec',
    } as const
    for (const kind of ['typecheck', 'lint', 'build', 'unit'] as const) {
      if (wanted.has(kind)) add(kind, pkg, commands[kind])
    }
  }

  for (const pkg of selected.filter((item) => item.runtime === 'swift')) {
    if (wanted.has('build')) add('build', pkg, 'swift build')
    else if (wanted.has('typecheck'))
      add('typecheck', pkg, 'swift build -Xswiftc -warnings-as-errors')
    if (wanted.has('unit') || options.swiftDefaults) add('unit', pkg, 'swift test')
  }
  for (const pkg of selected.filter((item) => item.runtime === 'java')) {
    const goals = {
      typecheck: 'compile',
      lint: 'spotless:check',
      build: 'package -DskipTests',
      unit: 'test',
    } as const
    for (const kind of ['typecheck', 'lint', 'build', 'unit'] as const) {
      if (wanted.has(kind)) add(kind, pkg, './mvnw -B ' + goals[kind])
    }
  }
  for (const pkg of selected.filter((item) => item.runtime === 'rust')) {
    const locked = pkg.cargoLocked === false ? '' : ' --locked'
    const cargo = {
      typecheck: `cargo check${locked}`,
      lint: `cargo clippy${locked} --all-targets -- -D warnings`,
      build: `cargo build${locked}`,
      unit: `cargo test${locked}`,
    } as const
    const extra = pkg.tauri
      ? { cargo: true as const, tauri: true as const }
      : { cargo: true as const }
    for (const kind of ['typecheck', 'lint', 'build', 'unit'] as const) {
      if (wanted.has(kind)) add(kind, pkg, cargo[kind], extra)
    }
  }

  for (const pkg of selected.filter((item) => item.runtime === 'php')) {
    const commands = {
      typecheck: 'composer typecheck',
      lint: 'composer lint',
      build: 'composer validate --strict --no-check-publish',
      unit: 'composer test',
    } as const
    for (const kind of ['typecheck', 'lint', 'build', 'unit'] as const) {
      if (wanted.has(kind)) add(kind, pkg, commands[kind])
    }
  }

  for (const pkg of selected.filter((item) => item.runtime === 'elixir')) {
    const commands = {
      typecheck: 'mix compile --warnings-as-errors',
      lint: 'mix format --check-formatted',
      build: 'mix compile',
      unit: 'mix test',
    } as const
    for (const kind of ['typecheck', 'lint', 'build', 'unit'] as const) {
      if (wanted.has(kind)) add(kind, pkg, commands[kind])
    }
  }

  if (selected.length === 0) {
    for (const kind of wanted) skip(kind, kind, 'no package.json found in the project')
    return { steps, skipped }
  }

  for (const p of code) {
    if (p.runtime === 'kotlin') {
      if (wanted.has('typecheck'))
        add('typecheck', p, './gradlew compileKotlinJvm compileKotlinWasmJs', { kotlin: true })
      if (wanted.has('unit') || options.kotlinUnit)
        add('unit', p, './gradlew jvmTest', { kotlin: true })
      if (wanted.has('build'))
        add('build', p, './gradlew jvmJar wasmJsBrowserDistribution', {
          kotlin: true,
          outDirs: ['build/libs', 'build/dist/wasmJs/productionExecutable'],
        })
      continue
    }
    if (p.runtime === 'flutter') {
      if (wanted.has('lint'))
        add('lint', p, 'dart format --output=none --set-exit-if-changed lib test', {
          flutter: true,
        })
      if (wanted.has('typecheck'))
        add('typecheck', p, 'flutter analyze --fatal-infos', { flutter: true })
      if (wanted.has('unit') || options.flutterUnit)
        add('unit', p, 'flutter test', { flutter: true })
      if (wanted.has('build'))
        add('build', p, 'flutter build web --no-web-resources-cdn', {
          flutter: true,
          outDirs: ['build/web'],
        })
      continue
    }
    if (p.python) {
      const commands = {
        typecheck: 'uv run --locked mypy --ignore-missing-imports app.py molecule_generated.py',
        lint: 'uv run --locked ruff check app.py molecule_generated.py tests',
        build: 'uv run --locked --env-file .env python -c "from app import app"',
        unit: 'uv run --locked --env-file .env python -m pytest -q tests',
      } as const
      for (const kind of ['typecheck', 'lint', 'build', 'unit'] as const) {
        if (wanted.has(kind)) add(kind, p, commands[kind])
      }
      continue
    }
    const typecheckScript = wanted.has('typecheck')
      ? TYPECHECK_SCRIPTS.find((s) => p.scripts[s])
      : undefined
    if (p.go) {
      if (wanted.has('typecheck'))
        add('typecheck', p, "GOWORK=off go test -vet=off -run '^$' ./...")
      if (wanted.has('lint')) add('lint', p, 'GOWORK=off go vet ./...')
      if (wanted.has('build'))
        add('build', p, 'GOWORK=off go build -buildvcs=false -o .mlcl-build/ ./...', {
          outDirs: ['.mlcl-build'],
        })
      if (wanted.has('unit')) add('unit', p, 'GOWORK=off go test ./...')
      continue
    }
    if (wanted.has('typecheck')) {
      const script = typecheckScript
      if (script) add('typecheck', p, `npm run --silent ${script}`)
      else if (p.hasTsconfig)
        add(
          'typecheck',
          p,
          p.tsconfigReferences
            ? `npx --no-install tsc -b --pretty false`
            : `npx --no-install tsc --noEmit --pretty false`,
        )
      else skip('typecheck', label('typecheck', p), 'no typecheck script and no tsconfig.json')
    }
    if (wanted.has('lint')) {
      const lint = p.scripts.lint
      if (!lint) skip('lint', label('lint', p), 'no lint script')
      else {
        const canAutoFix =
          options.fix === true &&
          /^eslint\b/.test(lint.trim()) &&
          !/[;&|]/.test(lint) &&
          !/--fix\b/.test(lint)
        const lintCommand = canAutoFix ? 'npm run --silent lint -- --fix' : 'npm run --silent lint'
        const packagesByDir = new Map(packages.map((pkg) => [pkg.dir, pkg]))
        const mutates = mutatingLintDirs(lintCommand, p.dir, packagesByDir).length > 0
        add('lint', p, lintCommand, mutates ? { mutatesFiles: true as const } : undefined)
      }
    }
    if (wanted.has('build')) {
      if (p.scripts.build) {
        const typecheckRaw = typecheckScript ? p.scripts[typecheckScript]?.trim() : undefined
        const buildStrippedTypecheck = Boolean(
          typecheckRaw && p.scripts.build.trim().startsWith(`${typecheckRaw} && `),
        )
        const typecheckFromBuild =
          wanted.has('typecheck') &&
          (Boolean(typecheckScript) || p.hasTsconfig) &&
          !buildStrippedTypecheck &&
          buildCoversTscTypecheck(p, typecheckScript)
        add(
          'build',
          p,
          buildStepCommand(p, typecheckScript, wanted.has('lint') && Boolean(p.scripts.lint)),
          {
            outDirs: ['dist', 'build', 'out', '.next', '.output'],
            ...(typecheckFromBuild ? { typecheckFromBuild: true as const } : {}),
          },
        )
      } else skip('build', label('build', p), 'no build script')
    }
    if (wanted.has('unit')) {
      const test = p.scripts['test:unit']
        ? 'test:unit'
        : p.scripts.test &&
            !/\b(playwright|cypress)\b/.test(p.scripts.test) &&
            !/no test specified/.test(p.scripts.test)
          ? 'test'
          : null
      if (test) add('unit', p, `CI=1 npm run --silent ${test}`)
      else skip('unit', label('unit', p), 'no unit test script')
    }
  }

  if (wanted.has('e2e')) {
    const configured = packages.filter((p) => p.playwrightConfig)
    const scripted = code.filter((p) => p.scripts['test:e2e'] || p.scripts.e2e)
    // A package's own e2e script runs when it declares one, so whatever it does first (a
    // `pretest:e2e` that installs its browser, a wrapper) runs too; a Playwright config without
    // a script runs the local Playwright.
    const declared = (p: (typeof packages)[number]): string | null =>
      p.scripts['test:e2e'] ? 'test:e2e' : p.scripts.e2e ? 'e2e' : null
    const run = (p: (typeof packages)[number]): string => {
      const script = declared(p)
      return script
        ? `npm run --silent ${script} --${e2eArgs(options.e2e)}`
        : `npx --no-install playwright test${e2eArgs(options.e2e)}`
    }
    if (configured.length > 0) for (const p of configured) add('e2e', p, run(p))
    else if (scripted.length > 0) for (const p of scripted) add('e2e', p, run(p))
    else skip('e2e', 'e2e', 'no playwright.config.* and no e2e script')
  }

  if (wanted.has('serve') && root && options.serve) {
    const { ready, run, start, apiPort } = options.serve
    const script = start ?? (Object.hasOwn(root.scripts, 'start') ? 'start' : 'dev')
    const step: ServeCheckStep = {
      kind: 'serve',
      name: 'serve',
      dir: root.dir,
      command: root.python
        ? `uv run --locked --env-file .env uvicorn app:app --no-access-log --host 127.0.0.1 --port ${Number(ready.port || 80)}`
        : `npm run -- ${shellWord(script)}`,
      timeoutMs: options.budgetMs,
      logPath: logDir('serve'),
      ready,
      run,
    }
    const port = ready.port || '80'
    if (root.runtime === 'php') {
      step.command = `php -S 127.0.0.1:${Number(port)} -t public public/index.php`
      step.requireOk = true
    } else if (root.runtime === 'ruby') {
      step.command = `bundle exec puma -b tcp://127.0.0.1:${Number(port)} config.ru`
      step.requireOk = true
    } else if (root.go) {
      step.command = `PORT=${port} GOWORK=off go run -buildvcs=false .`
      step.requireOk = true
    } else if (members.some((member) => member.go)) {
      const pickedApiPort = apiPort ? `PORT=${apiPort} ` : ''
      step.command = `${pickedApiPort}VITE_PORT=${port} VITE_HOST=127.0.0.1 VITE_OPEN=false GOWORK=off ${step.command}`
      step.requireOk = true
    }
    steps.push(step)
  }

  if (root?.runtime === 'elixir') {
    const serve = steps.find((step) => step.kind === 'serve')
    if (serve) serve.command = 'mix phx.server'
  }
  if (root?.runtime === 'rust') {
    const serve = steps.find((step) => step.kind === 'serve')
    if (serve) serve.command = 'cargo run --locked'
  }

  return { steps, skipped }
}

// ── Error extraction ──────────────────────────────────────────────────────────

/** tsc, `file(12,5): error TS2322: msg` and the pretty `file:12:5 - error TS2322: msg`. */
const TSC_PAREN = /^(\S[^()]*?)\((\d+),\d+\): error (TS\d+): (.+)$/
const TSC_PRETTY = /^(\S.*?):(\d+):\d+ - error (TS\d+): (.+)$/
const GO_DIAGNOSTIC = /^\s*(\S[^:]*\.go):(\d+)(?::\d+)?:\s+(.+)$/
/** eslint stylish, `  12:5  error  msg  rule`. */
const ESLINT_ROW = /^\s+(\d+):\d+\s+error\s+(.+?)(?:\s{2,}(\S+))?\s*$/
/** eslint stylish warning, `  12:5  warning  msg  rule`. */
const ESLINT_WARN = /^\s+(\d+):\d+\s+warning\s+(.+?)(?:\s{2,}(\S+))?\s*$/
/** A line that names a source file on its own (an eslint stylish header). */
const FILE_HEADER =
  /^(\/|\.{0,2}\/?[\w@.-]+\/)?[^\s:]+\.(ts|tsx|js|jsx|mjs|cjs|mts|cts|vue|svelte)$/
/** esbuild, `✘ [ERROR] msg` with the location on a following line. */
const ESBUILD_ERROR = /^[✘x]\s*\[ERROR\]\s*(.+)$/
const ESBUILD_LOCATION = /^\s+(\S+?):(\d+):\d+:\s*$/
/** vitest, `FAIL  file > suite > test`. */
const VITEST_FAIL = /^\s*FAIL\s+(\S+\.\w+)(?:\s+>\s+(.+?))?\s*(?:\[.*\])?\s*$/
/** A thrown error's first line. */
const ERROR_LINE = /^\s*((?:\w*Error|Error)(?:\s*\[\w+\])?:\s*.+|Expected[:\s].+)$/
/** vitest's source pointer, ` ❯ file:12:5`. */
const VITEST_AT = /^\s*❯\s+(\S+?):(\d+):\d+/
/** Playwright list reporter failure header, `  1) [chromium] › e2e/a.spec.ts:10:5 › title ───`. */
const PLAYWRIGHT_FAIL = /^\s*\d+\)\s+(?:\[[^\]]+\]\s+›\s+)?(\S+?):(\d+):\d+\s+›\s+(.+?)\s*─*\s*$/

/** Strip ANSI color escape sequences (Vite / tsc / eslint output is colorized). */
const stripAnsi = (s: string): string =>
  // eslint-disable-next-line no-control-regex
  s.replace(/\x1B\[[0-9;]*m/g, '')

/**
 * Display a path relative to the checked project's root: absolute paths lose
 * the root prefix, relative ones (as runners print them, from the step's dir)
 * gain the dir.
 *
 * @param file - The path the tool printed.
 * @param root - The check root.
 * @param dir - The step's absolute dir.
 * @returns A root-relative path.
 */
function displayPath(file: string, root: string, dir: string): string {
  const base = relative(root, dir)
  if (file.startsWith('/')) return relative(root, file)
  const clean = file.replace(/^\.\//, '')
  return base ? `${base}/${clean}` : clean
}

/**
 * Classify an extracted diagnostic line into a specific cause key so unrelated errors
 * sharing a generic TS code (e.g. `TS2322` for `IconName` vs `CardVariant` vs `aria-current`)
 * or distinct static quality checks never hide behind one another.
 */
function errorCauseKey(line: string): string {
  const ts = /:\s+(TS\d+)\b[:\s]*(.*)$/.exec(line)
  if (ts) {
    const code = ts[1]
    const msg = ts[2] ?? ''
    if (code === 'TS2322' || code === 'TS2345') {
      const prop = /Types of property '([^']{1,60})' are incompatible/.exec(msg)
      if (prop) return `${code}:prop:${prop[1]}`
      const target = /is not assignable to (?:type|parameter of type) '([^']{1,95})'/.exec(msg)
      if (target) return `${code}:to:${target[1]}`
    }
    if (code === 'TS2339') {
      const prop = /Property '([^']{1,40})' does not exist on type '([^']{1,40})'/.exec(msg)
      if (prop) return `${code}:${prop[1]}@${prop[2]}`
    }
    if (code === 'TS2305' || code === 'TS2307') {
      const mod = /module '([^']{1,60})'/i.exec(msg)
      if (mod) return `${code}:${mod[1]}`
    }
    return code
  }
  const eslint = /\(([^()\s]+)\)$/.exec(line)
  if (eslint) return eslint[1]
  const fail = /^FAIL\s+([^\s>]+)/.exec(line)
  if (fail) return `FAIL:${fail[1]}`
  const msgOnly = /^[^:]+:\d+:\s+(.+)$/.exec(line)
  if (msgOnly) return msgOnly[1].replace(/\d+/g, 'N').slice(0, 60)
  return line.slice(0, 60)
}

/** Maximum distinct error causes surfaced inline when many independent root causes fail at once. */
const MAX_DISTINCT_CAUSES_INLINE = 12

/**
 * Pick up to `limit` errors so every distinct error class gets one representative
 * before filling remaining slots in original order. Prevents repeated instances of
 * one error code or lint rule from hiding other error categories behind the log file.
 *
 * @param errors - Deduplicated error lines in discovery order.
 * @param limit - Maximum errors to include.
 * @returns Representative errors capped to `limit`.
 */
export function selectRepresentativeErrors(
  errors: readonly string[],
  limit = MAX_REPORTED_ERRORS,
): string[] {
  if (errors.length <= limit) return [...errors]
  const buckets = new Map<string, string[]>()
  for (const err of errors) {
    const key = errorCauseKey(err)
    const list = buckets.get(key)
    if (list) list.push(err)
    else buckets.set(key, [err])
  }
  const chosen: string[] = []
  const queues = [...buckets.values()]
  let round = 0
  while (chosen.length < limit) {
    let added = false
    for (const queue of queues) {
      if (round < queue.length && chosen.length < limit) {
        chosen.push(queue[round])
        added = true
      }
    }
    if (!added) break
    round++
  }
  return chosen
}

/**
 * Cut an error line to the report's width.
 *
 * @param line - The error.
 * @returns At most {@link MAX_ERROR_LINE_CHARS} characters.
 */
function clip(line: string): string {
  const one = line.replace(/\s+/g, ' ').trim()
  return one.length > MAX_ERROR_LINE_CHARS ? `${one.slice(0, MAX_ERROR_LINE_CHARS - 1)}…` : one
}

/** The browser setup error emitted by Molecule's Playwright worker fixture, if present. */
function browserSetupFailure(log: string): string | undefined {
  return /MOL_E2E_BROWSER_SETUP_FAILED[^\r\n]*/.exec(stripVTControlCharacters(log))?.[0]
}

/**
 * Actionable diagnostic when Playwright failed to launch because the host OS is missing shared
 * libraries (common on minimal Linux containers where `playwright install` ran without
 * `install-deps`), or null for any other failure. Never runs `sudo` silently.
 *
 * @param log - The run's output.
 * @returns One-line diagnostic naming the exact `playwright install-deps` command, or null.
 */
export function missingPlaywrightSystemLibs(log: string): string | null {
  const clean = stripVTControlCharacters(log)
  const missingLibs = [
    ...new Set(
      [...clean.matchAll(/error while loading shared libraries:\s*([^\s:]+)/gi)].map((m) => m[1]),
    ),
  ]
  const hostDepsMsg = /Host system is missing dependencies to run browsers/i.test(clean)
  if (missingLibs.length === 0 && !hostDepsMsg) return null
  const browser = /\bwebkit\b/i.test(clean)
    ? 'webkit'
    : /\bfirefox\b/i.test(clean)
      ? 'firefox'
      : 'chromium'
  const detail = missingLibs.length > 0 ? ` (${missingLibs.slice(0, 4).join(', ')})` : ''
  return `Playwright browser launch failed due to missing Linux shared libraries${detail}. Run \`npx playwright install-deps ${browser}\` and re-run e2e.`
}

/**
 * Classifies a unit run that tested nothing. An empty, unfiltered suite is skipped when the
 * runner's reported status matches the command's exit. A missing file selection or a suite
 * whose cases were all skipped or todo fails.
 *
 * @param log - The run's combined stdout and stderr.
 * @param exitCode - The run's exit status.
 * @returns The step's status and its reason or error, or null for a run that tested something.
 */
export function unitRunWithoutTests(
  log: string,
  exitCode: number | null,
): Pick<CheckStepResult, 'status' | 'errors' | 'errorTotal' | 'reason'> | null {
  const output = stripVTControlCharacters(log)
  // Vitest and Jest use exit 1 for an empty suite unless the project opts into exit 0.
  const empty = /^\s*No tests? (?:files )?found, exiting with code ([01])\s*$/m.exec(output)
  if (empty && empty[1] === String(exitCode)) {
    const filter = /^\s*(filter: .+|Pattern: .+ - 0 matches)\s*$/m.exec(output)
    if (!filter) return { status: 'skipped', errors: [], errorTotal: 0, reason: '0 unit tests' }
    return {
      status: 'failed',
      errors: [`No unit test files matched the selection (${filter[1]}).`],
      errorTotal: 1,
    }
  }
  if (exitCode !== 0) return null
  const tally = /^\s*Tests\s+(.+?)\s+\((\d+)\)\s*$/m.exec(output)
  if (!tally || /\b(passed|failed)\b/.test(tally[1])) return null
  const error =
    `No unit test ran: Tests ${tally[1]} (${tally[2]}). Every case is skipped or todo; ` +
    'remove the .skip or .todo, or the -t filter, so the cases run.'
  return { status: 'failed', errors: [error], errorTotal: 1 }
}

/**
 * The first few actionable errors in a step's log, plus a one-line tally when
 * the runner printed one. Tool-shaped patterns first (tsc, eslint, esbuild,
 * vitest, Playwright — whichever appear, whatever the step kind, since a build
 * runs tsc and a test run can fail to compile); for a failure none of them
 * recognize, the last lines of the log, because an unparsed failure must never
 * read as "no errors".
 *
 * @param kind - The step kind.
 * @param rawLog - The step's output.
 * @param root - The check root (for display paths).
 * @param dir - The step's absolute dir.
 * @param failed - Whether the step exited non-zero.
 * @returns Deduplicated errors (capped), their total, and the tally.
 */
export function extractStepErrors(
  kind: CheckStepKind,
  rawLog: string,
  root: string,
  dir: string,
  failed: boolean,
): { errors: string[]; allErrors?: string[]; total: number; summary?: string } {
  const lines = rawLog.split('\n').map((l) => stripAnsi(l).replace(/\r$/, ''))
  const found: string[] = []
  const seen = new Set<string>()
  const push = (e: string): void => {
    const c = clip(e)
    if (c && !seen.has(c)) {
      seen.add(c)
      found.push(c)
    }
  }
  const setupFailure = kind === 'e2e' && failed ? browserSetupFailure(rawLog) : undefined
  if (setupFailure) push(setupFailure)
  const missingLibs = kind === 'e2e' && failed ? missingPlaywrightSystemLibs(rawLog) : null
  if (missingLibs) push(missingLibs)
  const nextError = (from: number): string | null => {
    for (let j = from; j < Math.min(lines.length, from + 20); j++) {
      const m = ERROR_LINE.exec(lines[j])
      if (m) return m[1]
    }
    return null
  }
  const nextAt = (from: number): string | null => {
    for (let j = from; j < Math.min(lines.length, from + 40); j++) {
      const m = VITEST_AT.exec(lines[j])
      if (m) return `${displayPath(m[1], root, dir)}:${m[2]}`
      if (VITEST_FAIL.test(lines[j])) return null
    }
    return null
  }

  let header: string | null = null
  const failedTests = new Set<string>()
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    let m = TSC_PAREN.exec(line) ?? TSC_PRETTY.exec(line)
    if (m) {
      let detail = m[4]
      // Preserve indented TypeScript continuation lines (e.g. `Types of property 'aria-current' are incompatible`)
      // so root-cause classification sees the actual incompatible property instead of only the outer type.
      for (let j = i + 1; j < Math.min(lines.length, i + 4); j++) {
        const cont = lines[j]
        if (!/^\s{2,}\S/.test(cont)) break
        const trimmed = cont.trim()
        if (/^(?:Types of property|Property |Type )/.test(trimmed)) {
          detail += ` (${trimmed})`
          break
        }
      }
      push(`${displayPath(m[1], root, dir)}:${m[2]}: ${m[3]} ${detail}`)
      continue
    }
    m = GO_DIAGNOSTIC.exec(line)
    if (m) {
      push(`${displayPath(m[1], root, dir)}:${m[2]}: ${m[3]}`)
      continue
    }
    if (FILE_HEADER.test(line.trim()) && !/^\s/.test(line)) {
      header = line.trim()
      continue
    }
    m = ESLINT_ROW.exec(line)
    if (m && header) {
      push(`${displayPath(header, root, dir)}:${m[1]}: ${m[2]}${m[3] ? ` (${m[3]})` : ''}`)
      continue
    }
    m = ESBUILD_ERROR.exec(line)
    if (m) {
      const loc = lines
        .slice(i + 1, i + 4)
        .map((l) => ESBUILD_LOCATION.exec(l))
        .find(Boolean)
      push(loc ? `${displayPath(loc[1], root, dir)}:${loc[2]}: ${m[1]}` : m[1])
      continue
    }
    m = PLAYWRIGHT_FAIL.exec(line)
    if (m) {
      const error = nextError(i + 1)
      if (!setupFailure || !error?.includes(setupFailure))
        push(`${displayPath(m[1], root, dir)}:${m[2]} › ${m[3]}${error ? ` — ${error}` : ''}`)
      continue
    }
    m = VITEST_FAIL.exec(line)
    if (m) {
      const name = m[2] ? `${m[1]} > ${m[2]}` : m[1]
      // vitest prints each failure twice (as it runs, then in the summary);
      // the summary copy has the error under it, so keep the one that does.
      const error = nextError(i + 1)
      if (!error && failedTests.has(name)) continue
      if (!error) {
        failedTests.add(name)
        continue
      }
      failedTests.add(name)
      const at = nextAt(i + 1)
      push(
        `FAIL ${displayPath(m[1], root, dir)}${m[2] ? ` > ${m[2]}` : ''}: ${error}${at ? ` (at ${at})` : ''}`,
      )
      continue
    }
    if (/^\s*error during build:?\s*$/i.test(line)) {
      // Vite prints the header alone; the error itself is on the next line.
      const next = nextError(i + 1) ?? lines.slice(i + 1).find((l) => l.trim())
      if (next) push(next)
      continue
    }
    if (/Rollup failed to resolve import|\[vite\].*error|error during build/i.test(line)) {
      push(line)
    }
  }
  // FAIL lines that never showed an error under them still count.
  for (const name of failedTests) {
    if (!found.some((e) => e.includes(name.split(' > ').pop() ?? name))) push(`FAIL ${name}`)
  }

  let summary: string | undefined
  if (kind === 'unit') {
    summary = lines
      .map((l) => l.trim())
      .find((l) => /^Tests\s+.*\(\d+\)$/.test(l))
      ?.replace(/\s+/g, ' ')
  } else if (kind === 'lint') {
    // eslint's own tally — warnings do not fail the step, but they are worth a count.
    summary = lines.map((l) => /^\s*✖\s+(\d+ problems? \(.+\))/.exec(l)?.[1]).find(Boolean)
  } else if (kind === 'e2e') {
    const tally = lines
      .map((l) => /^\s*(\d+) (failed|passed|flaky|skipped|did not run|interrupted)\b/.exec(l))
      .filter((x): x is RegExpExecArray => Boolean(x))
      .map((x) => `${x[1]} ${x[2]}`)
    if (tally.length) summary = [...new Set(tally)].join(', ')
  }

  if (failed && found.length === 0) {
    // A thrown error (a config, a global setup, a script) — its message and
    // the first stack frame that names a file.
    const thrown = lines.findIndex((l) => /^\s*(?:\w*Error|Error)(?:\s*\[\w+\])?: \S/.test(l))
    if (thrown !== -1) {
      const frame = lines
        .slice(thrown + 1, thrown + 30)
        .map((l) => /^\s+at (?:.*\()?([^():]+):(\d+):\d+\)?\s*$/.exec(l))
        .find((m): m is RegExpExecArray => Boolean(m) && !m![1].includes('/node_modules/'))
      push(
        `${lines[thrown].trim()}${frame ? ` (at ${displayPath(frame[1], root, dir)}:${frame[2]})` : ''}`,
      )
      return { errors: found, total: found.length, summary }
    }
    // Nothing recognized: the log's own last words are the best lead there is
    // (npm's own noise and code-frame lines dropped).
    const tail = lines
      .map((l) => l.trim())
      .filter(
        (l) =>
          l &&
          !/^npm (ERR!|error|warn)/.test(l) &&
          !/^>?\s*\d*\s*\|/.test(l) &&
          l !== '__MOL_CUT__',
      )
      .slice(-6)
    for (const l of tail) push(l)
    return { errors: found, total: found.length, summary }
  }
  return {
    errors: selectRepresentativeErrors(found, MAX_REPORTED_ERRORS),
    allErrors: found,
    total: found.length,
    summary,
  }
}

/** Extract eslint stylish warnings (`file:line warning: msg (rule)`) from a passing lint log. */
function extractEslintWarnings(log: string, root: string, dir: string): string[] {
  const lines = stripAnsi(log).split(/\r?\n/)
  const out: string[] = []
  let file: string | null = null
  for (const raw of lines) {
    const line = raw.trimEnd()
    if (!line.trim()) continue
    if (FILE_HEADER.test(line.trim())) {
      file = line.trim()
      continue
    }
    if (file) {
      const m = ESLINT_WARN.exec(line)
      if (m) {
        const entry = `${displayPath(file, root, dir)}:${m[1]} warning: ${m[2]}${m[3] ? ` (${m[3]})` : ''}`
        if (!out.includes(entry)) out.push(entry)
      }
    }
  }
  return out
}

/**
 * Seconds, to one decimal.
 *
 * @param ms - Milliseconds.
 * @returns e.g. `12.3s`.
 */
function secs(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`
}

/** A build output dir's manifest: the file count and up to 300 sorted paths. */
function buildManifest(
  dir: string,
  outDirs: string[],
): { dir: string; count: number; paths: string[] } | null {
  for (const out of outDirs) {
    const abs = join(dir, out)
    if (!existsSync(abs) || !statSync(abs).isDirectory()) continue
    const paths: string[] = []
    const walk = (d: string): void => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name)
        if (e.isDirectory()) walk(p)
        else paths.push(p)
      }
    }
    walk(abs)
    return { dir: out, count: paths.length, paths: paths.sort().slice(0, 300) }
  }
  return null
}

/**
 * Render a build manifest compactly: the count, then HTML pages first.
 *
 * @param manifest - The manifest.
 * @returns One line, e.g. `dist/: 23 files — index.html, about/index.html, … (+8 more)`.
 */
export function formatManifest(manifest: { dir: string; count: number; paths: string[] }): string {
  if (manifest.count === 0) return `${manifest.dir}/: EMPTY — the build wrote no files`
  const rel = manifest.paths.map((p) => p.replace(new RegExp(`^${manifest.dir}/`), ''))
  // The pages are what a static site IS, so they are named; everything else
  // (hashed assets, compiled modules) is only counted, by extension.
  const pages = rel.filter((p) => p.endsWith('.html'))
  const byExt = new Map<string, number>()
  for (const p of rel.filter((x) => !x.endsWith('.html'))) {
    const ext = /(\.d\.ts|\.[A-Za-z0-9]+)$/.exec(p)?.[1] ?? '(no extension)'
    byExt.set(ext, (byExt.get(ext) ?? 0) + 1)
  }
  const listed = manifest.count - manifest.paths.length
  const parts = [
    pages.length
      ? `pages: ${pages.slice(0, MAX_MANIFEST_PATHS).join(', ')}${pages.length > MAX_MANIFEST_PATHS ? `, … (+${pages.length - MAX_MANIFEST_PATHS} more)` : ''}`
      : null,
    byExt.size
      ? [...byExt.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([ext, n]) => `${n} ${ext}`)
          .join(', ')
      : null,
    listed > 0 ? `+${listed} not listed` : null,
  ].filter(Boolean)
  return `${manifest.dir}/: ${manifest.count} file${manifest.count === 1 ? '' : 's'} — ${parts.join('; ')}`
}

/**
 * The one report the caller reads.
 *
 * @param results - Every step's result, including skipped ones.
 * @param totalMs - The whole call's wall clock.
 * @returns The report text.
 */
export function formatCheckReport(results: readonly CheckStepResult[], totalMs: number): string {
  const order = (r: CheckStepResult): number => CHECK_STEP_KINDS.indexOf(r.kind)
  const sorted = [...results].sort((a, b) => order(a) - order(b))
  const count = (s: CheckStepResult['status']): number =>
    results.filter((r) => r.status === s).length
  const bad = count('failed') + count('timeout') + count('error')
  const parts = [
    count('failed') && `${count('failed')} failed`,
    count('timeout') && `${count('timeout')} timed out`,
    count('error') && `${count('error')} could not run`,
    count('passed') && `${count('passed')} passed`,
    count('skipped') && `${count('skipped')} skipped`,
  ].filter(Boolean)
  const out = [
    `check: ${bad ? 'FAILED' : 'PASSED'} — ${parts.join(', ') || 'nothing to run'} (${secs(totalMs)})`,
  ]
  for (const r of sorted) {
    if (r.status === 'skipped') {
      out.push(`SKIP ${r.name} — ${r.reason ?? 'not run'}`)
      continue
    }
    const tag = { passed: 'PASS', failed: 'FAIL', timeout: 'TIMEOUT', error: 'ERROR' }[r.status]
    const detail = [
      r.summary,
      r.status === 'failed' && r.errorTotal > 0
        ? `${r.errorTotal} error${r.errorTotal === 1 ? '' : 's'}${r.errorTotal > r.errors.length ? ` (first ${r.errors.length})` : ''}`
        : null,
      r.manifest,
    ].filter(Boolean)
    out.push(
      `${tag} ${r.name} ${secs(r.durationMs)}${detail.length ? ` — ${detail.join('; ')}` : ''}`,
    )
    for (const warning of r.buildWarnings ?? []) out.push(`  ${warning}`)
    if (r.status !== 'passed') {
      for (const e of r.errors) out.push(`  ${e}`)
      // The log ONLY when the list above is not all of it — a pointer under a step
      // whose every error is already printed sends the reader after a file that
      // repeats them (X0 flash-m99 read the log for the five lines it had just
      // been given, twice over: `read_file` refused the path, then a `cat`).
      const omitted = Math.max(0, r.errorTotal - r.errors.length)
      if (omitted > 0) out.push(`  ${omitted} more in the full log: ${r.logPath}`)
      else if (r.errors.length === 0 || r.kind === 'serve') out.push(`  full log: ${r.logPath}`)
    }
  }
  return out.join('\n')
}

/**
 * The `playwright install` arguments for the browsers a failed Playwright run reports missing
 * (`Executable doesn't exist at …/ms-playwright/chromium_headless_shell-1248/…`), or null when it
 * failed for another reason. A machine's first e2e run has no browser.
 *
 * @param log - The run's output.
 * @returns The install arguments, or null.
 */
export function missingPlaywrightBrowsers(log: string): string[] | null {
  if (browserSetupFailure(log)) return null
  const missing = new Set(missingPlaywrightExecutables(log).map((m) => m.browser))
  const others = ['firefox', 'webkit', 'ffmpeg'].filter((name) => missing.has(name))
  const full = missing.has('chromium')
  const shell = missing.has('chromium_headless_shell')
  // `playwright install chromium` installs Chromium and its headless shell; a headless run launches
  // the shell alone, a headed one the full browser alone.
  if (full && shell) return ['chromium', ...others]
  if (full) return ['--no-shell', 'chromium', ...others]
  if (shell) return ['--only-shell', 'chromium', ...others]
  return others.length > 0 ? others : null
}

/**
 * The managed browser executables a failed Playwright run reports missing: each path in
 * `Executable doesn't exist at <path>`, with the browser its install directory names.
 *
 * @param log - The run's output.
 * @returns Each missing executable once.
 */
export function missingPlaywrightExecutables(
  log: string,
): Array<{ path: string; browser: string }> {
  const found = new Map<string, string>()
  for (const m of log.matchAll(
    /Executable doesn't exist at ([^\r\n]*?[\\/](chromium(?:_headless_shell)?|firefox|webkit|ffmpeg)-\d+[\\/][^\r\n]*?)\s*$/gm,
  ))
    found.set(stripVTControlCharacters(m[1]), m[2])
  return [...found].map(([path, browser]) => ({ path, browser }))
}

/**
 * The install directories `playwright install --dry-run <args>` prints (`  Install location:  <dir>`).
 *
 * @param output - The dry run's output.
 * @returns Each directory, in order.
 */
export function playwrightInstallLocations(output: string): string[] {
  return [...stripVTControlCharacters(output).matchAll(/^\s*Install location:\s+(.+?)\s*$/gm)].map(
    (m) => m[1],
  )
}

/**
 * Turns `playwright install` output into progress for a caller watching the check. Off a terminal
 * Playwright prints `Downloading <browser> (playwright …) from <url>`, a bar at each tenth of the
 * download (`|■■■■   |  40% of 106.5 MiB`) and `<browser> (playwright …) downloaded to <dir>`; the
 * download is most of the install, and with none of it shown an agent watching the check went
 * looking for the browser itself (harness eval `check`, 2026-11-25: three probes in 20 s, one a
 * failed step).
 *
 * @returns A function from one output line to a note (the start, every fifth of the way, the end),
 *   or null for a line that says neither.
 */
export function playwrightInstallProgress(): (line: string) => string | null {
  let fifth = 0
  return (line) => {
    const text = stripVTControlCharacters(line).trim()
    const start = /^Downloading (.+?)(?: \(playwright [^)]*\))?(?: from \S+)?$/.exec(text)
    if (start) {
      fifth = 0
      return `downloading ${start[1]}`
    }
    const bar = /^\|[^|]*\|\s*(\d+)% of (.+)$/.exec(text)
    if (bar) {
      const percent = Number(bar[1])
      if (percent >= 100 || Math.floor(percent / 20) <= fifth) return null
      fifth = Math.floor(percent / 20)
      return `downloaded ${percent}% of ${bar[2]}`
    }
    const done = /^(.+?)(?: \(playwright [^)]*\))? downloaded to /.exec(text)
    return done ? `downloaded ${done[1]}` : null
  }
}

/**
 * Relays a suite's own browser preparation to the check's progress: the line
 * `Molecule browser setup: playwright install …` that `@molecule/app-e2e-fixtures-default` prints
 * before the first launch, then the installer's download progress. The step prints nothing else
 * during that download (about 120 MiB), and an agent watching `check: e2e (app) started` probed for
 * the browser itself (harness eval `check`, 2026-11-26).
 *
 * @returns A function from one output line to the progress text to show, or null.
 */
export function suiteBrowserSetupProgress(): (line: string) => string | null {
  const installer = playwrightInstallProgress()
  let preparing = false
  return (line) => {
    const setup = /^Molecule browser setup: (playwright install .+)$/.exec(
      stripVTControlCharacters(line).trim(),
    )
    if (setup) {
      preparing = true
      return `the suite is installing its Playwright browser (\`${setup[1]}\`); the step goes on when it is done`
    }
    return preparing ? installer(line) : null
  }
}

/**
 * Run one planned step locally and shape its result. An e2e step that fails only because its
 * Playwright browser is not installed installs that browser and runs once more.
 *
 * @param root - The check root (display paths).
 * @param step - The step.
 * @param signal - Aborts the step.
 * @param note - Told when the step starts the install, so a caller watching the output sees why
 *   it takes longer (an agent that saw a `playwright install` it did not start went looking for
 *   the browser itself, harness eval `check`, 2026-11-23).
 * @returns Its result (never throws).
 */
async function runStep(
  root: string,
  step: PlannedCheckStep,
  signal: AbortSignal,
  note: (text: string) => void = () => {},
): Promise<CheckStepResult> {
  if (step.kind === 'serve') return runServeStep(root, step, signal)
  if (step.kind !== 'e2e') return runStepOnce(root, step, signal)
  const started = Date.now()
  const remaining = (): number => Math.max(1_000, step.timeoutMs - (Date.now() - started))
  // The first run's output is published only once it is known not to be a missing browser the
  // check is about to install: an agent reading the log, or Playwright's own words in it, beside
  // a pending check installed the browser itself and probed for it (harness eval `check`,
  // 2026-11-25 and 2026-11-26).
  const relay = suiteBrowserSetupProgress()
  const first = await runStepCapture(root, step, signal, (line) => {
    const text = relay(line)
    if (!text) return
    appendLog(step, `${text}\n`)
    note(text)
  })
  const install =
    first.result.status === 'failed' ? await confirmedBrowserInstall(step, first.log, signal) : null
  if (!install) {
    writeLogs(step, first.log)
    return first.result
  }
  const browsers = install.filter((a) => !a.startsWith('-')).join(', ')
  note(`has no Playwright browser: installing ${browsers}, then running it again`)
  const progress = playwrightInstallProgress()
  const command = `npx --no-install ${NPM_DIAGNOSTICS} playwright install ${install.join(' ')}`
  // Until the next run replaces it, the log says only what the check is doing, then how far the
  // download got.
  writeLogs(
    step,
    `${CLI_COMMAND} check: the Playwright browser (${browsers}) is not installed, so the first e2e run could not launch it. The check is installing it now (\`${command}\`) and will run this step again; nothing needs doing meanwhile. This log is replaced when that run ends.\n`,
  )
  const installStarted = Date.now()
  try {
    await execCheckCommand({ ...step, command, timeoutMs: remaining() }, signal, (line) => {
      const text = progress(line)
      if (!text) return
      appendLog(step, `${text}\n`)
      note(text)
    })
  } catch (error) {
    // The install failed (no network, no permission) or was stopped. Said first, with its last
    // diagnostic and the command: the first run's "Executable doesn't exist" alone reads as a browser
    // the check never tried to install, and an agent installed it from its own shell and ran the
    // check once more (harness eval `check`, 2026-11-25, a check process with no route to the network).
    const { stdout, stderr, message, killed } = error as {
      stdout?: string
      stderr?: string
      message: string
      killed?: boolean
    }
    const output = [stdout, stderr].filter(Boolean).join('\n')
    writeLogs(step, output ? `${first.log}\n\n$ ${command}\n${output}` : first.log)
    const lastDiagnostic = output
      .split('\n')
      .map((line) => stripVTControlCharacters(line).trim())
      .filter((line) => line && !line.startsWith('at '))
      .at(-1)
    const stopReason =
      signal.aborted && signal.reason instanceof Error ? signal.reason.message : message
    const reason = killed ? stopReason : (lastDiagnostic ?? message)
    const dir = relative(root, step.dir)
    const from = dir ? `from \`${dir}\`` : 'from the check root'
    return {
      ...first.result,
      status: killed ? 'timeout' : 'failed',
      durationMs: first.result.durationMs + Date.now() - installStarted,
      errors: [
        clip(
          `Playwright browser install ${killed ? 'stopped' : 'failed'}. Run \`${command}\` ${from}. ${killed ? reason : `The install reported ${reason}`}`,
        ),
        ...first.result.errors,
      ].slice(0, MAX_REPORTED_ERRORS),
      errorTotal: first.result.errorTotal + 1,
    }
  }
  const installDurationMs = Date.now() - installStarted
  const again = await runStepOnce(root, { ...step, timeoutMs: remaining() }, signal)
  const installed = `installed the Playwright browser first (${browsers})`
  return {
    ...again,
    durationMs: again.durationMs + first.result.durationMs + installDurationMs,
    summary: again.summary ? `${installed}, ${again.summary}` : installed,
  }
}

/**
 * The `playwright install` arguments for a failed run that could not launch a managed browser, once
 * the step's own Playwright confirms them: `--dry-run` with those arguments must name an install
 * directory holding every missing executable. That is what keeps the check from installing for an
 * opaque e2e script (an npm script, a wrapper) whose browser belongs to some other Playwright, and
 * it refuses flags this Playwright does not have. Null when either fails.
 *
 * @param step - The e2e step (its directory and environment run the dry run).
 * @param log - The failed run's output.
 * @param signal - Aborts the dry run.
 * @returns The confirmed install arguments, or null.
 */
async function confirmedBrowserInstall(
  step: ScriptCheckStep,
  log: string,
  signal: AbortSignal,
): Promise<string[] | null> {
  const install = missingPlaywrightBrowsers(log)
  if (!install) return null
  let output: string
  try {
    const result = await execCheckCommand(
      {
        ...step,
        command: `npx --no-install playwright install --dry-run ${install.join(' ')}`,
        timeoutMs: 30_000,
      },
      signal,
    )
    output = `${result.stdout}${result.stderr}`
  } catch (_error) {
    // No local Playwright CLI, or one without these flags: the run's own failure stands.
    return null
  }
  const locations = playwrightInstallLocations(output).map((dir) => resolve(step.dir, dir))
  const missing = missingPlaywrightExecutables(log).map((m) => resolve(step.dir, m.path))
  const inside = (path: string): boolean =>
    locations.some((dir) => {
      const rel = relative(dir, path)
      return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
    })
  return missing.length > 0 && missing.every(inside) ? install : null
}

async function runStepOnce(
  root: string,
  step: ScriptCheckStep,
  signal: AbortSignal,
): Promise<CheckStepResult> {
  const { result, log } = await runStepCapture(root, step, signal)
  writeLogs(step, log)
  return result
}

/**
 * Run a step and shape its result without publishing its output: the caller writes `log`.
 * Meanwhile the step's log says the check is running it, so nobody reads the previous check's
 * output as this one's.
 * `onLine` is told each line the step prints on stdout, as it prints it.
 */
async function runStepCapture(
  root: string,
  step: ScriptCheckStep,
  signal: AbortSignal,
  onLine?: (line: string) => void,
): Promise<{ result: CheckStepResult; log: string }> {
  writeLogs(
    step,
    `${CLI_COMMAND} check (pid ${process.pid}) is running this step; this log is replaced with its output when it ends.\n`,
  )
  const started = Date.now()
  const base = { kind: step.kind, name: step.name, logPath: step.logPath }
  let stdout: string
  let stderr: string
  let exitCode: number | null
  try {
    const r = await execCheckCommand(step, signal, onLine)
    stdout = r.stdout
    stderr = r.stderr
    exitCode = 0
  } catch (error) {
    const e = error as {
      stdout?: string
      stderr?: string
      code?: number | string
      killed?: boolean
      message: string
    }
    stdout = e.stdout ?? ''
    stderr = e.stderr ?? ''
    exitCode = typeof e.code === 'number' ? e.code : null
    if (exitCode === null) {
      // Never spawned (bash missing) or killed by our timeout (killed, no code).
      const timedOut = e.killed === true || /timed ?out/i.test(e.message)
      const setupFailure =
        step.kind === 'e2e' ? browserSetupFailure(`${stdout}${stderr}`) : undefined
      return {
        log: `${stdout}${stderr}`,
        result: {
          ...base,
          status: timedOut ? 'timeout' : 'error',
          durationMs: Date.now() - started,
          errors: [
            setupFailure
              ? clip(setupFailure)
              : timedOut
                ? `stopped after ${secs(step.timeoutMs)} — the output so far:`
                : clip(e.message),
          ],
          errorTotal: 1,
        },
      }
    }
  }
  const durationMs = Date.now() - started
  const log = `${stdout}${stderr}`
  const quality =
    step.kind === 'lint'
      ? runStaticQualityChecks(root, step.dir)
      : { errors: [] as string[], warnings: [] as string[] }
  if (
    step.kind === 'lint' &&
    log.includes('__MOL_NO_CHANGED__') &&
    quality.errors.length === 0 &&
    quality.warnings.length === 0
  ) {
    return {
      log,
      result: {
        ...base,
        status: 'skipped',
        durationMs,
        errors: [],
        errorTotal: 0,
        reason: 'no changed files to lint',
      },
    }
  }
  if (step.kind === 'unit') {
    const unit = unitRunWithoutTests([stdout, stderr].join('\n'), exitCode)
    if (unit) return { log, result: { ...base, durationMs, ...unit } }
  }
  const lintFiles = /__MOL_LINT_FILES__ (\d+)/.exec(log)?.[1]
  const cleanLog = log.replace(/^__MOL_LINT_FILES__ \d+\n?/m, '')
  const stepFailed =
    exitCode !== 0 || (step.kind === 'e2e' && Boolean(browserSetupFailure(cleanLog)))
  const failed = stepFailed || quality.errors.length > 0
  const extracted = extractStepErrors(step.kind, cleanLog, root, step.dir, stepFailed)
  const rawCombined =
    quality.errors.length > 0
      ? [...(extracted.allErrors ?? extracted.errors), ...quality.errors]
      : (extracted.allErrors ?? extracted.errors)
  const inlineCap = Math.min(
    MAX_DISTINCT_CAUSES_INLINE,
    Math.max(MAX_REPORTED_ERRORS, rawCombined.length),
  )
  const combinedErrors = selectRepresentativeErrors(rawCombined, inlineCap)
  const errors = combinedErrors
  const total = extracted.total + quality.errors.length
  const summary = extracted.summary
  const manifest =
    step.kind === 'build' && !failed && step.outDirs ? buildManifest(step.dir, step.outDirs) : null
  const toolWarnings =
    step.kind === 'build' && !failed
      ? [
          ...new Set(
            cleanLog
              .split('\n')
              .map((line) => stripAnsi(line).trim())
              .filter((line) => line.startsWith('[molecule:unreached-source] ')),
          ),
        ]
      : step.kind === 'lint'
        ? extractEslintWarnings(cleanLog, root, step.dir)
        : []
  const clippedToolWarnings = toolWarnings.slice(0, MAX_REPORTED_ERRORS).map((line) => clip(line))
  if (toolWarnings.length > clippedToolWarnings.length)
    clippedToolWarnings.push(
      `${toolWarnings.length - clippedToolWarnings.length} more warnings in ${step.logPath}`,
    )
  // Static quality warnings (e.g. unused @molecule/* package lists, unbonded cores) are
  // structured Molecule diagnostics, not raw tool output — keep every warning and its full
  // package list untruncated in both human and `--json` output, even when the lint step also
  // has errors so callers can fix errors and warnings in one pass instead of discovering
  // warnings on a second check run. Also write them into `step.logPath`.
  const qualityWarnings = step.kind === 'lint' ? quality.warnings : []
  const warnings = [...clippedToolWarnings, ...qualityWarnings]
  if (
    step.kind === 'lint' &&
    toolWarnings.some((line) => line.includes('Run autofix') || line.includes('simple-import-sort'))
  ) {
    warnings.push(
      'Hint: run `npx eslint --fix src` in the workspace to auto-fix import sort warnings.',
    )
  }
  const qualityLogLines = [
    ...quality.errors.map((line) => `[molecule:quality:error] ${line}`),
    ...quality.warnings.map((line) => `[molecule:quality:warning] ${line}`),
  ]
  const fullLog =
    qualityLogLines.length > 0
      ? `${log}${log && !log.endsWith('\n') ? '\n' : ''}${qualityLogLines.join('\n')}\n`
      : log
  const result: CheckStepResult = {
    ...base,
    status: failed ? 'failed' : 'passed',
    durationMs,
    errors: failed ? errors : [],
    errorTotal: failed ? total : 0,
    ...((): { summary?: string } => {
      const files = lintFiles
        ? `${lintFiles} changed file${lintFiles === '1' ? '' : 's'}`
        : undefined
      const text = [files, summary].filter(Boolean).join(', ')
      return text ? { summary: text } : {}
    })(),
    ...(manifest ? { manifest: formatManifest(manifest) } : {}),
    ...(warnings.length ? { buildWarnings: warnings } : {}),
  }
  return { result, log: fullLog }
}

const CHECK_BUDGET_EXPIRED = new Error('The check budget expired.')

async function runServeStep(
  root: string,
  step: ServeCheckStep,
  signal: AbortSignal,
): Promise<CheckStepResult> {
  const started = Date.now()
  const { error, diagnostic, log } = await runServeCheck(step, signal)
  writeLogs(step, log)
  const { errors, total } = error
    ? extractStepErrors('serve', diagnostic, root, step.dir, true)
    : { errors: [], total: 0 }
  return {
    kind: 'serve',
    name: step.name,
    status: error === CHECK_BUDGET_EXPIRED ? 'timeout' : error ? 'failed' : 'passed',
    durationMs: Date.now() - started,
    errors: error ? [clip(error.message), ...errors.slice(0, MAX_REPORTED_ERRORS - 1)] : [],
    errorTotal: error ? 1 + total : 0,
    logPath: step.logPath,
  }
}

/** Run and reap a check's shell and descendants before resolving its timeout. */
async function execCheckCommand(
  step: PlannedCheckStep,
  signal: AbortSignal,
  onLine?: (line: string) => void,
): Promise<{ stdout: string; stderr: string }> {
  const timeout = (): Error & { killed: boolean } =>
    Object.assign(new Error('Check command timed out'), { killed: true })
  if (signal.aborted) throw timeout()
  let failure: Error | undefined
  const command = spawnCheckCommand(
    step.command,
    step.dir,
    (error) => stop(error),
    onLine,
    step.kind !== 'serve' ? step.extraEnv : undefined,
  )
  const stop = (error: Error): void => {
    if (failure) return
    failure = error
    try {
      command.send('SIGKILL')
    } catch (cause) {
      failure = new Error('Could not stop the check command', { cause })
    }
  }
  const abort = (): void => stop(timeout())
  const timer = setTimeout(abort, step.timeoutMs)
  timer.unref?.()
  signal.addEventListener('abort', abort, { once: true })
  try {
    await command.closed
    const exit = await command.exited
    const output = command.output()
    const commandError = failure ?? exit.error
    if (commandError) throw Object.assign(commandError, output)
    if (exit.code !== 0)
      throw Object.assign(new Error(`Check command exited with ${exit.code ?? exit.signal}`), {
        code: exit.code,
        ...output,
      })
    return output
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
  }
}

/** Replace a step's log in one rename, so a reader sees the old text or the new, never a part. */
function writeLogs(step: PlannedCheckStep, log: string): void {
  const partial = `${step.logPath}.${process.pid}.partial`
  try {
    mkdirSync(dirname(step.logPath), { recursive: true })
    writeFileSync(partial, log)
    renameSync(partial, step.logPath)
  } catch (_error) {
    // The log file is a convenience; the result already carries the errors.
    try {
      rmSync(partial, { force: true })
    } catch (_cleanup) {
      // Nothing more to do: a leftover partial file is never read as the log.
    }
  }
}

function appendLog(step: PlannedCheckStep, text: string): void {
  try {
    appendFileSync(step.logPath, text)
  } catch (_error) {
    // The log file is a convenience; the progress also goes to the caller's notes.
  }
}

/** Arguments {@link runCheckLocal} accepts. */
export interface CheckInput {
  steps?: unknown
  e2e?: unknown
  /** Auto-fix safe lint issues (such as ESLint import sorting) before reporting. */
  fix?: unknown
  /** HTTP readiness URL on localhost or 127.0.0.1 for `serve`. */
  ready?: unknown
  /** Shell assertion to run in the project root once the service answers. */
  run?: unknown
  /** npm script for `serve`; defaults to start if declared, otherwise dev. */
  start?: unknown
}

function serveOptions(
  input: CheckInput,
): NonNullable<PlanCheckOptions['serve']> | { error: string } {
  const rawReady = typeof input.ready === 'string' ? input.ready.trim() : ''
  const run = typeof input.run === 'string' ? input.run : ''
  if (!rawReady && !run.trim()) return { error: 'The serve step needs ready and run.' }
  if (!rawReady) return { error: 'The serve step needs a ready URL.' }
  if (!run.trim()) return { error: 'The serve step needs a run command.' }
  const ready = URL.canParse(rawReady) ? new URL(rawReady) : undefined
  if (
    !ready ||
    ready.protocol !== 'http:' ||
    !['localhost', '127.0.0.1'].includes(ready.hostname) ||
    ready.port === '0'
  )
    return { error: 'The serve step needs an HTTP ready URL on localhost or 127.0.0.1.' }
  if (input.start !== undefined && (typeof input.start !== 'string' || !input.start.trim()))
    return { error: 'The serve step needs a script name for start.' }
  return { ready, run, start: input.start }
}

function availableLoopbackPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const socket = createServer()
    socket.once('error', reject)
    socket.listen(0, '127.0.0.1', () => {
      const address = socket.address()
      socket.close((error) => {
        if (error) reject(error)
        else if (!address || typeof address !== 'object')
          reject(new Error('Could not allocate a readiness port.'))
        else resolve(address.port)
      })
    })
  })
}

async function defaultGoServeInput(input: CheckInput): Promise<CheckInput> {
  if (input.run) return input
  const ready = input.ready ?? `http://127.0.0.1:${await availableLoopbackPort()}/health/ready`
  const assertion =
    'fetch(process.argv[1]).then(response => { process.exitCode = response.ok ? 0 : 1 })'
  return { ...input, ready, run: `node -e ${shellWord(assertion)} ${shellWord(String(ready))}` }
}

/**
 * The steps a check input selects: the ones it names, or {@link DEFAULT_CHECK_STEPS} (plus e2e when
 * it gives an e2e filter) when it names none.
 *
 * @param input - `steps` (an array, or a comma- or space-separated string) and `e2e`.
 * @returns The steps, or the refusal naming what is not a step.
 */
export function selectedCheckSteps(
  input: CheckInput,
): { steps: CheckStepKind[] } | { error: string } {
  const rawSteps = Array.isArray(input.steps)
    ? input.steps
    : typeof input.steps === 'string'
      ? input.steps.split(/[\s,]+/).filter(Boolean)
      : []
  const unknown = rawSteps.filter(
    (s) => typeof s !== 'string' || !(CHECK_STEP_KINDS as readonly string[]).includes(s),
  )
  if (unknown.length > 0) {
    return {
      error: `Unknown step(s): ${unknown.map(String).join(', ')}. Valid steps: ${CHECK_STEP_KINDS.join(', ')}.`,
    }
  }
  const e2e = typeof input.e2e === 'string' ? input.e2e : undefined
  return {
    steps: rawSteps.length
      ? (rawSteps as CheckStepKind[])
      : [...DEFAULT_CHECK_STEPS, ...(e2e ? (['e2e'] as const) : [])],
  }
}

/** A step starting, or finishing with its result, as {@link runCheckLocal} reports it. */
export type CheckProgress =
  | { type: 'start'; step: PlannedCheckStep }
  /** Something a running step does besides its command, said as it starts (a browser install). */
  | { type: 'note'; step: PlannedCheckStep; text: string }
  | { type: 'finish'; step: PlannedCheckStep; result: CheckStepResult }

/**
 * Run the project's checks concurrently (e2e and serve once the build is done) and
 * return one report — the local twin of the IDE `check` tool's loop.
 *
 * @param root - The project root to check (default cwd).
 * @param input - `steps` (subset; {@link DEFAULT_CHECK_STEPS} when empty, plus e2e when an
 *   `e2e` filter is given), `e2e` (spec filter) and `ready`, `run`, `start` for a service check.
 * @param options - `budgetMs` for the steps (default 15 min, counted once no other check of the
 *   project runs: see check-lock.ts), `signal` for cancellation, `onProgress`, called as each
 *   step starts and finishes, and when a step starts work besides its command, and `onWait`, called
 *   with the other check's pid when this one waits for it.
 * @returns `{ ok, report, results }`, or `{ error }` when nothing could be discovered.
 */
export async function runCheckLocal(
  root: string,
  input: CheckInput,
  options: {
    budgetMs?: number
    signal?: AbortSignal
    onProgress?: (event: CheckProgress) => void
    onWait?: (holder: number) => void
  } = {},
): Promise<{ ok: boolean; report: string; results: CheckStepResult[] } | { error: string }> {
  const budgetMs = options.budgetMs ?? 15 * 60_000
  const selected = selectedCheckSteps(input)
  if ('error' in selected) return selected
  const { steps } = selected
  const e2e = typeof input.e2e === 'string' ? input.e2e : undefined
  const standAloneGo = isGoProject(root)
  const fullStackGo = !standAloneGo && isGoProject(join(root, 'api'))
  const serve = steps.includes('serve')
    ? serveOptions(standAloneGo || fullStackGo ? await defaultGoServeInput(input) : input)
    : undefined
  if (serve && 'error' in serve) return serve
  if (serve?.start && standAloneGo) return { error: 'Go APIs start with go run .; omit --start.' }
  if (serve && fullStackGo && !process.env.PORT) {
    do {
      serve.apiPort = await availableLoopbackPort()
    } while (serve.apiPort === Number(serve.ready.port || '80'))
  }

  const packages = discoverPackages(root)
  if (
    packages.some((pkg) => pkg.rel === '.' && pkg.kotlinRoot) &&
    !packages.some((pkg) => pkg.rel === 'app' && pkg.runtime === 'kotlin')
  ) {
    return {
      error:
        'Kotlin project is missing app/build.gradle.kts or app/src/commonMain/kotlin/Bonds.kt.',
    }
  }
  if (
    packages.some((pkg) => pkg.rel === '.' && pkg.flutterRoot) &&
    !packages.some((pkg) => pkg.rel === 'app' && pkg.runtime === 'flutter')
  ) {
    return { error: 'Flutter project is missing app/pubspec.yaml or app/lib/bonds.dart.' }
  }
  if (packages.length === 0) {
    return { error: `check could not read a package.json under ${root}.` }
  }
  if (serve && !packages.some((pkg) => pkg.rel === '.'))
    return { error: 'The serve step needs a package.json in the project root.' }

  let release: () => Promise<void>
  try {
    release = await acquireCheckLock(root, { signal: options.signal, onWait: options.onWait })
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
  try {
    const started = Date.now()
    try {
      const signal = AbortSignal.timeout(budgetMs)
      const runtimeSignal = options.signal ? AbortSignal.any([signal, options.signal]) : signal
      for (const pkg of packages) {
        if (pkg.runtime === 'php') await validatePhpProject(pkg.dir)
        if (pkg.python) await preparePythonRuntime(pkg.dir, runtimeSignal)
      }
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) }
    }
    const remaining = budgetMs - (Date.now() - started)
    return await runPlannedCheck(
      root,
      packages,
      {
        steps,
        e2e,
        fix: input.fix === true,
        serve,
        budgetMs: remaining,
        kotlinUnit: input.steps === undefined,
        flutterUnit: input.steps === undefined,
        swiftDefaults: input.steps === undefined,
      },
      options,
    )
  } finally {
    await release()
  }
}

/**
 * The steps of one check, run while it holds the project's check lock.
 *
 * @param root - The project root.
 * @param packages - The packages {@link discoverPackages} found.
 * @param selection - The steps, the e2e filter, the serve options and the budget.
 * @param options - `signal` and `onProgress`, as {@link runCheckLocal} takes them.
 * @returns `{ ok, report, results }`.
 */
async function executePlannedCheck(
  root: string,
  packages: CheckPackage[],
  selection: {
    steps: CheckStepKind[]
    kotlinUnit: boolean
    flutterUnit: boolean
    swiftDefaults: boolean
    e2e: string | undefined
    fix?: boolean
    serve: Exclude<ReturnType<typeof serveOptions>, { error: string }> | undefined
    budgetMs: number
  },
  options: { signal?: AbortSignal; onProgress?: (event: CheckProgress) => void },
): Promise<{ ok: boolean; report: string; results: CheckStepResult[] }> {
  const started = Date.now()
  const { steps, e2e, fix, serve, budgetMs } = selection
  const plan = planCheckSteps(packages, {
    steps,
    e2e,
    fix,
    serve,
    budgetMs,
    kotlinUnit: selection.kotlinUnit,
    flutterUnit: selection.flutterUnit,
    swiftDefaults: selection.swiftDefaults,
  })
  const controller = new AbortController()
  const cancel = (): void => controller.abort(new Error('The check was cancelled.'))
  if (options.signal?.aborted) cancel()
  else options.signal?.addEventListener('abort', cancel, { once: true })
  const remaining = budgetMs - (Date.now() - started)
  const expire = (): void => controller.abort(CHECK_BUDGET_EXPIRED)
  const timer = remaining > 0 ? setTimeout(expire, remaining) : undefined
  timer?.unref?.()
  if (remaining <= 0) expire()
  const results = new Map<PlannedCheckStep, CheckStepResult>()
  const run = async (step: PlannedCheckStep): Promise<void> => {
    options.onProgress?.({ type: 'start', step })
    const result = await runStep(root, step, controller.signal, (text) =>
      options.onProgress?.({ type: 'note', step, text }),
    )
    results.set(step, result)
    options.onProgress?.({ type: 'finish', step, result })
  }
  const serialDirs = new Set(
    packages
      .filter((pkg) => pkg.go || pkg.runtime === 'java' || pkg.runtime === 'swift')
      .map((pkg) => pkg.dir),
  )
  const serialCommands = new Map<string, Promise<void>>()
  const runScript = (step: PlannedCheckStep): Promise<void> => {
    if (!serialDirs.has(step.dir)) return run(step)
    // Let the first Go or Swift command populate the cache before other commands use the
    // same dependency graph. TypeScript steps and separate projects still run concurrently.
    const previous = serialCommands.get(step.dir) ?? Promise.resolve()
    const next = (): Promise<void> => run(step)
    const result = previous.then(next, next)
    serialCommands.set(step.dir, result)
    return result
  }
  // e2e and serve wait for the build: specs that read dist/ (or a server that serves
  // it) otherwise run while the build is rewriting it, and report failures
  // that are gone a second later.
  const usesSharedBuildDir = (step: PlannedCheckStep): boolean =>
    step.kind !== 'serve' &&
    (step.cargo === true || step.kotlin === true || step.dotnet === true || step.flutter === true)
  const other = plan.steps.filter((step) => !usesSharedBuildDir(step))

  // When a lint step mutates workspace files (via `--fix`/`--write` on the command line or
  // inside its resolved npm script), let it finish writing files in that workspace before
  // compile/build/test steps read those same files.
  const packagesByDir = new Map(packages.map((pkg) => [pkg.dir, pkg]))
  const fixingLintByDir = new Map<string, Promise<void>>()
  const registerFixingLint = (dir: string, done: Promise<void>): void => {
    const prev = fixingLintByDir.get(dir)
    fixingLintByDir.set(dir, prev ? Promise.allSettled([prev, done]).then(() => undefined) : done)
  }
  const lints = other
    .filter((step) => step.kind === 'lint')
    .map((step) => {
      const done = runScript(step)
      const mutatedDirs = mutatingLintDirs(step.command, step.dir, packagesByDir)
      if (mutatedDirs.length > 0) {
        for (const dir of mutatedDirs) registerFixingLint(dir, done)
      } else if (step.kind !== 'serve' && step.mutatesFiles === true) {
        registerFixingLint(step.dir, done)
      }
      return done
    })
  const afterFixingLint = (dir: string): Promise<void> =>
    fixingLintByDir.get(dir) ?? Promise.resolve()

  const buildByDir = new Map<string, { step: ScriptCheckStep; done: Promise<void> }>()
  const builds = other
    .filter((step): step is ScriptCheckStep => step.kind === 'build')
    .map((step) => {
      const done = afterFixingLint(step.dir).then(() => runScript(step))
      buildByDir.set(step.dir, { step, done })
      return done
    })
  const jsBuildsDone = Promise.allSettled(builds)
  let previousBuildStep: Promise<void> = Promise.resolve()
  const serialized = plan.steps.filter(usesSharedBuildDir).map((step) => {
    const waitFrontend =
      step.kind !== 'serve' && step.tauri === true && builds.length > 0
        ? jsBuildsDone.then(() => undefined)
        : Promise.resolve()
    const done = previousBuildStep.then(() => waitFrontend).then(() => run(step))
    previousBuildStep = done.catch(() => undefined)
    return { step, done }
  })
  const buildsDone = Promise.allSettled([
    ...builds,
    ...serialized.filter(({ step }) => step.kind === 'build').map(({ done }) => done),
  ])
  const lintsDone = Promise.allSettled([
    ...lints,
    ...serialized.filter(({ step }) => step.kind === 'lint').map(({ done }) => done),
  ])
  // Wait for both build and lint before starting e2e: Playwright creates and removes
  // test-results/ during a run, which otherwise races eslint directory walks (ENOENT).
  const e2eReady = Promise.allSettled([buildsDone, lintsDone])
  const serialUnits = other.filter((step) => step.kind === 'unit' && serialDirs.has(step.dir))
  // Go smoke tests apply the database schema. Let those tests finish before a
  // server starts and applies the same schema against a shared test database.
  const serveReady = Promise.allSettled([
    buildsDone,
    ...serialUnits.map((step) => afterFixingLint(step.dir).then(() => runScript(step))),
  ])
  const running = [
    serveReady,
    lintsDone,
    ...serialized.map(({ done }) => done),
    ...other
      .filter(
        (step) => step.kind !== 'build' && step.kind !== 'lint' && !serialUnits.includes(step),
      )
      .map((step) => {
        if (step.kind === 'serve') return serveReady.then(() => run(step))
        if (step.kind === 'e2e') {
          return e2eReady.then(() => {
            const builtInDir = [...results.entries()].some(
              ([otherStep, res]) =>
                otherStep.kind === 'build' && otherStep.dir === step.dir && res.status === 'passed',
            )
            if (builtInDir) {
              step.extraEnv = { ...step.extraEnv, MLCL_CHECK_BUILT: '1' }
            }
            return run(step)
          })
        }
        if (step.kind === 'typecheck') {
          const matchingBuild = buildByDir.get(step.dir)
          if (matchingBuild?.step.typecheckFromBuild) {
            return matchingBuild.done.then(() => {
              const buildResult = results.get(matchingBuild.step)
              if (buildResult?.status === 'passed') {
                options.onProgress?.({ type: 'start', step })
                const credited: CheckStepResult = {
                  kind: step.kind,
                  name: step.name,
                  status: 'passed',
                  durationMs: 0,
                  errors: [],
                  errorTotal: 0,
                  logPath: buildResult.logPath,
                  summary: 'completed by the build',
                }
                results.set(step, credited)
                options.onProgress?.({ type: 'finish', step, result: credited })
                return
              }
              if (controller.signal.aborted) return
              return afterFixingLint(step.dir).then(() => runScript(step))
            })
          }
        }
        return afterFixingLint(step.dir).then(() => runScript(step))
      }),
  ]
  // Cancellation stops each process group. Await close and log writes before the
  // caller can remove its project. Queued steps also see the aborted signal.
  await Promise.allSettled(running)
  options.signal?.removeEventListener('abort', cancel)
  if (timer) clearTimeout(timer)

  const all: CheckStepResult[] = plan.steps.map(
    (step) =>
      results.get(step) ?? {
        kind: step.kind,
        name: step.name,
        status: 'timeout',
        durationMs: Date.now() - started,
        errors: ['still running when the check budget ran out'],
        errorTotal: 1,
        logPath: step.logPath,
      },
  )
  for (const s of plan.skipped) {
    all.push({ ...s, status: 'skipped', durationMs: 0, errors: [], errorTotal: 0, logPath: '' })
  }
  // Deduplicate build errors that merely repeat the same package's failed typecheck output.
  for (const step of all) {
    if (step.kind !== 'build' || step.status !== 'failed' || step.errors.length === 0) continue
    const suffix = step.name.startsWith('build') ? step.name.slice('build'.length) : ''
    const typecheck = all.find(
      (other) =>
        other.kind === 'typecheck' &&
        other.status === 'failed' &&
        other.name === `typecheck${suffix}` &&
        other.errors.length > 0,
    )
    if (!typecheck) continue
    const tcSet = new Set(typecheck.errors)
    const unique = step.errors.filter((line) => !tcSet.has(line))
    if (unique.length === 0) {
      step.errors = [`Same type errors as ${typecheck.name} (fix ${typecheck.name} first).`]
      step.errorTotal = 1
    } else if (unique.length < step.errors.length) {
      step.errorTotal = Math.max(
        unique.length,
        step.errorTotal - (step.errors.length - unique.length),
      )
      step.errors = unique
    }
  }
  const ok = all.every((r) => r.status === 'passed' || r.status === 'skipped')
  return { ok, report: formatCheckReport(all, Date.now() - started), results: all }
}

async function runPlannedCheck(
  ...args: Parameters<typeof executePlannedCheck>
): ReturnType<typeof executePlannedCheck> {
  const [, packages] = args
  const goProject = packages.find(({ go, rel }) => go && (rel === '.' || rel === 'api'))
  const run = (): ReturnType<typeof executePlannedCheck> => executePlannedCheck(...args)
  if (!goProject) return run()
  const { withProjectLock } = await import('./project-lock.js')
  return withProjectLock(goProject.dir, run)
}
