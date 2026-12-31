/**
 * Generic host-environment prerequisite inspection and quiet one-shot repair for Molecule
 * projects (`mlcl doctor [--fix]`).
 *
 * Detects host-level requirements declared or implied by the project outside `npm install`:
 * - Node.js engine requirements (`engines.node`)
 * - Non-JS backend/mobile toolchains (`uv`/Python, `go`, `cargo`/Rust, `java`, `php`/`composer`,
 *   `ruby`/`bundle`, `elixir`/`mix`, `dotnet`, `flutter`, `swift`)
 * - Native `.node` addon Linux shared libraries (`ldd`)
 * - Browser E2E runtimes (browser binaries + Linux shared libraries)
 *
 * Repair actions redirect verbose installer output (`apt-get`, `playwright install`, `uv sync`)
 * into `<root>/node_modules/.cache/mlcl-doctor/<id>.log` so callers see one concise status line
 * instead of tens of kilobytes of package-manager output. Never prompts for interactive `sudo`.
 *
 * @module
 */

import { execFile } from 'node:child_process'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'

import { CLI_COMMAND } from '#cli-command'

import {
  type CheckPackage,
  detectConfiguredPlaywrightBrowsers,
  discoverPackages,
  resolveEffectiveE2EProvider,
} from './check.js'
import {
  extractMissingPlaywrightSharedLibs,
  formatBoundedInstallDepsCommand,
} from './check-serve.js'

/** Outcome status for one host prerequisite check or repair. */
export type HostPrerequisiteStatus = 'ok' | 'missing' | 'fixed' | 'needs-admin' | 'error'

/** Structured result for one host prerequisite probe. */
export interface HostPrerequisiteResult {
  id: string
  label: string
  status: HostPrerequisiteStatus
  summary: string
  fixCommand?: string
  logPath?: string
  missingItems?: string[]
}

/** Command execution result returned by {@link HostPrerequisiteDeps.runCommand}. */
export interface HostCommandResult {
  exitCode: number
  stdout: string
  stderr: string
  error?: string
}

/** Injectable system dependencies for deterministic unit testing. */
export interface HostPrerequisiteDeps {
  platform: NodeJS.Platform
  arch?: string
  isGlibc?: boolean
  nodeVersion: string
  env: NodeJS.ProcessEnv
  uid?: number | null
  runCommand: (
    file: string,
    args: readonly string[],
    options: { cwd: string; timeoutMs: number; env?: NodeJS.ProcessEnv },
  ) => Promise<HostCommandResult>
  commandOnPath: (binary: string, env: NodeJS.ProcessEnv) => Promise<boolean>
  canRunPrivileged: (cwd: string, env: NodeJS.ProcessEnv) => Promise<boolean>
}

/** Shared context passed to every host prerequisite probe. */
export interface HostPrerequisiteContext {
  root: string
  packages: readonly CheckPackage[]
  logDir: string
  deps: HostPrerequisiteDeps
}

/** Extensible host prerequisite probe contract. */
export interface HostPrerequisiteProbe {
  readonly id: string
  readonly label: string
  appliesTo(ctx: HostPrerequisiteContext): boolean
  check(ctx: HostPrerequisiteContext): Promise<HostPrerequisiteResult>
  repair?(ctx: HostPrerequisiteContext): Promise<HostPrerequisiteResult>
}

/** Options for {@link checkHostPrerequisites}. */
export interface HostPrerequisiteOptions {
  /** Attempt quiet, non-interactive repairs for missing prerequisites. */
  fix?: boolean
  /** Restrict checks to specific probe IDs (e.g. `['browser-runtime']`). */
  only?: readonly string[]
  /** Optional custom probes (defaults to {@link DEFAULT_HOST_PREREQUISITE_PROBES}). */
  probes?: readonly HostPrerequisiteProbe[]
  /** Optional pre-discovered workspace packages. */
  packages?: readonly CheckPackage[]
  /** Injectable OS seam for testing. */
  deps?: Partial<HostPrerequisiteDeps>
}

/** Full report returned by {@link checkHostPrerequisites}. */
export interface HostPrerequisiteReport {
  ok: boolean
  root: string
  results: HostPrerequisiteResult[]
}

/** Directory where quiet repair logs are persisted (always under ignored `node_modules/.cache`). */
export const doctorLogDir = (root: string): string =>
  join(root, 'node_modules', '.cache', 'mlcl-doctor')

function execFileCapture(
  file: string,
  args: readonly string[],
  options: { cwd: string; timeoutMs: number; env?: NodeJS.ProcessEnv },
): Promise<HostCommandResult> {
  return new Promise((resolvePromise) => {
    execFile(
      file,
      [...args],
      {
        cwd: options.cwd,
        env: options.env ?? process.env,
        timeout: options.timeoutMs,
        maxBuffer: 8 * 1024 * 1024,
      },
      (err, stdout, stderr) => {
        const outStr = typeof stdout === 'string' ? stdout : String(stdout ?? '')
        const errStr = typeof stderr === 'string' ? stderr : String(stderr ?? '')
        if (!err) {
          resolvePromise({ exitCode: 0, stdout: outStr, stderr: errStr })
          return
        }
        const code =
          typeof (err as NodeJS.ErrnoException & { code?: unknown }).code === 'number'
            ? Number((err as { code: number }).code)
            : 1
        resolvePromise({
          exitCode: code,
          stdout: outStr,
          stderr: errStr,
          error: err.message,
        })
      },
    )
  })
}

async function defaultCommandOnPath(binary: string, env: NodeJS.ProcessEnv): Promise<boolean> {
  const res = await execFileCapture(process.platform === 'win32' ? 'where' : 'which', [binary], {
    cwd: process.cwd(),
    timeoutMs: 3_000,
    env,
  })
  return res.exitCode === 0 && res.stdout.trim().length > 0
}

async function defaultCanRunPrivileged(cwd: string, env: NodeJS.ProcessEnv): Promise<boolean> {
  if (typeof process.getuid === 'function' && process.getuid() === 0) return true
  if (process.platform === 'win32') return false
  const res = await execFileCapture('sudo', ['-n', 'true'], { cwd, timeoutMs: 2_500, env })
  return res.exitCode === 0
}

function detectHostGlibc(): boolean {
  try {
    const report = process.report?.getReport?.() as
      { header?: { glibcVersionRuntime?: string } } | undefined
    return Boolean(report?.header?.glibcVersionRuntime)
  } catch (_error) {
    // Fall back to glibc when runtime report inspection is unavailable.
    return true
  }
}

function defaultDeps(overrides?: Partial<HostPrerequisiteDeps>): HostPrerequisiteDeps {
  return {
    platform: overrides?.platform ?? process.platform,
    arch: overrides?.arch ?? process.arch,
    isGlibc: overrides?.isGlibc !== undefined ? overrides.isGlibc : detectHostGlibc(),
    nodeVersion: overrides?.nodeVersion ?? process.version,
    env: overrides?.env ?? process.env,
    uid: overrides?.uid !== undefined ? overrides.uid : (process.getuid?.() ?? null),
    runCommand: overrides?.runCommand ?? execFileCapture,
    commandOnPath: overrides?.commandOnPath ?? defaultCommandOnPath,
    canRunPrivileged: overrides?.canRunPrivileged ?? defaultCanRunPrivileged,
  }
}

function appendLog(logPath: string, heading: string, res: HostCommandResult): void {
  mkdirSync(dirname(logPath), { recursive: true })
  const block = [
    `=== ${heading} (exit=${res.exitCode}) ===`,
    res.stdout.trim(),
    res.stderr.trim(),
    res.error && !res.stderr.includes(res.error) ? `error: ${res.error}` : '',
    '',
  ]
    .filter(Boolean)
    .join('\n')
  appendFileSync(logPath, `${block}\n`, 'utf8')
}

function resetLog(logPath: string): void {
  mkdirSync(dirname(logPath), { recursive: true })
  writeFileSync(logPath, '', 'utf8')
}

function parseMinMajor(range: string): number | null {
  const m = /(?:>=|\^|~)?\s*v?(\d+)(?:\.\d+)?/.exec(range.trim())
  return m ? Number(m[1]) : null
}

function readPackageJson(dir: string): Record<string, unknown> | null {
  const file = join(dir, 'package.json')
  if (!existsSync(file)) return null
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
  } catch (_error) {
    // Unreadable or malformed package.json: treat as absent for prerequisite probing.
    return null
  }
}

function declaresAnyDependency(dir: string, names: readonly string[]): boolean {
  const pkg = readPackageJson(dir)
  if (!pkg) return false
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies'] as const) {
    const map = pkg[field]
    if (!map || typeof map !== 'object') continue
    for (const name of names) {
      if (Object.hasOwn(map, name)) return true
    }
  }
  return false
}

const NODE_RUNTIME_PROBE: HostPrerequisiteProbe = {
  id: 'node-runtime',
  label: 'Node.js runtime',
  appliesTo(ctx) {
    const pkg = readPackageJson(ctx.root)
    const engines = pkg?.engines as { node?: unknown } | undefined
    return typeof engines?.node === 'string' && engines.node.trim().length > 0
  },
  async check(ctx) {
    const pkg = readPackageJson(ctx.root)
    const required = String((pkg?.engines as { node?: string } | undefined)?.node ?? '').trim()
    const minMajor = parseMinMajor(required)
    const currentMajor = Number(ctx.deps.nodeVersion.replace(/^v/, '').split('.')[0] ?? '0')
    if (minMajor !== null && currentMajor < minMajor) {
      return {
        id: this.id,
        label: this.label,
        status: 'missing',
        summary: `Node.js ${ctx.deps.nodeVersion} does not satisfy engines.node (${required}).`,
        fixCommand: `Install Node.js ${minMajor}+ (e.g. via nvm, fnm, or nodejs.org).`,
      }
    }
    return {
      id: this.id,
      label: this.label,
      status: 'ok',
      summary: `Node.js ${ctx.deps.nodeVersion} satisfies ${required}.`,
    }
  },
}

interface ToolchainSpec {
  match: (pkg: CheckPackage) => boolean
  binaries: readonly string[]
  name: string
  hint: string
  canUvSync?: boolean
}

const TOOLCHAIN_SPECS: readonly ToolchainSpec[] = [
  {
    match: (p) => Boolean(p.python),
    binaries: ['uv'],
    name: 'Python (uv)',
    hint: 'Install uv (https://docs.astral.sh/uv/) and run `uv sync --locked`.',
    canUvSync: true,
  },
  {
    match: (p) => Boolean(p.go),
    binaries: ['go'],
    name: 'Go',
    hint: 'Install Go (https://go.dev/dl/).',
  },
  {
    match: (p) => p.runtime === 'rust',
    binaries: ['cargo'],
    name: 'Rust (cargo)',
    hint: 'Install Rust via rustup (https://rustup.rs/).',
  },
  {
    match: (p) => p.runtime === 'java',
    binaries: ['java'],
    name: 'Java',
    hint: 'Install a JDK (Java 21+).',
  },
  {
    match: (p) => p.runtime === 'php',
    binaries: ['php', 'composer'],
    name: 'PHP (php, composer)',
    hint: 'Install PHP and Composer.',
  },
  {
    match: (p) => p.runtime === 'ruby',
    binaries: ['ruby', 'bundle'],
    name: 'Ruby (ruby, bundle)',
    hint: 'Install Ruby and Bundler.',
  },
  {
    match: (p) => p.runtime === 'elixir',
    binaries: ['elixir', 'mix'],
    name: 'Elixir (elixir, mix)',
    hint: 'Install Elixir and Mix.',
  },
  {
    match: (p) => p.runtime === 'csharp',
    binaries: ['dotnet'],
    name: '.NET (dotnet)',
    hint: 'Install the .NET SDK.',
  },
  {
    match: (p) => p.runtime === 'kotlin',
    binaries: ['java'],
    name: 'Kotlin (JDK)',
    hint: 'Install a JDK for Gradle.',
  },
  {
    match: (p) => p.runtime === 'flutter',
    binaries: ['flutter', 'dart'],
    name: 'Flutter',
    hint: 'Install the Flutter SDK.',
  },
  {
    match: (p) => p.runtime === 'swift',
    binaries: ['swift'],
    name: 'Swift',
    hint: 'Install the Swift toolchain.',
  },
]

const PROJECT_TOOLCHAIN_PROBE: HostPrerequisiteProbe = {
  id: 'project-toolchain',
  label: 'Project toolchain',
  appliesTo(ctx) {
    return ctx.packages.some((p) => TOOLCHAIN_SPECS.some((spec) => spec.match(p)))
  },
  async check(ctx) {
    const matched = TOOLCHAIN_SPECS.filter((spec) => ctx.packages.some((p) => spec.match(p)))
    const missingBins: string[] = []
    const hints: string[] = []
    for (const spec of matched) {
      for (const bin of spec.binaries) {
        const present = await ctx.deps.commandOnPath(bin, ctx.deps.env)
        if (!present && !missingBins.includes(bin)) {
          missingBins.push(bin)
          if (!hints.includes(spec.hint)) hints.push(spec.hint)
        }
      }
    }
    if (missingBins.length > 0) {
      return {
        id: this.id,
        label: this.label,
        status: 'missing',
        summary: `Missing required toolchain binary: ${missingBins.join(', ')}.`,
        missingItems: missingBins,
        fixCommand: hints.join(' '),
      }
    }
    return {
      id: this.id,
      label: this.label,
      status: 'ok',
      summary: `Toolchain ready (${matched.map((s) => s.name).join(', ')}).`,
    }
  },
}

const NATIVE_ADDON_PACKAGES = ['better-sqlite3', 'sharp', 'canvas', '@parcel/watcher'] as const

const FOREIGN_OS_TOKENS = new Set([
  'darwin',
  'macos',
  'win32',
  'windows',
  'freebsd',
  'openbsd',
  'android',
  'ios',
  'sunos',
])

const ARCH_FAMILIES: Record<string, string> = {
  x64: 'x64',
  x86_64: 'x64',
  amd64: 'x64',
  arm64: 'arm64',
  aarch64: 'arm64',
  arm: 'arm',
  armv6: 'arm',
  armv7: 'arm',
  armhf: 'arm',
  ia32: 'ia32',
  x86: 'ia32',
  i386: 'ia32',
  i686: 'ia32',
  ppc64: 'ppc64',
  ppc64le: 'ppc64',
  s390x: 's390x',
  riscv64: 'riscv64',
  loong64: 'loong64',
}

function isCompatibleLinuxNativeAddon(
  relPath: string,
  hostArch: string,
  hostIsGlibc: boolean,
): boolean {
  const normalized = relPath.replace(/\\/g, '/').toLowerCase()
  const tokens = normalized.split(/[/._-]+/).filter(Boolean)
  for (const tok of tokens) {
    if (FOREIGN_OS_TOKENS.has(tok)) return false
  }
  const hostFamily = ARCH_FAMILIES[hostArch.toLowerCase()] ?? hostArch.toLowerCase()
  const matchedArches = new Set<string>()
  for (const tok of tokens) {
    const fam = ARCH_FAMILIES[tok]
    if (fam) matchedArches.add(fam)
  }
  if (matchedArches.size > 0 && !matchedArches.has(hostFamily)) return false

  const targetsMusl = tokens.some((t) => t === 'musl' || t === 'linuxmusl' || t === 'alpine')
  const targetsGlibc = tokens.some((t) => t === 'glibc' || t === 'gnu' || t === 'linuxgnu')
  if (hostIsGlibc && targetsMusl && !targetsGlibc) return false
  if (!hostIsGlibc && targetsGlibc && !targetsMusl) return false
  return true
}

function findNativeAddonBinaries(
  root: string,
  hostArch: string = process.arch,
  hostIsGlibc: boolean = true,
): string[] {
  const found: string[] = []
  const nodeModulesDir = join(root, 'node_modules')
  if (!existsSync(nodeModulesDir)) return found
  const visit = (dir: string, depth: number): void => {
    if (depth > 4 || found.length >= 8) return
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch (_error) {
      // Skip unreadable directories inside node_modules.
      return
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      const full = join(dir, entry.name)
      if (entry.isFile() && entry.name.endsWith('.node')) {
        const rel = relative(nodeModulesDir, full)
        if (!isCompatibleLinuxNativeAddon(rel, hostArch, hostIsGlibc)) continue
        found.push(full)
        if (found.length >= 8) return
      } else if (entry.isDirectory() && entry.name !== 'node_modules') {
        visit(full, depth + 1)
      }
    }
  }
  for (const pkgName of NATIVE_ADDON_PACKAGES) {
    const pkgDir = join(nodeModulesDir, ...pkgName.split('/'))
    if (existsSync(pkgDir)) visit(pkgDir, 0)
  }
  return found
}

const NATIVE_SHARED_LIBS_PROBE: HostPrerequisiteProbe = {
  id: 'native-shared-libs',
  label: 'Native addon shared libraries',
  appliesTo(ctx) {
    if (ctx.deps.platform !== 'linux') return false
    return (
      findNativeAddonBinaries(ctx.root, ctx.deps.arch ?? process.arch, ctx.deps.isGlibc ?? true)
        .length > 0
    )
  },
  async check(ctx) {
    const binaries = findNativeAddonBinaries(
      ctx.root,
      ctx.deps.arch ?? process.arch,
      ctx.deps.isGlibc ?? true,
    )
    const missingLibs: string[] = []
    for (const binPath of binaries) {
      const res = await ctx.deps.runCommand('ldd', [binPath], {
        cwd: ctx.root,
        timeoutMs: 5_000,
        env: ctx.deps.env,
      })
      const combined = `${res.stdout}\n${res.stderr}`
      for (const lib of extractMissingPlaywrightSharedLibs(combined)) {
        if (!missingLibs.includes(lib)) missingLibs.push(lib)
      }
    }
    if (missingLibs.length > 0) {
      return {
        id: this.id,
        label: this.label,
        status: 'needs-admin',
        summary: `Native Node addon is missing Linux shared libraries (${missingLibs.slice(0, 4).join(', ')}).`,
        missingItems: missingLibs,
        fixCommand: 'Install the missing OS shared libraries for your distro and re-run checks.',
      }
    }
    return {
      id: this.id,
      label: this.label,
      status: 'ok',
      summary: `Verified Linux shared libraries for ${binaries.length} native addon binary(ies).`,
    }
  },
}

const PLAYWRIGHT_DEP_NAMES = [
  '@playwright/test',
  'playwright',
  'playwright-core',
  '@molecule/app-e2e-playwright',
] as const

function playwrightPackageDirs(ctx: HostPrerequisiteContext): string[] {
  const dirs = new Set<string>()
  for (const pkg of ctx.packages) {
    if (pkg.playwrightConfig || declaresAnyDependency(pkg.dir, PLAYWRIGHT_DEP_NAMES)) {
      dirs.add(pkg.dir)
    }
  }
  if (declaresAnyDependency(ctx.root, PLAYWRIGHT_DEP_NAMES)) dirs.add(ctx.root)
  return [...dirs]
}

function findPlaywrightBrowserExecutables(
  root: string,
  dirs: readonly string[],
  browserName: string,
  env: NodeJS.ProcessEnv,
): string[] {
  const found = new Set<string>()
  const candidateDirs = [...new Set([...dirs, root])]
  for (const dir of candidateDirs) {
    const pkgJson = join(dir, 'package.json')
    if (!existsSync(pkgJson)) continue
    let req: NodeRequire
    try {
      req = createRequire(pkgJson)
    } catch (_error) {
      // Skip directories whose package.json cannot initialize createRequire.
      continue
    }
    for (const pkgName of ['playwright-core', 'playwright', '@playwright/test']) {
      try {
        const mod = req(pkgName) as Record<string, { executablePath?: () => string }>
        const execPath = mod?.[browserName]?.executablePath?.()
        if (typeof execPath === 'string' && execPath.trim() && existsSync(execPath)) {
          found.add(execPath)
        }
      } catch (_error) {
        // Try next package or workspace dir.
      }
    }
  }

  // Also detect chromium-headless-shell binaries under PLAYWRIGHT_BROWSERS_PATH or
  // ~/.cache/ms-playwright when `playwright install --only-shell chromium` was used.
  const fromEnv = env.PLAYWRIGHT_BROWSERS_PATH?.trim()
  const cacheDir =
    fromEnv && fromEnv !== '0'
      ? fromEnv
      : join(env.HOME?.trim() || homedir(), '.cache', 'ms-playwright')
  if (existsSync(cacheDir)) {
    try {
      const entries = readdirSync(cacheDir)
      const prefix =
        browserName === 'chromium'
          ? /^chromium(?:_headless_shell)?-\d+$/
          : new RegExp(`^${browserName}-\\d+$`)
      for (const entry of entries) {
        if (!prefix.test(entry)) continue
        const base = join(cacheDir, entry)
        const probes =
          browserName === 'chromium'
            ? [
                join(base, 'chrome-headless-shell-linux64', 'chrome-headless-shell'),
                join(base, 'chrome-headless-shell-linux-arm64', 'chrome-headless-shell'),
                join(base, 'chrome-linux', 'chrome'),
                join(base, 'chrome-linux64', 'chrome'),
                join(base, 'chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
              ]
            : browserName === 'firefox'
              ? [join(base, 'firefox', 'firefox')]
              : [join(base, 'pw_run.sh'), join(base, 'minibrowser-gtk', 'MiniBrowser')]
        for (const p of probes) {
          if (existsSync(p)) found.add(p)
        }
      }
    } catch (_error) {
      // Ignore unreadable browser cache directory.
    }
  }

  return [...found]
}

function targetBrowsersForContext(ctx: HostPrerequisiteContext): string[] {
  const explicit = ctx.deps.env.MOL_E2E_BROWSER?.trim()
  if (explicit) return [explicit]
  const detected = new Set<string>()
  for (const pkg of ctx.packages) {
    if (!pkg.playwrightConfig) continue
    for (const browser of detectConfiguredPlaywrightBrowsers(pkg.dir, ctx.root)) {
      detected.add(browser)
    }
  }
  return detected.size > 0 ? [...detected] : ['chromium']
}

async function probeBrowserMissingLibs(
  ctx: HostPrerequisiteContext,
  executables: readonly string[],
): Promise<string[]> {
  if (ctx.deps.platform !== 'linux' || executables.length === 0) return []
  const missing: string[] = []
  for (const execPath of executables) {
    const res = await ctx.deps.runCommand('ldd', [execPath], {
      cwd: ctx.root,
      timeoutMs: 5_000,
      env: ctx.deps.env,
    })
    const combined = `${res.stdout}\n${res.stderr}`
    for (const lib of extractMissingPlaywrightSharedLibs(combined)) {
      if (!missing.includes(lib)) missing.push(lib)
    }
  }
  return missing
}

function resolvePlaywrightBin(
  root: string,
  dirs: readonly string[],
): { file: string; prefixArgs: string[] } {
  for (const dir of [...dirs, root]) {
    const localBin = join(dir, 'node_modules', '.bin', 'playwright')
    if (existsSync(localBin)) return { file: localBin, prefixArgs: [] }
  }
  return { file: 'npx', prefixArgs: ['--no-install', '--loglevel=notice', 'playwright'] }
}

const BROWSER_RUNTIME_PROBE: HostPrerequisiteProbe = {
  id: 'browser-runtime',
  label: 'Browser E2E runtime',
  appliesTo(ctx) {
    if (resolveEffectiveE2EProvider(ctx.deps.env) !== 'playwright') return false
    return playwrightPackageDirs(ctx).length > 0
  },
  async check(ctx) {
    const dirs = playwrightPackageDirs(ctx)
    const browsers = targetBrowsersForContext(ctx)
    const missingBinaries: string[] = []
    const missingLibs: string[] = []

    for (const browser of browsers) {
      const execs = findPlaywrightBrowserExecutables(ctx.root, dirs, browser, ctx.deps.env)
      if (execs.length === 0) {
        missingBinaries.push(browser)
        continue
      }
      const libs = await probeBrowserMissingLibs(ctx, execs)
      for (const lib of libs) {
        if (!missingLibs.includes(lib)) missingLibs.push(lib)
      }
    }

    if (missingBinaries.length > 0) {
      return {
        id: this.id,
        label: this.label,
        status: 'missing',
        summary: `Browser binary not installed (${missingBinaries.join(', ')}).`,
        missingItems: missingBinaries,
        fixCommand: `${CLI_COMMAND} doctor --fix`,
      }
    }

    if (missingLibs.length > 0) {
      return {
        id: this.id,
        label: this.label,
        status: 'missing',
        summary: `Browser runtime (${browsers.join(', ')}) is missing Linux shared libraries (${missingLibs.slice(0, 4).join(', ')}).`,
        missingItems: missingLibs,
        fixCommand: `${CLI_COMMAND} doctor --fix`,
      }
    }

    return {
      id: this.id,
      label: this.label,
      status: 'ok',
      summary: `Browser runtime ready (${browsers.join(', ')}).`,
    }
  },
  async repair(ctx) {
    const dirs = playwrightPackageDirs(ctx)
    const workDir = dirs[0] ?? ctx.root
    const browsers = targetBrowsersForContext(ctx)
    const logPath = join(ctx.logDir, `${this.id}.log`)
    resetLog(logPath)
    const pw = resolvePlaywrightBin(ctx.root, dirs)
    let installedAnyBinary = false
    let installedAnyDeps = false

    for (const browser of browsers) {
      let execs = findPlaywrightBrowserExecutables(ctx.root, dirs, browser, ctx.deps.env)
      if (execs.length === 0) {
        const installArgs = [
          ...pw.prefixArgs,
          'install',
          ...(browser === 'chromium' ? ['--only-shell', browser] : [browser]),
        ]
        const installRes = await ctx.deps.runCommand(pw.file, installArgs, {
          cwd: workDir,
          timeoutMs: 180_000,
          env: ctx.deps.env,
        })
        appendLog(logPath, `${pw.file} ${installArgs.join(' ')}`, installRes)
        if (installRes.exitCode !== 0) {
          return {
            id: this.id,
            label: this.label,
            status: 'error',
            summary: `Failed to install ${browser} browser binary (see ${relative(ctx.root, logPath) || logPath}).`,
            logPath,
            fixCommand: `npx --no-install playwright install ${browser}`,
          }
        }
        installedAnyBinary = true
        execs = findPlaywrightBrowserExecutables(ctx.root, dirs, browser, ctx.deps.env)
      }

      if (ctx.deps.platform === 'linux') {
        const missingLibs = await probeBrowserMissingLibs(ctx, execs)
        if (missingLibs.length > 0) {
          const privileged = await ctx.deps.canRunPrivileged(workDir, ctx.deps.env)
          if (!privileged) {
            const bounded = formatBoundedInstallDepsCommand(
              `sudo npx playwright install-deps ${browser}`,
            )
            return {
              id: this.id,
              label: this.label,
              status: 'needs-admin',
              summary: `Browser ${browser} needs Linux OS libraries (${missingLibs.slice(0, 4).join(', ')}). Administrator privileges are required.`,
              missingItems: missingLibs,
              fixCommand: bounded,
              logPath,
            }
          }
          const isRoot = ctx.deps.uid === 0
          const depsFile = isRoot ? pw.file : 'sudo'
          const depsArgs = isRoot
            ? [...pw.prefixArgs, 'install-deps', browser]
            : ['-n', pw.file, ...pw.prefixArgs, 'install-deps', browser]
          const depsRes = await ctx.deps.runCommand(depsFile, depsArgs, {
            cwd: workDir,
            timeoutMs: 240_000,
            env: { ...ctx.deps.env, DEBIAN_FRONTEND: 'noninteractive' },
          })
          appendLog(logPath, `${depsFile} ${depsArgs.join(' ')}`, depsRes)
          if (depsRes.exitCode !== 0) {
            return {
              id: this.id,
              label: this.label,
              status: 'error',
              summary: `Failed to install Linux OS libraries for ${browser} (see ${relative(ctx.root, logPath) || logPath}).`,
              missingItems: missingLibs,
              logPath,
              fixCommand: formatBoundedInstallDepsCommand(
                `sudo npx playwright install-deps ${browser}`,
              ),
            }
          }
          installedAnyDeps = true
          const remaining = await probeBrowserMissingLibs(ctx, execs)
          if (remaining.length > 0) {
            return {
              id: this.id,
              label: this.label,
              status: 'error',
              summary: `Linux libraries still missing after install-deps (${remaining.slice(0, 4).join(', ')}).`,
              missingItems: remaining,
              logPath,
            }
          }
        }
      }
    }

    const actions = [
      installedAnyBinary ? 'browser binary' : null,
      installedAnyDeps ? 'Linux OS shared libraries' : null,
    ].filter(Boolean)
    return {
      id: this.id,
      label: this.label,
      status: actions.length > 0 ? 'fixed' : 'ok',
      summary:
        actions.length > 0
          ? `Installed ${actions.join(' and ')} for ${browsers.join(', ')} (log: ${relative(ctx.root, logPath) || logPath}).`
          : `Browser runtime ready (${browsers.join(', ')}).`,
      ...(actions.length > 0 ? { logPath } : {}),
    }
  },
}

/** Default ordered set of generic host prerequisite probes. */
export const DEFAULT_HOST_PREREQUISITE_PROBES: readonly HostPrerequisiteProbe[] = [
  NODE_RUNTIME_PROBE,
  PROJECT_TOOLCHAIN_PROBE,
  NATIVE_SHARED_LIBS_PROBE,
  BROWSER_RUNTIME_PROBE,
]

/**
 * Inspect (and optionally repair) all applicable host-level prerequisites for a project root.
 */
export async function checkHostPrerequisites(
  root: string,
  options: HostPrerequisiteOptions = {},
): Promise<HostPrerequisiteReport> {
  const absRoot = resolve(root)
  const deps = defaultDeps(options.deps)
  const packages = options.packages ?? discoverPackages(absRoot)
  const ctx: HostPrerequisiteContext = {
    root: absRoot,
    packages,
    logDir: doctorLogDir(absRoot),
    deps,
  }
  const onlySet = options.only?.length ? new Set(options.only) : null
  const probes = (options.probes ?? DEFAULT_HOST_PREREQUISITE_PROBES).filter(
    (probe) => (!onlySet || onlySet.has(probe.id)) && probe.appliesTo(ctx),
  )

  const results: HostPrerequisiteResult[] = []
  for (const probe of probes) {
    const initial = await probe.check(ctx)
    if (options.fix && initial.status === 'missing' && typeof probe.repair === 'function') {
      results.push(await probe.repair(ctx))
    } else {
      results.push(initial)
    }
  }

  const ok = results.every((r) => r.status === 'ok' || r.status === 'fixed')
  return { ok, root: absRoot, results }
}

/**
 * Format a compact single-line summary of any missing host prerequisites for scaffold/add output,
 * or `null` when every applicable prerequisite is satisfied (zero overhead on healthy machines).
 */
export function formatMissingHostPrerequisitesHint(
  report: HostPrerequisiteReport,
  cliCommand: string = CLI_COMMAND,
): string | null {
  const failed = report.results.filter((r) => r.status !== 'ok' && r.status !== 'fixed')
  if (failed.length === 0) return null
  const names = failed.map((r) => `${r.id} (${r.summary.replace(/\.$/, '')})`).join('; ')
  return `Missing host prerequisite(s): ${names}. Run \`${cliCommand} doctor --fix\` (quiet one-shot setup; logs under node_modules/.cache/mlcl-doctor/).`
}
