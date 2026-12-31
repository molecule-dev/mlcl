// GENERATED FILE — DO NOT EDIT.
//
// Byte-for-byte copy of `mlcl/src/lib/package-contract-resolver.ts`, made standalone so this package keeps its own
// build and deploy closure. Regenerate after ANY edit to the owner:
//   node scripts/generate-mcp-package-docs.mjs
// Drift fails src/lib/__tests__/mcp-doc-owner-drift.test.ts.

/**
 * Canonical installed-version TypeScript contract resolver shared by CLI, MCP, and IDE.
 *
 * Uses the TypeScript compiler and type checker over confined installed package
 * declaration files (`.d.ts`, `.d.mts`, `.d.cts`, and `package.json`) to resolve:
 * - Installed package `exports`, `types`, `typings`, `imports` (`#...`), and subpaths
 * - Re-exports, aliases, overloaded functions, classes, hooks, and components
 * - Cross-package types, mapped/utility types (e.g. `WithNodes<Core.FormProps, 'children'>`),
 *   and indexed provider methods (e.g. `I18nProvider['formatDate']`)
 * - Bounded transitive traversal with cycle detection, whole declarations, explicit
 *   omission/unresolved-type reporting, and content-hash caching.
 *
 * Loads `typescript` at runtime with a fallback to `ts-morph`'s bundled `ts` so the
 * exact same module runs inside `mlcl`, standalone `molecule-mcp`, and `molecule-dev`.
 *
 * @module
 */

import { createHash } from 'node:crypto'
import * as fs from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

import type * as tsTypes from 'typescript'

import {
  buildDocScopeKey,
  CONTRACT_DEFAULT_MAX_AUTO_SYMBOLS,
  CONTRACT_DEFAULT_MAX_DEPTH,
  CONTRACT_DEFAULT_MAX_REFERENCED_TYPES,
  CONTRACT_HARD_MAX_DEPTH,
  CONTRACT_HARD_MAX_REFERENCED_TYPES,
  type ContractDiagnostic,
  type ContractInheritedGroup,
  type ContractMemberSummary,
  type ContractReferencedType,
  type ContractSymbol,
  type ContractSymbolKind,
  extractImportSpecifiersFromCode,
  extractQuickStartImportSymbols,
  findClosestSymbols,
  FRAMEWORK_PLUMBING_TYPE_NAMES,
  isExampleCompatibleWithTarget,
  normalizePackageSpecifier,
  type PackageContract,
  type PackageContractRequest,
  type PackageContractSource,
  stripCommentEmDashes,
  stripEmDashes,
} from './package-contract.js'
import { extractSubpathDocSection } from './package-doc-view.js'
import {
  type InstalledWiringVerificationOptions,
  verifyWiringInfoAgainstInstalledExports,
} from './package-wiring-plan.js'

type TS = typeof tsTypes

/** Default package.json export conditions checked in priority order. */
export const DEFAULT_EXPORT_CONDITIONS: readonly string[] = [
  'types',
  'browser',
  'import',
  'node',
  'default',
]

const MAX_PROGRAM_FILES = 400
const MAX_PROGRAM_BYTES = 12 * 1024 * 1024
const MAX_SINGLE_FILE_BYTES = 1_500_000
const MAX_PACKAGE_JSON_BYTES = 512 * 1024
const MAX_README_BYTES = 512 * 1024
/** Maximum character budget for heuristic inferred runtime behavior notes. */
const MAX_BEHAVIOR_NOTES_CHARS = 860

/** Maximum character budget when a package authors an explicit `Behavioral Guarantees` section. */
const MAX_STRUCTURED_BEHAVIOR_NOTES_CHARS = 1_600
const ACTIVE_INSTALL_STALE_MS = 90_000
const DEFAULT_INSTALL_WAIT_MS = 10_000
const DEFAULT_INSTALL_POLL_MS = 120
const MAX_DEP_PACKAGES = 48
const MAX_PROGRAM_CACHE_ENTRIES = 64
const MAX_CONTRACT_CACHE_ENTRIES = 128
const MAX_DECL_MEMBERS_FULL = 24
const MAX_DECL_CHARS_FULL = 1_500
const MAX_DECL_CHARS_WITH_DOCS = 2_400

const VIRTUAL_LIB_PATH = '/__molecule_contract_virtual__/lib.contract.d.ts'
const VIRTUAL_REACT_PATH = '/__molecule_contract_virtual__/node_modules/@types/react/index.d.ts'

/** Minimal in-memory standard library so TypeScript evaluates built-in utility & JS/DOM types without reading multi-MB disk libs. */
const VIRTUAL_MINIMAL_LIB = `
type PropertyKey = string | number | symbol;
interface Object { toString(): string; valueOf(): Object; hasOwnProperty(v: PropertyKey): boolean; }
interface Function { apply(this: Function, thisArg: any, argArray?: any): any; call(this: Function, thisArg: any, ...argArray: any[]): any; bind(this: Function, thisArg: any, ...argArray: any[]): any; readonly length: number; readonly name: string; }
interface String { readonly length: number; }
interface Boolean {}
interface Number {}
interface Symbol {}
interface BigInt {}
interface RegExp { readonly source: string; readonly flags: string; test(string: string): boolean; }
interface Date { toISOString(): string; getTime(): number; }
interface Error { name: string; message: string; stack?: string; cause?: unknown; }
interface IArguments { [index: number]: any; length: number; }
interface IteratorResult<T, TReturn = any> { done?: boolean; value: T | TReturn; }
interface Iterator<T, TReturn = any, TNext = any> { next(...args: [] | [TNext]): IteratorResult<T, TReturn>; }
interface Iterable<T> { [Symbol.iterator](): Iterator<T>; }
interface AsyncIterator<T, TReturn = any, TNext = any> { next(...args: [] | [TNext]): Promise<IteratorResult<T, TReturn>>; }
interface AsyncIterable<T> { [Symbol.asyncIterator](): AsyncIterator<T>; }
interface ReadonlyArray<T> extends Iterable<T> { readonly length: number; readonly [n: number]: T; }
interface Array<T> extends ReadonlyArray<T> { length: number; [n: number]: T; push(...items: T[]): number; }
interface PromiseLike<T> { then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null): PromiseLike<TResult1 | TResult2>; }
interface Promise<T> extends PromiseLike<T> { catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | null): Promise<T | TResult>; finally(onfinally?: (() => void) | null): Promise<T>; }
interface ReadonlyMap<K, V> extends Iterable<[K, V]> { readonly size: number; get(key: K): V | undefined; has(key: K): boolean; }
interface Map<K, V> extends ReadonlyMap<K, V> { set(key: K, value: V): this; delete(key: K): boolean; clear(): void; }
interface ReadonlySet<T> extends Iterable<T> { readonly size: number; has(value: T): boolean; }
interface Set<T> extends ReadonlySet<T> { add(value: T): this; delete(value: T): boolean; clear(): void; }
interface WeakMap<K extends WeakKey, V> { get(key: K): V | undefined; set(key: K, value: V): this; }
interface WeakSet<T extends WeakKey> { add(value: T): this; has(value: T): boolean; }
type WeakKey = object | symbol;
interface Uint8Array { readonly byteLength: number; readonly length: number; }
interface ArrayBuffer { readonly byteLength: number; }
interface Buffer extends Uint8Array { toString(encoding?: string): string; }
declare namespace NodeJS {
  interface ReadableStream {}
  interface WritableStream {}
}
type Partial<T> = { [P in keyof T]?: T[P]; };
type Required<T> = { [P in keyof T]-?: T[P]; };
type Readonly<T> = { readonly [P in keyof T]: T[P]; };
type Pick<T, K extends keyof T> = { [P in K]: T[P]; };
type Record<K extends keyof any, T> = { [P in K]: T; };
type Exclude<T, U> = T extends U ? never : T;
type Extract<T, U> = T extends U ? T : never;
type Omit<T, K extends keyof any> = Pick<T, Exclude<keyof T, K>>;
type NonNullable<T> = T & {};
type Parameters<T extends (...args: any) => any> = T extends (...args: infer P) => any ? P : never;
type ConstructorParameters<T extends abstract new (...args: any) => any> = T extends abstract new (...args: infer P) => any ? P : never;
type ReturnType<T extends (...args: any) => any> = T extends (...args: any) => infer R ? R : any;
type InstanceType<T extends abstract new (...args: any) => any> = T extends abstract new (...args: any) => infer R ? R : any;
type Awaited<T> = T extends null | undefined ? T : T extends object & { then(onfulfilled: infer F, ...args: infer _): any } ? (F extends ((value: infer V, ...args: infer _) => any) ? Awaited<V> : never) : T;
type ThisParameterType<T> = T extends (this: infer U, ...args: never) => any ? U : unknown;
type OmitThisParameter<T> = unknown extends ThisParameterType<T> ? T : T extends (...args: infer A) => infer R ? (...args: A) => R : T;
type Uppercase<S extends string> = intrinsic;
type Lowercase<S extends string> = intrinsic;
type Capitalize<S extends string> = intrinsic;
type Uncapitalize<S extends string> = intrinsic;
type NoInfer<T> = intrinsic;
interface EventTarget {}
interface Event { readonly target: EventTarget | null; readonly currentTarget: EventTarget | null; preventDefault(): void; stopPropagation(): void; }
interface Node extends EventTarget {}
interface Element extends Node {}
interface HTMLElement extends Element {}
interface HTMLFormElement extends HTMLElement {}
interface HTMLInputElement extends HTMLElement {}
interface HTMLDivElement extends HTMLElement {}
interface HTMLButtonElement extends HTMLElement {}
interface HTMLAnchorElement extends HTMLElement {}
interface HTMLLabelElement extends HTMLElement {}
interface HTMLSelectElement extends HTMLElement {}
interface HTMLTextAreaElement extends HTMLElement {}
interface Document extends Node {}
interface Window extends EventTarget {}
interface URL { href: string; pathname: string; searchParams: URLSearchParams; }
interface URLSearchParams {}
interface AbortSignal { readonly aborted: boolean; }
interface Headers {}
interface Request {}
interface Response { readonly ok: boolean; readonly status: number; json(): Promise<unknown>; text(): Promise<string>; }
interface FormData {}
interface Blob { readonly size: number; readonly type: string; }
interface File extends Blob { readonly name: string; }
interface ReadableStream<R = any> {}
`

/** Fallback React types used ONLY when a package imports `'react'` and `@types/react` is absent on disk. */
const VIRTUAL_REACT_FALLBACK = `
declare namespace React {
  type Key = string | number | bigint;
  type ReactNode = string | number | boolean | null | undefined | ReactElement | Iterable<ReactNode>;
  interface ReactElement<P = any> { type: any; props: P; key: string | null; }
  type Ref<T> = ((instance: T | null) => void) | { current: T | null } | null;
  interface RefAttributes<T> { ref?: Ref<T> | undefined; key?: Key | null | undefined; }
  interface Attributes { key?: Key | null | undefined; }
  type FC<P = {}> = (props: P) => ReactNode;
  type ComponentType<P = {}> = FC<P> | (new (props: P) => { render(): ReactNode });
  interface ForwardRefExoticComponent<P> {
    (props: P): ReactNode;
    displayName?: string | undefined;
  }
  interface MemoExoticComponent<T extends ComponentType<any>> {
    (props: T extends ComponentType<infer P> ? P : never): ReactNode;
    displayName?: string | undefined;
  }
  type PropsWithChildren<P = unknown> = P & { children?: ReactNode | undefined };
  interface CSSProperties { [key: string]: string | number | undefined; }
  interface SyntheticEvent<T = Element> { target: EventTarget; currentTarget: EventTarget & T; preventDefault(): void; stopPropagation(): void; }
  interface ChangeEvent<T = Element> extends SyntheticEvent<T> { target: EventTarget & T; }
  interface FormEvent<T = Element> extends SyntheticEvent<T> {}
  interface MouseEvent<T = Element> extends SyntheticEvent<T> {}
  interface KeyboardEvent<T = Element> extends SyntheticEvent<T> { key: string; }
  interface FocusEvent<T = Element> extends SyntheticEvent<T> {}
  interface HTMLAttributes<T> {
    id?: string | undefined;
    className?: string | undefined;
    style?: CSSProperties | undefined;
    children?: ReactNode | undefined;
    title?: string | undefined;
    role?: string | undefined;
    tabIndex?: number | undefined;
  }
  interface LabelHTMLAttributes<T> extends HTMLAttributes<T> { htmlFor?: string | undefined; form?: string | undefined; }
  interface FormHTMLAttributes<T> extends HTMLAttributes<T> { action?: string | undefined; method?: string | undefined; noValidate?: boolean | undefined; }
  interface ButtonHTMLAttributes<T> extends HTMLAttributes<T> { disabled?: boolean | undefined; type?: 'button' | 'submit' | 'reset' | undefined; }
  interface InputHTMLAttributes<T> extends HTMLAttributes<T> { disabled?: boolean | undefined; name?: string | undefined; value?: string | number | readonly string[] | undefined; type?: string | undefined; }
}
declare module 'react' {
  export = React;
}
`

let cachedTs: TS | undefined

function loadTypeScript(): TS {
  if (cachedTs) return cachedTs
  const req = createRequire(import.meta.url)
  try {
    const mod = req('typescript') as TS
    if (mod && typeof mod.createProgram === 'function') {
      cachedTs = mod
      return mod
    }
  } catch (_error) {
    // Fall through to ts-morph's bundled TypeScript (present in standalone mlcl installs).
  }
  const morph = req('ts-morph') as { ts?: TS }
  if (morph?.ts && typeof morph.ts.createProgram === 'function') {
    cachedTs = morph.ts
    return morph.ts
  }
  throw new Error('TypeScript compiler is unavailable in this environment.')
}

/** Package.json shape inspected for entry points and metadata. */
interface RawPackageJson {
  name?: unknown
  version?: unknown
  main?: unknown
  types?: unknown
  typings?: unknown
  exports?: unknown
  imports?: unknown
}

/** Active project creation or npm-install state detected on an ancestor directory. */
export interface ActiveProjectInstall {
  active: boolean
  projectRoot: string
  reason: 'project_lock' | 'creating_project'
  owner?: number
}

/** Options for active-install detection. */
export interface ActiveInstallDetectOptions {
  /** Age threshold after which an untouched lock or creation notice counts as stale (default 90 s). */
  staleMs?: number
  /** Ignore a project lock owned by this process's own pid (default true). */
  ignoreSelf?: boolean
}

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

function isPathInsideDir(targetPath: string, rootDir: string): boolean {
  const normTarget = resolve(targetPath)
  const normRoot = resolve(rootDir)
  return normTarget === normRoot || normTarget.startsWith(normRoot + sep)
}

const CREATING_AGENTS_RE =
  /(?:mlcl\s+create`?\*\*\s+is\s+still\s+(?:writing|creating|installing)|is\s+still\s+writing\s+this\s+project|creation\s+in\s+progress)/i

/**
 * Inspect ancestor directories of `fromDir` for an active `mlcl` project lock
 * (`node_modules/.cache/mlcl/project.lock`) or a fresh provisional `AGENTS.md` creation notice.
 * Unrelated sibling projects are never on the ancestor chain and return `null` immediately.
 */
export function detectActiveProjectInstall(
  fromDir: string,
  io: typeof fs = fs,
  options: ActiveInstallDetectOptions = {},
): ActiveProjectInstall | null {
  const staleMs = options.staleMs ?? ACTIVE_INSTALL_STALE_MS
  const ignoreSelf = options.ignoreSelf ?? true
  let dir = resolve(fromDir)
  const now = Date.now()

  for (;;) {
    // 1. Live `project.lock` (written by `mlcl add`, `inject`, `swap`, `remove`, `locale add`, etc.)
    const lockFile = join(dir, 'node_modules', '.cache', 'mlcl', 'project.lock')
    try {
      const stat = io.lstatSync(lockFile)
      if (stat.isFile() && now - stat.mtimeMs <= staleMs) {
        const rawPid = io.readFileSync(lockFile, 'utf8').trim()
        const pid = Number(rawPid)
        const owner = Number.isInteger(pid) && pid > 0 ? pid : undefined
        const alive = owner === undefined ? true : isPidAlive(owner)
        if (alive && !(ignoreSelf && owner === process.pid)) {
          return { active: true, projectRoot: dir, reason: 'project_lock', owner }
        }
      }
    } catch (_error) {
      // No lock file at this directory level.
    }

    // 2. Fresh provisional `AGENTS.md` written by `mlcl create` while `npm install` runs.
    const agentsFile = join(dir, 'AGENTS.md')
    try {
      const stat = io.statSync(agentsFile)
      if (stat.isFile() && now - stat.mtimeMs <= staleMs) {
        const head = io.readFileSync(agentsFile, 'utf8').slice(0, 600)
        if (CREATING_AGENTS_RE.test(head)) {
          return { active: true, projectRoot: dir, reason: 'creating_project' }
        }
      }
    } catch (_error) {
      // No provisional AGENTS.md at this level.
    }

    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

/**
 * Bounded wait for an active project install/creation affecting `fromDir` to finish (or for
 * `untilReady` to become true). Returns immediately when no ancestor project is installing.
 */
export async function waitForActiveProjectInstall(
  fromDir: string,
  options: ActiveInstallDetectOptions & {
    timeoutMs?: number
    pollMs?: number
    fsImpl?: typeof fs
    isInstallActive?: (dir: string) => ActiveProjectInstall | null
    untilReady?: () => boolean
  } = {},
): Promise<{ waited: boolean; released: boolean; activeInstall: ActiveProjectInstall | null }> {
  const io = options.fsImpl ?? fs
  const check = (): ActiveProjectInstall | null =>
    options.isInstallActive
      ? options.isInstallActive(fromDir)
      : detectActiveProjectInstall(fromDir, io, options)
  const initial = check()
  if (!initial?.active) return { waited: false, released: true, activeInstall: null }
  if (options.untilReady?.()) {
    return { waited: false, released: false, activeInstall: initial }
  }
  const timeoutMs = Math.max(0, options.timeoutMs ?? DEFAULT_INSTALL_WAIT_MS)
  const pollMs = Math.max(10, options.pollMs ?? DEFAULT_INSTALL_POLL_MS)
  const deadline = Date.now() + timeoutMs
  let waited = false
  while (Date.now() < deadline) {
    waited = true
    await new Promise((r) => setTimeout(r, Math.min(pollMs, Math.max(1, deadline - Date.now()))))
    const current = check()
    if (!current?.active) {
      return { waited, released: true, activeInstall: null }
    }
    if (options.untilReady?.()) {
      return { waited, released: false, activeInstall: current }
    }
  }
  const finalInstall = check()
  return { waited, released: !finalInstall?.active, activeInstall: finalInstall }
}

/** Bounded, confined read of a package's installed README.md (for Quick Start priority & behavior notes). */
function readConfinedPackageReadme(
  realRoot: string,
  io: typeof fs,
): { text: string; sha256: string } | null {
  for (const rel of ['README.md', 'dist/README.md']) {
    const candidate = join(realRoot, rel)
    try {
      if (!io.existsSync(candidate)) continue
      const canonical = io.realpathSync(candidate)
      if (!canonical.startsWith(realRoot + sep)) continue
      const stat = io.statSync(canonical)
      if (!stat.isFile() || stat.size > MAX_README_BYTES) continue
      const text = io.readFileSync(canonical, 'utf8')
      return { text, sha256: sha256Text(text) }
    } catch (_error) {
      // Unreadable README is non-fatal; module JSDoc in declarations still works.
    }
  }
  return null
}

/** Bounded, confined JSON read of a package's package.json. */
function readConfinedPackageJson(realRoot: string, io: typeof fs): RawPackageJson | null {
  const pkgPath = join(realRoot, 'package.json')
  try {
    const canonical = io.realpathSync(pkgPath)
    if (canonical !== pkgPath && !canonical.startsWith(realRoot + sep)) return null
    const stat = io.statSync(canonical)
    if (!stat.isFile() || stat.size > MAX_PACKAGE_JSON_BYTES) return null
    const parsed = JSON.parse(io.readFileSync(canonical, 'utf8')) as unknown
    return typeof parsed === 'object' && parsed !== null ? (parsed as RawPackageJson) : null
  } catch (_error) {
    return null
  }
}

/**
 * Resolve an installed package's real directory root following Node's upward
 * `node_modules` resolution from `fromDir` (never hardcoding a global root).
 */
export function resolveInstalledPackageRoot(
  packageName: string,
  fromDir: string,
  io: typeof fs = fs,
): string | null {
  const spec = normalizePackageSpecifier(packageName)
  if (!spec.valid || spec.subpath !== '.') return null
  let dir = resolve(fromDir)
  for (;;) {
    const candidate = join(dir, 'node_modules', spec.packageName)
    try {
      const realRoot = io.realpathSync(candidate)
      const pkgPath = join(realRoot, 'package.json')
      if (io.existsSync(pkgPath)) {
        const realPkg = io.realpathSync(pkgPath)
        if (realPkg.startsWith(realRoot + sep)) return realRoot
      }
    } catch (_error) {
      // Not installed at this ancestor level; continue upward.
    }
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

/**
 * Return the explicitly configured opt-in local development overlay directory from
 * `MOL_DEV_OVERLAY_DIR` or `MOL_DEV_OVERLAY_DOCS_DIR`, or `null` when unset.
 */
export function getConfiguredLocalOverlayDir(env: NodeJS.ProcessEnv = process.env): string | null {
  const raw = env.MOL_DEV_OVERLAY_DIR?.trim() || env.MOL_DEV_OVERLAY_DOCS_DIR?.trim()
  return raw && raw.length > 0 ? raw : null
}

/**
 * Resolve a verified, confined package directory inside an opt-in local dev overlay root.
 * Supports `<overlayDir>/<shortName>` (for `@molecule/<shortName>`) and `<overlayDir>/<packageName>`,
 * validating realpath confinement, readable `package.json`, exact `name` match, and string `version`.
 */
export function resolveVerifiedLocalOverlayRoot(
  packageName: string,
  overlayDir: string,
  io: typeof fs = fs,
): string | null {
  const spec = normalizePackageSpecifier(packageName, undefined, { defaultScope: '@molecule' })
  if (!spec.valid || spec.subpath !== '.') return null
  let realOverlayRoot: string
  try {
    if (!io.existsSync(overlayDir)) return null
    realOverlayRoot = io.realpathSync(overlayDir)
    if (!io.statSync(realOverlayRoot).isDirectory()) return null
  } catch (_error) {
    return null
  }

  const shortName = spec.packageName.startsWith('@molecule/')
    ? spec.packageName.slice('@molecule/'.length)
    : null
  const candidateRelPaths = [...(shortName ? [shortName] : []), spec.packageName]

  for (const relPath of candidateRelPaths) {
    const candidate = resolve(realOverlayRoot, relPath)
    if (!candidate.startsWith(realOverlayRoot + sep)) continue
    try {
      if (!io.existsSync(candidate)) continue
      const realPkgRoot = io.realpathSync(candidate)
      if (!realPkgRoot.startsWith(realOverlayRoot + sep)) continue
      if (!io.statSync(realPkgRoot).isDirectory()) continue
      const pkgJson = readConfinedPackageJson(realPkgRoot, io)
      if (!pkgJson) continue
      if (pkgJson.name !== spec.packageName) continue
      if (typeof pkgJson.version !== 'string' || !pkgJson.version.trim()) continue
      return realPkgRoot
    } catch (_error) {
      continue
    }
  }
  return null
}

/** Read the optional runtime entry file (`.js`/`.mjs`/`.cjs`) for a subpath export inside `realRoot`. */
function resolveConfinedRuntimeEntryFile(
  realRoot: string,
  pkgJson: RawPackageJson,
  subpath: string,
  conditions: readonly string[],
  io: typeof fs,
): string | undefined {
  let target: string | undefined
  if (pkgJson.exports !== undefined && pkgJson.exports !== null) {
    const match = matchExportsEntry(pkgJson.exports, subpath)
    if (match.matched) {
      const picked = pickConditionalExportTarget(match.target, conditions, false)
      target =
        picked && match.wildcardReplacement !== undefined
          ? picked.replace(/\*/g, match.wildcardReplacement)
          : picked
    }
  } else if (subpath === '.' && typeof pkgJson.main === 'string') {
    target = pkgJson.main
  }
  if (!target) return undefined
  const checked = confineDeclarationFile(realRoot, target, io)
  return checked.path
}

/**
 * Compute a deterministic digest over a package's manifest, README, resolved subpath `.d.ts`,
 * and optional runtime entry file so identical semver overlays with different exports/files
 * never collide in caches.
 */
function computeOverlayArtifactDigest(
  realRoot: string,
  pkgJson: RawPackageJson,
  subpath: string,
  conditions: readonly string[],
  entryFile: string | undefined,
  readme: { text: string; sha256: string } | null,
  io: typeof fs,
): string {
  const hash = createHash('sha256')
  hash.update(`overlay\0${subpath}\n`)
  try {
    const pkgBytes = io.readFileSync(join(realRoot, 'package.json'), 'utf8')
    hash.update(`pkg:${sha256Text(pkgBytes)}\n`)
  } catch (_error) {
    hash.update('pkg:missing\n')
  }
  if (readme) hash.update(`readme:${readme.sha256}\n`)
  if (entryFile) {
    try {
      const dtsBytes = io.readFileSync(entryFile, 'utf8')
      hash.update(`dts:${relative(realRoot, entryFile)}:${sha256Text(dtsBytes)}\n`)
    } catch (_error) {
      hash.update(`dts:${relative(realRoot, entryFile)}:unreadable\n`)
    }
  }
  const runtimeEntry = resolveConfinedRuntimeEntryFile(realRoot, pkgJson, subpath, conditions, io)
  if (runtimeEntry) {
    try {
      const jsBytes = io.readFileSync(runtimeEntry, 'utf8')
      hash.update(`runtime:${relative(realRoot, runtimeEntry)}:${sha256Text(jsBytes)}\n`)
    } catch (_error) {
      // Non-fatal if runtime file is unreadable.
    }
  }
  return hash.digest('hex').slice(0, 24)
}

/** Read confined `.d.ts` files under `dist/` (bounded) for local-overlay search parity. */
function readConfinedOverlayDeclarations(
  realRoot: string,
  io: typeof fs,
): Array<{ path: string; text: string }> {
  const declarations: Array<{ path: string; text: string }> = []
  let remaining = 524_288
  let visited = 0
  const walk = (relDir: string, depth: number): void => {
    if (depth > 8 || visited >= 512 || declarations.length >= 128 || remaining <= 0) return
    let entries: fs.Dirent[]
    try {
      entries = io.readdirSync(join(realRoot, relDir), { withFileTypes: true })
    } catch (_error) {
      return
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (++visited > 512 || declarations.length >= 128 || remaining <= 0) break
      const relPath = `${relDir}/${entry.name}`
      if (entry.isSymbolicLink()) continue
      if (entry.isDirectory()) {
        walk(relPath, depth + 1)
        continue
      }
      if (!entry.isFile() || !/\.(?:d\.ts|d\.mts|d\.cts)$/.test(entry.name)) continue
      try {
        const canonical = io.realpathSync(join(realRoot, relPath))
        if (!canonical.startsWith(realRoot + sep)) continue
        const stat = io.statSync(canonical)
        if (!stat.isFile() || stat.size > Math.min(262_144, remaining)) continue
        const text = io.readFileSync(canonical, 'utf8')
        declarations.push({ path: relPath, text })
        remaining -= stat.size
      } catch (_error) {
        continue
      }
    }
  }
  walk('dist', 0)
  return declarations
}

/** Verified local development overlay documentation & manifest snapshot. */
export interface ResolvedLocalOverlayPackageDoc {
  source: 'local-overlay'
  packageName: string
  version: string
  realRoot: string
  readme: string | null
  availableSubpaths: string[]
  subpathStatus: 'found' | 'missing_subpath' | 'no_declarations' | 'escaped'
  entryFile?: string
  declarations: Array<{ path: string; text: string }>
  overlayDigest: string
}

/**
 * Inspect an opt-in read-only local dev overlay directory for a package's verified manifest,
 * `exports`, `README.md`, and subpath `.d.ts` declarations. Returns `null` whenever no overlay
 * directory is configured or the package is absent/invalid in the overlay.
 */
export function resolveLocalOverlayPackageDoc(
  packageNameOrShort: string,
  subpath = '.',
  options: {
    overlayDir?: string | null
    conditions?: readonly string[]
    fsImpl?: typeof fs
    env?: NodeJS.ProcessEnv
  } = {},
): ResolvedLocalOverlayPackageDoc | null {
  const io = options.fsImpl ?? fs
  const overlayDir =
    options.overlayDir !== undefined
      ? options.overlayDir
      : getConfiguredLocalOverlayDir(options.env)
  if (!overlayDir) return null
  const spec = normalizePackageSpecifier(packageNameOrShort, subpath, {
    defaultScope: '@molecule',
  })
  if (!spec.valid) return null
  const realRoot = resolveVerifiedLocalOverlayRoot(spec.packageName, overlayDir, io)
  if (!realRoot) return null
  const pkgJson = readConfinedPackageJson(realRoot, io)
  if (!pkgJson || typeof pkgJson.version !== 'string') return null
  const conditions = options.conditions?.length ? options.conditions : DEFAULT_EXPORT_CONDITIONS
  const entryRes = resolveSubpathDeclarationEntry(realRoot, pkgJson, spec.subpath, conditions, io)
  const readmeInfo = readConfinedPackageReadme(realRoot, io)
  // Require at least a README or a valid subpath declaration entry (or explicit missing_subpath
  // from a valid exports map so an unavailable subpath never falls back to stale npm).
  if (!readmeInfo && entryRes.status === 'no_declarations') return null
  const overlayDigest = computeOverlayArtifactDigest(
    realRoot,
    pkgJson,
    spec.subpath,
    conditions,
    entryRes.entryFile,
    readmeInfo,
    io,
  )
  const declarations =
    entryRes.status === 'found' && entryRes.entryFile && spec.subpath !== '.'
      ? (() => {
          try {
            return [
              {
                path: relative(realRoot, entryRes.entryFile),
                text: io.readFileSync(entryRes.entryFile, 'utf8'),
              },
            ]
          } catch (_error) {
            return readConfinedOverlayDeclarations(realRoot, io)
          }
        })()
      : readConfinedOverlayDeclarations(realRoot, io)

  return {
    source: 'local-overlay',
    packageName: spec.packageName,
    version: pkgJson.version,
    realRoot,
    readme: readmeInfo?.text ?? null,
    availableSubpaths: entryRes.availableSubpaths,
    subpathStatus: entryRes.status,
    ...(entryRes.entryFile ? { entryFile: entryRes.entryFile } : {}),
    declarations,
    overlayDigest,
  }
}

/**
 * Inspect an installed package's `package.json` to list public subpaths and check whether a
 * concrete subpath is exported (used by doc-mode handlers so unavailable subpaths never fall
 * back to root documentation and `section: "Annotated"` can match `./annotated`).
 */
export function inspectInstalledPackageSubpaths(
  packageNameOrShort: string,
  fromDir: string,
  io: typeof fs = fs,
): {
  realRoot: string
  packageName: string
  version?: string
  availableSubpaths: string[]
  subpathStatus: (subpath: string) => 'found' | 'missing_subpath' | 'no_declarations' | 'escaped'
} | null {
  const spec = normalizePackageSpecifier(packageNameOrShort, undefined, {
    defaultScope: '@molecule',
  })
  if (!spec.valid) return null
  const realRoot = resolveInstalledPackageRoot(spec.packageName, fromDir, io)
  if (!realRoot) return null
  const pkgJson = readConfinedPackageJson(realRoot, io)
  if (!pkgJson) return null
  return {
    realRoot,
    packageName: spec.packageName,
    ...(typeof pkgJson.version === 'string' ? { version: pkgJson.version } : {}),
    availableSubpaths: listPublicSubpaths(pkgJson),
    subpathStatus: (subpath: string) =>
      resolveSubpathDeclarationEntry(realRoot, pkgJson, subpath, DEFAULT_EXPORT_CONDITIONS, io)
        .status,
  }
}

/**
 * List public subpaths declared in `package.json` `exports`.
 */
export function listPublicSubpaths(pkgJson: RawPackageJson): string[] {
  const exp = pkgJson.exports
  if (exp === undefined || exp === null) return ['.']
  if (typeof exp === 'string' || Array.isArray(exp)) return ['.']
  if (typeof exp !== 'object') return ['.']
  const keys = Object.keys(exp as Record<string, unknown>)
  if (keys.length === 0) return ['.']
  if (!keys.some((k) => k.startsWith('.'))) return ['.']
  const out: string[] = []
  for (const key of keys) {
    if (key === './package.json') continue
    if (key === './dist' || key.startsWith('./dist/')) continue
    if (key.includes('*')) continue
    if (!out.includes(key)) out.push(key)
  }
  return out.length > 0 ? out : ['.']
}

/** Pick the best target string from a conditional exports value. */
function pickConditionalExportTarget(
  value: unknown,
  conditions: readonly string[],
  wantTypes: boolean,
): string | undefined {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    for (const item of value) {
      const picked = pickConditionalExportTarget(item, conditions, wantTypes)
      if (picked) return picked
    }
    return undefined
  }
  if (typeof value !== 'object' || value === null) return undefined
  const record = value as Record<string, unknown>

  // Always prefer an explicit `types` branch first when looking for declarations.
  if (wantTypes && 'types' in record) {
    const direct = pickConditionalExportTarget(record.types, conditions, true)
    if (direct) return direct
  }

  // Otherwise follow the caller's condition priority order, recursively checking for types inside
  // platform/environment branches like `browser: { types: ..., default: ... }`.
  for (const cond of conditions) {
    if (cond === 'types' && wantTypes) continue
    if (!(cond in record)) continue
    const candidate = pickConditionalExportTarget(record[cond], conditions, wantTypes)
    if (candidate) return candidate
  }

  // Fallback to any remaining key (e.g. `default` or `require`).
  for (const key of ['default', 'import', 'require']) {
    if (!(key in record)) continue
    const candidate = pickConditionalExportTarget(record[key], conditions, wantTypes)
    if (candidate) return candidate
  }
  return undefined
}

/** Match a normalized subpath against an `exports` map (exact match first, then single-`*` pattern). */
function matchExportsEntry(
  exportsField: unknown,
  subpath: string,
): { matched: boolean; target: unknown; wildcardReplacement?: string } {
  if (typeof exportsField === 'string' || Array.isArray(exportsField)) {
    return subpath === '.'
      ? { matched: true, target: exportsField }
      : { matched: false, target: null }
  }
  if (typeof exportsField !== 'object' || exportsField === null) {
    return { matched: false, target: null }
  }
  const map = exportsField as Record<string, unknown>
  const keys = Object.keys(map)
  if (!keys.some((k) => k.startsWith('.'))) {
    return subpath === '.' ? { matched: true, target: map } : { matched: false, target: null }
  }
  if (Object.prototype.hasOwnProperty.call(map, subpath)) {
    return { matched: true, target: map[subpath] }
  }
  // Wildcard subpath patterns (longest prefix wins, per Node exports spec).
  const patterns = keys
    .filter((k) => k.includes('*') && k.indexOf('*') === k.lastIndexOf('*'))
    .sort((a, b) => b.indexOf('*') - a.indexOf('*') || b.length - a.length)
  for (const pattern of patterns) {
    const star = pattern.indexOf('*')
    const prefix = pattern.slice(0, star)
    const suffix = pattern.slice(star + 1)
    if (
      subpath.length >= prefix.length + suffix.length &&
      subpath.startsWith(prefix) &&
      subpath.endsWith(suffix)
    ) {
      const replacement = subpath.slice(prefix.length, subpath.length - suffix.length)
      return { matched: true, target: map[pattern], wildcardReplacement: replacement }
    }
  }
  return { matched: false, target: null }
}

/** Map a `.js`/`.mjs`/`.cjs` path to its sibling declaration candidates. */
function declarationCandidatesForTarget(relTarget: string): string[] {
  const cleaned = relTarget.replace(/^\.\//, '')
  if (/\.(?:d\.ts|d\.mts|d\.cts)$/.test(cleaned)) return [cleaned]
  const out: string[] = []
  if (cleaned.endsWith('.mjs')) {
    out.push(cleaned.slice(0, -4) + '.d.mts', cleaned.slice(0, -4) + '.d.ts')
  } else if (cleaned.endsWith('.cjs')) {
    out.push(cleaned.slice(0, -4) + '.d.cts', cleaned.slice(0, -4) + '.d.ts')
  } else if (cleaned.endsWith('.js')) {
    out.push(cleaned.slice(0, -3) + '.d.ts', cleaned.slice(0, -3) + '.d.mts')
  } else {
    out.push(`${cleaned}.d.ts`, `${cleaned}/index.d.ts`)
  }
  return out
}

function confineDeclarationFile(
  realRoot: string,
  relPath: string,
  io: typeof fs,
): { path?: string; escaped?: boolean } {
  const candidate = resolve(realRoot, relPath)
  const rel = relative(realRoot, candidate)
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    return { escaped: true }
  }
  if (!io.existsSync(candidate)) return {}
  try {
    const canonical = io.realpathSync(candidate)
    if (!canonical.startsWith(realRoot + sep)) return { escaped: true }
    const stat = io.statSync(canonical)
    if (!stat.isFile()) return {}
    return { path: canonical }
  } catch (_error) {
    return {}
  }
}

interface SubpathEntryResolution {
  status: 'found' | 'missing_subpath' | 'no_declarations' | 'escaped'
  entryFile?: string
  availableSubpaths: string[]
  mismatchNote?: string
}

/** Resolve the installed `.d.ts` entry file for a package subpath, confined to `realRoot`. */
function resolveSubpathDeclarationEntry(
  realRoot: string,
  pkgJson: RawPackageJson,
  subpath: string,
  conditions: readonly string[],
  io: typeof fs,
): SubpathEntryResolution {
  const availableSubpaths = listPublicSubpaths(pkgJson)
  let sawEscape = false

  const tryCandidates = (candidates: readonly string[]): { path?: string; index: number } => {
    for (let i = 0; i < candidates.length; i++) {
      const checked = confineDeclarationFile(realRoot, candidates[i]!, io)
      if (checked.escaped) sawEscape = true
      if (checked.path) return { path: checked.path, index: i }
    }
    return { index: -1 }
  }

  if (pkgJson.exports !== undefined && pkgJson.exports !== null) {
    const match = matchExportsEntry(pkgJson.exports, subpath)
    if (!match.matched) {
      return { status: 'missing_subpath', availableSubpaths }
    }
    const typesTarget = pickConditionalExportTarget(match.target, conditions, true)
    const runtimeTarget = pickConditionalExportTarget(match.target, conditions, false)
    const expandWildcard = (s: string | undefined): string | undefined =>
      s && match.wildcardReplacement !== undefined ? s.replace(/\*/g, match.wildcardReplacement) : s
    const candidates: string[] = []
    const t = expandWildcard(typesTarget)
    const r = expandWildcard(runtimeTarget)
    const explicitTypesTarget =
      t && /\.(?:d\.ts|d\.mts|d\.cts)$/.test(t.replace(/^\.\//, '')) ? t : undefined
    if (t) candidates.push(...declarationCandidatesForTarget(t))
    if (r && r !== t) candidates.push(...declarationCandidatesForTarget(r))
    if (subpath === '.') {
      if (typeof pkgJson.types === 'string') candidates.push(pkgJson.types)
      if (typeof pkgJson.typings === 'string') candidates.push(pkgJson.typings)
    }
    const found = tryCandidates(candidates)
    if (found.path) {
      const mismatchNote =
        explicitTypesTarget && found.index > 0
          ? `Declared types target "${explicitTypesTarget}" for "${subpath}" was missing on disk; resolved fallback "${relative(realRoot, found.path)}".`
          : undefined
      return {
        status: 'found',
        entryFile: found.path,
        availableSubpaths,
        ...(mismatchNote ? { mismatchNote } : {}),
      }
    }
    return { status: sawEscape ? 'escaped' : 'no_declarations', availableSubpaths }
  }

  // Package has no `exports` field: resolve from `types`/`typings`/`main` or conventional paths.
  const candidates: string[] = []
  let explicitPkgTypes: string | undefined
  if (subpath === '.') {
    if (typeof pkgJson.types === 'string') {
      explicitPkgTypes = pkgJson.types
      candidates.push(pkgJson.types)
    }
    if (typeof pkgJson.typings === 'string') {
      if (!explicitPkgTypes) explicitPkgTypes = pkgJson.typings
      candidates.push(pkgJson.typings)
    }
    if (typeof pkgJson.main === 'string') {
      candidates.push(...declarationCandidatesForTarget(pkgJson.main))
    }
    candidates.push('dist/index.d.ts', 'index.d.ts')
    const found = tryCandidates(candidates)
    if (found.path) {
      const mismatchNote =
        explicitPkgTypes && found.index > 0
          ? `Declared package.json types "${explicitPkgTypes}" was missing on disk; resolved fallback "${relative(realRoot, found.path)}".`
          : undefined
      return {
        status: 'found',
        entryFile: found.path,
        availableSubpaths,
        ...(mismatchNote ? { mismatchNote } : {}),
      }
    }
    return { status: sawEscape ? 'escaped' : 'no_declarations', availableSubpaths }
  }

  const cleanSub = subpath.slice(2)
  candidates.push(
    ...declarationCandidatesForTarget(cleanSub),
    ...declarationCandidatesForTarget(`dist/${cleanSub}`),
  )
  const found = tryCandidates(candidates)
  if (found.path) return { status: 'found', entryFile: found.path, availableSubpaths }
  return { status: sawEscape ? 'escaped' : 'missing_subpath', availableSubpaths }
}

interface AllowedPackage {
  name: string
  version?: string
  root: string
}

interface TrackedFile {
  path: string
  sha256: string
  size: number
  mtimeMs: number
}

interface CachedProgramEntry {
  contentHash: string
  trackedFiles: TrackedFile[]
  depIdentities: string[]
  packageRoots: Map<string, AllowedPackage>
  program: tsTypes.Program
  entryFile: tsTypes.SourceFile
  scanIncomplete: boolean
  scanNotes: string[]
}

const programCache = new Map<string, CachedProgramEntry>()
const contractCache = new Map<string, PackageContract>()

/** Clear all in-memory contract and compiler-program caches (useful in tests). */
export function clearPackageContractCache(): void {
  programCache.clear()
  contractCache.clear()
}

function lruSet<K, V>(map: Map<K, V>, key: K, value: V, limit: number): void {
  if (map.has(key)) map.delete(key)
  else if (map.size >= limit) {
    const oldest = map.keys().next().value
    if (oldest !== undefined) map.delete(oldest)
  }
  map.set(key, value)
}

function sha256Text(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

function isProgramCacheFresh(entry: CachedProgramEntry, io: typeof fs): boolean {
  for (const file of entry.trackedFiles) {
    try {
      const stat = io.statSync(file.path)
      if (!stat.isFile() || stat.size !== file.size) return false
      // Always verify content hash so same-millisecond rewrites in tests invalidate accurately.
      const text = io.readFileSync(file.path, 'utf8')
      if (sha256Text(text) !== file.sha256) return false
    } catch (_error) {
      return false
    }
  }
  return true
}

function isAllowedDeclarationOrManifest(filePath: string): boolean {
  return (
    filePath.endsWith('.d.ts') ||
    filePath.endsWith('.d.mts') ||
    filePath.endsWith('.d.cts') ||
    filePath.endsWith(`${sep}package.json`) ||
    filePath.endsWith('/package.json')
  )
}

/** Extract the package name prefix from a module specifier (`@a/b/c` -> `@a/b`, `foo/bar` -> `foo`). */
function barePackageNameOf(specifier: string): string | null {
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

/** Build or reuse a confined TypeScript Program rooted at an installed or overlay package's entry `.d.ts`. */
function loadConfinedProgram(
  ts: TS,
  realPkgRoot: string,
  pkgName: string,
  pkgVersion: string | undefined,
  entryFilePath: string,
  subpath: string,
  conditions: readonly string[],
  fromDir: string,
  io: typeof fs,
  allowCache = true,
  overlayDir: string | null = null,
  sourceKind: PackageContractSource = 'installed',
): CachedProgramEntry {
  const cacheKey = `${sourceKind}\0${pkgName}\0${pkgVersion ?? ''}\0${realPkgRoot}\0${entryFilePath}\0${subpath}\0${conditions.join(',')}\0${overlayDir ?? ''}`
  if (allowCache) {
    const existing = programCache.get(cacheKey)
    if (existing && !existing.scanIncomplete && isProgramCacheFresh(existing, io)) {
      programCache.delete(cacheKey)
      programCache.set(cacheKey, existing)
      return existing
    }
  }

  const packageRoots = new Map<string, AllowedPackage>()
  packageRoots.set(realPkgRoot, { name: pkgName, version: pkgVersion, root: realPkgRoot })
  const trackedFileMap = new Map<string, TrackedFile>()
  const textCache = new Map<string, string | undefined>()
  let filesRead = 0
  let bytesRead = 0
  let scanIncomplete = false
  const scanNotes: string[] = []
  let needVirtualReact = false

  const noteScanLimit = (reason: string): void => {
    scanIncomplete = true
    if (!scanNotes.includes(reason)) scanNotes.push(reason)
  }

  const containingRootFor = (candidatePath: string): AllowedPackage | undefined => {
    const normalized = resolve(candidatePath)
    let best: AllowedPackage | undefined
    for (const [root, info] of packageRoots) {
      if (normalized === root || normalized.startsWith(root + sep)) {
        if (!best || root.length > best.root.length) best = info
      }
    }
    return best
  }

  const registerDependencyRoot = (
    depName: string,
    searchFrom: string,
  ): AllowedPackage | undefined => {
    if (packageRoots.size >= MAX_DEP_PACKAGES) {
      noteScanLimit('Dependency package traversal limit reached during type resolution.')
      return undefined
    }
    const found =
      resolveInstalledPackageRoot(depName, searchFrom, io) ??
      resolveInstalledPackageRoot(depName, fromDir, io) ??
      (overlayDir ? resolveVerifiedLocalOverlayRoot(depName, overlayDir, io) : null)
    if (!found) return undefined
    const existingRoot = packageRoots.get(found)
    if (existingRoot) return existingRoot
    const depPkg = readConfinedPackageJson(found, io)
    const info: AllowedPackage = {
      name: typeof depPkg?.name === 'string' ? depPkg.name : depName,
      version: typeof depPkg?.version === 'string' ? depPkg.version : undefined,
      root: found,
    }
    packageRoots.set(found, info)
    return info
  }

  const confinedRealPath = (filePath: string): string | undefined => {
    if (filePath === VIRTUAL_LIB_PATH || filePath === VIRTUAL_REACT_PATH) return filePath
    const owner = containingRootFor(filePath)
    if (!owner) return undefined
    try {
      const canonical = io.realpathSync(filePath)
      // Confine strictly inside the owning package's real root (blocks symlink escapes).
      if (canonical !== owner.root && !canonical.startsWith(owner.root + sep)) {
        noteScanLimit(`Blocked symlink escape outside ${owner.name}.`)
        return undefined
      }
      return canonical
    } catch (_error) {
      return undefined
    }
  }

  const readConfinedFile = (filePath: string): string | undefined => {
    if (filePath === VIRTUAL_LIB_PATH) return VIRTUAL_MINIMAL_LIB
    if (filePath === VIRTUAL_REACT_PATH) return VIRTUAL_REACT_FALLBACK
    if (!isAllowedDeclarationOrManifest(filePath)) return undefined
    const canonical = confinedRealPath(filePath)
    if (!canonical) return undefined
    if (textCache.has(canonical)) return textCache.get(canonical)
    let text: string | undefined
    try {
      const stat = io.statSync(canonical)
      if (!stat.isFile()) {
        textCache.set(canonical, undefined)
        return undefined
      }
      if (
        filesRead >= MAX_PROGRAM_FILES ||
        stat.size > MAX_SINGLE_FILE_BYTES ||
        bytesRead + stat.size > MAX_PROGRAM_BYTES
      ) {
        noteScanLimit(
          'Declaration scan cap reached (file or byte bound); some referenced types may be incomplete.',
        )
        textCache.set(canonical, undefined)
        return undefined
      }
      text = io.readFileSync(canonical, 'utf8')
      filesRead += 1
      bytesRead += stat.size
      trackedFileMap.set(canonical, {
        path: canonical,
        sha256: sha256Text(text),
        size: stat.size,
        mtimeMs: stat.mtimeMs,
      })
    } catch (_error) {
      noteScanLimit('An installed declaration file could not be read.')
    }
    textCache.set(canonical, text)
    return text
  }

  // Track the target package.json too so version/exports edits invalidate the cache.
  readConfinedFile(join(realPkgRoot, 'package.json'))

  const customConditions = conditions.filter(
    (c) => c !== 'types' && c !== 'import' && c !== 'require' && c !== 'default' && c !== 'node',
  )
  const compilerOptions: tsTypes.CompilerOptions = {
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    ...(customConditions.length > 0 ? { customConditions } : {}),
    jsx: ts.JsxEmit.Preserve,
    noLib: true,
    skipLibCheck: true,
    types: [],
  }

  const host = ts.createCompilerHost(compilerOptions)
  host.getDefaultLibFileName = () => VIRTUAL_LIB_PATH
  host.readFile = readConfinedFile
  host.fileExists = (filePath) => {
    if (filePath === VIRTUAL_LIB_PATH) return true
    if (filePath === VIRTUAL_REACT_PATH) return needVirtualReact
    if (!isAllowedDeclarationOrManifest(filePath)) return false
    const canonical = confinedRealPath(filePath)
    if (!canonical) return false
    try {
      return io.statSync(canonical).isFile()
    } catch (_error) {
      return false
    }
  }
  host.directoryExists = (dirPath) => {
    if (dirPath.startsWith('/__molecule_contract_virtual__')) return true
    const normalized = resolve(dirPath)
    // Allow walking ancestor node_modules directories when resolving package roots.
    if (
      normalized.endsWith(`${sep}node_modules`) ||
      normalized.includes(`${sep}node_modules${sep}`)
    ) {
      return io.existsSync(normalized)
    }
    const owner = containingRootFor(normalized)
    if (!owner) return false
    const canonical = confinedRealPath(normalized)
    if (!canonical) return false
    try {
      return io.statSync(canonical).isDirectory()
    } catch (_error) {
      return false
    }
  }
  host.realpath = (filePath) => {
    if (filePath.startsWith('/__molecule_contract_virtual__')) return filePath
    return confinedRealPath(filePath) ?? filePath
  }
  host.getSourceFile = (filePath, languageVersion) => {
    const text = readConfinedFile(filePath)
    return text === undefined
      ? undefined
      : ts.createSourceFile(filePath, text, languageVersion, true)
  }

  const resolvedModules = new Map<string, tsTypes.ResolvedModuleFull | undefined>()

  const resolveExternalOrLocal = (
    specifier: string,
    containingFile: string,
  ): tsTypes.ResolvedModuleFull | undefined => {
    const key = `${containingFile}\0${specifier}`
    if (resolvedModules.has(key)) return resolvedModules.get(key)

    let resolved: tsTypes.ResolvedModuleFull | undefined
    const barePkg = barePackageNameOf(specifier)

    if (barePkg) {
      const searchStart = containingFile.startsWith('/__molecule_contract_virtual__')
        ? fromDir
        : dirname(containingFile)
      const dep = registerDependencyRoot(barePkg, searchStart)
      // Also register `@types/<pkg>` when available (e.g. `react` -> `@types/react`).
      const typesPkgName = barePkg.startsWith('@')
        ? `@types/${barePkg.slice(1).replace('/', '__')}`
        : `@types/${barePkg}`
      const typesDep = !barePkg.startsWith('@types/')
        ? registerDependencyRoot(typesPkgName, searchStart)
        : undefined

      if (dep) {
        const sub = specifier === barePkg ? '.' : `./${specifier.slice(barePkg.length + 1)}`
        const depPkgJson = readConfinedPackageJson(dep.root, io)
        if (depPkgJson) {
          readConfinedFile(join(dep.root, 'package.json'))
          const entry = resolveSubpathDeclarationEntry(dep.root, depPkgJson, sub, conditions, io)
          if (entry.status === 'found' && entry.entryFile) {
            resolved = {
              resolvedFileName: entry.entryFile,
              extension: entry.entryFile.endsWith('.d.mts')
                ? ts.Extension.Dmts
                : entry.entryFile.endsWith('.d.cts')
                  ? ts.Extension.Dcts
                  : ts.Extension.Dts,
              isExternalLibraryImport: true,
            }
          }
        }
      }
      if (!resolved && typesDep) {
        const sub = specifier === barePkg ? '.' : `./${specifier.slice(barePkg.length + 1)}`
        const typesPkgJson = readConfinedPackageJson(typesDep.root, io)
        if (typesPkgJson) {
          readConfinedFile(join(typesDep.root, 'package.json'))
          const entry = resolveSubpathDeclarationEntry(
            typesDep.root,
            typesPkgJson,
            sub,
            conditions,
            io,
          )
          if (entry.status === 'found' && entry.entryFile) {
            resolved = {
              resolvedFileName: entry.entryFile,
              extension: ts.Extension.Dts,
              isExternalLibraryImport: true,
            }
          }
        }
      }
      // Fallback virtual `'react'` declarations only when neither `react` nor `@types/react` provides types.
      if (!resolved && (specifier === 'react' || specifier === 'react/jsx-runtime')) {
        needVirtualReact = true
        resolved = {
          resolvedFileName: VIRTUAL_REACT_PATH,
          extension: ts.Extension.Dts,
          isExternalLibraryImport: true,
        }
      }
    } else if (specifier.startsWith('#')) {
      // Resolve package.json `"imports"` (e.g. `#kit` in `@molecule/app-ui-react`) within the owning package.
      const owner = containingRootFor(containingFile)
      if (owner) {
        const ownerPkg = readConfinedPackageJson(owner.root, io)
        if (ownerPkg?.imports && typeof ownerPkg.imports === 'object') {
          const importsMap = ownerPkg.imports as Record<string, unknown>
          const rawTarget = importsMap[specifier]
          const picked =
            pickConditionalExportTarget(rawTarget, conditions, true) ??
            pickConditionalExportTarget(rawTarget, conditions, false)
          if (picked) {
            for (const rel of declarationCandidatesForTarget(picked)) {
              const checked = confineDeclarationFile(owner.root, rel, io)
              if (checked.escaped)
                noteScanLimit(`Blocked symlink escape in ${owner.name} #imports.`)
              if (checked.path) {
                resolved = {
                  resolvedFileName: checked.path,
                  extension: checked.path.endsWith('.d.mts')
                    ? ts.Extension.Dmts
                    : checked.path.endsWith('.d.cts')
                      ? ts.Extension.Dcts
                      : ts.Extension.Dts,
                  isExternalLibraryImport: owner.root !== realPkgRoot,
                }
                break
              }
            }
          }
        }
      }
    } else {
      // Relative import inside the current confined package.
      const tsRes = ts.resolveModuleName(
        specifier,
        containingFile,
        compilerOptions,
        host,
      ).resolvedModule
      if (tsRes && isAllowedDeclarationOrManifest(tsRes.resolvedFileName)) {
        const canonical = confinedRealPath(tsRes.resolvedFileName)
        if (canonical) {
          resolved = { ...tsRes, resolvedFileName: canonical }
        }
      }
    }

    resolvedModules.set(key, resolved)
    return resolved
  }

  host.resolveModuleNames = (moduleNames, containingFile) =>
    moduleNames.map((name) => resolveExternalOrLocal(name, containingFile))

  const program = ts.createProgram([VIRTUAL_LIB_PATH, entryFilePath], compilerOptions, host)
  const entryFile = program.getSourceFile(entryFilePath)
  if (!entryFile) {
    throw new Error(`Could not load declaration entry ${entryFilePath}`)
  }

  const trackedFiles = [...trackedFileMap.values()].sort((a, b) => a.path.localeCompare(b.path))
  const depIdentities = [...packageRoots.values()]
    .map((p) => `${p.name}@${p.version ?? '0.0.0'}@${p.root}`)
    .sort()
  const hash = createHash('sha256')
  hash.update(`${pkgName}@${pkgVersion ?? '0.0.0'}\0${subpath}\0${conditions.join(',')}\n`)
  for (const dep of depIdentities) hash.update(`dep:${dep}\n`)
  for (const file of trackedFiles) hash.update(`file:${file.path}:${file.sha256}\n`)
  const contentHash = hash.digest('hex').slice(0, 24)

  const cached: CachedProgramEntry = {
    contentHash,
    trackedFiles,
    depIdentities,
    packageRoots,
    program,
    entryFile,
    scanIncomplete,
    scanNotes,
  }
  if (allowCache && !scanIncomplete) {
    lruSet(programCache, cacheKey, cached, MAX_PROGRAM_CACHE_ENTRIES)
  }
  return cached
}

/** Resolve an alias symbol chain safely with cycle detection. */
function resolveAliasSafe(
  ts: TS,
  checker: tsTypes.TypeChecker,
  sym: tsTypes.Symbol,
): tsTypes.Symbol {
  let current = sym
  const seen = new Set<tsTypes.Symbol>()
  while ((current.flags & ts.SymbolFlags.Alias) !== 0 && !seen.has(current)) {
    seen.add(current)
    try {
      const next = checker.getAliasedSymbol(current)
      if (
        !next ||
        next === current ||
        (next.flags & ts.SymbolFlags.Transient && !next.declarations?.length)
      ) {
        break
      }
      current = next
    } catch (_error) {
      break
    }
  }
  return current
}

/** Determine which installed package owns a SourceFile. */
function ownerPackageOfFile(
  fileName: string,
  packageRoots: ReadonlyMap<string, AllowedPackage>,
): AllowedPackage | undefined {
  if (fileName.startsWith('/__molecule_contract_virtual__')) return undefined
  const normalized = resolve(fileName)
  let best: AllowedPackage | undefined
  for (const [root, info] of packageRoots) {
    if (normalized === root || normalized.startsWith(root + sep)) {
      if (!best || root.length > best.root.length) best = info
    }
  }
  return best
}

const IGNORED_THIRD_PARTY_PACKAGES = new Set([
  'react',
  'react-dom',
  'react-router',
  'react-router-dom',
  '@types/react',
  '@types/react-dom',
  '@types/node',
  'csstype',
  'typescript',
  'zod',
  'express',
  '@types/express',
  '@types/express-serve-static-core',
  '@types/serve-static',
  '@types/qs',
  '@types/body-parser',
  '@types/range-parser',
  '@types/send',
  '@types/connect',
  '@types/http-errors',
  'undici',
  'undici-types',
])

function isSkippedLibrarySymbol(
  ts: TS,
  sym: tsTypes.Symbol,
  packageRoots: ReadonlyMap<string, AllowedPackage>,
  realPkgRoot?: string,
): boolean {
  if ((sym.flags & ts.SymbolFlags.TypeParameter) !== 0) return true
  const decls = sym.declarations
  if (!decls || decls.length === 0) return true
  // Only follow standalone top-level type/value declarations, never interface method/property signatures or parameters.
  const hasTopLevelDecl = decls.some(
    (d) =>
      ts.isInterfaceDeclaration(d) ||
      ts.isTypeAliasDeclaration(d) ||
      ts.isClassDeclaration(d) ||
      ts.isEnumDeclaration(d) ||
      ts.isFunctionDeclaration(d) ||
      ts.isModuleDeclaration(d),
  )
  if (!hasTopLevelDecl) return true
  const sf = decls[0]!.getSourceFile()
  if (sf.fileName.startsWith('/__molecule_contract_virtual__')) return true
  const owner = ownerPackageOfFile(sf.fileName, packageRoots)
  if (!owner) return true
  if (IGNORED_THIRD_PARTY_PACKAGES.has(owner.name)) return true
  const symName = sym.getName()
  // Skip internal framework helper symbols (such as Zod v4 `$Zod*` / `$strip` internals) from external deps.
  if (realPkgRoot && owner.root !== realPkgRoot && symName.startsWith('$')) return true
  if (
    /^\$Zod|^Zod(?:Type|Object|String|Number|Boolean|Optional|Nullable|Array|Enum|Union|Literal|Record|Unknown|Any|Effects)/.test(
      symName,
    )
  ) {
    return true
  }
  return false
}

/** Find matching `>` index for `<` at `openIdx`, respecting nested `<>`, `()`, `{}`, `[]`, and quotes. */
function findMatchingAngleEnd(text: string, openIdx: number): number {
  let angle = 0
  let paren = 0
  let brace = 0
  let bracket = 0
  let quote: string | null = null
  for (let i = openIdx; i < text.length; i++) {
    const ch = text[i]!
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
    if (ch === '(') paren++
    else if (ch === ')' && paren > 0) paren--
    else if (ch === '{') brace++
    else if (ch === '}' && brace > 0) brace--
    else if (ch === '[') bracket++
    else if (ch === ']' && bracket > 0) bracket--
    else if (paren === 0 && brace === 0 && bracket === 0) {
      if (ch === '<') angle++
      else if (ch === '>' && text[i - 1] !== '=') {
        angle--
        if (angle === 0) return i
      }
    }
  }
  return -1
}

/** Split top-level comma-separated generic arguments inside `<...>`. */
function splitTopLevelGenericArgs(inner: string): string[] {
  const out: string[] = []
  let angle = 0
  let paren = 0
  let brace = 0
  let bracket = 0
  let quote: string | null = null
  let start = 0
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i]!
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
    if (ch === '<') angle++
    else if (ch === '>' && inner[i - 1] !== '=' && angle > 0) angle--
    else if (ch === '(') paren++
    else if (ch === ')' && paren > 0) paren--
    else if (ch === '{') brace++
    else if (ch === '}' && brace > 0) brace--
    else if (ch === '[') bracket++
    else if (ch === ']' && bracket > 0) bracket--
    else if (ch === ',' && angle === 0 && paren === 0 && brace === 0 && bracket === 0) {
      out.push(inner.slice(start, i).trim())
      start = i + 1
    }
  }
  const tail = inner.slice(start).trim()
  if (tail) out.push(tail)
  return out
}

/**
 * Collapse noisy external library internals (such as Zod v4 `$ZodTypeInternals<...>`,
 * `$strip`/`$strict`/`$passthrough`, and `z.ZodUnknown & z.ZodType<...>`) without
 * altering user domain types.
 */
function collapseNoisyLibraryTypeText(raw: string): string {
  let text = raw
  if (!text.includes('Zod') && !text.includes('$strip') && !text.includes('$strict')) {
    return text
  }
  // Collapse `z.ZodType<Out, In, z.core.$ZodTypeInternals<...>>` -> `z.ZodType<Out>` (or `<Out, In>`).
  for (let pass = 0; pass < 4; pass++) {
    const prev = text
    let out = ''
    let cursor = 0
    const zodTypeRe = /\b(?:z\.)?ZodType</g
    let m: RegExpExecArray | null
    while ((m = zodTypeRe.exec(text)) !== null) {
      const openIdx = m.index + m[0].length - 1
      const closeIdx = findMatchingAngleEnd(text, openIdx)
      if (closeIdx < 0) continue
      const inner = text.slice(openIdx + 1, closeIdx)
      const args = splitTopLevelGenericArgs(inner)
      const hasInternals = args.some((arg) => /\$Zod|ZodTypeInternals/.test(arg))
      if (hasInternals && args.length >= 2) {
        out += text.slice(cursor, m.index)
        const prefix = m[0].slice(0, -1)
        const outputType = args[0]!
        const inputType = args[1]!
        const compact =
          inputType === 'unknown' || inputType === outputType
            ? `${prefix}<${outputType}>`
            : `${prefix}<${outputType}, ${inputType}>`
        out += compact
        cursor = closeIdx + 1
        zodTypeRe.lastIndex = cursor
      }
    }
    out += text.slice(cursor)
    text = out
      .replace(/\b(?:z\.)?ZodUnknown\s*&\s*((?:z\.)?ZodType<)/g, '$1')
      .replace(/,\s*(?:z\.core\.)?\$(?:strip|strict|passthrough)\b/g, '')
    if (text === prev) break
  }
  return text
}

/** Clean up TypeScript's `import("...").Name` qualifiers, noisy library internals, and em-dashes. */
function sanitizeTypeText(raw: string): string {
  return stripEmDashes(
    collapseNoisyLibraryTypeText(
      raw
        .replace(/import\(["'][^"']+["']\)\./g, '')
        .replace(/(\?:\s*[^,)=]+?)\s*\|\s*undefined(?=[,)])/g, '$1'),
    ),
  )
}

/** Format a resolved TypeScript type cleanly without absolute paths, local namespace prefixes, or truncation. */
function formatTypeClean(
  ts: TS,
  checker: tsTypes.TypeChecker,
  type: tsTypes.Type,
  _enclosingNode?: tsTypes.Node,
): string {
  const flags =
    ts.TypeFormatFlags.NoTruncation |
    ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope |
    ts.TypeFormatFlags.NoTypeReduction
  const printed = checker.typeToString(type, undefined, flags)
  return sanitizeTypeText(printed)
}

/** Extract a concise first-sentence JSDoc summary plus `@default`/`@throws`/`@deprecated` notes. */
function extractConciseNotes(ts: TS, checker: tsTypes.TypeChecker, sym: tsTypes.Symbol): string[] {
  const notes: string[] = []
  const doc = ts.displayPartsToString(sym.getDocumentationComment(checker)).trim()
  if (doc) {
    const clean = stripEmDashes(doc.replace(/\s+/g, ' '))
    const firstSentence = clean.match(/^(.+?[.!?])(?:\s|$)/)?.[1] ?? clean
    notes.push(firstSentence.length <= 160 ? firstSentence : `${firstSentence.slice(0, 157)}...`)
  }
  const tags = sym.getJsDocTags(checker)
  for (const tag of tags) {
    if (tag.name === 'default' || tag.name === 'throws' || tag.name === 'deprecated') {
      const text = stripEmDashes(
        (tag.text?.map((p) => p.text).join('') ?? '').replace(/\s+/g, ' ').trim(),
      )
      if (text) {
        const entry = `@${tag.name} ${text}`
        notes.push(entry.length <= 140 ? entry : `${entry.slice(0, 137)}...`)
      } else if (tag.name === 'deprecated') {
        notes.push('@deprecated')
      }
    }
  }
  return notes.slice(0, 2)
}

const DROPPED_DECL_MODIFIERS = new Set<tsTypes.SyntaxKind>()

function droppedModifiers(ts: TS): ReadonlySet<tsTypes.SyntaxKind> {
  if (DROPPED_DECL_MODIFIERS.size === 0) {
    DROPPED_DECL_MODIFIERS.add(ts.SyntaxKind.ExportKeyword)
    DROPPED_DECL_MODIFIERS.add(ts.SyntaxKind.DefaultKeyword)
    DROPPED_DECL_MODIFIERS.add(ts.SyntaxKind.DeclareKeyword)
    DROPPED_DECL_MODIFIERS.add(ts.SyntaxKind.AsyncKeyword)
  }
  return DROPPED_DECL_MODIFIERS
}

function cleanModifiers(ts: TS, node: tsTypes.Node): tsTypes.ModifierLike[] | undefined {
  const dropped = droppedModifiers(ts)
  const mods = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined
  const kept = (mods ?? []).filter((m) => !dropped.has(m.kind))
  return kept.length > 0 ? kept : undefined
}

function printAstNode(ts: TS, node: tsTypes.Node, sf: tsTypes.SourceFile): string {
  const printer = ts.createPrinter({ removeComments: true })
  const raw = printer
    .printNode(ts.EmitHint.Unspecified, node, sf)
    .replace(/^((?: {4})+)/gm, (indent) => ' '.repeat(indent.length / 2))
  return sanitizeTypeText(raw)
}

function collectLiteralUnionInfo(
  ts: TS,
  type: tsTypes.Type,
): { literalStrings: string[]; isDiscriminatedUnion: boolean; isPureBoolean: boolean } {
  const nonNullish = (type.isUnion() ? type.types : [type]).filter(
    (t) => (t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Void)) === 0,
  )
  if (nonNullish.length === 0) {
    return { literalStrings: [], isDiscriminatedUnion: false, isPureBoolean: false }
  }
  const literalStrings: string[] = []
  let hasStringOrNumberLiteral = false
  let allBoolean = true
  for (const arm of nonNullish) {
    if (arm.isStringLiteral()) {
      hasStringOrNumberLiteral = true
      allBoolean = false
      if (!literalStrings.includes(arm.value)) literalStrings.push(arm.value)
    } else if (arm.isNumberLiteral()) {
      hasStringOrNumberLiteral = true
      allBoolean = false
      const str = String(arm.value)
      if (!literalStrings.includes(str)) literalStrings.push(str)
    } else if ((arm.flags & (ts.TypeFlags.Boolean | ts.TypeFlags.BooleanLiteral)) !== 0) {
      // boolean / true / false
    } else {
      allBoolean = false
    }
  }
  const isPureBoolean =
    allBoolean &&
    !hasStringOrNumberLiteral &&
    nonNullish.every((t) => (t.flags & (ts.TypeFlags.Boolean | ts.TypeFlags.BooleanLiteral)) !== 0)
  return {
    literalStrings,
    isDiscriminatedUnion: hasStringOrNumberLiteral && nonNullish.length >= 2,
    isPureBoolean,
  }
}

/**
 * Extract compact per-member behavioral JSDoc for discriminated literal union properties
 * (e.g. `panel?: 'follow' | 'tap'`, `align?: 'row' | 'first-target'`, `preserveSlug?: boolean | 'published'`)
 * and optional boolean option properties with explicit defaults or toggle semantics.
 *
 * Returns `undefined` for mundane data fields so ordinary models stay compact.
 */
function extractPropertyBehavioralDoc(
  ts: TS,
  checker: tsTypes.TypeChecker,
  propSym: tsTypes.Symbol,
  propType: tsTypes.Type,
  isOptional: boolean,
): string | undefined {
  const { literalStrings, isDiscriminatedUnion, isPureBoolean } = collectLiteralUnionInfo(
    ts,
    propType,
  )
  if (!isDiscriminatedUnion && !(isOptional && isPureBoolean)) return undefined

  const rawDoc = ts.displayPartsToString(propSym.getDocumentationComment(checker)).trim()
  const defaultTag = propSym
    .getJsDocTags(checker)
    .find((t) => t.name === 'default' || t.name === 'defaultValue')
  const defaultVal = defaultTag
    ? stripEmDashes(
        (defaultTag.text?.map((p) => p.text).join('') ?? '').replace(/\s+/g, ' ').trim(),
      )
    : ''

  if (!rawDoc && !defaultVal) return undefined

  let cleaned = stripEmDashes(
    rawDoc
      .replace(/\{@link\s+([^|}]+?)(?:\s*\|\s*([^}]+))?\}/g, (_m, target: string, label?: string) =>
        (label ?? target).trim(),
      )
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\n\s*[-•*]\s+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  )
  if (defaultVal && !/\bdefault\b/i.test(cleaned)) {
    cleaned = cleaned ? `${cleaned} Default: ${defaultVal}.` : `Default: ${defaultVal}.`
  }
  if (!cleaned) return undefined

  if (isDiscriminatedUnion) {
    const mentionsVariantDef = (text: string): boolean =>
      literalStrings.some((lit) => {
        const esc = lit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        return new RegExp(`['"\`]?${esc}['"\`]?(?:\\s*\\([^)]{1,24}\\))?\\s*:`, 'i').test(text)
      })
    // If a generic lead-in sentence precedes per-variant definitions (e.g.
    // "How this kind reaches the phone panel. 'follow' (default): ... 'tap': ..."),
    // start at the variant definitions so every option arm's behavior fits cleanly.
    const firstSentenceEnd = cleaned.search(/[.!?]\s+/)
    if (firstSentenceEnd > 0) {
      const lead = cleaned.slice(0, firstSentenceEnd + 1)
      const tail = cleaned.slice(firstSentenceEnd + 1).trim()
      if (tail.length > 0 && !mentionsVariantDef(lead) && mentionsVariantDef(tail)) {
        cleaned = tail
      }
    }
    return truncateCleanSentence(cleaned, 320)
  }

  // Optional boolean option: only include when JSDoc states a default or concrete toggle effect.
  if (
    !/\b(?:default|when\s+(?:true|false)|set\s+['"]?(?:true|false)|enables?|disables?|prevents?|allows?|opt-in|before\s+the\s+reader|guest|preserve|omit|strip|skip|force|strict)\b/i.test(
      cleaned,
    )
  ) {
    return undefined
  }
  return truncateCleanSentence(cleaned, 120)
}

function printInterfaceDeclarationWithBehavioralDocs(
  ts: TS,
  checker: tsTypes.TypeChecker,
  iface: tsTypes.InterfaceDeclaration,
  exportName: string,
  enclosingNode: tsTypes.Node,
): string {
  const sf = iface.getSourceFile()
  const f = ts.factory
  const makeName = (original: tsTypes.Identifier | undefined): tsTypes.Identifier =>
    original && original.text === exportName ? original : f.createIdentifier(exportName)

  const memberComments = new Map<tsTypes.TypeElement, string>()
  for (const member of iface.members) {
    if (!ts.isPropertySignature(member)) continue
    const propSym = checker.getSymbolAtLocation(member.name)
    if (!propSym) continue
    const propType = checker.getTypeOfSymbolAtLocation(propSym, enclosingNode)
    const isOpt = Boolean(member.questionToken) || (propSym.flags & ts.SymbolFlags.Optional) !== 0
    const doc = extractPropertyBehavioralDoc(ts, checker, propSym, propType, isOpt)
    if (doc) memberComments.set(member, doc)
  }

  const updated = f.updateInterfaceDeclaration(
    iface,
    cleanModifiers(ts, iface),
    makeName(iface.name),
    iface.typeParameters,
    iface.heritageClauses,
    iface.members,
  )
  if (memberComments.size === 0) {
    return printAstNode(ts, updated, sf)
  }

  const emptyHeader = printAstNode(
    ts,
    f.updateInterfaceDeclaration(
      iface,
      cleanModifiers(ts, iface),
      makeName(iface.name),
      iface.typeParameters,
      iface.heritageClauses,
      [],
    ),
    sf,
  )
  const openIdx = emptyHeader.indexOf('{')
  const headerPrefix =
    openIdx >= 0 ? emptyHeader.slice(0, openIdx).trimEnd() : `interface ${exportName}`
  const lines: string[] = [`${headerPrefix} {`]
  for (const member of iface.members) {
    const memberText = printAstNode(ts, member, sf)
    const indented = memberText
      .split('\n')
      .map((l) => `  ${l}`)
      .join('\n')
    const comment = memberComments.get(member)
    if (!comment) {
      lines.push(indented)
    } else if (indented.includes('\n')) {
      lines.push(`  // ${comment}`, indented)
    } else {
      lines.push(`${indented} // ${comment}`)
    }
  }
  lines.push('}')
  return lines.join('\n')
}

/** Declaration source files belonging to external React/DOM/lib type definitions. */
function isExternalPlatformDeclarationFile(fileName: string): boolean {
  if (fileName === VIRTUAL_REACT_PATH || fileName === VIRTUAL_LIB_PATH) return true
  const norm = fileName.replace(/\\/g, '/')
  return (
    /(?:^|\/)node_modules\/@types\/react(?:-dom|-native)?\//.test(norm) ||
    /(?:^|\/)lib\.[^/]+\.d\.ts$/.test(norm)
  )
}

/** Shared DOM/ARIA/HTML base interface names inherited by UI primitives. */
const DOM_PLUMBING_INTERFACE_NAMES: ReadonlySet<string> = new Set([
  'HTMLAttributes',
  'AllHTMLAttributes',
  'AriaAttributes',
  'DOMAttributes',
  'RefAttributes',
  'Attributes',
  'HTMLElementProps',
  'AriaProps',
  'DOMEventProps',
  'GlobalHTMLAttributes',
  'BaseProps',
  'ButtonHTMLAttributes',
  'InputHTMLAttributes',
  'TextareaHTMLAttributes',
  'LabelHTMLAttributes',
  'FormHTMLAttributes',
  'SelectHTMLAttributes',
  'AnchorHTMLAttributes',
])

/** Primary interactive, value, composition, and styling seams never collapsed as DOM boilerplate. */
const PRIMARY_COMPONENT_SEAM_PROPS: ReadonlySet<string> = new Set([
  'children',
  'disabled',
  'className',
  'onClick',
  'onChange',
  'onValueChange',
  'onSubmit',
  'onFormSubmit',
  'onClear',
  'onClose',
  'onOpen',
  'onToggle',
  'onSelect',
  'onCancel',
  'onConfirm',
  'onDismiss',
  'type',
  'value',
  'defaultValue',
  'placeholder',
  'required',
  'readOnly',
  'name',
  'rows',
  'htmlFor',
  'noValidate',
  'action',
  'method',
])

/** Secondary native HTML element attributes ranked below primary component options and callbacks. */
const SECONDARY_NATIVE_HTML_PROPS: ReadonlySet<string> = new Set([
  'autoFocus',
  'autoComplete',
  'inputMode',
  'pattern',
  'minLength',
  'maxLength',
  'cols',
  'form',
  'onInput',
  'wrap',
  'multiple',
  'accept',
  'step',
  'min',
  'max',
  'autoCapitalize',
  'autoCorrect',
  'enterKeyHint',
])

/** Low-level DOM/ARIA/event plumbing names (used when tsc flattened an inherited interface inline). */
function isVerboseDomBoilerplateProp(name: string): boolean {
  if (PRIMARY_COMPONENT_SEAM_PROPS.has(name)) return false
  if (name.startsWith('aria-') || name.startsWith('data-')) return true
  if (
    name === 'key' ||
    name === 'ref' ||
    name === 'id' ||
    name === 'tabIndex' ||
    name === 'role' ||
    name === 'title' ||
    name === 'lang' ||
    name === 'dir' ||
    name === 'draggable' ||
    name === 'spellCheck' ||
    name === 'slot' ||
    name === 'style' ||
    name === 'testId' ||
    name === 'automationId'
  ) {
    return true
  }
  if (
    /^on(?:Mouse|Key|Focus|Blur|Pointer|Touch|Drag|Animation|Transition|DoubleClick|ContextMenu|Wheel|Scroll|Copy|Cut|Paste)/.test(
      name,
    )
  ) {
    return true
  }
  return false
}

function isDeclaredOnDomBaseInterface(ts: TS, decl: tsTypes.Declaration): boolean {
  const parent = decl.parent
  if (!parent || !ts.isInterfaceDeclaration(parent)) return false
  return DOM_PLUMBING_INTERFACE_NAMES.has(parent.name.text)
}

/**
 * True when a property declaration lives directly on a package-owned interface/type (NOT an
 * external platform/React lib file, NOT a DOM/ARIA base interface, and NOT a tsc-flattened
 * anonymous `{ ... }` type literal). Package-owned declaration origin ALWAYS overrides prop-name
 * heuristics so props like `ModalProps.title` are never misclassified as inherited HTML attributes.
 */
function isPackageOwnedNonDomDecl(ts: TS, decl: tsTypes.Declaration): boolean {
  if (isExternalPlatformDeclarationFile(decl.getSourceFile().fileName)) return false
  if (isDeclaredOnDomBaseInterface(ts, decl)) return false
  if (decl.parent && ts.isTypeLiteralNode(decl.parent)) return false
  return true
}

/**
 * Classify whether an optional component prop is genuinely inherited DOM/ARIA/React plumbing
 * using declaration-origin inspection first (`@types/react`, `VIRTUAL_REACT_PATH`, `lib.*.d.ts`,
 * inherited DOM/ARIA base interfaces), with fallback ONLY for tsc-flattened inline object literals.
 */
function isInheritedDomPlumbingProp(
  ts: TS,
  prop: tsTypes.Symbol,
  forceInclude: ReadonlySet<string>,
): boolean {
  const name = prop.getName()
  if (forceInclude.has(name)) return false
  if (name === 'key') return true
  const decls = prop.getDeclarations() ?? []
  // Declaration-origin override: if ANY declaration belongs to a package-owned non-DOM interface
  // (e.g. `ModalProps.title`), NEVER classify it as inherited DOM boilerplate.
  if (decls.some((d) => isPackageOwnedNonDomDecl(ts, d))) {
    return false
  }
  if (
    decls.length > 0 &&
    decls.every((d) => isExternalPlatformDeclarationFile(d.getSourceFile().fileName))
  ) {
    return !PRIMARY_COMPONENT_SEAM_PROPS.has(name)
  }
  if (decls.length > 0 && decls.every((d) => isDeclaredOnDomBaseInterface(ts, d))) {
    return !PRIMARY_COMPONENT_SEAM_PROPS.has(name)
  }
  // ONLY when tsc flattened an inline object literal (erasing interface origin) or no decl exists,
  // collapse low-level DOM/ARIA/event plumbing while retaining primary callbacks and options.
  const isFlattenedInline =
    decls.length === 0 || decls.every((d) => d.parent && ts.isTypeLiteralNode(d.parent))
  if (isFlattenedInline && isVerboseDomBoilerplateProp(name)) {
    return true
  }
  return false
}

function propHasCallbackType(ts: TS, type: tsTypes.Type): boolean {
  const arms = type.isUnion() ? type.types : [type]
  return arms.some(
    (arm) =>
      (arm.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)) === 0 &&
      arm.getCallSignatures().length > 0,
  )
}

/** Summarize an interface/object type's members cleanly at a member boundary (never mid-member). */
function formatObjectMembersDeclaration(
  ts: TS,
  checker: tsTypes.TypeChecker,
  typeName: string | null,
  props: readonly tsTypes.Symbol[],
  enclosingNode: tsTypes.Node,
  options: {
    forceInclude?: ReadonlySet<string>
    maxMembers?: number
    maxChars?: number
    filterDomBoilerplate?: boolean
    compactComponentProps?: boolean
  } = {},
): {
  declaration: string
  omittedMembers: string[]
  omittedMemberCount: number
  omittedOwnMembers: string[]
  omittedInheritedDomCount: number
  keptProps: tsTypes.Symbol[]
  summarizedInheritedDom?: boolean
} {
  const maxMembers = options.maxMembers ?? MAX_DECL_MEMBERS_FULL
  const maxChars = options.maxChars ?? MAX_DECL_CHARS_FULL
  const forceInclude = options.forceInclude ?? new Set<string>()
  const filterDom = Boolean(options.filterDomBoilerplate)
  const compactComponent = Boolean(options.compactComponentProps)

  const required: tsTypes.Symbol[] = []
  const callbackOptional: tsTypes.Symbol[] = []
  const coreOptional: tsTypes.Symbol[] = []
  const domainOptional: tsTypes.Symbol[] = []
  const secondaryHtmlOptional: tsTypes.Symbol[] = []
  const boilerplateOptional: tsTypes.Symbol[] = []

  const CORE_CONTROL_PROPS: ReadonlySet<string> = new Set([
    'title',
    'variant',
    'color',
    'size',
    'type',
    'loading',
    'loadingText',
    'disabled',
    'label',
    'labelPosition',
    'error',
    'hint',
    'value',
    'placeholder',
    'required',
    'children',
    'className',
    'fullWidth',
    'clearable',
    'autoResize',
    'rows',
    'noValidate',
    'submitError',
  ])

  for (const prop of props) {
    const name = prop.getName()
    // Omit JSX runtime's synthetic `key` attribute from component prop summaries unless requested.
    if (filterDom && name === 'key' && !forceInclude.has(name)) continue
    const isOpt = (prop.flags & ts.SymbolFlags.Optional) !== 0
    if (forceInclude.has(name) || !isOpt) {
      required.push(prop)
      continue
    }
    if (filterDom && isInheritedDomPlumbingProp(ts, prop, forceInclude)) {
      boilerplateOptional.push(prop)
      continue
    }
    const decls = prop.getDeclarations() ?? []
    const hasOwnInterfaceDecl = decls.some((d) => isPackageOwnedNonDomDecl(ts, d))
    if (filterDom && !hasOwnInterfaceDecl && SECONDARY_NATIVE_HTML_PROPS.has(name)) {
      secondaryHtmlOptional.push(prop)
      continue
    }
    if (compactComponent) {
      const pType = checker.getTypeOfSymbolAtLocation(prop, enclosingNode)
      const isCallback = propHasCallbackType(ts, pType)
      const isUnion = collectLiteralUnionInfo(ts, pType).isDiscriminatedUnion
      if (isCallback) {
        // Put domain-specific callbacks (onChange, onValueChange, onClear, onSubmit) ahead of generic onClick.
        if (name === 'onClick') callbackOptional.push(prop)
        else callbackOptional.unshift(prop)
      } else if (isUnion || CORE_CONTROL_PROPS.has(name)) {
        coreOptional.push(prop)
      } else {
        domainOptional.push(prop)
      }
    } else {
      domainOptional.push(prop)
    }
  }

  // Keep domain-specific callbacks in original declaration order ahead of generic `onClick`.
  const specificCallbacks = callbackOptional.filter((p) => p.getName() !== 'onClick').reverse()
  const clickCallbacks = callbackOptional.filter((p) => p.getName() === 'onClick')
  // Only include generic `onClick` in the high-priority callback slot when the component has no
  // specialized change/submit callback (e.g. Button keeps onClick; Input/Textarea prioritize onChange/onValueChange).
  const highCallbacks =
    specificCallbacks.length > 0 ? specificCallbacks : [...specificCallbacks, ...clickCallbacks]
  const lowCallbacks = specificCallbacks.length > 0 ? clickCallbacks : []

  const shouldCollapseDom = filterDom && boilerplateOptional.length > 0
  const inheritedDomPropNames = new Set<string>([
    ...boilerplateOptional.map((p) => p.getName()),
    ...secondaryHtmlOptional.map((p) => p.getName()),
  ])
  const ordered = [
    ...required,
    ...highCallbacks,
    ...coreOptional,
    ...domainOptional,
    ...lowCallbacks,
    ...secondaryHtmlOptional,
    ...(shouldCollapseDom ? [] : boilerplateOptional),
  ]
  const keptLines: string[] = []
  const keptProps: tsTypes.Symbol[] = []
  const omittedOwnMembers: string[] = []
  const omittedInheritedDomMembers: string[] = []
  const summaryReserve = shouldCollapseDom || compactComponent ? 84 : 0
  let usedChars = (typeName ? `interface ${typeName} {\n}`.length : 4) + summaryReserve

  for (const prop of ordered) {
    const name = prop.getName()
    const isOpt = (prop.flags & ts.SymbolFlags.Optional) !== 0
    const isRo =
      prop.valueDeclaration !== undefined &&
      ts.canHaveModifiers(prop.valueDeclaration) &&
      (ts.getModifiers(prop.valueDeclaration) ?? []).some(
        (m) => m.kind === ts.SyntaxKind.ReadonlyKeyword,
      )
    const propType = checker.getTypeOfSymbolAtLocation(prop, enclosingNode)
    const renderedKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : JSON.stringify(name)
    let typeStr = formatTypeClean(ts, checker, propType, enclosingNode)
    if (isOpt && typeStr.endsWith(' | undefined')) {
      typeStr = typeStr.slice(0, -' | undefined'.length)
    }
    const behavioralDoc = compactComponent
      ? undefined
      : extractPropertyBehavioralDoc(ts, checker, prop, propType, isOpt)
    const baseLine = `  ${isRo ? 'readonly ' : ''}${renderedKey}${isOpt ? '?' : ''}: ${typeStr};`
    const annotatedLine = behavioralDoc ? `${baseLine} // ${behavioralDoc}` : baseLine
    const line =
      usedChars + annotatedLine.length + 1 <= maxChars || keptProps.length === 0
        ? annotatedLine
        : baseLine
    if (
      keptProps.length > 0 &&
      (keptProps.length >= maxMembers || usedChars + line.length + 1 > maxChars)
    ) {
      if (inheritedDomPropNames.has(name)) omittedInheritedDomMembers.push(name)
      else omittedOwnMembers.push(name)
      continue
    }
    keptLines.push(line)
    keptProps.push(prop)
    usedChars += line.length + 1
  }

  if (shouldCollapseDom) {
    for (const prop of boilerplateOptional) {
      omittedInheritedDomMembers.push(prop.getName())
    }
  }

  const omittedMembers = [...omittedOwnMembers, ...omittedInheritedDomMembers]
  let summarizedInline = false
  if (filterDom || compactComponent) {
    if (omittedOwnMembers.length > 0 && omittedInheritedDomMembers.length > 0) {
      const previewCount = omittedOwnMembers.length <= 4 ? omittedOwnMembers.length : 3
      const preview = omittedOwnMembers.slice(0, previewCount).join(', ')
      const more = omittedOwnMembers.length > previewCount ? ', ...' : ''
      keptLines.push(
        `  /* +${omittedOwnMembers.length} more props (${preview}${more}); +${omittedInheritedDomMembers.length} inherited HTML/ARIA props */`,
      )
      summarizedInline = true
    } else if (omittedInheritedDomMembers.length > 0) {
      keptLines.push(
        `  /* +${omittedInheritedDomMembers.length} inherited HTML/ARIA props; request members: [...] */`,
      )
      summarizedInline = true
    } else if (compactComponent && omittedOwnMembers.length > 0) {
      const previewCount = omittedOwnMembers.length <= 5 ? omittedOwnMembers.length : 4
      const preview = omittedOwnMembers.slice(0, previewCount).join(', ')
      const more = omittedOwnMembers.length > previewCount ? ', ...' : ''
      keptLines.push(
        `  /* +${omittedOwnMembers.length} more props (${preview}${more}); request members: [...] */`,
      )
      summarizedInline = true
    }
  }

  const body = keptLines.length > 0 ? `{\n${keptLines.join('\n')}\n}` : '{}'
  const declaration = typeName ? `interface ${typeName} ${body}` : body
  return {
    declaration,
    omittedMembers,
    omittedMemberCount: omittedMembers.length,
    omittedOwnMembers,
    omittedInheritedDomCount: omittedInheritedDomMembers.length,
    keptProps,
    ...(summarizedInline ? { summarizedInheritedDom: true } : {}),
  }
}

/**
 * Rewrite an oversized inline object type literal inside a React/framework component wrapper
 * (e.g. `ForwardRefExoticComponent<{ ...46 fields... } & {} & RefAttributes<HTMLButtonElement>>`)
 * into a concise named props reference so components emit ONE compact props projection instead
 * of double-rendering both a 2 KB raw declaration and resolved props.
 */
function compactInlineComponentTypeNode(
  ts: TS,
  typeNode: tsTypes.TypeNode,
  propsTypeName: string,
): { node: tsTypes.TypeNode; compacted: boolean } {
  const f = ts.factory
  let compacted = false

  const transform = (node: tsTypes.TypeNode): tsTypes.TypeNode => {
    if (ts.isTypeLiteralNode(node) && node.members.length > 6) {
      compacted = true
      return f.createTypeReferenceNode(propsTypeName)
    }
    if (ts.isIntersectionTypeNode(node)) {
      const nextParts: tsTypes.TypeNode[] = []
      for (const part of node.types) {
        if (ts.isTypeLiteralNode(part) && part.members.length === 0) continue
        nextParts.push(transform(part))
      }
      if (nextParts.length === 1) return nextParts[0]!
      if (nextParts.length > 1) return f.createIntersectionTypeNode(nextParts)
      return node
    }
    if (ts.isParenthesizedTypeNode(node)) {
      return transform(node.type)
    }
    if (ts.isImportTypeNode(node) && node.typeArguments && node.typeArguments.length > 0) {
      const nextArgs = f.createNodeArray(node.typeArguments.map((arg) => transform(arg)))
      return f.updateImportTypeNode(
        node,
        node.argument,
        node.attributes,
        node.qualifier,
        nextArgs,
        node.isTypeOf,
      )
    }
    if (ts.isTypeReferenceNode(node) && node.typeArguments && node.typeArguments.length > 0) {
      const nextArgs = f.createNodeArray(node.typeArguments.map((arg) => transform(arg)))
      return f.updateTypeReferenceNode(node, node.typeName, nextArgs)
    }
    return node
  }

  const next = transform(typeNode)
  return { node: next, compacted }
}

/** Print complete declaration(s) for a resolved symbol, preserving overloads and exported alias name. */
function printSymbolDeclarations(
  ts: TS,
  checker: tsTypes.TypeChecker,
  exportName: string,
  target: tsTypes.Symbol,
  entryFile: tsTypes.SourceFile,
): { declarations: string[]; kind: ContractSymbolKind; typeOnly: boolean } {
  const decls = target.declarations ?? []
  const f = ts.factory
  const printed: string[] = []
  let kind: ContractSymbolKind
  const hasValue = (target.flags & ts.SymbolFlags.Value) !== 0
  const hasType = (target.flags & ts.SymbolFlags.Type) !== 0
  const typeOnly = hasType && !hasValue

  const makeName = (original: tsTypes.Identifier | undefined): tsTypes.Identifier =>
    original && original.text === exportName ? original : f.createIdentifier(exportName)

  // Check for overloaded function declarations first.
  const fnDecls = decls.filter((d): d is tsTypes.FunctionDeclaration => ts.isFunctionDeclaration(d))
  if (fnDecls.length > 0) {
    const isComponentFn =
      /^[A-Z]/.test(exportName) &&
      fnDecls.some((fn) => {
        const retText = fn.type ? fn.type.getText(fn.getSourceFile()) : ''
        if (
          /\b(?:ReactNode|ReactElement|JSX\.Element|VNode|ComponentChildren|TemplateResult)\b/.test(
            retText,
          )
        ) {
          return true
        }
        if (fn.parameters.length === 1) {
          const p = fn.parameters[0]!
          const pName = ts.isIdentifier(p.name) ? p.name.text : ''
          const pTypeText = p.type ? p.type.getText(fn.getSourceFile()) : ''
          if (/^props$/i.test(pName) || /\b[A-Z]\w*Props\b/.test(pTypeText)) return true
        }
        return false
      })
    kind = isComponentFn ? 'component' : /^use[A-Z]/.test(exportName) ? 'hook' : 'function'
    const signatures = fnDecls.filter((d) => !d.body)
    const active = signatures.length > 0 ? signatures : fnDecls
    for (const fn of active) {
      const updated = f.updateFunctionDeclaration(
        fn,
        cleanModifiers(ts, fn),
        fn.asteriskToken,
        makeName(fn.name),
        fn.typeParameters,
        fn.parameters,
        fn.type,
        undefined,
      )
      printed.push(printAstNode(ts, updated, fn.getSourceFile()))
    }
    return { declarations: [...new Set(printed)], kind, typeOnly: false }
  }

  // Variable declarations (`export declare const Foo: ...`).
  const varDecl = decls.find((d): d is tsTypes.VariableDeclaration => ts.isVariableDeclaration(d))
  if (varDecl) {
    const varType = checker.getTypeOfSymbolAtLocation(target, entryFile)
    const typeText = formatTypeClean(ts, checker, varType, entryFile)
    const callSigs = varType.getCallSignatures()
    const isComponent =
      /^[A-Z]/.test(exportName) &&
      (callSigs.length > 0 ||
        /ForwardRefExoticComponent|MemoExoticComponent|ComponentType|FC</.test(typeText))
    kind = isComponent
      ? 'component'
      : /^use[A-Z]/.test(exportName) && callSigs.length > 0
        ? 'hook'
        : callSigs.length > 0
          ? 'function'
          : 'const'

    // If variable has an explicit AST type annotation that is clean and concise, print it directly;
    // collapse giant inline string literal constants (e.g. compiled CSS/JS strings) cleanly to `string`.
    if (varDecl.type) {
      const isLongLiteralType =
        ts.isLiteralTypeNode(varDecl.type) &&
        ts.isStringLiteral(varDecl.type.literal) &&
        varDecl.type.literal.text.length > 120
      if (isLongLiteralType) {
        printed.push(`const ${exportName}: string;`)
      } else {
        const effectiveType =
          kind === 'component'
            ? compactInlineComponentTypeNode(ts, varDecl.type, `${exportName}Props`).node
            : varDecl.type
        const stmt = f.createVariableStatement(
          undefined,
          f.createVariableDeclarationList(
            [f.createVariableDeclaration(f.createIdentifier(exportName), undefined, effectiveType)],
            ts.NodeFlags.Const,
          ),
        )
        printed.push(printAstNode(ts, stmt, varDecl.getSourceFile()))
      }
    } else if (callSigs.length > 0) {
      for (const sig of callSigs) {
        const sigStr = sanitizeTypeText(
          checker.signatureToString(sig, entryFile, ts.TypeFormatFlags.NoTruncation),
        )
        printed.push(`function ${exportName}${sigStr};`)
      }
    } else if ((varType.flags & ts.TypeFlags.StringLiteral) !== 0 && typeText.length > 120) {
      printed.push(`const ${exportName}: string;`)
    } else {
      printed.push(`const ${exportName}: ${typeText};`)
    }
    return { declarations: [...new Set(printed)], kind, typeOnly: false }
  }

  // Interface declaration(s) (handle declaration merging cleanly, preserving behavioral option docs).
  const ifaceDecls = decls.filter((d): d is tsTypes.InterfaceDeclaration =>
    ts.isInterfaceDeclaration(d),
  )
  if (ifaceDecls.length > 0) {
    kind = 'interface'
    for (const iface of ifaceDecls) {
      printed.push(
        printInterfaceDeclarationWithBehavioralDocs(ts, checker, iface, exportName, entryFile),
      )
    }
    return { declarations: [...new Set(printed)], kind, typeOnly: true }
  }

  // Type alias declaration.
  const typeAlias = decls.find((d): d is tsTypes.TypeAliasDeclaration =>
    ts.isTypeAliasDeclaration(d),
  )
  if (typeAlias) {
    kind = 'type'
    const updated = f.updateTypeAliasDeclaration(
      typeAlias,
      cleanModifiers(ts, typeAlias),
      makeName(typeAlias.name),
      typeAlias.typeParameters,
      typeAlias.type,
    )
    printed.push(printAstNode(ts, updated, typeAlias.getSourceFile()))
    return { declarations: printed, kind, typeOnly: true }
  }

  // Class declaration (public members only).
  const classDecl = decls.find((d): d is tsTypes.ClassDeclaration => ts.isClassDeclaration(d))
  if (classDecl) {
    kind = 'class'
    const publicMembers = classDecl.members.filter((member) => {
      if (ts.isClassStaticBlockDeclaration(member) || ts.isSemicolonClassElement(member)) {
        return false
      }
      if (
        member.name &&
        (ts.isPrivateIdentifier(member.name) || ts.isComputedPropertyName(member.name))
      ) {
        return false
      }
      const mods = ts.canHaveModifiers(member) ? (ts.getModifiers(member) ?? []) : []
      return !mods.some(
        (m) => m.kind === ts.SyntaxKind.PrivateKeyword || m.kind === ts.SyntaxKind.ProtectedKeyword,
      )
    })
    const updated = f.updateClassDeclaration(
      classDecl,
      cleanModifiers(ts, classDecl),
      makeName(classDecl.name),
      classDecl.typeParameters,
      classDecl.heritageClauses,
      publicMembers,
    )
    printed.push(printAstNode(ts, updated, classDecl.getSourceFile()))
    return { declarations: printed, kind, typeOnly: false }
  }

  // Enum declaration.
  const enumDecl = decls.find((d): d is tsTypes.EnumDeclaration => ts.isEnumDeclaration(d))
  if (enumDecl) {
    kind = 'enum'
    const updated = f.updateEnumDeclaration(
      enumDecl,
      cleanModifiers(ts, enumDecl),
      makeName(enumDecl.name),
      enumDecl.members,
    )
    printed.push(printAstNode(ts, updated, enumDecl.getSourceFile()))
    return { declarations: printed, kind, typeOnly: false }
  }

  // Namespace / module declaration.
  const modDecl = decls.find((d): d is tsTypes.ModuleDeclaration => ts.isModuleDeclaration(d))
  if (modDecl) {
    kind = 'namespace'
    printed.push(printAstNode(ts, modDecl, modDecl.getSourceFile()))
    return { declarations: printed, kind, typeOnly: !hasValue }
  }

  // Fallback to checker type text.
  const fallbackType = typeOnly
    ? checker.getDeclaredTypeOfSymbol(target)
    : checker.getTypeOfSymbolAtLocation(target, entryFile)
  const fallbackText = formatTypeClean(ts, checker, fallbackType, entryFile)
  printed.push(
    typeOnly ? `type ${exportName} = ${fallbackText};` : `const ${exportName}: ${fallbackText};`,
  )
  return { declarations: printed, kind: typeOnly ? 'type' : 'const', typeOnly }
}

/** Detect if a type alias is a mapped/utility/intersection wrapper whose resolved props help callers. */
function isExpandableTypeAlias(ts: TS, target: tsTypes.Symbol): boolean {
  const alias = target.declarations?.find((d): d is tsTypes.TypeAliasDeclaration =>
    ts.isTypeAliasDeclaration(d),
  )
  if (!alias) return false
  const node = alias.type
  if (
    ts.isMappedTypeNode(node) ||
    ts.isIntersectionTypeNode(node) ||
    ts.isIndexedAccessTypeNode(node) ||
    ts.isConditionalTypeNode(node)
  ) {
    return true
  }
  if (ts.isTypeReferenceNode(node) && node.typeArguments && node.typeArguments.length > 0) {
    return true
  }
  return false
}

/** Extract the component props type from a React component type (FC, ForwardRef, Memo, callable). */
function extractComponentPropsType(
  ts: TS,
  checker: tsTypes.TypeChecker,
  type: tsTypes.Type,
  enclosingNode: tsTypes.Node,
): tsTypes.Type | undefined {
  const callSigs = type.getCallSignatures()
  if (callSigs.length > 0 && callSigs[0]!.parameters.length > 0) {
    return checker.getTypeOfSymbolAtLocation(callSigs[0]!.parameters[0]!, enclosingNode)
  }
  // Handle `ForwardRefExoticComponent<Props>` / `ComponentType<Props>` if call signatures weren't loaded.
  const typeRef = type as tsTypes.TypeReference
  const args = checker.getTypeArguments(typeRef)
  if (args.length > 0) return args[0]
  return undefined
}

/** Unwrap `Promise<T>` / `PromiseLike<T>` so member lookup works on async functions too. */
function unwrapPromiseType(checker: tsTypes.TypeChecker, type: tsTypes.Type): tsTypes.Type {
  const name = type.symbol?.getName()
  if (name === 'Promise' || name === 'PromiseLike') {
    const args = checker.getTypeArguments(type as tsTypes.TypeReference)
    if (args.length === 1) return args[0]!
  }
  return type
}

/** Walk a `ts.Type` collecting referenced non-library symbols for BFS type-following. */
function collectTypeReferences(
  ts: TS,
  checker: tsTypes.TypeChecker,
  type: tsTypes.Type,
  enclosingNode: tsTypes.Node,
  packageRoots: ReadonlyMap<string, AllowedPackage>,
  out: tsTypes.Symbol[],
  seenTypes: Set<tsTypes.Type>,
  walkDepth = 0,
): void {
  if (walkDepth > 6 || seenTypes.has(type)) return
  seenTypes.add(type)

  if (type.aliasSymbol) {
    const aliasName = type.aliasSymbol.getName()
    // For `Pick<T, K>` / `Omit<T, K>`, inspect ONLY the resulting selected properties rather than
    // dragging every unrelated property of `T` (e.g. `Pick<RouteObject, 'element'>`).
    if (aliasName === 'Pick' || aliasName === 'Omit') {
      for (const prop of type.getProperties().slice(0, 32)) {
        const pType = checker.getTypeOfSymbolAtLocation(prop, enclosingNode)
        collectTypeReferences(
          ts,
          checker,
          pType,
          enclosingNode,
          packageRoots,
          out,
          seenTypes,
          walkDepth + 1,
        )
      }
      return
    }
    const resolvedAlias = resolveAliasSafe(ts, checker, type.aliasSymbol)
    if (!isSkippedLibrarySymbol(ts, resolvedAlias, packageRoots)) {
      out.push(resolvedAlias)
    }
    if (type.aliasTypeArguments) {
      for (const arg of type.aliasTypeArguments) {
        collectTypeReferences(
          ts,
          checker,
          arg,
          enclosingNode,
          packageRoots,
          out,
          seenTypes,
          walkDepth + 1,
        )
      }
    }
  }

  if (type.isUnionOrIntersection()) {
    for (const member of type.types) {
      collectTypeReferences(
        ts,
        checker,
        member,
        enclosingNode,
        packageRoots,
        out,
        seenTypes,
        walkDepth + 1,
      )
    }
    return
  }

  const sym = type.symbol
  if (sym) {
    const resolvedSym = resolveAliasSafe(ts, checker, sym)
    const symName = resolvedSym.getName()
    const isAnon =
      symName === '__type' || symName === '__object' || symName === '__function' || symName === ''
    const skipped = isAnon || isSkippedLibrarySymbol(ts, resolvedSym, packageRoots)
    if (!skipped) {
      out.push(resolvedSym)
    }

    // Walk generic type arguments (e.g. `Promise<Booking>`, `Array<InventoryItem>`, `Record<Status, Count>`).
    if ((type.flags & ts.TypeFlags.Object) !== 0) {
      const objType = type as tsTypes.ObjectType
      if ((objType.objectFlags & ts.ObjectFlags.Reference) !== 0) {
        for (const arg of checker.getTypeArguments(objType as tsTypes.TypeReference)) {
          collectTypeReferences(
            ts,
            checker,
            arg,
            enclosingNode,
            packageRoots,
            out,
            seenTypes,
            walkDepth + 1,
          )
        }
      }
    }

    // For anonymous object literals, method/property signature function types, or callables,
    // walk their call signatures and (for anonymous objects) properties so parameter/return types
    // like `DateFormatOptions` on `I18nProvider['formatDate']` are always followed.
    const callSigs = (type.flags & ts.TypeFlags.Object) !== 0 ? type.getCallSignatures() : []
    if (isAnon || (skipped && callSigs.length > 0)) {
      for (const sig of callSigs) {
        for (const param of sig.parameters) {
          const pType = checker.getTypeOfSymbolAtLocation(param, enclosingNode)
          collectTypeReferences(
            ts,
            checker,
            pType,
            enclosingNode,
            packageRoots,
            out,
            seenTypes,
            walkDepth + 1,
          )
        }
        collectTypeReferences(
          ts,
          checker,
          sig.getReturnType(),
          enclosingNode,
          packageRoots,
          out,
          seenTypes,
          walkDepth + 1,
        )
      }
      if (isAnon) {
        for (const prop of type.getProperties().slice(0, 32)) {
          const pType = checker.getTypeOfSymbolAtLocation(prop, enclosingNode)
          collectTypeReferences(
            ts,
            checker,
            pType,
            enclosingNode,
            packageRoots,
            out,
            seenTypes,
            walkDepth + 1,
          )
        }
      }
    }
  }

  // Indexed access / type parameter base constraints.
  if ((type.flags & ts.TypeFlags.TypeParameter) !== 0) {
    const constraint = checker.getBaseConstraintOfType(type)
    if (constraint) {
      collectTypeReferences(
        ts,
        checker,
        constraint,
        enclosingNode,
        packageRoots,
        out,
        seenTypes,
        walkDepth + 1,
      )
    }
  }
}

/** Collect referenced types from a declaration's AST heritage clauses & type nodes, plus unresolved type names. */
function collectAstTypeRefsAndUnresolved(
  ts: TS,
  checker: tsTypes.TypeChecker,
  decls: readonly tsTypes.Declaration[],
  packageRoots: ReadonlyMap<string, AllowedPackage>,
  outSymbols: tsTypes.Symbol[],
  unresolvedOut: Set<string>,
): void {
  const visit = (node: tsTypes.Node): void => {
    if (ts.isTypeReferenceNode(node)) {
      const typeNameText = node.typeName.getText()
      // Do not expand the raw target of `Pick<Target, K>` / `Omit<Target, K>` into Target's unrelated members;
      // the checker's evaluated type already exposes the actual picked/remaining properties.
      if (
        (typeNameText === 'Pick' || typeNameText === 'Omit') &&
        node.typeArguments?.length === 2
      ) {
        return
      }
      const sym = checker.getSymbolAtLocation(node.typeName)
      if (!sym) {
        if (/^[A-Z]/.test(typeNameText) && !isBuiltInTypeName(typeNameText)) {
          unresolvedOut.add(typeNameText)
        }
      } else {
        const resolved = resolveAliasSafe(ts, checker, sym)
        if ((resolved.flags & ts.SymbolFlags.TypeParameter) !== 0) return
        if (!resolved.declarations?.length) {
          if (/^[A-Z]/.test(typeNameText) && !isBuiltInTypeName(typeNameText)) {
            unresolvedOut.add(typeNameText)
          }
        } else if (!isSkippedLibrarySymbol(ts, resolved, packageRoots)) {
          outSymbols.push(resolved)
        }
      }
    } else if (ts.isExpressionWithTypeArguments(node)) {
      const sym = checker.getSymbolAtLocation(node.expression)
      if (sym) {
        const resolved = resolveAliasSafe(ts, checker, sym)
        if (!isSkippedLibrarySymbol(ts, resolved, packageRoots)) outSymbols.push(resolved)
      }
    }
    ts.forEachChild(node, visit)
  }
  for (const decl of decls) visit(decl)
}

const BUILTIN_TYPE_NAMES = new Set([
  'Array',
  'ReadonlyArray',
  'Promise',
  'PromiseLike',
  'Record',
  'Partial',
  'Required',
  'Readonly',
  'Pick',
  'Omit',
  'Exclude',
  'Extract',
  'NonNullable',
  'ReturnType',
  'Parameters',
  'ConstructorParameters',
  'InstanceType',
  'Awaited',
  'NoInfer',
  'Uppercase',
  'Lowercase',
  'Capitalize',
  'Uncapitalize',
  'Map',
  'ReadonlyMap',
  'Set',
  'ReadonlySet',
  'WeakMap',
  'WeakSet',
  'Date',
  'Error',
  'RegExp',
  'Function',
  'Object',
  'String',
  'Number',
  'Boolean',
  'Symbol',
  'BigInt',
  'Iterable',
  'AsyncIterable',
  'Iterator',
  'PropertyKey',
  'Buffer',
  'Uint8Array',
  'ArrayBuffer',
  'URL',
  'URLSearchParams',
  'AbortSignal',
  'Headers',
  'Request',
  'Response',
  'FormData',
  'Blob',
  'File',
  'ReadableStream',
  'EventTarget',
  'Event',
  'HTMLElement',
  'HTMLFormElement',
  'HTMLInputElement',
  'HTMLDivElement',
  'HTMLButtonElement',
  'HTMLAnchorElement',
  'HTMLLabelElement',
  'HTMLSelectElement',
  'HTMLTextAreaElement',
  'Element',
  'Node',
  'Document',
  'Window',
  'ReactNode',
  'ReactElement',
  'FC',
  'ComponentType',
  'ForwardRefExoticComponent',
  'MemoExoticComponent',
  'RefAttributes',
  'CSSProperties',
  'ZodType',
  'ZodObject',
  'ZodString',
  'ZodNumber',
  'ZodBoolean',
  'ZodOptional',
  'ZodNullable',
  'ZodArray',
  'ZodEnum',
  'ZodUnion',
  'ZodLiteral',
  'ZodRecord',
  'ZodUnknown',
  'ZodAny',
  'ZodDate',
  'ZodDefault',
  'ZodEffects',
  '$ZodTypeInternals',
  '$strip',
  '$strict',
  '$passthrough',
  'Router',
  'RequestHandler',
  'NextFunction',
  'Express',
])

function isBuiltInTypeName(name: string): boolean {
  if (/^(?:z|zod)\./i.test(name) || name.startsWith('$Zod')) return true
  const leaf = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1) : name
  return BUILTIN_TYPE_NAMES.has(leaf)
}

/** True when a `const` declaration represents a Zod schema whose shape can be rendered without Zod internals. */
function isZodSchemaDeclaration(ts: TS, target: tsTypes.Symbol, symType: tsTypes.Type): boolean {
  const varDecl = target.declarations?.find((d): d is tsTypes.VariableDeclaration =>
    ts.isVariableDeclaration(d),
  )
  if (varDecl?.type) {
    const raw = varDecl.type.getText()
    if (/\b(?:z\.)?Zod[A-Z]\w*/.test(raw)) return true
  }
  const typeSymName = symType.symbol?.getName() ?? symType.aliasSymbol?.getName() ?? ''
  if (/^Zod[A-Z]/.test(typeSymName)) return true
  if (
    symType.getProperty('_output') &&
    (symType.getProperty('safeParse') || symType.getProperty('_zod'))
  ) {
    return true
  }
  return false
}

/** Recursively simplify a Zod AST TypeNode (`z.ZodObject<...>`, `z.ZodOptional<...>`) into clean TS type text. */
function simplifyZodAstTypeNode(
  ts: TS,
  node: tsTypes.TypeNode,
  sf: tsTypes.SourceFile,
  depth = 0,
): { text: string; optional?: boolean } | null {
  if (depth > 8) return null
  if (ts.isParenthesizedTypeNode(node)) {
    return simplifyZodAstTypeNode(ts, node.type, sf, depth + 1)
  }
  if (ts.isIntersectionTypeNode(node)) {
    // e.g. `z.ZodUnknown & z.ZodType<Record<string, unknown>, ...>`
    for (const part of node.types) {
      if (ts.isTypeReferenceNode(part)) {
        const leaf = part.typeName.getText(sf).split('.').pop() ?? ''
        if (leaf === 'ZodType' || leaf === 'ZodObject' || leaf === 'ZodEffects') {
          const res = simplifyZodAstTypeNode(ts, part, sf, depth + 1)
          if (res) return res
        }
      }
    }
    return null
  }
  if (!ts.isTypeReferenceNode(node)) return null
  const leaf = node.typeName.getText(sf).split('.').pop() ?? ''
  const args = node.typeArguments ?? []

  switch (leaf) {
    case 'ZodString':
      return { text: 'string' }
    case 'ZodNumber':
      return { text: 'number' }
    case 'ZodBoolean':
      return { text: 'boolean' }
    case 'ZodDate':
      return { text: 'Date' }
    case 'ZodBigInt':
      return { text: 'bigint' }
    case 'ZodUnknown':
      return { text: 'unknown' }
    case 'ZodAny':
      return { text: 'any' }
    case 'ZodNull':
      return { text: 'null' }
    case 'ZodUndefined':
      return { text: 'undefined', optional: true }
    case 'ZodOptional':
    case 'ZodDefault': {
      const inner = args[0] ? simplifyZodAstTypeNode(ts, args[0], sf, depth + 1) : null
      return inner ? { text: inner.text, optional: true } : { text: 'unknown', optional: true }
    }
    case 'ZodNullable': {
      const inner = args[0] ? simplifyZodAstTypeNode(ts, args[0], sf, depth + 1) : null
      return inner ? { text: `${inner.text} | null`, optional: inner.optional } : null
    }
    case 'ZodArray': {
      const inner = args[0] ? simplifyZodAstTypeNode(ts, args[0], sf, depth + 1) : null
      if (!inner) return null
      const wrapped = /[\s|&]/.test(inner.text) ? `(${inner.text})[]` : `${inner.text}[]`
      return { text: wrapped }
    }
    case 'ZodLiteral': {
      const lit = args[0]
      return lit ? { text: sanitizeTypeText(printAstNode(ts, lit, sf)) } : null
    }
    case 'ZodEnum': {
      const arg = args[0]
      if (!arg) return null
      if (ts.isTypeLiteralNode(arg)) {
        const vals: string[] = []
        for (const mem of arg.members) {
          if (ts.isPropertySignature(mem) && mem.type) {
            vals.push(sanitizeTypeText(printAstNode(ts, mem.type, sf)))
          }
        }
        if (vals.length > 0) return { text: vals.join(' | ') }
      }
      if (ts.isTupleTypeNode(arg) || (ts.isTypeOperatorNode(arg) && ts.isTupleTypeNode(arg.type))) {
        const tuple = ts.isTupleTypeNode(arg) ? arg : (arg.type as tsTypes.TupleTypeNode)
        const vals = tuple.elements.map((el) => sanitizeTypeText(printAstNode(ts, el, sf)))
        if (vals.length > 0) return { text: vals.join(' | ') }
      }
      return null
    }
    case 'ZodUnion': {
      const arg = args[0]
      if (!arg) return null
      const tuple = ts.isTupleTypeNode(arg)
        ? arg
        : ts.isTypeOperatorNode(arg) && ts.isTupleTypeNode(arg.type)
          ? arg.type
          : null
      if (!tuple) return null
      const parts: string[] = []
      for (const el of tuple.elements) {
        const simplified = simplifyZodAstTypeNode(ts, el, sf, depth + 1)
        if (!simplified) return null
        parts.push(simplified.text)
      }
      return parts.length > 0 ? { text: parts.join(' | ') } : null
    }
    case 'ZodRecord': {
      const k = args[0] ? simplifyZodAstTypeNode(ts, args[0], sf, depth + 1) : null
      const v = args[1] ? simplifyZodAstTypeNode(ts, args[1], sf, depth + 1) : null
      if (k && v) return { text: `Record<${k.text}, ${v.text}>` }
      if (k && !args[1]) return { text: `Record<string, ${k.text}>` }
      return null
    }
    case 'ZodType':
    case 'ZodEffects': {
      if (args[0]) {
        const outText = sanitizeTypeText(printAstNode(ts, args[0], sf))
        if (outText && !outText.includes('Zod')) return { text: outText }
      }
      return null
    }
    case 'ZodObject': {
      const shapeArg = args[0]
      if (!shapeArg || !ts.isTypeLiteralNode(shapeArg)) return null
      const lines: string[] = []
      for (const member of shapeArg.members) {
        if (!ts.isPropertySignature(member) || !member.name || !member.type) continue
        const propName = member.name.getText(sf)
        const simplified = simplifyZodAstTypeNode(ts, member.type, sf, depth + 1)
        const valText = simplified?.text ?? sanitizeTypeText(printAstNode(ts, member.type, sf))
        const opt = member.questionToken || simplified?.optional ? '?' : ''
        lines.push(`  ${propName}${opt}: ${valText};`)
      }
      return { text: lines.length > 0 ? `{\n${lines.join('\n')}\n}` : '{}' }
    }
    default:
      return null
  }
}

/** Extract clean schema input/output shape for a Zod schema export without expanding Zod internals. */
function extractZodSchemaShape(
  ts: TS,
  checker: tsTypes.TypeChecker,
  target: tsTypes.Symbol,
  symType: tsTypes.Type,
  entryFile: tsTypes.SourceFile,
): string | undefined {
  const varDecl = target.declarations?.find((d): d is tsTypes.VariableDeclaration =>
    ts.isVariableDeclaration(d),
  )
  if (varDecl?.type) {
    const simplified = simplifyZodAstTypeNode(ts, varDecl.type, varDecl.getSourceFile())
    if (simplified?.text && !simplified.text.includes('Zod')) {
      return simplified.text
    }
  }
  const outputProp = symType.getProperty('_output')
  if (outputProp) {
    const outType = checker.getTypeOfSymbolAtLocation(outputProp, entryFile)
    const outText = formatTypeClean(ts, checker, outType, entryFile)
    if (
      outText &&
      outText !== 'any' &&
      outText !== 'unknown' &&
      !outText.includes('Zod') &&
      outText.length <= MAX_DECL_CHARS_FULL
    ) {
      return outText
    }
  }
  return undefined
}

interface ExtractedInstalledSnippet {
  code: string
  origin: 'entry' | 'subpath-section' | 'readme-quickstart'
}

/** Extract all fenced code blocks from a markdown slice. */
function extractMarkdownFencedBlocks(markdown: string): string[] {
  const blocks: string[] = []
  const lines = markdown.split('\n')
  let openMarker: string | null = null
  let buf: string[] = []
  for (const line of lines) {
    const marker = line.match(/^\s*(```+|~~~+)/)?.[1]
    if (marker) {
      if (openMarker === null) {
        openMarker = marker[0]!
        buf = []
      } else if (marker[0] === openMarker) {
        if (buf.length > 0) blocks.push(buf.join('\n'))
        openMarker = null
        buf = []
      }
      continue
    }
    if (openMarker !== null) buf.push(line)
  }
  return blocks
}

/** Extract JSDoc `@example` fenced blocks from an entry declaration file (module header first, then exported symbols). */
function extractEntryExampleBlocks(entryFileText: string): string[] {
  const blocks: string[] = []
  const commentRe = /\/\*\*[\s\S]*?\*\//g
  let commentMatch: RegExpExecArray | null
  while ((commentMatch = commentRe.exec(entryFileText)) !== null) {
    const comment = commentMatch[0]
    if (!comment.includes('@example')) continue
    const cleaned = comment.replace(/^\s*\*\s?/gm, '')
    const fenceRe = /```[^\n]*\n([\s\S]*?)```/g
    let m: RegExpExecArray | null
    while ((m = fenceRe.exec(cleaned)) !== null) {
      if (m[1]) blocks.push(m[1])
    }
  }
  return blocks
}

/**
 * Extract fenced code blocks from `## Quick Start` (or `## Usage`) across the ENTIRE installed
 * README (by parsed heading, fence-aware, never truncated at 4,500 chars), matching subpath
 * README sections when `subpath !== '.'`, and `@example` blocks in the entry `.d.ts`.
 */
function extractInstalledExampleCandidates(
  entryFileText: string,
  readmeText: string | null,
  subpath = '.',
): ExtractedInstalledSnippet[] {
  const entrySnippets: ExtractedInstalledSnippet[] = extractEntryExampleBlocks(entryFileText).map(
    (code) => ({ code, origin: 'entry' }),
  )
  const subpathSectionSnippets: ExtractedInstalledSnippet[] = []
  const readmeQuickStartSnippets: ExtractedInstalledSnippet[] = []

  if (readmeText) {
    if (subpath !== '.') {
      const subDoc = extractSubpathDocSection(readmeText, subpath)
      if (subDoc.found && subDoc.text) {
        for (const code of extractMarkdownFencedBlocks(subDoc.text)) {
          subpathSectionSnippets.push({ code, origin: 'subpath-section' })
        }
      }
    }
    const cleanReadme = readmeText.replace(/^\s*<!--[\s\S]*?-->\s*/, '')
    const lines = cleanReadme.split('\n')
    let fenceChar: string | null = null
    const headings: Array<{ level: number; title: string; line: number }> = []
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!
      const marker = line.match(/^\s*(```+|~~~+)/)?.[1]
      if (marker) {
        if (fenceChar === null) fenceChar = marker[0]!
        else if (marker[0] === fenceChar) fenceChar = null
        continue
      }
      if (fenceChar !== null) continue
      const h = line.match(/^(#{2,3})\s+(.+?)\s*#*\s*$/)
      if (h) {
        headings.push({
          level: h[1]!.length,
          title: h[2]!.replace(/[`*_]+/g, '').trim(),
          line: i,
        })
      }
    }
    const qsHeadingIdx =
      headings.findIndex((h) => /^quick\s+start\b/i.test(h.title)) !== -1
        ? headings.findIndex((h) => /^quick\s+start\b/i.test(h.title))
        : headings.findIndex((h) => /^usage\b/i.test(h.title))
    if (qsHeadingIdx !== -1) {
      const sec = headings[qsHeadingIdx]!
      const endLine =
        headings.slice(qsHeadingIdx + 1).find((later) => later.level <= sec.level)?.line ??
        lines.length
      const sectionBody = lines.slice(sec.line + 1, endLine).join('\n')
      for (const code of extractMarkdownFencedBlocks(sectionBody)) {
        readmeQuickStartSnippets.push({ code, origin: 'readme-quickstart' })
      }
    }
  }

  // For subpaths, prioritize the subpath's own entry `.d.ts` `@example` and dedicated subpath
  // README section strictly ahead of root README Quick Start blocks (which must import the exact
  // subpath specifier to be accepted).
  if (subpath !== '.') {
    return [...entrySnippets, ...subpathSectionSnippets, ...readmeQuickStartSnippets]
  }
  return [...readmeQuickStartSnippets, ...entrySnippets]
}

function extractInstalledExampleSnippets(
  entryFileText: string,
  readmeText: string | null,
  subpath = '.',
): string[] {
  return extractInstalledExampleCandidates(entryFileText, readmeText, subpath).map((s) => s.code)
}

const BOILERPLATE_TOPIC_RE =
  /^(?:installation|install|license|contributing|changelog|table of contents|functions|types|interfaces|constants|classes|variables|type aliases|exports)$/i

/**
 * Extract a compact topic index (up to 6 substantive H2/H3 section headings outside code fences)
 * from an installed README so bare contract views expose deeper doc sections without dumping the
 * full README table of contents.
 */
function extractInstalledReadmeTopics(readmeText: string | null): string[] {
  if (!readmeText) return []
  const cleanReadme = readmeText.replace(/^\s*<!--[\s\S]*?-->\s*/, '')
  const lines = cleanReadme.split('\n')
  let fenceChar: string | null = null
  const topics: string[] = []
  const seen = new Set<string>()
  for (const line of lines) {
    const marker = line.match(/^\s*(```+|~~~+)/)?.[1]
    if (marker) {
      if (fenceChar === null) fenceChar = marker[0]!
      else if (marker[0] === fenceChar) fenceChar = null
      continue
    }
    if (fenceChar !== null) continue
    const h = line.match(/^(#{2,3})\s+(.+?)\s*#*\s*$/)
    if (!h) continue
    const title = stripEmDashes(h[2]!.replace(/[`*_]+/g, '').trim())
    if (!title || title.length > 60 || BOILERPLATE_TOPIC_RE.test(title)) continue
    const key = title.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    topics.push(title)
    if (topics.length >= 6) break
  }
  return topics
}

/** Upper bound for complete runnable installed/overlay module examples (never sliced mid-code). */
const INSTALLED_EXAMPLE_MAX_CHARS = 2_600

/**
 * Extract a complete runnable Quick Start code example directly from an installed or
 * local-overlay module (`entryFile` `@example`, matching subpath README section, or README
 * `## Quick Start` block importing the exact target `importPath`).
 * Never substitutes a root-only example for a subpath, never slices a snippet mid-statement,
 * verifies imported symbols against `allExports`, and strips em-dashes strictly in comments.
 */
function extractInstalledQuickStartExample(
  readmeText: string | null,
  packageName: string,
  importPath: string,
  subpath: string,
  version: string | undefined,
  resolvedSource: PackageContractSource,
  allExports: readonly string[],
  entryFileText = '',
  targetSymbols?: readonly string[],
  implementsTarget?: string,
  resolvedSymbolImportPaths?: readonly string[],
): PackageContract['example'] | undefined {
  if (!readmeText && !entryFileText) return undefined
  const candidates = extractInstalledExampleCandidates(entryFileText, readmeText, subpath)
  const targetRes =
    targetSymbols && targetSymbols.length > 0
      ? targetSymbols.map((s) => new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`))
      : null
  const exportSet = new Set(allExports)
  const allowedTargets = new Set<string>([importPath])
  if (subpath === '.') {
    if (implementsTarget) allowedTargets.add(implementsTarget)
    for (const symImp of resolvedSymbolImportPaths ?? []) {
      if (symImp) allowedTargets.add(symImp)
    }
  }
  const sourceKind: 'installed' | 'local-overlay' =
    resolvedSource === 'local-overlay' ? 'local-overlay' : 'installed'

  for (const cand of candidates) {
    const code = stripCommentEmDashes(cand.code.trim())
    if (!code || code.length > INSTALLED_EXAMPLE_MAX_CHARS) continue
    // Skip shell install blocks (`npm install ...`, `pnpm add ...`, `mlcl add ...`).
    if (/^(?:\$\s*)?(?:npm|pnpm|yarn|bun|npx|mlcl)\s+(?:i|install|add)\b/i.test(code)) continue
    if (targetRes && !targetRes.some((re) => re.test(code))) continue

    const specifiers = extractImportSpecifiersFromCode(code)
    if (subpath !== '.') {
      if (cand.origin === 'readme-quickstart') {
        if (!specifiers.includes(importPath)) continue
      } else if (specifiers.length > 0) {
        if (!specifiers.includes(importPath)) continue
      } else if (
        allExports.length > 0 &&
        !allExports.some((sym) =>
          new RegExp(`\\b${sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(code),
        )
      ) {
        continue
      }
    } else if (specifiers.length > 0) {
      const subpathOnly =
        specifiers.some((s) => s.startsWith(`${packageName}/`)) &&
        !specifiers.some((s) => allowedTargets.has(s))
      if (subpathOnly) continue
    }

    if (allExports.length > 0) {
      const imported = extractQuickStartImportSymbols(code, importPath)
      const allImported = [...imported.values, ...imported.types]
      if (allImported.some((sym) => !exportSet.has(sym))) continue
    }

    return {
      sourcePackage: packageName,
      importPath,
      ...(version ? { version } : {}),
      source: sourceKind,
      code,
    }
  }
  return undefined
}

/**
 * Rank symbols actually invoked or rendered in installed Quick Start / `@example` snippets first,
 * keeping value exports ahead of type-only imports.
 */
function extractInstalledQuickStartPriority(
  entryFileText: string,
  readmeText: string | null,
  importPath: string,
  subpath = '.',
): { invokedValues: string[]; otherValues: string[]; values: string[]; types: string[] } {
  const snippets = extractInstalledExampleSnippets(entryFileText, readmeText, subpath)

  const invokedValues: string[] = []
  const otherValues: string[] = []
  const types: string[] = []
  for (const snippet of snippets) {
    const extracted = extractQuickStartImportSymbols(snippet, importPath)
    const bodyWithoutImports = snippet.replace(/^\s*import\b[\s\S]*?from\s+['"][^'"]+['"];?/gm, '')
    for (const v of extracted.values) {
      const esc = v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const isInvokedOrRendered = new RegExp(
        `(?:\\b${esc}\\s*\\(|<${esc}(?:\\s|/|\\>)|\\bnew\\s+${esc}\\b)`,
      ).test(bodyWithoutImports)
      if (isInvokedOrRendered) {
        if (!invokedValues.includes(v)) invokedValues.push(v)
      } else if (!invokedValues.includes(v) && !otherValues.includes(v)) {
        otherValues.push(v)
      }
    }
    for (const t of extracted.types) if (!types.includes(t)) types.push(t)
  }
  const nonInvoked = otherValues.filter((v) => !invokedValues.includes(v))
  const values = [...invokedValues, ...nonInvoked]
  return { invokedValues, otherValues: nonInvoked, values, types }
}

/** Strip inline markdown formatting cleanly without introducing em-dashes. */
function cleanDocProse(raw: string): string {
  return stripEmDashes(
    raw
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\{@link\s+([^}]+)\}/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\s+/g, ' ')
      .trim(),
  )
}

function truncateCleanSentence(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  const slice = text.slice(0, Math.max(20, maxChars - 3))
  const sentEnd = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('; '))
  if (sentEnd >= maxChars * 0.5) return slice.slice(0, sentEnd + 1).trim()
  const space = slice.lastIndexOf(' ')
  return `${(space >= maxChars * 0.5 ? slice.slice(0, space) : slice).replace(/[,:;-\s]+$/, '')}...`
}

/**
 * Extract a compact summary of HTTP routes and query parameters for `@molecule/api-resource-*`
 * packages from installed README/JSDoc `HTTP Routes` / `HTTP API` / `Query Parameters` sections
 * (or route tables), exported `routes` declarations, `?param=` docs, and public `*ListQuery` types.
 */
function extractResourceHttpSummary(
  packageName: string,
  entryFileText: string,
  readmeText: string | null,
  ts: TS,
  checker: tsTypes.TypeChecker,
  exportMap: ReadonlyMap<string, tsTypes.Symbol>,
): { lines: string[]; headings: string[] } {
  if (!packageName.startsWith('@molecule/api-resource-')) {
    return { lines: [], headings: [] }
  }

  const requiredRoutes: string[] = []
  const optionalRoutes: string[] = []
  const seenRoutes = new Set<string>()
  const addRoute = (methodRaw: string, pathRaw: string, isOptional = false): void => {
    const method = methodRaw.toUpperCase()
    const path = pathRaw.replace(/[.,;)`'"]+$/, '').trim()
    if (!path.startsWith('/')) return
    const entry = `${method} ${path}`
    if (seenRoutes.has(entry)) return
    seenRoutes.add(entry)
    if (isOptional) optionalRoutes.push(entry)
    else requiredRoutes.push(entry)
  }

  const stripExternalUrlsAndLinks = (text: string): string =>
    text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/(?:^|[\s(`"'])\/\/[^\s)`"']+/g, ' ')

  const queryParams: string[] = []
  const addQueryParam = (
    raw: string,
    source: 'declared' | 'explicit_query' | 'prose_bullet',
  ): void => {
    const name = raw.replace(/^[?&`]+|[=`.,;:?]+$/g, '').trim()
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,24}$/.test(name)) return
    if (name === 'viewerId') return
    if (source !== 'declared') {
      // Confine HTTP-verb / ALL-CAPS / tracking / prose-word rejection strictly to prose scraping so
      // legitimate declared query fields (`type`, `query`, `from`, `name`, `default`, `all`) survive.
      if (/^[A-Z]{2,}$/.test(name)) return
      if (/^(?:utm_[a-z0-9_]+|fbclid|gclid|mc_cid|mc_eid)$/i.test(name)) return
      if (
        /^(?:get|post|put|patch|delete|head|options|param|parameter|params|optional|required)$/i.test(
          name,
        )
      ) {
        return
      }
      if (
        source === 'prose_bullet' &&
        /^(?:name|query|type|default|description|method|path|route|endpoint|returns|responds|response|request|body|header|headers|note|notes|see|mounted|example|auth|public|private|the|when|if|for|with|from|all|any|none)$/i.test(
          name,
        )
      ) {
        return
      }
    }
    if (!queryParams.includes(name)) queryParams.push(name)
  }

  const headings: string[] = []

  // 1. Parse explicit HTTP Routes / HTTP API / Query Parameters sections from README or module JSDoc.
  const leadingComment = (entryFileText.match(/^\s*\/\*[\s\S]*?\*\//)?.[0] ?? '')
    .replace(/^\/\*\*?/, '')
    .replace(/\*\/$/, '')
    .replace(/^\s*\*\s?/gm, '')
  const docSources = [readmeText ?? '', leadingComment]
  const httpSectionHeadingRe =
    /^(?:http\s+routes?|http\s+api|query\s+param(?:eter)?s?|api\s+routes?|endpoints?)\b/i

  for (const docSrc of docSources) {
    if (!docSrc.trim()) continue
    const cleanDoc = docSrc.replace(/^\s*<!--[\s\S]*?-->\s*/, '')
    const lines = cleanDoc.split('\n')
    let inFence = false
    const sections: Array<{ level: number; title: string; line: number }> = []
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!
      if (/^\s*(```|~~~)/.test(line)) {
        inFence = !inFence
        continue
      }
      if (inFence) continue
      const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line)
      if (match) sections.push({ level: match[1]!.length, title: match[2]!.trim(), line: i })
    }
    for (let s = 0; s < sections.length; s++) {
      const sec = sections[s]!
      if (!httpSectionHeadingRe.test(sec.title)) continue
      if (!headings.includes(sec.title)) headings.push(sec.title)
      const nextLine =
        sections.slice(s + 1).find((later) => later.level <= sec.level)?.line ?? lines.length
      const bodyLines = lines.slice(sec.line + 1, nextLine)
      const isQuerySection = /query\s+param/i.test(sec.title)
      const isDedicatedQuerySection =
        isQuerySection && !/routes?|endpoints?|http\s+api/i.test(sec.title)
      for (const rawLine of bodyLines) {
        const line = rawLine.trim()
        if (!line || /^\|?\s*:?-{3,}/.test(line)) continue
        // Table row: `| GET | /articles | ... |` or `| `GET /articles` | ... |`
        if (line.startsWith('|')) {
          const cells = line
            .split('|')
            .slice(1, -1)
            .map((c) => c.trim().replace(/^`|`$/g, '').trim())
          if (cells.length >= 2 && /^(?:GET|POST|PUT|PATCH|DELETE)$/i.test(cells[0]!)) {
            const pathCell = cells[1]!.split(/\s+/)[0] ?? ''
            addRoute(cells[0]!, pathCell, /\boptional\b/i.test(line))
          } else if (cells.length >= 1) {
            const combinedMatch = /^(GET|POST|PUT|PATCH|DELETE)\s+(\/[^\s`|]+)/i.exec(cells[0]!)
            if (combinedMatch) {
              addRoute(combinedMatch[1]!, combinedMatch[2]!, /\boptional\b/i.test(line))
            } else if (
              cells[0] &&
              (isDedicatedQuerySection || /^\?[a-zA-Z]/.test(cells[0])) &&
              /^\??[a-z][a-zA-Z0-9_]{0,24}=?$/.test(cells[0])
            ) {
              addQueryParam(cells[0], 'prose_bullet')
            }
          }
        } else {
          // Inline or bulleted route: `- GET /articles` or `GET /articles`
          const routeRe = /\b(GET|POST|PUT|PATCH|DELETE)\s+(\/[a-zA-Z0-9/:_.-]+)/g
          let rm: RegExpExecArray | null
          let matchedRoute = false
          while ((rm = routeRe.exec(line)) !== null) {
            matchedRoute = true
            addRoute(rm[1]!, rm[2]!, /\boptional\b/i.test(line))
          }
          if (isQuerySection && !matchedRoute) {
            const explicitQuestionBullet =
              /^[-*•]\s+`?\?([a-zA-Z][a-zA-Z0-9_]{0,24})=?`?(?:\s|[:(-]|$)/.exec(line)
            if (explicitQuestionBullet?.[1]) {
              addQueryParam(explicitQuestionBullet[1], 'explicit_query')
            } else if (isDedicatedQuerySection) {
              const bareCodeBullet = /^[-*•]\s+`([a-z][a-zA-Z0-9_]{0,24})=?`(?:\s*[:(-]|$)/.exec(
                line,
              )
              if (bareCodeBullet?.[1]) addQueryParam(bareCodeBullet[1], 'prose_bullet')
            }
          }
        }
        // Any `?param=` mentions inside HTTP Routes / HTTP API / Query Parameters sections
        // (after stripping external URLs and markdown links so `?utm_source=...` never leaks).
        const sanitizedLine = stripExternalUrlsAndLinks(line)
        const qRe = /(?:\?|&)([a-zA-Z][a-zA-Z0-9_]{0,24})=/g
        let qm: RegExpExecArray | null
        while ((qm = qRe.exec(sanitizedLine)) !== null) {
          addQueryParam(qm[1]!, 'explicit_query')
        }
      }
    }
  }

  // 2. Scan exported `routes` declaration tuple (standard across `@molecule/api-resource-*`).
  const routesSym = exportMap.get('routes')
  if (routesSym) {
    const resolved = resolveAliasSafe(ts, checker, routesSym)
    const varDecl = resolved.declarations?.find((d): d is tsTypes.VariableDeclaration =>
      ts.isVariableDeclaration(d),
    )
    if (varDecl?.type) {
      const visitRouteType = (node: tsTypes.Node): void => {
        if (ts.isTypeLiteralNode(node)) {
          let method: string | undefined
          let path: string | undefined
          let isOptional = false
          for (const member of node.members) {
            if (!ts.isPropertySignature(member) || !member.name || !member.type) continue
            const propName = member.name.getText(member.getSourceFile()).replace(/^['"]|['"]$/g, '')
            if (propName === 'optional') {
              isOptional = true
            } else if (
              (propName === 'method' || propName === 'path') &&
              ts.isLiteralTypeNode(member.type) &&
              ts.isStringLiteral(member.type.literal)
            ) {
              if (propName === 'method') method = member.type.literal.text
              else path = member.type.literal.text
            }
          }
          if (method && path) addRoute(method, path, isOptional)
          return
        }
        ts.forEachChild(node, visitRouteType)
      }
      visitRouteType(varDecl.type)
    }
  }

  // 3. Collect explicit query strings ONLY on documented HTTP endpoint paths
  //    (e.g. `GET /articles?tag=news&limit=20`), NEVER scanning arbitrary installation/overview prose
  //    or markdown links (which can carry tracking query params like `?utm_source=guide`).
  for (const docSrc of docSources) {
    if (!docSrc) continue
    const cleanDoc = stripExternalUrlsAndLinks(docSrc)
    const endpointQueryRe =
      /\b(?:GET|POST|PUT|PATCH|DELETE)\s+\/[a-zA-Z0-9/:_.-]+\?([a-zA-Z0-9_=&%-]+)/g
    let em: RegExpExecArray | null
    while ((em = endpointQueryRe.exec(cleanDoc)) !== null) {
      const qs = em[1] ?? ''
      const paramRe = /(?:^|&)([a-zA-Z][a-zA-Z0-9_]{0,24})=/g
      let pm: RegExpExecArray | null
      while ((pm = paramRe.exec(qs)) !== null) {
        addQueryParam(pm[1]!, 'explicit_query')
      }
    }
  }

  // 4. Collect public query properties from exported `*ListQuery` or `List*Options` types.
  const queryTypeNames = [
    ...[...exportMap.keys()].filter((n) => /ListQuery$/.test(n)),
    ...[...exportMap.keys()].filter((n) => /^List[A-Z]\w*Options$/.test(n)),
  ]
  for (const qTypeName of queryTypeNames.slice(0, 2)) {
    const qSym = exportMap.get(qTypeName)
    if (!qSym) continue
    const qTarget = resolveAliasSafe(ts, checker, qSym)
    const qType = checker.getDeclaredTypeOfSymbol(qTarget)
    for (const prop of checker.getPropertiesOfType(qType).slice(0, 16)) {
      addQueryParam(prop.getName(), 'declared')
    }
  }

  const summaryLines: string[] = []
  if (requiredRoutes.length > 0 || optionalRoutes.length > 0) {
    const shown = requiredRoutes.slice(0, 6)
    const extraReq = requiredRoutes.length - shown.length
    const extraParts: string[] = []
    if (extraReq > 0) extraParts.push(`+${extraReq} more`)
    if (optionalRoutes.length > 0) extraParts.push(`+${optionalRoutes.length} optional`)
    const suffix = extraParts.length > 0 ? ` (${extraParts.join(', ')})` : ''
    if (shown.length > 0) {
      summaryLines.push(`HTTP routes: ${shown.join(', ')}${suffix}.`)
    } else {
      summaryLines.push(`HTTP routes (optional): ${optionalRoutes.slice(0, 6).join(', ')}.`)
    }
  }
  if (queryParams.length > 0) {
    const shown = queryParams.slice(0, 10).map((p) => `?${p}=`)
    const more =
      queryParams.length > shown.length ? ` (+${queryParams.length - shown.length} more)` : ''
    summaryLines.push(`Query params: ${shown.join(', ')}${more}.`)
  }
  return { lines: summaryLines, headings }
}

const JSDOC_BLOCK_TAG_LINE_RE =
  /^[ \t]*@(?:module|remarks|example|see|deprecated|since|public|internal|beta|alpha|packageDocumentation|param|returns?|throws?|category|license|author|copyright|version|default|defaultValue|link|todo|note|override|virtual|readonly|type|typedef|template)\b(?![/-])/i

function normalizeBehavioralGuaranteeKey(statement: string): string {
  return statement
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.:\s]+$/, '')
    .trim()
}

/**
 * Extract the text body of a module JSDoc `@remarks` block, terminating cleanly at the next
 * top-level JSDoc tag (such as `@module`, `@example`, `@see`, etc.) outside fenced code blocks.
 */
function extractJsdocRemarksSection(leadingComment: string): string {
  const lines = leadingComment.split('\n')
  let inFence = false
  let inRemarks = false
  const collected: string[] = []
  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence
      if (inRemarks) collected.push(line)
      continue
    }
    if (!inFence) {
      if (!inRemarks) {
        const remarksMatch = /^[ \t]*@remarks\b(.*)$/i.exec(line)
        if (remarksMatch) {
          inRemarks = true
          if (remarksMatch[1]?.trim()) collected.push(remarksMatch[1].trim())
        }
        continue
      }
      if (JSDOC_BLOCK_TAG_LINE_RE.test(line)) {
        break
      }
    }
    if (inRemarks) collected.push(line)
  }
  return collected.join('\n')
}

/**
 * True when a behavioral statement describes consequential authorization, privacy, or HTTP
 * status distinctions (such as non-author draft `404` vs published `403`, or `401` vs `403`).
 */
function isConsequentialAuthPrivacyGuarantee(text: string): boolean {
  const hasAuthStatus = /\b40[134]\b/.test(text)
  const hasAuthPrivacyTerm =
    /\b(?:non-author|draft|private|forbidden|unauthenticated|unauthorized|access\s+policy|permission|visibility|oracle|owner-only|author-only)\b/i.test(
      text,
    )
  if (hasAuthStatus && hasAuthPrivacyTerm) return true
  const distinctAuthStatuses = new Set(text.match(/\b40[134]\b/g) ?? [])
  return distinctAuthStatuses.size >= 2
}

/**
 * Compact verbose non-auth parentheticals (such as field-length limit lists) inside a long
 * consequential auth/privacy/HTTP-status guarantee so `401`/`403`/`404` privacy distinctions
 * are never truncated away.
 */
function compactConsequentialGuarantee(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  const compacted = text
    .replace(/\s*\(([^()]{45,})\)/g, (full, inner: string) =>
      /\b(?:401|403|404|non-author|draft|private|forbidden|oracle|auth)\b/i.test(inner) ? full : '',
    )
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([;,.:])/g, '$1')
    .trim()
  return truncateCleanSentence(compacted, maxChars)
}

/**
 * Extract explicit bullets or short statements from a dedicated `Behavioral Guarantees`
 * section in a README or module JSDoc `@remarks`, ignoring fenced code blocks, terminating
 * cleanly at JSDoc block tags, and deduplicating normalized statements in declared order
 * while prioritizing consequential auth/privacy/HTTP-status distinctions first.
 */
function extractStructuredBehavioralGuarantees(source: string): string[] {
  if (!source) return []
  const lines = source.split('\n')
  const consequential: string[] = []
  const standard: string[] = []
  const seen = new Set<string>()
  let inFence = false
  let inGuaranteesLevel: number | null = null
  let currentParagraph: string[] = []

  const flushParagraph = (): void => {
    if (currentParagraph.length === 0) return
    const raw = currentParagraph.join(' ').trim()
    currentParagraph = []
    if (!raw) return
    if (/^[-•*]\s+\[\s*\]/.test(raw)) return
    const cleaned = stripEmDashes(cleanDocProse(raw.replace(/^[-•*]\s+/, '')))
    if (cleaned.length < 12) return
    const isConsequential = isConsequentialAuthPrivacyGuarantee(cleaned)
    const truncated = isConsequential
      ? compactConsequentialGuarantee(cleaned, 380)
      : truncateCleanSentence(cleaned, 260)
    const key = normalizeBehavioralGuaranteeKey(cleaned)
    const truncKey = normalizeBehavioralGuaranteeKey(truncated)
    if (!seen.has(key) && !seen.has(truncKey)) {
      seen.add(key)
      seen.add(truncKey)
      if (isConsequential) consequential.push(truncated)
      else standard.push(truncated)
    }
  }

  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      flushParagraph()
      inFence = !inFence
      continue
    }
    if (inFence) continue

    if (JSDOC_BLOCK_TAG_LINE_RE.test(line)) {
      flushParagraph()
      inGuaranteesLevel = null
      continue
    }

    const headingMatch = /^(#{2,4})\s+(.+?)\s*#*\s*$/.exec(line)
    if (headingMatch) {
      flushParagraph()
      const level = headingMatch[1]!.length
      const title = headingMatch[2]!.replace(/[`*_]/g, '').trim()
      if (/^behavioral\s+guarantees\b/i.test(title)) {
        inGuaranteesLevel = level
      } else if (inGuaranteesLevel !== null && level <= inGuaranteesLevel) {
        inGuaranteesLevel = null
      }
      continue
    }

    if (inGuaranteesLevel === null) {
      if (/^\s*behavioral\s+guarantees\s*:\s*$/i.test(line)) {
        inGuaranteesLevel = 99
      }
      continue
    }

    const trimmed = line.trim()
    if (!trimmed) {
      flushParagraph()
      continue
    }
    if (/^\|/.test(trimmed)) {
      flushParagraph()
      continue
    }
    if (/^[-•*]\s+/.test(trimmed)) {
      flushParagraph()
      currentParagraph.push(trimmed)
      continue
    }
    currentParagraph.push(trimmed)
  }
  flushParagraph()
  return [...consequential, ...standard]
}

/**
 * Extract concise installed-package runtime behavior notes directly from the installed
 * package's module-level JSDoc and README.md.
 *
 * When the package authors an explicit `Behavioral Guarantees` section (in README or module
 * JSDoc `@remarks`), surfaces those guarantees directly in declared order without prose-scoring
 * bloat. Otherwise falls back to extracting concrete operational facts:
 * - HTTP routes and query parameters for `@molecule/api-resource-*` packages
 * - CSS custom properties (`--*`) and stylesheet ordering/breakpoint rules
 * - Public DOM `data-*` selectors and test hooks
 * - Built-in client interactions, alignment/layout constraints, and resource defaults/policies
 * - Documented HTTP status outcomes (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `503`)
 * - On-demand README detail section names for full tables
 */
function extractInstalledBehaviorNotes(
  entryFileText: string,
  readmeText: string | null,
  resourceHttpSummary?: { lines: string[]; headings: string[] },
): string[] {
  const leadingComment = (entryFileText.match(/^\s*\/\*[\s\S]*?\*\//)?.[0] ?? '')
    .replace(/^\/\*\*?/, '')
    .replace(/\*\/$/, '')
    .replace(/^[ \t]*\*[ \t]?/gm, '')

  // Extract behavioral doc text: `@remarks` from module JSDoc (stopping at subsequent JSDoc tags
  // like `@module` or `@example`) + `## Injection Notes` & behavioral subsections from README
  // (stripping fenced code blocks so code comments/examples stay out).
  const remarksIdx = leadingComment.search(/^[ \t]*@remarks\b/im)
  const jsdocRemarks = extractJsdocRemarksSection(leadingComment)
  const jsdocOverview =
    remarksIdx >= 0
      ? (leadingComment.slice(0, remarksIdx).split(/^[ \t]*@example\b/im)[0] ?? '')
      : (leadingComment.split(/^[ \t]*@(?:example|module)\b/im)[0] ?? '')

  const cleanReadme = readmeText ? readmeText.replace(/^\s*<!--[\s\S]*?-->\s*/, '') : ''
  const structuredGuarantees = extractStructuredBehavioralGuarantees(
    `${cleanReadme}\n\n${jsdocRemarks}`,
  )

  let readmeBehaviorText = ''
  const detailHeadings: string[] = []
  if (cleanReadme) {
    // Capture headings for on-demand detail pointers.
    let inFence = false
    const lines = cleanReadme.split('\n')
    const sectionStarts: Array<{ level: number; title: string; line: number }> = []
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!
      if (/^\s*(```|~~~)/.test(line)) {
        inFence = !inFence
        continue
      }
      if (inFence) continue
      const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line)
      if (match) {
        sectionStarts.push({ level: match[1]!.length, title: match[2]!.trim(), line: i })
      }
    }
    const behaviorHeadingRe =
      /(?:behavioral\s+guarantees|compact\s+contract|runtime\s+contract|styling|custom\s+propert|layout\s+geometry|css\s+(?:var|token|custom|propert)|theming|selector|browser\s+behavior|behavior|interaction|lifecycle|alignment|injection\s+notes|http\s+status|access\s+policy|auth(?:entication|orization)?|privacy|permissions?|security|validation\s+limit)/i
    const boilerplateHeadingRe =
      /^(?:installation|requirements|dependencies|license|api|exports|functions|types|interfaces|constants|classes|metadata|related\s+packages|quick\s+start|extended\s+examples?|examples?)$/i
    const markdownTableRe = /^\|[^\n]+\|\s*\n\|[\s:|-]+\|/m
    for (let s = 0; s < sectionStarts.length; s++) {
      const sec = sectionStarts[s]!
      const nextLine =
        sectionStarts.slice(s + 1).find((later) => later.level <= sec.level)?.line ?? lines.length
      const secBody = lines.slice(sec.line + 1, nextLine).join('\n')
      const matchesHeading = behaviorHeadingRe.test(sec.title)
      const hasTokenOrSelectorTable =
        !matchesHeading &&
        !boilerplateHeadingRe.test(sec.title) &&
        markdownTableRe.test(secBody) &&
        /(?:--[a-z][a-z0-9-]{2,}|\bdata-[a-z][a-z0-9-]{2,}\b)/i.test(secBody)
      if (!matchesHeading && !hasTokenOrSelectorTable) continue
      readmeBehaviorText += `\n${sec.title}\n${secBody}\n`
      if (
        sec.title.toLowerCase() !== 'injection notes' &&
        !/^behavioral\s+guarantees\b/i.test(sec.title) &&
        !detailHeadings.includes(sec.title)
      ) {
        detailHeadings.push(sec.title)
      }
    }
  }

  const stripFences = (src: string): string => src.replace(/```[\s\S]*?```/g, '')
  const behaviorCorpus = stripFences(`${jsdocRemarks}\n${readmeBehaviorText}\n${jsdocOverview}`)
  const notes: string[] = []
  if (resourceHttpSummary?.lines.length) {
    notes.push(...resourceHttpSummary.lines)
    for (const h of resourceHttpSummary.headings) {
      if (!detailHeadings.includes(h)) detailHeadings.push(h)
    }
  }
  if (structuredGuarantees.length > 0) {
    notes.push(...structuredGuarantees)
  }
  if (!behaviorCorpus.trim() && notes.length === 0) return []

  // 1. CSS custom properties (`--*`) + styling ordering / breakpoint notes.
  const cssVars: string[] = []
  const cssVarRe = /(?:^|[\s`(|,])(--[a-z][a-z0-9-]{2,})(?=$|[\s`),.;:|])/gm
  let cm: RegExpExecArray | null
  while ((cm = cssVarRe.exec(behaviorCorpus)) !== null) {
    const token = cm[1]!
    // Ignore CLI flags like `--no-install` / `--dry-run` / `--json` / `--section`.
    if (
      /^--(?:no-|dry-run|json|section|search|force|unused|inject|fix|steps|view|symbols|members|subpath|help|version|limit|stack|framework)\b/.test(
        token,
      )
    ) {
      continue
    }
    if (!cssVars.includes(token)) cssVars.push(token)
  }
  const hasStylingContext =
    cssVars.length >= 2 ||
    (cssVars.length === 1 &&
      /\b(?:css|custom propert|stylesheet|:root|breakpoint)\b/i.test(behaviorCorpus))
  if (hasStylingContext) {
    const shown = cssVars.slice(0, 10)
    const more = cssVars.length > shown.length ? ` (+${cssVars.length - shown.length} more)` : ''
    const extras: string[] = []
    if (/before\s+your\s+site(?:'s)?\s+css/i.test(behaviorCorpus)) {
      extras.push('include base CSS before site CSS')
    }
    const bpMatch =
      behaviorCorpus.match(/\bbreakpoint[^.\n]{0,30}?(\d{3,4}px)/i) ??
      behaviorCorpus.match(/(\d{3,4}px)\b[^.\n]{0,30}?breakpoint/i)
    if (bpMatch?.[1]) {
      extras.push(`breakpoint ${bpMatch[1]}`)
    }
    const extraSuffix = extras.length > 0 ? ` (${extras.join('; ')})` : ''
    notes.push(`CSS tokens: ${shown.join(', ')}${more}${extraSuffix}.`)
  }

  // 2. Public DOM `data-*` selectors and test hooks.
  const dataAttrs: string[] = []
  const dataAttrRe = /\b(data-[a-z][a-z0-9-]{2,})\b/g
  let dm: RegExpExecArray | null
  while ((dm = dataAttrRe.exec(behaviorCorpus)) !== null) {
    const attr = dm[1]!
    if (!dataAttrs.includes(attr)) dataAttrs.push(attr)
  }
  if (dataAttrs.length > 0) {
    const shown = dataAttrs.slice(0, 10)
    const more =
      dataAttrs.length > shown.length ? ` (+${dataAttrs.length - shown.length} more)` : ''
    notes.push(`DOM selectors: ${shown.join(', ')}${more}.`)
  }

  // 3. Documented HTTP status outcomes (400, 401, 403, 404, 409, 422, 429, 503).
  //    Skip heuristic status scraping when explicit `Behavioral Guarantees` were already authored.
  const statusMap = new Map<string, string>()
  if (structuredGuarantees.length === 0) {
    const proseLines = behaviorCorpus
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('|') && !l.startsWith('#'))
    const statusText = cleanDocProse(proseLines.join(' '))
    const httpStatusRe =
      /(?:HTTP\s+(400|401|403|404|409|422|429|500|503)\b|(?:returns?|rejects?|answers?|responds?|gets?|receives?|yields?|with|status(?:\s+code)?)\s+[^.;]{0,36}?\b(400|401|403|404|409|422|429|500|503)\b|\(\s*(400|401|403|404|409|422|429|500|503)(?:,\s*not\s+\d{3})?[^)]{0,32}\))/gi
    let sm: RegExpExecArray | null
    while ((sm = httpStatusRe.exec(statusText)) !== null) {
      const code = sm[1] ?? sm[2] ?? sm[3]
      if (!code) continue
      const codeOffset = sm.index + sm[0].indexOf(code)
      const lookBackStart = Math.max(0, codeOffset - 48)
      const lookBack = statusText.slice(lookBackStart, codeOffset)
      const boundaryMatch = lookBack.match(/(?:^|[.;,(]|\band\s+|\bor\s+)([^.;,(]*)$/)
      let before = (boundaryMatch?.[1] ?? lookBack).trim()
      // If the lookback window started mid-word with no clause boundary, drop the partial leading word.
      if (
        lookBackStart > 0 &&
        before === lookBack.trim() &&
        /\S/.test(statusText[lookBackStart - 1] ?? '')
      ) {
        before = before.replace(/^\S+\s+/, '').trim()
      }
      const lookAhead = statusText.slice(codeOffset + code.length, codeOffset + code.length + 56)
      const afterBoundary = lookAhead.match(/^([^.;,)]*(?:\([^)]{1,44}\))?)/)
      let after = (afterBoundary?.[1] ?? '').trim()
      // Balance any trailing parenthesis cleanly.
      const openCount = (before.match(/\(/g)?.length ?? 0) + (after.match(/\(/g)?.length ?? 0)
      const closeCount = (before.match(/\)/g)?.length ?? 0) + (after.match(/\)/g)?.length ?? 0)
      if (openCount > closeCount) after = after.replace(/\([^)]*$/, '').trim()
      const combined = `${before} ${code}${after ? ` ${after}` : ''}`
        .replace(/\s+/g, ' ')
        .replace(/^[,;:\s]+|[,;:\s]+$/g, '')
      const concise = truncateCleanSentence(combined, 68)
      const existing = statusMap.get(code)
      if (!existing) {
        statusMap.set(code, concise)
      } else if (
        /\b(?:non-author|draft|private|published|forbidden|oracle|cross-author)\b/i.test(concise) &&
        !existing.toLowerCase().includes(concise.toLowerCase().slice(0, 20))
      ) {
        const merged = truncateCleanSentence(`${existing}; ${concise}`, 72)
        statusMap.set(code, merged)
      }
    }
  }
  if (statusMap.size > 0) {
    const sorted = [...statusMap.entries()].sort(([a], [b]) => Number(a) - Number(b)).slice(0, 6)
    const perClauseMax = sorted.length >= 4 ? 44 : 58
    const entries = sorted.map(
      ([code, clause]) => `${code} (${truncateCleanSentence(clause, perClauseMax)})`,
    )
    notes.push(`HTTP statuses: ${entries.join('; ')}.`)
  }

  // 4. Concise built-in runtime interactions, constraints, and resource defaults/policies.
  //    Skip heuristic prose scoring when explicit `Behavioral Guarantees` were already authored.
  if (structuredGuarantees.length === 0) {
    const bulletCandidates: Array<{
      score: number
      text: string
      tokens: Set<string>
      order: number
    }> = []
    const rawBullets = behaviorCorpus.split(/\n(?=[ \t]*[-•*]\s+)/)
    const bulletTokenize = (text: string): Set<string> =>
      new Set(
        text
          .toLowerCase()
          .split(/[^a-z0-9-]+/)
          .filter((w) => w.length >= 4),
      )
    let bulletOrder = 0
    for (const rawBullet of rawBullets) {
      const trimmed = rawBullet.trim()
      if (!/^[-•*]\s+/.test(trimmed)) continue
      // Skip requirements/dependency bullets like `- @molecule/app-i18n ^1.0.1`
      if (/^[-•*]\s+`?@molecule\/[^\s`]+`?(?:\s+\^?\d|\s*$)/.test(trimmed)) continue
      if (/^[-•*]\s+\[\s*\]/.test(trimmed)) continue // skip @e2e checklists
      const cleaned = cleanDocProse(trimmed.replace(/^[-•*]\s+/, ''))
      if (cleaned.length < 25) continue
      // Skip bullets that merely duplicate CSS token or DOM selector inventories already emitted above.
      if (
        (hasStylingContext && /^(?:Styling\b|CSS\s+tokens?:)/i.test(cleaned)) ||
        (dataAttrs.length > 0 && /^(?:Selectors\b|DOM\s+selectors?:)/i.test(cleaned))
      ) {
        continue
      }
      let score = 0
      if (
        /\b(?:synchronizes?|hover|focus|keyboard|escape|mobile|panel|dismiss|resize|align|stack|collision|no-js|without js|observer|intersection|scroll|sticky|anchor|viewport|restore|canonical)\b/i.test(
          cleaned,
        )
      ) {
        score += 3
      }
      if (
        /\b(?:defaults?\s+to|private\s+to|rate\s+limit|access\s+policy|omits?\s+|escape|sanitiz|pagination|cursor|csrf|revok|session|http\s+route|endpoint|idempotent|validat|schema|lifecycle|fallback|retry|timeout|cache|persists?|truncat|quota|permission|visibility)\b/i.test(
          cleaned,
        )
      ) {
        score += 3
      }
      if (
        /\b(?:do NOT|never|always|mandatory|must|opt-in|fail\s+closed|read-only|required)\b/i.test(
          cleaned,
        )
      ) {
        score += 2
      }
      if (isConsequentialAuthPrivacyGuarantee(cleaned)) {
        score += 5
      }
      if (/\b[45]\d\d\b/.test(cleaned) || /`[^`]+`/.test(trimmed)) {
        score += 1
      }
      if (score >= 3) {
        const text = isConsequentialAuthPrivacyGuarantee(cleaned)
          ? compactConsequentialGuarantee(cleaned, 300)
          : truncateCleanSentence(cleaned, 210)
        bulletCandidates.push({
          score,
          text,
          tokens: bulletTokenize(text),
          order: bulletOrder++,
        })
      }
    }
    bulletCandidates.sort((a, b) => b.score - a.score || a.order - b.order)
    const pickedBehaviors: Array<{ text: string; tokens: Set<string> }> = []
    for (const cand of bulletCandidates) {
      if (pickedBehaviors.length >= 5) break
      const isDuplicate = pickedBehaviors.some((prev) => {
        if (prev.text.slice(0, 40) === cand.text.slice(0, 40)) return true
        const minSize = Math.min(prev.tokens.size, cand.tokens.size)
        if (minSize === 0) return false
        let overlap = 0
        for (const tok of cand.tokens) {
          if (prev.tokens.has(tok)) overlap++
        }
        return overlap / minSize >= 0.65
      })
      if (isDuplicate) continue
      pickedBehaviors.push({ text: cand.text, tokens: cand.tokens })
    }
    for (let i = 0; i < pickedBehaviors.length; i++) {
      const line = i === 0 ? `Behavior: ${pickedBehaviors[i]!.text}` : pickedBehaviors[i]!.text
      notes.push(line)
    }
  }

  // Only emit detail section hints when substantive behavioral signals were found.
  if (notes.length === 0) return []

  const maxBehaviorChars =
    structuredGuarantees.length > 0 ? MAX_STRUCTURED_BEHAVIOR_NOTES_CHARS : MAX_BEHAVIOR_NOTES_CHARS

  // Reserve space for `Full tables: sections [...]` when detail headings exist so up to 4-5
  // behavioral bullets and the detail pointer both survive cleanly within maxBehaviorChars.
  const tablesReserve =
    detailHeadings.length > 0
      ? Math.min(
          110,
          'Full tables: sections [].'.length +
            detailHeadings.slice(0, 3).reduce((sum, h) => sum + stripEmDashes(h).length + 4, 0),
        )
      : 0
  const bodyBudget = maxBehaviorChars - tablesReserve

  // Enforce overall ceiling cleanly across lines without ever slicing a JSON heading list.
  const bounded: string[] = []
  let total = 0
  for (const line of notes) {
    const cleanLine = stripEmDashes(line)
    const add = (bounded.length > 0 ? 1 : 0) + cleanLine.length
    if (total + add <= bodyBudget) {
      bounded.push(cleanLine)
      total += add
    } else {
      const avail = bodyBudget - total - (bounded.length > 0 ? 1 : 0)
      if (avail >= 70) {
        bounded.push(truncateCleanSentence(cleanLine, avail))
        total = bodyBudget
      }
      break
    }
  }
  if (detailHeadings.length > 0) {
    const fittedHeadings: string[] = []
    for (const h of detailHeadings.slice(0, 3)) {
      const next = [...fittedHeadings, JSON.stringify(stripEmDashes(h))]
      const candidate = `Full tables: sections [${next.join(', ')}].`
      const add = (bounded.length > 0 ? 1 : 0) + candidate.length
      if (total + add <= maxBehaviorChars) {
        fittedHeadings.push(JSON.stringify(stripEmDashes(h)))
      } else {
        break
      }
    }
    if (fittedHeadings.length > 0) {
      bounded.push(`Full tables: sections [${fittedHeadings.join(', ')}].`)
    }
  }
  return bounded
}

const BOND_ACCESSOR_NAMES = new Set([
  'setProvider',
  'getProvider',
  'hasProvider',
  'bond',
  'get',
  'isBonded',
  'unbond',
  'provider',
])

const CONTRACT_STRUCTURAL_SEGMENTS = new Set([
  'api',
  'app',
  'resource',
  'resources',
  'provider',
  'providers',
  'client',
  'clients',
  'adapter',
  'adapters',
  'default',
  'core',
  'express',
  'fastify',
  'koa',
  'hono',
  'nestjs',
  'react',
  'vue',
  'svelte',
  'solid',
  'angular',
  'native',
  'html',
  'bond',
  'bonds',
  'utilities',
  'utility',
  'utils',
  'util',
  'helper',
  'helpers',
  'middleware',
  'plugin',
  'plugins',
])

interface ExportPrioritySignal {
  tier: 'caller' | 'installed_invoked' | 'installed_value' | 'installed_type'
  order: number
}

function extractPackageCapabilityStems(packageName: string): string[] {
  const segs = packageName
    .replace(/^@[^/]+\//, '')
    .toLowerCase()
    .split('-')
    .filter((w) => w.length >= 3)
  const filtered = segs.filter((w) => !CONTRACT_STRUCTURAL_SEGMENTS.has(w))
  return filtered.length > 0 ? filtered : segs
}

function splitExportIdentifierTokens(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2)
}

function isPrimitiveOnlyType(ts: TS, type: tsTypes.Type): boolean {
  const primMask =
    ts.TypeFlags.StringLike |
    ts.TypeFlags.NumberLike |
    ts.TypeFlags.BooleanLike |
    ts.TypeFlags.BigIntLike |
    ts.TypeFlags.ESSymbolLike |
    ts.TypeFlags.Void |
    ts.TypeFlags.Undefined |
    ts.TypeFlags.Null |
    ts.TypeFlags.Never
  if ((type.flags & primMask) !== 0) return true
  if (type.isUnion()) {
    return type.types.length > 0 && type.types.every((arm) => isPrimitiveOnlyType(ts, arm))
  }
  return false
}

/**
 * Score an exported symbol for auto-selection when the caller did not specify `symbols`.
 * Combines Quick Start / `prioritySymbols` evidence with principal-operation analysis from
 * the TypeScript signature and package domain stems so utility helpers imported alphabetically
 * earlier in a Quick Start (such as `escapeHtml`) never outrank the package's primary operation
 * (such as `renderMarginNotes`).
 */
function scoreAutoExport(
  ts: TS,
  checker: tsTypes.TypeChecker,
  exportName: string,
  target: tsTypes.Symbol,
  entryFile: tsTypes.SourceFile,
  realPkgRoot: string,
  packageName: string,
  prioritySignals: ReadonlyMap<string, ExportPrioritySignal>,
): number {
  if (exportName === 'default') return -100
  if (FRAMEWORK_PLUMBING_TYPE_NAMES.has(exportName)) return -200

  const decls = target.declarations ?? []
  const isOwnPackage = decls.some((d) => d.getSourceFile().fileName.startsWith(realPkgRoot + sep))
  const hasValue = (target.flags & ts.SymbolFlags.Value) !== 0
  const hasType = (target.flags & ts.SymbolFlags.Type) !== 0

  const pkgStems = extractPackageCapabilityStems(packageName)
  const nameTokens = splitExportIdentifierTokens(exportName)
  const matchesPackageStem =
    pkgStems.length > 0 &&
    pkgStems.some((stem) =>
      nameTokens.some(
        (tok) =>
          tok === stem || (stem.length >= 4 && (tok.startsWith(stem) || stem.startsWith(tok))),
      ),
    )

  let score = isOwnPackage ? 40 : 15
  let isErrorClass = false

  if (hasValue) {
    const valType = checker.getTypeOfSymbolAtLocation(target, entryFile)
    const callSigs = valType.getCallSignatures()
    const callable = callSigs.length > 0
    const isClass = decls.some((d) => ts.isClassDeclaration(d))
    isErrorClass = isClass && /(?:Error|Exception)$/.test(exportName)

    let hasStructuredParam = false
    let hasStructuredReturn = false
    let requiredParamCount = 0
    if (callable) {
      const sig = callSigs[0]!
      const params = sig.getParameters().filter((p) => p.getName() !== 'this')
      for (const param of params) {
        const decl = param.valueDeclaration ?? param.declarations?.[0]
        const isOpt =
          (param.flags & ts.SymbolFlags.Optional) !== 0 ||
          Boolean(decl && ts.isParameter(decl) && (decl.questionToken || decl.initializer))
        if (!isOpt) requiredParamCount++
        const pType = checker.getTypeOfSymbolAtLocation(param, entryFile)
        if (!isPrimitiveOnlyType(ts, pType)) hasStructuredParam = true
      }
      const rawRet = checker.getReturnTypeOfSignature(sig)
      const awaitedRet = checker.getAwaitedType(rawRet) ?? rawRet
      hasStructuredReturn = !isPrimitiveOnlyType(ts, awaitedRet)
    }

    const isLowLevelHelperName =
      /^(?:escape|unescape|sanitize|strip|format|normalize|encode|decode|serialize|deserialize|is[A-Z]|has[A-Z]|assert[A-Z]|verify[A-Z]|to[A-Z]|from[A-Z])/.test(
        exportName,
      ) && !matchesPackageStem
    const isZeroArgPrimitiveHelper =
      callable &&
      requiredParamCount === 0 &&
      !hasStructuredParam &&
      !hasStructuredReturn &&
      !/^(?:create|build|start|init|setup|use)[A-Z]/.test(exportName)

    if (exportName === 'createProvider') {
      score += 270
    } else if (/^create[A-Z].*(?:Router|Handlers|Provider|Client)$/.test(exportName)) {
      score += 265
    } else if (isErrorClass) {
      // Error classes must never outrank primary domain callables/factories in bare contract views.
      score += 20
    } else if (BOND_ACCESSOR_NAMES.has(exportName)) {
      score += 70
    } else if (isLowLevelHelperName && !hasStructuredParam && !hasStructuredReturn) {
      // Pure primitive utility helpers (e.g. `escapeHtml(text: string): string`) stay below
      // primary domain operations even when imported alphabetically first in Quick Start.
      score += 45
    } else if (isZeroArgPrimitiveHelper) {
      // Zero-arg tag/asset/CSS string helpers (e.g. `marginNotesStyleTag(): string`) sit below
      // the primary domain operation while staying ahead of generic string utilities.
      score += 105 + (matchesPackageStem ? 15 : 0)
    } else if (isLowLevelHelperName) {
      score += 95
    } else if (/^create[A-Z]/.test(exportName)) {
      // Slightly deprioritize secondary cache/utility factories below primary domain factories.
      score += /Cache$/.test(exportName) ? 130 : 250
    } else if (/^use[A-Z]/.test(exportName) && callable) {
      score += 255
    } else if (/^[A-Z]/.test(exportName) && (callable || isClass)) {
      score += 245
    } else if (callable && (hasStructuredParam || hasStructuredReturn)) {
      score +=
        240 + (matchesPackageStem ? 25 : 0) + (hasStructuredParam && hasStructuredReturn ? 15 : 0)
    } else if (callable) {
      score += 175 + (matchesPackageStem ? 20 : 0)
    } else {
      score += 25
    }
  } else if (hasType) {
    // Prefer primary options/config/props/provider interfaces only after callables.
    score += /(?:Provider|Options|Config|Props|Client|Router|Result|Input)$/.test(exportName)
      ? 35
      : 10
  }

  const signal = prioritySignals.get(exportName)
  if (signal) {
    const orderTieBreak = Math.max(0, 20 - signal.order)
    if (isErrorClass) {
      score += 100 + orderTieBreak
    } else if (signal.tier === 'caller') {
      score += (hasValue ? 520 : 250) + orderTieBreak
    } else if (signal.tier === 'installed_invoked') {
      score += (hasValue ? 480 : 220) + orderTieBreak
    } else if (signal.tier === 'installed_value') {
      score += 320 + orderTieBreak
    } else {
      score += 160 + orderTieBreak
    }
  }

  return score
}

/** Options for {@link resolvePackageContract}. */
export interface ResolvePackageContractOptions {
  /** Directory to resolve `node_modules` from (defaults to `process.cwd()`). */
  fromDir?: string
  /** Already-resolved installed package directory (skips `node_modules` walk when provided). */
  packageDir?: string
  /**
   * Optional read-only local dev overlay root (`MOL_DEV_OVERLAY_DIR` / `MOL_DEV_OVERLAY_DOCS_DIR`).
   * Used ONLY when the package is not installed in `fromDir`; pass `null` to disable.
   */
  overlayDir?: string | null
  /** Internal override preserving `local-overlay` provenance across recursive subpath scans. */
  resolvedSourceOverride?: PackageContractSource
  /** Optional default npm scope for bare names (e.g. `'@molecule'`). */
  defaultScope?: string
  /** Filesystem implementation override (primarily for tests). */
  fsImpl?: typeof fs
  /** Ignore an active project lock owned by this process's own pid (default true). */
  ignoreSelfLock?: boolean
  /** Custom active-install detector override (primarily for tests). */
  isInstallActive?: (dir: string) => ActiveProjectInstall | null
}

/** Options for {@link resolvePackageContractAsync} with bounded waiting during active installs. */
export interface ResolvePackageContractAsyncOptions extends ResolvePackageContractOptions {
  /** Maximum time to wait for an active project install lock to release, in ms (default 10 s). */
  installWaitMs?: number
  /** Polling interval while waiting for an active project install, in ms (default 120 ms). */
  installPollMs?: number
}

/** Preferred subpath lookup order when auto-resolving a requested symbol from another export subpath. */
const PREFERRED_FALLBACK_SUBPATHS = [
  './express',
  './router',
  './mount.js',
  './mount',
  './client',
  './server',
  './react',
  './node',
  './browser',
]

const MAX_CROSS_SUBPATH_SCANS = 16

function orderFallbackSubpaths(subpaths: readonly string[], currentSubpath: string): string[] {
  const candidates = subpaths.filter((s) => s !== currentSubpath)
  candidates.sort((a, b) => {
    const ia = PREFERRED_FALLBACK_SUBPATHS.indexOf(a)
    const ib = PREFERRED_FALLBACK_SUBPATHS.indexOf(b)
    if (ia >= 0 && ib >= 0) return ia - ib
    if (ia >= 0) return -1
    if (ib >= 0) return 1
    return a.localeCompare(b)
  })
  return candidates.slice(0, MAX_CROSS_SUBPATH_SCANS)
}

/** Flatten union arms across one or more target types (e.g. overload return types), skipping nullish arms. */
function collectFlatMemberArms(ts: TS, targetTypes: readonly tsTypes.Type[]): tsTypes.Type[] {
  const arms: tsTypes.Type[] = []
  const seen = new Set<tsTypes.Type>()
  const visit = (t: tsTypes.Type): void => {
    if ((t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Void)) !== 0) {
      return
    }
    if (t.isUnion()) {
      for (const sub of t.types) visit(sub)
      return
    }
    if (seen.has(t)) return
    seen.add(t)
    arms.push(t)
  }
  for (const t of targetTypes) visit(t)
  return arms
}

function isLiteralMemberType(ts: TS, type: tsTypes.Type): boolean {
  return (
    (type.flags &
      (ts.TypeFlags.BooleanLiteral |
        ts.TypeFlags.StringLiteral |
        ts.TypeFlags.NumberLiteral |
        ts.TypeFlags.BigIntLiteral |
        ts.TypeFlags.EnumLiteral)) !==
    0
  )
}

function describeMemberArmName(
  ts: TS,
  checker: tsTypes.TypeChecker,
  arm: tsTypes.Type,
  enclosingNode: tsTypes.Node,
): string | undefined {
  const aliasName = arm.aliasSymbol?.getName()
  if (aliasName && !aliasName.startsWith('__')) return aliasName
  const symName = arm.getSymbol()?.getName()
  if (symName && !symName.startsWith('__') && symName !== 'Object') return symName
  const rendered = formatTypeClean(ts, checker, arm, enclosingNode)
  if (rendered.length <= 32 && !rendered.includes('\n')) return rendered
  return undefined
}

/**
 * Resolve explicitly requested `members` across ALL union arms and ALL call overloads without
 * collapsing discriminated union literals (e.g. `ok: true` / `ok: false`) or dropping
 * branch-specific members (e.g. `user` on `AccountSession`, `reason` on `AccountFailure`).
 */
function resolveRequestedMembersAcrossTypes(
  ts: TS,
  checker: tsTypes.TypeChecker,
  targetTypes: readonly tsTypes.Type[],
  requestedMembers: readonly string[],
  entryFile: tsTypes.SourceFile,
  packageRoots: ReadonlyMap<string, AllowedPackage>,
  discoveredRefs: tsTypes.Symbol[],
  seenTypes: Set<tsTypes.Type>,
): {
  selected: ContractMemberSummary[]
  dedupKeys: Array<string | null>
  missing: string[]
  allPropNames: string[]
} {
  const arms = collectFlatMemberArms(ts, targetTypes)
  const allPropNameSet = new Set<string>()
  for (const arm of arms) {
    for (const prop of checker.getPropertiesOfType(arm)) {
      allPropNameSet.add(prop.getName())
    }
  }
  const allPropNames = [...allPropNameSet]

  // Identify a literal discriminant property across union arms (e.g. `ok: true` vs `ok: false`)
  // so branch-specific properties carry exact narrowing context.
  const armNames = arms.map((arm) => describeMemberArmName(ts, checker, arm, entryFile))
  let discriminantKey: string | undefined
  if (arms.length > 1) {
    for (const candidateName of allPropNames.slice(0, 16)) {
      const litValues = new Set<string>()
      let literalArms = 0
      for (const arm of arms) {
        const prop = arm.getProperty(candidateName)
        if (!prop || (prop.flags & ts.SymbolFlags.Optional) !== 0) continue
        const pType = checker.getTypeOfSymbolAtLocation(prop, entryFile)
        if (!isLiteralMemberType(ts, pType)) continue
        literalArms++
        litValues.add(formatTypeClean(ts, checker, pType, entryFile))
      }
      if (literalArms >= 2 && litValues.size >= 2) {
        discriminantKey = candidateName
        break
      }
    }
  }

  const armTags = arms.map((arm, idx) => {
    const baseName = armNames[idx]
    let discPart: string | undefined
    if (discriminantKey) {
      const dProp = arm.getProperty(discriminantKey)
      if (dProp) {
        const dType = checker.getTypeOfSymbolAtLocation(dProp, entryFile)
        if (isLiteralMemberType(ts, dType)) {
          discPart = `${discriminantKey}: ${formatTypeClean(ts, checker, dType, entryFile)}`
        }
      }
    }
    if (baseName && discPart) return `${baseName} (${discPart})`
    if (baseName) return baseName
    if (discPart) return discPart
    return undefined
  })

  const selected: ContractMemberSummary[] = []
  const dedupKeys: Array<string | null> = []
  const missing: string[] = []

  for (const memberName of requestedMembers) {
    const hits: Array<{
      prop: tsTypes.Symbol
      pType: tsTypes.Type
      typeStr: string
      optional: boolean
      readonly: boolean
      isLiteral: boolean
      declIds: string[]
      overloadSigs: string[]
      armName?: string
      armTag?: string
      doc?: string
    }> = []

    for (let armIdx = 0; armIdx < arms.length; armIdx++) {
      const arm = arms[armIdx]!
      const prop = arm.getProperty(memberName)
      if (!prop) continue
      const pType = checker.getTypeOfSymbolAtLocation(prop, entryFile)
      const isOpt = (prop.flags & ts.SymbolFlags.Optional) !== 0
      const isRo =
        prop.valueDeclaration !== undefined &&
        ts.canHaveModifiers(prop.valueDeclaration) &&
        (ts.getModifiers(prop.valueDeclaration) ?? []).some(
          (m) => m.kind === ts.SyntaxKind.ReadonlyKeyword,
        )
      let typeStr = formatTypeClean(ts, checker, pType, entryFile)
      if (isOpt && typeStr.endsWith(' | undefined')) {
        typeStr = typeStr.slice(0, -' | undefined'.length)
      }
      // For overloaded or verbose method signatures on non-generic interfaces, render the
      // concise declared `(params) => ret` signatures directly from `.d.ts` AST declarations
      // so overloaded methods (e.g. `sp`) keep every overload cleanly and named union aliases
      // (e.g. `MaxWidthScale | Length`) stay concise while `collectTypeReferences` follows them.
      // When inherited from a generic ancestor interface (distinct generic substitution), use
      // checker-instantiated call signatures so concrete substituted type arguments are preserved.
      const methodDecls = (prop.getDeclarations() ?? []).filter((d): d is tsTypes.MethodSignature =>
        ts.isMethodSignature(d),
      )
      const armDecl = arm.getSymbol()?.declarations?.[0]
      const hasGenericSubstitution =
        ((arm.flags & ts.TypeFlags.Object) !== 0 &&
          Boolean((arm as tsTypes.TypeReference).typeArguments?.length)) ||
        methodDecls.some(
          (mDecl) =>
            ts.isInterfaceDeclaration(mDecl.parent) &&
            Boolean(mDecl.parent.typeParameters?.length) &&
            mDecl.parent !== armDecl,
        )
      const callSigs = pType.getCallSignatures()
      const overloadSigs = callSigs.map((sig) =>
        checker
          .signatureToString(sig, entryFile, ts.TypeFormatFlags.NoTruncation)
          .replace(/\s+/g, ' ')
          .trim(),
      )
      if (methodDecls.length > 0 && hasGenericSubstitution && callSigs.length > 1) {
        const instantiatedSigs = overloadSigs.filter(Boolean)
        if (instantiatedSigs.length > 0) {
          typeStr = instantiatedSigs.join('; ')
        }
      } else if (
        methodDecls.length > 0 &&
        !hasGenericSubstitution &&
        (methodDecls.length > 1 || typeStr.length > 180)
      ) {
        const declaredSigs: string[] = []
        for (const mDecl of methodDecls) {
          const sf = mDecl.getSourceFile()
          const tParams = mDecl.typeParameters?.length
            ? `<${mDecl.typeParameters.map((tp) => tp.getText(sf)).join(', ')}>`
            : ''
          const params = mDecl.parameters
            .map((p) => p.getText(sf).replace(/\s+/g, ' ').trim())
            .join(', ')
          const ret = mDecl.type ? mDecl.type.getText(sf).replace(/\s+/g, ' ').trim() : 'void'
          const sig = `${tParams}(${params}) => ${ret}`
          if (!declaredSigs.includes(sig)) declaredSigs.push(sig)
        }
        if (declaredSigs.length > 0) {
          typeStr = declaredSigs.join('; ')
        }
      }
      // Prefer a concise named type/alias (e.g. `Props` on `AccountSession.user`) when TS expands
      // an Omit/Pick alias into a huge >100-char anonymous object literal; `collectTypeReferences`
      // still follows the full definition into `referencedTypes`. Never collapse callable or
      // overloaded method types into their own member name.
      if (
        typeStr.length > 100 &&
        typeStr.startsWith('{') &&
        pType.getCallSignatures().length === 0
      ) {
        const aliasName = pType.aliasSymbol?.getName()
        const symName = pType.getSymbol()?.getName()
        const cleanNamed =
          aliasName &&
          !aliasName.startsWith('__') &&
          aliasName !== memberName &&
          !['Omit', 'Pick', 'Partial', 'Required', 'Readonly', 'Record'].includes(aliasName)
            ? aliasName
            : symName && !symName.startsWith('__') && symName !== 'Object' && symName !== memberName
              ? symName
              : undefined
        if (cleanNamed) typeStr = cleanNamed
      }
      const declIds = (prop.getDeclarations() ?? [])
        .map((d) => `${d.getSourceFile().fileName}:${d.getStart()}:${d.getEnd()}`)
        .sort()
      hits.push({
        prop,
        pType,
        typeStr,
        optional: isOpt,
        readonly: isRo,
        isLiteral: isLiteralMemberType(ts, pType),
        declIds,
        overloadSigs,
        armName: armNames[armIdx],
        armTag: armTags[armIdx],
        doc: extractConciseNotes(ts, checker, prop)[0],
      })
      collectTypeReferences(ts, checker, pType, entryFile, packageRoots, discoveredRefs, seenTypes)
    }

    if (hits.length === 0) {
      missing.push(memberName)
      continue
    }

    if (arms.length === 1) {
      const only = hits[0]!
      selected.push({
        name: memberName,
        optional: only.optional,
        ...(only.readonly ? { readonly: true } : {}),
        type: only.typeStr,
        ...(only.doc ? { doc: only.doc } : {}),
      })
      dedupKeys.push(
        only.declIds.length > 0
          ? JSON.stringify({
              name: memberName,
              declIds: only.declIds,
              optional: only.optional,
              readonly: only.readonly,
              type: only.typeStr.replace(/\s+/g, ' ').trim(),
              overloads: only.overloadSigs,
            })
          : null,
      )
      continue
    }

    // Multiple union/overload arms: preserve literal discriminants and branch provenance.
    const uniqueTypes: string[] = []
    for (const hit of hits) {
      if (!uniqueTypes.includes(hit.typeStr)) uniqueTypes.push(hit.typeStr)
    }
    const combinedType = uniqueTypes.join(' | ')
    const allLiteralDistinct =
      hits.length > 1 && hits.every((h) => h.isLiteral) && uniqueTypes.length > 1
    const isBranchSpecific = hits.length < arms.length
    const firstDoc = hits.map((h) => h.doc).find((d): d is string => Boolean(d))

    let doc: string | undefined = firstDoc
    if (allLiteralDistinct) {
      const branchSummary = hits
        .map((h) => (h.armName ? `${h.typeStr} on ${h.armName}` : h.typeStr))
        .join('; ')
      doc = `discriminant: ${branchSummary}`
    } else if (isBranchSpecific) {
      const armDesc = [
        ...new Set(hits.map((h) => h.armTag).filter((t): t is string => Boolean(t))),
      ].join(' | ')
      if (armDesc) {
        doc = firstDoc ? `on ${armDesc}; ${firstDoc}` : `on ${armDesc}`
      }
    } else if (uniqueTypes.length > 1) {
      const branchSummary = hits
        .map((h) => (h.armTag ? `${h.typeStr} on ${h.armTag}` : h.typeStr))
        .join('; ')
      doc = firstDoc ? `${branchSummary}; ${firstDoc}` : branchSummary
    }

    const optional =
      hits.length === arms.length ? hits.some((h) => h.optional) : hits.every((h) => h.optional)
    const readonly = hits.every((h) => h.readonly)

    selected.push({
      name: memberName,
      optional,
      ...(readonly ? { readonly: true } : {}),
      type: combinedType,
      ...(doc ? { doc } : {}),
    })
    dedupKeys.push(
      hits.every((h) => h.declIds.length > 0)
        ? JSON.stringify({
            name: memberName,
            armDeclIds: hits.map((h) => h.declIds),
            optional,
            readonly,
            type: combinedType.replace(/\s+/g, ' ').trim(),
            overloads: hits.map((h) => h.overloadSigs),
            doc: doc ?? '',
          })
        : null,
    )
  }

  return { selected, dedupKeys, missing, allPropNames }
}

/**
 * Resolution-time deduplication for inherited selected members across multiple requested
 * symbols from the same package entry point. Only collapses members that match on ALL of:
 * canonical declaration identity, normalized signature, optionality, readonly modifier, and
 * overload set; preserves genuine overrides, distinct generic substitutions, optionality,
 * and overload differences.
 */
function deduplicateSharedSelectedMembers(
  symbols: readonly ContractSymbol[],
  dedupKeysBySymbol: ReadonlyMap<ContractSymbol, ReadonlyArray<string | null>>,
): void {
  if (symbols.length < 2) return
  const firstSeen = new Map<string, { member: ContractMemberSummary; owners: string[] }>()
  for (const sym of symbols) {
    const selected = sym.selectedMembers
    const keys = dedupKeysBySymbol.get(sym)
    if (!selected || !keys || selected.length === 0) continue
    const kept: ContractMemberSummary[] = []
    const sharedNames: string[] = []
    for (let i = 0; i < selected.length; i++) {
      const member = selected[i]!
      const rawKey = keys[i]
      if (!rawKey) {
        kept.push(member)
        continue
      }
      const scopedKey = `${sym.importPath}\0${rawKey}`
      const existing = firstSeen.get(scopedKey)
      if (!existing) {
        firstSeen.set(scopedKey, { member, owners: [sym.name] })
        kept.push(member)
      } else {
        if (!existing.owners.includes(sym.name)) {
          existing.owners.push(sym.name)
        }
        if (!sharedNames.includes(member.name)) {
          sharedNames.push(member.name)
        }
      }
    }
    if (sharedNames.length > 0) {
      sym.sharedSelectedMembers = sharedNames
      if (kept.length > 0) {
        sym.selectedMembers = kept
      } else {
        delete sym.selectedMembers
      }
    }
  }
  for (const entry of firstSeen.values()) {
    if (entry.owners.length > 1) {
      entry.member.sharedBy = entry.owners
    }
  }
}

/**
 * Resolve installed exports for an external module specifier (core package root or subpath such as
 * `@molecule/api-jwt/session.js`) to verify wiring snippets against actual installed declarations.
 *
 * Returns `undefined` when the referenced package is not installed on disk, or `[]` when the
 * package IS installed but the requested subpath is absent or exports nothing.
 */
function resolveInstalledModuleExportsForWiring(
  ts: TS,
  specifier: string,
  realPkgRoot: string,
  fromDir: string,
  conditions: readonly string[],
  io: typeof fs,
): readonly string[] | undefined {
  const modSpec = normalizePackageSpecifier(specifier)
  if (!modSpec.valid) return undefined
  const modRoot =
    resolveInstalledPackageRoot(modSpec.packageName, realPkgRoot, io) ??
    resolveInstalledPackageRoot(modSpec.packageName, fromDir, io)
  if (!modRoot) return undefined
  const modPkgJson = readConfinedPackageJson(modRoot, io)
  if (!modPkgJson) return []
  const modEntryRes = resolveSubpathDeclarationEntry(
    modRoot,
    modPkgJson,
    modSpec.subpath,
    conditions,
    io,
  )
  if (modEntryRes.status !== 'found' || !modEntryRes.entryFile) return []
  const modVersion = typeof modPkgJson.version === 'string' ? modPkgJson.version : undefined
  const modLoaded = loadConfinedProgram(
    ts,
    modRoot,
    modSpec.packageName,
    modVersion,
    modEntryRes.entryFile,
    modSpec.subpath,
    conditions,
    fromDir,
    io,
    true,
  )
  const modFile = modLoaded.program.getSourceFile(modEntryRes.entryFile)
  if (!modFile) return []
  const modChecker = modLoaded.program.getTypeChecker()
  const modSym = modChecker.getSymbolAtLocation(modFile)
  if (!modSym) return []
  return modChecker
    .getExportsOfModule(modSym)
    .map((s) => s.getName())
    .filter((n) => n !== 'default')
}

/**
 * Type-check a candidate wiring snippet (e.g. `setProvider(provider)` or
 * `setNativeProvider('apn', provider)`) against actual installed `.d.ts` declarations of both the
 * provider package and the core package(s), catching TS2345 (incompatible provider type),
 * TS2554/TS2555 (wrong setter arity), TS2305 (missing export), and TS2769 (no matching overload).
 *
 * Skips silently (`ok: true`) when any non-bond core package is not installed on disk (e.g. minimal
 * single-package fixtures) or for generic `bond(...)` calls whose value parameter is untyped.
 */
function verifyWiringSnippetTypeCompatibility(
  ts: TS,
  snippet: string,
  realPkgRoot: string,
  pkgName: string,
  pkgEntryFile: string,
  fromDir: string,
  conditions: readonly string[],
  io: typeof fs,
): { ok: boolean; reason?: string } {
  const importRe = /import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g
  const specifiers: string[] = []
  let m: RegExpExecArray | null
  while ((m = importRe.exec(snippet)) !== null) {
    const spec = m[2]!
    if (!specifiers.includes(spec)) specifiers.push(spec)
  }
  const nonBondCoreSpecs = specifiers.filter(
    (s) => s !== pkgName && s !== '@molecule/api-bond' && s !== '@molecule/app-bond',
  )
  if (nonBondCoreSpecs.length === 0) return { ok: true }

  const specToFile = new Map<string, string>()
  const allowedRoots = new Map<string, string>()
  specToFile.set(pkgName, pkgEntryFile)
  allowedRoots.set(realPkgRoot, pkgName)

  for (const spec of nonBondCoreSpecs) {
    const parsed = normalizePackageSpecifier(spec)
    if (!parsed.valid) return { ok: true }
    const modRoot =
      resolveInstalledPackageRoot(parsed.packageName, realPkgRoot, io) ??
      resolveInstalledPackageRoot(parsed.packageName, fromDir, io)
    if (!modRoot) return { ok: true }
    const modPkgJson = readConfinedPackageJson(modRoot, io)
    if (!modPkgJson) return { ok: false, reason: `installed ${spec} has no readable package.json` }
    const modEntryRes = resolveSubpathDeclarationEntry(
      modRoot,
      modPkgJson,
      parsed.subpath,
      conditions,
      io,
    )
    if (modEntryRes.status !== 'found' || !modEntryRes.entryFile) {
      return { ok: false, reason: `installed ${spec} has no declaration entry` }
    }
    specToFile.set(spec, modEntryRes.entryFile)
    allowedRoots.set(modRoot, parsed.packageName)
  }

  const checkVirtualPath = '/__molecule_contract_virtual__/wiring-check.ts'
  const ambientDecls = [
    'declare const process: { env: { [key: string]: string | undefined } };',
    ...(/\boptions\b/.test(snippet) ? ['declare const options: any;'] : []),
  ]
  const checkSource = `${ambientDecls.join('\n')}\n${snippet}\n`

  const ensureRoot = (depName: string, containingFile: string): string | undefined => {
    const existing = [...allowedRoots.entries()].find(([, n]) => n === depName)?.[0]
    if (existing) return existing
    const found =
      resolveInstalledPackageRoot(depName, dirname(containingFile), io) ??
      resolveInstalledPackageRoot(depName, realPkgRoot, io) ??
      resolveInstalledPackageRoot(depName, fromDir, io)
    if (found) allowedRoots.set(found, depName)
    return found ?? undefined
  }

  const isInsideAllowed = (filePath: string): boolean => {
    const norm = resolve(filePath)
    for (const root of allowedRoots.keys()) {
      if (norm === root || norm.startsWith(root + sep)) return true
    }
    return false
  }

  const readFile = (filePath: string): string | undefined => {
    if (filePath === checkVirtualPath) return checkSource
    if (filePath === VIRTUAL_LIB_PATH) return VIRTUAL_MINIMAL_LIB
    if (filePath === VIRTUAL_REACT_PATH) return VIRTUAL_REACT_FALLBACK
    if (!isAllowedDeclarationOrManifest(filePath) || !isInsideAllowed(filePath)) return undefined
    try {
      const canonical = io.realpathSync(filePath)
      if (!isInsideAllowed(canonical)) return undefined
      return io.readFileSync(canonical, 'utf8')
    } catch (_error) {
      return undefined
    }
  }

  const customConditions = conditions.filter(
    (c) => c !== 'types' && c !== 'import' && c !== 'require' && c !== 'default' && c !== 'node',
  )
  const compilerOptions: tsTypes.CompilerOptions = {
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    ...(customConditions.length > 0 ? { customConditions } : {}),
    strictNullChecks: true,
    noLib: true,
    skipLibCheck: true,
    types: [],
  }

  const host = ts.createCompilerHost(compilerOptions)
  host.getDefaultLibFileName = () => VIRTUAL_LIB_PATH
  host.readFile = readFile
  host.fileExists = (filePath) => {
    if (
      filePath === checkVirtualPath ||
      filePath === VIRTUAL_LIB_PATH ||
      filePath === VIRTUAL_REACT_PATH
    ) {
      return true
    }
    if (!isAllowedDeclarationOrManifest(filePath) || !isInsideAllowed(filePath)) return false
    try {
      return io.statSync(filePath).isFile()
    } catch (_error) {
      return false
    }
  }
  host.directoryExists = (dirPath) => {
    if (dirPath.startsWith('/__molecule_contract_virtual__')) return true
    const norm = resolve(dirPath)
    if (norm.endsWith(`${sep}node_modules`) || norm.includes(`${sep}node_modules${sep}`)) {
      return io.existsSync(norm)
    }
    return isInsideAllowed(norm) && io.existsSync(norm)
  }
  host.getSourceFile = (fileName, languageVersion) => {
    const content = readFile(fileName)
    return content === undefined
      ? undefined
      : ts.createSourceFile(fileName, content, languageVersion, true)
  }
  host.resolveModuleNames = (moduleNames, containingFile) =>
    moduleNames.map((modName) => {
      const mapped = specToFile.get(modName)
      if (mapped) {
        return {
          resolvedFileName: mapped,
          extension: ts.Extension.Dts,
          isExternalLibraryImport: true,
        }
      }
      const barePkg = barePackageNameOf(modName)
      if (barePkg) ensureRoot(barePkg, containingFile)
      return ts.resolveModuleName(modName, containingFile, compilerOptions, host).resolvedModule
    })

  const checkProgram = ts.createProgram([checkVirtualPath], compilerOptions, host)
  const checkSf = checkProgram.getSourceFile(checkVirtualPath)
  if (!checkSf) return { ok: true }

  const COMPAT_ERROR_CODES = new Set([2304, 2305, 2345, 2349, 2554, 2555, 2769])
  for (const diag of checkProgram.getSemanticDiagnostics(checkSf)) {
    if (COMPAT_ERROR_CODES.has(diag.code)) {
      const msg = ts.flattenDiagnosticMessageText(diag.messageText, ' ').trim()
      return { ok: false, reason: `TS${diag.code}: ${msg}` }
    }
  }
  return { ok: true }
}

/**
 * Resolve own member inventory (when large) and inherited public members grouped by ancestor
 * interface via the TypeScript type checker (`checker.getBaseTypes` + `checker.getPropertiesOfType`),
 * skipping external DOM/platform lib bases and deduplicating child overrides.
 */
function resolveInterfaceInheritanceSummary(
  ts: TS,
  checker: tsTypes.TypeChecker,
  target: tsTypes.Symbol,
  symType: tsTypes.Type,
  entryFile: tsTypes.SourceFile,
  packageRoots: ReadonlyMap<string, AllowedPackage>,
  realPkgRoot: string,
): {
  ownMemberIndex?: { methods: string[]; properties: string[] }
  inheritedGroups?: ContractInheritedGroup[]
} {
  const memberNameOf = (member: tsTypes.TypeElement): string | null => {
    if (!member.name) return null
    if (
      ts.isIdentifier(member.name) ||
      ts.isStringLiteral(member.name) ||
      ts.isNumericLiteral(member.name)
    ) {
      return member.name.text
    }
    return null
  }
  const isMethodElement = (member: tsTypes.TypeElement): boolean =>
    ts.isMethodSignature(member) ||
    (ts.isPropertySignature(member) && Boolean(member.type && ts.isFunctionTypeNode(member.type)))

  const ownMethods: string[] = []
  const ownProperties: string[] = []
  const claimedNames = new Set<string>()
  const targetIfaces = (target.declarations ?? []).filter((d): d is tsTypes.InterfaceDeclaration =>
    ts.isInterfaceDeclaration(d),
  )
  for (const iface of targetIfaces) {
    for (const member of iface.members) {
      const name = memberNameOf(member)
      if (!name || claimedNames.has(name)) continue
      claimedNames.add(name)
      if (isMethodElement(member)) ownMethods.push(name)
      else ownProperties.push(name)
    }
  }
  const ownMemberIndex =
    ownMethods.length + ownProperties.length > MAX_DECL_MEMBERS_FULL
      ? { methods: ownMethods, properties: ownProperties }
      : undefined

  if ((symType.flags & ts.TypeFlags.Object) === 0) {
    return { ...(ownMemberIndex ? { ownMemberIndex } : {}) }
  }

  let initialBases: tsTypes.BaseType[]
  try {
    initialBases = checker.getBaseTypes(symType as tsTypes.InterfaceType)
  } catch (_error) {
    initialBases = []
  }
  if (initialBases.length === 0) {
    return { ...(ownMemberIndex ? { ownMemberIndex } : {}) }
  }

  const visitedBases = new Set<tsTypes.Symbol>([target])
  const queue: tsTypes.Type[] = [...initialBases]
  const inheritedGroups: ContractInheritedGroup[] = []

  while (queue.length > 0 && inheritedGroups.length < 12) {
    const baseType = queue.shift()!
    const rawBaseSym = baseType.symbol
    if (!rawBaseSym) continue
    const baseSym = resolveAliasSafe(ts, checker, rawBaseSym)
    if (visitedBases.has(baseSym)) continue
    visitedBases.add(baseSym)

    const baseName = baseSym.getName()
    if (!baseName || baseName.startsWith('__') || DOM_PLUMBING_INTERFACE_NAMES.has(baseName)) {
      continue
    }
    const baseDecls = baseSym.declarations ?? []
    if (
      baseDecls.length > 0 &&
      baseDecls.every((d) => isExternalPlatformDeclarationFile(d.getSourceFile().fileName))
    ) {
      continue
    }

    // Queue transitive ancestor interfaces before processing this parent's members.
    if ((baseType.flags & ts.TypeFlags.Object) !== 0) {
      try {
        for (const grandBase of checker.getBaseTypes(baseType as tsTypes.InterfaceType)) {
          queue.push(grandBase)
        }
      } catch (_error) {
        // Ignore non-interface base types.
      }
    }

    const baseTypeArgs =
      (baseType.flags & ts.TypeFlags.Object) !== 0 &&
      ((baseType as tsTypes.ObjectType).objectFlags & ts.ObjectFlags.Reference) !== 0
        ? checker.getTypeArguments(baseType as tsTypes.TypeReference)
        : []
    const hasGenericInstantiation = baseTypeArgs.length > 0

    const methodNames: string[] = []
    const propertyNames: string[] = []
    const sigsByMember = new Map<string, string[]>()
    const memberOrder: string[] = []

    const formatInstantiatedProp = (propSym: tsTypes.Symbol): string => {
      const pName = propSym.getName()
      const isOpt = (propSym.flags & ts.SymbolFlags.Optional) !== 0
      const isRo =
        propSym.valueDeclaration !== undefined &&
        ts.canHaveModifiers(propSym.valueDeclaration) &&
        (ts.getModifiers(propSym.valueDeclaration) ?? []).some(
          (m) => m.kind === ts.SyntaxKind.ReadonlyKeyword,
        )
      const pType = checker.getTypeOfSymbolAtLocation(propSym, entryFile)
      let typeStr = formatTypeClean(ts, checker, pType, entryFile)
      if (isOpt && typeStr.endsWith(' | undefined')) {
        typeStr = typeStr.slice(0, -' | undefined'.length)
      }
      const key = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(pName) ? pName : JSON.stringify(pName)
      return `${isRo ? 'readonly ' : ''}${key}${isOpt ? '?' : ''}: ${typeStr}`
    }

    const baseIfaces = baseDecls.filter((d): d is tsTypes.InterfaceDeclaration =>
      ts.isInterfaceDeclaration(d),
    )
    if (baseIfaces.length > 0) {
      for (const baseIface of baseIfaces) {
        const sf = baseIface.getSourceFile()
        for (const member of baseIface.members) {
          const mName = memberNameOf(member)
          if (!mName || claimedNames.has(mName)) continue
          const isNew = !sigsByMember.has(mName)
          if (isNew) {
            memberOrder.push(mName)
            if (isMethodElement(member)) methodNames.push(mName)
            else propertyNames.push(mName)
            sigsByMember.set(mName, [])
          }
          if (hasGenericInstantiation) {
            if (isNew) {
              const instProp = symType.getProperty(mName) ?? baseType.getProperty(mName)
              if (instProp) sigsByMember.get(mName)!.push(formatInstantiatedProp(instProp))
            }
          } else {
            const printed = sanitizeTypeText(
              printAstNode(ts, member, sf).replace(/\s+/g, ' ').replace(/;\s*$/, '').trim(),
            )
            if (printed && !sigsByMember.get(mName)!.includes(printed)) {
              sigsByMember.get(mName)!.push(printed)
            }
          }
        }
      }
    } else {
      for (const prop of checker.getPropertiesOfType(baseType)) {
        const mName = prop.getName()
        if (!mName || claimedNames.has(mName) || sigsByMember.has(mName)) continue
        const pType = checker.getTypeOfSymbolAtLocation(prop, entryFile)
        memberOrder.push(mName)
        if (pType.getCallSignatures().length > 0) methodNames.push(mName)
        else propertyNames.push(mName)
        sigsByMember.set(mName, [formatInstantiatedProp(prop)])
      }
    }

    for (const mName of memberOrder) claimedNames.add(mName)
    const totalMembers = memberOrder.length
    if (totalMembers === 0) continue

    const signatures: string[] = []
    if (totalMembers <= 12) {
      for (const mName of memberOrder) {
        for (const sig of sigsByMember.get(mName) ?? []) {
          if (signatures.length >= 16) break
          signatures.push(sig)
        }
      }
    } else {
      // For large ancestor interfaces, pick up to 6 concise representative signatures
      // (first declared member plus shortest core methods/properties, purely structural).
      const ranked = memberOrder.map((mName, idx) => ({
        mName,
        idx,
        sig: sigsByMember.get(mName)?.[0] ?? '',
      }))
      ranked.sort((a, b) => {
        if (a.idx === 0) return -1
        if (b.idx === 0) return 1
        return a.mName.length - b.mName.length || a.idx - b.idx
      })
      for (const item of ranked) {
        if (signatures.length >= 6) break
        if (item.sig && item.sig.length <= 160) signatures.push(item.sig)
      }
    }

    const baseOwner = baseDecls[0]
      ? ownerPackageOfFile(baseDecls[0].getSourceFile().fileName, packageRoots)
      : undefined
    const packageName = baseOwner && baseOwner.root !== realPkgRoot ? baseOwner.name : undefined
    inheritedGroups.push({
      parentName: baseName,
      ...(packageName ? { packageName } : {}),
      signatures,
      methodNames,
      propertyNames,
      totalMembers,
    })
  }

  return {
    ...(ownMemberIndex ? { ownMemberIndex } : {}),
    ...(inheritedGroups.length > 0 ? { inheritedGroups } : {}),
  }
}

/**
 * Resolve the authoritative installed-version TypeScript contract for a package entry point.
 */
export function resolvePackageContract(
  request: PackageContractRequest,
  options: ResolvePackageContractOptions = {},
): PackageContract {
  return resolvePackageContractInternal(request, options, true)
}

function resolvePackageContractInternal(
  request: PackageContractRequest,
  options: ResolvePackageContractOptions,
  allowCrossSubpathFallback: boolean,
): PackageContract {
  const io = options.fsImpl ?? fs
  const fromDir = options.fromDir ?? process.cwd()
  const conditions = request.conditions?.length
    ? [...request.conditions]
    : [...DEFAULT_EXPORT_CONDITIONS]
  const maxDepth = Math.min(
    CONTRACT_HARD_MAX_DEPTH,
    Math.max(1, request.maxDepth ?? CONTRACT_DEFAULT_MAX_DEPTH),
  )
  const requestedSymCount = request.symbols?.filter((s) => s.trim().length > 0).length ?? 0
  const defaultMaxRefs =
    requestedSymCount > 2
      ? Math.min(
          CONTRACT_HARD_MAX_REFERENCED_TYPES,
          Math.max(CONTRACT_DEFAULT_MAX_REFERENCED_TYPES, requestedSymCount * 4),
        )
      : CONTRACT_DEFAULT_MAX_REFERENCED_TYPES
  const maxReferencedTypes = Math.min(
    CONTRACT_HARD_MAX_REFERENCED_TYPES,
    Math.max(0, request.maxReferencedTypes ?? defaultMaxRefs),
  )
  const maxAutoSymbols = Math.max(
    1,
    Math.min(20, request.maxAutoSymbols ?? CONTRACT_DEFAULT_MAX_AUTO_SYMBOLS),
  )

  const spec = normalizePackageSpecifier(request.name, request.subpath, {
    defaultScope: options.defaultScope,
  })
  if (!spec.valid) {
    return {
      packageName: spec.packageName,
      importPath: spec.importPath,
      subpath: spec.subpath,
      source: 'missing',
      availableSubpaths: [],
      allExports: [],
      wiring: request.wiring,
      symbols: [],
      referencedTypes: [],
      diagnostics: [
        {
          code: 'invalid_specifier',
          message: spec.error ?? `Invalid package specifier "${request.name}".`,
          target: request.name,
        },
      ],
      omittedExports: [],
      unresolvedTypes: [],
      incomplete: false,
    }
  }

  const activeInstall = options.isInstallActive
    ? options.isInstallActive(fromDir)
    : detectActiveProjectInstall(fromDir, io, { ignoreSelf: options.ignoreSelfLock ?? true })

  const configuredOverlayDir =
    options.overlayDir !== undefined
      ? options.overlayDir
      : getConfiguredLocalOverlayDir(process.env)

  let realPkgRoot: string | null = null
  let resolvedSource: PackageContractSource = options.resolvedSourceOverride ?? 'installed'
  if (options.packageDir) {
    try {
      realPkgRoot = io.realpathSync(options.packageDir)
    } catch (_error) {
      realPkgRoot = null
    }
  } else {
    // Strict priority: 1. Installed package matching the active project -> 2. Verified local overlay.
    realPkgRoot = resolveInstalledPackageRoot(spec.packageName, fromDir, io)
    if (realPkgRoot) {
      resolvedSource = 'installed'
    } else if (configuredOverlayDir) {
      realPkgRoot = resolveVerifiedLocalOverlayRoot(spec.packageName, configuredOverlayDir, io)
      if (realPkgRoot) {
        resolvedSource = 'local-overlay'
      }
    }
  }

  const underActiveInstall = Boolean(
    resolvedSource === 'installed' &&
    activeInstall?.active &&
    (!realPkgRoot || isPathInsideDir(realPkgRoot, activeInstall.projectRoot)),
  )

  if (!realPkgRoot) {
    const diagnostics: ContractDiagnostic[] = [
      {
        code: 'missing_package',
        message: `${spec.packageName} is not installed near ${fromDir}.`,
        target: spec.packageName,
      },
    ]
    if (underActiveInstall && activeInstall) {
      diagnostics.push({
        code: 'scan_incomplete',
        message: `Project installation is still in progress in ${activeInstall.projectRoot}; retry once installation completes.`,
      })
    }
    const earlyExample =
      request.example &&
      isExampleCompatibleWithTarget(request.example, {
        packageName: spec.packageName,
        importPath: spec.importPath,
        subpath: spec.subpath,
        allExports: [],
        implementsTarget: request.wiring?.implements,
      })
        ? {
            ...request.example,
            importPath: request.example.importPath ?? spec.importPath,
            code: stripCommentEmDashes(request.example.code),
          }
        : undefined
    return {
      packageName: spec.packageName,
      importPath: spec.importPath,
      subpath: spec.subpath,
      source: 'missing',
      availableSubpaths: [],
      allExports: [],
      wiring: request.wiring,
      ...(earlyExample ? { example: earlyExample } : {}),
      symbols: [],
      referencedTypes: [],
      diagnostics,
      omittedExports: [],
      unresolvedTypes: [],
      incomplete: underActiveInstall,
    }
  }

  const pkgJson = readConfinedPackageJson(realPkgRoot, io)
  const version = typeof pkgJson?.version === 'string' ? pkgJson.version : undefined
  const installedName = typeof pkgJson?.name === 'string' ? pkgJson.name : spec.packageName

  if (!pkgJson) {
    const earlyExample =
      request.example &&
      isExampleCompatibleWithTarget(request.example, {
        packageName: spec.packageName,
        importPath: spec.importPath,
        subpath: spec.subpath,
        version,
        allExports: [],
        implementsTarget: request.wiring?.implements,
      })
        ? {
            ...request.example,
            importPath: request.example.importPath ?? spec.importPath,
            code: stripCommentEmDashes(request.example.code),
          }
        : undefined
    return {
      packageName: spec.packageName,
      importPath: spec.importPath,
      subpath: spec.subpath,
      version,
      source: resolvedSource,
      packageRoot: realPkgRoot,
      availableSubpaths: [],
      allExports: [],
      wiring: request.wiring,
      ...(earlyExample ? { example: earlyExample } : {}),
      symbols: [],
      referencedTypes: [],
      diagnostics: [
        {
          code: 'no_declarations',
          message: `${spec.packageName} has no readable package.json at its ${resolvedSource === 'local-overlay' ? 'local overlay' : 'installed'} location.`,
          target: spec.packageName,
        },
        ...(underActiveInstall && activeInstall
          ? [
              {
                code: 'scan_incomplete' as const,
                message: `Project installation is still in progress in ${activeInstall.projectRoot}; package files may still be unpacking.`,
              },
            ]
          : []),
      ],
      omittedExports: [],
      unresolvedTypes: [],
      incomplete: true,
    }
  }

  const entryRes = resolveSubpathDeclarationEntry(
    realPkgRoot,
    pkgJson,
    spec.subpath,
    conditions,
    io,
  )
  const installedReadme = readConfinedPackageReadme(realPkgRoot, io)
  const overlayDigest =
    resolvedSource === 'local-overlay'
      ? computeOverlayArtifactDigest(
          realPkgRoot,
          pkgJson,
          spec.subpath,
          conditions,
          entryRes.entryFile,
          installedReadme,
          io,
        )
      : undefined
  if (entryRes.status !== 'found' || !entryRes.entryFile) {
    const diag: ContractDiagnostic =
      entryRes.status === 'missing_subpath'
        ? {
            code: 'missing_subpath',
            message: `Subpath "${spec.subpath}" is not exported by ${installedName}${version ? `@${version}` : ''}.`,
            target: spec.subpath,
            suggestions: entryRes.availableSubpaths,
          }
        : entryRes.status === 'escaped'
          ? {
              code: 'scan_incomplete',
              message: `Declaration entry for ${spec.importPath} points outside the package root and was blocked.`,
              target: spec.subpath,
            }
          : {
              code: 'no_declarations',
              message: `${spec.importPath}${version ? `@${version}` : ''} ships no TypeScript declaration entry (.d.ts).`,
              target: spec.subpath,
            }
    const extraDiags: ContractDiagnostic[] =
      underActiveInstall && activeInstall && entryRes.status !== 'escaped'
        ? [
            {
              code: 'scan_incomplete',
              message: `Project installation is still in progress in ${activeInstall.projectRoot}; declarations may still be unpacking.`,
            },
          ]
        : []
    return {
      packageName: spec.packageName,
      importPath: spec.importPath,
      subpath: spec.subpath,
      version,
      source: resolvedSource,
      packageRoot: realPkgRoot,
      availableSubpaths: entryRes.availableSubpaths,
      allExports: [],
      wiring: request.wiring,
      example: request.example,
      symbols: [],
      referencedTypes: [],
      diagnostics: [diag, ...extraDiags],
      omittedExports: [],
      unresolvedTypes: [],
      incomplete: entryRes.status === 'escaped' || underActiveInstall,
      ...(overlayDigest ? { overlayDigest, contentDigest: overlayDigest } : {}),
    }
  }

  const ts = loadTypeScript()
  const loaded = loadConfinedProgram(
    ts,
    realPkgRoot,
    installedName,
    version,
    entryRes.entryFile,
    spec.subpath,
    conditions,
    fromDir,
    io,
    !underActiveInstall,
    configuredOverlayDir,
    resolvedSource,
  )

  const contentDigest = overlayDigest
    ? `${loaded.contentHash}:${overlayDigest}`
    : loaded.contentHash
  // Scope contract cache strictly by (packageName, version, resolvedSubpath, source, selectors, contentDigest).
  const scopeKey = buildDocScopeKey({
    packageName: spec.packageName,
    version,
    resolvedSubpath: spec.subpath,
    source: resolvedSource,
    selectors: {
      symbols: request.symbols,
      members: request.members,
    },
    contentDigest,
  })
  const requestFingerprint = JSON.stringify({
    prioritySymbols: request.prioritySymbols ?? null,
    maxAutoSymbols,
    maxDepth,
    maxReferencedTypes,
    wiring: request.wiring ?? null,
    example: request.example ?? null,
    readmeHash: installedReadme?.sha256 ?? null,
  })
  const fullCacheKey = `${scopeKey}\0${requestFingerprint}`
  if (!underActiveInstall) {
    const cachedContract = contractCache.get(fullCacheKey)
    if (cachedContract) {
      contractCache.delete(fullCacheKey)
      contractCache.set(fullCacheKey, cachedContract)
      return cachedContract
    }
  }

  const { program, entryFile, packageRoots } = loaded
  const checker = program.getTypeChecker()
  const diagnostics: ContractDiagnostic[] = []
  let incomplete = loaded.scanIncomplete
  if (typeof pkgJson.name === 'string' && pkgJson.name !== spec.packageName) {
    diagnostics.push({
      code: 'declaration_mismatch',
      target: spec.packageName,
      message: `Installed package.json declares "${pkgJson.name}" instead of requested "${spec.packageName}".`,
    })
  }
  if (entryRes.mismatchNote) {
    diagnostics.push({
      code: 'declaration_mismatch',
      target: spec.subpath,
      message: entryRes.mismatchNote,
    })
  }
  for (const note of loaded.scanNotes) {
    diagnostics.push({ code: 'scan_incomplete', message: note })
  }

  const moduleSym = checker.getSymbolAtLocation(entryFile)
  const rawExports = moduleSym ? checker.getExportsOfModule(moduleSym) : []
  const exportMap = new Map<string, tsTypes.Symbol>()
  for (const expSym of rawExports) {
    const name = expSym.getName()
    if (!name || name === '__export') continue
    exportMap.set(name, expSym)
  }

  // Detect unresolved `export * from '...'` statements (same incomplete-scan safeguard as scanner.ts).
  const visitedExportFiles = new Set<tsTypes.SourceFile>()
  const pendingExportFiles: tsTypes.SourceFile[] = [entryFile]
  while (pendingExportFiles.length > 0) {
    const sf = pendingExportFiles.pop()!
    if (visitedExportFiles.has(sf)) continue
    visitedExportFiles.add(sf)
    for (const stmt of sf.statements) {
      if (
        !ts.isExportDeclaration(stmt) ||
        stmt.exportClause ||
        !stmt.moduleSpecifier ||
        !ts.isStringLiteral(stmt.moduleSpecifier)
      ) {
        continue
      }
      const modSpec = stmt.moduleSpecifier.text
      const targetModSym = checker.getSymbolAtLocation(stmt.moduleSpecifier)
      const targetDecl = targetModSym?.valueDeclaration ?? targetModSym?.declarations?.[0]
      if (targetDecl && ts.isSourceFile(targetDecl)) {
        pendingExportFiles.push(targetDecl)
      } else {
        incomplete = true
        diagnostics.push({
          code: 'unresolved_type',
          target: modSpec,
          message: `Re-export target "${modSpec}" could not be resolved; some exports may be missing.`,
        })
      }
    }
  }

  const allExports = [...exportMap.keys()].filter((n) => n !== 'default')
  const requestedSymbols = request.symbols?.length
    ? [...new Set(request.symbols.map((s) => s.trim()).filter(Boolean))]
    : undefined
  const requestedMembers = request.members?.length
    ? [...new Set(request.members.map((m) => m.trim()).filter(Boolean))]
    : undefined

  // Build verified priority signals from explicit caller hints + installed Quick Start / @example imports.
  const prioritySignals = new Map<string, ExportPrioritySignal>()
  const tierRank: Record<ExportPrioritySignal['tier'], number> = {
    caller: 4,
    installed_invoked: 3,
    installed_value: 2,
    installed_type: 1,
  }
  const registerPriority = (
    name: string,
    tier: ExportPrioritySignal['tier'],
    order: number,
  ): void => {
    if (!exportMap.has(name)) return
    const prev = prioritySignals.get(name)
    if (
      !prev ||
      tierRank[tier] > tierRank[prev.tier] ||
      (tier === prev.tier && order < prev.order)
    ) {
      prioritySignals.set(name, { tier, order })
    }
  }
  const callerPriorities = request.prioritySymbols ?? []
  for (let i = 0; i < callerPriorities.length; i++) {
    registerPriority(callerPriorities[i]!, 'caller', i)
  }
  const installedQs = extractInstalledQuickStartPriority(
    entryFile.getFullText(),
    installedReadme?.text ?? null,
    spec.importPath,
    spec.subpath,
  )
  for (let i = 0; i < installedQs.invokedValues.length; i++) {
    registerPriority(installedQs.invokedValues[i]!, 'installed_invoked', i)
  }
  for (let i = 0; i < installedQs.otherValues.length; i++) {
    registerPriority(installedQs.otherValues[i]!, 'installed_value', i)
  }
  for (let i = 0; i < installedQs.types.length; i++) {
    registerPriority(installedQs.types[i]!, 'installed_type', i)
  }

  let chosenNames: string[]
  const crossSubpathSymbols = new Map<string, ContractSymbol>()
  const crossSubpathRefs: ContractReferencedType[] = []
  const crossSubpathUnresolved = new Set<string>()
  const crossSubpathDiagnostics: ContractDiagnostic[] = []

  if (requestedSymbols) {
    chosenNames = []
    const missingFromPrimary: string[] = []
    for (const reqName of requestedSymbols) {
      if (exportMap.has(reqName)) {
        chosenNames.push(reqName)
      } else {
        missingFromPrimary.push(reqName)
      }
    }

    let remainingMissing = missingFromPrimary
    const crossSubpathExports = new Map<string, string>()
    if (
      allowCrossSubpathFallback &&
      remainingMissing.length > 0 &&
      entryRes.availableSubpaths.length > 1
    ) {
      const candidateSubpaths = orderFallbackSubpaths(entryRes.availableSubpaths, spec.subpath)
      for (const candSub of candidateSubpaths) {
        if (remainingMissing.length === 0) break
        const subEntry = resolveSubpathDeclarationEntry(
          realPkgRoot,
          pkgJson,
          candSub,
          conditions,
          io,
        )
        if (subEntry.status !== 'found' || !subEntry.entryFile) continue
        const subContract = resolvePackageContractInternal(
          {
            name: spec.packageName,
            subpath: candSub,
            symbols: remainingMissing,
            ...(requestedMembers ? { members: requestedMembers } : {}),
            maxDepth,
            maxReferencedTypes,
            conditions,
          },
          {
            ...options,
            packageDir: realPkgRoot,
            resolvedSourceOverride: resolvedSource,
          },
          false,
        )
        // Record every public export discovered on scanned subpaths so missing-symbol
        // suggestions surface near matches from other subpaths (e.g. `CreateArticleRouterOptions`
        // from `@molecule/api-resource-article/express` when asking for `ArticleRouterOptions`).
        for (const subExp of subContract.allExports) {
          if (!exportMap.has(subExp) && !crossSubpathExports.has(subExp)) {
            crossSubpathExports.set(subExp, subContract.importPath)
          }
        }
        if (subContract.symbols.length === 0) continue
        const resolvedHere = new Set<string>()
        for (const subSym of subContract.symbols) {
          crossSubpathSymbols.set(subSym.name, subSym)
          resolvedHere.add(subSym.name)
        }
        for (const ref of subContract.referencedTypes) {
          crossSubpathRefs.push(ref)
        }
        for (const u of subContract.unresolvedTypes) {
          crossSubpathUnresolved.add(u)
        }
        for (const diag of subContract.diagnostics) {
          if (diag.code !== 'missing_symbol') {
            crossSubpathDiagnostics.push(diag)
          }
        }
        remainingMissing = remainingMissing.filter((name) => !resolvedHere.has(name))
      }
    }

    const suggestionCandidates =
      crossSubpathExports.size > 0 ? [...allExports, ...crossSubpathExports.keys()] : allExports

    for (const reqName of remainingMissing) {
      const closest = findClosestSymbols(reqName, suggestionCandidates, 3).map((candidate) => {
        const subImportPath = crossSubpathExports.get(candidate)
        return subImportPath ? `${candidate} (${subImportPath})` : candidate
      })
      diagnostics.push({
        code: 'missing_symbol',
        target: reqName,
        message: `Export "${reqName}" was not found in ${spec.importPath}.`,
        suggestions: closest,
      })
    }
  } else {
    // Auto-select the highest-value public callables/components/hooks first.
    const scored = allExports.map((name) => {
      const sym = exportMap.get(name)!
      const target = resolveAliasSafe(ts, checker, sym)
      return {
        name,
        score: scoreAutoExport(
          ts,
          checker,
          name,
          target,
          entryFile,
          realPkgRoot,
          spec.packageName,
          prioritySignals,
        ),
      }
    })
    scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    const nonPlumbing = scored.filter((item) => !FRAMEWORK_PLUMBING_TYPE_NAMES.has(item.name))
    const autoPool = nonPlumbing.length > 0 ? nonPlumbing : scored
    chosenNames = autoPool.slice(0, maxAutoSymbols).map((item) => item.name)
  }

  const chosenSet = new Set(chosenNames)
  const omittedExports = allExports.filter((n) => !chosenSet.has(n))

  // Track BFS queue of referenced types & already-visited symbols.
  // Defer framework plumbing types to a lower-priority queue so they never steal domain slots.
  // Distinguish required/return edges (`expandChildren: true`) from optional parameter/hook edges
  // (`expandChildren: false`) so optional hook graphs stay compact by type identity unless requested.
  const rootTargets = new Set<tsTypes.Symbol>()
  const visitedRefSymbols = new Map<tsTypes.Symbol, { depth: number; expandChildren: boolean }>()
  const refQueue: Array<{ symbol: tsTypes.Symbol; depth: number; expandChildren: boolean }> = []
  const plumbingRefQueue: Array<{
    symbol: tsTypes.Symbol
    depth: number
    expandChildren: boolean
  }> = []
  const unresolvedTypes = new Set<string>(crossSubpathUnresolved)
  const depthStoppedTypes = new Set<string>()
  const expandedChildSymbols = new Set<tsTypes.Symbol>()

  const isOptionalParameterSymbol = (param: tsTypes.Symbol): boolean => {
    if ((param.flags & ts.SymbolFlags.Optional) !== 0) return true
    const decl = param.valueDeclaration ?? param.declarations?.[0]
    return Boolean(decl && ts.isParameter(decl) && (decl.questionToken || decl.initializer))
  }

  const isCallbackOrHooksType = (type: tsTypes.Type): boolean => {
    const arms = (type.isUnion() ? type.types : [type]).filter(
      (t) => (t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Void)) === 0,
    )
    if (arms.length === 0) return false
    if (arms.some((arm) => arm.getCallSignatures().length > 0)) return true
    for (const arm of arms) {
      const armProps = checker.getPropertiesOfType(arm)
      if (armProps.length >= 2) {
        let fnCount = 0
        for (const p of armProps.slice(0, 20)) {
          const pt = checker.getTypeOfSymbolAtLocation(p, entryFile)
          if (propHasCallbackType(ts, pt)) fnCount++
        }
        if (fnCount / Math.min(armProps.length, 20) >= 0.6) return true
      }
    }
    return false
  }

  const isCompactTypeAliasSymbol = (sym: tsTypes.Symbol): boolean => {
    const decl = sym.declarations?.find((d): d is tsTypes.TypeAliasDeclaration =>
      ts.isTypeAliasDeclaration(d),
    )
    if (!decl) return false
    if (ts.isTypeLiteralNode(decl.type) && decl.type.members.length > 4) return false
    const raw = decl.getText()
    return raw.length > 0 && raw.length <= 240
  }

  const enqueueRef = (sym: tsTypes.Symbol, depth: number, expandChildren = true): string | null => {
    const resolved = resolveAliasSafe(ts, checker, sym)
    if (rootTargets.has(resolved)) return null
    if (isSkippedLibrarySymbol(ts, resolved, packageRoots, realPkgRoot)) return null
    const name = resolved.getName()
    const existing = visitedRefSymbols.get(resolved)
    if (existing) {
      // Required edge arriving after an optional edge upgrades expansion so required info is never lost.
      if (expandChildren && !existing.expandChildren && depth <= maxDepth) {
        existing.expandChildren = true
        existing.depth = Math.min(existing.depth, depth)
        if (!expandedChildSymbols.has(resolved) && !FRAMEWORK_PLUMBING_TYPE_NAMES.has(name)) {
          refQueue.push({ symbol: resolved, depth: existing.depth, expandChildren: true })
        }
      }
      return name
    }
    if (depth > maxDepth) {
      if (expandChildren) depthStoppedTypes.add(name)
      return null
    }
    visitedRefSymbols.set(resolved, { depth, expandChildren })
    if (FRAMEWORK_PLUMBING_TYPE_NAMES.has(name)) {
      plumbingRefQueue.push({ symbol: resolved, depth, expandChildren: false })
    } else if (isCompactTypeAliasSymbol(resolved)) {
      // Place compact direct type aliases (such as `type ListQuerySource<T> = T;`) ahead of
      // heavier object interfaces at the same depth so `maxReferencedTypes` never starves them.
      const insertAt = refQueue.findIndex(
        (item) =>
          item.depth > depth || (item.depth === depth && !isCompactTypeAliasSymbol(item.symbol)),
      )
      if (insertAt === -1) {
        refQueue.push({ symbol: resolved, depth, expandChildren })
      } else {
        refQueue.splice(insertAt, 0, { symbol: resolved, depth, expandChildren })
      }
    } else {
      refQueue.push({ symbol: resolved, depth, expandChildren })
    }
    return name
  }

  for (const name of chosenNames) {
    const sym = exportMap.get(name)!
    rootTargets.add(resolveAliasSafe(ts, checker, sym))
  }

  const symbols: ContractSymbol[] = []
  const memberDedupKeysBySymbol = new Map<ContractSymbol, ReadonlyArray<string | null>>()

  for (const exportName of chosenNames) {
    const rawSym = exportMap.get(exportName)!
    const target = resolveAliasSafe(ts, checker, rawSym)
    const { declarations, kind, typeOnly } = printSymbolDeclarations(
      ts,
      checker,
      exportName,
      target,
      entryFile,
    )

    const primaryDecl = target.declarations?.[0]
    const ownerPkg = primaryDecl
      ? ownerPackageOfFile(primaryDecl.getSourceFile().fileName, packageRoots)
      : undefined
    const definedInPackage = ownerPkg && ownerPkg.root !== realPkgRoot ? ownerPkg.name : undefined
    const notes = extractConciseNotes(ts, checker, target)
    if (notes.length === 0 && rawSym !== target) {
      notes.push(...extractConciseNotes(ts, checker, rawSym))
    }

    const symEntry: ContractSymbol = {
      name: exportName,
      kind,
      importPath: spec.importPath,
      ...(typeOnly ? { typeOnly: true } : {}),
      declarations,
      ...(notes.length > 0 ? { notes } : {}),
      ...(definedInPackage ? { definedInPackage } : {}),
      ...(requestedSymbols ? { requested: true } : {}),
    }

    // Collect referenced types & inspect callable/component/mapped shapes.
    const symType = typeOnly
      ? checker.getDeclaredTypeOfSymbol(target)
      : checker.getTypeOfSymbolAtLocation(target, entryFile)

    const discoveredRefs: tsTypes.Symbol[] = []
    const optionalOnlyRefs: tsTypes.Symbol[] = []
    const seenTypes = new Set<tsTypes.Type>()
    const seenOptionalTypes = new Set<tsTypes.Type>()

    // 1. Component props expansion (resolves `WithNodes<Core.FormProps, 'children'>`, `#kit`, etc.)
    //    and auto-exposes the associated `*Props` declaration when derived from the declaration or exports.
    if (kind === 'component') {
      const propsType = extractComponentPropsType(ts, checker, symType, entryFile)
      if (propsType) {
        if (requestedMembers) {
          const { selected, dedupKeys, missing, allPropNames } = resolveRequestedMembersAcrossTypes(
            ts,
            checker,
            [propsType],
            requestedMembers,
            entryFile,
            packageRoots,
            discoveredRefs,
            seenTypes,
          )
          if (selected.length > 0) {
            symEntry.selectedMembers = selected
            memberDedupKeysBySymbol.set(symEntry, dedupKeys)
          }
          if (missing.length > 0) {
            symEntry.missingMembers = missing
            for (const m of missing) {
              diagnostics.push({
                code: 'missing_member',
                target: `${exportName}.${m}`,
                message: `Prop "${m}" was not found on ${exportName}.`,
                suggestions: findClosestSymbols(m, allPropNames, 3),
              })
            }
          }
        } else {
          // Auto-collect the named props type (e.g. `ButtonProps`, `ModalProps`) directly from
          // the component declaration or matching `${exportName}Props` export before nested prop types.
          const propsTypeRefs: tsTypes.Symbol[] = []
          const addNamedPropsSym = (candidate: tsTypes.Symbol | undefined): void => {
            if (!candidate) return
            const resolved = resolveAliasSafe(ts, checker, candidate)
            const name = resolved.getName()
            if (
              !name ||
              name === '__type' ||
              name === '__object' ||
              isSkippedLibrarySymbol(ts, resolved, packageRoots, realPkgRoot)
            ) {
              return
            }
            if (!propsTypeRefs.includes(resolved)) propsTypeRefs.push(resolved)
          }
          if (propsType.aliasSymbol) addNamedPropsSym(propsType.aliasSymbol)
          if (propsType.symbol) addNamedPropsSym(propsType.symbol)
          if (propsType.isIntersection()) {
            for (const arm of propsType.types) {
              if (arm.aliasSymbol) addNamedPropsSym(arm.aliasSymbol)
              if (arm.symbol) addNamedPropsSym(arm.symbol)
            }
          }
          if (target.declarations) {
            const astPropsRefs: tsTypes.Symbol[] = []
            collectAstTypeRefsAndUnresolved(
              ts,
              checker,
              target.declarations,
              packageRoots,
              astPropsRefs,
              unresolvedTypes,
            )
            for (const refSym of astPropsRefs) {
              if (/Props$/.test(refSym.getName()) || propsTypeRefs.length === 0) {
                addNamedPropsSym(refSym)
              }
            }
          }
          const siblingPropsSym = exportMap.get(`${exportName}Props`)
          if (siblingPropsSym) addNamedPropsSym(siblingPropsSym)

          const props = checker.getPropertiesOfType(propsType)
          if (props.length > 0) {
            const formatted = formatObjectMembersDeclaration(ts, checker, null, props, entryFile, {
              filterDomBoilerplate: true,
              compactComponentProps: true,
              maxMembers: 11,
              maxChars: 360,
            })
            symEntry.expanded = {
              label: 'Resolved props',
              declaration: formatted.declaration,
              ...(formatted.omittedMemberCount > 0
                ? {
                    omittedMembers: formatted.omittedMembers,
                    omittedMemberCount: formatted.omittedMemberCount,
                  }
                : {}),
              ...(formatted.omittedOwnMembers.length > 0
                ? { omittedOwnMembers: formatted.omittedOwnMembers }
                : {}),
              ...(formatted.omittedInheritedDomCount > 0
                ? { omittedInheritedDomCount: formatted.omittedInheritedDomCount }
                : {}),
              ...(formatted.summarizedInheritedDom ? { summarizedInheritedDom: true } : {}),
            }
            for (const prop of formatted.keptProps) {
              const pType = checker.getTypeOfSymbolAtLocation(prop, entryFile)
              collectTypeReferences(
                ts,
                checker,
                pType,
                entryFile,
                packageRoots,
                discoveredRefs,
                seenTypes,
              )
            }
            // Keep the named `*Props` interface/alias available at depth 1 without expanding
            // its inherited HTML/wrapper subtree (own props are already projected above).
            for (const refSym of propsTypeRefs) optionalOnlyRefs.push(refSym)
          } else {
            for (const refSym of propsTypeRefs) discoveredRefs.push(refSym)
          }
        }
      }
    } else if (kind === 'function' || kind === 'hook') {
      // 2. Callables & hooks: follow ALL overload parameters & return types, plus `members` filter.
      //    For hooks, prioritize usable return types ahead of parameters and expand non-inline
      //    anonymous/intersection/mapped return shapes directly from the declaration checker.
      const callSigs = symType.getCallSignatures()
      const memberTargetTypes: tsTypes.Type[] = []
      const paramRefs: tsTypes.Symbol[] = []
      const returnRefs: tsTypes.Symbol[] = []
      const seenReturnTypes = new Set<tsTypes.Type>()

      for (const sig of callSigs) {
        const hasRequiredParam = sig.parameters.some((p) => !isOptionalParameterSymbol(p))
        for (const param of sig.parameters) {
          const pType = checker.getTypeOfSymbolAtLocation(param, entryFile)
          const isOptParam = isOptionalParameterSymbol(param)
          if (isOptParam && hasRequiredParam) {
            collectTypeReferences(
              ts,
              checker,
              pType,
              entryFile,
              packageRoots,
              optionalOnlyRefs,
              seenOptionalTypes,
            )
          } else {
            collectTypeReferences(ts, checker, pType, entryFile, packageRoots, paramRefs, seenTypes)
          }
        }
        const retType = unwrapPromiseType(checker, sig.getReturnType())
        memberTargetTypes.push(retType)
        if (!requestedMembers) {
          collectTypeReferences(
            ts,
            checker,
            retType,
            entryFile,
            packageRoots,
            returnRefs,
            seenReturnTypes,
          )
        }
      }

      if (kind === 'hook') {
        discoveredRefs.push(...returnRefs, ...paramRefs)
      } else {
        discoveredRefs.push(...paramRefs, ...returnRefs)
      }

      if (requestedMembers && memberTargetTypes.length > 0) {
        const { selected, dedupKeys, missing, allPropNames } = resolveRequestedMembersAcrossTypes(
          ts,
          checker,
          memberTargetTypes,
          requestedMembers,
          entryFile,
          packageRoots,
          discoveredRefs,
          seenTypes,
        )
        if (selected.length > 0) {
          symEntry.selectedMembers = selected
          memberDedupKeysBySymbol.set(symEntry, dedupKeys)
        }
        if (missing.length > 0) {
          symEntry.missingMembers = missing
          for (const m of missing) {
            diagnostics.push({
              code: 'missing_member',
              target: `${exportName}.${m}`,
              message: `Member "${m}" was not found on ${exportName}() return type.`,
              suggestions: findClosestSymbols(m, allPropNames, 3),
            })
          }
        }
      } else {
        if (kind === 'hook' && memberTargetTypes.length > 0) {
          const primaryRet = memberTargetTypes[0]!
          const retProps = checker.getPropertiesOfType(primaryRet)
          const hasNamedReturnRef = returnRefs.some((refSym) => {
            const resolved = resolveAliasSafe(ts, checker, refSym)
            const name = resolved.getName()
            return (
              Boolean(name) &&
              name !== '__type' &&
              name !== '__object' &&
              !isSkippedLibrarySymbol(ts, resolved, packageRoots, realPkgRoot)
            )
          })
          const isExpandableReturn =
            primaryRet.isIntersection() ||
            Boolean(
              primaryRet.aliasSymbol &&
              isExpandableTypeAlias(ts, resolveAliasSafe(ts, checker, primaryRet.aliasSymbol)),
            ) ||
            !hasNamedReturnRef
          const declAlreadyInlinesObjectReturn = /\):\s*(?:Promise<)?\s*\{/.test(
            declarations.join('\n'),
          )
          if (retProps.length > 0 && isExpandableReturn && !declAlreadyInlinesObjectReturn) {
            const formatted = formatObjectMembersDeclaration(
              ts,
              checker,
              null,
              retProps,
              entryFile,
              {
                filterDomBoilerplate: false,
                maxMembers: 16,
                maxChars: 520,
              },
            )
            symEntry.expanded = {
              label: 'Resolved return type',
              declaration: formatted.declaration,
              ...(formatted.omittedMemberCount > 0
                ? {
                    omittedMembers: formatted.omittedMembers,
                    omittedMemberCount: formatted.omittedMemberCount,
                  }
                : {}),
            }
            for (const prop of formatted.keptProps) {
              const pType = checker.getTypeOfSymbolAtLocation(prop, entryFile)
              collectTypeReferences(
                ts,
                checker,
                pType,
                entryFile,
                packageRoots,
                discoveredRefs,
                seenTypes,
              )
            }
          }
        }
        if (target.declarations) {
          const astRefs: tsTypes.Symbol[] = []
          collectAstTypeRefsAndUnresolved(
            ts,
            checker,
            target.declarations,
            packageRoots,
            astRefs,
            unresolvedTypes,
          )
          const optOnlySet = new Set(optionalOnlyRefs.map((s) => resolveAliasSafe(ts, checker, s)))
          const reqSet = new Set(discoveredRefs.map((s) => resolveAliasSafe(ts, checker, s)))
          for (const refSym of astRefs) {
            const resolved = resolveAliasSafe(ts, checker, refSym)
            if (optOnlySet.has(resolved) && !reqSet.has(resolved)) continue
            discoveredRefs.push(refSym)
          }
        }
      }
    } else if (kind === 'type' || kind === 'interface' || kind === 'class' || kind === 'const') {
      // 3. Mapped/utility type aliases, interfaces with inheritance, classes, typed consts, and unions.
      const props = checker.getPropertiesOfType(symType)
      const memberArms = collectFlatMemberArms(ts, [symType])
      const hasAnyArmProps =
        props.length > 0 || memberArms.some((arm) => checker.getPropertiesOfType(arm).length > 0)
      if (requestedMembers && hasAnyArmProps) {
        const { selected, dedupKeys, missing, allPropNames } = resolveRequestedMembersAcrossTypes(
          ts,
          checker,
          [symType],
          requestedMembers,
          entryFile,
          packageRoots,
          discoveredRefs,
          seenTypes,
        )
        if (selected.length > 0) {
          symEntry.selectedMembers = selected
          memberDedupKeysBySymbol.set(symEntry, dedupKeys)
        }
        if (missing.length > 0) {
          symEntry.missingMembers = missing
          for (const m of missing) {
            diagnostics.push({
              code: 'missing_member',
              target: `${exportName}.${m}`,
              message: `Member "${m}" was not found on ${exportName}.`,
              suggestions: findClosestSymbols(m, allPropNames, 3),
            })
          }
        }
      } else {
        // Expand Zod schema constants cleanly into their inferred shape without walking Zod internals.
        if (kind === 'const' && isZodSchemaDeclaration(ts, target, symType)) {
          const schemaShape = extractZodSchemaShape(ts, checker, target, symType, entryFile)
          if (schemaShape) {
            symEntry.expanded = {
              label: 'Schema shape',
              declaration: schemaShape,
            }
          }
        } else {
          // Expand mapped/utility type aliases (e.g. `WithNodes<Core.FormProps, 'children'>`, `Omit<...>`, `Partial<...>`)
          if (kind === 'type' && isExpandableTypeAlias(ts, target) && props.length > 0) {
            const formatted = formatObjectMembersDeclaration(ts, checker, null, props, entryFile, {
              filterDomBoilerplate: true,
            })
            symEntry.expanded = {
              label: 'Resolved shape',
              declaration: formatted.declaration,
              ...(formatted.omittedMemberCount > 0
                ? {
                    omittedMembers: formatted.omittedMembers,
                    omittedMemberCount: formatted.omittedMemberCount,
                  }
                : {}),
            }
            for (const prop of formatted.keptProps) {
              const pType = checker.getTypeOfSymbolAtLocation(prop, entryFile)
              collectTypeReferences(
                ts,
                checker,
                pType,
                entryFile,
                packageRoots,
                discoveredRefs,
                seenTypes,
              )
            }
          }
          // Resolve own member inventory (when large) and inherited public members grouped by ancestor interface.
          if (kind === 'interface') {
            const inheritance = resolveInterfaceInheritanceSummary(
              ts,
              checker,
              target,
              symType,
              entryFile,
              packageRoots,
              realPkgRoot,
            )
            if (inheritance.ownMemberIndex) symEntry.ownMemberIndex = inheritance.ownMemberIndex
            if (inheritance.inheritedGroups) symEntry.inheritedGroups = inheritance.inheritedGroups
          }
          // Follow base types (inheritance) and AST-referenced types.
          if ((symType.flags & ts.TypeFlags.Object) !== 0) {
            try {
              const baseTypes = checker.getBaseTypes(symType as tsTypes.InterfaceType)
              for (const base of baseTypes) {
                collectTypeReferences(
                  ts,
                  checker,
                  base,
                  entryFile,
                  packageRoots,
                  discoveredRefs,
                  seenTypes,
                )
              }
            } catch (_error) {
              // Non-interface object types have no base types.
            }
          }
          for (const prop of props.slice(0, 32)) {
            const pType = checker.getTypeOfSymbolAtLocation(prop, entryFile)
            collectTypeReferences(
              ts,
              checker,
              pType,
              entryFile,
              packageRoots,
              discoveredRefs,
              seenTypes,
            )
          }
          if (target.declarations) {
            collectAstTypeRefsAndUnresolved(
              ts,
              checker,
              target.declarations,
              packageRoots,
              discoveredRefs,
              unresolvedTypes,
            )
          }
        }
      }
    }

    const directRefNames: string[] = []
    for (const refSym of discoveredRefs) {
      const refName = enqueueRef(refSym, 1, true)
      if (refName && !directRefNames.includes(refName)) directRefNames.push(refName)
    }
    for (const refSym of optionalOnlyRefs) {
      const refName = enqueueRef(refSym, 1, false)
      if (refName && !directRefNames.includes(refName)) directRefNames.push(refName)
    }
    symEntry.directReferencedTypes = directRefNames
    symbols.push(symEntry)
  }

  // Merge any symbols auto-resolved from other declared export subpaths in requested order.
  const finalSymbols: ContractSymbol[] =
    requestedSymbols && crossSubpathSymbols.size > 0
      ? (() => {
          const primaryByName = new Map(symbols.map((s) => [s.name, s]))
          const ordered: ContractSymbol[] = []
          for (const reqName of requestedSymbols) {
            const sym = primaryByName.get(reqName) ?? crossSubpathSymbols.get(reqName)
            if (sym) ordered.push(sym)
          }
          return ordered
        })()
      : symbols

  // Deduplicate identical inherited selected members across requested symbols BEFORE budget allocation.
  deduplicateSharedSelectedMembers(finalSymbols, memberDedupKeysBySymbol)

  // BFS transitive type-following (depth 1 -> maxDepth, bounded by maxReferencedTypes).
  // Process all domain types before framework plumbing types so plumbing never steals domain slots.
  const referencedTypes: ContractReferencedType[] = []
  const emittedRefSymbols = new Set<tsTypes.Symbol>()
  const cappedTypes: string[] = []

  while (refQueue.length > 0 || plumbingRefQueue.length > 0) {
    const isPlumbing = refQueue.length === 0
    const next = isPlumbing ? plumbingRefQueue.shift()! : refQueue.shift()!
    const refSym = next.symbol
    const refName = refSym.getName()
    const decl = refSym.declarations?.[0]
    if (!decl) continue
    const alreadyEmitted = emittedRefSymbols.has(refSym)
    if (!alreadyEmitted) {
      if (referencedTypes.length >= maxReferencedTypes) {
        cappedTypes.push(refName)
        continue
      }
      emittedRefSymbols.add(refSym)
      const refOwner = ownerPackageOfFile(decl.getSourceFile().fileName, packageRoots)
      const refPackageName = refOwner?.name ?? spec.packageName

      const refType = checker.getDeclaredTypeOfSymbol(refSym)
      const props = checker.getPropertiesOfType(refType)
      const hasIndexedAccessInDecl = refSym.declarations?.some((d) =>
        /\[\s*['"][^'"]+['"]\s*\]/.test(d.getText()),
      )

      let printedDecl: string
      let omittedMembers: string[] | undefined
      let omittedMemberCount: number | undefined

      // If this referenced type is a large interface OR uses indexed access (e.g. `I18nProvider['formatDate']`)
      // OR is a mapped/utility alias, render its concrete checker-resolved members cleanly!
      const isIface = refSym.declarations?.some((d) => ts.isInterfaceDeclaration(d)) ?? false
      if (
        (isIface && (props.length > MAX_DECL_MEMBERS_FULL || hasIndexedAccessInDecl)) ||
        (isExpandableTypeAlias(ts, refSym) && props.length > 0)
      ) {
        const formatted = formatObjectMembersDeclaration(ts, checker, refName, props, entryFile, {
          filterDomBoilerplate: props.length > MAX_DECL_MEMBERS_FULL,
        })
        printedDecl = formatted.declaration
        if (formatted.omittedMemberCount > 0) {
          omittedMembers = formatted.omittedMembers
          omittedMemberCount = formatted.omittedMemberCount
        }
      } else {
        const rawPrinted = printSymbolDeclarations(ts, checker, refName, refSym, entryFile)
        printedDecl = rawPrinted.declarations.join('\n')
        const maxCharsForRef =
          props.length <= MAX_DECL_MEMBERS_FULL ? MAX_DECL_CHARS_WITH_DOCS : MAX_DECL_CHARS_FULL
        if (printedDecl.length > maxCharsForRef && props.length > 0) {
          const formatted = formatObjectMembersDeclaration(ts, checker, refName, props, entryFile, {
            filterDomBoilerplate: true,
          })
          printedDecl = formatted.declaration
          if (formatted.omittedMemberCount > 0) {
            omittedMembers = formatted.omittedMembers
            omittedMemberCount = formatted.omittedMemberCount
          }
        }
      }

      const refNote = extractConciseNotes(ts, checker, refSym)[0]
      referencedTypes.push({
        name: refName,
        packageName: refPackageName,
        declaration: printedDecl,
        depth: next.depth,
        ...(omittedMemberCount ? { omittedMembers, omittedMemberCount } : {}),
        ...(refNote ? { note: refNote } : {}),
      })
    }

    // Do not transitively expand children of deprioritized framework plumbing types or
    // optional-only parameter/config edges.
    if (isPlumbing || !next.expandChildren || expandedChildSymbols.has(refSym)) continue
    expandedChildSymbols.add(refSym)

    const refType = checker.getDeclaredTypeOfSymbol(refSym)
    const props = checker.getPropertiesOfType(refType)

    // Queue next-depth references (base types, required/discriminated properties, type alias targets).
    // Optional callback/hook graph properties (e.g. `hooks?: UserResourceHooks`) stay compact by type identity.
    const requiredChildRefs: tsTypes.Symbol[] = []
    const optionalChildRefs: tsTypes.Symbol[] = []
    const skippedHookChildRefs = new Set<tsTypes.Symbol>()
    const childSeen = new Set<tsTypes.Type>()
    const optionalChildSeen = new Set<tsTypes.Type>()

    if ((refType.flags & ts.TypeFlags.Object) !== 0) {
      try {
        for (const base of checker.getBaseTypes(refType as tsTypes.InterfaceType)) {
          collectTypeReferences(
            ts,
            checker,
            base,
            entryFile,
            packageRoots,
            requiredChildRefs,
            childSeen,
          )
        }
      } catch (_error) {
        // Not an interface/class with base types.
      }
    }
    if (props.length > 0) {
      for (const prop of props.slice(0, 28)) {
        const pType = checker.getTypeOfSymbolAtLocation(prop, entryFile)
        const isOpt = (prop.flags & ts.SymbolFlags.Optional) !== 0
        const propName = prop.getName()
        const isCallbackHookProp =
          /^(?:hooks?|callbacks?|handlers?|listeners?|on[A-Z]|before[A-Z]|after[A-Z])/.test(
            propName,
          ) || /(?:Options|Config|Params|Props|Input|Settings|Args)$/.test(refName)
        if (isOpt && isCallbackHookProp && isCallbackOrHooksType(pType)) {
          const skippedTmp: tsTypes.Symbol[] = []
          collectTypeReferences(
            ts,
            checker,
            pType,
            entryFile,
            packageRoots,
            skippedTmp,
            new Set<tsTypes.Type>(),
          )
          for (const s of skippedTmp) skippedHookChildRefs.add(resolveAliasSafe(ts, checker, s))
          continue
        }
        if (isOpt && !collectLiteralUnionInfo(ts, pType).isDiscriminatedUnion) {
          collectTypeReferences(
            ts,
            checker,
            pType,
            entryFile,
            packageRoots,
            optionalChildRefs,
            optionalChildSeen,
          )
        } else {
          collectTypeReferences(
            ts,
            checker,
            pType,
            entryFile,
            packageRoots,
            requiredChildRefs,
            childSeen,
          )
        }
      }
    } else {
      collectTypeReferences(
        ts,
        checker,
        refType,
        entryFile,
        packageRoots,
        requiredChildRefs,
        childSeen,
      )
    }
    if (refSym.declarations) {
      const astChildRefs: tsTypes.Symbol[] = []
      collectAstTypeRefsAndUnresolved(
        ts,
        checker,
        refSym.declarations,
        packageRoots,
        astChildRefs,
        unresolvedTypes,
      )
      const optChildSet = new Set(optionalChildRefs.map((s) => resolveAliasSafe(ts, checker, s)))
      const reqChildSet = new Set(requiredChildRefs.map((s) => resolveAliasSafe(ts, checker, s)))
      for (const child of astChildRefs) {
        const resolved = resolveAliasSafe(ts, checker, child)
        if (skippedHookChildRefs.has(resolved)) continue
        if (optChildSet.has(resolved) && !reqChildSet.has(resolved)) continue
        requiredChildRefs.push(child)
      }
    }
    for (const child of requiredChildRefs) enqueueRef(child, next.depth + 1, true)
    for (const child of optionalChildRefs) enqueueRef(child, next.depth + 1, false)
  }

  // Merge referenced types from cross-subpath auto-resolved symbols (domain first, deduplicated).
  if (crossSubpathRefs.length > 0) {
    const finalSymNames = new Set(finalSymbols.map((s) => s.name))
    const existingRefIdx = new Map<string, number>()
    for (let i = 0; i < referencedTypes.length; i++) {
      const r = referencedTypes[i]!
      existingRefIdx.set(`${r.packageName}\0${r.name}`, i)
    }
    const sortedSubRefs = [...crossSubpathRefs].sort((a, b) => {
      const pa = FRAMEWORK_PLUMBING_TYPE_NAMES.has(a.name) ? 1 : 0
      const pb = FRAMEWORK_PLUMBING_TYPE_NAMES.has(b.name) ? 1 : 0
      return pa - pb || a.depth - b.depth
    })
    for (const subRef of sortedSubRefs) {
      if (finalSymNames.has(subRef.name)) continue
      const key = `${subRef.packageName}\0${subRef.name}`
      const idx = existingRefIdx.get(key)
      if (idx !== undefined) {
        if (subRef.depth < referencedTypes[idx]!.depth) {
          referencedTypes[idx] = { ...referencedTypes[idx]!, depth: subRef.depth }
        }
        continue
      }
      if (referencedTypes.length >= maxReferencedTypes) {
        cappedTypes.push(subRef.name)
        continue
      }
      existingRefIdx.set(key, referencedTypes.length)
      referencedTypes.push(subRef)
    }
  }
  diagnostics.push(...crossSubpathDiagnostics)

  if (depthStoppedTypes.size > 0) {
    incomplete = true
    const names = [...depthStoppedTypes].slice(0, 8)
    diagnostics.push({
      code: 'depth_limit',
      target: names.join(', '),
      message: `Depth truncation (depth ${maxDepth}): stopped following nested types past depth ${maxDepth}: ${names.join(', ')}${depthStoppedTypes.size > names.length ? ', ...' : ''}.`,
      suggestions: names,
    })
  }
  if (cappedTypes.length > 0) {
    incomplete = true
    const names = cappedTypes.slice(0, 8)
    diagnostics.push({
      code: 'depth_limit',
      target: names.join(', '),
      message: `Depth truncation (type cap ${maxReferencedTypes}): stopped after ${maxReferencedTypes} referenced types; nested types not expanded: ${names.join(', ')}${cappedTypes.length > names.length ? ', ...' : ''}.`,
      suggestions: names,
    })
  }

  const resourceHttpSummary = extractResourceHttpSummary(
    spec.packageName,
    entryFile.getFullText(),
    installedReadme?.text ?? null,
    ts,
    checker,
    exportMap,
  )
  const behaviorNotes = extractInstalledBehaviorNotes(
    entryFile.getFullText(),
    installedReadme?.text ?? null,
    resourceHttpSummary,
  )
  const topics = extractInstalledReadmeTopics(installedReadme?.text ?? null)
  const exampleTargetSymbols =
    requestedSymbols && !requestedMembers?.length ? finalSymbols.map((s) => s.name) : undefined
  const installedExample = !requestedMembers?.length
    ? extractInstalledQuickStartExample(
        installedReadme?.text ?? null,
        spec.packageName,
        spec.importPath,
        spec.subpath,
        version,
        resolvedSource,
        allExports,
        entryFile.getFullText(),
        exampleTargetSymbols,
        request.wiring?.implements,
        finalSymbols.map((s) => s.importPath),
      )
    : undefined
  const validatedRequestExample =
    request.example &&
    !requestedMembers?.length &&
    isExampleCompatibleWithTarget(request.example, {
      packageName: spec.packageName,
      importPath: spec.importPath,
      subpath: spec.subpath,
      version,
      allExports,
      implementsTarget: request.wiring?.implements,
    })
      ? {
          ...request.example,
          importPath: request.example.importPath ?? spec.importPath,
          code: stripCommentEmDashes(request.example.code),
        }
      : undefined
  const resolvedExample =
    spec.subpath !== '.' || validatedRequestExample?.source === 'registry'
      ? (installedExample ?? validatedRequestExample)
      : (validatedRequestExample ?? installedExample)

  const wiringVerifyOptions: InstalledWiringVerificationOptions = {}
  if (request.wiring) {
    const installedExampleSnippets = extractInstalledExampleSnippets(
      entryFile.getFullText(),
      installedReadme?.text ?? null,
      spec.subpath,
    )
    if (installedExampleSnippets.length > 0) {
      wiringVerifyOptions.installedExampleCode = installedExampleSnippets.join('\n\n')
    }
    const moduleExportsCache = new Map<string, readonly string[] | undefined>()
    wiringVerifyOptions.resolveModuleExports = (specifier: string) => {
      if (moduleExportsCache.has(specifier)) return moduleExportsCache.get(specifier)
      const resolved = resolveInstalledModuleExportsForWiring(
        ts,
        specifier,
        realPkgRoot,
        fromDir,
        conditions,
        io,
      )
      moduleExportsCache.set(specifier, resolved)
      return resolved
    }
    wiringVerifyOptions.verifySnippetTypeCompatibility = (snippet: string) =>
      verifyWiringSnippetTypeCompatibility(
        ts,
        snippet,
        realPkgRoot,
        spec.packageName,
        entryRes.entryFile!,
        fromDir,
        conditions,
        io,
      )
  }
  const verifiedWiring = verifyWiringInfoAgainstInstalledExports(
    spec.packageName,
    request.wiring,
    allExports,
    wiringVerifyOptions,
  )

  const contract: PackageContract = {
    packageName: spec.packageName,
    importPath: spec.importPath,
    subpath: spec.subpath,
    version,
    source: resolvedSource,
    packageRoot: realPkgRoot,
    availableSubpaths: entryRes.availableSubpaths,
    allExports,
    ...(verifiedWiring ? { wiring: verifiedWiring } : {}),
    symbols: finalSymbols,
    referencedTypes,
    ...(behaviorNotes.length > 0 ? { behaviorNotes } : {}),
    ...(topics.length > 0 ? { topics } : {}),
    ...(resolvedExample ? { example: resolvedExample } : {}),
    diagnostics,
    omittedExports,
    unresolvedTypes: [...unresolvedTypes].sort(),
    incomplete,
    cacheKey: scopeKey,
    contentDigest,
    ...(overlayDigest ? { overlayDigest } : {}),
  }

  // Never cache incomplete, mid-install, cross-subpath-merged, or error-only contracts as authoritative.
  const canCacheContract =
    !underActiveInstall &&
    !incomplete &&
    crossSubpathSymbols.size === 0 &&
    !diagnostics.some(
      (d) =>
        d.code === 'no_declarations' ||
        d.code === 'scan_incomplete' ||
        d.code === 'missing_package',
    )
  if (canCacheContract) {
    lruSet(contractCache, fullCacheKey, contract, MAX_CONTRACT_CACHE_ENTRIES)
  }
  return contract
}

/**
 * Resolve an installed-version TypeScript contract with bounded waiting when the target
 * project has an active `mlcl` install or creation lock and declarations are not unpacked yet.
 *
 * Unrelated installed packages (outside the locked project) and already-complete packages
 * return immediately with zero waiting. Incomplete mid-install results are never cached.
 */
export async function resolvePackageContractAsync(
  request: PackageContractRequest,
  options: ResolvePackageContractAsyncOptions = {},
): Promise<PackageContract> {
  const io = options.fsImpl ?? fs
  const fromDir = options.fromDir ?? process.cwd()
  let contract = resolvePackageContract(request, options)

  const isComplete = (c: PackageContract): boolean =>
    (c.source === 'installed' || c.source === 'local-overlay') &&
    !c.incomplete &&
    !c.diagnostics.some(
      (d) =>
        d.code === 'no_declarations' ||
        d.code === 'scan_incomplete' ||
        d.code === 'missing_package',
    )

  if (isComplete(contract)) return contract

  const checkActive = (): ActiveProjectInstall | null =>
    options.isInstallActive
      ? options.isInstallActive(fromDir)
      : detectActiveProjectInstall(fromDir, io, { ignoreSelf: options.ignoreSelfLock ?? true })

  const active = checkActive()
  if (!active?.active) return contract

  // If the resolved package lives OUTSIDE the installing project (e.g. a hoisted/unrelated workspace),
  // return immediately without waiting on the locked project.
  if (contract.packageRoot && !isPathInsideDir(contract.packageRoot, active.projectRoot)) {
    return contract
  }

  const waitMs = Math.max(0, options.installWaitMs ?? DEFAULT_INSTALL_WAIT_MS)
  const pollMs = Math.max(10, options.installPollMs ?? DEFAULT_INSTALL_POLL_MS)
  const deadline = Date.now() + waitMs

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, Math.min(pollMs, Math.max(1, deadline - Date.now()))))
    const stillActive = checkActive()
    contract = resolvePackageContract(request, options)
    if (!stillActive?.active || isComplete(contract)) {
      return contract
    }
  }

  return resolvePackageContract(request, options)
}
