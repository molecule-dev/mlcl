/**
 * `mlcl check`: run the project's own checks (typecheck, lint, build, unit
 * tests, e2e, a live service assertion), discovered from its package.json scripts, and return one
 * compact report with the first actionable errors.
 *
 * The policy, error extraction and report format are a local-execution port of
 * the IDE's `check` tool (`molecule-dev/api/src/ai/check-tool.ts`, Synthase's
 * verification primitive): an agent that works on a molecule project gets the
 * same one-call verification loop whether it runs inside the IDE sandbox or on
 * the user's machine. Keep the two behaviorally in sync; the sandbox original
 * carries the fuller narrative for why each rule exists.
 *
 * Local-execution differences, all deliberate:
 * - discovery reads the filesystem directly (no script-through-shell);
 * - steps run through `bash -c` with a Node-side timeout (macOS has no GNU
 *   `timeout`);
 * - no heap cap and no platform-env sourcing: the user's machine is not a
 *   1-CPU sandbox, and npm scripts load their own .env;
 * - logs land in `<root>/node_modules/.cache/mlcl-check/` (always ignored, no
 *   .gitignore churn).
 *
 * @module
 */

import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import type { Dirent } from 'node:fs'
import {
  appendFileSync,
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { availableParallelism, homedir, tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { stripVTControlCharacters } from 'node:util'

import { CLI_COMMAND } from '#cli-command'
import { ts } from 'ts-morph'

import {
  type BrowserReadinessDeps,
  type FastBrowserReadinessResult,
  probeFastBrowserReadiness,
  type ProjectPinnedPlaywrightSetup,
  projectPinnedPlaywrightSetupGuidance,
  type ProjectPlaywrightInstallation,
  resolveProjectPlaywrightInstallation,
  runStandalonePlaywrightPreflight,
  type StandaloneBrowserPreflightResult,
} from './browser-readiness.js'
import { acquireCheckLock } from './check-lock.js'
import { spawnCheckCommand, stopCheckCommand } from './check-process.js'
import {
  runStaticQualityChecks,
  type StaticQualityDiagnostic,
  type StaticQualityResult,
} from './check-quality.js'
import { readRustCheckPackage } from './check-rust.js'
import {
  diagnosePlaywrightLaunchFailure,
  extractMissingPlaywrightSharedLibs,
  formatBoundedInstallDepsCommand,
  type PlaywrightLaunchDiagnostic,
  runServeCheck,
  type ServeServiceSpec,
} from './check-serve.js'
import {
  matchReadyTarget,
  resolveProjectRuntimePlan,
  type RuntimeProjectKind,
  type ServiceRole,
} from './runtime-plan.js'

export {
  type BrowserReadinessDeps,
  diagnosePlaywrightLaunchFailure,
  extractMissingPlaywrightSharedLibs,
  type FastBrowserReadinessResult,
  formatBoundedInstallDepsCommand,
  type PlaywrightLaunchDiagnostic,
  probeFastBrowserReadiness,
  type ProjectPinnedPlaywrightSetup,
  projectPinnedPlaywrightSetupGuidance,
  type ProjectPlaywrightInstallation,
  resolveProjectPlaywrightInstallation,
  runStandalonePlaywrightPreflight,
  type StandaloneBrowserPreflightResult,
  type StaticQualityDiagnostic,
}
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
export const CHECK_STEP_KINDS = [...SCRIPT_CHECK_STEPS, 'serve', 'preflight-browser'] as const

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

/**
 * Budget for an ESLint diagnostic that names a rule (`(rule-id)`). Custom Molecule rules
 * carry both diagnosis and concrete remediation instructions that exceed 300 chars;
 * mirrors `molecule-dev/api/src/ai/check-tool.ts` so neither side clips the fix hint.
 */
export const MAX_LINT_RULE_ERROR_LINE_CHARS = 1000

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
  /** True when the caller opted into safe automatic remediation (`--fix`). */
  fix?: true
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
  extraEnv?: Record<string, string>
  readyTimeoutMs?: number
  services?: ServeServiceSpec[]
  targetRole?: ServiceRole
  projectKind?: RuntimeProjectKind
}

interface PreflightBrowserCheckStep extends CheckStepCommand {
  kind: 'preflight-browser'
  /** True when the caller explicitly opted into quiet remediation (`--fix`). */
  fix?: true
}

/** A step `check` will run. */
export type PlannedCheckStep = ScriptCheckStep | ServeCheckStep | PreflightBrowserCheckStep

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
  /** How many underlying error occurrences are represented by `errors` (when grouped by rule). */
  displayedErrorCount?: number
  /** A one-line tally, e.g. `Tests 3 failed | 40 passed (43)`. */
  summary?: string
  /** For a build: what its output dir now contains. */
  manifest?: string
  /** Selected Vite diagnostics, including warnings from passing builds. */
  buildWarnings?: string[]
  /** Why it was skipped (status `skipped`). */
  reason?: string
  /** Optional concrete remediation or project-pinned setup command when actionable. */
  fixCommand?: string
  /** True when a verified passing verdict was reused for matching workspace input fingerprints. */
  reused?: boolean
  /** Brief reason a verified passing verdict was reused. */
  reuseReason?: string
  /** Concise proof of which dependent inputs changed when a previously cached step invalidated. */
  rerunReason?: string
  /** Structured static-quality diagnostics emitted when Molecule static quality checks fail. */
  staticDiagnostics?: StaticQualityDiagnostic[]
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
  serve?: {
    ready: URL
    run: string
    start?: string
    dir?: string
    requireOk?: boolean
    extraEnv?: Record<string, string>
    ephemeral?: boolean
    smoke?: boolean
  }
  /** Optional skip reason when smoke mode was requested but no start/preview script exists. */
  smokeSkipReason?: string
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

const E2E_RUNNER_RE = /\b(?:playwright|cypress)\b/i
const UNIT_RUNNER_RE = /\b(?:vitest|jest|mocha|ava|tap|uvu|node\s+--test)\b/i

const VITEST_WORKER_FLAG_RE =
  /(?:^|\s)(?:--maxWorkers|--max-workers|--minWorkers|--min-workers|--maxThreads|--maxForks|--poolOptions|--no-file-parallelism|--single-thread)\b/i
const DIRECT_VITEST_SCRIPT_RE =
  /^(?:(?:CI=1\s+|NODE_ENV=\S+\s+)*)(?:npx\s+(?:--no-install\s+)?)?vitest\b/i

/**
 * Bound Vitest worker concurrency when `check` runs multiple steps in parallel so concurrent
 * `tsc`, `eslint`, `vite build`, and sibling test suites do not starve unit test timeouts.
 * Preserves any explicit `VITEST_MAX_WORKERS` env var or Vitest worker CLI flag already configured.
 */
export function boundParallelVitestStep(
  step: ScriptCheckStep,
  pkg: CheckPackage | undefined,
  env: NodeJS.ProcessEnv = process.env,
  maxWorkers = 2,
): ScriptCheckStep {
  if (step.kind !== 'unit') return step
  const existingEnvLimit =
    step.extraEnv?.VITEST_MAX_WORKERS?.trim() || env.VITEST_MAX_WORKERS?.trim()
  if (existingEnvLimit) return step

  let boundedCommand = step.command
  const isSimpleVitestScript = (raw: string | undefined): boolean =>
    Boolean(raw && DIRECT_VITEST_SCRIPT_RE.test(raw.trim()) && !/[;&|]/.test(raw))

  if (step.command === 'CI=1 npm run --silent test:unit') {
    const raw = pkg?.scripts['test:unit']?.trim()
    if (isSimpleVitestScript(raw) && !VITEST_WORKER_FLAG_RE.test(raw!)) {
      boundedCommand = `${step.command} -- --maxWorkers=${maxWorkers}`
    }
  } else if (step.command === 'CI=1 npm run --silent test') {
    const raw = pkg?.scripts.test?.trim()
    if (isSimpleVitestScript(raw) && !VITEST_WORKER_FLAG_RE.test(raw!)) {
      boundedCommand = `${step.command} -- --maxWorkers=${maxWorkers}`
    }
  } else {
    const execMatch = /^CI=1 npm exec --silent --no -c '([^']+)'$/.exec(step.command)
    if (execMatch) {
      const inner = execMatch[1]!
      if (isSimpleVitestScript(inner) && !VITEST_WORKER_FLAG_RE.test(inner)) {
        boundedCommand = `CI=1 npm exec --silent --no -c ${shellWord(`${inner} --maxWorkers=${maxWorkers}`)}`
      }
    }
  }

  return {
    ...step,
    command: boundedCommand,
    extraEnv: {
      ...step.extraEnv,
      VITEST_MAX_WORKERS: String(maxWorkers),
    },
  }
}

/**
 * Resolve the command to run for a package's `unit` check step.
 * - Prefers an explicit `test:unit` script.
 * - Uses `test` directly when it does not invoke an E2E runner (Playwright/Cypress)
 *   and is not npm's default placeholder.
 * - When `test` chains a unit runner (such as `vitest`, `jest`, or `node --test`) with
 *   `playwright`/`cypress` via `&&` (for example `"vitest run && playwright test"`),
 *   extracts and runs the non-E2E unit segment(s) cleanly.
 *
 * @param p - The discovered package.
 * @returns The shell command for the unit step, or null when no unit runner exists.
 */
export function unitStepCommand(p: CheckPackage): string | null {
  if (p.scripts['test:unit']) return 'CI=1 npm run --silent test:unit'
  const rawTest = p.scripts.test?.trim()
  if (!rawTest || /no test specified/.test(rawTest)) return null
  if (!E2E_RUNNER_RE.test(rawTest)) return 'CI=1 npm run --silent test'
  const chain = andChain(rawTest)
  if (!chain || chain.length < 2) return null
  if (chain.some(changesDirectoryOrControl)) return null
  const unitSegments = chain.filter((seg) => !E2E_RUNNER_RE.test(seg))
  if (unitSegments.length === 0) return null
  if (!unitSegments.some((seg) => UNIT_RUNNER_RE.test(seg))) return null
  return `CI=1 npm exec --silent --no -c ${shellWord(unitSegments.join(' && '))}`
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
    // Not a readable package: discovery just skips this dir.
    return null
  }
  let ts: string | null = null
  try {
    ts = readFileSync(join(dir, 'tsconfig.json'), 'utf8')
  } catch (_error) {
    // No tsconfig: hasTsconfig stays false.
  }
  const pw = PLAYWRIGHT_CONFIG_FILENAMES.find((f) => existsSync(join(dir, f)))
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
    // Unreadable root: the root entry (or nothing) is what we have.
  }
  for (const e of entries) {
    if (!e.isDirectory() || e.name === 'node_modules' || e.name.startsWith('.')) continue
    const p = read(join(root, e.name), e.name)
    if (p) out.push(p)
  }
  return out
}

/**
 * Decide which steps to run from what the discovery found. Pure: the whole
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
      const unitCmd = unitStepCommand(p)
      if (unitCmd) add('unit', p, unitCmd)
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
    const e2eExtra = options.fix === true ? { fix: true as const } : undefined
    if (configured.length > 0) for (const p of configured) add('e2e', p, run(p), e2eExtra)
    else if (scripted.length > 0) for (const p of scripted) add('e2e', p, run(p), e2eExtra)
    else skip('e2e', 'e2e', 'no playwright.config.* and no e2e script')
  }

  if (wanted.has('preflight-browser')) {
    const playwrightTarget =
      packages.find((p) => p.playwrightConfig) ??
      packages.find((p) => hasAnyPlaywrightDependency(root?.dir ?? p.dir, p.dir)) ??
      packages.find((p) => p.rel === 'app') ??
      root ??
      packages[0]
    if (playwrightTarget) {
      steps.push({
        kind: 'preflight-browser',
        name: 'preflight-browser',
        dir: playwrightTarget.dir,
        command: 'preflight-browser',
        timeoutMs: Math.min(CHECK_STEP_TIMEOUT_MS.e2e, options.budgetMs),
        logPath: logDir('preflight-browser'),
        ...(options.fix === true ? { fix: true as const } : {}),
      })
    } else {
      skip('preflight-browser', 'preflight-browser', 'no project directory found')
    }
  }

  if (wanted.has('serve') && options.smokeSkipReason && !options.serve) {
    skip('serve', 'serve', options.smokeSkipReason)
  } else if (wanted.has('serve') && root && options.serve) {
    const {
      ready,
      run,
      start,
      dir: serveDir,
      requireOk,
      extraEnv,
      ephemeral,
      smoke,
    } = options.serve
    const targetDir = serveDir ?? root.dir
    const targetPkg = packages.find((pkg) => pkg.dir === targetDir) ?? root
    const runtimePlan = resolveProjectRuntimePlan(root.dir, {
      packages,
      ...(start ? { startScript: start } : {}),
    })
    const matched = matchReadyTarget(runtimePlan, ready)
    const readyPort = Number(ready.port || 80)
    const host = ready.hostname || '127.0.0.1'
    const isNonNodeSingleRuntime = Boolean(
      root.python ||
      root.go ||
      root.runtime === 'php' ||
      root.runtime === 'ruby' ||
      root.runtime === 'elixir' ||
      root.runtime === 'rust',
    )
    const useMultiServicePlan =
      !smoke &&
      !isNonNodeSingleRuntime &&
      runtimePlan.services.length > 1 &&
      (!start || start === 'dev')

    let services: ServeServiceSpec[]
    let stepCommand: string
    const stepRequireOk = requireOk ?? true
    let mergedExtraEnv = extraEnv

    if (isNonNodeSingleRuntime) {
      const only = runtimePlan.services[0]!
      const resolvedCommand = only.command.replace(/\$\{PORT\}/g, String(readyPort))
      stepCommand = resolvedCommand
      services = [
        {
          role: only.role,
          dir: only.dir ? resolve(root.dir, only.dir) : targetDir,
          command: resolvedCommand,
          port: ephemeral ? 'ephemeral' : readyPort,
          readyPath: matched.readyPath,
          dependsOn: [],
          host,
          portEnv: only.portEnv ?? ['PORT'],
          targetReadyUrl: ready,
          ...(extraEnv ? { env: extraEnv } : {}),
        },
      ]
    } else if (useMultiServicePlan) {
      const effectiveApiReadyPath =
        matched.role === 'api'
          ? matched.readyPath
          : (runtimePlan.services.find((svc) => svc.role === 'api')?.readyPath ?? '/health/ready')
      services = runtimePlan.services.map((svc) => {
        const isTarget = svc.role === matched.role
        const svcDir = svc.dir ? resolve(root.dir, svc.dir) : root.dir
        const svcPort: number | 'ephemeral' = ephemeral
          ? 'ephemeral'
          : isTarget
            ? readyPort
            : svc.port
        const declaredProxyPath =
          svc.dependsOn.length > 0 ? (svc.proxyReadyPath ?? effectiveApiReadyPath) : undefined
        const isFrontendProxyTarget =
          isTarget &&
          svc.dependsOn.length > 0 &&
          (matched.readyPath === declaredProxyPath ||
            matched.readyPath === '/health' ||
            matched.readyPath === '/health/ready' ||
            matched.readyPath === '/health/live' ||
            matched.readyPath === '/api' ||
            matched.readyPath.startsWith('/api/'))
        return {
          role: svc.role,
          dir: svcDir,
          command: svc.command,
          port: svcPort,
          readyPath: isTarget && !isFrontendProxyTarget ? matched.readyPath : svc.readyPath,
          dependsOn: [...svc.dependsOn],
          host,
          ...(svc.mountPath ? { mountPath: svc.mountPath } : {}),
          ...(svc.portEnv ? { portEnv: [...svc.portEnv] } : {}),
          ...(svc.upstreamEnv ? { upstreamEnv: { ...svc.upstreamEnv } } : {}),
          ...(svc.dependsOn.length > 0
            ? {
                proxyReadyPath: isFrontendProxyTarget
                  ? matched.readyPath
                  : (svc.proxyReadyPath ?? effectiveApiReadyPath),
              }
            : {}),
          ...(isTarget ? { targetReadyUrl: ready } : {}),
        }
      })
      stepCommand = services.map((svc) => svc.command).join(' & ')
    } else {
      const script = start ?? (Object.hasOwn(targetPkg.scripts, 'start') ? 'start' : 'dev')
      const portStr = ephemeral ? '0' : String(readyPort)
      const inferredEnv: Record<string, string> = {}
      if (script === 'preview') {
        inferredEnv.PORT = portStr
        inferredEnv.VITE_PREVIEW_PORT = portStr
        inferredEnv.HOST = host
        inferredEnv.VITE_HOST = host
        inferredEnv.VITE_OPEN = 'false'
      } else if (script === 'dev') {
        inferredEnv.PORT = portStr
        inferredEnv.VITE_PORT = portStr
        inferredEnv.HOST = host
        inferredEnv.VITE_HOST = host
        inferredEnv.VITE_OPEN = 'false'
      } else if (script === 'start') {
        inferredEnv.PORT = portStr
        inferredEnv.HOST = host
      }
      mergedExtraEnv =
        extraEnv || Object.keys(inferredEnv).length > 0
          ? { ...inferredEnv, ...extraEnv }
          : undefined
      stepCommand = `npm run -- ${shellWord(script)}`
      const portEnv =
        script === 'preview'
          ? ['PORT', 'VITE_PREVIEW_PORT']
          : script === 'dev'
            ? (matched.service.portEnv ?? ['PORT', 'VITE_PORT'])
            : (matched.service.portEnv ?? ['PORT'])
      services = [
        {
          role: matched.role,
          dir: targetDir,
          command: stepCommand,
          port: ephemeral ? 'ephemeral' : readyPort,
          readyPath: matched.readyPath,
          dependsOn: [],
          host,
          ...(matched.service.mountPath ? { mountPath: matched.service.mountPath } : {}),
          portEnv,
          targetReadyUrl: ready,
          ...(mergedExtraEnv ? { env: mergedExtraEnv } : {}),
        },
      ]
    }

    const step: ServeCheckStep = {
      kind: 'serve',
      name: 'serve',
      dir: targetDir,
      command: stepCommand,
      timeoutMs: options.budgetMs,
      logPath: logDir('serve'),
      ready,
      run,
      requireOk: stepRequireOk,
      services,
      targetRole: matched.role,
      projectKind: runtimePlan.projectKind,
      ...(mergedExtraEnv ? { extraEnv: mergedExtraEnv } : {}),
    }
    steps.push(step)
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
const PLAYWRIGHT_LOCATOR_LINE = /^\s*Locator:\s*(.+)$/
const PLAYWRIGHT_EXPECTED_LINE =
  /^\s*(Expected(?:\s+(?:string|substring|pattern|value|length|number))?:\s*.+)$/
const PLAYWRIGHT_RECEIVED_LINE = /^\s*(Received(?:\s+(?:string|value|length|number))?:\s*.+)$/
const PLAYWRIGHT_STRICT_CANDIDATE = /^\s+(\d+\)\s+.+)$/
const PLAYWRIGHT_BROWSER_ERROR =
  /(?:hydration(?:\s+(?:failed|mismatch|error))?|minified react error #(?:418|422|423|425)|did not match what was rendered|text content does not match|\bconsole\.error\b|\bconsole error\b|\bpageerror\b|\bpage error\b|unexpected\s+(?:console|page)(?:\s+error)?|\[browser console error\])/i
const PLAYWRIGHT_SPEC_STACK_FRAME =
  /^\s+at\s+(?:.*\()?([^():\s]+\.(?:spec|test)\.[cm]?[jt]sx?):(\d+):\d+\)?\s*$/
const PLAYWRIGHT_TALLY_LINE = /^\s*\d+\s+(?:failed|passed|flaky|skipped|did not run|interrupted)\b/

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
function normalizeDiagnosticMessage(message: string): string {
  return message
    .replace(/\u2014/g, ': ')
    .replace(/\s+/g, ' ')
    .trim()
}

function deriveStaticRemediationKey(ruleId: string, message: string): string {
  const normalized = normalizeDiagnosticMessage(message)
    .toLowerCase()
    .replace(/\b\d+\b/g, 'n')
  const digest = createHash('sha256').update(`${ruleId}\0${normalized}`).digest('hex').slice(0, 10)
  return `${ruleId}:${digest}`
}

const NO_RAW_CLASS_NAMES_RULE_RE = /(?:^|\/)no-raw-class-names$/

function extractSortedCommaTokens(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(',')
        .map((part) =>
          part
            .trim()
            .replace(/^['"`]|['"`]$/g, '')
            .toLowerCase(),
        )
        .filter(Boolean),
    ),
  ].sort()
}

/**
 * Derive a remedy-specific grouping key for an ESLint diagnostic so distinct fixes under
 * the same rule ID (such as undeclared app colours, undeclared app fonts, unsupported tokens,
 * no-op Tailwind 3 switches, load-time constants, and auto-fixable class calls under
 * `molecule-local/no-raw-class-names`) never collapse into one bucket or deduplicate away
 * sibling remedies on the same `file:line`.
 */
export function deriveEslintRemediationKey(ruleId: string, msg: string): string {
  const normalized = normalizeDiagnosticMessage(msg)
  if (NO_RAW_CLASS_NAMES_RULE_RE.test(ruleId)) {
    if (/src\/app-colors\.d\.ts|names a colou?r\b|undeclared colou?r\b/i.test(normalized)) {
      const parenMatch =
        /names a colou?r[^(]*\(([^)]+)\)/i.exec(normalized) ??
        /interface\s+AppColors\s*\{([^}]+)\}/i.exec(normalized)
      const names = parenMatch
        ? extractSortedCommaTokens(parenMatch[1]!.replace(/:\s*true\b/gi, '').replace(/;/g, ','))
        : []
      return `app-colour:${names.length > 0 ? names.join(',') : 'unknown'}`
    }
    if (/src\/app-fonts\.d\.ts|names a font family\b|undeclared font\b/i.test(normalized)) {
      const parenMatch =
        /names a font family[^(]*\(([^)]+)\)/i.exec(normalized) ??
        /interface\s+AppFonts\s*\{([^}]+)\}/i.exec(normalized)
      const names = parenMatch
        ? extractSortedCommaTokens(parenMatch[1]!.replace(/:\s*true\b/gi, '').replace(/;/g, ','))
        : []
      return `app-font:${names.length > 0 ? names.join(',') : 'unknown'}`
    }
    if (/\bdraws nothing\b/i.test(normalized)) {
      return 'draws-nothing'
    }
    if (/\bbuilt from text\b/i.test(normalized)) {
      return 'built'
    }
    if (/module builds as it loads/i.test(normalized)) {
      if (/\ba function,\s*called where the value is used\b/i.test(normalized)) {
        return 'load-time-deferred'
      }
      return 'load-time'
    }
    if (
      /no call that returns it|Take it from getClassMap\(\)|outside the ClassMap/i.test(normalized)
    ) {
      const quoted = /(?:Tailwind|CSS)?\s*class\s+"([^"]+)"/i.exec(normalized)
      const tokens = quoted
        ? [
            ...new Set(
              quoted[1]!
                .trim()
                .split(/\s+/)
                .map((token) => token.toLowerCase())
                .filter(Boolean),
            ),
          ].sort()
        : []
      return `unsupported:${tokens.length > 0 ? tokens.join(',') : 'unknown'}`
    }
    if (/\bWrite\b.+\binstead:\s*calls on the class map\b/i.test(normalized)) {
      return 'autofix-calls'
    }
  }
  const template = normalized
    .toLowerCase()
    .replace(/'[^']*'/g, "''")
    .replace(/"[^"]*"/g, '""')
    .replace(/`[^`]*`/g, '``')
    .replace(/\b\d+\b/g, 'n')
  return createHash('sha256').update(`${ruleId}\0${template}`).digest('hex').slice(0, 10)
}

const MOLECULE_STATIC_QUALITY_RE =
  /^([^\s:][^:]*:\d+):\s+Molecule static quality \[([A-Za-z0-9_@/-]+)\]:\s+(.+)$/

function errorCauseKey(line: string): string {
  const mol = MOLECULE_STATIC_QUALITY_RE.exec(line)
  if (mol) {
    const ruleId = mol[2]!
    const msg = mol[3]!
    return `mol:${ruleId}:${deriveStaticRemediationKey(ruleId, msg)}`
  }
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
  const eslintWithLoc = /^[^\s:][^:]*:\d+:\s+(.+?)\s+\(([^()\s]+)\)$/.exec(line)
  if (eslintWithLoc) {
    const rule = eslintWithLoc[2]!
    return `eslint:${rule}:${deriveEslintRemediationKey(rule, eslintWithLoc[1]!)}`
  }
  const eslint = /^(.+?)\s+\(([^()\s]+)\)$/.exec(line)
  if (eslint) {
    const rule = eslint[2]!
    return `eslint:${rule}:${deriveEslintRemediationKey(rule, eslint[1]!)}`
  }
  const eslintBare = /\(([^()\s]+)\)$/.exec(line)
  if (eslintBare) return `eslint:${eslintBare[1]}`
  const fail = /^FAIL\s+([^\s>]+)/.exec(line)
  if (fail) return `FAIL:${fail[1]}`
  const msgOnly = /^[^:]+:\d+:\s+(.+)$/.exec(line)
  if (msgOnly) return `loc:${normalizeDiagnosticMessage(msgOnly[1]!)}`
  return `raw:${normalizeDiagnosticMessage(line)}`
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
 * Read a single trimmed 1-based source line from disk to include inline with a compile or lint
 * diagnostic when it eliminates a separate source lookup. Returns null when unavailable, empty,
 * comment-only, or already quoted inside `message`.
 */
function readConciseSourceExcerpt(
  loc: string,
  message: string,
  root: string | undefined,
  dir: string | undefined,
): string | null {
  if (!root && !dir) return null
  const sepIdx = loc.lastIndexOf(':')
  if (sepIdx <= 0) return null
  const relFile = loc.slice(0, sepIdx)
  const lineNum = Number(loc.slice(sepIdx + 1))
  if (!Number.isInteger(lineNum) || lineNum < 1) return null
  const candidates = [
    ...(root ? [resolve(root, relFile)] : []),
    ...(dir ? [resolve(dir, relFile)] : []),
  ]
  const absFile = candidates.find((candidate) => existsSync(candidate))
  if (!absFile) return null
  try {
    const stat = statSync(absFile)
    if (!stat.isFile() || stat.size > 512 * 1024) return null
    const lines = readFileSync(absFile, 'utf8').split(/\r?\n/)
    const rawLine = lines[lineNum - 1]
    if (!rawLine) return null
    const trimmed = rawLine.replace(/\s+/g, ' ').trim()
    if (!trimmed || trimmed.length < 3 || trimmed.startsWith('//') || trimmed.startsWith('/*')) {
      return null
    }
    const snippet = trimmed.length > 84 ? `${trimmed.slice(0, 81)}...` : trimmed
    if (message.includes(snippet)) return null
    return snippet
  } catch (_error) {
    return null
  }
}

/**
 * Group repeated diagnostics by rule/cause so multiple occurrences of the same ESLint rule,
 * TypeScript error cause, or quality diagnostic render once with all exact `file:line` locations
 * and the single fix instruction instead of repeating multi-hundred-char rule prose or hiding
 * sibling lines behind the log file.
 */
export function groupErrorsByRule(
  errors: readonly string[],
  options: {
    root?: string
    dir?: string
    maxLocationsPerGroup?: number
    includeExcerpt?: boolean
    staticDiagnostics?: readonly StaticQualityDiagnostic[]
  } = {},
): { lines: string[]; coveredCount: number; groupCounts: number[] } {
  if (errors.length === 0) return { lines: [], coveredCount: 0, groupCounts: [] }
  const maxLocations = options.maxLocationsPerGroup ?? 6
  const eslintRe = /^([^\s:][^:]*:\d+):\s+(.+?)\s+\(([^()\s]+)\)$/
  const tsRe = /^([^\s:][^:]*:\d+):\s+(TS\d+)\s+(.+)$/
  const locMsgRe = /^([^\s:][^:]*:\d+):\s+(.+)$/

  const staticDiagExact = new Map<string, StaticQualityDiagnostic>()
  const staticDiagByLocRule = new Map<string, StaticQualityDiagnostic>()
  if (options.staticDiagnostics) {
    for (const d of options.staticDiagnostics) {
      const loc = `${d.file}:${d.line}`
      const normMsg = normalizeDiagnosticMessage(d.message)
      staticDiagExact.set(`${loc}\0${d.ruleId}\0${normMsg}`, d)
      if (!staticDiagByLocRule.has(`${loc}\0${d.ruleId}`)) {
        staticDiagByLocRule.set(`${loc}\0${d.ruleId}`, d)
      }
    }
  }

  interface ParsedDiag {
    raw: string
    kind: 'mol' | 'eslint' | 'ts' | 'loc' | 'raw'
    loc?: string
    rule?: string
    remediationKey?: string
    msg: string
  }

  const groups = new Map<string, ParsedDiag[]>()
  const groupOrder: string[] = []
  const pushGroup = (key: string, diag: ParsedDiag): void => {
    const existing = groups.get(key)
    if (existing) {
      // Deduplicate identical locations within the same rule/remediation group.
      if (diag.loc && existing.some((item) => item.loc === diag.loc)) return
      if (
        !diag.loc &&
        existing.some(
          (item) => normalizeDiagnosticMessage(item.msg) === normalizeDiagnosticMessage(diag.msg),
        )
      ) {
        return
      }
      existing.push(diag)
    } else {
      groups.set(key, [diag])
      groupOrder.push(key)
    }
  }

  for (let i = 0; i < errors.length; i++) {
    const raw = errors[i]!
    const mm = MOLECULE_STATIC_QUALITY_RE.exec(raw)
    if (mm) {
      const loc = mm[1]!
      const ruleId = mm[2]!
      const msg = mm[3]!
      const matched =
        staticDiagExact.get(`${loc}\0${ruleId}\0${normalizeDiagnosticMessage(msg)}`) ??
        staticDiagByLocRule.get(`${loc}\0${ruleId}`)
      const remediationKey = matched?.remediationKey ?? deriveStaticRemediationKey(ruleId, msg)
      pushGroup(`mol:${ruleId}:${remediationKey}`, {
        raw,
        kind: 'mol',
        loc,
        rule: ruleId,
        remediationKey,
        msg,
      })
      continue
    }
    const em = eslintRe.exec(raw)
    if (em) {
      const rule = em[3]!
      const msg = em[2]!
      const remediationKey = deriveEslintRemediationKey(rule, msg)
      pushGroup(`eslint:${rule}:${remediationKey}`, {
        raw,
        kind: 'eslint',
        loc: em[1],
        msg,
        rule,
        remediationKey,
      })
      continue
    }
    const tm = tsRe.exec(raw)
    if (tm) {
      pushGroup(`ts:${errorCauseKey(raw)}`, {
        raw,
        kind: 'ts',
        loc: tm[1],
        rule: tm[2],
        msg: tm[3]!,
      })
      continue
    }
    const lm = locMsgRe.exec(raw)
    if (lm) {
      const normalized = normalizeDiagnosticMessage(lm[2]!)
      pushGroup(`loc:${normalized}`, {
        raw,
        kind: 'loc',
        loc: lm[1],
        msg: lm[2]!,
      })
      continue
    }
    const normalizedRaw = normalizeDiagnosticMessage(raw)
    pushGroup(`raw:${normalizedRaw}`, { raw, kind: 'raw', msg: raw })
  }

  const lines: string[] = []
  const groupCounts: number[] = []
  let coveredCount = 0
  for (const key of groupOrder) {
    const items = groups.get(key)!
    coveredCount += items.length
    groupCounts.push(items.length)
    const first = items[0]!
    if (items.length === 1) {
      if (options.includeExcerpt && first.loc) {
        const excerpt = readConciseSourceExcerpt(first.loc, first.msg, options.root, options.dir)
        if (excerpt) {
          const cap =
            first.kind === 'eslint' || first.kind === 'mol'
              ? MAX_LINT_RULE_ERROR_LINE_CHARS
              : MAX_ERROR_LINE_CHARS + 96
          const enriched = `${first.raw} | ${excerpt}`
          lines.push(enriched.length <= cap ? enriched : first.raw)
          continue
        }
      }
      lines.push(first.raw)
      continue
    }
    const uniqueLocs: string[] = []
    for (const item of items) {
      if (item.loc && !uniqueLocs.includes(item.loc)) uniqueLocs.push(item.loc)
    }
    const shownLocs = uniqueLocs.slice(0, maxLocations)
    const moreLocs =
      uniqueLocs.length > shownLocs.length ? `, +${uniqueLocs.length - shownLocs.length} more` : ''
    const locHeader = `${shownLocs.join(', ')}${moreLocs}`
    if (first.kind === 'mol' && first.rule) {
      lines.push(
        clip(
          `${locHeader} (${items.length}x): Molecule static quality [${first.rule}]: ${first.msg}`,
          MAX_LINT_RULE_ERROR_LINE_CHARS,
        ),
      )
    } else if (first.kind === 'eslint' && first.rule) {
      lines.push(
        clip(
          `${locHeader} (${items.length}x): ${first.msg} (${first.rule})`,
          MAX_LINT_RULE_ERROR_LINE_CHARS,
        ),
      )
    } else if (first.kind === 'ts' && first.rule) {
      lines.push(
        clip(
          `${locHeader} (${items.length}x ${first.rule}): ${first.msg}`,
          MAX_ERROR_LINE_CHARS + 120,
        ),
      )
    } else {
      lines.push(clip(`${locHeader} (${items.length}x): ${first.msg}`, MAX_ERROR_LINE_CHARS + 120))
    }
  }
  return { lines, coveredCount, groupCounts }
}

/**
 * Cut an error line to the report's width.
 *
 * @param line - The error.
 * @param cap - Character budget for this line (defaults to {@link MAX_ERROR_LINE_CHARS}).
 * @returns At most `cap` characters.
 */
function clip(line: string, cap = MAX_ERROR_LINE_CHARS): string {
  const one = line.replace(/\s+/g, ' ').trim()
  return one.length > cap ? `${one.slice(0, cap - 1)}…` : one
}

/** The browser setup error emitted by Molecule's Playwright worker fixture, if present. */
function browserSetupFailure(log: string): string | undefined {
  return /MOL_E2E_BROWSER_SETUP_FAILED[^\r\n]*/.exec(stripVTControlCharacters(log))?.[0]
}

const MAX_PREFLIGHT_DETAIL_ERROR_CHARS = 1200
const MAX_PREFLIGHT_DETAIL_ERROR_LINES = 12

function cleanPreflightOutputLines(rawError: string): string[] {
  return stripVTControlCharacters(rawError)
    .split('\n')
    .map((line) => {
      const segments = line.split('\r')
      return (segments[segments.length - 1] ?? '').trim()
    })
    .filter((line) => line.length > 0 && !/^\|[■\s]+\|\s*\d+%/.test(line))
}

function boundPreflightErrorDetail(diagnostic: string, rawError?: string): string {
  if (!rawError) return diagnostic
  const cleanedLines = cleanPreflightOutputLines(rawError)
  if (cleanedLines.length === 0) return diagnostic
  const totalChars = cleanedLines.reduce((sum, line) => sum + line.length + 1, 0)
  const slicedLines = cleanedLines.slice(-MAX_PREFLIGHT_DETAIL_ERROR_LINES)
  let tail = slicedLines.join('\n')
  const truncatedByLines = cleanedLines.length > slicedLines.length
  let truncatedByChars = false
  if (tail.length > MAX_PREFLIGHT_DETAIL_ERROR_CHARS) {
    tail = tail.slice(tail.length - MAX_PREFLIGHT_DETAIL_ERROR_CHARS)
    truncatedByChars = true
  }
  if (truncatedByLines || truncatedByChars) {
    const omitted = Math.max(0, totalChars - tail.length)
    return `${diagnostic}\n[... truncated ${omitted} chars of output ...]\n${tail}`
  }
  return `${diagnostic}\n${tail}`
}

/**
 * Actionable diagnostic when Playwright failed to launch because the host OS is missing shared
 * libraries (common on minimal Linux containers where `playwright install` ran without
 * `install-deps`), or null for any other failure. Never runs `sudo` silently.
 *
 * @param log - The run's output.
 * @returns One-line diagnostic naming the exact bounded `playwright install-deps` command, or null.
 */
export function missingPlaywrightSystemLibs(log: string): string | null {
  const diag = diagnosePlaywrightLaunchFailure(log)
  return diag?.kind === 'missing-libs' ? diag.diagnostic : null
}

/** Structured readiness result returned by `@molecule/app-e2e-playwright`. */
export interface PlaywrightReadinessProbeResult {
  ready: boolean
  browser: string
  executablePath?: string
  missingLibs?: string[]
  fixCommand?: string
  error?: string
  summary: string
  installed?: boolean
}

/** Classification of why Playwright browser readiness preflight failed. */
export type PlaywrightPreflightFailureReason =
  'missing-libs' | 'missing-binary' | 'launch-failed' | 'probe-error' | 'aborted'

/** Structured result returned by {@link preflightPlaywrightReadiness}. */
export type PlaywrightPreflightResult =
  | {
      ok: true
      installed: boolean
      installedDeps?: boolean
      browser: string
      playwrightVersion?: string
      revision?: string
      summary?: string
      capturedLog?: string
    }
  | {
      ok: false
      aborted?: boolean
      reason: PlaywrightPreflightFailureReason
      browser?: string
      playwrightVersion?: string
      revision?: string
      missingLibs?: string[]
      fixCommand?: string
      requiresPrivilegedInstall: boolean
      diagnostic: string
      detail: string
    }

interface PlaywrightReadinessModule {
  checkBrowserReady?: (options?: {
    browser?: string
    cwd?: string
  }) => Promise<PlaywrightReadinessProbeResult>
  ensureBrowserReady?: (options?: {
    browser?: string
    cwd?: string
    installDeps?: boolean
  }) => Promise<PlaywrightReadinessProbeResult>
}

function classifyPlaywrightReadinessFailure(probe: PlaywrightReadinessProbeResult): {
  reason: Exclude<PlaywrightPreflightFailureReason, 'probe-error' | 'aborted'>
  browser: string
  missingLibs: string[]
  fixCommand?: string
  requiresPrivilegedInstall: boolean
  diagnostic: string
} {
  const browser = probe.browser || 'chromium'
  const missingLibs: string[] = []
  const addLib = (lib: string): void => {
    const trimmed = lib.trim()
    if (trimmed && !missingLibs.includes(trimmed)) missingLibs.push(trimmed)
  }
  for (const lib of probe.missingLibs ?? []) addLib(lib)
  const cleanError = probe.error ? stripVTControlCharacters(probe.error) : ''
  if (cleanError) {
    for (const lib of extractMissingPlaywrightSharedLibs(cleanError)) addLib(lib)
  }
  const rawFix = probe.fixCommand?.replace(/\s+/g, ' ').trim()
  const isMissingDeps =
    missingLibs.length > 0 ||
    Boolean(rawFix?.includes('install-deps')) ||
    Boolean(cleanError && missingPlaywrightSystemLibs(cleanError))
  if (isMissingDeps) {
    const detail = missingLibs.length > 0 ? ` (${missingLibs.slice(0, 4).join(', ')})` : ''
    const fixCommand = formatBoundedInstallDepsCommand(
      rawFix || `npx playwright install-deps ${browser}`,
    )
    const diagnostic = clip(
      `Playwright ${browser} missing Linux libs${detail}. Run \`${CLI_COMMAND} doctor --fix\` (or \`${fixCommand}\`) and re-run e2e.`,
    )
    return {
      reason: 'missing-libs',
      browser,
      missingLibs,
      fixCommand,
      requiresPrivilegedInstall: true,
      diagnostic,
    }
  }

  const isMissingBinary =
    Boolean(rawFix?.includes('playwright install')) || /Executable doesn't exist/i.test(cleanError)
  if (isMissingBinary) {
    const fixCommand = rawFix || `npx playwright install ${browser}`
    const diagnostic = clip(
      `Playwright ${browser} executable is not installed. Run \`${CLI_COMMAND} doctor --fix\` (or \`${fixCommand}\`) and re-run e2e.`,
    )
    return {
      reason: 'missing-binary',
      browser,
      missingLibs: [],
      fixCommand,
      requiresPrivilegedInstall: false,
      diagnostic,
    }
  }

  const base =
    probe.summary?.replace(/\s+/g, ' ').trim() ||
    `Playwright ${browser} failed headless launch check.`
  const fixCommand = rawFix || undefined
  const fixSuffix = fixCommand ? ` Run \`${fixCommand}\` and re-run e2e.` : ''
  let errDetail = ''
  if (!fixSuffix && cleanError) {
    const lastLine = cleanPreflightOutputLines(cleanError).at(-1) ?? ''
    if (lastLine && !base.includes(lastLine)) {
      errDetail = ` ${lastLine}`
    }
  }
  return {
    reason: 'launch-failed',
    browser,
    missingLibs: [],
    ...(fixCommand ? { fixCommand } : {}),
    requiresPrivilegedInstall: false,
    diagnostic: clip(`${base}${fixSuffix}${errDetail}`),
  }
}

/**
 * Format a concise 1-line actionable diagnostic from a failed Playwright readiness probe.
 *
 * @param probe - Failed readiness result from `@molecule/app-e2e-playwright`.
 * @returns One-line bounded actionable diagnostic without verbose stack or apt logs.
 */
export function formatPlaywrightReadinessDiagnostic(probe: PlaywrightReadinessProbeResult): string {
  return classifyPlaywrightReadinessFailure(probe).diagnostic
}

function declaresDependency(dir: string, pkgName: string): boolean {
  const pkgPath = join(dir, 'package.json')
  if (!existsSync(pkgPath)) return false
  try {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
      optionalDependencies?: Record<string, string>
    }
    return Boolean(
      pkg.dependencies?.[pkgName] ||
      pkg.devDependencies?.[pkgName] ||
      pkg.optionalDependencies?.[pkgName],
    )
  } catch (_error) {
    return false
  }
}

function declaresStandalonePlaywright(dir: string): boolean {
  return (
    declaresDependency(dir, 'playwright') ||
    declaresDependency(dir, '@playwright/test') ||
    declaresDependency(dir, 'playwright-core')
  )
}

function hasAnyPlaywrightDependency(root: string, stepDir: string): boolean {
  const candidateDirs = [...new Set([resolve(stepDir), resolve(root)])]
  return candidateDirs.some(
    (dir) => declaresPlaywrightBond(dir) || declaresStandalonePlaywright(dir),
  )
}

/**
 * Resolve Playwright's installed browser executable path from `playwright-core` / `playwright` /
 * `@playwright/test` without launching a browser or installing anything.
 */
function resolveStandalonePlaywrightExecutable(
  root: string,
  stepDir: string,
  browserName: string,
): string | null {
  const candidateDirs = [...new Set([resolve(stepDir), resolve(root)])]
  for (const dir of candidateDirs) {
    const pkgJson = join(dir, 'package.json')
    if (!existsSync(pkgJson)) continue
    let req: NodeRequire
    try {
      req = createRequire(pkgJson)
    } catch (_error) {
      continue
    }
    for (const pkgName of ['playwright-core', 'playwright', '@playwright/test']) {
      try {
        const mod = req(pkgName) as Record<string, { executablePath?: () => string }>
        const browserType = mod?.[browserName]
        if (browserType && typeof browserType.executablePath === 'function') {
          const execPath = browserType.executablePath()
          if (typeof execPath === 'string' && execPath.trim()) return execPath
        }
      } catch (_error) {
        // Try next Playwright package or directory.
      }
    }
  }
  return null
}

/**
 * Fast read-only Linux shared-library probe using `ldd` against an installed Playwright browser
 * executable when `@molecule/app-e2e-playwright` is not installed (e.g. standalone `playwright`
 * projects). Never spawns a browser and never runs `sudo` or `install-deps`.
 *
 * When the resolved executable path is absent on disk (for example a valid headless-shell-only
 * Chromium installation that lacks the full Chromium binary, or an uninstalled browser that
 * normal runner execution + installation recovery should handle), returns `null` (inconclusive)
 * rather than failing preflight prematurely.
 */
async function probeStandalonePlaywrightBrowser(
  root: string,
  stepDir: string,
  browserName: string,
  signal: AbortSignal,
): Promise<PlaywrightReadinessProbeResult | null> {
  if (process.platform !== 'linux') return null
  if (!hasAnyPlaywrightDependency(root, stepDir)) return null
  const execPath = resolveStandalonePlaywrightExecutable(root, stepDir, browserName)
  if (!execPath || !existsSync(execPath)) return null
  return await new Promise<PlaywrightReadinessProbeResult | null>((resolvePromise) => {
    if (signal.aborted) {
      resolvePromise(null)
      return
    }
    execFile(
      'ldd',
      [execPath],
      { timeout: 5_000, maxBuffer: 256 * 1024, signal },
      (err, stdout, stderr) => {
        const combined = [stdout, stderr].filter(Boolean).join('\n')
        const missingLibs = extractMissingPlaywrightSharedLibs(combined)
        if (missingLibs.length > 0) {
          resolvePromise({
            ready: false,
            browser: browserName,
            executablePath: execPath,
            missingLibs,
            fixCommand: `npx playwright install-deps ${browserName}`,
            error: combined,
            summary: `Playwright ${browserName} is missing Linux shared libraries (${missingLibs.slice(0, 4).join(', ')}).`,
          })
          return
        }
        if (err) {
          resolvePromise(null)
          return
        }
        resolvePromise({
          ready: true,
          browser: browserName,
          executablePath: execPath,
          summary: `Playwright ${browserName} shared libraries verified.`,
        })
      },
    )
  })
}

function declaresPlaywrightBond(dir: string): boolean {
  return declaresDependency(dir, '@molecule/app-e2e-playwright')
}

function declaresPreviewOnlyProject(root: string, stepDir: string): boolean {
  const candidateDirs = [...new Set([resolve(stepDir), resolve(root)])]
  const hasPreview = candidateDirs.some((dir) =>
    declaresDependency(dir, '@molecule/app-e2e-preview'),
  )
  if (!hasPreview) return false
  const hasPlaywright = candidateDirs.some((dir) => declaresPlaywrightBond(dir))
  return !hasPlaywright
}

function resolveEsmExportTarget(target: unknown): string | null {
  if (typeof target === 'string') return target
  if (Array.isArray(target)) {
    for (const item of target) {
      const resolved = resolveEsmExportTarget(item)
      if (resolved) return resolved
    }
    return null
  }
  if (target && typeof target === 'object') {
    const map = target as Record<string, unknown>
    for (const condition of ['node', 'import', 'default']) {
      if (Object.hasOwn(map, condition)) {
        const resolved = resolveEsmExportTarget(map[condition])
        if (resolved) return resolved
      }
    }
  }
  return null
}

function resolvePackageEsmEntry(pkgDir: string): string | null {
  const pkgJsonPath = join(pkgDir, 'package.json')
  if (!existsSync(pkgJsonPath)) return null
  try {
    const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8')) as {
      exports?: unknown
      module?: unknown
      main?: unknown
    }
    let relEntry: string | null = null
    if (pkg.exports !== undefined) {
      if (typeof pkg.exports === 'string') {
        relEntry = pkg.exports
      } else if (pkg.exports && typeof pkg.exports === 'object' && !Array.isArray(pkg.exports)) {
        const expObj = pkg.exports as Record<string, unknown>
        if (Object.hasOwn(expObj, '.')) {
          relEntry = resolveEsmExportTarget(expObj['.'])
        } else if (!Object.keys(expObj).some((key) => key.startsWith('.'))) {
          relEntry = resolveEsmExportTarget(expObj)
        }
      }
    } else if (typeof pkg.module === 'string' && pkg.module) {
      relEntry = pkg.module
    } else if (typeof pkg.main === 'string' && pkg.main) {
      relEntry = pkg.main
    } else {
      relEntry = './index.js'
    }
    if (!relEntry) return null
    const canonicalPkgDir = realpathSync(pkgDir)
    const candidate = resolve(canonicalPkgDir, relEntry)
    if (!existsSync(candidate)) return null
    const canonicalEntry = realpathSync(candidate)
    const rel = relative(canonicalPkgDir, canonicalEntry)
    if (rel.startsWith('..') || isAbsolute(rel)) return null
    return canonicalEntry
  } catch (_error) {
    return null
  }
}

function findInstalledPlaywrightBondDir(startDirs: readonly string[]): string | null {
  const visited = new Set<string>()
  for (const start of startDirs) {
    let cur = resolve(start)
    for (;;) {
      if (visited.has(cur)) break
      visited.add(cur)
      const pkgDir = join(cur, 'node_modules', '@molecule', 'app-e2e-playwright')
      if (existsSync(join(pkgDir, 'package.json'))) return pkgDir
      const parent = dirname(cur)
      if (parent === cur) break
      cur = parent
    }
  }
  return null
}

function resolvePlaywrightBondEntry(root: string, stepDir: string): string | null {
  const candidateDirs = [...new Set([resolve(stepDir), resolve(root)])]
  const optedIn = candidateDirs.some(
    (dir) =>
      declaresPlaywrightBond(dir) ||
      existsSync(join(dir, 'node_modules', '@molecule', 'app-e2e-playwright')),
  )
  if (!optedIn) return null
  // Resolve ESM-only packages (`exports["."].import`) directly from `node_modules` because
  // `createRequire().resolve()` checks the `"require"` condition and throws
  // `ERR_PACKAGE_PATH_NOT_EXPORTED` on ESM-only `@molecule/app-e2e-playwright`.
  const installedDir = findInstalledPlaywrightBondDir(candidateDirs)
  if (installedDir) {
    const esmEntry = resolvePackageEsmEntry(installedDir)
    if (esmEntry) return esmEntry
  }
  for (const dir of candidateDirs) {
    const pkgJson = join(dir, 'package.json')
    if (!existsSync(pkgJson)) continue
    try {
      const req = createRequire(pkgJson)
      return req.resolve('@molecule/app-e2e-playwright')
    } catch (_error) {
      // Try next workspace root.
    }
  }
  return null
}

const DEFAULT_SANDBOX_MARKER_PATH = '/etc/mol/app-root'
// Exact Playwright 1.64.1 config search precedence (`packages/playwright/src/common/configLoader.ts`).
const PLAYWRIGHT_CONFIG_FILENAMES = [
  'playwright.config.ts',
  'playwright.config.js',
  'playwright.config.mts',
  'playwright.config.mjs',
  'playwright.config.cts',
  'playwright.config.cjs',
] as const

export type PlaywrightBrowserName = 'chromium' | 'firefox' | 'webkit'

/**
 * Resolve which e2e provider will actually run for `env`, matching `@molecule/app-e2e`'s
 * `resolveE2EProviderName()` (`MOL_E2E_PROVIDER` when set; otherwise inside a Molecule sandbox,
 * `'playwright'` when Chromium is baked under `PLAYWRIGHT_BROWSERS_PATH` / `~/.cache/ms-playwright`
 * and `'preview'` when none is; `'playwright'` everywhere else).
 */
export function resolveEffectiveE2EProvider(
  env: NodeJS.ProcessEnv = process.env,
  sandboxMarkerPath = DEFAULT_SANDBOX_MARKER_PATH,
): string {
  const explicit = env.MOL_E2E_PROVIDER?.trim()
  if (explicit) return explicit
  let inSandbox: boolean
  try {
    inSandbox = existsSync(sandboxMarkerPath)
  } catch (_error) {
    inSandbox = false
  }
  if (!inSandbox) return 'playwright'
  const fromEnv = env.PLAYWRIGHT_BROWSERS_PATH?.trim()
  const browsersPath =
    fromEnv && fromEnv !== '0'
      ? fromEnv
      : join(env.HOME?.trim() || homedir(), '.cache', 'ms-playwright')
  try {
    const hasChromium = readdirSync(browsersPath).some((entry) => /^chromium/u.test(entry))
    return hasChromium ? 'playwright' : 'preview'
  } catch (_error) {
    return 'preview'
  }
}

const BUILTIN_WEBKIT_DEVICE_PREFIXES = [
  'blackberry playbook',
  'blackberry z30',
  'galaxy note 3',
  'galaxy note ii',
  'galaxy s iii',
  'kindle fire hdx',
  'nokia n9',
]

const cachedPlaywrightDeviceMaps = new Map<string, Map<string, PlaywrightBrowserName>>()

/**
 * Load the real Playwright `devices` descriptor map (`deviceName -> defaultBrowserType`) from
 * installed `playwright-core` / `@playwright/test` / `playwright` when available near `searchDirs`,
 * so every official Playwright device descriptor resolves to its exact browser engine.
 */
function loadInstalledPlaywrightDeviceMap(
  searchDirs: readonly string[],
): Map<string, PlaywrightBrowserName> {
  const cacheKey = searchDirs.join('|')
  const cached = cachedPlaywrightDeviceMaps.get(cacheKey)
  if (cached) return cached

  const map = new Map<string, PlaywrightBrowserName>()
  const bases = [...searchDirs.map((dir) => join(resolve(dir), 'package.json')), import.meta.url]
  for (const base of bases) {
    let req: ReturnType<typeof createRequire>
    try {
      req = createRequire(base)
    } catch (_error) {
      continue
    }
    for (const pkgName of ['playwright-core', '@playwright/test', 'playwright']) {
      try {
        const mod = req(pkgName) as {
          devices?: Record<string, { defaultBrowserType?: string }>
        }
        if (mod?.devices && typeof mod.devices === 'object') {
          for (const [name, desc] of Object.entries(mod.devices)) {
            const bt = desc?.defaultBrowserType
            if (bt === 'chromium' || bt === 'firefox' || bt === 'webkit') {
              map.set(name.toLowerCase(), bt)
            }
          }
          if (map.size > 0) {
            cachedPlaywrightDeviceMaps.set(cacheKey, map)
            return map
          }
        }
      } catch (_error) {
        // Try next package / search directory.
      }
    }
  }
  cachedPlaywrightDeviceMaps.set(cacheKey, map)
  return map
}

function classifyPlaywrightBrowserString(
  value: string,
  deviceMap?: ReadonlyMap<string, PlaywrightBrowserName>,
): PlaywrightBrowserName | null {
  const lower = value.trim().toLowerCase()
  const exact = deviceMap?.get(lower)
  if (exact) return exact
  if (lower.includes('firefox')) return 'firefox'
  if (
    lower.includes('webkit') ||
    lower.includes('safari') ||
    lower.includes('iphone') ||
    lower.includes('ipad') ||
    BUILTIN_WEBKIT_DEVICE_PREFIXES.some((prefix) => lower.startsWith(prefix))
  ) {
    return 'webkit'
  }
  if (
    lower.includes('chromium') ||
    lower.includes('chrome') ||
    lower.includes('msedge') ||
    lower.includes('edge') ||
    lower.includes('pixel') ||
    lower.includes('galaxy') ||
    lower.includes('android') ||
    lower.includes('nexus') ||
    lower.includes('moto') ||
    lower.includes('nokia lumia') ||
    lower.includes('jio')
  ) {
    return 'chromium'
  }
  return null
}

function unwrapConfigExpr(expr: ts.Expression): ts.Expression {
  let cur = expr
  for (;;) {
    if (ts.isParenthesizedExpression(cur)) cur = cur.expression
    else if (ts.isAsExpression(cur)) cur = cur.expression
    else if (ts.isSatisfiesExpression(cur)) cur = cur.expression
    else if (ts.isNonNullExpression(cur)) cur = cur.expression
    else return cur
  }
}

function propAssignmentKey(prop: ts.ObjectLiteralElementLike): string | null {
  if (!ts.isPropertyAssignment(prop) && !ts.isShorthandPropertyAssignment(prop)) return null
  if (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) return prop.name.text
  return null
}

interface TopLevelConfigContext {
  bindings: Map<string, ts.Expression>
  bindingDefaults: Map<string, ts.Expression>
  deviceMapAliases: Set<string>
  deviceBindings: Map<string, PlaywrightBrowserName>
  deviceMap: ReadonlyMap<string, PlaywrightBrowserName>
}

function collectTopLevelConfigContext(
  sf: ts.SourceFile,
  deviceMap: ReadonlyMap<string, PlaywrightBrowserName>,
): TopLevelConfigContext {
  const bindings = new Map<string, ts.Expression>()
  const bindingDefaults = new Map<string, ts.Expression>()
  const deviceMapAliases = new Set<string>(['devices'])
  const deviceBindings = new Map<string, PlaywrightBrowserName>()

  const recordBindingPattern = (
    pattern: ts.ObjectBindingPattern,
    sourceExpr: ts.Expression,
    fromDevices: boolean,
  ): void => {
    for (const el of pattern.elements) {
      if (el.dotDotDotToken) continue
      const propName = el.propertyName
        ? ts.isIdentifier(el.propertyName) ||
          ts.isStringLiteral(el.propertyName) ||
          ts.isNoSubstitutionTemplateLiteral(el.propertyName)
          ? el.propertyName.text
          : ts.isComputedPropertyName(el.propertyName) &&
              (ts.isStringLiteral(el.propertyName.expression) ||
                ts.isNoSubstitutionTemplateLiteral(el.propertyName.expression))
            ? el.propertyName.expression.text
            : null
        : ts.isIdentifier(el.name)
          ? el.name.text
          : null
      if (!propName) continue
      const accessExpr = /^[A-Za-z_$][\w$]*$/.test(propName)
        ? ts.factory.createPropertyAccessExpression(sourceExpr, propName)
        : ts.factory.createElementAccessExpression(
            sourceExpr,
            ts.factory.createStringLiteral(propName),
          )
      if (ts.isIdentifier(el.name)) {
        if (propName === 'devices' && !fromDevices) {
          deviceMapAliases.add(el.name.text)
        } else if (fromDevices) {
          const classified = classifyPlaywrightBrowserString(propName, deviceMap)
          if (classified) deviceBindings.set(el.name.text, classified)
        } else {
          bindings.set(el.name.text, accessExpr)
          if (el.initializer) bindingDefaults.set(el.name.text, el.initializer)
        }
      } else if (ts.isObjectBindingPattern(el.name)) {
        recordBindingPattern(el.name, accessExpr, propName === 'devices' && !fromDevices)
      }
    }
  }

  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && stmt.importClause?.namedBindings) {
      const nb = stmt.importClause.namedBindings
      if (ts.isNamedImports(nb)) {
        for (const el of nb.elements) {
          if ((el.propertyName ?? el.name).text === 'devices') {
            deviceMapAliases.add(el.name.text)
          }
        }
      }
    }
    if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (!decl.initializer) continue
        const init = unwrapConfigExpr(decl.initializer)
        if (ts.isIdentifier(decl.name)) {
          bindings.set(decl.name.text, decl.initializer)
          if (
            (ts.isIdentifier(init) && deviceMapAliases.has(init.text)) ||
            (ts.isPropertyAccessExpression(init) && init.name.text === 'devices')
          ) {
            deviceMapAliases.add(decl.name.text)
          }
        } else if (ts.isObjectBindingPattern(decl.name)) {
          const fromDevices =
            (ts.isIdentifier(init) && deviceMapAliases.has(init.text)) ||
            (ts.isPropertyAccessExpression(init) && init.name.text === 'devices')
          recordBindingPattern(decl.name, decl.initializer, fromDevices)
        }
      }
    }
  }
  return { bindings, bindingDefaults, deviceMapAliases, deviceBindings, deviceMap }
}

interface ObjectLiteralPropertyLookup {
  value: ts.Expression | undefined
  /** True when a nested or direct opaque spread (e.g. `...defineConfig(...)`) appeared after any matched key. */
  opaqueAfter: boolean
}

function lookupPropertyInObjectLiteral(
  obj: ts.ObjectLiteralExpression,
  key: string,
  bindings: ReadonlyMap<string, ts.Expression>,
  seen: ReadonlySet<string>,
): ObjectLiteralPropertyLookup {
  const guard = `${obj.pos}.${key}`
  if (seen.has(guard)) return { value: undefined, opaqueAfter: false }
  const nextSeen = new Set(seen).add(guard)
  let matched: ts.Expression | undefined
  let opaqueAfter = false
  for (const prop of obj.properties) {
    if (ts.isPropertyAssignment(prop) && propAssignmentKey(prop) === key) {
      matched = prop.initializer
      opaqueAfter = false
    } else if (ts.isShorthandPropertyAssignment(prop) && prop.name.text === key) {
      matched = prop.name
      opaqueAfter = false
    } else if (ts.isSpreadAssignment(prop)) {
      const spreadVal = resolveConfigExpr(prop.expression, bindings, nextSeen)
      if (ts.isObjectLiteralExpression(spreadVal)) {
        const fromSpread = lookupPropertyInObjectLiteral(spreadVal, key, bindings, nextSeen)
        if (fromSpread.opaqueAfter) {
          matched = undefined
          opaqueAfter = true
        } else if (fromSpread.value !== undefined) {
          matched = fromSpread.value
          opaqueAfter = false
        }
      } else {
        // An opaque spread (such as `...defineConfig(...)`) can overwrite `key`, and that
        // uncertainty must propagate out through enclosing object spreads (`...patch`).
        matched = undefined
        opaqueAfter = true
      }
    }
  }
  return { value: matched, opaqueAfter }
}

function findPropertyInObjectLiteral(
  obj: ts.ObjectLiteralExpression,
  key: string,
  bindings: ReadonlyMap<string, ts.Expression>,
  seen: ReadonlySet<string>,
): ts.Expression | undefined {
  const res = lookupPropertyInObjectLiteral(obj, key, bindings, seen)
  return res.opaqueAfter ? undefined : res.value
}

function resolveConfigExpr(
  expr: ts.Expression,
  bindings: ReadonlyMap<string, ts.Expression>,
  seen: ReadonlySet<string> = new Set<string>(),
): ts.Expression {
  let cur = unwrapConfigExpr(expr)
  for (;;) {
    if (ts.isIdentifier(cur) && !seen.has(cur.text)) {
      const bound = bindings.get(cur.text)
      if (!bound) break
      seen = new Set(seen).add(cur.text)
      cur = unwrapConfigExpr(bound)
      continue
    }
    if (ts.isPropertyAccessExpression(cur)) {
      const base = resolveConfigExpr(cur.expression, bindings, seen)
      if (ts.isObjectLiteralExpression(base)) {
        const key = cur.name.text
        const matched = findPropertyInObjectLiteral(base, key, bindings, seen)
        if (matched && !seen.has(`${base.pos}.${key}`)) {
          seen = new Set(seen).add(`${base.pos}.${key}`)
          cur = unwrapConfigExpr(matched)
          continue
        }
      }
    }
    if (ts.isElementAccessExpression(cur) && cur.argumentExpression) {
      const base = resolveConfigExpr(cur.expression, bindings, seen)
      if (ts.isObjectLiteralExpression(base)) {
        const keyNode = resolveConfigExpr(cur.argumentExpression, bindings, seen)
        if (ts.isStringLiteral(keyNode) || ts.isNoSubstitutionTemplateLiteral(keyNode)) {
          const key = keyNode.text
          const matched = findPropertyInObjectLiteral(base, key, bindings, seen)
          if (matched && !seen.has(`${base.pos}.${key}`)) {
            seen = new Set(seen).add(`${base.pos}.${key}`)
            cur = unwrapConfigExpr(matched)
            continue
          }
        }
      }
    }
    break
  }
  return cur
}

function stringLiteralText(
  expr: ts.Expression,
  bindings?: ReadonlyMap<string, ts.Expression>,
): string | null {
  const node = bindings ? resolveConfigExpr(expr, bindings) : unwrapConfigExpr(expr)
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
  return null
}

function extractDeviceDescriptorBrowser(
  expr: ts.Expression,
  ctx: TopLevelConfigContext,
): PlaywrightBrowserName | null {
  const raw = unwrapConfigExpr(expr)
  if (ts.isIdentifier(raw) && ctx.deviceBindings.has(raw.text)) {
    return ctx.deviceBindings.get(raw.text)!
  }
  const node = resolveConfigExpr(expr, ctx.bindings)
  if (ts.isIdentifier(node) && ctx.deviceBindings.has(node.text)) {
    return ctx.deviceBindings.get(node.text)!
  }
  if (!ts.isElementAccessExpression(node) || !node.argumentExpression) return null
  const target = unwrapConfigExpr(node.expression)
  const isDevicesRef =
    (ts.isIdentifier(target) && ctx.deviceMapAliases.has(target.text)) ||
    (ts.isPropertyAccessExpression(target) && target.name.text === 'devices')
  if (!isDevicesRef) return null
  const deviceName = stringLiteralText(node.argumentExpression, ctx.bindings)
  return deviceName ? classifyPlaywrightBrowserString(deviceName, ctx.deviceMap) : null
}

interface PlaywrightUseBrowserSpec {
  hasBrowserName: boolean
  browserName: PlaywrightBrowserName | undefined
  hasDefaultBrowserType: boolean
  defaultBrowserType: PlaywrightBrowserName | undefined
}

function emptyUseBrowserSpec(): PlaywrightUseBrowserSpec {
  return {
    hasBrowserName: false,
    browserName: undefined,
    hasDefaultBrowserType: false,
    defaultBrowserType: undefined,
  }
}

/** JS object spread (`{ ...base, ...override }`): explicit `undefined` overwrites `base`. */
function spreadUseBrowserSpecs(
  base: PlaywrightUseBrowserSpec,
  override: PlaywrightUseBrowserSpec,
): PlaywrightUseBrowserSpec {
  return {
    hasBrowserName: base.hasBrowserName || override.hasBrowserName,
    browserName: override.hasBrowserName ? override.browserName : base.browserName,
    hasDefaultBrowserType: base.hasDefaultBrowserType || override.hasDefaultBrowserType,
    defaultBrowserType: override.hasDefaultBrowserType
      ? override.defaultBrowserType
      : base.defaultBrowserType,
  }
}

/**
 * Playwright `FullProjectInternal`'s `mergeObjects(topUse, projUse)`: skips keys whose value is
 * `undefined`, so `{ browserName: undefined }` on a project preserves an inherited top-level
 * `browserName` (verified against Playwright 1.64.1).
 */
function mergeObjectsUseBrowserSpecs(
  base: PlaywrightUseBrowserSpec,
  override: PlaywrightUseBrowserSpec,
): PlaywrightUseBrowserSpec {
  const browserName = override.browserName ?? base.browserName
  const defaultBrowserType = override.defaultBrowserType ?? base.defaultBrowserType
  return {
    hasBrowserName: browserName !== undefined,
    browserName,
    hasDefaultBrowserType: defaultBrowserType !== undefined,
    defaultBrowserType,
  }
}

function isUndefinedExpr(
  expr: ts.Expression,
  bindings: ReadonlyMap<string, ts.Expression>,
): boolean {
  const node = resolveConfigExpr(expr, bindings)
  if (ts.isIdentifier(node) && node.text === 'undefined') return true
  if (ts.isVoidExpression(node)) return true
  return false
}

/**
 * Resolve both `browserName` and `defaultBrowserType` (supplied by `devices[...]`) from a
 * Playwright `use` expression in JS source order, matching Playwright's actual runtime precedence
 * where explicit `browserName` always overrides `defaultBrowserType` regardless of spread order
 * and explicit `browserName: undefined` clears an inherited `browserName` under object spread.
 */
function followIdentifierBindingsWithDefault(
  expr: ts.Expression,
  bindings: ReadonlyMap<string, ts.Expression>,
  bindingDefaults: ReadonlyMap<string, ts.Expression>,
): { target: ts.Expression; defaultExpr: ts.Expression | undefined } {
  let cur = unwrapConfigExpr(expr)
  let defaultExpr: ts.Expression | undefined
  const visited = new Set<string>()
  while (ts.isIdentifier(cur) && !visited.has(cur.text)) {
    const bound = bindings.get(cur.text)
    if (!bound) break
    visited.add(cur.text)
    if (defaultExpr === undefined && bindingDefaults.has(cur.text)) {
      defaultExpr = bindingDefaults.get(cur.text)
    }
    cur = unwrapConfigExpr(bound)
  }
  return { target: cur, defaultExpr }
}

function memberAccessKey(
  node: ts.Expression,
  bindings: ReadonlyMap<string, ts.Expression>,
): { object: ts.Expression; key: string } | null {
  if (ts.isPropertyAccessExpression(node)) {
    return { object: node.expression, key: node.name.text }
  }
  if (ts.isElementAccessExpression(node) && node.argumentExpression) {
    const key = stringLiteralText(node.argumentExpression, bindings)
    if (key !== null) return { object: node.expression, key }
  }
  return null
}

function extractBrowserSpecFromUseExpr(
  expr: ts.Expression,
  ctx: TopLevelConfigContext,
  seen = new Set<ts.Node>(),
  evalUseFromConfig?: (
    configExpr: ts.Expression,
    seen: Set<ts.Node>,
  ) => { spec: PlaywrightUseBrowserSpec; isUndefined: boolean } | null,
): PlaywrightUseBrowserSpec {
  // Evaluate `cfg.use` / `cfg['use']` (including destructured aliases like `const { use: options = ... } = cfg`)
  // through `evalUseFromConfig` BEFORE `extractDeviceDescriptorBrowser` / `resolveConfigExpr` so
  // nested opaque spreads (`patch = { ...defineConfig(...) }`) and destructuring defaults resolve
  // in exact left-to-right JS + Playwright 1.64.1 order.
  if (evalUseFromConfig) {
    const { target: boundRaw, defaultExpr } = followIdentifierBindingsWithDefault(
      expr,
      ctx.bindings,
      ctx.bindingDefaults,
    )
    const member = memberAccessKey(boundRaw, ctx.bindings)
    if (member?.key === 'use' && !seen.has(boundRaw)) {
      const nextSeen = new Set(seen).add(boundRaw)
      const fromConfig = evalUseFromConfig(member.object, nextSeen)
      if (fromConfig) {
        if (fromConfig.isUndefined && defaultExpr) {
          return extractBrowserSpecFromUseExpr(defaultExpr, ctx, nextSeen, evalUseFromConfig)
        }
        return fromConfig.spec
      }
    }
  }

  const directDevice = extractDeviceDescriptorBrowser(expr, ctx)
  if (directDevice) {
    return {
      hasBrowserName: false,
      browserName: undefined,
      hasDefaultBrowserType: true,
      defaultBrowserType: directDevice,
    }
  }

  const resolved = resolveConfigExpr(expr, ctx.bindings)
  if (seen.has(resolved)) return emptyUseBrowserSpec()
  const nextSeen = new Set(seen).add(resolved)

  const resolvedDevice = extractDeviceDescriptorBrowser(resolved, ctx)
  if (resolvedDevice) {
    return {
      hasBrowserName: false,
      browserName: undefined,
      hasDefaultBrowserType: true,
      defaultBrowserType: resolvedDevice,
    }
  }

  if (evalUseFromConfig) {
    const resolvedMember = memberAccessKey(resolved, ctx.bindings)
    if (resolvedMember?.key === 'use') {
      const fromConfig = evalUseFromConfig(resolvedMember.object, nextSeen)
      if (fromConfig) return fromConfig.spec
    }
  }

  if (!ts.isObjectLiteralExpression(resolved)) {
    return emptyUseBrowserSpec()
  }
  let spec = emptyUseBrowserSpec()
  for (const prop of resolved.properties) {
    if (ts.isPropertyAssignment(prop) || ts.isShorthandPropertyAssignment(prop)) {
      const key = propAssignmentKey(prop)
      const valueExpr = ts.isPropertyAssignment(prop) ? prop.initializer : prop.name
      if (key === 'browserName') {
        if (isUndefinedExpr(valueExpr, ctx.bindings)) {
          spec = { ...spec, hasBrowserName: true, browserName: undefined }
        } else {
          const val = stringLiteralText(valueExpr, ctx.bindings)
          if (val === 'chromium' || val === 'firefox' || val === 'webkit') {
            spec = { ...spec, hasBrowserName: true, browserName: val }
          }
        }
      } else if (key === 'defaultBrowserType') {
        if (isUndefinedExpr(valueExpr, ctx.bindings)) {
          spec = { ...spec, hasDefaultBrowserType: true, defaultBrowserType: undefined }
        } else {
          const val = stringLiteralText(valueExpr, ctx.bindings)
          if (val === 'chromium' || val === 'firefox' || val === 'webkit') {
            spec = { ...spec, hasDefaultBrowserType: true, defaultBrowserType: val }
          }
        }
      } else if (key === 'channel') {
        const val = stringLiteralText(valueExpr, ctx.bindings)
        const fromChannel = val ? classifyPlaywrightBrowserString(val, ctx.deviceMap) : null
        if (fromChannel) {
          spec = { ...spec, hasDefaultBrowserType: true, defaultBrowserType: fromChannel }
        }
      }
    } else if (ts.isSpreadAssignment(prop)) {
      const fromDevice = extractDeviceDescriptorBrowser(prop.expression, ctx)
      if (fromDevice) {
        spec = { ...spec, hasDefaultBrowserType: true, defaultBrowserType: fromDevice }
      } else {
        const fromSpread = extractBrowserSpecFromUseExpr(
          prop.expression,
          ctx,
          nextSeen,
          evalUseFromConfig,
        )
        spec = spreadUseBrowserSpecs(spec, fromSpread)
      }
    }
  }
  return spec
}

/** Locate the exported Playwright config expression (`export default ...` or `module.exports = ...`). */
function findConfigRootExpr(sf: ts.SourceFile): ts.Expression | null {
  for (const stmt of sf.statements) {
    if (ts.isExportAssignment(stmt)) return stmt.expression
    if (
      ts.isExpressionStatement(stmt) &&
      ts.isBinaryExpression(stmt.expression) &&
      stmt.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken
    ) {
      const lhs = stmt.expression.left
      if (
        ts.isPropertyAccessExpression(lhs) &&
        ts.isIdentifier(lhs.expression) &&
        lhs.expression.text === 'module' &&
        lhs.name.text === 'exports'
      ) {
        return stmt.expression.right
      }
    }
  }
  return null
}

function splitShellTokens(command: string): string[] {
  const tokens: string[] = []
  let current = ''
  let inToken = false
  let quote: "'" | '"' | null = null
  for (let i = 0; i < command.length; i++) {
    const ch = command[i]!
    if (quote === "'") {
      if (ch === "'") quote = null
      else current += ch
      continue
    }
    if (quote === '"') {
      if (ch === '\\' && i + 1 < command.length) {
        current += command[++i]!
      } else if (ch === '"') {
        quote = null
      } else {
        current += ch
      }
      continue
    }
    if (ch === "'" || ch === '"') {
      quote = ch
      inToken = true
      continue
    }
    if (ch === '\\' && i + 1 < command.length) {
      current += command[++i]!
      inToken = true
      continue
    }
    if (/\s/.test(ch)) {
      if (inToken) {
        tokens.push(current)
        current = ''
        inToken = false
      }
      continue
    }
    current += ch
    inToken = true
  }
  if (inToken) tokens.push(current)
  return tokens
}

interface PlaywrightCliOptions {
  projects: string[]
  noDeps: boolean
  configFile?: string
  browser?: string
}

function extractPlaywrightCliOptions(
  command: string | undefined,
  stepDir: string,
): PlaywrightCliOptions {
  if (!command) return { projects: [], noDeps: false }
  const rawTokens = splitShellTokens(command)
  let tokenGroups: string[][] = [rawTokens]
  // If `command` invokes `npm run [--silent] <script> [-- <extra...>]` (or `npm test [-- <extra...>]`),
  // parse the underlying package.json script and the forwarded `-- <extra...>` separately so a
  // trailing `--` in a wrapper script never suppresses forwarded Playwright CLI flags.
  const runIdx = rawTokens.findIndex(
    (t, idx) => t === 'run' && idx > 0 && rawTokens[idx - 1] === 'npm',
  )
  const testIdx =
    runIdx < 0
      ? rawTokens.findIndex((t, idx) => t === 'test' && idx > 0 && rawTokens[idx - 1] === 'npm')
      : -1
  let scriptName: string | undefined
  let afterScriptIdx = -1
  if (runIdx >= 0) {
    let cursor = runIdx + 1
    while (cursor < rawTokens.length && rawTokens[cursor]!.startsWith('-')) cursor++
    scriptName = rawTokens[cursor]
    afterScriptIdx = cursor + 1
  } else if (testIdx >= 0) {
    scriptName = 'test'
    afterScriptIdx = testIdx + 1
  }
  if (scriptName) {
    try {
      const pkg = JSON.parse(readFileSync(join(stepDir, 'package.json'), 'utf8')) as {
        scripts?: Record<string, string>
      }
      const scriptBody = pkg.scripts?.[scriptName]
      if (typeof scriptBody === 'string') {
        const dashDashIdx = rawTokens.indexOf('--', afterScriptIdx)
        const extraTokens = dashDashIdx >= 0 ? rawTokens.slice(dashDashIdx + 1) : []
        tokenGroups = [splitShellTokens(scriptBody), extraTokens]
      }
    } catch (_error) {
      // Ignore unreadable package.json; fall back to direct command tokens.
    }
  }
  const projects: string[] = []
  let noDeps = false
  let configFile: string | undefined
  let browser: string | undefined
  for (const tokens of tokenGroups) {
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i]!
      if (tok === '--') break
      if (tok === '--no-deps') {
        noDeps = true
      } else if (tok.startsWith('--project=')) {
        const value = tok.slice('--project='.length)
        if (value) projects.push(value)
      } else if (tok === '--project') {
        // Playwright defines `--project <project-name...>` as variadic: consume all subsequent
        // non-flag tokens until the next option flag or `--`.
        while (i + 1 < tokens.length && !tokens[i + 1]!.startsWith('-')) {
          const value = tokens[++i]!
          if (value) projects.push(value)
        }
      } else if (tok === '-c' || tok === '--config') {
        if (i + 1 < tokens.length) {
          const value = tokens[++i]!
          if (value) configFile = value
        }
      } else if (tok.startsWith('--config=')) {
        const value = tok.slice('--config='.length)
        if (value) configFile = value
      } else if (tok.startsWith('-c=')) {
        const value = tok.slice('-c='.length)
        if (value) configFile = value
      } else if (tok === '--browser') {
        if (i + 1 < tokens.length) {
          const value = tokens[++i]!
          if (value) browser = value
        }
      } else if (tok.startsWith('--browser=')) {
        const value = tok.slice('--browser='.length)
        if (value) browser = value
      }
    }
  }
  return {
    projects,
    noDeps,
    ...(configFile ? { configFile } : {}),
    ...(browser ? { browser } : {}),
  }
}

function wildcardProjectNameMatches(projectName: string, filterPattern: string): boolean {
  const lowerProj = projectName.toLocaleLowerCase()
  const lowerFilter = filterPattern.toLocaleLowerCase()
  if (!lowerFilter.includes('*')) return lowerProj === lowerFilter
  const escaped = lowerFilter.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')
  return new RegExp(`^${escaped}$`).test(lowerProj)
}

/**
 * Inspect `playwright.config.{ts,js,mts,mjs,cts,cjs}` (or an explicit `-c` / `--config` file or
 * directory) in `stepDir` (or `root`) to determine which Playwright browser engine(s) the suite
 * actually targets (`chromium`, `firefox`, `webkit`).
 * Supports Playwright 1.64.1 CLI & project selection rules:
 * - variadic `--project <project-name...>` (case-insensitive + `*` wildcards)
 * - project `default: false` exclusion unless explicitly selected or pulled via dependency/teardown
 * - `--no-deps` disabling transitive `dependencies` and `teardown` expansion
 * - explicit `-c` / `--config <file-or-dir>`
 * Returns an empty array when no config file exists or no explicit browser engine is configured.
 */
export function detectConfiguredPlaywrightBrowsers(
  stepDir: string,
  root: string,
  options?: {
    projects?: readonly string[]
    noDeps?: boolean
    configFile?: string
    browser?: string
  },
): PlaywrightBrowserName[] {
  const cliBrowserNames: PlaywrightBrowserName[] | null = (() => {
    const raw = options?.browser?.trim().toLowerCase()
    if (!raw) return null
    if (raw === 'all') return ['chromium', 'firefox', 'webkit']
    if (raw === 'chromium' || raw === 'firefox' || raw === 'webkit') return [raw]
    return null
  })()
  const filterCliBrowsers = (names: readonly PlaywrightBrowserName[]): PlaywrightBrowserName[] => {
    if (!options?.projects?.length) return [...names]
    const matched = names.filter((name) =>
      options.projects!.some((filter) => wildcardProjectNameMatches(name, filter)),
    )
    return matched.length > 0 ? matched : [...names]
  }

  let configPath: string | null = null
  if (options?.configFile) {
    for (const baseDir of [...new Set([resolve(stepDir), resolve(root)])]) {
      const candidate = resolve(baseDir, options.configFile)
      if (!existsSync(candidate)) continue
      try {
        if (statSync(candidate).isDirectory()) {
          for (const filename of PLAYWRIGHT_CONFIG_FILENAMES) {
            const nested = join(candidate, filename)
            if (existsSync(nested)) {
              configPath = nested
              break
            }
          }
        } else {
          configPath = candidate
        }
      } catch (_error) {
        continue
      }
      if (configPath) break
    }
  } else {
    for (const dir of [...new Set([resolve(stepDir), resolve(root)])]) {
      for (const filename of PLAYWRIGHT_CONFIG_FILENAMES) {
        const candidate = join(dir, filename)
        if (existsSync(candidate)) {
          configPath = candidate
          break
        }
      }
      if (configPath) break
    }
  }
  if (!configPath) return cliBrowserNames ? filterCliBrowsers(cliBrowserNames) : []

  let source: string
  try {
    source = readFileSync(configPath, 'utf8')
  } catch (_error) {
    return cliBrowserNames ? filterCliBrowsers(cliBrowserNames) : []
  }

  const sf = ts.createSourceFile(configPath, source, ts.ScriptTarget.Latest, true)
  const deviceMap = loadInstalledPlaywrightDeviceMap([stepDir, root])
  const ctx = collectTopLevelConfigContext(sf, deviceMap)
  const { bindings } = ctx
  const rootExpr = findConfigRootExpr(sf)
  if (!rootExpr) return cliBrowserNames ? filterCliBrowsers(cliBrowserNames) : []

  const evalProjectNameExpr = (
    expr: ts.Expression,
    seen = new Set<ts.Node>(),
  ): string | undefined => {
    const { target: boundRaw, defaultExpr } = followIdentifierBindingsWithDefault(
      expr,
      bindings,
      ctx.bindingDefaults,
    )
    const rawMember = memberAccessKey(boundRaw, bindings)
    if (rawMember?.key === 'name' && !seen.has(boundRaw)) {
      const nextSeen = new Set(seen).add(boundRaw)
      const owner = evalConfigExpr(rawMember.object, nextSeen)
      if (owner) {
        if ((!owner.hasName || owner.name === undefined) && defaultExpr) {
          return evalProjectNameExpr(defaultExpr, nextSeen)
        }
        return owner.name
      }
    }
    if (isUndefinedExpr(expr, bindings)) return undefined
    const resolved = resolveConfigExpr(expr, bindings)
    if (!seen.has(resolved)) {
      const resolvedMember = memberAccessKey(resolved, bindings)
      if (resolvedMember?.key === 'name') {
        const owner = evalConfigExpr(resolvedMember.object, new Set(seen).add(resolved))
        if (owner) return owner.name
      }
    }
    return stringLiteralText(expr, bindings) ?? undefined
  }

  const evalStringArray = (expr: ts.Expression): string[] => {
    const resolved = resolveConfigExpr(expr, bindings)
    if (!ts.isArrayLiteralExpression(resolved)) return []
    const items: string[] = []
    for (const el of resolved.elements) {
      if (ts.isSpreadElement(el)) {
        items.push(...evalStringArray(el.expression))
        continue
      }
      const text = evalProjectNameExpr(el)
      if (text !== undefined) items.push(text)
    }
    return items
  }

  const evalBooleanExpr = (expr: ts.Expression, seen = new Set<ts.Node>()): boolean | undefined => {
    const resolved = resolveConfigExpr(expr, bindings)
    if (seen.has(resolved)) return undefined
    const nextSeen = new Set(seen).add(resolved)
    if (resolved.kind === ts.SyntaxKind.TrueKeyword) return true
    if (resolved.kind === ts.SyntaxKind.FalseKeyword) return false
    if (
      ts.isPrefixUnaryExpression(resolved) &&
      resolved.operator === ts.SyntaxKind.ExclamationToken
    ) {
      const inner = evalBooleanExpr(resolved.operand, nextSeen)
      return inner === undefined ? undefined : !inner
    }
    if (isUndefinedExpr(resolved, bindings)) return undefined
    return undefined
  }

  const extractProjectMetadata = (
    projObj: ts.ObjectLiteralExpression,
    seen = new Set<ts.Node>(),
  ): {
    hasName: boolean
    projName: string | undefined
    projUseSpec: PlaywrightUseBrowserSpec
    hasUse: boolean
    hasDependencies: boolean
    dependencies: string[]
    hasTeardown: boolean
    teardown: string | undefined
    hasDefault: boolean
    isDefault: boolean | undefined
  } => {
    let hasName = false
    let projName: string | undefined
    let projUseSpec = emptyUseBrowserSpec()
    let hasUse = false
    let hasDependencies = false
    let dependencies: string[] = []
    let hasTeardown = false
    let teardown: string | undefined
    let hasDefault = false
    let isDefault: boolean | undefined
    if (seen.has(projObj)) {
      return {
        hasName,
        projName,
        projUseSpec,
        hasUse,
        hasDependencies,
        dependencies,
        hasTeardown,
        teardown,
        hasDefault,
        isDefault,
      }
    }
    const nextSeen = new Set(seen).add(projObj)
    for (const prop of projObj.properties) {
      if (ts.isSpreadAssignment(prop)) {
        const spreadObj = resolveConfigExpr(prop.expression, bindings)
        if (ts.isObjectLiteralExpression(spreadObj)) {
          const nested = extractProjectMetadata(spreadObj, nextSeen)
          if (nested.hasName) {
            hasName = true
            projName = nested.projName
          }
          if (nested.hasUse) {
            projUseSpec = { ...nested.projUseSpec }
            hasUse = true
          }
          if (nested.hasDependencies) {
            hasDependencies = true
            dependencies = [...nested.dependencies]
          }
          if (nested.hasTeardown) {
            hasTeardown = true
            teardown = nested.teardown
          }
          if (nested.hasDefault) {
            hasDefault = true
            isDefault = nested.isDefault
          }
        } else {
          // Spreading a `defineConfig(...)` call (e.g. `projects: [{ ...ff }]` or
          // `projects: [{ use: { browserName: 'webkit' }, ...cfg }]`) can supply or overwrite
          // `name`, `use`, `dependencies`, `teardown`, and `default` in left-to-right spread order!
          const spreadCfg = evalConfigExpr(prop.expression, nextSeen)
          if (spreadCfg?.hasName) {
            hasName = true
            projName = spreadCfg.name
          }
          if (spreadCfg?.hasUse) {
            projUseSpec = { ...spreadCfg.useSpec }
            hasUse = true
          }
          if (spreadCfg?.hasDependencies) {
            hasDependencies = true
            dependencies = [...spreadCfg.dependencies]
          }
          if (spreadCfg?.hasTeardown) {
            hasTeardown = true
            teardown = spreadCfg.teardown
          }
          if (spreadCfg?.hasDefault) {
            hasDefault = true
            isDefault = spreadCfg.isDefault
          }
        }
        continue
      }
      if (!ts.isPropertyAssignment(prop) && !ts.isShorthandPropertyAssignment(prop)) continue
      const key = propAssignmentKey(prop)
      const valueExpr = ts.isPropertyAssignment(prop) ? prop.initializer : prop.name
      if (key === 'name') {
        hasName = true
        projName = evalProjectNameExpr(valueExpr, nextSeen)
      } else if (key === 'use') {
        projUseSpec = evalUseExpr(valueExpr, nextSeen)
        hasUse = true
      } else if (key === 'dependencies') {
        hasDependencies = true
        dependencies = isUndefinedExpr(valueExpr, bindings) ? [] : evalStringArray(valueExpr)
      } else if (key === 'teardown') {
        hasTeardown = true
        teardown = evalProjectNameExpr(valueExpr, nextSeen)
      } else if (key === 'default') {
        hasDefault = true
        isDefault = evalBooleanExpr(valueExpr, nextSeen)
      }
    }
    return {
      hasName,
      projName,
      projUseSpec,
      hasUse,
      hasDependencies,
      dependencies,
      hasTeardown,
      teardown,
      hasDefault,
      isDefault,
    }
  }

  interface EvaluatedPlaywrightProject {
    projName: string | undefined
    projUseSpec: PlaywrightUseBrowserSpec
    dependencies?: string[]
    teardown?: string
    isDefault?: boolean
  }

  interface EvaluatedPlaywrightConfig {
    hasName: boolean
    name: string | undefined
    hasDefault: boolean
    isDefault: boolean | undefined
    hasDependencies: boolean
    dependencies: string[]
    hasTeardown: boolean
    teardown: string | undefined
    hasUse: boolean
    useIsUndefined: boolean
    useSpec: PlaywrightUseBrowserSpec
    hasProjects: boolean
    projects: EvaluatedPlaywrightProject[] | null
  }

  // Recursively evaluate `defineConfig(...)` calls and object literals (including nested
  // `...defineConfig(...)` spreads, `{ projects: undefined }`, destructuring defaults, direct
  // `defineConfig(...)` project entries, and `cfg.use` property accesses) in exact parity with
  // Playwright 1.64.1's `defineConfig`:
  // - 1-arg `defineConfig(a)` returns `a` unchanged; multi-arg `defineConfig` spreads each config,
  //   always materializes `use: { ...prev.use, ...cfg.use }` (`hasUse: true, useIsUndefined: false`),
  //   clears `projects` when `{ projects: undefined }` leaves `!result.projects && !config.projects`,
  //   and merges `projects` via `projectOverrides = new Map()` keyed by `project.name` (including `undefined`).
  const evalUseExpr = (expr: ts.Expression, seen = new Set<ts.Node>()): PlaywrightUseBrowserSpec =>
    extractBrowserSpecFromUseExpr(expr, ctx, seen, (configExpr, nextSeen) => {
      const owner = evalConfigExpr(configExpr, nextSeen)
      return owner ? { spec: owner.useSpec, isUndefined: owner.useIsUndefined } : null
    })

  const evalProjectsArray = (
    expr: ts.Expression,
    seen: Set<ts.Node>,
  ): EvaluatedPlaywrightConfig['projects'] => {
    const { target: boundRaw, defaultExpr } = followIdentifierBindingsWithDefault(
      expr,
      bindings,
      ctx.bindingDefaults,
    )
    const rawMember = memberAccessKey(boundRaw, bindings)
    if (rawMember?.key === 'projects' && !seen.has(boundRaw)) {
      const nextSeen = new Set(seen).add(boundRaw)
      const owner = evalConfigExpr(rawMember.object, nextSeen)
      if (owner) {
        if ((!owner.hasProjects || owner.projects === null) && defaultExpr) {
          return evalProjectsArray(defaultExpr, nextSeen)
        }
        return owner.projects ? [...owner.projects] : null
      }
    }
    const resolved = resolveConfigExpr(expr, bindings)
    if (seen.has(resolved)) return null
    const nextSeen = new Set(seen).add(resolved)
    const resolvedMember = memberAccessKey(resolved, bindings)
    if (resolvedMember?.key === 'projects') {
      const owner = evalConfigExpr(resolvedMember.object, nextSeen)
      return owner?.projects ? [...owner.projects] : null
    }
    if (!ts.isArrayLiteralExpression(resolved)) return null
    const out: NonNullable<EvaluatedPlaywrightConfig['projects']> = []
    for (const el of resolved.elements) {
      if (ts.isSpreadElement(el)) {
        const nested = evalProjectsArray(el.expression, nextSeen)
        if (nested) out.push(...nested)
        continue
      }
      const projObj = resolveConfigExpr(el, bindings)
      if (ts.isObjectLiteralExpression(projObj)) {
        const {
          projName,
          projUseSpec,
          hasDependencies,
          dependencies,
          hasTeardown,
          teardown,
          hasDefault,
          isDefault,
        } = extractProjectMetadata(projObj)
        out.push({
          projName,
          projUseSpec,
          ...(hasDependencies ? { dependencies } : {}),
          ...(hasTeardown ? { teardown } : {}),
          ...(hasDefault ? { isDefault } : {}),
        })
      } else {
        const projCfg = evalConfigExpr(el, nextSeen)
        if (projCfg) {
          out.push({
            projName: projCfg.name,
            projUseSpec: projCfg.useSpec,
            ...(projCfg.hasDependencies ? { dependencies: projCfg.dependencies } : {}),
            ...(projCfg.hasTeardown ? { teardown: projCfg.teardown } : {}),
            ...(projCfg.hasDefault ? { isDefault: projCfg.isDefault } : {}),
          })
        }
      }
    }
    return out
  }

  const evalConfigExpr = (
    expr: ts.Expression,
    seen = new Set<ts.Node>(),
  ): EvaluatedPlaywrightConfig | null => {
    const node = resolveConfigExpr(expr, bindings)
    if (seen.has(node)) return null
    const nextSeen = new Set(seen).add(node)
    if (ts.isObjectLiteralExpression(node)) {
      let hasName = false
      let name: string | undefined
      let hasDefault = false
      let isDefault: boolean | undefined
      let hasDependencies = false
      let dependencies: string[] = []
      let hasTeardown = false
      let teardown: string | undefined
      let hasUse = false
      let useIsUndefined = true
      let useSpec = emptyUseBrowserSpec()
      let hasProjects = false
      let projects: EvaluatedPlaywrightConfig['projects'] = null
      for (const prop of node.properties) {
        if (ts.isSpreadAssignment(prop)) {
          const spreadCfg = evalConfigExpr(prop.expression, nextSeen)
          if (!spreadCfg) continue
          if (spreadCfg.hasName) {
            hasName = true
            name = spreadCfg.name
          }
          if (spreadCfg.hasDefault) {
            hasDefault = true
            isDefault = spreadCfg.isDefault
          }
          if (spreadCfg.hasDependencies) {
            hasDependencies = true
            dependencies = [...spreadCfg.dependencies]
          }
          if (spreadCfg.hasTeardown) {
            hasTeardown = true
            teardown = spreadCfg.teardown
          }
          if (spreadCfg.hasUse) {
            hasUse = true
            useIsUndefined = spreadCfg.useIsUndefined
            useSpec = { ...spreadCfg.useSpec }
          }
          if (spreadCfg.hasProjects) {
            hasProjects = true
            projects = spreadCfg.projects ? [...spreadCfg.projects] : null
          }
          continue
        }
        if (!ts.isPropertyAssignment(prop) && !ts.isShorthandPropertyAssignment(prop)) continue
        const key = propAssignmentKey(prop)
        const valueExpr = ts.isPropertyAssignment(prop) ? prop.initializer : prop.name
        if (key === 'name') {
          hasName = true
          name = evalProjectNameExpr(valueExpr, nextSeen)
        } else if (key === 'default') {
          hasDefault = true
          isDefault = evalBooleanExpr(valueExpr, nextSeen)
        } else if (key === 'dependencies') {
          hasDependencies = true
          dependencies = isUndefinedExpr(valueExpr, bindings) ? [] : evalStringArray(valueExpr)
        } else if (key === 'teardown') {
          hasTeardown = true
          teardown = evalProjectNameExpr(valueExpr, nextSeen)
        } else if (key === 'use') {
          hasUse = true
          if (isUndefinedExpr(valueExpr, bindings)) {
            useIsUndefined = true
            useSpec = emptyUseBrowserSpec()
          } else {
            useIsUndefined = false
            useSpec = evalUseExpr(valueExpr, nextSeen)
          }
        } else if (key === 'projects') {
          hasProjects = true
          projects = isUndefinedExpr(valueExpr, bindings)
            ? null
            : evalProjectsArray(valueExpr, nextSeen)
        }
      }
      return {
        hasName,
        name,
        hasDefault,
        isDefault,
        hasDependencies,
        dependencies,
        hasTeardown,
        teardown,
        hasUse,
        useIsUndefined,
        useSpec,
        hasProjects,
        projects,
      }
    }
    if (ts.isCallExpression(node) && node.arguments.length > 0) {
      const evaluatedArgs: EvaluatedPlaywrightConfig[] = []
      for (const arg of node.arguments) {
        if (ts.isSpreadElement(arg)) {
          const spreadVal = resolveConfigExpr(arg.expression, bindings)
          if (ts.isArrayLiteralExpression(spreadVal)) {
            for (const el of spreadVal.elements) {
              const ev = evalConfigExpr(el, nextSeen)
              if (ev) evaluatedArgs.push(ev)
            }
          }
          continue
        }
        const ev = evalConfigExpr(arg, nextSeen)
        if (ev) evaluatedArgs.push(ev)
      }
      if (evaluatedArgs.length === 0) return null
      let acc: EvaluatedPlaywrightConfig = {
        hasName: evaluatedArgs[0]!.hasName,
        name: evaluatedArgs[0]!.name,
        hasDefault: evaluatedArgs[0]!.hasDefault,
        isDefault: evaluatedArgs[0]!.isDefault,
        hasDependencies: evaluatedArgs[0]!.hasDependencies,
        dependencies: [...evaluatedArgs[0]!.dependencies],
        hasTeardown: evaluatedArgs[0]!.hasTeardown,
        teardown: evaluatedArgs[0]!.teardown,
        hasUse: evaluatedArgs[0]!.hasUse,
        useIsUndefined: evaluatedArgs[0]!.useIsUndefined,
        useSpec: { ...evaluatedArgs[0]!.useSpec },
        hasProjects: evaluatedArgs[0]!.hasProjects,
        projects: evaluatedArgs[0]!.projects ? [...evaluatedArgs[0]!.projects] : null,
      }
      for (let i = 1; i < evaluatedArgs.length; i++) {
        const cfg = evaluatedArgs[i]!
        const prevProjects = acc.projects
        const spreadProjects = cfg.hasProjects ? cfg.projects : acc.projects
        const nextHasName = acc.hasName || cfg.hasName
        const nextName = cfg.hasName ? cfg.name : acc.name
        const nextHasDefault = acc.hasDefault || cfg.hasDefault
        const nextIsDefault = cfg.hasDefault ? cfg.isDefault : acc.isDefault
        const nextHasDependencies = acc.hasDependencies || cfg.hasDependencies
        const nextDependencies = cfg.hasDependencies ? [...cfg.dependencies] : acc.dependencies
        const nextHasTeardown = acc.hasTeardown || cfg.hasTeardown
        const nextTeardown = cfg.hasTeardown ? cfg.teardown : acc.teardown
        const nextUse = spreadUseBrowserSpecs(acc.useSpec, cfg.useSpec)
        if (!spreadProjects && !cfg.projects) {
          acc = {
            hasName: nextHasName,
            name: nextName,
            hasDefault: nextHasDefault,
            isDefault: nextIsDefault,
            hasDependencies: nextHasDependencies,
            dependencies: nextDependencies,
            hasTeardown: nextHasTeardown,
            teardown: nextTeardown,
            hasUse: true,
            useIsUndefined: false,
            useSpec: nextUse,
            hasProjects: acc.hasProjects || cfg.hasProjects,
            projects: spreadProjects,
          }
          continue
        }
        const overrides = new Map<string | undefined, EvaluatedPlaywrightProject>()
        for (const proj of cfg.projects ?? []) overrides.set(proj.projName, proj)
        const nextProjects: EvaluatedPlaywrightProject[] = []
        for (const prev of prevProjects ?? []) {
          const override = overrides.get(prev.projName)
          if (override) {
            nextProjects.push({
              ...prev,
              ...override,
              projName: override.projName,
              projUseSpec: spreadUseBrowserSpecs(prev.projUseSpec, override.projUseSpec),
            })
            overrides.delete(prev.projName)
          } else {
            nextProjects.push(prev)
          }
        }
        nextProjects.push(...overrides.values())
        acc = {
          hasName: nextHasName,
          name: nextName,
          hasDefault: nextHasDefault,
          isDefault: nextIsDefault,
          hasDependencies: nextHasDependencies,
          dependencies: nextDependencies,
          hasTeardown: nextHasTeardown,
          teardown: nextTeardown,
          hasUse: true,
          useIsUndefined: false,
          useSpec: nextUse,
          hasProjects: true,
          projects: nextProjects,
        }
      }
      return acc
    }
    return null
  }

  const finalConfig = evalConfigExpr(rootExpr)
  if (!finalConfig) return cliBrowserNames ? filterCliBrowsers(cliBrowserNames) : []

  const topBrowser: PlaywrightBrowserName | null =
    finalConfig.useSpec.browserName ?? finalConfig.useSpec.defaultBrowserType ?? null

  const effectiveProjects: EvaluatedPlaywrightProject[] | null =
    finalConfig.projects ??
    (cliBrowserNames
      ? cliBrowserNames.map((browserName) => ({
          projName: browserName,
          projUseSpec: {
            hasBrowserName: true,
            browserName,
            hasDefaultBrowserType: false,
            defaultBrowserType: undefined,
          },
        }))
      : null)

  const found = new Set<PlaywrightBrowserName>()
  if (effectiveProjects !== null) {
    const selected = new Set<EvaluatedPlaywrightProject>()
    const queue: EvaluatedPlaywrightProject[] = []
    if (options?.projects && options.projects.length > 0) {
      for (const proj of effectiveProjects) {
        const name = proj.projName ?? ''
        if (options.projects.some((filter) => wildcardProjectNameMatches(name, filter))) {
          selected.add(proj)
          queue.push(proj)
        }
      }
    } else {
      for (const proj of effectiveProjects) {
        if (proj.isDefault !== false) {
          selected.add(proj)
          queue.push(proj)
        }
      }
    }
    // Transitively include any `dependencies` or `teardown` projects Playwright will also run
    // unless `--no-deps` was supplied.
    if (!options?.noDeps) {
      while (queue.length > 0) {
        const cur = queue.shift()!
        const related = [...(cur.dependencies ?? []), ...(cur.teardown ? [cur.teardown] : [])]
        for (const depName of related) {
          for (const candidate of effectiveProjects) {
            if (
              !selected.has(candidate) &&
              candidate.projName !== undefined &&
              candidate.projName === depName
            ) {
              selected.add(candidate)
              queue.push(candidate)
            }
          }
        }
      }
    }
    const activeProjects =
      selected.size > 0 || !options?.projects?.length
        ? effectiveProjects.filter((p) => selected.has(p))
        : effectiveProjects
    for (const { projUseSpec } of activeProjects) {
      // Playwright `FullProjectInternal` merges top-level `use` with `project.use` via
      // `mergeObjects` (skipping `undefined` values!) before resolving
      // `browserName ?? defaultBrowserType ?? 'chromium'`.
      const mergedUse = mergeObjectsUseBrowserSpecs(finalConfig.useSpec, projUseSpec)
      found.add(mergedUse.browserName ?? mergedUse.defaultBrowserType ?? 'chromium')
    }
  } else if (topBrowser) {
    found.add(topBrowser)
  }

  return [...found]
}

function abortReasonMessage(signal: AbortSignal): string {
  return signal.reason instanceof Error
    ? signal.reason.message
    : typeof signal.reason === 'string' && signal.reason
      ? signal.reason
      : 'The check was cancelled.'
}

function raceWithAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new Error(abortReasonMessage(signal)))
  return new Promise<T>((resolvePromise, rejectPromise) => {
    const onAbort = (): void => {
      rejectPromise(new Error(abortReasonMessage(signal)))
    }
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolvePromise(value)
      },
      (error) => {
        signal.removeEventListener('abort', onAbort)
        rejectPromise(error)
      },
    )
  })
}

/**
 * Fast pre-launch Playwright readiness probe for e2e steps when `@molecule/app-e2e-playwright`
 * is installed in the project. Verifies the browser binary and host OS shared libraries before
 * spawning Playwright: skips automatically when the preview provider is selected (including
 * sandbox auto-selection or preview-only projects), probes only the browser(s) configured in
 * `playwright.config.*` or `MOL_E2E_BROWSER`, installs a missing browser quietly when permitted
 * (`autoInstall !== false`), and fails immediately with a concise bounded 1-line actionable
 * diagnostic and exact bounded remediation command when the browser or Linux shared libraries
 * are unavailable (never running `sudo` or `install-deps` automatically).
 */
export async function preflightPlaywrightReadiness(
  root: string,
  step: Pick<ScriptCheckStep, 'dir' | 'extraEnv'> & Partial<Pick<ScriptCheckStep, 'command'>>,
  signal: AbortSignal,
  note: (text: string) => void = () => {},
  options?: {
    sandboxMarkerPath?: string
    autoInstall?: boolean
    installDeps?: boolean
    requirePlaywrightCheck?: boolean
    uid?: number | null
    platform?: NodeJS.Platform
    standaloneDeps?: Partial<BrowserReadinessDeps>
    probeStandalone?: (
      browser: string,
      stepDir: string,
    ) => Promise<PlaywrightReadinessProbeResult | null>
  },
): Promise<null | PlaywrightPreflightResult> {
  const abortedResult = (): Extract<PlaywrightPreflightResult, { ok: false }> => {
    const msg = clip(abortReasonMessage(signal))
    return {
      ok: false,
      aborted: true,
      reason: 'aborted',
      requiresPrivilegedInstall: false,
      diagnostic: msg,
      detail: msg,
    }
  }
  const failureFromProbe = (
    probe: PlaywrightReadinessProbeResult,
    meta?: { playwrightVersion?: string; revision?: string },
  ): Extract<PlaywrightPreflightResult, { ok: false }> => {
    const classified = classifyPlaywrightReadinessFailure(probe)
    return {
      ok: false,
      reason: classified.reason,
      browser: classified.browser,
      ...(meta?.playwrightVersion ? { playwrightVersion: meta.playwrightVersion } : {}),
      ...(meta?.revision ? { revision: meta.revision } : {}),
      ...(classified.missingLibs.length > 0 ? { missingLibs: classified.missingLibs } : {}),
      ...(classified.fixCommand ? { fixCommand: classified.fixCommand } : {}),
      requiresPrivilegedInstall: classified.requiresPrivilegedInstall,
      diagnostic: classified.diagnostic,
      detail: boundPreflightErrorDetail(classified.diagnostic, probe.error),
    }
  }
  if (signal.aborted) return abortedResult()
  const env = { ...process.env, ...step.extraEnv, ...(options?.standaloneDeps?.env ?? {}) }
  const effectivePlatform =
    options?.platform ?? options?.standaloneDeps?.platform ?? process.platform
  const effectiveUid =
    options?.uid !== undefined
      ? options.uid
      : options?.standaloneDeps?.uid !== undefined
        ? options.standaloneDeps.uid
        : (process.getuid?.() ?? null)
  const allowInstallDeps = options?.installDeps === true || env.MOL_E2E_INSTALL_DEPS === '1'
  if (
    env.MOL_E2E_SKIP_BROWSER_PREFLIGHT === '1' ||
    env.PW_TEST_CONNECT_WS_ENDPOINT ||
    env.SELENIUM_REMOTE_URL ||
    resolveEffectiveE2EProvider(env, options?.sandboxMarkerPath) !== 'playwright' ||
    (!env.MOL_E2E_PROVIDER?.trim() && declaresPreviewOnlyProject(root, step.dir))
  ) {
    return null
  }
  const entry = resolvePlaywrightBondEntry(root, step.dir)
  let mod: PlaywrightReadinessModule | null = null
  if (entry) {
    try {
      mod = (await import(pathToFileURL(entry).href)) as PlaywrightReadinessModule
    } catch (_error) {
      mod = null
    }
    if (signal.aborted) return abortedResult()
    if (mod && typeof mod.checkBrowserReady !== 'function') mod = null
  }

  const standaloneProbeFn =
    options?.probeStandalone ??
    ((browserName: string, stepDir: string) =>
      probeStandalonePlaywrightBrowser(root, stepDir, browserName, signal))
  const resolvedStandalone = !mod
    ? resolveProjectPlaywrightInstallation(
        root,
        step.dir,
        env.MOL_E2E_BROWSER?.trim() || 'chromium',
        env,
      )
    : null
  const canUseStandalone =
    !mod &&
    (Boolean(options?.probeStandalone) ||
      hasAnyPlaywrightDependency(root, step.dir) ||
      Boolean(resolvedStandalone))
  if (!mod && !canUseStandalone) return null

  const explicitBrowser = env.MOL_E2E_BROWSER?.trim()
  const cliOptions = extractPlaywrightCliOptions(step.command, step.dir)
  const detectOptions =
    cliOptions.projects.length > 0 ||
    cliOptions.noDeps ||
    cliOptions.configFile ||
    cliOptions.browser
      ? {
          ...(cliOptions.projects.length > 0 ? { projects: cliOptions.projects } : {}),
          ...(cliOptions.noDeps ? { noDeps: true } : {}),
          ...(cliOptions.configFile ? { configFile: cliOptions.configFile } : {}),
          ...(cliOptions.browser ? { browser: cliOptions.browser } : {}),
        }
      : undefined
  const configuredBrowsers = explicitBrowser
    ? [explicitBrowser]
    : detectConfiguredPlaywrightBrowsers(step.dir, root, detectOptions)
  const targets: Array<string | undefined> =
    configuredBrowsers.length > 0 ? configuredBrowsers : [undefined]

  const checkBrowserReady =
    mod && typeof mod.checkBrowserReady === 'function' ? mod.checkBrowserReady : null
  if (!mod || !checkBrowserReady) {
    if (!options?.probeStandalone && (options?.requirePlaywrightCheck || allowInstallDeps)) {
      const readyBrowsers: string[] = []
      const installedBrowsers: string[] = []
      let anyInstalledDeps = false
      const summaries: string[] = []
      const logs: string[] = []
      let lastVersion: string | undefined
      let lastRevision: string | undefined
      for (const browser of targets) {
        if (signal.aborted) return abortedResult()
        const targetName = browser ?? 'chromium'
        const standaloneRes = await runStandalonePlaywrightPreflight(root, step.dir, {
          browser: targetName,
          autoInstall: options?.autoInstall,
          installDeps: allowInstallDeps,
          signal,
          note,
          deps: {
            ...options?.standaloneDeps,
            platform: effectivePlatform,
            uid: effectiveUid,
            env,
          },
        })
        if (signal.aborted) return abortedResult()
        if (standaloneRes.reason === 'not-installed') return null
        if (standaloneRes.capturedLog) logs.push(standaloneRes.capturedLog)
        if (standaloneRes.playwrightVersion) lastVersion = standaloneRes.playwrightVersion
        if (standaloneRes.revision) lastRevision = standaloneRes.revision
        if (!standaloneRes.ready) {
          return {
            ok: false,
            reason:
              standaloneRes.reason === 'missing-libs'
                ? 'missing-libs'
                : standaloneRes.reason === 'missing-binary'
                  ? 'missing-binary'
                  : 'launch-failed',
            browser: standaloneRes.browser,
            ...(standaloneRes.playwrightVersion
              ? { playwrightVersion: standaloneRes.playwrightVersion }
              : {}),
            ...(standaloneRes.revision ? { revision: standaloneRes.revision } : {}),
            ...(standaloneRes.missingLibs?.length
              ? { missingLibs: standaloneRes.missingLibs }
              : {}),
            ...(standaloneRes.fixCommand ? { fixCommand: standaloneRes.fixCommand } : {}),
            requiresPrivilegedInstall: standaloneRes.requiresPrivilegedInstall,
            diagnostic: clip(standaloneRes.summary),
            detail: boundPreflightErrorDetail(
              clip(standaloneRes.summary),
              standaloneRes.capturedLog || standaloneRes.summary,
            ),
          }
        }
        readyBrowsers.push(standaloneRes.browser)
        if (standaloneRes.installed) installedBrowsers.push(standaloneRes.browser)
        if (standaloneRes.installedDeps) anyInstalledDeps = true
        summaries.push(standaloneRes.summary)
      }
      return {
        ok: true,
        installed: installedBrowsers.length > 0,
        ...(anyInstalledDeps ? { installedDeps: true } : {}),
        browser: (installedBrowsers.length > 0 ? installedBrowsers : readyBrowsers).join(', '),
        ...(lastVersion ? { playwrightVersion: lastVersion } : {}),
        ...(lastRevision ? { revision: lastRevision } : {}),
        ...(summaries.length > 0 ? { summary: summaries.join(' ') } : {}),
        ...(logs.length > 0 ? { capturedLog: logs.join('\n\n') } : {}),
      }
    }

    const standaloneReady: string[] = []
    let hadInconclusive = false
    for (const browser of targets) {
      if (signal.aborted) return abortedResult()
      const targetName = browser ?? 'chromium'
      const probe = await standaloneProbeFn(targetName, step.dir)
      if (signal.aborted) return abortedResult()
      if (!probe) {
        hadInconclusive = true
        continue
      }
      if (probe.ready) {
        standaloneReady.push(probe.browser)
        continue
      }
      const classified = classifyPlaywrightReadinessFailure(probe)
      if (classified.reason !== 'missing-libs') {
        hadInconclusive = true
        continue
      }
      return failureFromProbe(probe)
    }
    return standaloneReady.length > 0 && !hadInconclusive
      ? { ok: true, installed: false, browser: standaloneReady.join(', ') }
      : null
  }

  const readyBrowsers: string[] = []
  const installedBrowsers: string[] = []
  let anyInstalledDeps = false
  const summaries: string[] = []
  let lastVersion: string | undefined
  let lastRevision: string | undefined
  for (const browser of targets) {
    if (signal.aborted) return abortedResult()
    const targetName = browser ?? 'chromium'
    const projectInstall = resolveProjectPlaywrightInstallation(root, step.dir, targetName, env)
    const meta = projectInstall
      ? {
          playwrightVersion: projectInstall.playwrightVersion,
          revision: projectInstall.revision,
        }
      : undefined
    if (meta?.playwrightVersion) lastVersion = meta.playwrightVersion
    if (meta?.revision) lastRevision = meta.revision

    const probeOptions = { cwd: step.dir, ...(browser ? { browser } : {}) }
    let initial: PlaywrightReadinessProbeResult
    try {
      initial = await raceWithAbort(checkBrowserReady(probeOptions), signal)
    } catch (error) {
      if (signal.aborted) return abortedResult()
      const rawMsg = error instanceof Error ? error.message : String(error)
      const firstLine = cleanPreflightOutputLines(rawMsg)[0] ?? rawMsg
      const diagnostic = clip(`Playwright ${targetName} readiness probe failed: ${firstLine}`)
      const detail = boundPreflightErrorDetail(
        diagnostic,
        error instanceof Error && error.stack ? error.stack : rawMsg,
      )
      return {
        ok: false,
        reason: 'probe-error',
        browser: targetName,
        ...(meta?.playwrightVersion ? { playwrightVersion: meta.playwrightVersion } : {}),
        ...(meta?.revision ? { revision: meta.revision } : {}),
        requiresPrivilegedInstall: false,
        diagnostic,
        detail,
      }
    }
    if (signal.aborted) return abortedResult()
    if (initial.ready) {
      readyBrowsers.push(initial.browser)
      if (initial.summary) summaries.push(initial.summary)
      continue
    }

    let currentProbe = initial
    let currentClassified = classifyPlaywrightReadinessFailure(currentProbe)
    if (
      currentClassified.reason === 'missing-binary' &&
      options?.autoInstall !== false &&
      typeof mod.ensureBrowserReady === 'function' &&
      env.MOL_E2E_SKIP_BROWSER_INSTALL !== '1'
    ) {
      if (signal.aborted) return abortedResult()
      note(`Playwright ${currentProbe.browser} is not installed: installing before running e2e`)
      if (signal.aborted) return abortedResult()
      let ensured: PlaywrightReadinessProbeResult
      try {
        ensured = await raceWithAbort(
          mod.ensureBrowserReady({ ...probeOptions, installDeps: false }),
          signal,
        )
      } catch (error) {
        if (signal.aborted) return abortedResult()
        const rawMsg = error instanceof Error ? error.message : String(error)
        const firstLine = cleanPreflightOutputLines(rawMsg)[0] ?? rawMsg
        const diagnostic = clip(`Playwright ${currentProbe.browser} install failed: ${firstLine}`)
        const detail = boundPreflightErrorDetail(
          diagnostic,
          error instanceof Error && error.stack ? error.stack : rawMsg,
        )
        return {
          ok: false,
          reason: 'probe-error',
          browser: currentProbe.browser,
          ...(meta?.playwrightVersion ? { playwrightVersion: meta.playwrightVersion } : {}),
          ...(meta?.revision ? { revision: meta.revision } : {}),
          requiresPrivilegedInstall: false,
          diagnostic,
          detail,
        }
      }
      if (signal.aborted) return abortedResult()
      if (ensured.ready) {
        readyBrowsers.push(ensured.browser)
        if (ensured.installed) installedBrowsers.push(ensured.browser)
        if (ensured.summary) summaries.push(ensured.summary)
        continue
      }
      currentProbe = ensured
      currentClassified = classifyPlaywrightReadinessFailure(currentProbe)
    }

    // Permit quiet OS-dependency remediation ONLY when explicitly authorized AND running with
    // adequate privileges (root uid === 0 on POSIX). NEVER silently invoke `sudo`.
    if (
      currentClassified.reason === 'missing-libs' &&
      allowInstallDeps &&
      typeof mod.ensureBrowserReady === 'function'
    ) {
      const isNonRootPosix = effectivePlatform !== 'win32' && effectiveUid !== 0
      if (isNonRootPosix) {
        const libsText =
          currentClassified.missingLibs.length > 0
            ? ` (${currentClassified.missingLibs.slice(0, 4).join(', ')})`
            : ''
        const fixCmd =
          currentClassified.fixCommand ??
          formatBoundedInstallDepsCommand(
            `npx playwright install-deps ${currentClassified.browser}`,
          )
        const diagnostic = clip(
          `Playwright ${currentClassified.browser} requires root privileges to install missing Linux shared libraries${libsText}; refusing to run sudo automatically. Run \`${fixCmd}\` and re-run.`,
        )
        return {
          ok: false,
          reason: 'missing-libs',
          browser: currentClassified.browser,
          ...(meta?.playwrightVersion ? { playwrightVersion: meta.playwrightVersion } : {}),
          ...(meta?.revision ? { revision: meta.revision } : {}),
          ...(currentClassified.missingLibs.length > 0
            ? { missingLibs: currentClassified.missingLibs }
            : {}),
          fixCommand: fixCmd,
          requiresPrivilegedInstall: true,
          diagnostic,
          detail: boundPreflightErrorDetail(diagnostic, currentProbe.error),
        }
      }

      note(
        `Playwright ${currentClassified.browser} is missing Linux shared libraries: installing OS dependencies quietly`,
      )
      let depsEnsured: PlaywrightReadinessProbeResult
      try {
        depsEnsured = await raceWithAbort(
          mod.ensureBrowserReady({ ...probeOptions, installDeps: true }),
          signal,
        )
      } catch (error) {
        if (signal.aborted) return abortedResult()
        const rawMsg = error instanceof Error ? error.message : String(error)
        const firstLine = cleanPreflightOutputLines(rawMsg)[0] ?? rawMsg
        const diagnostic = clip(
          `Playwright ${currentClassified.browser} host dependency install failed: ${firstLine}`,
        )
        return {
          ok: false,
          reason: 'missing-libs',
          browser: currentClassified.browser,
          ...(meta?.playwrightVersion ? { playwrightVersion: meta.playwrightVersion } : {}),
          ...(meta?.revision ? { revision: meta.revision } : {}),
          ...(currentClassified.missingLibs.length > 0
            ? { missingLibs: currentClassified.missingLibs }
            : {}),
          ...(currentClassified.fixCommand ? { fixCommand: currentClassified.fixCommand } : {}),
          requiresPrivilegedInstall: true,
          diagnostic,
          detail: boundPreflightErrorDetail(
            diagnostic,
            error instanceof Error && error.stack ? error.stack : rawMsg,
          ),
        }
      }
      if (signal.aborted) return abortedResult()
      if (depsEnsured.ready) {
        // Re-probe actual executable launch to verify remediation took effect.
        let verified: PlaywrightReadinessProbeResult
        try {
          verified = await raceWithAbort(checkBrowserReady(probeOptions), signal)
        } catch (error) {
          if (signal.aborted) return abortedResult()
          const rawMsg = error instanceof Error ? error.message : String(error)
          const firstLine = cleanPreflightOutputLines(rawMsg)[0] ?? rawMsg
          const diagnostic = clip(
            `Playwright ${depsEnsured.browser} launch re-probe failed after installing OS dependencies: ${firstLine}`,
          )
          return {
            ok: false,
            reason: 'launch-failed',
            browser: depsEnsured.browser,
            ...(meta?.playwrightVersion ? { playwrightVersion: meta.playwrightVersion } : {}),
            ...(meta?.revision ? { revision: meta.revision } : {}),
            ...(currentClassified.fixCommand ? { fixCommand: currentClassified.fixCommand } : {}),
            requiresPrivilegedInstall: false,
            diagnostic,
            detail: boundPreflightErrorDetail(
              diagnostic,
              error instanceof Error && error.stack ? error.stack : rawMsg,
            ),
          }
        }
        if (signal.aborted) return abortedResult()
        if (verified.ready) {
          readyBrowsers.push(verified.browser)
          installedBrowsers.push(verified.browser)
          anyInstalledDeps = true
          summaries.push(
            verified.summary ||
              depsEnsured.summary ||
              `Playwright ${verified.browser} host dependencies installed and browser launch verified.`,
          )
          continue
        }
        return failureFromProbe(verified, meta)
      }
      return failureFromProbe(depsEnsured, meta)
    }

    return failureFromProbe(currentProbe, meta)
  }

  return {
    ok: true,
    installed: installedBrowsers.length > 0,
    browser: (installedBrowsers.length > 0 ? installedBrowsers : readyBrowsers).join(', '),
    ...(options?.requirePlaywrightCheck
      ? {
          ...(anyInstalledDeps ? { installedDeps: true } : {}),
          ...(lastVersion ? { playwrightVersion: lastVersion } : {}),
          ...(lastRevision ? { revision: lastRevision } : {}),
          ...(summaries.length > 0 ? { summary: summaries.join(' ') } : {}),
        }
      : {}),
  }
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
 * vitest, Playwright (whichever appear, whatever the step kind, since a build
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
  const push = (e: string, cap = MAX_ERROR_LINE_CHARS): void => {
    const c = clip(e, cap)
    if (c && !seen.has(c)) {
      seen.add(c)
      found.push(c)
    }
  }
  const setupFailure = kind === 'e2e' && failed ? browserSetupFailure(rawLog) : undefined
  if (setupFailure) push(setupFailure)
  const playwrightLaunchDiag =
    (kind === 'e2e' || kind === 'serve' || kind === 'unit') && failed
      ? diagnosePlaywrightLaunchFailure(rawLog, { stepKind: kind })
      : null
  if (playwrightLaunchDiag) {
    push(playwrightLaunchDiag.diagnostic)
  }
  const isDuplicatePlaywrightLaunchError = (errorText: string | null | undefined): boolean => {
    if (!playwrightLaunchDiag || !errorText) return false
    const nonBrowserSubject =
      /(?:^|[\s/\\])([a-z0-9._+-]+)\s*:\s*(?:error while loading shared libraries|cannot open shared object file)/i.exec(
        errorText,
      )
    const isNonBrowserLoaderError =
      Boolean(nonBrowserSubject) &&
      !/[\\/]ms-playwright[\\/]/i.test(errorText) &&
      !/^(?:chrome-headless-shell|chrome|chromium(?:[-_]headless[-_]shell)?|headless_shell|firefox|webkit|minibrowser|wpewebprocess|webkitwebprocess)$/i.test(
        nonBrowserSubject![1]!,
      )
    if (isNonBrowserLoaderError) return false
    if (
      /browserType\.launch|Executable doesn't exist|Host system is missing dependencies to run browsers|chrome-headless-shell|[\\/]ms-playwright[\\/]|\bFailed to launch\b[^\r\n]*(?:the\s+)?(?:browser|chromium|chrome(?:-headless-shell)?|firefox|webkit|ms-playwright|headless[_-]shell)/i.test(
        errorText,
      )
    ) {
      return true
    }
    if (
      playwrightLaunchDiag.missingLibs &&
      playwrightLaunchDiag.missingLibs.some((lib) => errorText.includes(lib))
    ) {
      return true
    }
    return false
  }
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
      const message = `${displayPath(header, root, dir)}:${m[1]}: ${m[2]}`
      push(
        m[3] ? `${message} (${m[3]})` : message,
        m[3] ? MAX_LINT_RULE_ERROR_LINE_CHARS : MAX_ERROR_LINE_CHARS,
      )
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
      let blockEnd = Math.min(lines.length, i + 65)
      for (let j = i + 1; j < blockEnd; j++) {
        if (PLAYWRIGHT_FAIL.test(lines[j]) || PLAYWRIGHT_TALLY_LINE.test(lines[j])) {
          blockEnd = j
          break
        }
      }
      const blockLines = lines.slice(i + 1, blockEnd)
      const primaryError = blockLines.map((l) => ERROR_LINE.exec(l)?.[1]).find(Boolean) ?? null
      if (isDuplicatePlaywrightLaunchError(primaryError)) {
        i = blockEnd - 1
        continue
      }
      if (setupFailure && primaryError?.includes(setupFailure)) {
        i = blockEnd - 1
        continue
      }
      const specFile = displayPath(m[1], root, dir)
      let specLine = m[2]
      let locator: string | null = null
      let expected: string | null = null
      let received: string | null = null
      let detailError: string | null = null
      const strictCandidates: string[] = []
      const browserErrors: string[] = []
      const isStrictMode = blockLines.some((l) =>
        /strict mode violation|resolved to \d+ elements/i.test(l),
      )
      let seenPrimary = false
      for (const bl of blockLines) {
        const trimmed = bl.trim()
        if (!trimmed) continue
        const errMatch = ERROR_LINE.exec(bl)
        if (errMatch) {
          if (!seenPrimary && errMatch[1] === primaryError) {
            seenPrimary = true
          } else if (
            !detailError &&
            errMatch[1] !== primaryError &&
            !PLAYWRIGHT_EXPECTED_LINE.test(bl) &&
            !isDuplicatePlaywrightLaunchError(errMatch[1])
          ) {
            detailError = errMatch[1]
          }
        }
        if (!locator) {
          const lm = PLAYWRIGHT_LOCATOR_LINE.exec(bl)
          if (lm) locator = lm[1].trim()
        }
        if (!expected) {
          const em = PLAYWRIGHT_EXPECTED_LINE.exec(bl)
          if (em) expected = em[1].trim()
        }
        if (!received) {
          const rm = PLAYWRIGHT_RECEIVED_LINE.exec(bl)
          if (rm) received = rm[1].trim()
        }
        if (isStrictMode && strictCandidates.length < 3 && !PLAYWRIGHT_FAIL.test(bl)) {
          const sc = PLAYWRIGHT_STRICT_CANDIDATE.exec(bl)
          if (sc) strictCandidates.push(sc[1].trim())
        }
        if (
          browserErrors.length < 2 &&
          PLAYWRIGHT_BROWSER_ERROR.test(trimmed) &&
          trimmed !== primaryError &&
          !browserErrors.includes(trimmed)
        ) {
          browserErrors.push(trimmed)
        }
        if (specLine === m[2]) {
          const frame = PLAYWRIGHT_SPEC_STACK_FRAME.exec(bl)
          if (frame && displayPath(frame[1], root, dir) === specFile) {
            specLine = frame[2]
          }
        }
      }
      const loc = `${specFile}:${specLine}`
      push(`${loc} › ${m[3]}${primaryError ? `: ${primaryError}` : ''}`)
      const assertionParts = [
        locator ? `Locator: ${locator}` : null,
        expected,
        received,
        detailError,
      ].filter((part): part is string => Boolean(part))
      if (assertionParts.length > 0) {
        push(`${loc}: ${assertionParts.join(' | ')}`, MAX_LINT_RULE_ERROR_LINE_CHARS)
      }
      if (strictCandidates.length > 0) {
        push(
          `${loc}: strict mode candidates: ${strictCandidates.join('; ')}`,
          MAX_LINT_RULE_ERROR_LINE_CHARS,
        )
      }
      for (const bErr of browserErrors) {
        push(`${loc}: browser: ${bErr}`)
      }
      i = blockEnd - 1
      continue
    }
    m = VITEST_FAIL.exec(line)
    if (m) {
      const name = m[2] ? `${m[1]} > ${m[2]}` : m[1]
      // vitest prints each failure twice (as it runs, then in the summary);
      // the summary copy has the error under it, so keep the one that does.
      const error = nextError(i + 1)
      if (isDuplicatePlaywrightLaunchError(error)) continue
      if (!error && failedTests.has(name)) continue
      if (!error) {
        if (playwrightLaunchDiag) {
          const blockSlice = lines.slice(i + 1, Math.min(lines.length, i + 12)).join('\n')
          if (isDuplicatePlaywrightLaunchError(blockSlice)) continue
        }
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

  // Surface top-level browser console / hydration errors emitted during a failed E2E run
  // even when printed outside a test failure block (for example in pageerror/console listeners).
  if (kind === 'e2e' && failed && !playwrightLaunchDiag) {
    let addedBrowserErrors = 0
    for (const rawLine of lines) {
      if (addedBrowserErrors >= 2) break
      const trimmed = rawLine.trim()
      if (!trimmed || !PLAYWRIGHT_BROWSER_ERROR.test(trimmed)) continue
      if (found.some((existing) => existing.includes(trimmed))) continue
      push(`Browser error: ${trimmed}`)
      addedBrowserErrors += 1
    }
  }

  let summary: string | undefined
  if (kind === 'unit') {
    summary = lines
      .map((l) => l.trim())
      .find((l) => /^Tests\s+.*\(\d+\)$/.test(l))
      ?.replace(/\s+/g, ' ')
  } else if (kind === 'lint') {
    // ESLint's own tally: warnings do not fail the step, but they are worth a count.
    summary = lines.map((l) => /^\s*✖\s+(\d+ problems? \(.+\))/.exec(l)?.[1]).find(Boolean)
  } else if (kind === 'e2e') {
    const tally = lines
      .map((l) => /^\s*(\d+) (failed|passed|flaky|skipped|did not run|interrupted)\b/.exec(l))
      .filter((x): x is RegExpExecArray => Boolean(x))
      .map((x) => `${x[1]} ${x[2]}`)
    if (tally.length) summary = [...new Set(tally)].join(', ')
  }

  if (failed && found.length === 0) {
    // A thrown error (a config, a global setup, a script): its message and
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
 * @returns One line, e.g. `dist/: 23 files: index.html, about/index.html, ... (+8 more)`.
 */
export function formatManifest(manifest: { dir: string; count: number; paths: string[] }): string {
  if (manifest.count === 0) return `${manifest.dir}/: EMPTY (the build wrote no files)`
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
  return `${manifest.dir}/: ${manifest.count} file${manifest.count === 1 ? '' : 's'}: ${parts.join('; ')}`
}

/**
 * Unique failed (or early-quality-deferred) step kinds in canonical order for targeted reruns
 * after fixing errors. Never silently drops a requested step that was deferred.
 */
export function recommendedRerunSteps(results: readonly CheckStepResult[]): CheckStepKind[] {
  const affected = new Set<CheckStepKind>()
  for (const r of results) {
    if (
      r.status === 'failed' ||
      r.status === 'timeout' ||
      r.status === 'error' ||
      (r.status === 'skipped' && typeof r.reason === 'string' && r.reason.startsWith('deferred:'))
    ) {
      affected.add(r.kind)
    }
  }
  return CHECK_STEP_KINDS.filter((kind) => affected.has(kind))
}

/**
 * Format a compact, targeted rerun recommendation derived strictly from the failed steps
 * so callers do not re-run passing steps unnecessarily, along with concise proof of what
 * already passed. Returns null when every step passed.
 */
export function formatRerunRecommendation(results: readonly CheckStepResult[]): string | null {
  const failedSteps = recommendedRerunSteps(results)
  if (failedSteps.length === 0) return null
  const csv = failedSteps.join(',')
  const fixFlag = failedSteps.includes('lint') ? ' --fix' : ''
  const mcpArgs = failedSteps.includes('lint') ? `steps: "${csv}", fix: true` : `steps: "${csv}"`
  const passedNames = results.filter((r) => r.status === 'passed').map((r) => r.name)
  const invalidated = results
    .filter((r) => r.status !== 'skipped' && Boolean(r.rerunReason))
    .map((r) => `${r.name} (${r.rerunReason})`)
  const invalidatedClause =
    invalidated.length > 0
      ? ` Invalidated: ${invalidated.slice(0, 4).join(', ')}${invalidated.length > 4 ? `, +${invalidated.length - 4} more` : ''}.`
      : ''
  const ranKinds = new Set(results.filter((r) => r.status !== 'skipped').map((r) => r.kind))
  if (ranKinds.size > failedSteps.length && passedNames.length > 0) {
    const shown = passedNames.slice(0, 5).join(', ')
    const extra = passedNames.length > 5 ? `, +${passedNames.length - 5} more` : ''
    return `Rerun only failed steps: ${CLI_COMMAND} check --steps ${csv}${fixFlag} (${mcpArgs}). Passed (reused if unchanged): ${shown}${extra}.${invalidatedClause} Finish with full verification once fixed (unchanged steps reuse automatically).`
  }
  return `Rerun after fixing: ${CLI_COMMAND} check --steps ${csv}${fixFlag} (${mcpArgs}).${invalidatedClause}`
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
  const reusedCount = results.filter((r) => r.status === 'passed' && r.reused === true).length
  const rerunCount = results.filter((r) => r.status !== 'skipped' && Boolean(r.rerunReason)).length
  const reuseSummary =
    reusedCount > 0 || rerunCount > 0
      ? ` (${[
          reusedCount > 0 ? `${reusedCount} reused` : null,
          rerunCount > 0 ? `${rerunCount} re-ran` : null,
        ]
          .filter(Boolean)
          .join(', ')})`
      : ''
  const parts = [
    count('failed') && `${count('failed')} failed`,
    count('timeout') && `${count('timeout')} timed out`,
    count('error') && `${count('error')} could not run`,
    count('passed') && `${count('passed')} passed${reuseSummary}`,
    count('skipped') && `${count('skipped')} skipped`,
  ].filter(Boolean)
  const out = [
    `check: ${bad ? 'FAILED' : 'PASSED'}: ${parts.join(', ') || 'nothing to run'} (${secs(totalMs)})`,
  ]
  for (const r of sorted) {
    if (r.status === 'skipped') {
      out.push(`SKIP ${r.name}: ${r.reason ?? 'not run'}`)
      continue
    }
    const tag = { passed: 'PASS', failed: 'FAIL', timeout: 'TIMEOUT', error: 'ERROR' }[r.status]
    const grouped =
      r.status !== 'passed'
        ? groupErrorsByRule(r.errors, { staticDiagnostics: r.staticDiagnostics })
        : null
    const renderedErrors = grouped ? grouped.lines : r.errors
    const coveredCount =
      r.status !== 'passed'
        ? Math.min(
            r.errorTotal,
            Math.max(r.displayedErrorCount ?? 0, grouped?.coveredCount ?? r.errors.length),
          )
        : 0
    const detail = [
      r.reused ? `reused (${r.reuseReason ?? 'unchanged workspace inputs'})` : null,
      !r.reused && r.rerunReason ? `re-ran (${r.rerunReason})` : null,
      r.summary,
      r.status === 'failed' && r.errorTotal > 0
        ? `${r.errorTotal} error${r.errorTotal === 1 ? '' : 's'}${r.errorTotal > coveredCount ? ` (first ${coveredCount})` : ''}`
        : null,
      r.manifest,
    ].filter(Boolean)
    out.push(
      `${tag} ${r.name} ${secs(r.durationMs)}${detail.length ? `: ${detail.join('; ')}` : ''}`,
    )
    for (const warning of r.buildWarnings ?? []) out.push(`  ${warning}`)
    if (r.status !== 'passed') {
      for (const e of renderedErrors) out.push(`  ${e}`)
      // Show the log path ONLY when the list above is not all of it: a pointer under a step
      // whose every error is already printed sends the reader after a file that
      // repeats them (X0 flash-m99 read the log for the five lines it had just
      // been given, twice over: `read_file` refused the path, then a `cat`).
      const omitted = Math.max(0, r.errorTotal - coveredCount)
      if (omitted > 0) out.push(`  ${omitted} more in the full log: ${r.logPath}`)
      else if (renderedErrors.length === 0 || r.kind === 'serve')
        out.push(`  full log: ${r.logPath}`)
    }
  }
  const rerunHint = formatRerunRecommendation(results)
  if (rerunHint) out.push(rerunHint)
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
/** Shared per-check-invocation browser readiness probe entry for coalescing preflight + e2e. */
interface CoalescedBrowserPreflightEntry {
  dir: string
  provider: string
  skipPreflight: boolean
  remote: boolean
  installDeps: boolean
  browsers: readonly string[]
  promise: Promise<PlaywrightPreflightResult | null>
}

export type BrowserPreflightRunner = typeof preflightPlaywrightReadiness

function resolveCoalescedPreflightScope(
  root: string,
  step: Pick<ScriptCheckStep, 'dir'> & {
    extraEnv?: Record<string, string>
    command?: string
    fix?: true
  },
  sandboxMarkerPath?: string,
): Omit<CoalescedBrowserPreflightEntry, 'promise'> {
  const env = { ...process.env, ...step.extraEnv }
  const provider = resolveEffectiveE2EProvider(env, sandboxMarkerPath)
  const skipPreflight = env.MOL_E2E_SKIP_BROWSER_PREFLIGHT === '1'
  const remote = Boolean(env.PW_TEST_CONNECT_WS_ENDPOINT || env.SELENIUM_REMOTE_URL)
  const installDeps = step.fix === true || env.MOL_E2E_INSTALL_DEPS === '1'
  const explicitBrowser = env.MOL_E2E_BROWSER?.trim()
  const cliOptions = step.command ? extractPlaywrightCliOptions(step.command, step.dir) : undefined
  const detectOptions =
    cliOptions &&
    (cliOptions.projects.length > 0 ||
      cliOptions.noDeps ||
      cliOptions.configFile ||
      cliOptions.browser)
      ? {
          ...(cliOptions.projects.length > 0 ? { projects: cliOptions.projects } : {}),
          ...(cliOptions.noDeps ? { noDeps: true } : {}),
          ...(cliOptions.configFile ? { configFile: cliOptions.configFile } : {}),
          ...(cliOptions.browser ? { browser: cliOptions.browser } : {}),
        }
      : undefined
  const configured = explicitBrowser
    ? [explicitBrowser]
    : detectConfiguredPlaywrightBrowsers(step.dir, root, detectOptions)
  return {
    dir: resolve(step.dir),
    provider,
    skipPreflight,
    remote,
    installDeps,
    browsers: configured.length > 0 ? configured : ['chromium'],
  }
}

async function coalesceBrowserPreflight(
  cache: CoalescedBrowserPreflightEntry[] | undefined,
  runner: BrowserPreflightRunner,
  root: string,
  step: Pick<ScriptCheckStep, 'dir'> & {
    extraEnv?: Record<string, string>
    command?: string
    fix?: true
  },
  signal: AbortSignal,
  note: (text: string) => void,
  options: Parameters<BrowserPreflightRunner>[4],
): Promise<PlaywrightPreflightResult | null> {
  if (!cache) return runner(root, step, signal, note, options)
  const scope = resolveCoalescedPreflightScope(root, step, options?.sandboxMarkerPath)
  const existing = cache.find(
    (entry) =>
      entry.dir === scope.dir &&
      entry.provider === scope.provider &&
      entry.skipPreflight === scope.skipPreflight &&
      entry.remote === scope.remote &&
      (entry.installDeps || !scope.installDeps) &&
      scope.browsers.every((browser) => entry.browsers.includes(browser)),
  )
  if (existing) {
    return existing.promise
  }
  const promise = runner(root, step, signal, note, options)
  const entry: CoalescedBrowserPreflightEntry = { ...scope, promise }
  cache.push(entry)
  const result = await promise
  if (result && !result.ok && result.aborted) {
    const idx = cache.indexOf(entry)
    if (idx !== -1) cache.splice(idx, 1)
  }
  return result
}

async function runPreflightBrowserStep(
  root: string,
  step: PreflightBrowserCheckStep,
  signal: AbortSignal,
  note: (text: string) => void,
  sandboxMarkerPath?: string,
  browserPreflightCache?: CoalescedBrowserPreflightEntry[],
  browserPreflightRunner: BrowserPreflightRunner = preflightPlaywrightReadiness,
): Promise<CheckStepResult> {
  const started = Date.now()
  const preflight = await coalesceBrowserPreflight(
    browserPreflightCache,
    browserPreflightRunner,
    root,
    { dir: step.dir, ...(step.fix ? { fix: true as const } : {}) },
    signal,
    note,
    {
      sandboxMarkerPath,
      autoInstall: true,
      installDeps: step.fix === true,
      requirePlaywrightCheck: true,
    },
  )
  const durationMs = Date.now() - started
  if (!preflight) {
    const provider = resolveEffectiveE2EProvider(process.env, sandboxMarkerPath)
    let reason: string
    let fixCommand: string | undefined
    if (process.env.MOL_E2E_SKIP_BROWSER_PREFLIGHT === '1') {
      reason = 'browser preflight skipped (MOL_E2E_SKIP_BROWSER_PREFLIGHT=1)'
    } else if (process.env.PW_TEST_CONNECT_WS_ENDPOINT || process.env.SELENIUM_REMOTE_URL) {
      reason = 'remote browser endpoint configured (local browser preflight skipped)'
    } else if (provider !== 'playwright') {
      reason = `e2e provider is "${provider}" (not playwright)`
    } else if (
      !process.env.MOL_E2E_PROVIDER?.trim() &&
      declaresPreviewOnlyProject(root, step.dir)
    ) {
      reason = 'preview-only E2E project (local browser preflight skipped)'
    } else {
      const setup = projectPinnedPlaywrightSetupGuidance(root, step.dir)
      reason = setup.summary
      fixCommand = setup.fixCommand
    }
    return {
      kind: 'preflight-browser',
      name: step.name,
      status: 'skipped',
      durationMs,
      errors: [],
      errorTotal: 0,
      reason,
      ...(fixCommand ? { fixCommand } : {}),
      logPath: step.logPath,
    }
  }
  if (!preflight.ok) {
    writeLogs(step, `${preflight.detail}\n`)
    return {
      kind: 'preflight-browser',
      name: step.name,
      status: preflight.aborted || signal.aborted ? 'timeout' : 'failed',
      durationMs,
      errors: [clip(preflight.diagnostic)],
      errorTotal: 1,
      logPath: step.logPath,
    }
  }
  const versionInfo = [
    preflight.playwrightVersion ? `playwright ${preflight.playwrightVersion}` : null,
    preflight.revision ? `rev ${preflight.revision}` : null,
  ]
    .filter(Boolean)
    .join(', ')
  const summary =
    preflight.summary ??
    `Playwright ${preflight.browser}${versionInfo ? ` (${versionInfo})` : ''} is ready.`
  if (preflight.capturedLog) {
    writeLogs(step, `${summary}\n\n${preflight.capturedLog}\n`)
  }
  return {
    kind: 'preflight-browser',
    name: step.name,
    status: 'passed',
    durationMs,
    errors: [],
    errorTotal: 0,
    summary: clip(summary),
    logPath: step.logPath,
  }
}

async function runStep(
  root: string,
  step: PlannedCheckStep,
  signal: AbortSignal,
  note: (text: string) => void = () => {},
  sandboxMarkerPath?: string,
  precomputedQuality?: StaticQualityResult,
  browserPreflightCache?: CoalescedBrowserPreflightEntry[],
  browserPreflightRunner: BrowserPreflightRunner = preflightPlaywrightReadiness,
): Promise<CheckStepResult> {
  if (step.kind === 'serve') return runServeStep(root, step, signal)
  if (step.kind === 'preflight-browser') {
    return runPreflightBrowserStep(
      root,
      step,
      signal,
      note,
      sandboxMarkerPath,
      browserPreflightCache,
      browserPreflightRunner,
    )
  }
  if (step.kind !== 'e2e') return runStepOnce(root, step, signal, precomputedQuality)
  const started = Date.now()
  const remaining = (): number => Math.max(1_000, step.timeoutMs - (Date.now() - started))
  const preflight = await coalesceBrowserPreflight(
    browserPreflightCache,
    browserPreflightRunner,
    root,
    step,
    signal,
    note,
    {
      sandboxMarkerPath,
      installDeps: step.fix === true,
    },
  )
  if (preflight && !preflight.ok) {
    writeLogs(step, `${preflight.detail}\n`)
    return {
      kind: step.kind,
      name: step.name,
      status: preflight.aborted || signal.aborted ? 'timeout' : 'failed',
      durationMs: Date.now() - started,
      errors: [clip(preflight.diagnostic)],
      errorTotal: 1,
      logPath: step.logPath,
    }
  }
  // The first run's output is published only once it is known not to be a missing browser the
  // check is about to install: an agent reading the log, or Playwright's own words in it, beside
  // a pending check installed the browser itself and probed for it (harness eval `check`,
  // 2026-11-25 and 2026-11-26). Pass verified browser names so e2e/global-setup.ts avoids
  // duplicating the readiness probe within the same `mlcl check` invocation.
  const stepForCapture: PlannedCheckStep =
    preflight?.ok && preflight.browser
      ? {
          ...step,
          extraEnv: {
            ...step.extraEnv,
            MOL_E2E_BROWSER_VERIFIED: preflight.browser,
          },
        }
      : step
  const relay = suiteBrowserSetupProgress()
  const first = await runStepCapture(root, stepForCapture, signal, (line) => {
    const text = relay(line)
    if (!text) return
    appendLog(step, `${text}\n`)
    note(text)
  })
  const stepEnv = { ...process.env, ...step.extraEnv }
  const allowPlaywrightInstall =
    !signal.aborted &&
    stepEnv.MOL_E2E_SKIP_BROWSER_INSTALL !== '1' &&
    resolveEffectiveE2EProvider(stepEnv, sandboxMarkerPath) === 'playwright'
  const install =
    first.result.status === 'failed' && allowPlaywrightInstall
      ? await confirmedBrowserInstall(step, first.log, signal)
      : null
  if (!install) {
    writeLogs(step, first.log)
    if (preflight?.ok && preflight.installed) {
      const installedNote = `installed the Playwright browser first (${preflight.browser})`
      return {
        ...first.result,
        durationMs: Date.now() - started,
        summary: first.result.summary ? `${installedNote}, ${first.result.summary}` : installedNote,
      }
    }
    return first.result
  }
  const browsers = install.filter((a) => !a.startsWith('-')).join(', ')
  const command = `npx --no-install ${NPM_DIAGNOSTICS} playwright install ${install.join(' ')}`
  note(`has no Playwright browser: installing ${browsers}, then running it again`)
  if (signal.aborted) {
    const stopReason = abortReasonMessage(signal)
    const dir = relative(root, step.dir)
    const from = dir ? `from \`${dir}\`` : 'from the check root'
    writeLogs(step, first.log)
    return {
      ...first.result,
      status: 'timeout',
      durationMs: Date.now() - started,
      errors: [
        clip(`Playwright browser install stopped. Run \`${command}\` ${from}. ${stopReason}`),
        ...first.result.errors,
      ].slice(0, MAX_REPORTED_ERRORS),
      errorTotal: first.result.errorTotal + 1,
    }
  }
  const progress = playwrightInstallProgress()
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
  precomputedQuality?: StaticQualityResult,
): Promise<CheckStepResult> {
  const { result, log } = await runStepCapture(root, step, signal, undefined, precomputedQuality)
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
  precomputedQuality?: StaticQualityResult,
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
                ? `stopped after ${secs(step.timeoutMs)}: the output so far:`
                : clip(e.message),
          ],
          errorTotal: 1,
        },
      }
    }
  }
  const durationMs = Date.now() - started
  const log = `${stdout}${stderr}`
  const quality: StaticQualityResult =
    step.kind === 'lint'
      ? (precomputedQuality ?? runStaticQualityChecks(root, step.dir))
      : { errors: [] as string[], warnings: [] as string[] }
  const staticErrorDiagnostics =
    step.kind === 'lint' ? (quality.diagnostics?.filter((d) => d.severity === 'error') ?? []) : []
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
  const grouped = groupErrorsByRule(rawCombined, {
    root,
    dir: step.dir,
    includeExcerpt: step.kind === 'typecheck' || step.kind === 'lint' || step.kind === 'build',
    staticDiagnostics: staticErrorDiagnostics,
  })
  const errors = grouped.lines.slice(0, inlineCap)
  const total = extracted.total + quality.errors.length
  const displayedErrorCount = Math.min(
    total,
    grouped.groupCounts.slice(0, errors.length).reduce((sum, n) => sum + n, 0),
  )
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
  // structured Molecule diagnostics, not raw tool output: keep every warning and its full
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
    ...(failed && displayedErrorCount > errors.length ? { displayedErrorCount } : {}),
    ...((): { summary?: string } => {
      const files = lintFiles
        ? `${lintFiles} changed file${lintFiles === '1' ? '' : 's'}`
        : undefined
      const text = [files, summary].filter(Boolean).join(', ')
      return text ? { summary: text } : {}
    })(),
    ...(manifest ? { manifest: formatManifest(manifest) } : {}),
    ...(warnings.length ? { buildWarnings: warnings } : {}),
    ...(failed && staticErrorDiagnostics.length > 0
      ? { staticDiagnostics: staticErrorDiagnostics }
      : {}),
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
  const smokeNote = !error
    ? log
        .split(/\r?\n/)
        .map((line) => /^MLCL_SMOKE_NOTE:\s*(.+)$/.exec(line.trim())?.[1])
        .find(Boolean)
    : undefined
  return {
    kind: 'serve',
    name: step.name,
    status: error === CHECK_BUDGET_EXPIRED ? 'timeout' : error ? 'failed' : 'passed',
    durationMs: Date.now() - started,
    errors: error ? [clip(error.message), ...errors.slice(0, MAX_REPORTED_ERRORS - 1)] : [],
    errorTotal: error ? 1 + total : 0,
    ...(smokeNote ? { summary: clip(smokeNote) } : {}),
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
    step.kind !== 'serve' && step.kind !== 'preflight-browser' ? step.extraEnv : undefined,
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
    // Guarantee clean shutdown of any background dev/API/browser descendants spawned inside an E2E step.
    if (step.kind === 'e2e') {
      await stopCheckCommand(command).catch(() => undefined)
    }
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
  /** Run an isolated production smoke check after build on an ephemeral loopback port. */
  smoke?: unknown
  /** Disable input-fingerprinted reuse and force every requested step to run fresh. */
  noCache?: unknown
}

const VERDICT_CACHE_SCHEMA_VERSION = 5
const MAX_FP_FILES = 12_000
const MAX_FP_BYTES = 64 * 1024 * 1024
const MAX_TRACKED_PATH_DIGESTS = 2_000
const MAX_INVALIDATION_PATHS = 4
const MAX_LOCKFILE_HASH_BYTES = 5 * 1024 * 1024
const DEFAULT_BUILD_OUT_DIRS = ['dist', 'build', 'out', '.next', '.output'] as const
const IGNORED_INPUT_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'out',
  '.next',
  '.output',
  'test-results',
  'playwright-report',
  '.cache',
  'coverage',
  '.turbo',
  '.vite',
  '.mlcl-build',
  '.svelte-kit',
  '.nuxt',
  '.astro',
  'target',
  '__pycache__',
  '.venv',
  'venv',
])
const CONFIG_OR_MANIFEST_RE =
  /^(?:package\.json|package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|tsconfig[^/]*\.json|eslint\.config\.[^/]+|\.eslintrc[^/]*|prettier[^/]*|\.prettierrc[^/]*|vite\.config\.[^/]+|vitest\.config\.[^/]+|playwright\.config\.[^/]+|next\.config\.[^/]+|nuxt\.config\.[^/]+|astro\.config\.[^/]+|svelte\.config\.[^/]+|tailwind\.config\.[^/]+|postcss\.config\.[^/]+|\.env(?:\.[^/]+)?|Cargo\.(?:toml|lock)|go\.(?:mod|sum)|pyproject\.toml|uv\.lock|composer\.(?:json|lock)|Gemfile(?:\.lock)?|Package\.swift|pubspec\.yaml|build\.gradle(?:\.kts)?|settings\.gradle(?:\.kts)?|[^/]+\.(?:csproj|slnx))$/i
const TEST_FILE_PATH_RE =
  /(?:^|\/)(?:__tests__|tests?|e2e|test-utils)\/|\.(?:test|spec)\.[cm]?[jt]sx?$|_test\.go$|Test\.php$|_spec\.rb$/i
const DOC_FILE_PATH_RE = /\.mdx?$/i
const CONTENT_DIR_PATH_RE = /(?:^|\/)(?:posts|content)\//i
const CACHE_RELEVANT_ENV_KEYS = [
  'NODE_ENV',
  'CI',
  'PATH',
  'VITE_API_URL',
  'VITE_API_PROXY_TARGET',
  'VITE_PORT',
  'PORT',
  'APP_BASE',
  'MOL_E2E_PROVIDER',
  'MOL_E2E_BROWSER',
  'STRICT_CONTENT',
  'BASE_PATH',
  'SITE_URL',
  'MOUNT_BASE_PATH',
] as const

/** Content-hashed workspace input buckets for one discovered package directory. */
export interface PackageInputFingerprint {
  dir: string
  rel: string
  configAndScripts: string
  appSource: string
  testSource: string
  docs: string
  installedDeps: string
  /** Bounded per-file compact digests for package source files (project-relative POSIX paths). */
  sourceFiles?: Record<string, string>
  /** Bounded per-file compact digests for package configuration/manifest files (project-relative POSIX paths). */
  configFiles?: Record<string, string>
  /** True when a non-test source file in this package imports a test-classified path. */
  appImportsTests?: boolean
  /** True when this package declares UI framework / `@molecule/app-*` dependencies. */
  hasUiDeps?: boolean
}

/** Proven cross-package dependency closure for a workspace member directory. */
export interface PackageDependencyClosure {
  /** Sorted absolute directories of sibling packages this package transitively depends on. */
  siblings: string[]
  /** True when this package references non-member source files under the workspace root. */
  dependsOnRootSource: boolean
}

/** Snapshot of workspace input fingerprints across the root and all discovered packages. */
export interface WorkspaceFingerprints {
  rootDir: string
  byDir: Map<string, PackageInputFingerprint>
  /**
   * Proven transitive sibling dependency closure per package directory.
   * `null` means dependency scope is uncertain (or the package is the workspace root or a
   * non-Node runtime), so cache keys conservatively include all sibling packages.
   */
  dependenciesByDir: Map<string, PackageDependencyClosure | null>
}

interface CachedStepVerdictEntry {
  inputKey: string
  buckets?: Record<string, string>
  sourceFiles?: Record<string, string>
  configFiles?: Record<string, string>
  kind: ScriptCheckStepKind
  name: string
  summary?: string
  manifest?: string
  buildWarnings?: string[]
  logPath: string
  cachedAt: number
}

interface VerdictCacheFile {
  schemaVersion: number
  entries: Record<string, CachedStepVerdictEntry>
}

const verdictCachePath = (root: string): string => join(checkLogDir(root), 'verdict-cache.json')

/** Remove any persisted verification reuse cache for a project root. */
export function invalidateCheckCache(root: string): void {
  try {
    rmSync(verdictCachePath(root), { force: true })
  } catch (_error) {
    // Best-effort cache invalidation.
  }
}

function readVerdictCache(root: string): VerdictCacheFile {
  try {
    const raw = JSON.parse(
      readFileSync(verdictCachePath(root), 'utf8'),
    ) as Partial<VerdictCacheFile>
    if (
      raw &&
      raw.schemaVersion === VERDICT_CACHE_SCHEMA_VERSION &&
      raw.entries &&
      typeof raw.entries === 'object'
    ) {
      return { schemaVersion: VERDICT_CACHE_SCHEMA_VERSION, entries: { ...raw.entries } }
    }
  } catch (_error) {
    // Missing or corrupt cache is treated fail-closed as empty.
  }
  return { schemaVersion: VERDICT_CACHE_SCHEMA_VERSION, entries: {} }
}

function writeVerdictCache(root: string, cache: VerdictCacheFile): void {
  const target = verdictCachePath(root)
  const partial = `${target}.${process.pid}.partial`
  try {
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(partial, `${JSON.stringify(cache, null, 2)}\n`)
    renameSync(partial, target)
  } catch (_error) {
    try {
      rmSync(partial, { force: true })
    } catch (_cleanup) {
      // Ignore cleanup failure for partial cache file.
    }
  }
}

function hashInstalledDeps(dir: string): string | null {
  const hash = createHash('sha256')
  const nm = join(dir, 'node_modules')
  if (!existsSync(nm)) {
    hash.update('no-node-modules')
    return hash.digest('hex')
  }
  const lockPath = join(nm, '.package-lock.json')
  if (existsSync(lockPath)) {
    try {
      const st = statSync(lockPath)
      hash.update(`lock:${st.size}:`)
      if (st.size <= MAX_LOCKFILE_HASH_BYTES) {
        hash.update(readFileSync(lockPath))
      } else {
        hash.update(String(st.mtimeMs))
      }
    } catch (_error) {
      return null
    }
  }
  const binDir = join(nm, '.bin')
  if (existsSync(binDir)) {
    try {
      const entries = readdirSync(binDir).sort()
      for (const name of entries) {
        const full = join(binDir, name)
        const lst = lstatSync(full)
        const linkTarget = lst.isSymbolicLink() ? readlinkSync(full) : ''
        let targetStat = ''
        try {
          const st = statSync(full)
          targetStat = `${st.size}:${st.mtimeMs}`
        } catch (_broken) {
          targetStat = 'broken'
        }
        hash.update(`bin:${name}\0${linkTarget}\0${targetStat}\n`)
      }
    } catch (_error) {
      return null
    }
  }
  return hash.digest('hex')
}

function hashDirectoryFiles(
  baseDir: string,
  excludeDirs: ReadonlySet<string>,
  budget: { files: number; bytes: number },
  onFile?: (absPath: string, rel: string, content: Buffer) => void,
  relBase = '',
): {
  configAndScripts: string
  appSource: string
  testSource: string
  docs: string
  sourceFiles?: Record<string, string>
  configFiles?: Record<string, string>
} | null {
  const cfgHash = createHash('sha256')
  const appHash = createHash('sha256')
  const testHash = createHash('sha256')
  const docsHash = createHash('sha256')
  const sourceFiles: Record<string, string> = {}
  const configFiles: Record<string, string> = {}
  let sourceFileCount = 0
  let configFileCount = 0
  let sourceFilesOverflow = false
  let configFilesOverflow = false

  const walk = (currentDir: string, relPrefix: string): boolean => {
    let entries: Dirent[]
    try {
      entries = readdirSync(currentDir, { withFileTypes: true }).sort((a, b) =>
        a.name.localeCompare(b.name),
      )
    } catch (_error) {
      return false
    }
    for (const entry of entries) {
      const full = join(currentDir, entry.name)
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        if (rel === '.keys') continue
        if (
          IGNORED_INPUT_DIRS.has(entry.name) ||
          /^\.dist-(?:staging|backup)-/.test(entry.name) ||
          excludeDirs.has(resolve(full))
        ) {
          continue
        }
        if (!walk(full, rel)) return false
        continue
      }
      if (!entry.isFile() && !entry.isSymbolicLink()) continue
      budget.files += 1
      if (budget.files > MAX_FP_FILES) return false
      const bucketKind: 'config' | 'test' | 'docs' | 'source' = (() => {
        if (
          CONFIG_OR_MANIFEST_RE.test(entry.name) ||
          rel.startsWith('scripts/') ||
          rel.startsWith('bin/') ||
          (!relPrefix && /\.(?:[cm]?js|ts|sh)$/i.test(entry.name))
        ) {
          return 'config'
        }
        if (TEST_FILE_PATH_RE.test(rel)) return 'test'
        if (DOC_FILE_PATH_RE.test(entry.name) && !CONTENT_DIR_PATH_RE.test(rel)) return 'docs'
        return 'source'
      })()
      const targetHash =
        bucketKind === 'config'
          ? cfgHash
          : bucketKind === 'test'
            ? testHash
            : bucketKind === 'docs'
              ? docsHash
              : appHash
      const projectRel = relBase ? `${relBase}/${rel}` : rel
      try {
        if (entry.isSymbolicLink()) {
          const linkTarget = readlinkSync(full)
          targetHash.update(`L:${rel}\0${linkTarget}\n`)
          const shortDigest = `L:${createHash('sha256').update(linkTarget).digest('hex').slice(0, 14)}`
          if (bucketKind === 'source' && !sourceFilesOverflow) {
            if (++sourceFileCount <= MAX_TRACKED_PATH_DIGESTS) sourceFiles[projectRel] = shortDigest
            else sourceFilesOverflow = true
          } else if (bucketKind === 'config' && !configFilesOverflow) {
            if (++configFileCount <= MAX_TRACKED_PATH_DIGESTS) configFiles[projectRel] = shortDigest
            else configFilesOverflow = true
          }
        } else {
          const st = statSync(full)
          budget.bytes += st.size
          if (budget.bytes > MAX_FP_BYTES) return false
          const content = readFileSync(full)
          onFile?.(full, rel, content)
          const digest = createHash('sha256').update(content).digest('hex')
          targetHash.update(`F:${rel}\0${st.size}\0${digest}\n`)
          const shortDigest = digest.slice(0, 16)
          if (bucketKind === 'source' && !sourceFilesOverflow) {
            if (++sourceFileCount <= MAX_TRACKED_PATH_DIGESTS) sourceFiles[projectRel] = shortDigest
            else sourceFilesOverflow = true
          } else if (bucketKind === 'config' && !configFilesOverflow) {
            if (++configFileCount <= MAX_TRACKED_PATH_DIGESTS) configFiles[projectRel] = shortDigest
            else configFilesOverflow = true
          }
        }
      } catch (_error) {
        return false
      }
    }
    return true
  }

  if (!walk(baseDir, '')) return null
  return {
    configAndScripts: cfgHash.digest('hex'),
    appSource: appHash.digest('hex'),
    testSource: testHash.digest('hex'),
    docs: docsHash.digest('hex'),
    ...(!sourceFilesOverflow ? { sourceFiles } : {}),
    ...(!configFilesOverflow ? { configFiles } : {}),
  }
}

const JS_TS_SOURCE_EXT_RE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/i
const TEST_OR_BUNDLER_CONFIG_RE = /^(?:vite|vitest|jest)\.config\.[cm]?[jt]s$/i
const STATIC_MODULE_SPEC_RE =
  /(?:^|[\s;{}()])(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"\r\n]+)['"]/g
const DYNAMIC_MODULE_SPEC_RE = /\b(?:import|require)\s*\(\s*['"]([^'"\r\n]+)['"]\s*\)/g
const RELATIVE_PARENT_LITERAL_RE = /['"](\.\.\/[^'"\r\n]+)['"]/g

function isPathWithin(parentDir: string, candidatePath: string): boolean {
  const rel = relative(parentDir, candidatePath)
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

function packageNameFromSpecifier(specifier: string): string | null {
  if (
    !specifier ||
    specifier.startsWith('.') ||
    specifier.startsWith('/') ||
    specifier.startsWith('#')
  ) {
    return null
  }
  if (specifier.startsWith('@')) {
    const parts = specifier.split('/')
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : null
  }
  return specifier.split('/')[0] ?? null
}

function stripGlobTail(pattern: string): string | null {
  const globIndex = pattern.search(/[*?[{]/)
  const raw = globIndex === -1 ? pattern : pattern.slice(0, globIndex)
  const trimmed = raw.replace(/\/+$/, '')
  return trimmed || null
}

/**
 * Compute deterministic, content-hashed SHA-256 input fingerprints for the project root and
 * every discovered workspace package, plus proven per-package dependency closures for
 * workspace members. Fails closed (`null`) if any file cannot be read or the workspace exceeds
 * the walk budget so stale results are never reused.
 */
export function computeWorkspaceFingerprints(
  root: string,
  packages: readonly CheckPackage[],
): WorkspaceFingerprints | null {
  const resolvedRoot = resolve(root)
  const memberPackages = packages.filter((pkg) => pkg.rel !== '.')
  const memberDirs = new Set(memberPackages.map((pkg) => resolve(pkg.dir)))
  const memberByName = new Map<string, string>()

  for (const pkg of memberPackages) {
    const pkgDir = resolve(pkg.dir)
    const pkgJsonPath = join(pkgDir, 'package.json')
    if (!existsSync(pkgJsonPath)) continue
    try {
      const parsed = JSON.parse(readFileSync(pkgJsonPath, 'utf8')) as { name?: unknown }
      if (typeof parsed.name === 'string' && parsed.name.trim()) {
        memberByName.set(parsed.name.trim(), pkgDir)
      }
    } catch (_error) {
      // Unparseable manifests are flagged as uncertain below.
    }
  }

  const resolveSiblingForPath = (absPath: string, ownDir: string): string | null => {
    for (const memberDir of memberDirs) {
      if (memberDir === ownDir) continue
      if (isPathWithin(memberDir, absPath)) return memberDir
    }
    return null
  }

  interface DirectDepRecord {
    siblings: Set<string>
    dependsOnRootSource: boolean
    uncertain: boolean
  }

  const directDeps = new Map<string, DirectDepRecord | null>()
  const byDir = new Map<string, PackageInputFingerprint>()
  const budget = { files: 0, bytes: 0 }

  // Root package: root-level steps conservatively depend on the full workspace.
  let rootAppImportsTests = false
  let rootHasUiDeps = false
  const inspectRootFile = (absPath: string, rel: string, content: Buffer): void => {
    if (rel === 'package.json') {
      try {
        const parsed = JSON.parse(content.toString('utf8')) as Record<string, unknown>
        for (const field of [
          'dependencies',
          'devDependencies',
          'peerDependencies',
          'optionalDependencies',
        ] as const) {
          const depsObj = parsed[field]
          if (!depsObj || typeof depsObj !== 'object' || Array.isArray(depsObj)) continue
          for (const depName of Object.keys(depsObj as Record<string, unknown>)) {
            if (
              depName.startsWith('@molecule/app-') ||
              /^(?:react|react-dom|vue|svelte|solid-js|preact|vite|next|nuxt|astro)$/.test(depName)
            ) {
              rootHasUiDeps = true
            }
          }
        }
      } catch (_error) {
        // Ignore unparseable root package.json.
      }
      return
    }
    if (!JS_TS_SOURCE_EXT_RE.test(rel) || TEST_FILE_PATH_RE.test(rel)) return
    const stripped = content
      .toString('utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:])\/\/.*$/gm, '$1')
    const fileDir = dirname(absPath)
    for (const m of [
      ...stripped.matchAll(STATIC_MODULE_SPEC_RE),
      ...stripped.matchAll(DYNAMIC_MODULE_SPEC_RE),
    ]) {
      const spec = m[1]
      if (!spec || !spec.startsWith('.')) continue
      const targetRel = relative(resolvedRoot, resolve(fileDir, spec)).replace(/\\/g, '/')
      if (!targetRel.startsWith('..') && TEST_FILE_PATH_RE.test(targetRel)) {
        rootAppImportsTests = true
      }
    }
  }
  const rootBuckets = hashDirectoryFiles(resolvedRoot, memberDirs, budget, inspectRootFile)
  const rootInstalledDeps = hashInstalledDeps(resolvedRoot)
  if (!rootBuckets || !rootInstalledDeps) return null
  byDir.set(resolvedRoot, {
    dir: resolvedRoot,
    rel: '.',
    ...rootBuckets,
    installedDeps: rootInstalledDeps,
    ...(rootAppImportsTests ? { appImportsTests: true } : {}),
    ...(rootHasUiDeps ? { hasUiDeps: true } : {}),
  })
  directDeps.set(resolvedRoot, null)

  for (const pkg of memberPackages) {
    const pkgDir = resolve(pkg.dir)
    const isJsNodeMember = !pkg.go && !pkg.python && !pkg.runtime
    const record: DirectDepRecord | null = isJsNodeMember
      ? { siblings: new Set<string>(), dependsOnRootSource: false, uncertain: false }
      : null
    let memberAppImportsTests = false
    let memberHasUiDeps = false

    const recordExternalPath = (
      baseDir: string,
      rawPath: string,
      allowRootConfigOnly: boolean,
    ): void => {
      if (!record || record.uncertain) return
      const trimmed = rawPath.trim()
      if (!trimmed) return
      if (/^\.\.(?:\/\*+|\/*)$/.test(trimmed)) {
        record.uncertain = true
        return
      }
      const cleaned = stripGlobTail(trimmed)
      if (!cleaned) {
        record.uncertain = true
        return
      }
      const resolvedTarget = resolve(baseDir, cleaned)
      if (isPathWithin(pkgDir, resolvedTarget)) return
      const sibling = resolveSiblingForPath(resolvedTarget, pkgDir)
      if (sibling) {
        record.siblings.add(sibling)
        return
      }
      if (isPathWithin(resolvedRoot, resolvedTarget)) {
        const relToRoot = relative(resolvedRoot, resolvedTarget)
        const isTopRootConfig =
          allowRootConfigOnly && !relToRoot.includes('/') && CONFIG_OR_MANIFEST_RE.test(relToRoot)
        if (!isTopRootConfig) {
          record.dependsOnRootSource = true
        }
        return
      }
      record.uncertain = true
    }

    const inspectMemberFile = (absPath: string, rel: string, content: Buffer): void => {
      if (!record || record.uncertain) return
      if (rel === 'package.json') {
        try {
          const parsed = JSON.parse(content.toString('utf8')) as Record<string, unknown>
          for (const field of [
            'dependencies',
            'devDependencies',
            'peerDependencies',
            'optionalDependencies',
          ] as const) {
            const depsObj = parsed[field]
            if (!depsObj || typeof depsObj !== 'object' || Array.isArray(depsObj)) continue
            for (const [depName, depSpec] of Object.entries(depsObj as Record<string, unknown>)) {
              if (
                depName.startsWith('@molecule/app-') ||
                /^(?:react|react-dom|vue|svelte|solid-js|preact|vite|next|nuxt|astro)$/.test(
                  depName,
                )
              ) {
                memberHasUiDeps = true
              }
              const sibByName = memberByName.get(depName)
              if (sibByName && sibByName !== pkgDir) {
                record.siblings.add(sibByName)
              }
              if (typeof depSpec === 'string' && /^(?:file|link):/i.test(depSpec.trim())) {
                const targetRel = depSpec.trim().replace(/^(?:file|link):/i, '')
                recordExternalPath(pkgDir, targetRel, false)
              }
            }
          }
        } catch (_error) {
          record.uncertain = true
        }
        return
      }

      if (!rel.includes('/') && /^tsconfig[^/]*\.json$/i.test(rel)) {
        const parsed = ts.parseConfigFileTextToJson(absPath, content.toString('utf8'))
        if (parsed.error || !parsed.config || typeof parsed.config !== 'object') {
          record.uncertain = true
          return
        }
        const cfg = parsed.config as {
          extends?: unknown
          references?: unknown
          include?: unknown
          files?: unknown
          compilerOptions?: { paths?: unknown; rootDirs?: unknown }
        }
        const extendsList = Array.isArray(cfg.extends)
          ? cfg.extends
          : typeof cfg.extends === 'string'
            ? [cfg.extends]
            : []
        for (const ext of extendsList) {
          if (typeof ext === 'string' && ext.startsWith('.')) {
            recordExternalPath(pkgDir, ext, true)
          } else if (typeof ext === 'string') {
            const extPkg = packageNameFromSpecifier(ext)
            const sib = extPkg ? memberByName.get(extPkg) : undefined
            if (sib && sib !== pkgDir) record.siblings.add(sib)
          }
        }
        if (Array.isArray(cfg.references)) {
          for (const ref of cfg.references) {
            if (
              ref &&
              typeof ref === 'object' &&
              typeof (ref as { path?: unknown }).path === 'string'
            ) {
              recordExternalPath(pkgDir, (ref as { path: string }).path, false)
            } else {
              record.uncertain = true
            }
          }
        }
        for (const list of [cfg.include, cfg.files, cfg.compilerOptions?.rootDirs]) {
          if (!Array.isArray(list)) continue
          for (const entry of list) {
            if (typeof entry === 'string' && (entry.startsWith('..') || entry.includes('../'))) {
              recordExternalPath(pkgDir, entry, false)
            }
          }
        }
        if (
          cfg.compilerOptions?.paths &&
          typeof cfg.compilerOptions.paths === 'object' &&
          !Array.isArray(cfg.compilerOptions.paths)
        ) {
          for (const targets of Object.values(
            cfg.compilerOptions.paths as Record<string, unknown>,
          )) {
            if (!Array.isArray(targets)) continue
            for (const target of targets) {
              if (
                typeof target === 'string' &&
                (target.startsWith('..') || target.includes('../'))
              ) {
                recordExternalPath(pkgDir, target, false)
              }
            }
          }
        }
        return
      }

      if (!JS_TS_SOURCE_EXT_RE.test(rel)) return
      const text = content.toString('utf8')
      const stripped = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
      const fileDir = dirname(absPath)
      const inspectSpecifier = (spec: string): void => {
        if (!spec || record.uncertain) return
        if (spec.startsWith('.')) {
          if (!TEST_FILE_PATH_RE.test(rel)) {
            const targetRel = relative(pkgDir, resolve(fileDir, spec)).replace(/\\/g, '/')
            if (!targetRel.startsWith('..') && TEST_FILE_PATH_RE.test(targetRel)) {
              memberAppImportsTests = true
            }
          }
          recordExternalPath(fileDir, spec, false)
          return
        }
        const pkgName = packageNameFromSpecifier(spec)
        const sib = pkgName ? memberByName.get(pkgName) : undefined
        if (sib && sib !== pkgDir) {
          record.siblings.add(sib)
        }
      }
      for (const m of stripped.matchAll(STATIC_MODULE_SPEC_RE)) {
        if (m[1]) inspectSpecifier(m[1])
      }
      for (const m of stripped.matchAll(DYNAMIC_MODULE_SPEC_RE)) {
        if (m[1]) inspectSpecifier(m[1])
      }
      if (!rel.includes('/') && TEST_OR_BUNDLER_CONFIG_RE.test(rel)) {
        for (const m of stripped.matchAll(RELATIVE_PARENT_LITERAL_RE)) {
          if (m[1]) recordExternalPath(fileDir, m[1], true)
        }
      }
    }

    const buckets = hashDirectoryFiles(
      pkgDir,
      new Set<string>(),
      budget,
      record ? inspectMemberFile : undefined,
      pkg.rel === '.' ? '' : pkg.rel.replace(/\\/g, '/'),
    )
    const installedDeps = hashInstalledDeps(pkgDir)
    if (!buckets || !installedDeps) return null
    byDir.set(pkgDir, {
      dir: pkgDir,
      rel: pkg.rel,
      ...buckets,
      installedDeps,
      ...(memberAppImportsTests ? { appImportsTests: true } : {}),
      ...(memberHasUiDeps ? { hasUiDeps: true } : {}),
    })
    if (record && !existsSync(join(pkgDir, 'package.json'))) {
      record.uncertain = true
    }
    directDeps.set(pkgDir, record && !record.uncertain ? record : null)
  }

  // Compute transitive sibling dependency closure per package directory (fail-closed to null).
  const dependenciesByDir = new Map<string, PackageDependencyClosure | null>()
  for (const dir of byDir.keys()) {
    const start = directDeps.get(dir)
    if (!start) {
      dependenciesByDir.set(dir, null)
      continue
    }
    const visited = new Set<string>([dir])
    const queue = [...start.siblings]
    const siblings = new Set<string>()
    let dependsOnRootSource = start.dependsOnRootSource
    let uncertain = false
    while (queue.length > 0) {
      const next = queue.shift()!
      if (visited.has(next)) continue
      visited.add(next)
      siblings.add(next)
      const depRecord = directDeps.get(next)
      if (!depRecord) {
        uncertain = true
        break
      }
      if (depRecord.dependsOnRootSource) dependsOnRootSource = true
      for (const transitive of depRecord.siblings) {
        if (!visited.has(transitive)) queue.push(transitive)
      }
    }
    dependenciesByDir.set(
      dir,
      uncertain
        ? null
        : {
            siblings: [...siblings].sort((a, b) => a.localeCompare(b)),
            dependsOnRootSource,
          },
    )
  }

  return { rootDir: resolvedRoot, byDir, dependenciesByDir }
}

/**
 * Compute a content-hashed SHA-256 digest of a package's live build output directories.
 * Returns `null` when no output directory exists or no files were emitted so stale or missing
 * build artifacts can never pass as reusable.
 */
export function computeBuildOutputDigest(
  dir: string,
  outDirs: readonly string[] = DEFAULT_BUILD_OUT_DIRS,
): string | null {
  const hash = createHash('sha256')
  const budget = { files: 0, bytes: 0 }
  let fileCount = 0

  const walkOut = (currentDir: string, relPrefix: string): boolean => {
    let entries: Dirent[]
    try {
      entries = readdirSync(currentDir, { withFileTypes: true }).sort((a, b) =>
        a.name.localeCompare(b.name),
      )
    } catch (_error) {
      return false
    }
    for (const entry of entries) {
      const full = join(currentDir, entry.name)
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        if (!walkOut(full, rel)) return false
        continue
      }
      if (!entry.isFile() && !entry.isSymbolicLink()) continue
      budget.files += 1
      if (budget.files > MAX_FP_FILES) return false
      try {
        if (entry.isSymbolicLink()) {
          hash.update(`L:${rel}\0${readlinkSync(full)}\n`)
        } else {
          const st = statSync(full)
          budget.bytes += st.size
          if (budget.bytes > MAX_FP_BYTES) return false
          const digest = createHash('sha256').update(readFileSync(full)).digest('hex')
          hash.update(`F:${rel}\0${st.size}\0${digest}\n`)
        }
        fileCount += 1
      } catch (_error) {
        return false
      }
    }
    return true
  }

  for (const outDir of [...outDirs].sort()) {
    const abs = join(dir, outDir)
    if (!existsSync(abs)) continue
    try {
      if (!statSync(abs).isDirectory()) continue
    } catch (_error) {
      return null
    }
    if (!walkOut(abs, outDir)) return null
  }
  return fileCount > 0 ? hash.digest('hex') : null
}

function stepCacheSlot(step: ScriptCheckStep): string {
  return `${resolve(step.dir)}\0${step.kind}\0${step.name}`
}

interface StepCacheSnapshot {
  key: string
  buckets: Record<string, string>
  sourceFiles?: Record<string, string>
  configFiles?: Record<string, string>
}

const OTHER_INVALIDATION_BUCKET_LABELS: ReadonlyArray<readonly [string, string]> = [
  ['testSource', 'test source'],
  ['buildOutput', 'build output'],
  ['pkgDeps', 'dependencies'],
  ['rootConfig', 'root config/deps'],
  ['docs', 'docs'],
  ['siblings', 'dependent workspace'],
  ['commandEnv', 'command/env'],
]

function diffFileDigestMaps(
  prev: Readonly<Record<string, string>> | undefined,
  next: Readonly<Record<string, string>> | undefined,
): string[] {
  if (!prev || !next) return []
  const changed: string[] = []
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)])
  for (const key of [...keys].sort((a, b) => a.localeCompare(b))) {
    if (prev[key] !== next[key]) changed.push(key)
  }
  return changed
}

function formatBoundedChangedPaths(paths: readonly string[]): string {
  if (paths.length === 0) return ''
  const shown = paths.slice(0, MAX_INVALIDATION_PATHS)
  const extra = paths.length > shown.length ? `, +${paths.length - shown.length} more` : ''
  return `: ${shown.join(', ')}${extra}`
}

function describeStepInvalidationReason(
  prev:
    | {
        buckets?: Readonly<Record<string, string>>
        sourceFiles?: Readonly<Record<string, string>>
        configFiles?: Readonly<Record<string, string>>
      }
    | undefined,
  next:
    | {
        buckets?: Readonly<Record<string, string>>
        sourceFiles?: Readonly<Record<string, string>>
        configFiles?: Readonly<Record<string, string>>
      }
    | undefined,
): string | undefined {
  const prevBuckets = prev?.buckets
  const nextBuckets = next?.buckets
  if (!prevBuckets || !nextBuckets) return 'inputs changed'

  const prevSource = prevBuckets.packageSource ?? prevBuckets.appSource
  const nextSource = nextBuckets.packageSource ?? nextBuckets.appSource
  const sourceChanged = prevSource !== nextSource
  const configChanged = prevBuckets.pkgConfig !== nextBuckets.pkgConfig

  const otherChanged: string[] = []
  for (const [bucket, label] of OTHER_INVALIDATION_BUCKET_LABELS) {
    if (prevBuckets[bucket] !== nextBuckets[bucket]) {
      otherChanged.push(label)
    }
  }

  const changedPaths: string[] = []
  if (sourceChanged) {
    changedPaths.push(...diffFileDigestMaps(prev?.sourceFiles, next?.sourceFiles))
  }
  if (configChanged) {
    changedPaths.push(...diffFileDigestMaps(prev?.configFiles, next?.configFiles))
  }
  const pathSuffix = formatBoundedChangedPaths(changedPaths)

  if (sourceChanged && configChanged) {
    if (otherChanged.length === 0) {
      return `Package source and configuration changed${pathSuffix}`
    }
    const extra = otherChanged.length > 1 ? `, +${otherChanged.length - 1} more` : ''
    return `Package source and configuration, ${otherChanged[0]}${extra} changed${pathSuffix}`
  }
  if (sourceChanged) {
    if (otherChanged.length === 0) {
      return `Package source changed${pathSuffix}`
    }
    const extra = otherChanged.length > 1 ? `, +${otherChanged.length - 1} more` : ''
    return `Package source, ${otherChanged[0]}${extra} changed${pathSuffix}`
  }
  if (configChanged) {
    if (otherChanged.length === 0) {
      return `Package configuration changed${pathSuffix}`
    }
    const extra = otherChanged.length > 1 ? `, +${otherChanged.length - 1} more` : ''
    return `Package configuration, ${otherChanged[0]}${extra} changed${pathSuffix}`
  }
  if (otherChanged.length === 0) return 'inputs changed'
  if (otherChanged.length <= 2) return `${otherChanged.join(', ')} changed`
  return `${otherChanged.slice(0, 2).join(', ')}, +${otherChanged.length - 2} more changed`
}

function unwrapSimpleBuildCommand(
  step: ScriptCheckStep,
  pkg: CheckPackage | undefined,
): string | null {
  if (!pkg) return null
  if (step.command === 'npm run --silent build') {
    if (pkg.scripts.prebuild?.trim() || pkg.scripts.postbuild?.trim()) return null
    return pkg.scripts.build?.trim() || null
  }
  const execMatch = /^npm exec --silent --no -c '([^']+)'$/.exec(step.command)
  if (execMatch?.[1]) return execMatch[1].trim()
  return null
}

/**
 * Conservatively determine whether a `build` step provably excludes test files (`testSource`):
 * - Returns `false` if `typecheckFromBuild` is active (build also credits typecheck) or any
 *   production source file imports a test-classified path (`appImportsTests`).
 * - Returns `true` ONLY for plain `vite build` commands (with no `tsc` or shell chaining) OR
 *   plain `tsc -p <tsconfig>` commands whose parsed `tsconfig` explicitly excludes test files
 *   (`__tests__` + `.test.` + `.spec.`).
 */
function buildExcludesTestSource(
  step: ScriptCheckStep,
  pkg: CheckPackage | undefined,
  pkgFp: PackageInputFingerprint,
): boolean {
  if (step.typecheckFromBuild === true || pkgFp.appImportsTests === true) return false
  const cmd = unwrapSimpleBuildCommand(step, pkg)
  if (!cmd || /[;&|<>`$\n\r]/.test(cmd)) return false
  const words = normalizeShellCommand(cmd).split(' ').filter(Boolean)
  let idx = 0
  while (idx < words.length && ENV_ASSIGNMENT_RE.test(words[idx]!)) idx++
  if (words[idx] === 'npx') {
    idx++
    while (idx < words.length && (words[idx] === '--no-install' || words[idx] === '--no')) idx++
  }
  const bin = words[idx]
  if (!bin) return false
  const baseBin = bin.replace(/^(?:\.\/)?node_modules\/\.bin\//, '')
  if (baseBin === 'vite' && words[idx + 1] === 'build') {
    return true
  }
  if (baseBin === 'tsc') {
    let projectPath: string | undefined
    for (let i = idx + 1; i < words.length; i++) {
      const flag = words[i]!
      if ((flag === '-p' || flag === '--project') && words[i + 1]) {
        projectPath = words[++i]
      } else if (flag.startsWith('--project=')) {
        projectPath = flag.slice('--project='.length)
      }
    }
    const cfgFile = resolve(step.dir, projectPath ?? 'tsconfig.json')
    if (!existsSync(cfgFile)) return false
    try {
      const parsed = ts.parseConfigFileTextToJson(cfgFile, readFileSync(cfgFile, 'utf8'))
      if (parsed.error || !parsed.config || typeof parsed.config !== 'object') return false
      const exclude = (parsed.config as { exclude?: unknown }).exclude
      if (!Array.isArray(exclude)) return false
      const patterns = exclude.filter((entry): entry is string => typeof entry === 'string')
      const excludesTestsDir = patterns.some((p) => /__tests__/.test(p))
      const excludesTestFiles = patterns.some((p) => /\.test\./.test(p))
      const excludesSpecFiles = patterns.some((p) => /\.spec\./.test(p))
      return excludesTestsDir && excludesTestFiles && excludesSpecFiles
    } catch (_error) {
      return false
    }
  }
  return false
}

function computeStepCacheSnapshot(
  step: ScriptCheckStep,
  packages: readonly CheckPackage[],
  fingerprints: WorkspaceFingerprints | null,
  options: { e2eFilter?: string; overrideBuildOutput?: string | null } = {},
): StepCacheSnapshot | null {
  if (!fingerprints) return null
  // `e2e` with `fix: true` only permits browser provisioning; `lint` with `mutatesFiles: true`
  // can safely reuse a passing post-fix verdict when the workspace has not changed since the pass.
  if (step.fix === true && step.kind !== 'e2e') return null
  if (step.mutatesFiles === true && step.kind !== 'lint') return null
  if (step.kind === 'e2e' && Boolean(process.env.APP_BASE?.trim())) return null
  const pkgFp = fingerprints.byDir.get(resolve(step.dir))
  const rootFp = fingerprints.byDir.get(fingerprints.rootDir)
  if (!pkgFp || !rootFp) return null

  const sortedAll = [...fingerprints.byDir.values()].sort((a, b) => a.rel.localeCompare(b.rel))
  const envSig = CACHE_RELEVANT_ENV_KEYS.map((key) => `${key}=${process.env[key] ?? ''}`).join('\0')
  const commandEnvSig = createHash('sha256')
    .update(
      `v${VERDICT_CACHE_SCHEMA_VERSION}|${step.kind}|${resolve(step.dir)}|${step.command}|${options.e2eFilter ?? ''}|${process.version}|${envSig}`,
    )
    .digest('hex')
  const rootConfigSig = `${rootFp.configAndScripts}:${rootFp.installedDeps}`
  const hash = createHash('sha256')
  hash.update(
    `v${VERDICT_CACHE_SCHEMA_VERSION}|${step.kind}|${resolve(step.dir)}|${step.command}|${options.e2eFilter ?? ''}|${process.version}|${envSig}\n`,
  )
  hash.update(`root:${rootFp.configAndScripts}:${rootFp.installedDeps}\n`)
  hash.update(`pkg:${pkgFp.configAndScripts}:${pkgFp.installedDeps}\n`)

  const computeScopedDependenciesDigest = (): string => {
    const depHash = createHash('sha256')
    const closure = fingerprints.dependenciesByDir.get(pkgFp.dir)
    if (!closure) {
      depHash.update('scope:all\n')
      if (pkgFp.dir !== rootFp.dir) {
        depHash.update(`rootApp:${rootFp.appSource}\n`)
      }
      for (const other of sortedAll) {
        if (other.dir === pkgFp.dir) continue
        depHash.update(
          `sib:${other.rel}:${other.configAndScripts}:${other.appSource}:${other.installedDeps}\n`,
        )
      }
      return depHash.digest('hex')
    }
    depHash.update(`scope:closure:${closure.dependsOnRootSource ? 'rootApp' : 'isolated'}\n`)
    if (closure.dependsOnRootSource) {
      depHash.update(`rootApp:${rootFp.appSource}\n`)
    }
    for (const sibDir of closure.siblings) {
      const other = fingerprints.byDir.get(sibDir)
      if (!other) {
        for (const fallback of sortedAll) {
          if (fallback.dir === pkgFp.dir) continue
          depHash.update(
            `sib:${fallback.rel}:${fallback.configAndScripts}:${fallback.appSource}:${fallback.installedDeps}\n`,
          )
        }
        return depHash.digest('hex')
      }
      depHash.update(
        `dep:${other.rel}:${other.configAndScripts}:${other.appSource}:${other.installedDeps}\n`,
      )
    }
    return depHash.digest('hex')
  }

  const baseBuckets: Record<string, string> = {
    commandEnv: commandEnvSig,
    rootConfig: rootConfigSig,
    pkgConfig: pkgFp.configAndScripts,
    pkgDeps: pkgFp.installedDeps,
  }

  const fileMeta = {
    ...(pkgFp.sourceFiles ? { sourceFiles: pkgFp.sourceFiles } : {}),
    ...(pkgFp.configFiles ? { configFiles: pkgFp.configFiles } : {}),
  }

  if (step.kind === 'typecheck') {
    const siblingsSig = computeScopedDependenciesDigest()
    hash.update(`app:${pkgFp.appSource}|test:${pkgFp.testSource}|deps:${siblingsSig}\n`)
    return {
      key: hash.digest('hex'),
      buckets: {
        ...baseBuckets,
        packageSource: pkgFp.appSource,
        testSource: pkgFp.testSource,
        siblings: siblingsSig,
      },
      ...fileMeta,
    }
  }

  if (step.kind === 'lint') {
    const hasAppSibling = sortedAll.some(
      (p) => p.dir !== rootFp.dir && (p.rel === 'app' || p.hasUiDeps === true),
    )
    const isIsolatedApiMember = pkgFp.dir !== rootFp.dir && !pkgFp.hasUiDeps && hasAppSibling
    const scopedDepsSig = computeScopedDependenciesDigest()
    const sibHash = createHash('sha256')
    sibHash.update(`deps:${scopedDepsSig}\n`)
    if (!isIsolatedApiMember && pkgFp.dir !== rootFp.dir) {
      // UI members read root README.md and root e2e/ during static quality checks, and may read
      // sibling `api/` handlers/contracts/package.json even without a direct TS import.
      sibHash.update(`rootDocs:${rootFp.docs}:rootTests:${rootFp.testSource}\n`)
      for (const other of sortedAll) {
        if (other.dir === pkgFp.dir || other.dir === rootFp.dir || other.hasUiDeps) continue
        sibHash.update(
          `apiSib:${other.rel}:${other.configAndScripts}:${other.appSource}:${other.installedDeps}\n`,
        )
      }
    } else if (pkgFp.dir === rootFp.dir) {
      for (const other of sortedAll) {
        if (other.dir === pkgFp.dir) continue
        sibHash.update(
          `all:${other.rel}:${other.configAndScripts}:${other.appSource}:${other.testSource}:${other.docs}:${other.installedDeps}\n`,
        )
      }
    }
    const siblingsSig = sibHash.digest('hex')
    const ownDocsSig =
      pkgFp.dir === rootFp.dir || isIsolatedApiMember ? pkgFp.docs : `${pkgFp.docs}:${rootFp.docs}`
    hash.update(
      `lint:${pkgFp.rel}:${pkgFp.appSource}:${pkgFp.testSource}:${ownDocsSig}:sib:${siblingsSig}\n`,
    )
    return {
      key: hash.digest('hex'),
      buckets: {
        ...baseBuckets,
        packageSource: pkgFp.appSource,
        testSource: pkgFp.testSource,
        docs: ownDocsSig,
        siblings: siblingsSig,
      },
      ...fileMeta,
    }
  }

  if (step.kind === 'build') {
    const outDigest =
      options.overrideBuildOutput !== undefined
        ? options.overrideBuildOutput
        : computeBuildOutputDigest(step.dir, step.outDirs ?? DEFAULT_BUILD_OUT_DIRS)
    if (!outDigest) return null
    const siblingsSig = computeScopedDependenciesDigest()
    const stepPkg = packages.find((item) => resolve(item.dir) === pkgFp.dir)
    const excludesTests = buildExcludesTestSource(step, stepPkg, pkgFp)
    const testSig = excludesTests ? 'excluded' : pkgFp.testSource
    hash.update(`app:${pkgFp.appSource}|test:${testSig}|out:${outDigest}|deps:${siblingsSig}\n`)
    return {
      key: hash.digest('hex'),
      buckets: {
        ...baseBuckets,
        packageSource: pkgFp.appSource,
        testSource: testSig,
        buildOutput: outDigest,
        siblings: siblingsSig,
      },
      ...fileMeta,
    }
  }

  if (step.kind === 'unit') {
    const siblingsSig = computeScopedDependenciesDigest()
    hash.update(`app:${pkgFp.appSource}|test:${pkgFp.testSource}|deps:${siblingsSig}\n`)
    return {
      key: hash.digest('hex'),
      buckets: {
        ...baseBuckets,
        packageSource: pkgFp.appSource,
        testSource: pkgFp.testSource,
        siblings: siblingsSig,
      },
      ...fileMeta,
    }
  }

  if (step.kind === 'e2e') {
    const outHash = createHash('sha256')
    const sibHash = createHash('sha256')
    for (const p of sortedAll) {
      const pkg = packages.find((item) => resolve(item.dir) === p.dir)
      const outDigest = pkg?.scripts.build
        ? (computeBuildOutputDigest(p.dir, DEFAULT_BUILD_OUT_DIRS) ?? 'missing')
        : 'none'
      hash.update(
        `e2e:${p.rel}:${p.configAndScripts}:${p.appSource}:${p.testSource}:${p.docs}:${p.installedDeps}:out:${outDigest}\n`,
      )
      outHash.update(`${p.rel}:${outDigest}\n`)
      if (p.dir !== pkgFp.dir) {
        sibHash.update(
          `e2e:${p.rel}:${p.configAndScripts}:${p.appSource}:${p.testSource}:${p.docs}:${p.installedDeps}\n`,
        )
      }
    }
    return {
      key: hash.digest('hex'),
      buckets: {
        ...baseBuckets,
        packageSource: pkgFp.appSource,
        testSource: pkgFp.testSource,
        docs: pkgFp.docs,
        buildOutput: outHash.digest('hex'),
        siblings: sibHash.digest('hex'),
      },
      ...fileMeta,
    }
  }

  return null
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
    (ready.protocol !== 'http:' && ready.protocol !== 'https:') ||
    !['localhost', '127.0.0.1'].includes(ready.hostname) ||
    ready.port === '0'
  )
    return { error: 'The serve step needs an HTTP or HTTPS ready URL on localhost or 127.0.0.1.' }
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

function targetSupportsRuntimeDescriptor(projectRoot: string, targetDir: string): boolean {
  const candidates = [
    join(targetDir, 'dist', 'server.js'),
    join(targetDir, 'src', 'server.ts'),
    join(projectRoot, 'api', 'dist', 'server.js'),
    join(projectRoot, 'api', 'src', 'server.ts'),
  ]
  for (const file of candidates) {
    if (!existsSync(file)) continue
    try {
      if (readFileSync(file, 'utf8').includes('MLCL_RUNTIME_DESCRIPTOR')) return true
    } catch (_error) {
      // Ignore unreadable candidates.
    }
  }
  return false
}

async function defaultSmokeServeOptions(
  projectRoot: string,
  packages: readonly CheckPackage[],
): Promise<{ serve?: NonNullable<PlanCheckOptions['serve']>; skipReason?: string }> {
  const root = packages.find((pkg) => pkg.rel === '.')
  const app = packages.find((pkg) => pkg.rel === 'app')
  const hasApi = packages.some((pkg) => pkg.rel === 'api')
  let targetPkg: CheckPackage | undefined
  let script: string | undefined
  if (root?.scripts.start) {
    targetPkg = root
    script = 'start'
  } else if (root?.scripts.preview) {
    targetPkg = root
    script = 'preview'
  } else if (app?.scripts.preview) {
    targetPkg = app
    script = 'preview'
  }
  if (!targetPkg || !script) {
    return { skipReason: 'no start or preview script for production smoke' }
  }
  const useEphemeral =
    script === 'start' && targetSupportsRuntimeDescriptor(projectRoot, targetPkg.dir)
  const port = useEphemeral ? 1 : await availableLoopbackPort()
  const readyPath = script === 'start' && hasApi ? '/health' : '/'
  const ready = new URL(`http://127.0.0.1:${port}${readyPath}`)
  const pageUrl = new URL(`http://127.0.0.1:${port}/`)
  const hasFrontend =
    Boolean(app) ||
    script === 'preview' ||
    (!hasApi && !root?.go && !root?.python && !root?.runtime)

  let playwrightPkgJson = ''
  let playwrightEntry = ''
  let browserName = process.env.MOL_E2E_BROWSER?.trim() || 'chromium'
  let browserSkipNote = ''
  if (!hasFrontend) {
    browserSkipNote = 'API-only project'
  } else if (process.env.MOL_SMOKE_SKIP_BROWSER === '1') {
    browserSkipNote = 'MOL_SMOKE_SKIP_BROWSER=1'
  } else {
    const browserStepDir = app?.dir ?? projectRoot
    const readiness = await probeFastBrowserReadiness(projectRoot, {
      stepDir: browserStepDir,
      browser: browserName,
    })
    if (readiness.status === 'ready') {
      const installation = resolveProjectPlaywrightInstallation(
        projectRoot,
        browserStepDir,
        browserName,
        process.env,
      )
      if (installation?.runtimeEntryPath) {
        playwrightPkgJson = join(installation.projectDir, 'package.json')
        playwrightEntry = installation.runtimeEntryPath
        browserName = installation.browser
      } else {
        browserSkipNote = `Playwright ${browserName} runtime entry unavailable`
      }
    } else if (readiness.status === 'not-applicable') {
      browserSkipNote = 'no browser E2E tooling configured'
    } else if (readiness.status === 'skipped') {
      browserSkipNote = readiness.reason ?? 'browser check opted out'
    } else {
      browserSkipNote = `Playwright ${browserName} unavailable (${readiness.status})`
    }
  }

  const assertion = [
    'const [readyUrlArg, pageUrlArg, pwPkgJson, pwEntry, browserName, skipNote, checkPage] = process.argv.slice(1);',
    'const readyUrl = process.env.MLCL_SERVE_URL || readyUrlArg;',
    'const pageUrl = process.env.MLCL_SERVE_URL ? new URL("/", process.env.MLCL_SERVE_URL).href : pageUrlArg;',
    '(async () => {',
    '  const r = await fetch(readyUrl);',
    '  if (!r.ok) { console.error("HTTP " + r.status + " at " + readyUrl); process.exit(1); }',
    '  if (checkPage === "1" && pageUrl !== readyUrl) {',
    '    const pr = await fetch(pageUrl);',
    '    if (!pr.ok) { console.error("HTTP " + pr.status + " at " + pageUrl); process.exit(1); }',
    '  }',
    '  if (!pwEntry) {',
    '    if (skipNote) console.log("MLCL_SMOKE_NOTE: production browser smoke skipped (" + skipNote + ")");',
    '    return;',
    '  }',
    '  const { createRequire } = await import("node:module");',
    '  const req = createRequire(pwPkgJson);',
    '  const pw = req(pwEntry);',
    '  const bt = pw && pw[browserName];',
    '  if (!bt || typeof bt.launch !== "function") {',
    '    console.log("MLCL_SMOKE_NOTE: production browser smoke skipped (Playwright " + browserName + " launcher unavailable)");',
    '    return;',
    '  }',
    '  const browser = await bt.launch({ headless: true });',
    '  const pageErrors = [];',
    '  const consoleErrors = [];',
    '  try {',
    '    const context = await browser.newContext();',
    '    const page = await context.newPage();',
    '    await page.addInitScript(() => {',
    '      globalThis.__mlclSmokeCsp = [];',
    '      document.addEventListener("securitypolicyviolation", (ev) => {',
    '        globalThis.__mlclSmokeCsp.push({',
    '          directive: ev.effectiveDirective || ev.violatedDirective || "unknown",',
    '          blockedURI: ev.blockedURI || "",',
    '        });',
    '      });',
    '    });',
    '    page.on("pageerror", (err) => pageErrors.push(err && err.message ? err.message : String(err)));',
    '    page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });',
    '    const nav = await page.goto(pageUrl, { waitUntil: "domcontentloaded", timeout: 15000 });',
    '    if (nav && nav.status() >= 400) {',
    '      console.error("Browser navigation HTTP " + nav.status() + " at " + pageUrl);',
    '      process.exit(1);',
    '    }',
    '    await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});',
    '    await page.waitForTimeout(150);',
    '    const cspViolations = await page.evaluate(() => globalThis.__mlclSmokeCsp || []);',
    '    const failures = [];',
    '    for (const v of cspViolations) failures.push("CSP violation (" + v.directive + "): blocked " + (v.blockedURI || "inline"));',
    '    for (const e of pageErrors) failures.push("Page error: " + e);',
    '    for (const e of consoleErrors) failures.push("Console error: " + e);',
    '    if (failures.length > 0) {',
    '      for (const f of failures) console.error(f);',
    '      process.exit(1);',
    '    }',
    '    console.log("MLCL_SMOKE_NOTE: production browser smoke passed (0 CSP violations, 0 page errors, 0 console errors)");',
    '  } finally {',
    '    await browser.close().catch(() => {});',
    '  }',
    '})().catch((e) => { console.error(e && e.message ? e.message : String(e)); process.exit(1); });',
  ].join(' ')

  const smokeArgs = [
    ready.href,
    pageUrl.href,
    playwrightPkgJson,
    playwrightEntry,
    browserName,
    browserSkipNote,
    hasFrontend ? '1' : '0',
  ]
    .map(shellWord)
    .join(' ')

  return {
    serve: {
      ready,
      run: `node -e ${shellWord(assertion)} ${smokeArgs}`,
      start: script,
      dir: targetPkg.dir,
      requireOk: true,
      ephemeral: useEphemeral,
      smoke: true,
      extraEnv: {
        NODE_ENV: 'production',
        ...(script === 'start' && hasFrontend && process.env.SERVE_STATIC === undefined
          ? { SERVE_STATIC: '1' }
          : {}),
        ...(useEphemeral
          ? {}
          : {
              PORT: String(port),
              VITE_PREVIEW_PORT: String(port),
            }),
        HOST: '127.0.0.1',
        VITE_HOST: '127.0.0.1',
        VITE_OPEN: 'false',
      },
    },
  }
}

const E2E_PORT_LOCK_DIR = join(tmpdir(), 'mlcl-e2e-port-locks')

function isProcessAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

function tryClaimPortLock(port: number): string | null {
  mkdirSync(E2E_PORT_LOCK_DIR, { recursive: true })
  const lockPath = join(E2E_PORT_LOCK_DIR, `port-${port}.lock`)
  const writeExclusive = (): boolean => {
    try {
      const fd = openSync(lockPath, 'wx', 0o600)
      try {
        writeFileSync(fd, JSON.stringify({ pid: process.pid, port, ts: Date.now() }))
      } finally {
        closeSync(fd)
      }
      return true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      return false
    }
  }
  if (writeExclusive()) return lockPath
  try {
    const raw = readFileSync(lockPath, 'utf8')
    const parsed = JSON.parse(raw) as { pid?: number }
    if (typeof parsed.pid === 'number' && !isProcessAlive(parsed.pid)) {
      unlinkSync(lockPath)
      if (writeExclusive()) return lockPath
    }
  } catch (_error) {
    // Another process may hold or have just removed the lock; skip this port.
  }
  return null
}

/**
 * Reserve a free loopback TCP port backed by an exclusive cross-process lockfile
 * claimed BEFORE the probe socket closes, eliminating bind-and-close port collisions
 * across concurrent `mlcl check --steps e2e` processes.
 */
async function reserveIsolatedE2EPort(
  avoid: ReadonlySet<number> = new Set(),
): Promise<{ port: number; release: () => void }> {
  for (let attempt = 0; attempt < 32; attempt += 1) {
    const claimed = await new Promise<{ port: number; lockPath: string } | null>(
      (resolvePort, rejectPort) => {
        const socket = createServer()
        socket.once('error', rejectPort)
        socket.listen(0, '127.0.0.1', () => {
          const address = socket.address()
          let lockPath: string | null = null
          const port = address && typeof address === 'object' ? address.port : 0
          if (port > 0 && !avoid.has(port)) {
            lockPath = tryClaimPortLock(port)
          }
          socket.close((error) => {
            if (error) {
              if (lockPath) {
                try {
                  unlinkSync(lockPath)
                } catch (_unlinkErr) {
                  // Ignore cleanup error.
                }
              }
              rejectPort(error)
            } else {
              resolvePort(lockPath ? { port, lockPath } : null)
            }
          })
        })
      },
    )
    if (claimed) {
      let released = false
      return {
        port: claimed.port,
        release: () => {
          if (released) return
          released = true
          try {
            unlinkSync(claimed.lockPath)
          } catch (_error) {
            // Best-effort release.
          }
        },
      }
    }
  }
  const fallback = await availableLoopbackPort()
  return { port: fallback, release: () => undefined }
}

async function resolveIsolatedE2EEnv(
  root: string,
  step: ScriptCheckStep,
  packages: readonly CheckPackage[],
  sandboxMarkerPath?: string,
): Promise<{ env: Record<string, string>; cleanup?: () => void }> {
  if (process.env.APP_BASE?.trim()) return { env: {} }
  if (resolveEffectiveE2EProvider(process.env, sandboxMarkerPath) !== 'playwright') {
    return { env: {} }
  }
  if (existsSync(sandboxMarkerPath ?? '/etc/mol/app-root')) return { env: {} }

  const plan = resolveProjectRuntimePlan(root, { packages })
  const isFullStackNode =
    plan.projectKind === 'full-stack' &&
    packages.some((pkg) => pkg.rel === 'api' && !pkg.runtime && !pkg.go) &&
    packages.some((pkg) => pkg.rel === 'app')
  const host = process.env.VITE_HOST?.trim() || process.env.HOST?.trim() || '127.0.0.1'
  const cleanups: Array<() => void> = []
  const combineCleanups = (): (() => void) | undefined =>
    cleanups.length > 0
      ? () => {
          for (const fn of cleanups) {
            try {
              fn()
            } catch (_error) {
              // Best-effort cleanup.
            }
          }
        }
      : undefined

  if (isFullStackNode) {
    const rawApiPort = process.env.API_PORT?.trim() || process.env.PORT?.trim()
    let apiPort: number
    if (rawApiPort) {
      apiPort = Number(rawApiPort)
    } else {
      const reserved = await reserveIsolatedE2EPort()
      apiPort = reserved.port
      cleanups.push(reserved.release)
    }
    const rawAppPort = process.env.APP_PORT?.trim() || process.env.VITE_PORT?.trim()
    let appPort: number
    if (rawAppPort) {
      appPort = Number(rawAppPort)
    } else {
      const reserved = await reserveIsolatedE2EPort(new Set([apiPort]))
      appPort = reserved.port
      cleanups.push(reserved.release)
    }
    const explicitDbPath = process.env.DATABASE_PATH?.trim() || process.env.SQLITE_PATH?.trim()
    let dbEnv: Record<string, string> = {}
    if (explicitDbPath) {
      dbEnv = { SQLITE_PATH: explicitDbPath, DATABASE_PATH: explicitDbPath }
    } else if (!process.env.DATABASE_URL?.trim()) {
      const tempDbDir = mkdtempSync(join(tmpdir(), 'mlcl-e2e-db-'))
      cleanups.push(() => {
        rmSync(tempDbDir, { recursive: true, force: true })
      })
      const isolatedDbPath = join(tempDbDir, 'e2e.db')
      dbEnv = { SQLITE_PATH: isolatedDbPath, DATABASE_PATH: isolatedDbPath }
    }
    return {
      env: {
        PORT: String(apiPort),
        API_PORT: String(apiPort),
        VITE_PORT: String(appPort),
        APP_PORT: String(appPort),
        VITE_HOST: host,
        VITE_OPEN: 'false',
        VITE_API_PROXY_TARGET:
          process.env.VITE_API_PROXY_TARGET?.trim() || `http://127.0.0.1:${apiPort}`,
        MLCL_CHECK_ISOLATED_E2E: '1',
        MOL_E2E_ISOLATED: '1',
        ...dbEnv,
      },
      cleanup: combineCleanups(),
    }
  }

  const isStaticNode = plan.projectKind === 'static' && resolve(step.dir) === resolve(root)
  if (isStaticNode) {
    const rawPort =
      process.env.PLAYWRIGHT_STATIC_PORT?.trim() ||
      process.env.APP_PORT?.trim() ||
      process.env.PORT?.trim()
    let port: number
    if (rawPort) {
      port = Number(rawPort)
    } else {
      const reserved = await reserveIsolatedE2EPort()
      port = reserved.port
      cleanups.push(reserved.release)
    }
    return {
      env: {
        PORT: String(port),
        APP_PORT: String(port),
        PLAYWRIGHT_STATIC_PORT: String(port),
        HOST: host,
        MLCL_CHECK_ISOLATED_E2E: '1',
        MOL_E2E_ISOLATED: '1',
      },
      cleanup: combineCleanups(),
    }
  }

  const rawAppPort = process.env.APP_PORT?.trim() || process.env.VITE_PORT?.trim()
  let appPort: number
  if (rawAppPort) {
    appPort = Number(rawAppPort)
  } else {
    const reserved = await reserveIsolatedE2EPort()
    appPort = reserved.port
    cleanups.push(reserved.release)
  }
  return {
    env: {
      VITE_PORT: String(appPort),
      APP_PORT: String(appPort),
      VITE_HOST: host,
      VITE_OPEN: 'false',
      MLCL_CHECK_ISOLATED_E2E: '1',
      MOL_E2E_ISOLATED: '1',
    },
    cleanup: combineCleanups(),
  }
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
  const baseSteps: CheckStepKind[] = rawSteps.length
    ? (rawSteps as CheckStepKind[])
    : [...DEFAULT_CHECK_STEPS, ...(e2e ? (['e2e'] as const) : [])]
  if (input.smoke === true && !baseSteps.includes('serve')) {
    return { steps: [...baseSteps, 'serve'] }
  }
  return { steps: baseSteps }
}

/** A step starting, or finishing with its result, as {@link runCheckLocal} reports it. */
export type CheckProgress =
  | { type: 'start'; step: PlannedCheckStep }
  /** Something a running step does besides its command, said as it starts (a browser install). */
  | { type: 'note'; step: PlannedCheckStep; text: string }
  | { type: 'finish'; step: PlannedCheckStep; result: CheckStepResult }

/**
 * Run the project's checks concurrently (with early cheap static quality checks, fail-closed
 * input-fingerprinted reuse, isolated E2E custom ports, and optional production smoke) and
 * return one report.
 *
 * @param root - The project root to check (default cwd).
 * @param input - `steps` (subset; {@link DEFAULT_CHECK_STEPS} when empty, plus e2e when an
 *   `e2e` filter is given), `e2e` (spec filter), `smoke` (ephemeral production smoke), `noCache`
 *   (force fresh run), and `ready`, `run`, `start` for an explicit service check.
 * @param options - `budgetMs`, `signal`, `onProgress`, `onWait`, `sandboxMarkerPath`, `noCache`.
 * @returns `{ ok, report, results }`, or `{ error }` when nothing could be discovered.
 */
/**
 * Compute the maximum number of CPU-heavy check steps (`typecheck`, `lint`, `build`, `unit`, `e2e`)
 * allowed to execute concurrently. Bounding concurrency prevents 8-way CPU starvation on small
 * 2-vCPU sandboxes (where unconstrained parallel tsc/eslint/vite/vitest runs push unit tests past
 * their 30s timeout) while still utilizing multi-core developer machines.
 */
export function resolveMaxConcurrentCheckSteps(cpuCount?: number, explicitMax?: number): number {
  if (explicitMax !== undefined && Number.isFinite(explicitMax) && explicitMax >= 1) {
    return Math.floor(explicitMax)
  }
  const detected =
    cpuCount !== undefined && Number.isFinite(cpuCount) && cpuCount >= 1
      ? Math.floor(cpuCount)
      : Math.max(1, availableParallelism())
  return Math.max(2, Math.min(4, detected))
}

export async function runCheckLocal(
  root: string,
  input: CheckInput,
  options: {
    budgetMs?: number
    signal?: AbortSignal
    onProgress?: (event: CheckProgress) => void
    onWait?: (holder: number) => void
    sandboxMarkerPath?: string
    noCache?: boolean
    maxConcurrency?: number
    browserPreflightRunner?: BrowserPreflightRunner
  } = {},
): Promise<{ ok: boolean; report: string; results: CheckStepResult[] } | { error: string }> {
  const budgetMs = options.budgetMs ?? 15 * 60_000
  const selected = selectedCheckSteps(input)
  if ('error' in selected) return selected
  const { steps } = selected
  const e2e = typeof input.e2e === 'string' ? input.e2e : undefined
  const standAloneGo = isGoProject(root)
  const fullStackGo = !standAloneGo && isGoProject(join(root, 'api'))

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

  let serve: NonNullable<PlanCheckOptions['serve']> | undefined
  let smokeSkipReason: string | undefined
  if (steps.includes('serve')) {
    const hasExplicitServeArgs =
      input.ready !== undefined || input.run !== undefined || input.start !== undefined
    if (input.smoke === true && !hasExplicitServeArgs && !standAloneGo && !fullStackGo) {
      const smoke = await defaultSmokeServeOptions(root, packages)
      serve = smoke.serve
      smokeSkipReason = smoke.skipReason
    } else {
      const resolved = serveOptions(
        standAloneGo || fullStackGo ? await defaultGoServeInput(input) : input,
      )
      if ('error' in resolved) return resolved
      if (resolved.start && standAloneGo) {
        return { error: 'Go APIs start with go run .; omit --start.' }
      }
      serve = resolved
    }
  }
  if (serve && !packages.some((pkg) => pkg.rel === '.')) {
    return { error: 'The serve step needs a package.json in the project root.' }
  }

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
    const noCache =
      options.noCache === true || input.noCache === true || process.env.MLCL_CHECK_NO_CACHE === '1'
    return await runPlannedCheck(
      root,
      packages,
      {
        steps,
        e2e,
        fix: input.fix === true,
        serve,
        smokeSkipReason,
        noCache,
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
    serve: NonNullable<PlanCheckOptions['serve']> | undefined
    smokeSkipReason?: string
    noCache?: boolean
    budgetMs: number
  },
  options: {
    signal?: AbortSignal
    onProgress?: (event: CheckProgress) => void
    sandboxMarkerPath?: string
    maxConcurrency?: number
    browserPreflightRunner?: BrowserPreflightRunner
  },
): Promise<{ ok: boolean; report: string; results: CheckStepResult[] }> {
  const started = Date.now()
  const { steps, e2e, fix, serve, smokeSkipReason, noCache, budgetMs } = selection
  const plan = planCheckSteps(packages, {
    steps,
    e2e,
    fix,
    serve,
    smokeSkipReason,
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
  const browserPreflightCache: CoalescedBrowserPreflightEntry[] = []
  const browserPreflightRunner = options.browserPreflightRunner ?? preflightPlaywrightReadiness
  const useCache = noCache !== true
  const fingerprints = useCache ? computeWorkspaceFingerprints(root, packages) : null
  const verdictCache = useCache ? readVerdictCache(root) : null
  let cacheDirty = false
  const initialCacheSnapshots = new Map<ScriptCheckStep, StepCacheSnapshot>()
  const invalidationReasons = new Map<PlannedCheckStep, string>()
  let mutatingLintRan = false

  // Pre-compute fail-closed input snapshots BEFORE mutating extraEnv with ephemeral ports.
  if (useCache && fingerprints && verdictCache) {
    for (const step of plan.steps) {
      if (step.kind === 'serve' || step.kind === 'preflight-browser') continue
      const snapshot = computeStepCacheSnapshot(step, packages, fingerprints, { e2eFilter: e2e })
      if (snapshot) initialCacheSnapshots.set(step, snapshot)
    }
  }

  const reusedSteps = new Set<PlannedCheckStep>()
  const tryReuseStep = (step: PlannedCheckStep): boolean => {
    if (!useCache || !verdictCache) return false
    if (step.kind === 'serve' || step.kind === 'preflight-browser') return false
    const snapshot = mutatingLintRan
      ? computeStepCacheSnapshot(step, packages, computeWorkspaceFingerprints(root, packages), {
          e2eFilter: e2e,
        })
      : (initialCacheSnapshots.get(step) ?? null)
    const slot = stepCacheSlot(step)
    const cached = verdictCache.entries[slot]
    if (!snapshot) {
      if (cached && step.kind === 'build') {
        invalidationReasons.set(step, 'build output missing')
      }
      return false
    }
    if (!cached) return false
    if (cached.inputKey !== snapshot.key) {
      const reason = describeStepInvalidationReason(cached, snapshot)
      if (reason) invalidationReasons.set(step, reason)
      return false
    }
    reusedSteps.add(step)
    const reusedResult: CheckStepResult = {
      kind: step.kind,
      name: step.name,
      status: 'passed',
      durationMs: 0,
      errors: [],
      errorTotal: 0,
      reused: true,
      reuseReason: 'unchanged workspace inputs',
      ...(cached.summary ? { summary: cached.summary } : {}),
      ...(cached.manifest ? { manifest: cached.manifest } : {}),
      ...(cached.buildWarnings?.length ? { buildWarnings: cached.buildWarnings } : {}),
      logPath: cached.logPath,
    }
    options.onProgress?.({ type: 'start', step })
    results.set(step, reusedResult)
    options.onProgress?.({ type: 'finish', step, result: reusedResult })
    return true
  }

  // Stage 1: Run inexpensive cross-file static quality checks EARLY before launching expensive
  // builds, unit suites, E2E browser runs, or serve smoke checks.
  const precomputedQuality = new Map<PlannedCheckStep, StaticQualityResult>()
  let earlyQualityFailed = false
  if (!controller.signal.aborted) {
    for (const step of plan.steps) {
      if (step.kind !== 'lint') continue
      if (tryReuseStep(step)) continue
      if (step.fix === true || step.mutatesFiles === true) continue
      const quality = runStaticQualityChecks(root, step.dir)
      precomputedQuality.set(step, quality)
      if (quality.errors.length > 0) {
        earlyQualityFailed = true
      }
    }
  }

  // Defer expensive downstream steps when early static quality checks already found errors,
  // while still running lint and typecheck so the caller fixes all static + type errors in one pass.
  const deferredSteps = new Set<PlannedCheckStep>()
  if (earlyQualityFailed) {
    for (const step of plan.steps) {
      if (
        step.kind === 'build' ||
        step.kind === 'unit' ||
        step.kind === 'e2e' ||
        step.kind === 'serve'
      ) {
        deferredSteps.add(step)
        const deferredResult: CheckStepResult = {
          kind: step.kind,
          name: step.name,
          status: 'skipped',
          durationMs: 0,
          errors: [],
          errorTotal: 0,
          reason:
            'deferred: early static quality checks failed (fix quality errors before running build/tests)',
          logPath: '',
        }
        results.set(step, deferredResult)
      }
    }
  }

  const recordStepVerdict = (step: PlannedCheckStep, result: CheckStepResult): void => {
    if (!useCache || !verdictCache) return
    if (step.kind === 'serve' || step.kind === 'preflight-browser') return
    if (step.fix === true && step.kind !== 'e2e') return
    if (step.mutatesFiles === true && step.kind !== 'lint') return
    const slot = stepCacheSlot(step)
    if (result.status !== 'passed') {
      if (slot in verdictCache.entries) {
        delete verdictCache.entries[slot]
        cacheDirty = true
      }
      return
    }
    let snapshot: StepCacheSnapshot | null = initialCacheSnapshots.get(step) ?? null
    if (step.kind === 'build') {
      const postDigest = computeBuildOutputDigest(step.dir, step.outDirs ?? DEFAULT_BUILD_OUT_DIRS)
      if (!postDigest) return
      const freshFp = computeWorkspaceFingerprints(root, packages)
      snapshot = computeStepCacheSnapshot(step, packages, freshFp, {
        e2eFilter: e2e,
        overrideBuildOutput: postDigest,
      })
    } else if (step.kind === 'e2e' || step.mutatesFiles === true || mutatingLintRan) {
      const freshFp = computeWorkspaceFingerprints(root, packages)
      snapshot = computeStepCacheSnapshot(step, packages, freshFp, { e2eFilter: e2e })
    }
    if (!snapshot) return
    verdictCache.entries[slot] = {
      inputKey: snapshot.key,
      buckets: snapshot.buckets,
      ...(snapshot.sourceFiles ? { sourceFiles: snapshot.sourceFiles } : {}),
      ...(snapshot.configFiles ? { configFiles: snapshot.configFiles } : {}),
      kind: step.kind,
      name: step.name,
      ...(result.summary ? { summary: result.summary } : {}),
      ...(result.manifest ? { manifest: result.manifest } : {}),
      ...(result.buildWarnings?.length ? { buildWarnings: result.buildWarnings } : {}),
      logPath: result.logPath,
      cachedAt: Date.now(),
    }
    cacheDirty = true
  }

  const packagesByDir = new Map(packages.map((pkg) => [pkg.dir, pkg]))
  const hasParallelSteps =
    plan.steps.filter((s) => s.kind !== 'serve' && s.kind !== 'preflight-browser').length > 1

  const maxConcurrentHeavySteps = resolveMaxConcurrentCheckSteps(undefined, options.maxConcurrency)
  let activeHeavySteps = 0
  const heavyStepQueue: Array<() => void> = []
  const withHeavyStepSlot = async <T>(fn: () => Promise<T>): Promise<T> => {
    while (activeHeavySteps >= maxConcurrentHeavySteps) {
      await new Promise<void>((resolveSlot) => heavyStepQueue.push(resolveSlot))
    }
    activeHeavySteps++
    try {
      return await fn()
    } finally {
      activeHeavySteps--
      heavyStepQueue.shift()?.()
    }
  }

  const run = async (step: PlannedCheckStep): Promise<void> => {
    if (reusedSteps.has(step) || deferredSteps.has(step)) return
    if (tryReuseStep(step)) return
    if (step.kind === 'lint' && step.mutatesFiles === true) {
      mutatingLintRan = true
    }
    const execute = async (): Promise<void> => {
      if (reusedSteps.has(step) || deferredSteps.has(step)) return
      options.onProgress?.({ type: 'start', step })
      const stepStarted = Date.now()
      let result: CheckStepResult
      const execStep =
        hasParallelSteps && step.kind === 'unit'
          ? boundParallelVitestStep(step, packagesByDir.get(step.dir))
          : step
      try {
        result = await runStep(
          root,
          execStep,
          controller.signal,
          (text) => options.onProgress?.({ type: 'note', step, text }),
          options.sandboxMarkerPath,
          precomputedQuality.get(step),
          browserPreflightCache,
          browserPreflightRunner,
        )
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        result = {
          kind: step.kind,
          name: step.name,
          status: 'error',
          durationMs: Date.now() - stepStarted,
          errors: [clip(msg)],
          errorTotal: 1,
          logPath: step.logPath,
        }
      }
      const rerunReason = invalidationReasons.get(step)
      if (rerunReason) result.rerunReason = rerunReason
      results.set(step, result)
      recordStepVerdict(step, result)
      options.onProgress?.({ type: 'finish', step, result })
    }
    if (step.kind === 'serve' || step.kind === 'preflight-browser') {
      await execute()
      return
    }
    await withHeavyStepSlot(execute)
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
    step.kind !== 'preflight-browser' &&
    (step.cargo === true || step.kotlin === true || step.dotnet === true || step.flutter === true)
  const other = plan.steps.filter((step) => !usesSharedBuildDir(step))

  // When a lint step mutates workspace files (via `--fix`/`--write` on the command line or
  // inside its resolved npm script), let it finish writing files in that workspace before
  // compile/build/test steps read those same files.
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
      } else if (
        step.kind !== 'serve' &&
        step.kind !== 'preflight-browser' &&
        step.mutatesFiles === true
      ) {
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
      step.kind !== 'serve' &&
      step.kind !== 'preflight-browser' &&
      step.tauri === true &&
      builds.length > 0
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
  // Run `preflight-browser` before `e2e` so `runPreflightBrowserStep` populates
  // `browserPreflightCache` once and `runStep` reuses the exact same readiness verdict.
  const preflights = other
    .filter((step) => step.kind === 'preflight-browser')
    .map((step) => run(step))
  const preflightsDone = Promise.allSettled(preflights)
  // Wait for build, lint, and any explicit preflight-browser step before starting e2e: Playwright
  // creates and removes test-results/ during a run, which otherwise races eslint directory walks (ENOENT).
  const e2eReady = Promise.allSettled([buildsDone, lintsDone, preflightsDone])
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
    preflightsDone,
    ...serialized.map(({ done }) => done),
    ...other
      .filter(
        (step) =>
          step.kind !== 'build' &&
          step.kind !== 'lint' &&
          step.kind !== 'preflight-browser' &&
          !serialUnits.includes(step),
      )
      .map((step) => {
        if (step.kind === 'serve') return serveReady.then(() => run(step))
        if (step.kind === 'e2e') {
          return e2eReady.then(async () => {
            if (deferredSteps.has(step)) return
            // Try reuse BEFORE injecting random ephemeral ports so unchanged E2E passes can reuse.
            if (tryReuseStep(step)) return
            const builtInDir = [...results.entries()].some(
              ([otherStep, res]) =>
                otherStep.kind === 'build' && otherStep.dir === step.dir && res.status === 'passed',
            )
            const isolated = await resolveIsolatedE2EEnv(
              root,
              step,
              packages,
              options.sandboxMarkerPath,
            )
            step.extraEnv = {
              ...isolated.env,
              ...step.extraEnv,
              ...(builtInDir ? { MLCL_CHECK_BUILT: '1' } : {}),
            }
            try {
              return await run(step)
            } finally {
              isolated.cleanup?.()
            }
          })
        }
        if (step.kind === 'typecheck') {
          const matchingBuild = buildByDir.get(step.dir)
          if (matchingBuild?.step.typecheckFromBuild && !deferredSteps.has(matchingBuild.step)) {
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
                recordStepVerdict(step, credited)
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
  if (useCache && verdictCache && cacheDirty) {
    writeVerdictCache(root, verdictCache)
  }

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
  // Surface missing browser shared-library readiness early during standard checks
  // (e.g. default `typecheck,lint,build` when `e2e` was not requested) so agents see one concise
  // actionable diagnostic and log path BEFORE spawning custom Playwright commands that would dump
  // 34 KB of raw apt/Chromium logs. Read-only (`autoInstall: false`), never fails non-e2e checks.
  const hasBrowserStep = plan.steps.some(
    (step) => step.kind === 'e2e' || step.kind === 'preflight-browser',
  )
  if (!hasBrowserStep && !controller.signal.aborted) {
    const playwrightPkg =
      packages.find((pkg) => pkg.playwrightConfig !== null) ??
      packages.find((pkg) => hasAnyPlaywrightDependency(root, pkg.dir))
    if (playwrightPkg) {
      try {
        const probeSignal = AbortSignal.any([controller.signal, AbortSignal.timeout(5_000)])
        const readiness = await preflightPlaywrightReadiness(
          root,
          { dir: playwrightPkg.dir },
          probeSignal,
          () => {},
          {
            sandboxMarkerPath: options.sandboxMarkerPath,
            autoInstall: false,
          },
        )
        if (readiness && !readiness.ok && readiness.reason === 'missing-libs') {
          const readinessLogPath = join(checkLogDir(root), 'browser-readiness.log')
          try {
            mkdirSync(dirname(readinessLogPath), { recursive: true })
            writeFileSync(readinessLogPath, `${readiness.detail}\n`)
          } catch (_error) {
            // Best-effort log persistence; concise diagnostic still surfaces below.
          }
          const targetStep =
            all.find((s) => s.kind === 'build' && s.status !== 'skipped') ??
            all.find((s) => s.status !== 'skipped')
          if (targetStep) {
            const advisory = `Browser readiness: ${readiness.diagnostic} (details: ${readinessLogPath})`
            targetStep.buildWarnings = [...(targetStep.buildWarnings ?? []), advisory]
          }
        }
      } catch (_error) {
        // Best-effort readiness advisory never blocks or crashes non-e2e checks.
      }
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
