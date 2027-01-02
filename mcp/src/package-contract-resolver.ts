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

import { CLI_COMMAND } from '#cli-command'
import type * as tsTypes from 'typescript'

import {
  type BatchDeclarationLedger,
  buildDocScopeKey,
  CONTRACT_DEFAULT_MAX_AUTO_SYMBOLS,
  CONTRACT_DEFAULT_MAX_DEPTH,
  CONTRACT_DEFAULT_MAX_REFERENCED_TYPES,
  CONTRACT_HARD_MAX_DEPTH,
  CONTRACT_HARD_MAX_REFERENCED_TYPES,
  type ContractCompanionInfo,
  contractCompanionsDigest,
  type ContractDiagnostic,
  type ContractInheritedGroup,
  type ContractMemberSummary,
  type ContractMissingReplacement,
  type ContractReferencedType,
  type ContractSymbol,
  type ContractSymbolKind,
  DOC_ALLOWANCE_TYPES_VIEW,
  DOC_TRANSPORT_MAX_CHARS,
  extractImportSpecifiersFromCode,
  extractQuickStartImportSymbols,
  findClosestSymbols,
  FRAMEWORK_PLUMBING_TYPE_NAMES,
  isExampleCompatibleWithTarget,
  isLiteralUnionOrEnumDeclaration,
  type MissingSymbolCandidateInput,
  type MissingSymbolOwner,
  normalizePackageSpecifier,
  type PackageContract,
  type PackageContractRequest,
  type PackageContractSource,
  type PackageDocReferencesMode,
  type PackageWiringInfo,
  rankMissingSymbolCandidates,
  stripCommentEmDashes,
  stripEmDashes,
  type SubpathCompanionMetadata,
  type SubpathContractMetadata,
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
const MAX_README_BYTES = 1_024 * 1024
/** Preferred single-bullet cap used ONLY when compacting behavior under tight explicit `max_chars`. */
const TIGHT_BEHAVIOR_BULLET_MAX_CHARS = 360
/** Maximum length for keeping a single indivisible sentence intact under tight explicit `max_chars`. */
const BEHAVIOR_SINGLE_SENTENCE_MAX_CHARS = 580
const ACTIVE_INSTALL_STALE_MS = 90_000
const DEFAULT_INSTALL_WAIT_MS = 10_000
const DEFAULT_INSTALL_POLL_MS = 120
const MAX_DEP_PACKAGES = 48
const MAX_PROGRAM_CACHE_ENTRIES = 64
const MAX_CONTRACT_CACHE_ENTRIES = 128
/** Own-member threshold used solely to populate optional `ownMemberIndex` summary metadata. */
const OWN_MEMBER_INDEX_THRESHOLD = 24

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
  molecule?: unknown
  workspaces?: unknown
  dependencies?: unknown
  peerDependencies?: unknown
  peerDependenciesMeta?: unknown
  optionalDependencies?: unknown
}

/**
 * Extract declarative author-owned contract metadata bound strictly to `subpath` from
 * `package.json` (`molecule.contracts[subpath]`) and the resolved subpath entry `.d.ts`
 * leading module JSDoc (`@contractSymbols`, `@contractTypes`, `@keySymbols`, `@keyTypes`,
 * `@contractCompanion`, `@companion`).
 */
function extractSubpathContractMetadata(
  pkgJson: RawPackageJson,
  entryFileText: string,
  subpath: string,
): SubpathContractMetadata {
  const symbols: string[] = []
  const orchestrationSymbols: string[] = []
  const relatedTypes: string[] = []
  const guarantees: string[] = []
  const companions: SubpathCompanionMetadata[] = []
  const seenCompanions = new Set<string>()
  const pushUnique = (list: string[], raw: unknown, maxLen: number): void => {
    if (typeof raw !== 'string') return
    const clean = stripEmDashes(raw.trim())
    if (clean && clean.length <= maxLen && !list.includes(clean)) list.push(clean)
  }
  const pushCompanion = (
    rawPkg: unknown,
    rawRole: unknown,
    optional?: unknown,
    rawAdapters?: unknown,
    rawForSymbols?: unknown,
  ): void => {
    if (typeof rawPkg !== 'string') return
    const spec = normalizePackageSpecifier(rawPkg.trim())
    if (!spec.valid || spec.subpath !== '.') return
    if (seenCompanions.has(spec.packageName)) return
    const role = typeof rawRole === 'string' ? stripEmDashes(rawRole.trim()).slice(0, 220) : ''
    const adapterSymbols: string[] = []
    if (Array.isArray(rawAdapters)) {
      for (const a of rawAdapters.slice(0, 10)) {
        if (typeof a === 'string') {
          const cleanA = a.trim()
          if (/^[A-Za-z_$][A-Za-z0-9_$.]*$/.test(cleanA) && !adapterSymbols.includes(cleanA)) {
            adapterSymbols.push(cleanA)
          }
        }
      }
    }
    const forSymbols: string[] = []
    if (Array.isArray(rawForSymbols)) {
      for (const s of rawForSymbols.slice(0, 12)) {
        if (typeof s === 'string') {
          const cleanS = s.trim()
          if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(cleanS) && !forSymbols.includes(cleanS)) {
            forSymbols.push(cleanS)
          }
        }
      }
    }
    seenCompanions.add(spec.packageName)
    companions.push({
      packageName: spec.packageName,
      role,
      ...(typeof optional === 'boolean' ? { optional } : {}),
      ...(adapterSymbols.length > 0 ? { adapterSymbols } : {}),
      ...(forSymbols.length > 0 ? { forSymbols } : {}),
    })
  }

  const molField = pkgJson.molecule
  if (molField && typeof molField === 'object' && !Array.isArray(molField)) {
    const contractsMap = (molField as Record<string, unknown>).contracts
    if (contractsMap && typeof contractsMap === 'object' && !Array.isArray(contractsMap)) {
      const subEntry = (contractsMap as Record<string, unknown>)[subpath]
      if (subEntry && typeof subEntry === 'object' && !Array.isArray(subEntry)) {
        const rec = subEntry as Record<string, unknown>
        if (Array.isArray(rec.symbols)) {
          for (const item of rec.symbols.slice(0, 12)) pushUnique(symbols, item, 120)
        }
        if (Array.isArray(rec.orchestrationSymbols)) {
          for (const item of rec.orchestrationSymbols.slice(0, 12)) {
            pushUnique(orchestrationSymbols, item, 120)
          }
        }
        if (Array.isArray(rec.relatedTypes)) {
          for (const item of rec.relatedTypes.slice(0, 12)) pushUnique(relatedTypes, item, 120)
        }
        if (Array.isArray(rec.guarantees)) {
          for (const item of rec.guarantees.slice(0, 10)) pushUnique(guarantees, item, 420)
        }
        if (Array.isArray(rec.companions)) {
          for (const item of rec.companions.slice(0, 12)) {
            if (typeof item === 'string') {
              pushCompanion(item, '')
            } else if (item && typeof item === 'object' && !Array.isArray(item)) {
              const c = item as Record<string, unknown>
              pushCompanion(
                c.package ?? c.packageName ?? c.name,
                c.when ?? c.role ?? c.purpose ?? c.description,
                c.optional,
                c.adapterSymbols ?? c.adapters,
                c.forSymbols ?? c.symbols,
              )
            }
          }
        } else if (
          rec.companions &&
          typeof rec.companions === 'object' &&
          !Array.isArray(rec.companions)
        ) {
          for (const [pkgKey, val] of Object.entries(
            rec.companions as Record<string, unknown>,
          ).slice(0, 12)) {
            if (typeof val === 'string') {
              pushCompanion(pkgKey, val)
            } else if (val && typeof val === 'object' && !Array.isArray(val)) {
              const c = val as Record<string, unknown>
              pushCompanion(
                pkgKey,
                c.when ?? c.role ?? c.purpose ?? c.description,
                c.optional,
                c.adapterSymbols ?? c.adapters,
                c.forSymbols ?? c.symbols,
              )
            }
          }
        }
      }
    }
  }

  const leadingComment = (entryFileText.match(/^\s*\/\*[\s\S]*?\*\//)?.[0] ?? '')
    .replace(/^\/\*\*?/, '')
    .replace(/\*\/$/, '')
    .replace(/^[ \t]*\*[ \t]?/gm, '')
  if (leadingComment) {
    for (const m of leadingComment.matchAll(
      /^[ \t]*@(?:contractSymbols|keySymbols)\s+([^\n]+)/gim,
    )) {
      for (const piece of (m[1] ?? '').split(/[\s,]+/)) {
        const clean = piece.replace(/[`'"()]/g, '').trim()
        if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(clean)) pushUnique(symbols, clean, 120)
      }
    }
    for (const m of leadingComment.matchAll(/^[ \t]*@(?:contractTypes|keyTypes)\s+([^\n]+)/gim)) {
      for (const piece of (m[1] ?? '').split(/[\s,]+/)) {
        const clean = piece.replace(/[`'"()]/g, '').trim()
        if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(clean)) pushUnique(relatedTypes, clean, 120)
      }
    }
    for (const m of leadingComment.matchAll(
      /^[ \t]*@(?:contractCompanion|companion)\s+(`?@[a-z0-9._-]+\/[a-z0-9._-]+`?|`?[a-z0-9][a-z0-9._-]*`?)(?:\s*[:-]?\s*([^\n]+))?/gim,
    )) {
      const rawPkg = (m[1] ?? '').replace(/`/g, '').trim()
      const rawRole = (m[2] ?? '').trim()
      pushCompanion(rawPkg, rawRole)
    }
  }

  return {
    ...(symbols.length > 0 ? { symbols } : {}),
    ...(orchestrationSymbols.length > 0 ? { orchestrationSymbols } : {}),
    ...(relatedTypes.length > 0 ? { relatedTypes } : {}),
    ...(guarantees.length > 0 ? { guarantees } : {}),
    ...(companions.length > 0 ? { companions } : {}),
  }
}

const PACKAGE_MENTION_RE = /`?(@[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*)`?/g
const ADAPTER_OWNER_NAME_RE =
  /(?:Adapter|Adapters|Collaborator|Collaborators|Options|Config|Hooks|Input|Plugin|Plugins|Provider|Providers|Deps|Dependencies)$/i
const ORCHESTRATOR_FALLBACK_TYPE_RE =
  /(?:Adapter|Adapters|Collaborator|Collaborators|Options|Config|Hooks|Plugin|Plugins|Provider|Providers|Deps|Dependencies)$/i
const ADAPTER_PROP_SIGNAL_RE =
  /\b(?:defaults?\s+to|lazy|lazily|loaded?\s+(?:lazily|dynamically|on\s+demand)|override|adapter|collaborator|optional\s+peer|when\s+omitted|falls?\s+back\s+to|delegates?\s+to|backed\s+by|powered\s+by|requires?|uses?)\b/i
const DECL_COMPANION_SIGNAL_RE =
  /\b(?:wires?|lazily|lazy|defaults?\s+to|loads?|requires?|delegates?\s+to|backed\s+by|powered\s+by|optional\s+peer)\b/i
const STANDALONE_FIXTURE_SYMBOL_RE = /^(?:create|make)?(?:Memory|Fixture|Mock|Stub|Fake|Test)[A-Z]/

function collectManifestPackageRelations(
  pkgJson: RawPackageJson,
  selfPackageName: string,
): Map<string, ContractCompanionInfo['relation']> {
  const relations = new Map<string, ContractCompanionInfo['relation']>()
  const addFromRecord = (
    raw: unknown,
    relation: ContractCompanionInfo['relation'],
    optionalPeerMeta?: Record<string, unknown>,
  ): void => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return
    for (const key of Object.keys(raw as Record<string, unknown>)) {
      const spec = normalizePackageSpecifier(key)
      if (!spec.valid || spec.subpath !== '.' || spec.packageName === selfPackageName) continue
      let resolvedRel = relation
      if (relation === 'peer' && optionalPeerMeta) {
        const meta = optionalPeerMeta[key]
        if (
          meta &&
          typeof meta === 'object' &&
          (meta as { optional?: unknown }).optional === true
        ) {
          resolvedRel = 'optionalPeer'
        }
      }
      if (!relations.has(spec.packageName)) {
        relations.set(spec.packageName, resolvedRel)
      }
    }
  }
  const peerMeta =
    pkgJson.peerDependenciesMeta &&
    typeof pkgJson.peerDependenciesMeta === 'object' &&
    !Array.isArray(pkgJson.peerDependenciesMeta)
      ? (pkgJson.peerDependenciesMeta as Record<string, unknown>)
      : undefined
  addFromRecord(pkgJson.peerDependencies, 'peer', peerMeta)
  addFromRecord(pkgJson.optionalDependencies, 'optionalDependency')
  addFromRecord(pkgJson.dependencies, 'dependency')
  return relations
}

function cleanJsdocCommentText(rawBlock: string): string {
  return stripEmDashes(
    rawBlock
      .replace(/^\/\*\*?/, '')
      .replace(/\*\/$/, '')
      .replace(/^[ \t]*\*[ \t]?/gm, '')
      .split(/^[ \t]*@(?:param|returns?|throws?|example|deprecated|see|module)\b/im)[0]!
      .replace(/\{@link\s+([^|}]+?)(?:\s*\|\s*([^}]+))?\}/g, (_m, target: string, label?: string) =>
        (label ?? target).trim(),
      )
      .replace(/\s+/g, ' ')
      .trim(),
  )
}

function extractConciseCompanionRole(jsdocText: string, pkgName: string): string {
  const escapedPkg = pkgName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  let role = jsdocText
    .replace(new RegExp(`\\([^)]*\\b${escapedPkg}\\b[^)]*\\)`, 'g'), '')
    .replace(new RegExp(`\`?${escapedPkg}\`?`, 'g'), '')
    .replace(/^(?:Custom|Optional)\s+/i, '')
    .replace(/\s+override\b/i, '')
    .replace(/\s+/g, ' ')
    .replace(/[.;:,\s]+$/, '')
    .trim()
  if (role.length > 120) {
    const firstSentence = role.split(/\.\s+/)[0] ?? role
    role = firstSentence.length <= 120 ? firstSentence : `${firstSentence.slice(0, 117)}...`
  }
  return stripEmDashes(role)
}

function extractPackageMentionsFromText(text: string): string[] {
  const out: string[] = []
  PACKAGE_MENTION_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = PACKAGE_MENTION_RE.exec(text)) !== null) {
    const raw = match[1]!
    const spec = normalizePackageSpecifier(raw)
    if (spec.valid && spec.subpath === '.' && !out.includes(spec.packageName)) {
      out.push(spec.packageName)
    }
  }
  return out
}

/**
 * Discover entry-specific companion packages generically BEFORE `.d.ts` comments are stripped:
 * 1. Author-owned `molecule.contracts[subpath].companions` and `@companion` tags (strictly
 *    validated against actual manifest dependencies/peers/adapter relationships).
 * 2. Entry-owned AST adapter/collaborator/options property JSDoc referencing optional peers.
 * 3. Direct static `import`/`export ... from` of optional peers in this entry point's `.d.ts` files.
 * 4. Entry-owned exported declaration JSDoc explicitly wiring or lazy-loading optional peers.
 *
 * Strictly distinguishes root (`.`) from subpaths (`./annotated`, `./icons`, `./optional/*`),
 * never dumps unrelated optional peers from multi-concern orchestrators, checks workspace
 * installation status, and offers `add_package` only for relevant missing companions.
 */
function discoverEntryCompanions(opts: {
  ts: TS
  pkgJson: RawPackageJson
  packageName: string
  subpath: string
  entrySourceFiles: readonly tsTypes.SourceFile[]
  subpathContractMeta: SubpathContractMetadata
  fromDir: string
  io: typeof fs
  registryPackages?: Readonly<Record<string, RegistrySymbolMetaLike>>
  requestedSymbols?: readonly string[]
  resolvedSymbolNames?: readonly string[]
  directTypeNames?: readonly string[]
  resolvedDeclarationsText?: string
}): { companions: ContractCompanionInfo[]; entryCompanionPackages: string[] } {
  const { ts, pkgJson, packageName, subpath, entrySourceFiles, subpathContractMeta, fromDir, io } =
    opts
  const manifestRelations = collectManifestPackageRelations(pkgJson, packageName)
  if (manifestRelations.size === 0 && !subpathContractMeta.companions?.length) {
    return { companions: [], entryCompanionPackages: [] }
  }

  const validateCompanion = (
    rawPkg: string,
  ): { packageName: string; relation: ContractCompanionInfo['relation'] } | null => {
    const spec = normalizePackageSpecifier(rawPkg)
    if (!spec.valid || spec.subpath !== '.' || spec.packageName === packageName) return null
    const directRel = manifestRelations.get(spec.packageName)
    if (directRel) return { packageName: spec.packageName, relation: directRel }
    // Allow a registry-verified adapter/provider that implements a core package declared in manifest.
    const regEntry = opts.registryPackages?.[spec.packageName]
    if (regEntry?.implements && manifestRelations.has(regEntry.implements)) {
      return { packageName: spec.packageName, relation: 'optionalPeer' }
    }
    return null
  }

  interface CandidateAcc {
    packageName: string
    relation: ContractCompanionInfo['relation']
    authoredRole?: string
    inferredRoles: string[]
    adapterSymbols: Set<string>
    forSymbols: Set<string>
    ownerTypeNames: Set<string>
    importedIdentifiers: Set<string>
    fromMetadata: boolean
    fromStaticImport: boolean
    optionalExplicit?: boolean
  }

  const accByPkg = new Map<string, CandidateAcc>()
  const ensureAcc = (
    valid: { packageName: string; relation: ContractCompanionInfo['relation'] },
    fromMetadata = false,
  ): CandidateAcc => {
    let acc = accByPkg.get(valid.packageName)
    if (!acc) {
      acc = {
        packageName: valid.packageName,
        relation: valid.relation,
        inferredRoles: [],
        adapterSymbols: new Set<string>(),
        forSymbols: new Set<string>(),
        ownerTypeNames: new Set<string>(),
        importedIdentifiers: new Set<string>(),
        fromMetadata,
        fromStaticImport: false,
      }
      accByPkg.set(valid.packageName, acc)
    } else if (fromMetadata) {
      acc.fromMetadata = true
    }
    return acc
  }

  const addInferredRole = (acc: CandidateAcc, rawRole: string): void => {
    const clean = stripEmDashes(rawRole.trim())
    if (!clean || clean.length < 4) return
    const low = clean.toLowerCase()
    if (acc.inferredRoles.some((r) => r.toLowerCase() === low || r.toLowerCase().includes(low))) {
      return
    }
    if (acc.inferredRoles.length < 3) acc.inferredRoles.push(clean)
  }

  // 1. Validated declarative `molecule.contracts[subpath].companions` and `@companion` tags.
  for (const metaComp of subpathContractMeta.companions ?? []) {
    const valid = validateCompanion(metaComp.packageName)
    if (!valid) continue
    const acc = ensureAcc(valid, true)
    if (metaComp.role) acc.authoredRole = metaComp.role
    if (metaComp.optional !== undefined) acc.optionalExplicit = metaComp.optional
    for (const sym of metaComp.adapterSymbols ?? []) {
      acc.adapterSymbols.add(sym)
    }
    for (const sym of metaComp.forSymbols ?? []) {
      acc.forSymbols.add(sym)
    }
  }

  // Lightweight entry-AST symbol/type reference graph so targeted symbol reads can distinguish
  // orchestration exports (whose option/config/return types reach companion adapter interfaces)
  // from pure leaf helpers without hardcoding package or export names.
  const declRefsByName = new Map<string, Set<string>>()
  const declHasAdaptersField = new Set<string>()
  const exportedCallables = new Set<string>()
  const recordDeclRefs = (declName: string, node: tsTypes.Node): void => {
    if (!declName) return
    let refs = declRefsByName.get(declName)
    if (!refs) {
      refs = new Set<string>()
      declRefsByName.set(declName, refs)
    }
    const visit = (cur: tsTypes.Node): void => {
      if (ts.isTypeReferenceNode(cur)) {
        const tn = cur.typeName
        const id = ts.isIdentifier(tn) ? tn.text : ts.isQualifiedName(tn) ? tn.right.text : ''
        if (id && id !== declName) refs!.add(id)
      } else if (ts.isExpressionWithTypeArguments(cur) && ts.isIdentifier(cur.expression)) {
        if (cur.expression.text !== declName) refs!.add(cur.expression.text)
      } else if (ts.isPropertySignature(cur) && cur.name) {
        const propName = cur.name.getText().replace(/^['"]|['"]$/g, '')
        if (propName === 'adapters' || propName === 'providers') {
          declHasAdaptersField.add(declName)
        }
      }
      ts.forEachChild(cur, visit)
    }
    visit(node)
  }

  // 2-4. Scan strictly this entry point's `.d.ts` files BEFORE comments are stripped.
  const inspectMembers = (
    sf: tsTypes.SourceFile,
    ownerName: string,
    members: tsTypes.NodeArray<tsTypes.TypeElement>,
  ): void => {
    const ownerIsAdapterLike = ADAPTER_OWNER_NAME_RE.test(ownerName)
    for (const member of members) {
      if (!ts.isPropertySignature(member) && !ts.isMethodSignature(member)) continue
      const trivia = sf.text.slice(member.pos, member.getStart(sf))
      const matches = [...trivia.matchAll(/\/\*\*[\s\S]*?\*\//g)]
      const rawBlock = matches[matches.length - 1]?.[0]
      if (!rawBlock) continue
      const cleaned = cleanJsdocCommentText(rawBlock)
      if (!cleaned) continue
      const mentioned = extractPackageMentionsFromText(cleaned)
      if (mentioned.length === 0) continue
      const hasSignal = ADAPTER_PROP_SIGNAL_RE.test(cleaned)
      if (!hasSignal && !ownerIsAdapterLike) continue
      const propName = member.name ? member.name.getText(sf).replace(/^['"]|['"]$/g, '') : ''
      for (const pkg of mentioned) {
        const valid = validateCompanion(pkg)
        if (!valid) continue
        if (
          valid.relation !== 'optionalPeer' &&
          valid.relation !== 'optionalDependency' &&
          !accByPkg.get(valid.packageName)?.fromMetadata
        ) {
          continue
        }
        const acc = ensureAcc(valid)
        if (propName) acc.adapterSymbols.add(propName)
        if (ownerName) acc.ownerTypeNames.add(ownerName)
        const role = extractConciseCompanionRole(cleaned, valid.packageName)
        if (role) addInferredRole(acc, role)
      }
    }
  }

  const walkTypeNodeForMembers = (
    sf: tsTypes.SourceFile,
    ownerName: string,
    node: tsTypes.TypeNode,
  ): void => {
    if (ts.isTypeLiteralNode(node)) {
      inspectMembers(sf, ownerName, node.members)
    } else if (ts.isParenthesizedTypeNode(node)) {
      walkTypeNodeForMembers(sf, ownerName, node.type)
    } else if (ts.isIntersectionTypeNode(node) || ts.isUnionTypeNode(node)) {
      for (const arm of node.types) walkTypeNodeForMembers(sf, ownerName, arm)
    }
  }

  for (const sf of entrySourceFiles) {
    const fileLeadingMatch = sf.text.match(/^\s*\/\*\*[\s\S]*?\*\//)?.[0]
    const fileSummary = fileLeadingMatch
      ? (cleanJsdocCommentText(fileLeadingMatch).split(/\.\s+/)[0] ?? '').slice(0, 100)
      : ''

    for (const stmt of sf.statements) {
      // Static `import ... from '<optional-peer>'` or `export ... from '<optional-peer>'`
      if (
        (ts.isImportDeclaration(stmt) || ts.isExportDeclaration(stmt)) &&
        stmt.moduleSpecifier &&
        ts.isStringLiteral(stmt.moduleSpecifier)
      ) {
        const modSpec = stmt.moduleSpecifier.text
        if (!modSpec.startsWith('.') && !modSpec.startsWith('#')) {
          const pkgOnly = barePackageNameOf(modSpec)
          if (pkgOnly) {
            const rel = manifestRelations.get(pkgOnly)
            if (rel === 'optionalPeer' || rel === 'optionalDependency') {
              const acc = ensureAcc({ packageName: pkgOnly, relation: rel })
              acc.fromStaticImport = true
              if (ts.isImportDeclaration(stmt) && stmt.importClause) {
                if (stmt.importClause.name) acc.importedIdentifiers.add(stmt.importClause.name.text)
                const bindings = stmt.importClause.namedBindings
                if (bindings) {
                  if (ts.isNamespaceImport(bindings)) {
                    acc.importedIdentifiers.add(bindings.name.text)
                  } else if (ts.isNamedImports(bindings)) {
                    for (const el of bindings.elements) acc.importedIdentifiers.add(el.name.text)
                  }
                }
              } else if (
                ts.isExportDeclaration(stmt) &&
                stmt.exportClause &&
                ts.isNamedExports(stmt.exportClause)
              ) {
                for (const el of stmt.exportClause.elements) {
                  acc.importedIdentifiers.add(el.name.text)
                }
              }
              const role =
                fileSummary && fileSummary.length >= 8 && !/^@/.test(fileSummary)
                  ? fileSummary
                  : `used by ${subpath === '.' ? packageName : subpath}`
              addInferredRole(acc, role)
            }
          }
        }
        continue
      }

      if (ts.isInterfaceDeclaration(stmt)) {
        recordDeclRefs(stmt.name.text, stmt)
        inspectMembers(sf, stmt.name.text, stmt.members)
        continue
      }
      if (ts.isTypeAliasDeclaration(stmt)) {
        recordDeclRefs(stmt.name.text, stmt)
        walkTypeNodeForMembers(sf, stmt.name.text, stmt.type)
        continue
      }
      if (ts.isFunctionDeclaration(stmt) && stmt.name?.text) {
        recordDeclRefs(stmt.name.text, stmt)
        const isExportedFn =
          ts.canHaveModifiers(stmt) &&
          Boolean(ts.getModifiers(stmt)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
        if (isExportedFn) exportedCallables.add(stmt.name.text)
      } else if (ts.isClassDeclaration(stmt) && stmt.name?.text) {
        recordDeclRefs(stmt.name.text, stmt)
        const isExportedCls =
          ts.canHaveModifiers(stmt) &&
          Boolean(ts.getModifiers(stmt)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
        if (isExportedCls) exportedCallables.add(stmt.name.text)
      } else if (ts.isVariableStatement(stmt)) {
        const isExportedVar =
          ts.canHaveModifiers(stmt) &&
          Boolean(ts.getModifiers(stmt)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
        for (const decl of stmt.declarationList.declarations) {
          if (ts.isIdentifier(decl.name)) {
            recordDeclRefs(decl.name.text, decl)
            if (isExportedVar) exportedCallables.add(decl.name.text)
          }
        }
      }

      // Exported function/class/const JSDoc explicitly describing wiring or lazy-loading an optional peer.
      const isExported =
        ts.canHaveModifiers(stmt) &&
        Boolean(ts.getModifiers(stmt)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
      if (!isExported) continue
      if (
        !ts.isFunctionDeclaration(stmt) &&
        !ts.isClassDeclaration(stmt) &&
        !ts.isVariableStatement(stmt)
      ) {
        continue
      }
      const trivia = sf.text.slice(stmt.pos, stmt.getStart(sf))
      const matches = [...trivia.matchAll(/\/\*\*[\s\S]*?\*\//g)]
      const rawBlock = matches[matches.length - 1]?.[0]
      if (!rawBlock) continue
      const cleaned = cleanJsdocCommentText(rawBlock)
      if (!cleaned || !DECL_COMPANION_SIGNAL_RE.test(cleaned)) continue
      const mentioned = extractPackageMentionsFromText(cleaned)
      if (mentioned.length === 0) continue
      const declName =
        ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt)
          ? (stmt.name?.text ?? '')
          : ts.isVariableStatement(stmt)
            ? (stmt.declarationList.declarations[0]?.name.getText(sf) ?? '')
            : ''
      for (const pkg of mentioned) {
        const rel = manifestRelations.get(pkg)
        if (rel !== 'optionalPeer' && rel !== 'optionalDependency') continue
        const acc = ensureAcc({ packageName: pkg, relation: rel })
        if (declName) acc.adapterSymbols.add(declName)
        const role = extractConciseCompanionRole(cleaned, pkg)
        if (role) addInferredRole(acc, role)
      }
    }
  }

  if (accByPkg.size === 0) return { companions: [], entryCompanionPackages: [] }

  const entryCompanionPackages = [...accByPkg.keys()]

  // Relevance filtering when the caller explicitly targeted specific symbols: distinguish
  // primary orchestration exports (declared in `orchestrationSymbols` / `forSymbols`, or
  // transitively reaching companion adapter/owner types in entry declarations) from pure
  // leaf helpers (`groupBlocksIntoSections`, `createMemorySummaryCache`, `createFixtureSummarizer`).
  let candidates = [...accByPkg.values()]
  if (opts.requestedSymbols && opts.requestedSymbols.length > 0) {
    const resolvedSet = new Set(opts.resolvedSymbolNames ?? opts.requestedSymbols)
    const directSet = new Set(opts.directTypeNames ?? [])
    const declHaystack = opts.resolvedDeclarationsText ?? ''
    const orchestrationMetaSet = new Set(subpathContractMeta.orchestrationSymbols ?? [])
    const hasExplicitOrchestrationConfig = orchestrationMetaSet.size > 0
    const allStandaloneFixtures =
      resolvedSet.size > 0 && [...resolvedSet].every((n) => STANDALONE_FIXTURE_SYMBOL_RE.test(n))
    const hitsExplicitOrchestrator =
      !allStandaloneFixtures && [...resolvedSet].some((n) => orchestrationMetaSet.has(n))

    if (allStandaloneFixtures) {
      candidates = []
    } else {
      // Traverse entry AST type references up to depth 4 from requested symbols and direct types.
      const reachableNames = new Set<string>([...resolvedSet, ...directSet])
      let frontier = [...reachableNames]
      let reachableHasAdaptersField = false
      for (let depth = 0; depth < 4 && frontier.length > 0 && reachableNames.size < 250; depth++) {
        const nextFrontier: string[] = []
        for (const name of frontier) {
          if (declHasAdaptersField.has(name)) reachableHasAdaptersField = true
          const refs = declRefsByName.get(name)
          if (!refs) continue
          for (const target of refs) {
            if (!reachableNames.has(target)) {
              reachableNames.add(target)
              nextFrontier.push(target)
              if (declHasAdaptersField.has(target)) reachableHasAdaptersField = true
            }
          }
        }
        frontier = nextFrontier
      }

      const matchesWordInDecl = (token: string): boolean =>
        token.length >= 4 &&
        new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(declHaystack)

      const soleExportedCallableHit =
        exportedCallables.size === 1 && [...resolvedSet].some((n) => exportedCallables.has(n))
      const fallbackOrchestratorHit =
        !hasExplicitOrchestrationConfig &&
        (soleExportedCallableHit ||
          reachableHasAdaptersField ||
          /\badapters\??\s*:/.test(declHaystack) ||
          [...resolvedSet, ...directSet].some((n) => ORCHESTRATOR_FALLBACK_TYPE_RE.test(n)))

      candidates = candidates.filter((acc) => {
        if (acc.forSymbols.size > 0) {
          return [...resolvedSet].some((sym) => acc.forSymbols.has(sym))
        }
        if (hitsExplicitOrchestrator) return true
        const hasSpecificOwnership =
          acc.ownerTypeNames.size > 0 || acc.adapterSymbols.size > 0 || acc.fromStaticImport
        if (hasSpecificOwnership) {
          for (const owner of acc.ownerTypeNames) {
            if (reachableNames.has(owner) || matchesWordInDecl(owner)) return true
          }
          for (const sym of acc.adapterSymbols) {
            if (resolvedSet.has(sym) || reachableNames.has(sym) || matchesWordInDecl(sym)) {
              return true
            }
          }
          if (acc.fromStaticImport) {
            if (acc.importedIdentifiers.size === 0) return true
            for (const id of acc.importedIdentifiers) {
              if (reachableNames.has(id) || matchesWordInDecl(id)) return true
            }
          }
          return false
        }
        // Manifest-only companion without AST ownership metadata: attach only to orchestration exports.
        return fallbackOrchestratorHit
      })
    }
  }

  const results: ContractCompanionInfo[] = []
  for (const acc of candidates) {
    const compRoot = resolveInstalledPackageRoot(acc.packageName, fromDir, io)
    let installedVersion: string | undefined
    if (compRoot) {
      const compPkg = readConfinedPackageJson(compRoot, io)
      if (typeof compPkg?.version === 'string') installedVersion = compPkg.version
    }
    const installed = Boolean(compRoot)
    const role =
      acc.authoredRole ||
      acc.inferredRoles.join(', ') ||
      (acc.relation === 'optionalPeer'
        ? `optional peer for ${subpath === '.' ? packageName : subpath}`
        : `companion for ${subpath === '.' ? packageName : subpath}`)
    const installSuggested =
      !installed &&
      (acc.relation === 'optionalPeer' ||
        acc.relation === 'optionalDependency' ||
        acc.relation === 'peer')
    const adapterList = [...acc.adapterSymbols]
    results.push({
      packageName: acc.packageName,
      role: stripEmDashes(role),
      relation: acc.relation,
      installed,
      ...(installedVersion ? { installedVersion } : {}),
      ...(installSuggested ? { installSuggested: true } : {}),
      ...(adapterList.length > 0 ? { adapterSymbols: adapterList } : {}),
    })
  }
  return { companions: results, entryCompanionPackages }
}

/**
 * True when a behavioral note purely enumerates optional peers/companions discovered for this
 * entry point (stripped both to avoid 3x repetition beside `Companions:` and to prevent excluded
 * companions from leaking back through prose guarantees on targeted leaf helpers).
 */
function isPureCompanionListNote(
  note: string,
  companionPackageNames: readonly (string | ContractCompanionInfo)[],
): boolean {
  if (companionPackageNames.length === 0) return false
  const trimmed = note.trim()
  if (!/^\*{0,2}(?:Optional\s+peers|Companions|Lazy-loaded\s+optional\s+peers)\b/i.test(trimmed)) {
    return false
  }
  if (
    /\b(?:HTTP\s+\d{3}|40[0134]|50[03]|cacheFilePath|margin-notes\.css|withBase|throws?|rate\s*limit|access\s+policy)\b/i.test(
      trimmed,
    )
  ) {
    return false
  }
  const mentioned = extractPackageMentionsFromText(trimmed)
  if (mentioned.length === 0) return false
  const compSet = new Set(
    companionPackageNames.map((c) => (typeof c === 'string' ? c : c.packageName)),
  )
  return mentioned.every((pkg) => compSet.has(pkg))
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
const inFlightContractResolutions = new Map<string, Promise<PackageContract>>()
const inFlightOverrideIds = new WeakMap<object, number>()
let nextInFlightOverrideId = 1

function overrideObjectId(obj: object | undefined): number {
  if (!obj) return 0
  let id = inFlightOverrideIds.get(obj)
  if (id === undefined) {
    id = nextInFlightOverrideId++
    inFlightOverrideIds.set(obj, id)
  }
  return id
}

interface InstalledOwnerScanCacheEntry {
  pkgMtimeMs: number
  distMtimeMs: number
  pkgJson: RawPackageJson
  pkgVersion?: string
  rootEntryFile?: string
  combinedDeclText: string
}

const installedOwnerScanCache = new Map<string, InstalledOwnerScanCacheEntry>()

/** Clear all in-memory contract, compiler-program, and in-flight caches (useful in tests). */
export function clearPackageContractCache(): void {
  programCache.clear()
  contractCache.clear()
  inFlightContractResolutions.clear()
  inFlightTypesResolutions.clear()
  installedOwnerScanCache.clear()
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

/** Extract a concise first-sentence JSDoc summary for explicitly requested `members`. */
function extractExplicitMemberDoc(
  ts: TS,
  checker: tsTypes.TypeChecker,
  sym: tsTypes.Symbol,
): string | undefined {
  const doc = ts.displayPartsToString(sym.getDocumentationComment(checker)).trim()
  if (doc) {
    const clean = stripEmDashes(doc.replace(/\s+/g, ' '))
    const firstSentence = clean.match(/^(.+?[.!?])(?:\s|$)/)?.[1] ?? clean
    return firstSentence.length <= 160 ? firstSentence : `${firstSentence.slice(0, 157)}...`
  }
  return extractConciseNotes(ts, checker, sym)[0]
}

/** Extract strictly consequential `@deprecated` / `@throws` / `@default` tags (never mundane descriptions). */
function extractConciseNotes(ts: TS, checker: tsTypes.TypeChecker, sym: tsTypes.Symbol): string[] {
  const notes: string[] = []
  const tags = sym.getJsDocTags(checker)
  for (const tag of tags) {
    if (tag.name === 'default' || tag.name === 'throws' || tag.name === 'deprecated') {
      const text = stripEmDashes(
        (tag.text?.map((p) => p.text).join('') ?? '').replace(/\s+/g, ' ').trim(),
      )
      if (text) {
        const entry = `@${tag.name} ${text}`
        notes.push(entry.length <= 160 ? entry : `${entry.slice(0, 157)}...`)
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

const CONSEQUENTIAL_PROPERTY_BEHAVIOR_RE =
  /\b(?:default(?:s|\s+to)?|when\s+omitted|omitting\b|if\s+omitted|mutually\s+exclusive|cannot\s+be\s+combined|takes\s+precedence|precedence|ignored\s+when|falls?\s+back\s+to|alias\s+of\b|allowlist|whitelist|unlisted|rejects?|throws?|rangeerror|typeerror|400|401|403|404|409|422|429|500|503|fail\s+closed|non-author|private\b|permission|access\s+policy|rate\s*limit|must\s+be\b|clamped?\s+to|between\s+\d|minimum\s+\d|maximum\s+\d|before\s+(?:the\s+reader|parent\s+access|json\s+parsing)|bond(?:ed|ing)?\b|setProvider|register[A-Z]\w*|singleton|atomically|idempotent|deeply\s+frozen|server-only|throws?\s+in\s+browser|never\s+short-circuit|hashed\s+into\s+cache|cache\s+key|non-key\s+provenance|no-op\s+when|unconditional|conditional)\b/i

const HIGH_SEVERITY_PROPERTY_BEHAVIOR_RE =
  /\b(?:400|401|403|404|409|422|429|500|503|allowlist|whitelist|unlisted|throws?|rejects?|rangeerror|typeerror|precedence|mutually\s+exclusive|cannot\s+be\s+combined|fail\s+closed|non-author|access\s+policy|before\s+(?:parent\s+access|json\s+parsing))\b/i

const GENERIC_PROP_DESCRIPTION_RE =
  /^(?:whether\s+to|enable[sd]?\s+|disable[sd]?\s+|apply\s+(?:in|when|for)\s+|if\s+true,?\s+(?:enables?|shows?|hides?|applies?)|optional\s+(?:caller-supplied\s+|default\s+|stable\s+)?(?:model|prompt|error|reason|label|title|name|id|callback|observer|predicate|validator|identifier|override|header|message|text|value|list|map|path|url|dir|file|flag)|the\s+(?:error|reason|message|label|title|name|id|model|prompt|summary|value|result|status|type|kind|ai\s+provider)|machine-readable\s+reason|human-readable\s+|error\s+message|back-compat\s+alias|creates?\s+an?\s+|returns?\s+(?:the|an?)\s+)\b/i

const OPTIONS_LIKE_TYPE_NAME_RE = /(?:Options|Config|Settings|Params|Input|Init)$/

function hasPerVariantDefinitions(text: string, literalStrings: readonly string[]): boolean {
  if (literalStrings.length < 2) return false
  let matched = 0
  for (const lit of literalStrings) {
    const esc = lit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (new RegExp(`['"\`]?${esc}['"\`]?(?:\\s*\\([^)]{1,24}\\))?\\s*:`, 'i').test(text)) {
      matched++
    }
  }
  return matched >= 2
}

/**
 * Extract strictly consequential per-member behavioral JSDoc (non-obvious defaults, omission or
 * mutual-exclusion semantics, validation/HTTP status rules such as `allowedResourceTypes` 400 vs
 * 404, permissions/privacy, required provider wiring, or per-variant runtime contracts) while
 * excluding ordinary property descriptions, boolean restatements (e.g. `dark?: boolean` -> dark
 * mode), and generic field labels.
 */
function extractPropertyBehavioralDoc(
  ts: TS,
  checker: tsTypes.TypeChecker,
  propSym: tsTypes.Symbol,
  propType: tsTypes.Type,
  isOptional: boolean,
  ownerTypeName?: string,
): string | undefined {
  const { literalStrings, isDiscriminatedUnion, isPureBoolean } = collectLiteralUnionInfo(
    ts,
    propType,
  )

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

  const hasConsequentialSignal =
    Boolean(defaultVal) || CONSEQUENTIAL_PROPERTY_BEHAVIOR_RE.test(cleaned)

  if (isDiscriminatedUnion) {
    const mentionsVariants = hasPerVariantDefinitions(cleaned, literalStrings)
    if (!mentionsVariants && !hasConsequentialSignal) {
      return undefined
    }
    const firstSentenceEnd = cleaned.search(/[.!?]\s+/)
    if (firstSentenceEnd > 0) {
      const lead = cleaned.slice(0, firstSentenceEnd + 1)
      const tail = cleaned.slice(firstSentenceEnd + 1).trim()
      if (
        tail.length > 0 &&
        !hasPerVariantDefinitions(lead, literalStrings) &&
        hasPerVariantDefinitions(tail, literalStrings)
      ) {
        cleaned = tail
      }
    }
    return truncateCleanSentence(cleaned, 320)
  }

  // Ordinary boolean flags (e.g. `dark?: boolean`, `rtl?: boolean`) need no prose unless they carry
  // a non-obvious default, mutual exclusion, throw, HTTP status, or runtime side effect.
  if (isPureBoolean && !hasConsequentialSignal) {
    return undefined
  }
  if (!hasConsequentialSignal) {
    return undefined
  }
  const isOptionsOwner = Boolean(ownerTypeName && OPTIONS_LIKE_TYPE_NAME_RE.test(ownerTypeName))
  const hasHighSeverityRule =
    /\b(?:400|401|403|404|409|422|429|500|503|allowlist|whitelist|unlisted|throws?|rejects?|rangeerror|precedence|mutually\s+exclusive|fail\s+closed|non-author|access\s+policy|before\s+parent\s+access|bond(?:ed|ing)?\b|setProvider|register[A-Z]\w*)\b/i.test(
      cleaned,
    )
  if (!isOptionsOwner && !isOptional && !defaultVal && !hasHighSeverityRule) {
    return undefined
  }
  if (GENERIC_PROP_DESCRIPTION_RE.test(cleaned) && !hasHighSeverityRule && !defaultVal) {
    // Allow only when an explicit default/omission/precedence rule is stated after the lead-in.
    if (
      !/\b(?:defaults?\s+to|when\s+omitted|if\s+omitted|omitting\b|takes\s+precedence|mutually\s+exclusive|ignored\s+when|falls?\s+back\s+to|clamped?\s+to|must\s+be\b)\b/i.test(
        cleaned,
      )
    ) {
      return undefined
    }
  }
  return truncateCleanSentence(cleaned, 240)
}

/**
 * Extract consequential property-level behavioral notes for an interface separately from its
 * comment-stripped TypeScript declaration so declarations stay clean and option semantics are
 * emitted once in the behavior section.
 */
function extractInterfacePropertyBehaviorNotes(
  ts: TS,
  checker: tsTypes.TypeChecker,
  iface: tsTypes.InterfaceDeclaration,
  exportName: string,
  enclosingNode: tsTypes.Node,
  highSeverityOnly = false,
): string[] {
  const out: string[] = []
  for (const member of iface.members) {
    if (!ts.isPropertySignature(member) || !member.name) continue
    const propSym = checker.getSymbolAtLocation(member.name)
    if (!propSym) continue
    const propType = checker.getTypeOfSymbolAtLocation(propSym, enclosingNode)
    const isOpt = Boolean(member.questionToken) || (propSym.flags & ts.SymbolFlags.Optional) !== 0
    const doc = extractPropertyBehavioralDoc(ts, checker, propSym, propType, isOpt, exportName)
    if (!doc) continue
    if (highSeverityOnly) {
      const { literalStrings, isDiscriminatedUnion } = collectLiteralUnionInfo(ts, propType)
      const isVariantDef = isDiscriminatedUnion && hasPerVariantDefinitions(doc, literalStrings)
      if (!isVariantDef && !HIGH_SEVERITY_PROPERTY_BEHAVIOR_RE.test(doc)) {
        continue
      }
    }
    const propName = propSym.getName()
    if (propName) {
      out.push(`${exportName}.${propName}: ${doc}`)
    }
  }
  return out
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
  const maxMembers = options.maxMembers ?? Number.MAX_SAFE_INTEGER
  const maxChars = options.maxChars ?? Number.MAX_SAFE_INTEGER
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
  const isUniformDictionary =
    !compactComponent &&
    props.length > maxMembers &&
    props.length <= 64 &&
    (() => {
      const sample = props.slice(0, 8)
      const firstType = formatTypeClean(
        ts,
        checker,
        checker.getTypeOfSymbolAtLocation(sample[0]!, enclosingNode),
        enclosingNode,
      )
      if (!firstType || firstType.length > 36) return false
      return sample.every(
        (p) =>
          formatTypeClean(
            ts,
            checker,
            checker.getTypeOfSymbolAtLocation(p, enclosingNode),
            enclosingNode,
          ) === firstType,
      )
    })()
  const effectiveMaxMembers = isUniformDictionary ? Math.max(maxMembers, 64) : maxMembers
  const effectiveMaxChars = isUniformDictionary ? Math.max(maxChars, 1_800) : maxChars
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
    const behavioralDoc =
      compactComponent || isUniformDictionary
        ? undefined
        : extractPropertyBehavioralDoc(ts, checker, prop, propType, isOpt, typeName ?? undefined)
    const baseLine = `  ${isRo ? 'readonly ' : ''}${renderedKey}${isOpt ? '?' : ''}: ${typeStr};`
    const annotatedLine = behavioralDoc ? `${baseLine} // ${behavioralDoc}` : baseLine
    const line =
      usedChars + annotatedLine.length + 1 <= effectiveMaxChars || keptProps.length === 0
        ? annotatedLine
        : baseLine
    if (
      keptProps.length > 0 &&
      (keptProps.length >= effectiveMaxMembers || usedChars + line.length + 1 > effectiveMaxChars)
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

  // Interface declaration(s) printed strictly comment-free via the TS AST printer;
  // consequential option/property semantics are surfaced separately once in behaviorNotes.
  const ifaceDecls = decls.filter((d): d is tsTypes.InterfaceDeclaration =>
    ts.isInterfaceDeclaration(d),
  )
  if (ifaceDecls.length > 0) {
    kind = 'interface'
    for (const iface of ifaceDecls) {
      const updated = f.updateInterfaceDeclaration(
        iface,
        cleanModifiers(ts, iface),
        makeName(iface.name),
        iface.typeParameters,
        iface.heritageClauses,
        iface.members,
      )
      printed.push(printAstNode(ts, updated, iface.getSourceFile()))
    }
    return { declarations: [...new Set(printed)], kind, typeOnly: true }
  }

  // Type alias declaration (compact literal unions onto clean single/wrapped lines without losing any literal).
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
    let aliasText = printAstNode(ts, updated, typeAlias.getSourceFile())
    if (isLiteralUnionOrEnumDeclaration(aliasText) && aliasText.includes('\n')) {
      const compactUnion = aliasText
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/\/\/[^\n]*/g, ' ')
        .replace(/\s*\n\s*\|\s*/g, ' | ')
        .replace(/\s*=\s*\|\s*/g, ' = ')
        .replace(/\s+/g, ' ')
        .trim()
      if (isLiteralUnionOrEnumDeclaration(compactUnion)) {
        aliasText = compactUnion
      }
    }
    printed.push(aliasText)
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
function isExpandableTypeAlias(
  ts: TS,
  checker: tsTypes.TypeChecker,
  target: tsTypes.Symbol,
): boolean {
  const alias = target.declarations?.find((d): d is tsTypes.TypeAliasDeclaration =>
    ts.isTypeAliasDeclaration(d),
  )
  if (!alias) return false
  // Preserve union aliases and intersections that distribute over a union arm (e.g.
  // `BaseOptions & CacheTargetUnion` where `cache` and `cacheFilePath` are mutually exclusive)
  // intact rather than flattening them into a lossy, duplicated interface.
  if (checker.getDeclaredTypeOfSymbol(target).isUnion()) return false
  let node = alias.type
  while (ts.isParenthesizedTypeNode(node)) node = node.type
  if (ts.isIntersectionTypeNode(node)) {
    const hasUnionBranch = node.types.some((arm) => {
      let inner = arm
      while (ts.isParenthesizedTypeNode(inner)) inner = inner.type
      return ts.isUnionTypeNode(inner)
    })
    if (hasUnionBranch) return false
    return true
  }
  if (
    ts.isMappedTypeNode(node) ||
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
      for (const prop of type.getProperties()) {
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
        for (const prop of type.getProperties()) {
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
    if (outText && outText !== 'any' && outText !== 'unknown' && !outText.includes('Zod')) {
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
 * Split prose into complete sentences without breaking inside parentheticals, brackets,
 * braces, inline code spans, abbreviations (`e.g.`, `i.e.`, `vs.`), or dotted identifiers.
 */
function splitCompleteSentences(text: string): string[] {
  const sentences: string[] = []
  let start = 0
  let paren = 0
  let bracket = 0
  let brace = 0
  let inBacktick = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (ch === '`') {
      inBacktick = !inBacktick
      continue
    }
    if (inBacktick) continue
    if (ch === '(') {
      paren++
      continue
    }
    if (ch === ')') {
      if (paren > 0) paren--
      continue
    }
    if (ch === '[') {
      bracket++
      continue
    }
    if (ch === ']') {
      if (bracket > 0) bracket--
      continue
    }
    if (ch === '{') {
      brace++
      continue
    }
    if (ch === '}') {
      if (brace > 0) brace--
      continue
    }
    if (paren !== 0 || bracket !== 0 || brace !== 0) continue
    if (ch !== '.' && ch !== '!' && ch !== '?') continue
    const next = text[i + 1]
    if (next !== ' ' && next !== '\t' && next !== '\n') continue
    // Find first non-whitespace character after the punctuation.
    let j = i + 1
    while (j < text.length && /\s/.test(text[j]!)) j++
    if (j >= text.length) continue
    const starter = text[j]!
    if (!/[A-Z0-9`"'(<]/.test(starter)) continue
    if (ch === '.') {
      const before = text.slice(Math.max(start, i - 6), i + 1)
      if (/(?:^|\s)(?:e\.g|i\.e|vs|etc|Dr|Mr|Mrs|Ms)\.$/i.test(before)) continue
      if (i > 0 && /\d/.test(text[i - 1]!) && /\d/.test(starter)) continue
    }
    const piece = text.slice(start, i + 1).trim()
    if (piece) sentences.push(piece)
    start = j
    i = j - 1
  }
  const tail = text.slice(start).trim()
  if (tail) sentences.push(tail)
  return sentences.length > 0 ? sentences : [text.trim()]
}

/**
 * Split a long single sentence at top-level `; ` boundaries (depth 0 outside backticks and
 * delimiters) so dense multi-clause guarantees stay complete without mid-clause `...`.
 */
function splitTopLevelClauses(text: string): string[] {
  const clauses: string[] = []
  let start = 0
  let paren = 0
  let bracket = 0
  let brace = 0
  let inBacktick = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (ch === '`') {
      inBacktick = !inBacktick
      continue
    }
    if (inBacktick) continue
    if (ch === '(') paren++
    else if (ch === ')' && paren > 0) paren--
    else if (ch === '[') bracket++
    else if (ch === ']' && bracket > 0) bracket--
    else if (ch === '{') brace++
    else if (ch === '}' && brace > 0) brace--
    else if (ch === ';' && paren === 0 && bracket === 0 && brace === 0 && text[i + 1] === ' ') {
      const piece = text.slice(start, i).trim()
      if (piece) clauses.push(piece)
      start = i + 2
    }
  }
  const tail = text.slice(start).trim()
  if (tail) clauses.push(tail)
  return clauses.length > 0 ? clauses : [text.trim()]
}

function ensureSentenceEnding(clause: string): string {
  const trimmed = clause.replace(/[,;:\s]+$/, '').trim()
  if (!trimmed) return trimmed
  return /[.!?)]$/.test(trimmed) ? trimmed : `${trimmed}.`
}

/**
 * Keep a behavioral guarantee or declaration note as complete sentence(s) without chopping
 * mid-clause with `...` whenever a complete sentence or clause fits cleanly within budget.
 */
function formatCompleteBehaviorBullet(
  text: string,
  maxChars = TIGHT_BEHAVIOR_BULLET_MAX_CHARS,
  singleSentenceCap = BEHAVIOR_SINGLE_SENTENCE_MAX_CHARS,
): string {
  const clean = text.trim()
  if (clean.length <= maxChars) return clean
  const sentences = splitCompleteSentences(clean)
  if (sentences.length > 1) {
    let acc = ''
    for (const s of sentences) {
      const next = acc ? `${acc} ${s}` : s
      if (next.length <= maxChars) {
        acc = next
      } else {
        break
      }
    }
    if (acc) return acc
  }
  const first = sentences[0] ?? clean
  if (first.length <= singleSentenceCap) return first
  const clauses = splitTopLevelClauses(first)
  if (clauses.length > 1) {
    let acc = ''
    for (const c of clauses) {
      const next = acc ? `${acc}; ${c}` : c
      if (next.length + 1 <= maxChars) {
        acc = next
      } else if (!acc && next.length + 1 <= singleSentenceCap) {
        acc = next
        break
      } else {
        break
      }
    }
    if (acc) return ensureSentenceEnding(acc)
  }
  const compacted = first
    .replace(/\s*\(([^()]{45,})\)/g, (full, inner: string) =>
      /\b(?:400|401|403|404|non-author|draft|private|forbidden|oracle|auth|allowedResourceTypes|unlisted|required|pkce|s256|withBase|published\.href|margin-notes)\b/i.test(
        inner,
      )
        ? full
        : '',
    )
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([;,.:])/g, '$1')
    .trim()
  if (compacted.length <= singleSentenceCap) return ensureSentenceEnding(compacted)
  return truncateCleanSentence(compacted, singleSentenceCap)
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

  const uniqueRequiredRoutes = [...new Set(requiredRoutes)]
  const uniqueOptionalRoutes = [...new Set(optionalRoutes)].filter(
    (r) => !uniqueRequiredRoutes.includes(r),
  )
  const summaryLines: string[] = []
  if (uniqueRequiredRoutes.length > 0 || uniqueOptionalRoutes.length > 0) {
    const extraParts: string[] = []
    if (uniqueOptionalRoutes.length > 0) {
      extraParts.push(`+${uniqueOptionalRoutes.length} optional`)
    }
    const suffix = extraParts.length > 0 ? ` (${extraParts.join(', ')})` : ''
    if (uniqueRequiredRoutes.length > 0) {
      summaryLines.push(`HTTP routes: ${uniqueRequiredRoutes.join(', ')}${suffix}.`)
    } else {
      summaryLines.push(`HTTP routes (optional): ${uniqueOptionalRoutes.join(', ')}.`)
    }
  }
  if (queryParams.length > 0) {
    const shown = queryParams.map((p) => `?${p}=`)
    summaryLines.push(`Query params: ${shown.join(', ')}.`)
  }
  return { lines: summaryLines, headings }
}

const JSDOC_BLOCK_TAG_LINE_RE =
  /^[ \t]*@(?:module|remarks|example|see|deprecated|since|public|internal|beta|alpha|packageDocumentation|param|returns?|throws?|category|license|author|copyright|version|default|defaultValue|link|todo|note|override|virtual|readonly|type|typedef|template)\b(?![/-])/i

function normalizeBehavioralGuaranteeKey(statement: string): string {
  return statement
    .toLowerCase()
    .replace(/[`*_]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[.:\s]+$/, '')
    .trim()
}

/**
 * Compute full-text + owning symbol/member identity deduplication keys for behavioral notes.
 * Never truncates to a fixed prefix (such as 72 chars), so distinct guarantees sharing a long
 * prefix remain distinct while exact duplicates with or without a symbol prefix collapse cleanly.
 */
/**
 * True when a scraped `OwnerType.propName: ...` note is already explicitly covered by the
 * package's own authored `### Behavioral Guarantees` (matching the exact property name plus
 * at least 2 shared domain tokens or status codes/string literals), avoiding redundant prose.
 */
function isPropNoteCoveredByAuthoredGuarantees(
  propNote: string,
  authoredNotes: readonly string[],
): boolean {
  if (authoredNotes.length === 0) return false
  const m = /^[A-Za-z_$][A-Za-z0-9_$]*\.([A-Za-z_$][A-Za-z0-9_$]*)\s*:\s*([\s\S]+)$/.exec(propNote)
  if (!m) return false
  const propName = m[1]!
  const body = m[2]!
  if (propName.length < 5) return false
  const propRe = new RegExp(`\\b${propName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)
  const bodyTokens = [
    ...new Set(
      (body.toLowerCase().match(/[a-z][a-z0-9_-]{4,}|\b[45]\d\d\b/g) ?? []).filter(
        (t) =>
          ![
            'when',
            'true',
            'false',
            'default',
            'defaults',
            'returns',
            'return',
            'instead',
            'without',
            'before',
            'after',
            'should',
            'would',
            'could',
            'about',
            'which',
            'where',
            'their',
            'there',
            'these',
            'those',
            'being',
            'value',
            'values',
          ].includes(t),
      ),
    ),
  ]
  for (const authored of authoredNotes) {
    if (!propRe.test(authored)) continue
    const lowAuth = authored.toLowerCase()
    let overlap = 0
    for (const tok of bodyTokens) {
      if (lowAuth.includes(tok)) {
        overlap++
        if (overlap >= 2) return true
      }
    }
  }
  return false
}

function canonicalBehaviorDedupKeys(
  statement: string,
  ownerIdentity?: string,
): { exactKey: string; bodyKey: string } {
  const clean = stripEmDashes(statement.replace(/^\s*[-*]\s+/, '').trim())
  const ownerPrefixMatch = /^([A-Za-z_$][A-Za-z0-9_$.]*)\s*:\s+([\s\S]+)$/.exec(clean)
  const owner = (ownerIdentity ?? ownerPrefixMatch?.[1] ?? '').trim().toLowerCase()
  const body = ownerPrefixMatch ? ownerPrefixMatch[2]! : clean
  const normBody = normalizeBehavioralGuaranteeKey(body)
  const normFull = normalizeBehavioralGuaranteeKey(clean)
  return {
    exactKey: `${owner}\0${normBody || normFull}`,
    bodyKey: normBody || normFull,
  }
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
 * True when a behavioral statement describes consequential authorization, privacy, validation,
 * or HTTP status distinctions (such as `400` unlisted `allowedResourceTypes` vs `404` denied
 * parent policy, non-author draft `404` vs published `403`, or `401` vs `403`).
 */
function isConsequentialAuthPrivacyGuarantee(text: string): boolean {
  const hasAuthStatus = /\b40[0134]\b/.test(text)
  const hasAuthPrivacyTerm =
    /\b(?:non-author|draft|private|forbidden|unauthenticated|unauthorized|access\s+policy|permission|visibility|oracle|owner-only|author-only|allowedResourceTypes|unlisted|resource\s+type|invalid\s+resource|bad\s+request|precedence)\b/i.test(
      text,
    )
  if (hasAuthStatus && hasAuthPrivacyTerm) return true
  const distinctAuthStatuses = new Set(text.match(/\b40[0134]\b/g) ?? [])
  return distinctAuthStatuses.size >= 2
}

/**
 * Compact verbose non-auth parentheticals (such as field-length limit lists) inside a long
 * consequential auth/privacy/HTTP-status guarantee when a caller specifies a tight explicit
 * budget, so `400`/`401`/`403`/`404` status and privacy distinctions are never truncated away.
 */
function compactConsequentialGuarantee(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  const compacted = text
    .replace(/\s*\(([^()]{45,})\)/g, (full, inner: string) =>
      /\b(?:400|401|403|404|non-author|draft|private|forbidden|oracle|auth|allowedResourceTypes|unlisted)\b/i.test(
        inner,
      )
        ? full
        : '',
    )
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([;,.:])/g, '$1')
    .trim()
  return formatCompleteBehaviorBullet(
    compacted,
    maxChars,
    Math.max(maxChars, BEHAVIOR_SINGLE_SENTENCE_MAX_CHARS),
  )
}

/**
 * Extract explicit bullets or short statements from a dedicated `Behavioral Guarantees`
 * or `Key Contracts` section in a README or module JSDoc, ignoring fenced code blocks,
 * terminating cleanly at JSDoc block tags, and preserving authored guarantees verbatim without
 * independent clipping while prioritizing consequential auth/privacy/HTTP-status distinctions first.
 */
const AUTHORED_GUARANTEES_HEADING_RE = /^(?:behavioral\s+guarantees|key\s+contracts)\b/i
const COMPACT_CONTRACT_HEADING_RE = /^compact\s+(?:[a-z0-9-]+\s+){0,3}contracts?\b/i

function extractStructuredBehavioralGuarantees(
  source: string,
  headingRe: RegExp = AUTHORED_GUARANTEES_HEADING_RE,
  allowColonLabelLine = true,
): string[] {
  if (!source) return []
  const lines = source.split('\n')
  const consequential: string[] = []
  const standard: string[] = []
  const seen = new Set<string>()
  let inFence = false
  let inGuaranteesLevel: number | null = null
  let currentParagraph: string[] = []
  let currentIndent: number | null = null
  let parentPrefix: { indent: number; label: string } | null = null

  const flushParagraph = (): void => {
    if (currentParagraph.length === 0) return
    const raw = currentParagraph.join(' ').trim()
    const paraIndent = currentIndent ?? 0
    currentParagraph = []
    currentIndent = null
    if (!raw) return
    if (/^[-•*]\s+\[\s*\]/.test(raw)) return
    const isBullet = /^[-•*]\s+/.test(raw)
    const cleaned = stripEmDashes(cleanDocProse(raw.replace(/^[-•*]\s+/, '')))
    if (cleaned.length < 12) return
    // Skip non-bullet intro sentences ending with ':' that introduce a following bullet list.
    if (!isBullet && /:\s*$/.test(cleaned)) {
      return
    }
    // Treat label-only parent bullets (e.g. `HTTP status precedence (createCommentRouter):`) as a
    // contextual prefix for immediately following indented sub-bullets instead of dropping them.
    if (/^[^:]{2,96}:\s*$/.test(cleaned)) {
      parentPrefix = { indent: paraIndent, label: cleaned.replace(/:\s*$/, '').trim() }
      return
    }
    let finalText = cleaned
    if (parentPrefix !== null && paraIndent > parentPrefix.indent) {
      finalText = `${parentPrefix.label}: ${cleaned}`
    } else if (parentPrefix !== null && paraIndent <= parentPrefix.indent) {
      parentPrefix = null
    }
    const isConsequential = isConsequentialAuthPrivacyGuarantee(finalText)
    const key = normalizeBehavioralGuaranteeKey(finalText)
    if (!seen.has(key)) {
      seen.add(key)
      if (isConsequential) consequential.push(finalText)
      else standard.push(finalText)
    }
  }

  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      flushParagraph()
      parentPrefix = null
      inFence = !inFence
      continue
    }
    if (inFence) continue

    if (JSDOC_BLOCK_TAG_LINE_RE.test(line)) {
      flushParagraph()
      parentPrefix = null
      inGuaranteesLevel = null
      continue
    }

    const headingMatch = /^(#{2,4})\s+(.+?)\s*#*\s*$/.exec(line)
    if (headingMatch) {
      flushParagraph()
      parentPrefix = null
      const level = headingMatch[1]!.length
      const title = headingMatch[2]!.replace(/[`*_]/g, '').trim()
      if (headingRe.test(title)) {
        inGuaranteesLevel = level
      } else if (inGuaranteesLevel !== null && level <= inGuaranteesLevel) {
        inGuaranteesLevel = null
      }
      continue
    }

    if (inGuaranteesLevel === null) {
      if (
        allowColonLabelLine &&
        /^\s*(?:behavioral\s+guarantees|key\s+contracts)\s*:\s*$/i.test(line)
      ) {
        inGuaranteesLevel = 99
      }
      continue
    }

    const indent = line.match(/^[ \t]*/)?.[0].replace(/\t/g, '  ').length ?? 0
    const trimmed = line.trim()
    if (!trimmed) {
      flushParagraph()
      parentPrefix = null
      continue
    }
    if (/^[|>]/.test(trimmed)) {
      flushParagraph()
      parentPrefix = null
      continue
    }
    if (/^[-•*]\s+/.test(trimmed)) {
      flushParagraph()
      currentIndent = indent
      currentParagraph.push(trimmed)
      continue
    }
    if (currentIndent === null) currentIndent = indent
    currentParagraph.push(trimmed)
  }
  flushParagraph()
  return [...consequential, ...standard]
}

/**
 * Extract concise installed-package runtime behavior notes directly from the installed
 * package's module-level JSDoc and README.md.
 *
 * When the package authors an explicit `Behavioral Guarantees` or `Key Contracts` section
 * (in README or module JSDoc), surfaces those guarantees directly in declared order without
 * mid-sentence `...` truncation. For non-root subpaths (for example `./annotated`), subpath
 * entry JSDoc and subpath README sections take strict precedence over generic parent prose.
 */
/** Strip H2 subpath sections (`## Foo (\`./subpath\`)`) from a root README so subpath Key Contracts never bleed into the root contract. */
function stripSubpathReadmeSections(readme: string): string {
  const lines = readme.split('\n')
  const out: string[] = []
  let inFence = false
  let skippingSubpath = false
  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence
      if (!skippingSubpath) out.push(line)
      continue
    }
    if (!inFence) {
      const h2 = /^##\s+(.+)$/.exec(line)
      if (h2) {
        const title = h2[1]!
        skippingSubpath =
          /`\.\/[a-z0-9._/-]+`/i.test(title) || /^subpath\s*:\s*\.\/[a-z0-9._/-]+/i.test(title)
      }
    }
    if (!skippingSubpath) out.push(line)
  }
  return out.join('\n')
}

function extractInstalledBehaviorNotes(
  entryFileText: string,
  readmeText: string | null,
  resourceHttpSummary?: { lines: string[]; headings: string[] },
  subpath = '.',
  subpathContextSymbols?: readonly string[],
  declarativeGuarantees?: readonly string[],
  options?: { skipFallbackProse?: boolean },
): { notes: string[]; hasAuthoredGuarantees: boolean; authoredCount: number } {
  const leadingComment = (entryFileText.match(/^\s*\/\*[\s\S]*?\*\//)?.[0] ?? '')
    .replace(/^\/\*\*?/, '')
    .replace(/\*\/$/, '')
    .replace(/^[ \t]*\*[ \t]?/gm, '')

  // Extract behavioral doc text: `@remarks` and module overview from module JSDoc (stopping at
  // subsequent JSDoc tags like `@module` or `@example`) + `## Injection Notes` & behavioral
  // subsections from README (stripping fenced code blocks so code comments/examples stay out).
  const remarksIdx = leadingComment.search(/^[ \t]*@remarks\b/im)
  const jsdocRemarks = extractJsdocRemarksSection(leadingComment)
  const jsdocOverview =
    remarksIdx >= 0
      ? (leadingComment.slice(0, remarksIdx).split(/^[ \t]*@example\b/im)[0] ?? '')
      : (leadingComment.split(/^[ \t]*@(?:example|module)\b/im)[0] ?? '')

  const cleanReadme = readmeText ? readmeText.replace(/^\s*<!--[\s\S]*?-->\s*/, '') : ''
  const isSubpath = subpath !== '.'
  const subpathReadmeSection =
    isSubpath && cleanReadme ? extractSubpathDocSection(cleanReadme, subpath) : null
  const scopedReadme = isSubpath
    ? subpathReadmeSection?.found && subpathReadmeSection.text
      ? subpathReadmeSection.text
      : ''
    : cleanReadme
      ? stripSubpathReadmeSections(cleanReadme)
      : ''

  const entryGuarantees = extractStructuredBehavioralGuarantees(
    `${jsdocOverview}\n\n${jsdocRemarks}`,
  )
  // The entry `.d.ts` is the authoritative source of truth from which README contract sections
  // are generated: prefer its authored guarantees when present so stale README copies never
  // duplicate live `.d.ts` guarantees.
  const readmeGuarantees =
    entryGuarantees.length > 0 ? [] : extractStructuredBehavioralGuarantees(scopedReadme)
  const entryCompactContracts = extractStructuredBehavioralGuarantees(
    `${jsdocOverview}\n\n${jsdocRemarks}`,
    COMPACT_CONTRACT_HEADING_RE,
    false,
  )
  const readmeCompactContracts =
    entryGuarantees.length > 0
      ? []
      : extractStructuredBehavioralGuarantees(scopedReadme, COMPACT_CONTRACT_HEADING_RE, false)
  const seenStructuredKeys = new Set<string>()
  const authoredGuarantees: string[] = []
  for (const g of [
    ...(declarativeGuarantees ?? []).map((item) => stripEmDashes(cleanDocProse(item))),
    ...entryGuarantees,
    ...readmeGuarantees,
  ]) {
    if (!g || g.length < 12 || /^[^:]{2,72}:\s*$/.test(g)) continue
    const key = normalizeBehavioralGuaranteeKey(g)
    if (seenStructuredKeys.has(key)) continue
    seenStructuredKeys.add(key)
    authoredGuarantees.push(g)
  }
  const structuredGuarantees: string[] = [...authoredGuarantees]
  for (const g of [...entryCompactContracts, ...readmeCompactContracts]) {
    if (!g || g.length < 12 || /^[^:]{2,72}:\s*$/.test(g)) continue
    const key = normalizeBehavioralGuaranteeKey(g)
    if (seenStructuredKeys.has(key)) continue
    seenStructuredKeys.add(key)
    structuredGuarantees.push(g)
  }
  const hasAuthoredGuarantees = authoredGuarantees.length > 0
  // For a subpath WITHOUT its own authored `Behavioral Guarantees` / `Key Contracts`, also merge
  // parent README guarantees that explicitly target this subpath or one of its exported
  // router/factory/option symbols (e.g. `createCommentRouter` or `/express` documented in root
  // README for `./express`), without leaking unrelated or redundant root summaries.
  if (isSubpath && cleanReadme && structuredGuarantees.length === 0) {
    const subToken = subpath.replace(/^\.\//, '').toLowerCase()
    const genericSubpathSymbols = new Set(['types', 'index', 'default', 'options', 'routes'])
    const contextSymbolRegexes = [
      ...new Set(
        (subpathContextSymbols ?? [])
          .map((s) => s.toLowerCase())
          .filter((s) => s.length >= 4 && !genericSubpathSymbols.has(s)),
      ),
    ].map((tok) => new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`))
    const subWordRe =
      subToken.length >= 3
        ? new RegExp(`\\b${subToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)
        : null
    const parentGuarantees = [
      ...extractStructuredBehavioralGuarantees(cleanReadme),
      // Also inspect explicit `## Compact Contract` bullets when present in parent README.
      ...(() => {
        const compactMatch = /(?:^|\n)##\s+Compact\s+Contract\b([\s\S]*?)(?=\n##\s+|$)/i.exec(
          cleanReadme,
        )
        if (!compactMatch?.[1]) return []
        return extractStructuredBehavioralGuarantees(`## Behavioral Guarantees\n${compactMatch[1]}`)
      })(),
    ]
    for (const g of parentGuarantees) {
      const low = g.toLowerCase()
      const matchesSubpathExplicit =
        subToken.length > 0 &&
        (low.includes(`/${subToken}`) ||
          low.includes(`./${subToken}`) ||
          Boolean(subWordRe?.test(low)))
      const matchesContextSymbol = contextSymbolRegexes.some((re) => re.test(low))
      if (matchesSubpathExplicit || matchesContextSymbol) {
        const key = normalizeBehavioralGuaranteeKey(g)
        if (!seenStructuredKeys.has(key)) {
          seenStructuredKeys.add(key)
          structuredGuarantees.push(g)
        }
      }
    }
  }

  let readmeBehaviorText = ''
  let readmeTokenText = ''
  const detailHeadings: string[] = []
  if (scopedReadme) {
    // Capture headings for on-demand detail pointers.
    let inFence = false
    const lines = scopedReadme.split('\n')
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
      /(?:behavioral\s+guarantees|key\s+contracts|compact\s+(?:[a-z0-9-]+\s+){0,3}contracts?|prop\s+contracts?|runtime\s+contract|styling|custom\s+propert|layout\s+geometry|css\s+(?:var|token|custom|propert)|theming|selector|browser\s+behavior|behavior|interaction|lifecycle|alignment|injection\s+notes|http\s+status|access\s+policy|auth(?:entication|orization)?|privacy|permissions?|security|validation\s+limit)/i
    const detailedTopicHeadingRe = /^(?:detailed|extended|full|complete)\b/i
    const boilerplateHeadingRe =
      /^(?:installation|requirements|dependencies|license|api|exports|functions|types|interfaces|constants|classes|metadata|related\s+packages|quick\s+start|extended\s+examples?|examples?)$/i
    const markdownTableRe = /^\|[^\n]+\|\s*\n\|[\s:|-]+\|/m
    for (let s = 0; s < sectionStarts.length; s++) {
      const sec = sectionStarts[s]!
      const nextLine =
        sectionStarts.slice(s + 1).find((later) => later.level <= sec.level)?.line ?? lines.length
      const secBody = lines.slice(sec.line + 1, nextLine).join('\n')
      const cleanSecTitle = sec.title.replace(/[`*_]/g, '').trim()
      const matchesHeading = behaviorHeadingRe.test(cleanSecTitle)
      const isDetailedTopic = detailedTopicHeadingRe.test(cleanSecTitle)
      const hasTokenOrSelectorTable =
        !matchesHeading &&
        !boilerplateHeadingRe.test(cleanSecTitle) &&
        markdownTableRe.test(secBody) &&
        /(?:--[a-z][a-z0-9-]{2,}|\bdata-[a-z][a-z0-9-]{2,}\b)/i.test(secBody)
      if (!matchesHeading && !hasTokenOrSelectorTable) continue
      // Detailed/extended sections (e.g. `## Detailed Browser Behavior Contract`) stay on-demand
      // topics: scan them ONLY for compact CSS/DOM token inventories and heading pointers, never
      // scraping their prose into default contracts.
      readmeTokenText += `\n${sec.title}\n${secBody}\n`
      if (!isDetailedTopic && !boilerplateHeadingRe.test(cleanSecTitle)) {
        readmeBehaviorText += `\n${sec.title}\n${secBody}\n`
      }
      if (
        cleanSecTitle.toLowerCase() !== 'injection notes' &&
        !AUTHORED_GUARANTEES_HEADING_RE.test(cleanSecTitle) &&
        !COMPACT_CONTRACT_HEADING_RE.test(cleanSecTitle) &&
        !detailHeadings.includes(sec.title)
      ) {
        detailHeadings.push(sec.title)
      }
    }
  }

  const stripFences = (src: string): string => src.replace(/```[\s\S]*?```/g, '')
  const behaviorCorpus = stripFences(`${jsdocRemarks}\n${readmeBehaviorText}\n${jsdocOverview}`)
  const tokenCorpus = stripFences(
    `${jsdocRemarks}\n${readmeTokenText || readmeBehaviorText}\n${jsdocOverview}`,
  )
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
  if (!behaviorCorpus.trim() && !tokenCorpus.trim() && notes.length === 0) {
    return { notes: [], hasAuthoredGuarantees: false, authoredCount: 0 }
  }
  const structuredNoteCount = notes.length

  // 1. CSS custom properties (`--*`) + styling ordering / breakpoint notes.
  const cssVars: string[] = []
  const cssVarRe = /(?:^|[\s`(|,])(--[a-z][a-z0-9-]{2,})(?=$|[\s`),.;:|])/gm
  let cm: RegExpExecArray | null
  while ((cm = cssVarRe.exec(tokenCorpus)) !== null) {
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
      /\b(?:css|custom propert|stylesheet|:root|breakpoint)\b/i.test(tokenCorpus))
  if (hasStylingContext) {
    const shown = cssVars.slice(0, 10)
    const more = cssVars.length > shown.length ? ` (+${cssVars.length - shown.length} more)` : ''
    const extras: string[] = []
    if (/before\s+your\s+site(?:'s)?\s+css/i.test(tokenCorpus)) {
      extras.push('include base CSS before site CSS')
    }
    const bpMatch =
      tokenCorpus.match(/\bbreakpoint[^.\n]{0,30}?(\d{3,4}px)/i) ??
      tokenCorpus.match(/(\d{3,4}px)\b[^.\n]{0,30}?breakpoint/i)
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
  while ((dm = dataAttrRe.exec(tokenCorpus)) !== null) {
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
  if (!hasAuthoredGuarantees) {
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
    const sorted = [...statusMap.entries()].sort(([a], [b]) => Number(a) - Number(b))
    const entries = sorted.map(([code, clause]) => {
      const cleanClause = clause
        .replace(/\.\.\.$/, '')
        .replace(
          /(?:\s+(?:and|or|the|a|an|to|of|with|for|in|on|from|by|as|that|which|is|are))+$/i,
          '',
        )
        .replace(/[,;:\s-]+$/, '')
        .trim()
      return `${code} (${cleanClause || `HTTP ${code}`})`
    })
    notes.push(`HTTP statuses: ${entries.join('; ')}.`)
  }

  // 4. Concise built-in runtime interactions, constraints, and resource defaults/policies.
  //    Skip heuristic prose scoring when explicit `Behavioral Guarantees` were already authored
  //    or when caller requested a pure type/interface declaration.
  if (!hasAuthoredGuarantees && !options?.skipFallbackProse) {
    const bulletCandidates: Array<{
      score: number
      text: string
      normKey: string
      tokens: Set<string>
      order: number
    }> = []
    // Parse markdown list items line-by-line, terminating cleanly at blank lines, headings,
    // tables, or the next bullet so a single bullet never swallows subsequent README sections.
    const rawBullets: string[] = []
    let curBullet: string[] = []
    const flushBullet = (): void => {
      if (curBullet.length > 0) {
        rawBullets.push(curBullet.join(' ').trim())
        curBullet = []
      }
    }
    for (const rawLine of behaviorCorpus.split('\n')) {
      const trimmed = rawLine.trim()
      if (!trimmed || /^#{1,6}\s/.test(trimmed) || /^\|/.test(trimmed)) {
        flushBullet()
        continue
      }
      if (/^[-•*]\s+/.test(trimmed)) {
        flushBullet()
        curBullet.push(trimmed)
        continue
      }
      if (curBullet.length > 0 && /^[ \t]{2,}\S/.test(rawLine)) {
        curBullet.push(trimmed)
      } else {
        flushBullet()
      }
    }
    flushBullet()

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
      // Skip requirements/dependency bullets like `- @molecule/app-i18n ^1.0.1` or `@molecule/api-secrets`
      if (/^[-•*]\s+`?@molecule\/[^\s`]+`?(?:\s+\^?\d|\s*$|\s+Config\b)/i.test(trimmed)) continue
      if (/^[-•*]\s+\[\s*\]/.test(trimmed)) continue // skip @e2e checklists
      const cleaned = cleanDocProse(trimmed.replace(/^[-•*]\s+/, ''))
      if (cleaned.length < 25) continue
      // Skip API parameter/return descriptions harvested from README API sections.
      if (
        /^(?:options|params|input|config|props|returns?|parameters?)\s*:/i.test(cleaned) ||
        /\bReturns:\s+[A-Z]/.test(cleaned)
      ) {
        continue
      }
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
        const text = stripEmDashes(cleaned)
        bulletCandidates.push({
          score,
          text,
          normKey: normalizeBehavioralGuaranteeKey(text),
          tokens: bulletTokenize(text),
          order: bulletOrder++,
        })
      }
    }
    bulletCandidates.sort((a, b) => b.score - a.score || a.order - b.order)
    const pickedBehaviors: Array<{ text: string; normKey: string; tokens: Set<string> }> = []
    for (const cand of bulletCandidates) {
      if (seenStructuredKeys.has(cand.normKey)) continue
      const isDuplicate = pickedBehaviors.some((prev) => {
        if (prev.normKey === cand.normKey) return true
        const minSize = Math.min(prev.tokens.size, cand.tokens.size)
        if (minSize === 0) return false
        let overlap = 0
        for (const tok of cand.tokens) {
          if (prev.tokens.has(tok)) overlap++
        }
        return overlap / minSize >= 0.72
      })
      if (isDuplicate) continue
      pickedBehaviors.push({ text: cand.text, normKey: cand.normKey, tokens: cand.tokens })
    }
    for (let i = 0; i < pickedBehaviors.length; i++) {
      const line = i === 0 ? `Behavior: ${pickedBehaviors[i]!.text}` : pickedBehaviors[i]!.text
      notes.push(line)
    }
  }

  // Only emit detail section hints when substantive behavioral signals were found.
  if (notes.length === 0) {
    return { notes: [], hasAuthoredGuarantees, authoredCount: 0 }
  }

  const authoredCount =
    structuredNoteCount + (hasStylingContext ? 1 : 0) + (dataAttrs.length > 0 ? 1 : 0)
  const bounded: string[] = notes.map((line) => stripEmDashes(line))
  if (detailHeadings.length > 0) {
    const fittedHeadings = detailHeadings.slice(0, 6).map((h) => JSON.stringify(stripEmDashes(h)))
    if (fittedHeadings.length > 0) {
      bounded.push(`Full tables: sections [${fittedHeadings.join(', ')}].`)
    }
  }
  return { notes: bounded, hasAuthoredGuarantees, authoredCount }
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
/** Lightweight registry package metadata used for cross-package missing-symbol owner lookups. */
export interface RegistrySymbolMetaLike {
  exports?: readonly string[]
  implements?: string
  framework?: string
  stack?: string
  type?: string
  runtimeDependencies?: readonly string[]
  replacedBy?: string
  selection?: string
  ui?: { hidden?: boolean }
}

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
  /** Optional registry packages metadata for cross-package missing-symbol owner lookup. */
  registryPackages?: Readonly<Record<string, RegistrySymbolMetaLike>>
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
        doc: extractExplicitMemberDoc(ts, checker, prop),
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
    ownMethods.length + ownProperties.length > OWN_MEMBER_INDEX_THRESHOLD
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

  while (queue.length > 0) {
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
    for (const mName of memberOrder) {
      for (const sig of sigsByMember.get(mName) ?? []) {
        if (sig) signatures.push(sig)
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
  const referencesMode: PackageDocReferencesMode =
    request.references === 'transitive' ? 'transitive' : 'default'
  const maxDepth = Math.min(
    CONTRACT_HARD_MAX_DEPTH,
    Math.max(1, request.maxDepth ?? CONTRACT_DEFAULT_MAX_DEPTH),
  )
  const maxReferencedTypes = Math.min(
    CONTRACT_HARD_MAX_REFERENCED_TYPES,
    Math.max(0, request.maxReferencedTypes ?? CONTRACT_DEFAULT_MAX_REFERENCED_TYPES),
  )
  const maxAutoSymbols = Math.max(
    1,
    Math.min(256, request.maxAutoSymbols ?? CONTRACT_DEFAULT_MAX_AUTO_SYMBOLS),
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

  const pkgJsonDigest = sha256Text(JSON.stringify(pkgJson)).slice(0, 12)
  const readmeDigest = installedReadme?.sha256 ? installedReadme.sha256.slice(0, 12) : ''
  const baseContentDigest = [
    loaded.contentHash,
    pkgJsonDigest,
    ...(readmeDigest ? [readmeDigest] : []),
    ...(overlayDigest ? [overlayDigest] : []),
  ].join(':')
  // Scope contract cache strictly by (fromDir, packageName, version, resolvedSubpath, source, selectors, contentDigest).
  // Re-verify installed companion status per workspace so workspace A and workspace B never alias.
  const manifestRelForCache = collectManifestPackageRelations(pkgJson, spec.packageName)
  const workspaceCompanionsStamp = [...manifestRelForCache.keys()]
    .sort()
    .map((dep) => {
      const r = resolveInstalledPackageRoot(dep, fromDir, io)
      if (!r) return `${dep}:0`
      const v = readConfinedPackageJson(r, io)?.version
      return `${dep}:${typeof v === 'string' ? v : '1'}`
    })
    .join(',')
  const contentDigest = workspaceCompanionsStamp
    ? `${baseContentDigest}:${sha256Text(workspaceCompanionsStamp).slice(0, 10)}`
    : baseContentDigest
  const scopeKey = buildDocScopeKey({
    packageName: spec.packageName,
    version,
    resolvedSubpath: spec.subpath,
    source: resolvedSource,
    selectors: {
      symbols: request.symbols,
      members: request.members,
      ...(referencesMode !== 'default' ? { references: referencesMode } : {}),
    },
    contentDigest,
  })
  const requestFingerprint = JSON.stringify({
    fromDir,
    prioritySymbols: request.prioritySymbols ?? null,
    maxAutoSymbols,
    references: referencesMode,
    maxDepth,
    maxReferencedTypes,
    wiring: request.wiring ?? null,
    example: request.example ?? null,
    readmeHash: installedReadme?.sha256 ?? null,
    workspaceCompanionsStamp,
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

  // Build verified priority signals from declarative subpath metadata, explicit caller hints,
  // and installed Quick Start / @example imports.
  const subpathContractMeta = extractSubpathContractMetadata(
    pkgJson,
    entryFile.getFullText(),
    spec.subpath,
  )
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
  if (subpathContractMeta.symbols?.length) {
    subpathContractMeta.symbols.forEach((symName, idx) => registerPriority(symName, 'caller', idx))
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
    const crossSubpathSubpathByExport = new Map<string, string>()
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
            ...(request.references ? { references: request.references } : {}),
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
        // suggestions and replacements surface real matches from other subpaths.
        for (const subExp of subContract.allExports) {
          if (!exportMap.has(subExp) && !crossSubpathExports.has(subExp)) {
            crossSubpathExports.set(subExp, subContract.importPath)
            crossSubpathSubpathByExport.set(subExp, candSub)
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

    const inferExportKind = (name: string): ContractSymbolKind | undefined => {
      const sym = exportMap.get(name)
      if (!sym) return undefined
      const resolved = resolveAliasSafe(ts, checker, sym)
      const decls = resolved.declarations ?? []
      if (decls.some((d) => ts.isFunctionDeclaration(d))) {
        return /^use[A-Z]/.test(name) ? 'hook' : /^[A-Z]/.test(name) ? 'component' : 'function'
      }
      if (decls.some((d) => ts.isClassDeclaration(d))) return 'class'
      if (decls.some((d) => ts.isInterfaceDeclaration(d))) return 'interface'
      if (decls.some((d) => ts.isTypeAliasDeclaration(d))) return 'type'
      if (decls.some((d) => ts.isEnumDeclaration(d))) return 'enum'
      if (decls.some((d) => ts.isVariableDeclaration(d))) {
        const vt = checker.getTypeOfSymbolAtLocation(resolved, entryFile)
        if (vt.getCallSignatures().length > 0) {
          return /^use[A-Z]/.test(name) ? 'hook' : /^[A-Z]/.test(name) ? 'component' : 'function'
        }
        return 'const'
      }
      return undefined
    }

    const candidateInputs: MissingSymbolCandidateInput[] = [
      ...allExports.map((name) => ({
        name,
        kind: inferExportKind(name),
        importPath: spec.importPath,
      })),
      ...[...crossSubpathExports.entries()].map(([name, importPath]) => ({
        name,
        importPath,
      })),
    ]

    const buildRelevantExportIndex = (rankedNames: readonly string[], limit = 10): string[] => {
      const out: string[] = []
      const pushName = (name: string): void => {
        if (out.length >= limit || FRAMEWORK_PLUMBING_TYPE_NAMES.has(name)) return
        const subImp = crossSubpathExports.get(name)
        const formatted =
          subImp && subImp.startsWith(`${spec.packageName}/`)
            ? `./${subImp.slice(spec.packageName.length + 1)}: ${name}`
            : name
        if (!out.includes(formatted)) out.push(formatted)
      }
      for (const n of rankedNames) pushName(n)
      // Prefer primary callables/hooks/components before helper types in fallback index.
      const prioritizedLocal = [...allExports].sort((a, b) => {
        const ka = inferExportKind(a)
        const kb = inferExportKind(b)
        const ca =
          ka === 'function' || ka === 'hook' || ka === 'component' || ka === 'class' ? 0 : 1
        const cb =
          kb === 'function' || kb === 'hook' || kb === 'component' || kb === 'class' ? 0 : 1
        return ca - cb || a.localeCompare(b)
      })
      for (const n of prioritizedLocal) pushName(n)
      for (const n of crossSubpathExports.keys()) pushName(n)
      return out
    }

    const resolveReplacementContract = (
      candName: string,
      ambiguous: boolean,
    ): ContractMissingReplacement | undefined => {
      const subPath = crossSubpathSubpathByExport.get(candName)
      if (subPath && allowCrossSubpathFallback) {
        const subRep = resolvePackageContractInternal(
          {
            name: spec.packageName,
            subpath: subPath,
            symbols: [candName],
            ...(requestedMembers ? { members: requestedMembers } : {}),
            ...(request.references ? { references: request.references } : {}),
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
        const sym = subRep.symbols[0]
        if (!sym || sym.declarations.length === 0) return undefined
        const directRefs = subRep.referencedTypes.filter(
          (r) => !FRAMEWORK_PLUMBING_TYPE_NAMES.has(r.name),
        )
        return {
          name: sym.name,
          importPath: sym.importPath,
          kind: sym.kind,
          declarations: sym.declarations,
          ...(sym.selectedMembers?.length ? { selectedMembers: sym.selectedMembers } : {}),
          ...(sym.missingMembers?.length ? { missingMembers: sym.missingMembers } : {}),
          ...(sym.inheritedGroups?.length ? { inheritedGroups: sym.inheritedGroups } : {}),
          ...(directRefs.length > 0 ? { referencedTypes: directRefs } : {}),
          ...(ambiguous ? { ambiguous: true } : {}),
        }
      }
      const rawSym = exportMap.get(candName)
      if (!rawSym) return undefined
      const targetSym = resolveAliasSafe(ts, checker, rawSym)
      const printed = printSymbolDeclarations(ts, checker, candName, targetSym, entryFile)
      if (printed.declarations.length === 0) return undefined
      const repDirectRefs: ContractReferencedType[] = []
      const repTargetRefs: tsTypes.Symbol[] = []
      const repSeenTypes = new Set<tsTypes.Type>()
      const repSymType = printed.typeOnly
        ? checker.getDeclaredTypeOfSymbol(targetSym)
        : checker.getTypeOfSymbolAtLocation(targetSym, entryFile)
      let repSelectedMembers: ContractMemberSummary[] | undefined
      let repMissingMembers: string[] | undefined
      let repInheritedGroups: ContractInheritedGroup[] | undefined

      if (requestedMembers && requestedMembers.length > 0) {
        const memberTargetTypes: tsTypes.Type[] = []
        if (printed.kind === 'component') {
          const propsType = extractComponentPropsType(ts, checker, repSymType, entryFile)
          if (propsType) memberTargetTypes.push(propsType)
        } else if (printed.kind === 'function' || printed.kind === 'hook') {
          for (const sig of repSymType.getCallSignatures()) {
            memberTargetTypes.push(unwrapPromiseType(checker, sig.getReturnType()))
          }
        } else {
          memberTargetTypes.push(repSymType)
        }
        if (memberTargetTypes.length > 0) {
          const memberRes = resolveRequestedMembersAcrossTypes(
            ts,
            checker,
            memberTargetTypes,
            requestedMembers,
            entryFile,
            packageRoots,
            repTargetRefs,
            repSeenTypes,
          )
          if (memberRes.selected.length > 0) repSelectedMembers = memberRes.selected
          if (memberRes.missing.length > 0) repMissingMembers = memberRes.missing
        }
      } else if (printed.kind === 'function' || printed.kind === 'hook') {
        for (const sig of repSymType.getCallSignatures()) {
          for (const param of sig.parameters) {
            const pt = checker.getTypeOfSymbolAtLocation(param, entryFile)
            collectTypeReferences(
              ts,
              checker,
              pt,
              entryFile,
              packageRoots,
              repTargetRefs,
              repSeenTypes,
            )
          }
          const rt = unwrapPromiseType(checker, sig.getReturnType())
          collectTypeReferences(
            ts,
            checker,
            rt,
            entryFile,
            packageRoots,
            repTargetRefs,
            repSeenTypes,
          )
        }
      } else if (printed.kind === 'component') {
        const propsType = extractComponentPropsType(ts, checker, repSymType, entryFile)
        if (propsType) {
          collectTypeReferences(
            ts,
            checker,
            propsType,
            entryFile,
            packageRoots,
            repTargetRefs,
            repSeenTypes,
          )
        }
      } else {
        if (printed.kind === 'interface') {
          const inh = resolveInterfaceInheritanceSummary(
            ts,
            checker,
            targetSym,
            repSymType,
            entryFile,
            packageRoots,
            realPkgRoot,
          )
          if (inh.inheritedGroups?.length) repInheritedGroups = inh.inheritedGroups
        }
        if ((repSymType.flags & ts.TypeFlags.Object) !== 0) {
          try {
            for (const base of checker.getBaseTypes(repSymType as tsTypes.InterfaceType)) {
              collectTypeReferences(
                ts,
                checker,
                base,
                entryFile,
                packageRoots,
                repTargetRefs,
                repSeenTypes,
              )
            }
          } catch (_error) {
            // Non-interface object types have no base types.
          }
        }
        for (const prop of checker.getPropertiesOfType(repSymType)) {
          const pt = checker.getTypeOfSymbolAtLocation(prop, entryFile)
          collectTypeReferences(
            ts,
            checker,
            pt,
            entryFile,
            packageRoots,
            repTargetRefs,
            repSeenTypes,
          )
        }
      }

      // Run semantically bounded type closure for the replacement (cycle-safe via ts.Symbol identity).
      // When `requestedMembers` is active, never expand a large fluent owner/ancestor interface
      // (such as `UIClassMapPrimitives` returned by `when(...)`) into dozens of unrelated types.
      const isLargeMethodIfaceForRep = (sym: tsTypes.Symbol, symType: tsTypes.Type): boolean => {
        if (
          !sym.declarations?.some((d) => ts.isInterfaceDeclaration(d) || ts.isClassDeclaration(d))
        ) {
          return false
        }
        const ps = checker.getPropertiesOfType(symType)
        if (ps.length <= 20) return false
        let callableCount = 0
        const sample = ps.slice(0, 24)
        for (const p of sample) {
          const pt = checker.getTypeOfSymbolAtLocation(p, entryFile)
          if (propHasCallbackType(ts, pt)) callableCount++
        }
        return callableCount / sample.length >= 0.5
      }
      const isLiteralUnionSymForRep = (sym: tsTypes.Symbol): boolean => {
        const decls = sym.declarations ?? []
        if (decls.some((d) => ts.isEnumDeclaration(d))) return true
        const alias = decls.find((d): d is tsTypes.TypeAliasDeclaration =>
          ts.isTypeAliasDeclaration(d),
        )
        if (!alias) return false
        const raw = alias.getText()
        if (raw.length > 0 && raw.length <= 3_200 && isLiteralUnionOrEnumDeclaration(raw)) {
          return true
        }
        return collectLiteralUnionInfo(ts, checker.getDeclaredTypeOfSymbol(sym))
          .isDiscriminatedUnion
      }
      const visitedRepSyms = new Set<tsTypes.Symbol>([targetSym])
      const repQueue: Array<{ sym: tsTypes.Symbol; depth: number; expand: boolean }> = []
      const enqueueRepRef = (raw: tsTypes.Symbol, depth: number, expand = true): void => {
        if (depth > maxDepth) return
        const resolvedRef = resolveAliasSafe(ts, checker, raw)
        const refName = resolvedRef.getName()
        if (
          !refName ||
          visitedRepSyms.has(resolvedRef) ||
          FRAMEWORK_PLUMBING_TYPE_NAMES.has(refName) ||
          isSkippedLibrarySymbol(ts, resolvedRef, packageRoots, realPkgRoot)
        ) {
          return
        }
        const refType = checker.getDeclaredTypeOfSymbol(resolvedRef)
        if (
          referencesMode !== 'transitive' &&
          requestedMembers &&
          requestedMembers.length > 0 &&
          isLargeMethodIfaceForRep(resolvedRef, refType)
        ) {
          // Fluent return to a huge ancestor interface (e.g. `UIClassMapPrimitives`) stays a named reference.
          return
        }
        visitedRepSyms.add(resolvedRef)
        repQueue.push({ sym: resolvedRef, depth, expand })
      }
      for (const refRaw of repTargetRefs) {
        enqueueRepRef(
          refRaw,
          1,
          referencesMode === 'transitive' || !isLargeMethodIfaceForRep(targetSym, repSymType),
        )
      }

      while (repQueue.length > 0 && repDirectRefs.length < maxReferencedTypes) {
        const { sym: resolvedRef, depth, expand } = repQueue.shift()!
        const refName = resolvedRef.getName()
        const decl = resolvedRef.declarations?.[0]
        if (!decl) continue
        const refPrinted = printSymbolDeclarations(ts, checker, refName, resolvedRef, entryFile)
        const declText = refPrinted.declarations.join('\n')
        if (!declText) continue
        const refOwner = ownerPackageOfFile(decl.getSourceFile().fileName, packageRoots)
        const refOwnerPkg = refOwner?.name ?? spec.packageName
        const refSubpath =
          refOwner && refOwner.root === realPkgRoot
            ? decl.getSourceFile().fileName === entryFile.fileName
              ? spec.subpath
              : '.'
            : '.'
        const refVersion =
          refOwner?.version ?? (refOwner?.root === realPkgRoot ? version : undefined)
        const refSourceDigest = sha256Text(decl.getSourceFile().getFullText()).slice(0, 16)
        repDirectRefs.push({
          name: refName,
          packageName: refOwnerPkg,
          subpath: refSubpath,
          ...(refVersion ? { version: refVersion } : {}),
          sourceDigest: refSourceDigest,
          declaration: declText,
          depth,
        })
        if (depth < maxDepth && expand) {
          const nextRefs: tsTypes.Symbol[] = []
          const nextSeen = new Set<tsTypes.Type>()
          const refType = checker.getDeclaredTypeOfSymbol(resolvedRef)
          if ((refType.flags & ts.TypeFlags.Object) !== 0) {
            try {
              for (const base of checker.getBaseTypes(refType as tsTypes.InterfaceType)) {
                collectTypeReferences(
                  ts,
                  checker,
                  base,
                  entryFile,
                  packageRoots,
                  nextRefs,
                  nextSeen,
                )
              }
            } catch (_error) {
              // Ignore non-interface base types.
            }
          }
          for (const prop of checker.getPropertiesOfType(refType)) {
            const pt = checker.getTypeOfSymbolAtLocation(prop, entryFile)
            const isOpt = (prop.flags & ts.SymbolFlags.Optional) !== 0
            if (
              referencesMode !== 'transitive' &&
              isOpt &&
              !collectLiteralUnionInfo(ts, pt).isDiscriminatedUnion
            ) {
              continue
            }
            collectTypeReferences(ts, checker, pt, entryFile, packageRoots, nextRefs, nextSeen)
          }
          if (referencesMode === 'transitive' && resolvedRef.declarations) {
            collectAstTypeRefsAndUnresolved(
              ts,
              checker,
              resolvedRef.declarations,
              packageRoots,
              nextRefs,
              new Set<string>(),
            )
          }
          for (const child of nextRefs) {
            const rChild = resolveAliasSafe(ts, checker, child)
            if (
              referencesMode === 'transitive' ||
              depth < 1 ||
              isLiteralUnionSymForRep(rChild) ||
              rChild.declarations?.some((d) => ts.isTypeAliasDeclaration(d))
            ) {
              enqueueRepRef(child, depth + 1, referencesMode === 'transitive')
            } else {
              enqueueRepRef(child, depth + 1, false)
            }
          }
        }
      }

      const memberLiteralHints: string[] = []
      if (repMissingMembers?.length && repDirectRefs.length > 0) {
        for (const miss of repMissingMembers) {
          const escaped = miss.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          const litRe = new RegExp(`['"]${escaped}['"]`)
          const matchedRef = repDirectRefs.find(
            (r) => isLiteralUnionOrEnumDeclaration(r.declaration) && litRe.test(r.declaration),
          )
          if (matchedRef) {
            memberLiteralHints.push(
              `"${miss}" is a literal value in ${matchedRef.name} (not a separate method on ${candName}).`,
            )
          }
        }
      }

      return {
        name: candName,
        importPath: spec.importPath,
        kind: printed.kind,
        declarations: printed.declarations,
        ...(repSelectedMembers?.length ? { selectedMembers: repSelectedMembers } : {}),
        ...(repMissingMembers?.length ? { missingMembers: repMissingMembers } : {}),
        ...(memberLiteralHints.length > 0 ? { memberLiteralHints } : {}),
        ...(repInheritedGroups?.length ? { inheritedGroups: repInheritedGroups } : {}),
        ...(repDirectRefs.length > 0 ? { referencedTypes: repDirectRefs } : {}),
        ...(ambiguous ? { ambiguous: true } : {}),
      }
    }

    const missingSymbolOwners =
      remainingMissing.length > 0
        ? resolveMissingSymbolOwners(remainingMissing, spec.packageName, {
            fromDir,
            overlayDir: configuredOverlayDir,
            fsImpl: io,
            registryPackages: options.registryPackages,
            conditions,
          })
        : {}

    for (const reqName of remainingMissing) {
      const externalOwners = missingSymbolOwners[reqName]
      if (externalOwners && externalOwners.length > 0) {
        const primary = externalOwners[0]!
        diagnostics.push({
          code: 'missing_symbol',
          target: reqName,
          message: `Export "${reqName}" was not found in ${spec.importPath}; exported by ${primary.importPath}.`,
          externalOwners,
        })
        continue
      }
      const ranked = rankMissingSymbolCandidates(reqName, candidateInputs, 5)
      const closest = ranked.slice(0, 3).map((candidate) => {
        const subImportPath = crossSubpathExports.get(candidate.name)
        return subImportPath ? `${candidate.name} (${subImportPath})` : candidate.name
      })
      const best = ranked[0]
      const second = ranked[1]
      const hasReplacement = Boolean(best && best.score >= 0.45)
      const ambiguous =
        !hasReplacement ||
        Boolean(second && best && second.score >= best.score * 0.78) ||
        Boolean(best && best.score < 0.72)
      const replacement =
        hasReplacement && best ? resolveReplacementContract(best.name, ambiguous) : undefined
      const relevantExports = ambiguous
        ? buildRelevantExportIndex(
            ranked.map((r) => r.name),
            10,
          )
        : undefined
      diagnostics.push({
        code: 'missing_symbol',
        target: reqName,
        message: `Export "${reqName}" was not found in ${spec.importPath}.`,
        suggestions: closest,
        ...(replacement ? { replacement } : {}),
        ...(relevantExports && relevantExports.length > 0 ? { relevantExports } : {}),
      })
    }
  } else {
    // Honor explicitly curated subpath contract symbol lists (2+ valid exports) on bare reads so
    // testing-only fixtures don't pad production bare contracts; otherwise auto-select highest-value exports.
    const curatedSymbols = (subpathContractMeta.symbols ?? []).filter((name) => exportMap.has(name))
    if (request.maxAutoSymbols === undefined && curatedSymbols.length >= 2) {
      chosenNames = curatedSymbols.slice(0, maxAutoSymbols)
    } else {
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
  }

  const chosenSet = new Set(chosenNames)
  const omittedExports = allExports.filter((n) => !chosenSet.has(n))

  // Track BFS queue of referenced types & already-visited symbols.
  // Carry explicit follow-reason (`RefFollowReason`) and `isInput` through the work queue so
  // default mode enforces a semantic depth-1 boundary with explicit exceptions for:
  //   1. Required construction inputs (`required_input`)
  //   2. Alias & inheritance resolution (`inheritance_or_alias`)
  //   3. Explicitly requested members (`explicit_member`)
  //   4. Discriminated union branches & necessary literal unions (`discriminated_arm`, `literal_union`)
  // while leaving optional nested configuration as named references and external provider protocols
  // as import references (unless `references: "transitive"` is requested).
  type RefFollowReason =
    | 'direct'
    | 'explicit_member'
    | 'inheritance_or_alias'
    | 'required_input'
    | 'discriminated_arm'
    | 'literal_union'
    | 'transitive'

  interface RefQueueEntry {
    symbol: tsTypes.Symbol
    depth: number
    expandChildren: boolean
    reason: RefFollowReason
    isInput: boolean
    importOnly?: boolean
  }

  const rootTargets = new Set<tsTypes.Symbol>()
  const visitedRefSymbols = new Map<
    tsTypes.Symbol,
    { depth: number; expandChildren: boolean; isInput: boolean; importOnly: boolean }
  >()
  const refQueue: RefQueueEntry[] = []
  const plumbingRefQueue: RefQueueEntry[] = []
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
      // Do not treat an external provider protocol (e.g. `AIProvider` in `aiProvider?: AIProvider | string`)
      // as an internal callback/hook to drop: those should emit an `import type` pointer instead.
      const armSym = arm.symbol ? resolveAliasSafe(ts, checker, arm.symbol) : undefined
      if (armSym) {
        const armDecl = armSym.declarations?.[0]
        const armOwner = armDecl
          ? (ownerPackageOfFile(armDecl.getSourceFile().fileName, packageRoots)?.name ??
            spec.packageName)
          : spec.packageName
        if (isExternalProviderProtocolSymbol(armSym, armOwner)) continue
      }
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

  const isCallbackAliasSymbol = (sym: tsTypes.Symbol): boolean => {
    const decl = sym.declarations?.find((d): d is tsTypes.TypeAliasDeclaration =>
      ts.isTypeAliasDeclaration(d),
    )
    if (!decl) return false
    if (ts.isFunctionTypeNode(decl.type)) return true
    if (ts.isUnionTypeNode(decl.type)) {
      return decl.type.types.some((arm) => ts.isFunctionTypeNode(arm))
    }
    return false
  }

  const isLiteralUnionOrEnumSymbol = (sym: tsTypes.Symbol): boolean => {
    const decls = sym.declarations ?? []
    if (decls.some((d) => ts.isEnumDeclaration(d))) return true
    const alias = decls.find((d): d is tsTypes.TypeAliasDeclaration => ts.isTypeAliasDeclaration(d))
    if (!alias) return false
    const raw = alias.getText()
    if (raw.length > 0 && raw.length <= 3_200 && isLiteralUnionOrEnumDeclaration(raw)) return true
    const declaredType = checker.getDeclaredTypeOfSymbol(sym)
    return collectLiteralUnionInfo(ts, declaredType).isDiscriminatedUnion
  }

  const isDiscriminatedUnionAliasSymbol = (sym: tsTypes.Symbol): boolean => {
    const decl = sym.declarations?.find((d): d is tsTypes.TypeAliasDeclaration =>
      ts.isTypeAliasDeclaration(d),
    )
    if (!decl || !ts.isUnionTypeNode(decl.type)) return false
    const arms = decl.type.types
    if (arms.length < 2 || arms.length > 4) return false
    // Exclude unions containing callback functions or generic map/record wrappers
    // (e.g. `Record<...> | ReadonlyMap<...> | Resolver`).
    for (const arm of arms) {
      if (ts.isFunctionTypeNode(arm)) return false
      if (ts.isTypeReferenceNode(arm)) {
        const refName = arm.typeName.getText()
        if (
          /^(?:Record|ReadonlyMap|Map|Set|ReadonlySet|Promise|Array|ReadonlyArray)$/.test(refName)
        ) {
          return false
        }
        const armSym = checker.getSymbolAtLocation(arm.typeName)
        if (armSym && isCallbackAliasSymbol(resolveAliasSafe(ts, checker, armSym))) return false
      }
    }
    // Check that the union has >= 2 object arms sharing a literal discriminant property
    // (e.g. `available: true | false`, `ok: true | false`, `kind: ...`, `type: ...`, `status: ...`).
    const declared = checker.getDeclaredTypeOfSymbol(sym)
    if (!declared.isUnion()) return false
    const objArms = declared.types.filter(
      (t) =>
        (t.flags & ts.TypeFlags.Object) !== 0 &&
        t.getCallSignatures().length === 0 &&
        checker.getPropertiesOfType(t).length > 0,
    )
    if (objArms.length < 2) return false
    const sharedProps = checker.getPropertiesOfType(objArms[0]!).slice(0, 16)
    for (const p of sharedProps) {
      const pName = p.getName()
      const litVals = new Set<string>()
      let litCount = 0
      for (const arm of objArms) {
        const ap = arm.getProperty(pName)
        if (!ap || (ap.flags & ts.SymbolFlags.Optional) !== 0) continue
        const at = checker.getTypeOfSymbolAtLocation(ap, entryFile)
        if (isLiteralMemberType(ts, at)) {
          litCount++
          litVals.add(formatTypeClean(ts, checker, at, entryFile))
        }
      }
      if (litCount >= 2 && litVals.size >= 2) return true
    }
    return false
  }

  /** Collect `Target` from `interface X extends ..., Pick<Target, K>` heritage clauses without leaking `Omit<...>`. */
  const collectPickedHeritageTargets = (
    decls: readonly tsTypes.Declaration[] | undefined,
    out: tsTypes.Symbol[],
  ): void => {
    if (!decls) return
    for (const d of decls) {
      if (!ts.isInterfaceDeclaration(d) || !d.heritageClauses) continue
      for (const hc of d.heritageClauses) {
        for (const expr of hc.types) {
          if (expr.expression.getText() !== 'Pick' || !expr.typeArguments?.length) continue
          const firstArg = expr.typeArguments[0]!
          if (!ts.isTypeReferenceNode(firstArg)) continue
          const sym = checker.getSymbolAtLocation(firstArg.typeName)
          if (!sym) continue
          const resolved = resolveAliasSafe(ts, checker, sym)
          if (!isSkippedLibrarySymbol(ts, resolved, packageRoots, realPkgRoot)) {
            out.push(resolved)
          }
        }
      }
    }
  }

  const isCompactTypeAliasSymbol = (sym: tsTypes.Symbol): boolean => {
    if (isLiteralUnionOrEnumSymbol(sym) || isDiscriminatedUnionAliasSymbol(sym)) return true
    const decl = sym.declarations?.find((d): d is tsTypes.TypeAliasDeclaration =>
      ts.isTypeAliasDeclaration(d),
    )
    if (!decl) return false
    if (ts.isTypeLiteralNode(decl.type) && decl.type.members.length > 4) return false
    const raw = decl.getText()
    return raw.length > 0 && raw.length <= 240
  }

  const isLargeMethodInterfaceSymbol = (sym: tsTypes.Symbol, symType: tsTypes.Type): boolean => {
    if (!sym.declarations?.some((d) => ts.isInterfaceDeclaration(d) || ts.isClassDeclaration(d))) {
      return false
    }
    const ps = checker.getPropertiesOfType(symType)
    if (ps.length <= 20) return false
    let callableCount = 0
    const sample = ps.slice(0, 24)
    for (const p of sample) {
      const pt = checker.getTypeOfSymbolAtLocation(p, entryFile)
      if (propHasCallbackType(ts, pt)) callableCount++
    }
    return callableCount / sample.length >= 0.5
  }

  const NON_PROTOCOL_DATA_TYPE_RE =
    /(?:Props|Result|Return|State|Options|Config|Settings|Params|Context|Input|Output|Item|Entry|Event|Meta|Summary|Record|Info|Data|Payload|Response|Request|Spec|Schema|Policy|Filter|Selection|Change|Auth|Stats|Span|Turn|Node|Block|Section|Post|Note|Kind|Asset|Link|Route)$/
  const PROTOCOL_SERVICE_NAME_RE =
    /(?:Provider|Client|Adapter|Transport|Driver|Store|Cache|Logger|Reader|Writer|Service|Engine|Queue|Pool|Session|Summarizer|Renderer|Runner|Manager|Registry|Broker|Dispatcher|Handler|Gateway|Bridge|Connector|Validator|Parser|Serializer|Compiler|Resolver|Fetcher|Loader|Signer|Verifier|Hasher|Cipher|Mailer|Notifier|Scheduler|Tracker|Monitor|Tracer|Profiler|Meter|Collector|Exporter|Importer|Processor|Pipeline|Executor|Orchestrator|Controller|Coordinator)$/

  const isExternalProviderProtocolSymbol = (sym: tsTypes.Symbol, ownerPkgName: string): boolean => {
    if (ownerPkgName === spec.packageName) return false
    const name = sym.getName()
    if (NON_PROTOCOL_DATA_TYPE_RE.test(name)) return false
    const decls = sym.declarations ?? []
    const isIfaceOrClass = decls.some(
      (d) => ts.isInterfaceDeclaration(d) || ts.isClassDeclaration(d),
    )
    if (!isIfaceOrClass) return false
    let methodCount = 0
    let totalMembers = 0
    for (const d of decls) {
      if (ts.isInterfaceDeclaration(d)) {
        for (const m of d.members) {
          totalMembers++
          if (ts.isMethodSignature(m) || ts.isCallSignatureDeclaration(m)) {
            methodCount++
          }
        }
      } else if (ts.isClassDeclaration(d)) {
        for (const m of d.members) {
          totalMembers++
          if (ts.isMethodDeclaration(m)) methodCount++
        }
      }
    }
    if (methodCount === 0) return false
    return (
      PROTOCOL_SERVICE_NAME_RE.test(name) || (totalMembers > 0 && methodCount / totalMembers >= 0.4)
    )
  }

  const isPrimitiveOrLiteralLeafType = (type: tsTypes.Type, depth = 0): boolean => {
    if (depth > 2) return false
    const primitiveMask =
      ts.TypeFlags.StringLike |
      ts.TypeFlags.NumberLike |
      ts.TypeFlags.BooleanLike |
      ts.TypeFlags.BigIntLike |
      ts.TypeFlags.Undefined |
      ts.TypeFlags.Null |
      ts.TypeFlags.Void |
      ts.TypeFlags.Never |
      ts.TypeFlags.Unknown |
      ts.TypeFlags.Any
    if ((type.flags & primitiveMask) !== 0) return true
    if (type.isUnion()) {
      return type.types.every((arm) => isPrimitiveOrLiteralLeafType(arm, depth + 1))
    }
    const symName = type.symbol?.getName()
    if (symName === 'Array' || symName === 'ReadonlyArray') {
      const args = checker.getTypeArguments(type as tsTypes.TypeReference)
      return args.length === 1 && isPrimitiveOrLiteralLeafType(args[0]!, depth + 1)
    }
    if (type.symbol && isLiteralUnionOrEnumSymbol(resolveAliasSafe(ts, checker, type.symbol))) {
      return true
    }
    return false
  }

  const isCompactRequiredLeafSymbol = (sym: tsTypes.Symbol): boolean => {
    const decls = sym.declarations ?? []
    if (!decls.some((d) => ts.isInterfaceDeclaration(d) || ts.isTypeAliasDeclaration(d))) {
      return false
    }
    const symType = checker.getDeclaredTypeOfSymbol(sym)
    const ps = checker.getPropertiesOfType(symType)
    if (ps.length === 0 || ps.length > 4) return false
    let hasRequired = false
    for (const p of ps) {
      if ((p.flags & ts.SymbolFlags.Optional) === 0) hasRequired = true
      const pt = checker.getTypeOfSymbolAtLocation(p, entryFile)
      if (!isPrimitiveOrLiteralLeafType(pt)) return false
    }
    return hasRequired
  }

  const enqueueRef = (
    sym: tsTypes.Symbol,
    depth: number,
    expandChildren = true,
    allowOneHopPastDepth = false,
    reason: RefFollowReason = referencesMode === 'transitive' ? 'transitive' : 'direct',
    isInput = false,
    importOnly = false,
  ): string | null => {
    const resolved = resolveAliasSafe(ts, checker, sym)
    if (rootTargets.has(resolved)) return null
    if (isSkippedLibrarySymbol(ts, resolved, packageRoots, realPkgRoot)) return null
    const name = resolved.getName()
    const isLeafUnion = isLiteralUnionOrEnumSymbol(resolved)
    const existing = visitedRefSymbols.get(resolved)
    if (existing) {
      const upgradedFromImport = existing.importOnly && !importOnly
      const upgradedExpand = expandChildren && !existing.expandChildren && depth <= maxDepth
      const upgradedInput = isInput && !existing.isInput && depth <= maxDepth
      if (upgradedFromImport || upgradedExpand || upgradedInput) {
        if (upgradedFromImport) existing.importOnly = false
        if (upgradedExpand) existing.expandChildren = true
        if (upgradedInput) existing.isInput = true
        existing.depth = Math.min(existing.depth, depth)
        if (!FRAMEWORK_PLUMBING_TYPE_NAMES.has(name)) {
          if (upgradedInput) expandedChildSymbols.delete(resolved)
          if (upgradedFromImport || !expandedChildSymbols.has(resolved)) {
            refQueue.push({
              symbol: resolved,
              depth: existing.depth,
              expandChildren: existing.expandChildren,
              reason,
              isInput: existing.isInput,
              importOnly: existing.importOnly,
            })
          }
        }
      }
      return name
    }
    // Allow leaf literal unions / enums and direct discriminated-union arm shapes one hop past
    // `maxDepth` (e.g. `IconName` -> `ComponentIconName`, `AnnotatedPublishedSummary` -> its arms)
    // so callers get complete union branches and valid literals on first read.
    const canBypassDepth = (isLeafUnion || allowOneHopPastDepth) && depth <= maxDepth + 1
    if (depth > maxDepth && !canBypassDepth) {
      if (
        expandChildren &&
        (referencesMode === 'transitive' ||
          request.maxDepth !== undefined ||
          reason === 'required_input' ||
          reason === 'inheritance_or_alias')
      ) {
        depthStoppedTypes.add(name)
      }
      return null
    }
    const effectiveExpand = importOnly || depth > maxDepth ? false : expandChildren
    visitedRefSymbols.set(resolved, {
      depth,
      expandChildren: effectiveExpand,
      isInput,
      importOnly,
    })
    const entry: RefQueueEntry = {
      symbol: resolved,
      depth,
      expandChildren: effectiveExpand,
      reason,
      isInput,
      ...(importOnly ? { importOnly: true } : {}),
    }
    if (FRAMEWORK_PLUMBING_TYPE_NAMES.has(name)) {
      plumbingRefQueue.push({ ...entry, expandChildren: false })
    } else if (!importOnly && isCompactTypeAliasSymbol(resolved)) {
      // Place compact direct type aliases, discriminated unions, and literal unions/enums ahead of
      // heavier object interfaces at the same depth so `maxReferencedTypes` never starves them.
      const insertAt = refQueue.findIndex(
        (item) =>
          item.depth > depth || (item.depth === depth && !isCompactTypeAliasSymbol(item.symbol)),
      )
      if (insertAt === -1) {
        refQueue.push(entry)
      } else {
        refQueue.splice(insertAt, 0, entry)
      }
    } else {
      refQueue.push(entry)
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
    const symOwnerSubpath =
      primaryDecl && ownerPkg && ownerPkg.root === realPkgRoot
        ? primaryDecl.getSourceFile().fileName === entryFile.fileName
          ? spec.subpath
          : '.'
        : '.'
    const symSourceDigest = primaryDecl
      ? sha256Text(primaryDecl.getSourceFile().getFullText()).slice(0, 16)
      : undefined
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
      ownerSubpath: symOwnerSubpath,
      ...(symSourceDigest ? { sourceDigest: symSourceDigest } : {}),
      ...(requestedSymbols ? { requested: true } : {}),
    }

    // Collect referenced types & inspect callable/component/mapped shapes.
    const symType = typeOnly
      ? checker.getDeclaredTypeOfSymbol(target)
      : checker.getTypeOfSymbolAtLocation(target, entryFile)

    const discoveredRefs: tsTypes.Symbol[] = []
    const shallowLiteralRefs: tsTypes.Symbol[] = []
    const inputRefs: tsTypes.Symbol[] = []
    const inheritanceRefs: tsTypes.Symbol[] = []
    const optionalOnlyRefs: tsTypes.Symbol[] = []
    const importOnlyRefs: tsTypes.Symbol[] = []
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
              const isOptProp = (prop.flags & ts.SymbolFlags.Optional) !== 0
              if (
                referencesMode !== 'transitive' &&
                isOptProp &&
                !collectLiteralUnionInfo(ts, pType).isDiscriminatedUnion
              ) {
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
                collectTypeReferences(
                  ts,
                  checker,
                  pType,
                  entryFile,
                  packageRoots,
                  inputRefs,
                  seenTypes,
                )
              }
            }
            // Enqueue named `*Props` types with `inheritance_or_alias` so full Molecule
            // inheritance chains (`ReactFormProps -> FormProps -> BaseProps -> ElementProps`)
            // resolve completely in one pass.
            for (const refSym of propsTypeRefs) inheritanceRefs.push(refSym)
          } else {
            for (const refSym of propsTypeRefs) inheritanceRefs.push(refSym)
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
      const skippedWideUnionRefs = new Set<tsTypes.Symbol>()
      const seenReturnTypes = new Set<tsTypes.Type>()

      for (const sig of callSigs) {
        const hasRequiredParam = sig.parameters.some((p) => !isOptionalParameterSymbol(p))
        for (const param of sig.parameters) {
          const pType = checker.getTypeOfSymbolAtLocation(param, entryFile)
          const isOptParam = isOptionalParameterSymbol(param)
          const nonNullishUnionArms = pType.isUnion()
            ? pType.types.filter(
                (t) =>
                  (t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Void)) ===
                    0 &&
                  (t.flags & ts.TypeFlags.Object) !== 0 &&
                  t.getCallSignatures().length === 0,
              )
            : []
          const isWidePolymorphicObjectUnion =
            referencesMode !== 'transitive' && nonNullishUnionArms.length >= 5
          if (isWidePolymorphicObjectUnion) {
            // Wide polymorphic input unions (e.g. a formatter/recorder accepting 6+ result shapes
            // produced by other APIs) do not require expanding every arm and its nested tree on
            // bare reads; on targeted reads keep direct alias or non-expanding arms only.
            const armTmp: tsTypes.Symbol[] = []
            collectTypeReferences(
              ts,
              checker,
              pType,
              entryFile,
              packageRoots,
              armTmp,
              new Set<tsTypes.Type>(),
            )
            for (const armSym of armTmp) {
              skippedWideUnionRefs.add(resolveAliasSafe(ts, checker, armSym))
            }
            if (pType.aliasSymbol) {
              const resolvedAlias = resolveAliasSafe(ts, checker, pType.aliasSymbol)
              if (!isSkippedLibrarySymbol(ts, resolvedAlias, packageRoots, realPkgRoot)) {
                optionalOnlyRefs.push(resolvedAlias)
              }
            } else if (requestedSymbols) {
              for (const armSym of armTmp) optionalOnlyRefs.push(armSym)
            }
          } else if (isOptParam && hasRequiredParam) {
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
        discoveredRefs.push(...returnRefs)
        inputRefs.push(...paramRefs)
      } else {
        inputRefs.push(...paramRefs)
        discoveredRefs.push(...returnRefs)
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
              isExpandableTypeAlias(
                ts,
                checker,
                resolveAliasSafe(ts, checker, primaryRet.aliasSymbol),
              ),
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
          const reqSet = new Set(
            [...discoveredRefs, ...inputRefs].map((s) => resolveAliasSafe(ts, checker, s)),
          )
          for (const refSym of astRefs) {
            const resolved = resolveAliasSafe(ts, checker, refSym)
            if (
              (optOnlySet.has(resolved) || skippedWideUnionRefs.has(resolved)) &&
              !reqSet.has(resolved)
            ) {
              continue
            }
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
          if (kind === 'type' && isExpandableTypeAlias(ts, checker, target) && props.length > 0) {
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
                const baseAliasName = base.aliasSymbol?.getName()
                if (baseAliasName === 'Pick' || baseAliasName === 'Omit') continue
                collectTypeReferences(
                  ts,
                  checker,
                  base,
                  entryFile,
                  packageRoots,
                  inheritanceRefs,
                  seenTypes,
                )
              }
            } catch (_error) {
              // Non-interface object types have no base types.
            }
          }
          collectPickedHeritageTargets(target.declarations, inheritanceRefs)
          const isLargeMethodRoot =
            referencesMode !== 'transitive' && isLargeMethodInterfaceSymbol(target, symType)
          const isOptionsLikeRoot = OPTIONS_LIKE_TYPE_NAME_RE.test(exportName)
          const skippedRootOptCallbackSyms = new Set<tsTypes.Symbol>()
          for (const prop of props) {
            const pType = checker.getTypeOfSymbolAtLocation(prop, entryFile)
            const isOpt = (prop.flags & ts.SymbolFlags.Optional) !== 0
            if (isLargeMethodRoot) {
              // Retain the full declaration of large method-bearing interfaces (e.g.
              // `UIClassMapPrimitives`) and keep only directly referenced literal token unions /
              // enums by default rather than expanding 70+ unrelated nested option objects.
              const propRefsTmp: tsTypes.Symbol[] = []
              collectTypeReferences(
                ts,
                checker,
                pType,
                entryFile,
                packageRoots,
                propRefsTmp,
                new Set<tsTypes.Type>(),
              )
              for (const pr of propRefsTmp) {
                const resolvedPr = resolveAliasSafe(ts, checker, pr)
                if (isLiteralUnionOrEnumSymbol(resolvedPr)) {
                  shallowLiteralRefs.push(resolvedPr)
                }
              }
              continue
            }
            if (referencesMode !== 'transitive' && isOpt) {
              const propName = prop.getName()
              const isCallbackProp =
                (isOptionsLikeRoot ||
                  /^(?:hooks?|callbacks?|handlers?|listeners?|on[A-Z]|before[A-Z]|after[A-Z])/.test(
                    propName,
                  )) &&
                isCallbackOrHooksType(pType)
              if (isCallbackProp) {
                const tmpCb: tsTypes.Symbol[] = []
                collectTypeReferences(
                  ts,
                  checker,
                  pType,
                  entryFile,
                  packageRoots,
                  tmpCb,
                  new Set<tsTypes.Type>(),
                )
                for (const s of tmpCb)
                  skippedRootOptCallbackSyms.add(resolveAliasSafe(ts, checker, s))
                continue
              }
              if (!collectLiteralUnionInfo(ts, pType).isDiscriminatedUnion) {
                const optPropSyms: tsTypes.Symbol[] = []
                collectTypeReferences(
                  ts,
                  checker,
                  pType,
                  entryFile,
                  packageRoots,
                  optPropSyms,
                  seenOptionalTypes,
                )
                for (const os of optPropSyms) {
                  const rOs = resolveAliasSafe(ts, checker, os)
                  const osDecl = rOs.declarations?.[0]
                  const osOwner = osDecl
                    ? (ownerPackageOfFile(osDecl.getSourceFile().fileName, packageRoots)?.name ??
                      spec.packageName)
                    : spec.packageName
                  if (isExternalProviderProtocolSymbol(rOs, osOwner)) {
                    importOnlyRefs.push(rOs)
                  } else if (isLiteralUnionOrEnumSymbol(rOs)) {
                    discoveredRefs.push(rOs)
                  } else {
                    optionalOnlyRefs.push(rOs)
                  }
                }
                continue
              }
            }
            collectTypeReferences(
              ts,
              checker,
              pType,
              entryFile,
              packageRoots,
              isOptionsLikeRoot && !isOpt ? inputRefs : discoveredRefs,
              seenTypes,
            )
          }
          if (target.declarations && !isLargeMethodRoot) {
            const astTypeRefs: tsTypes.Symbol[] = []
            collectAstTypeRefsAndUnresolved(
              ts,
              checker,
              target.declarations,
              packageRoots,
              astTypeRefs,
              unresolvedTypes,
            )
            const optSet = new Set(
              [...optionalOnlyRefs, ...importOnlyRefs].map((s) => resolveAliasSafe(ts, checker, s)),
            )
            const reqSet = new Set(
              [...discoveredRefs, ...inputRefs, ...inheritanceRefs].map((s) =>
                resolveAliasSafe(ts, checker, s),
              ),
            )
            for (const astRef of astTypeRefs) {
              const resolvedAst = resolveAliasSafe(ts, checker, astRef)
              if (skippedRootOptCallbackSyms.has(resolvedAst)) continue
              if (optSet.has(resolvedAst) && !reqSet.has(resolvedAst)) continue
              if (kind === 'type' || kind === 'class') {
                inheritanceRefs.push(astRef)
              } else {
                discoveredRefs.push(astRef)
              }
            }
          }
        }
      }
    }

    const directRefNames: string[] = []
    const isRequestedMembersScope = Boolean(requestedMembers && requestedMembers.length > 0)
    const enqueueDirect = (
      refSym: tsTypes.Symbol,
      expandChildren: boolean,
      reason: RefFollowReason,
      isInputFlag: boolean,
      importOnlyFlag = false,
    ): void => {
      const resolved = resolveAliasSafe(ts, checker, refSym)
      const rDecl = resolved.declarations?.[0]
      const rOwnerPkg = rDecl
        ? (ownerPackageOfFile(rDecl.getSourceFile().fileName, packageRoots)?.name ??
          spec.packageName)
        : spec.packageName
      if (
        referencesMode !== 'transitive' &&
        isRequestedMembersScope &&
        isLargeMethodInterfaceSymbol(resolved, checker.getDeclaredTypeOfSymbol(resolved))
      ) {
        return
      }
      if (
        referencesMode !== 'transitive' &&
        isExternalProviderProtocolSymbol(resolved, rOwnerPkg)
      ) {
        const isImplementedCore =
          Boolean(request.wiring?.implements) && request.wiring!.implements === rOwnerPkg
        if (importOnlyFlag || (!isImplementedCore && reason !== 'inheritance_or_alias')) {
          const refName = enqueueRef(resolved, 1, false, false, reason, false, true)
          if (refName && !directRefNames.includes(refName)) directRefNames.push(refName)
          return
        }
        // Core interface implemented by this package (e.g. `AIProvider` in `api-ai-deepseek`):
        // include its compact depth-1 signature without expanding nested protocol wire types.
        const refName = enqueueRef(resolved, 1, false, false, reason, false, false)
        if (refName && !directRefNames.includes(refName)) directRefNames.push(refName)
        return
      }
      const refName = enqueueRef(
        resolved,
        1,
        expandChildren,
        false,
        reason,
        isInputFlag,
        importOnlyFlag,
      )
      if (refName && !directRefNames.includes(refName)) directRefNames.push(refName)
    }

    for (const refSym of inheritanceRefs) {
      enqueueDirect(
        refSym,
        true,
        'inheritance_or_alias',
        kind === 'component' || kind === 'interface',
      )
    }
    for (const refSym of inputRefs) {
      enqueueDirect(
        refSym,
        true,
        isRequestedMembersScope ? 'explicit_member' : 'required_input',
        true,
      )
    }
    for (const refSym of shallowLiteralRefs) {
      enqueueDirect(refSym, false, 'literal_union', false)
    }
    for (const refSym of discoveredRefs) {
      enqueueDirect(
        refSym,
        true,
        isRequestedMembersScope
          ? 'explicit_member'
          : isDiscriminatedUnionAliasSymbol(resolveAliasSafe(ts, checker, refSym))
            ? 'discriminated_arm'
            : 'direct',
        false,
      )
    }
    for (const refSym of optionalOnlyRefs) {
      enqueueDirect(
        refSym,
        referencesMode === 'transitive',
        referencesMode === 'transitive' ? 'transitive' : 'direct',
        false,
      )
    }
    for (const refSym of importOnlyRefs) {
      enqueueDirect(refSym, false, 'direct', false, true)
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

  // Enqueue declarative subpath-bound priority related types (when present on this subpath)
  // at depth 1 so package authors can guarantee key companion types surface on first read.
  const priorityRelatedTypes: string[] = []
  if (subpathContractMeta.relatedTypes?.length) {
    for (const relTypeName of subpathContractMeta.relatedTypes) {
      const relSym = exportMap.get(relTypeName)
      if (!relSym) continue
      const enqueuedName = enqueueRef(relSym, 1, false)
      if (enqueuedName && !priorityRelatedTypes.includes(enqueuedName)) {
        priorityRelatedTypes.push(enqueuedName)
      }
    }
  }

  // BFS semantically bounded type-following (depth 1 -> maxDepth, bounded by maxReferencedTypes).
  // Process all domain types before framework plumbing types so plumbing never steals domain slots.
  const referencedTypes: ContractReferencedType[] = []
  const emittedRefIndexBySymbol = new Map<tsTypes.Symbol, number>()
  const cappedTypes: string[] = []

  while (refQueue.length > 0 || plumbingRefQueue.length > 0) {
    const isPlumbing = refQueue.length === 0
    const next = isPlumbing ? plumbingRefQueue.shift()! : refQueue.shift()!
    const refSym = next.symbol
    const refName = refSym.getName()
    const decl = refSym.declarations?.[0]
    if (!decl) continue
    const refOwner = ownerPackageOfFile(decl.getSourceFile().fileName, packageRoots)
    const refPackageName = refOwner?.name ?? spec.packageName
    const refSubpath =
      refOwner && refOwner.root === realPkgRoot
        ? decl.getSourceFile().fileName === entryFile.fileName
          ? spec.subpath
          : '.'
        : '.'
    const refVersion = refOwner?.version ?? (refOwner?.root === realPkgRoot ? version : undefined)
    const refSourceDigest = sha256Text(decl.getSourceFile().getFullText()).slice(0, 16)
    const existingIdx = emittedRefIndexBySymbol.get(refSym)
    const upgradingFromImport =
      existingIdx !== undefined &&
      Boolean(referencedTypes[existingIdx]?.importOnly) &&
      !next.importOnly
    if (existingIdx === undefined || upgradingFromImport) {
      if (existingIdx === undefined && referencedTypes.length >= maxReferencedTypes) {
        cappedTypes.push(refName)
        continue
      }
      let nextRecord: ContractReferencedType
      if (next.importOnly) {
        nextRecord = {
          name: refName,
          packageName: refPackageName,
          subpath: refSubpath,
          ...(refVersion ? { version: refVersion } : {}),
          sourceDigest: refSourceDigest,
          declaration: '',
          depth: next.depth,
          importOnly: true,
        }
      } else {
        const refType = checker.getDeclaredTypeOfSymbol(refSym)
        const props = checker.getPropertiesOfType(refType)
        const hasIndexedAccessInDecl = refSym.declarations?.some((d) =>
          /\[\s*['"][^'"]+['"]\s*\]/.test(d.getText()),
        )

        let printedDecl: string
        let omittedMembers: string[] | undefined
        let omittedMemberCount: number | undefined

        // If this referenced type uses indexed access (e.g. `I18nProvider['formatDate']`)
        // OR is a mapped/utility alias, render its concrete checker-resolved members cleanly;
        // otherwise emit the complete comment-free declaration verbatim.
        const isIface = refSym.declarations?.some((d) => ts.isInterfaceDeclaration(d)) ?? false
        if (
          (isIface && hasIndexedAccessInDecl) ||
          (isExpandableTypeAlias(ts, checker, refSym) && props.length > 0)
        ) {
          const formatted = formatObjectMembersDeclaration(ts, checker, refName, props, entryFile, {
            filterDomBoilerplate: true,
          })
          printedDecl = formatted.declaration
          if (formatted.omittedMemberCount > 0) {
            omittedMembers = formatted.omittedMembers
            omittedMemberCount = formatted.omittedMemberCount
          }
        } else {
          const rawPrinted = printSymbolDeclarations(ts, checker, refName, refSym, entryFile)
          printedDecl = rawPrinted.declarations.join('\n')
        }

        const refNote = extractConciseNotes(ts, checker, refSym)[0]
        nextRecord = {
          name: refName,
          packageName: refPackageName,
          subpath: refSubpath,
          ...(refVersion ? { version: refVersion } : {}),
          sourceDigest: refSourceDigest,
          declaration: printedDecl,
          depth: next.depth,
          ...(omittedMemberCount ? { omittedMembers, omittedMemberCount } : {}),
          ...(refNote ? { note: refNote } : {}),
        }
      }
      if (existingIdx !== undefined) {
        referencedTypes[existingIdx] = nextRecord
      } else {
        emittedRefIndexBySymbol.set(refSym, referencedTypes.length)
        referencedTypes.push(nextRecord)
      }
    }

    // Do not transitively expand children of deprioritized framework plumbing types, import-only
    // external provider references, or external provider protocols in default mode.
    if (isPlumbing || next.importOnly || expandedChildSymbols.has(refSym)) continue
    if (
      referencesMode !== 'transitive' &&
      isExternalProviderProtocolSymbol(refSym, refPackageName)
    ) {
      continue
    }

    const refType = checker.getDeclaredTypeOfSymbol(refSym)
    const props = checker.getPropertiesOfType(refType)

    if (!next.expandChildren) {
      // Even on depth-1 non-expanding edges, surface directly referenced literal unions/enums
      // and `extends` bases so valid literals and inherited members are never lost.
      const optLeafRefs: tsTypes.Symbol[] = []
      const optLeafSeen = new Set<tsTypes.Type>()
      if ((refType.flags & ts.TypeFlags.Object) !== 0) {
        try {
          for (const base of checker.getBaseTypes(refType as tsTypes.InterfaceType)) {
            const baseAliasName = base.aliasSymbol?.getName()
            if (baseAliasName === 'Pick' || baseAliasName === 'Omit') continue
            const baseRefs: tsTypes.Symbol[] = []
            collectTypeReferences(
              ts,
              checker,
              base,
              entryFile,
              packageRoots,
              baseRefs,
              new Set<tsTypes.Type>(),
            )
            for (const b of baseRefs) {
              enqueueRef(b, next.depth + 1, true, false, 'inheritance_or_alias', next.isInput)
            }
          }
        } catch (_error) {
          // Non-interface type.
        }
      }
      const pickedBases: tsTypes.Symbol[] = []
      collectPickedHeritageTargets(refSym.declarations, pickedBases)
      for (const pb of pickedBases) {
        enqueueRef(pb, next.depth + 1, true, false, 'inheritance_or_alias', next.isInput)
      }
      for (const prop of props) {
        const pType = checker.getTypeOfSymbolAtLocation(prop, entryFile)
        if (!collectLiteralUnionInfo(ts, pType).isDiscriminatedUnion) continue
        collectTypeReferences(ts, checker, pType, entryFile, packageRoots, optLeafRefs, optLeafSeen)
      }
      if (refSym.declarations) {
        const astOptRefs: tsTypes.Symbol[] = []
        collectAstTypeRefsAndUnresolved(
          ts,
          checker,
          refSym.declarations,
          packageRoots,
          astOptRefs,
          unresolvedTypes,
        )
        for (const a of astOptRefs) {
          const resolvedA = resolveAliasSafe(ts, checker, a)
          if (isLiteralUnionOrEnumSymbol(resolvedA)) optLeafRefs.push(resolvedA)
        }
      }
      for (const leaf of optLeafRefs) {
        const resolvedLeaf = resolveAliasSafe(ts, checker, leaf)
        if (isLiteralUnionOrEnumSymbol(resolvedLeaf)) {
          enqueueRef(resolvedLeaf, next.depth + 1, false, true, 'literal_union', false)
        }
      }
      continue
    }
    expandedChildSymbols.add(refSym)

    const isDiscriminatedAlias = isDiscriminatedUnionAliasSymbol(refSym)
    const isCallbackAlias = isCallbackAliasSymbol(refSym)
    const isAliasDecl =
      !isCallbackAlias && Boolean(refSym.declarations?.some((d) => ts.isTypeAliasDeclaration(d)))

    // Queue next-depth references according to follow-reason policy:
    //   - `references: "transitive"`: full reachable graph (up to maxDepth)
    //   - `references: "default"`: follow ONLY:
    //       1. Inheritance (`extends` bases) & non-callback alias targets (`inheritance_or_alias`)
    //       2. Discriminated union arms (`discriminated_arm`)
    //       3. Literal unions & enums (`literal_union`)
    //       4. Required construction inputs (`required_input`) on input types, compact required
    //          leaves on targeted depth-1 inputs or depth-1 results, and import-only pointers
    //          for optional external provider protocols (`aiProvider?: AIProvider`).
    const baseChildRefs: tsTypes.Symbol[] = []
    const requiredChildRefs: tsTypes.Symbol[] = []
    const optionalChildRefs: tsTypes.Symbol[] = []
    const skippedHookChildRefs = new Set<tsTypes.Symbol>()
    const childSeen = new Set<tsTypes.Type>()
    const optionalChildSeen = new Set<tsTypes.Type>()

    if ((refType.flags & ts.TypeFlags.Object) !== 0) {
      try {
        for (const base of checker.getBaseTypes(refType as tsTypes.InterfaceType)) {
          const baseAliasName = base.aliasSymbol?.getName()
          if (baseAliasName === 'Pick' || baseAliasName === 'Omit') continue
          collectTypeReferences(
            ts,
            checker,
            base,
            entryFile,
            packageRoots,
            baseChildRefs,
            childSeen,
          )
        }
      } catch (_error) {
        // Not an interface/class with base types.
      }
    }
    collectPickedHeritageTargets(refSym.declarations, baseChildRefs)
    if (props.length > 0 && !isDiscriminatedAlias) {
      for (const prop of props) {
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
      const reqChildSet = new Set(
        [...baseChildRefs, ...requiredChildRefs].map((s) => resolveAliasSafe(ts, checker, s)),
      )
      for (const child of astChildRefs) {
        const resolved = resolveAliasSafe(ts, checker, child)
        if (skippedHookChildRefs.has(resolved)) continue
        if (optChildSet.has(resolved) && !reqChildSet.has(resolved)) continue
        if (isAliasDecl || isDiscriminatedAlias) {
          requiredChildRefs.push(child)
        } else if (referencesMode === 'transitive') {
          requiredChildRefs.push(child)
        } else if (isLiteralUnionOrEnumSymbol(resolved)) {
          // TypeScript often distributes `MyLiteralUnion | undefined` on optional properties,
          // erasing `aliasSymbol`; preserve the named literal union from AST references.
          requiredChildRefs.push(child)
        } else if (next.depth === 1 && isDiscriminatedUnionAliasSymbol(resolved)) {
          // Catch generic defaults like `TEntry extends PublishedSummary = PublishedSummary`.
          requiredChildRefs.push(child)
        }
      }
    }

    // 1. Always follow `extends` base interfaces (`inheritance_or_alias`).
    for (const baseSym of baseChildRefs) {
      enqueueRef(baseSym, next.depth + 1, true, false, 'inheritance_or_alias', next.isInput)
    }

    if (referencesMode === 'transitive') {
      for (const child of requiredChildRefs) {
        enqueueRef(child, next.depth + 1, true, isDiscriminatedAlias, 'transitive', next.isInput)
      }
      for (const child of optionalChildRefs) {
        enqueueRef(child, next.depth + 1, true, false, 'transitive', false)
      }
      continue
    }

    // 2. Default semantic mode: evaluate each required and optional child by follow-reason.
    for (const child of requiredChildRefs) {
      const resolvedChild = resolveAliasSafe(ts, checker, child)
      const childDecl = resolvedChild.declarations?.[0]
      const childOwnerPkg = childDecl
        ? (ownerPackageOfFile(childDecl.getSourceFile().fileName, packageRoots)?.name ??
          spec.packageName)
        : spec.packageName

      if (isLiteralUnionOrEnumSymbol(resolvedChild)) {
        enqueueRef(resolvedChild, next.depth + 1, true, true, 'literal_union', false)
        continue
      }
      if (isDiscriminatedAlias) {
        // Discriminated union arms: expand their inheritance + literal unions, not arbitrary sub-trees.
        enqueueRef(resolvedChild, next.depth + 1, true, true, 'discriminated_arm', next.isInput)
        continue
      }
      if (isAliasDecl) {
        enqueueRef(resolvedChild, next.depth + 1, true, false, 'inheritance_or_alias', next.isInput)
        continue
      }
      if (isExternalProviderProtocolSymbol(resolvedChild, childOwnerPkg)) {
        enqueueRef(resolvedChild, next.depth + 1, false, false, 'direct', false, true)
        continue
      }
      if (isDiscriminatedUnionAliasSymbol(resolvedChild)) {
        enqueueRef(resolvedChild, next.depth + 1, true, true, 'discriminated_arm', false)
        continue
      }
      if (next.isInput && !/(?:Result|Measurement|Snapshot|Report)$/.test(refName)) {
        // Required construction input on an input/options/props type: follow until usable!
        enqueueRef(resolvedChild, next.depth + 1, true, false, 'required_input', true)
        continue
      }
      // On a depth-1 result type, follow compact all-primitive/literal leaf value objects
      // (such as `MoneyAmount`) without dragging deep multi-level result trees.
      if (next.depth === 1 && isCompactRequiredLeafSymbol(resolvedChild)) {
        enqueueRef(resolvedChild, next.depth + 1, false, false, 'required_input', false)
      }
    }

    for (const child of optionalChildRefs) {
      const resolvedChild = resolveAliasSafe(ts, checker, child)
      const childDecl = resolvedChild.declarations?.[0]
      const childOwnerPkg = childDecl
        ? (ownerPackageOfFile(childDecl.getSourceFile().fileName, packageRoots)?.name ??
          spec.packageName)
        : spec.packageName

      if (isLiteralUnionOrEnumSymbol(resolvedChild)) {
        enqueueRef(resolvedChild, next.depth + 1, false, true, 'literal_union', false)
        continue
      }
      if (isExternalProviderProtocolSymbol(resolvedChild, childOwnerPkg)) {
        // Optional external provider protocol (e.g. `LlmSummarizationConfig.aiProvider?: AIProvider`):
        // emit import reference only so callers see the owning package without wire-protocol bloat.
        enqueueRef(resolvedChild, next.depth + 1, false, false, 'direct', false, true)
        continue
      }
      // On an explicitly targeted symbol's depth-1 options type, expand compact required-field leaf
      // shapes (such as `ListRouteAuth { status: ...; redirectTo: string }`) without dragging
      // large optional configuration subtrees.
      if (
        requestedSymbols &&
        next.depth === 1 &&
        next.isInput &&
        isCompactRequiredLeafSymbol(resolvedChild)
      ) {
        enqueueRef(resolvedChild, next.depth + 1, false, false, 'required_input', false)
      }
    }
  }

  // Enrich any `missing_member` diagnostic when the queried name matches a literal arm in a
  // resolved referenced union type (for example `'hidden'` in `DisplayBox`).
  if (referencedTypes.length > 0) {
    for (const diag of diagnostics) {
      if (diag.code !== 'missing_member' || !diag.target) continue
      const dot = diag.target.indexOf('.')
      if (dot <= 0) continue
      const memName = diag.target.slice(dot + 1)
      const escaped = memName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const litRe = new RegExp(`['"]${escaped}['"]`)
      const matchedUnion = referencedTypes.find(
        (r) => isLiteralUnionOrEnumDeclaration(r.declaration) && litRe.test(r.declaration),
      )
      if (matchedUnion && !diag.message.includes(matchedUnion.name)) {
        diag.message = `${diag.message.replace(/\.$/, '')} (matches literal '${memName}' in ${matchedUnion.name}).`
      }
    }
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

  const exportsHttpRouterFactory = allExports.some(
    (name) => /^create[A-Z].*(?:Router|Handlers)$/.test(name) || name === 'routes',
  )
  const resourceHttpSummary =
    spec.subpath === '.' || exportsHttpRouterFactory
      ? extractResourceHttpSummary(
          spec.packageName,
          entryFile.getFullText(),
          installedReadme?.text ?? null,
          ts,
          checker,
          exportMap,
        )
      : undefined
  const hasOnlyTypeReplacements =
    finalSymbols.length === 0 &&
    diagnostics.some((d) => d.code === 'missing_symbol' && d.replacement) &&
    diagnostics
      .filter((d) => d.code === 'missing_symbol' && d.replacement)
      .every(
        (d) =>
          d.replacement!.kind === 'interface' ||
          d.replacement!.kind === 'type' ||
          d.replacement!.kind === 'enum',
      )
  const isTypeOnlyTargetedEarly = Boolean(
    requestedSymbols?.length &&
    ((finalSymbols.length > 0 &&
      finalSymbols.every(
        (s) => s.kind === 'interface' || s.kind === 'type' || s.kind === 'enum',
      )) ||
      hasOnlyTypeReplacements),
  )
  const installedBehaviorRes = extractInstalledBehaviorNotes(
    entryFile.getFullText(),
    installedReadme?.text ?? null,
    resourceHttpSummary,
    spec.subpath,
    [...new Set([...finalSymbols.map((s) => s.name), ...allExports])],
    subpathContractMeta.guarantees,
    { skipFallbackProse: isTypeOnlyTargetedEarly },
  )
  const installedBehaviorNotes = installedBehaviorRes.notes
  const hasAuthoredGuarantees = installedBehaviorRes.hasAuthoredGuarantees
  const authoredNotesList = installedBehaviorNotes.slice(0, installedBehaviorRes.authoredCount)
  const authoredInstalledSet = new Set(authoredNotesList)
  // Extract symbol-specific behavioral defaults, outputs, error contracts, and consequential
  // option-property semantics separately from comment-stripped declarations, deduplicated by
  // complete normalized text + owning symbol/member identity (never a fixed-prefix slice).
  // When the package already authored explicit `Behavioral Guarantees` / `Key Contracts`, keep
  // only high-severity property rules (HTTP statuses, allowlists, throws, precedence, mutual
  // exclusion, discriminated-union variant definitions) instead of repeating every option default.
  const symbolBehaviorNotes: string[] = []
  const highSeverityPropNotes: string[] = []
  const standardPropNotes: string[] = []
  const seenSymExact = new Set<string>()
  const seenSymBody = new Set<string>()
  const pushToList = (targetList: string[], raw: string, ownerIdentity?: string): void => {
    const clean = stripEmDashes(raw.replace(/\s+/g, ' ').trim())
    if (!clean) return
    const { exactKey, bodyKey } = canonicalBehaviorDedupKeys(clean, ownerIdentity)
    if (seenSymExact.has(exactKey) || seenSymBody.has(bodyKey)) return
    seenSymExact.add(exactKey)
    seenSymBody.add(bodyKey)
    targetList.push(clean)
  }
  const symbolsForNotes = requestedSymbols?.length
    ? finalSymbols.filter((s) => s.requested)
    : hasAuthoredGuarantees
      ? []
      : finalSymbols.slice(0, 4)
  for (const symContract of symbolsForNotes) {
    const rawSym = exportMap.get(symContract.name)
    if (!rawSym) continue
    const target = resolveAliasSafe(ts, checker, rawSym)
    for (const decl of target.declarations ?? []) {
      let node: tsTypes.Node | undefined = decl
      while (node && !ts.isSourceFile(node) && !ts.isStatement(node)) {
        node = node.parent
      }
      if (node && ts.isStatement(node)) {
        const declSf = node.getSourceFile()
        for (const snippet of extractDeclBehaviorSnippets(declSf, node, symContract.name)) {
          pushToList(symbolBehaviorNotes, snippet, symContract.name)
        }
      }
      if (ts.isInterfaceDeclaration(decl)) {
        for (const propNote of extractInterfacePropertyBehaviorNotes(
          ts,
          checker,
          decl,
          symContract.name,
          entryFile,
          hasAuthoredGuarantees,
        )) {
          if (
            hasAuthoredGuarantees &&
            isPropNoteCoveredByAuthoredGuarantees(propNote, authoredNotesList)
          ) {
            continue
          }
          const targetBucket = HIGH_SEVERITY_PROPERTY_BEHAVIOR_RE.test(propNote)
            ? highSeverityPropNotes
            : standardPropNotes
          pushToList(targetBucket, propNote)
        }
      }
    }
  }
  // Preserve high-severity option-property contracts (e.g. `allowedResourceTypes` 400 vs 404,
  // discriminated-union variant behavior `'follow'` vs `'tap'`) from depth-1 referenced options
  // interfaces once, separately from their comment-stripped TS declarations.
  const collectedRefPropTypes = new Set<string>()
  for (const [refSym, idx] of emittedRefIndexBySymbol) {
    const refEntry = referencedTypes[idx]
    if (!refEntry || refEntry.importOnly || refEntry.depth > 1) continue
    if (collectedRefPropTypes.has(refEntry.name)) continue
    collectedRefPropTypes.add(refEntry.name)
    for (const decl of refSym.declarations ?? []) {
      if (!ts.isInterfaceDeclaration(decl)) continue
      for (const propNote of extractInterfacePropertyBehaviorNotes(
        ts,
        checker,
        decl,
        refEntry.name,
        entryFile,
        hasAuthoredGuarantees,
      )) {
        if (
          hasAuthoredGuarantees &&
          isPropNoteCoveredByAuthoredGuarantees(propNote, authoredNotesList)
        ) {
          continue
        }
        const targetBucket = HIGH_SEVERITY_PROPERTY_BEHAVIOR_RE.test(propNote)
          ? highSeverityPropNotes
          : standardPropNotes
        pushToList(targetBucket, propNote)
      }
    }
  }

  let behaviorNotes: string[]
  let authoredBehaviorCount: number
  if (requestedSymbols?.length) {
    const hasResolvedTargets = finalSymbols.length > 0
    const relatedNames = new Set<string>([
      ...requestedSymbols,
      ...finalSymbols.map((s) => s.name),
      ...finalSymbols.flatMap((s) => s.directReferencedTypes ?? []),
      ...referencedTypes.filter((r) => r.depth <= 1).map((r) => r.name),
    ])
    const relatedPropertyNames = new Set<string>()
    for (const symContract of finalSymbols) {
      const rawSym = exportMap.get(symContract.name)
      if (!rawSym) continue
      const t = resolveAliasSafe(ts, checker, rawSym)
      const st = symContract.typeOnly
        ? checker.getDeclaredTypeOfSymbol(t)
        : checker.getTypeOfSymbolAtLocation(t, entryFile)
      for (const p of checker.getPropertiesOfType(st).slice(0, 32)) {
        const pn = p.getName()
        if (pn.length >= 4) relatedPropertyNames.add(pn)
      }
    }
    for (const [refSym, idx] of emittedRefIndexBySymbol) {
      const refEntry = referencedTypes[idx]
      if (!refEntry || refEntry.importOnly || refEntry.depth > 1) continue
      const rt = checker.getDeclaredTypeOfSymbol(refSym)
      for (const p of checker.getPropertiesOfType(rt).slice(0, 32)) {
        const pn = p.getName()
        if (pn.length >= 5) relatedPropertyNames.add(pn)
      }
    }
    const relatedLower = [...relatedNames, ...relatedPropertyNames]
      .map((s) => s.toLowerCase())
      .filter((s) => s.length >= 4)
    const otherExportTokens = new Set<string>()
    for (const name of allExports) {
      if (name.length >= 4 && !relatedNames.has(name)) {
        otherExportTokens.add(name)
        const propsStem = name.endsWith('Props') ? name.slice(0, -5) : ''
        if (propsStem.length >= 4 && !relatedNames.has(propsStem)) {
          otherExportTokens.add(propsStem)
        }
      }
    }
    const otherExportRegexes = [...otherExportTokens].map(
      (name) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`),
    )
    const isScopedToOtherExport = (note: string): boolean => {
      if (!hasResolvedTargets) return false
      const low = note.toLowerCase()
      if (relatedLower.some((r) => low.includes(r))) return false
      if (
        (relatedNames.has('UIClassMapPrimitives') || relatedNames.has('UIClassMap')) &&
        /\bcm\./.test(note)
      ) {
        return false
      }
      return otherExportRegexes.some((re) => re.test(note))
    }

    const structuredOpsRe =
      /^(?:HTTP routes|Query params|HTTP statuses|HTTP error statuses|CSS custom properties|CSS tokens|DOM selectors):/i
    const trailingMetaRe = /^Full tables:/i
    const structuredOps: string[] = []
    const authoredMatching: string[] = []
    const authoredGeneral: string[] = []
    const matchingInstalled: string[] = []
    const generalInstalled: string[] = []
    const trailingMeta: string[] = []
    for (const note of installedBehaviorNotes) {
      if (trailingMetaRe.test(note)) {
        if (
          isTypeOnlyTargetedEarly &&
          !finalSymbols.some((s) => /Margin|Dom|Html|Element|Router|Option/i.test(s.name))
        ) {
          continue
        }
        trailingMeta.push(note)
        continue
      }
      if (structuredOpsRe.test(note)) {
        if (
          isTypeOnlyTargetedEarly &&
          /^DOM selectors:/i.test(note) &&
          !finalSymbols.some((s) => /Margin|Dom|Html|Element|Router|Option/i.test(s.name))
        ) {
          continue
        }
        structuredOps.push(note)
        continue
      }
      if (isScopedToOtherExport(note)) continue
      const isAuth = authoredInstalledSet.has(note)
      const low = note.toLowerCase()
      if (relatedLower.some((r) => low.includes(r))) {
        if (isAuth) authoredMatching.push(note)
        else matchingInstalled.push(note)
      } else if (isAuth) {
        authoredGeneral.push(note)
      } else {
        generalInstalled.push(note)
      }
    }

    const merged: string[] = []
    const mergedExact = new Set<string>()
    const mergedBody = new Set<string>()
    const pushMerged = (note: string): boolean => {
      const { exactKey, bodyKey } = canonicalBehaviorDedupKeys(note)
      if (mergedExact.has(exactKey) || mergedBody.has(bodyKey)) return false
      mergedExact.add(exactKey)
      mergedBody.add(bodyKey)
      merged.push(note)
      return true
    }
    for (const note of structuredOps) pushMerged(note)
    for (const note of authoredMatching) pushMerged(note)
    for (const note of highSeverityPropNotes) pushMerged(note)
    for (const note of symbolBehaviorNotes) pushMerged(note)
    for (const note of authoredGeneral) pushMerged(note)
    authoredBehaviorCount = merged.length
    for (const note of matchingInstalled) pushMerged(note)
    for (const note of standardPropNotes) pushMerged(note)
    for (const note of generalInstalled) pushMerged(note)
    for (const note of trailingMeta) pushMerged(note)
    behaviorNotes = merged
  } else {
    // Bare contract: authored Behavioral Guarantees & Key Contracts first, plus high-severity
    // property rules (or standard option rules when no authored Behavioral Guarantees exist).
    const merged: string[] = []
    const mergedExact = new Set<string>()
    const mergedBody = new Set<string>()
    const pushMerged = (note: string): boolean => {
      const { exactKey, bodyKey } = canonicalBehaviorDedupKeys(note)
      if (mergedExact.has(exactKey) || mergedBody.has(bodyKey)) return false
      mergedExact.add(exactKey)
      mergedBody.add(bodyKey)
      merged.push(note)
      return true
    }
    for (const note of installedBehaviorNotes.slice(0, installedBehaviorRes.authoredCount)) {
      pushMerged(note)
    }
    authoredBehaviorCount = merged.length
    for (const note of installedBehaviorNotes.slice(installedBehaviorRes.authoredCount)) {
      pushMerged(note)
    }
    for (const note of highSeverityPropNotes) pushMerged(note)
    for (const note of symbolBehaviorNotes) pushMerged(note)
    if (!hasAuthoredGuarantees) {
      for (const note of standardPropNotes) pushMerged(note)
    }
    behaviorNotes = merged
  }

  // Drop symbol/reference JSDoc `notes` already surfaced in `behaviorNotes` so `@throws`/`@default`
  // guarantees are never printed twice (once inline inside the TS fence and again in Runtime behavior).
  if (behaviorNotes.length > 0) {
    const behaviorBodies = new Set(behaviorNotes.map((n) => canonicalBehaviorDedupKeys(n).bodyKey))
    for (const symContract of finalSymbols) {
      if (!symContract.notes?.length) continue
      const filtered = symContract.notes.filter((n) => {
        const cleanedTag = n.replace(/^@(?:throws?|default)\s+/i, '').trim()
        const normNote = normalizeBehavioralGuaranteeKey(cleanedTag)
        if (!normNote) return false
        for (const b of behaviorBodies) {
          if (b === normNote || b.includes(normNote)) return false
        }
        return true
      })
      if (filtered.length > 0) symContract.notes = filtered
      else delete symContract.notes
    }
  }
  const topics = extractInstalledReadmeTopics(installedReadme?.text ?? null)
  const isTypeOnlyTargetedRequest = Boolean(
    requestedSymbols &&
    finalSymbols.length > 0 &&
    finalSymbols.every((s) => s.kind === 'interface' || s.kind === 'type' || s.kind === 'enum'),
  )
  const exampleTargetSymbols =
    requestedSymbols && !requestedMembers?.length && !isTypeOnlyTargetedRequest
      ? finalSymbols.map((s) => s.name)
      : undefined
  const shouldIncludeExample = !requestedMembers?.length && !isTypeOnlyTargetedRequest
  const installedExample = shouldIncludeExample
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
  const requestExampleMatchesTargets =
    !exampleTargetSymbols ||
    Boolean(
      request.example?.code &&
      exampleTargetSymbols.some((sym) =>
        new RegExp(`\\b${sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(
          request.example!.code,
        ),
      ),
    )
  const validatedRequestExample =
    request.example &&
    shouldIncludeExample &&
    requestExampleMatchesTargets &&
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

  const { companions, entryCompanionPackages } = discoverEntryCompanions({
    ts,
    pkgJson,
    packageName: spec.packageName,
    subpath: spec.subpath,
    entrySourceFiles: [...visitedExportFiles],
    subpathContractMeta,
    fromDir,
    io,
    registryPackages: options.registryPackages,
    requestedSymbols,
    resolvedSymbolNames: finalSymbols.map((s) => s.name),
    directTypeNames: [
      ...finalSymbols.flatMap((s) => s.directReferencedTypes ?? []),
      ...referencedTypes.filter((r) => r.depth <= 1).map((r) => r.name),
    ],
    resolvedDeclarationsText: [
      ...finalSymbols.flatMap((s) => s.declarations),
      ...referencedTypes.filter((r) => r.depth <= 1).map((r) => r.declaration),
    ].join('\n'),
  })

  if (entryCompanionPackages.length > 0 && behaviorNotes.length > 0) {
    const filteredNotes: string[] = []
    let nextAuthoredCount = 0
    for (let i = 0; i < behaviorNotes.length; i++) {
      const note = behaviorNotes[i]!
      if (isPureCompanionListNote(note, entryCompanionPackages)) continue
      if (i < authoredBehaviorCount) nextAuthoredCount++
      filteredNotes.push(note)
    }
    behaviorNotes = filteredNotes
    authoredBehaviorCount = nextAuthoredCount
  }

  const finalContentDigest =
    companions.length > 0
      ? `${contentDigest}:${contractCompanionsDigest(companions) ?? ''}`
      : contentDigest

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
    ...(companions.length > 0 ? { companions } : {}),
    symbols: finalSymbols,
    referencedTypes,
    ...(behaviorNotes.length > 0 ? { behaviorNotes } : {}),
    ...(authoredBehaviorCount > 0 ? { authoredBehaviorCount } : {}),
    ...(topics.length > 0 ? { topics } : {}),
    ...(resolvedExample ? { example: resolvedExample } : {}),
    diagnostics,
    omittedExports,
    unresolvedTypes: [...unresolvedTypes].sort(),
    incomplete,
    ...(priorityRelatedTypes.length > 0 ? { priorityRelatedTypes } : {}),
    cacheKey: scopeKey,
    contentDigest: finalContentDigest,
    ...(overlayDigest ? { overlayDigest } : {}),
  }

  // Never cache incomplete, mid-install, cross-subpath-merged, missing-symbol, or error-only contracts as authoritative.
  const canCacheContract =
    !underActiveInstall &&
    !incomplete &&
    crossSubpathSymbols.size === 0 &&
    !diagnostics.some(
      (d) =>
        d.code === 'missing_symbol' ||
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
  const fromDir = resolve(options.fromDir ?? process.cwd())
  const overlayDir =
    options.overlayDir !== undefined ? options.overlayDir : getConfiguredLocalOverlayDir()
  const spec = normalizePackageSpecifier(request.name, request.subpath, {
    defaultScope: options.defaultScope,
  })
  const inFlightKey = JSON.stringify({
    fromDir,
    packageDir: options.packageDir ? resolve(options.packageDir) : '',
    overlayDir: overlayDir ?? '',
    packageName: spec.packageName,
    subpath: spec.subpath,
    symbols: request.symbols ?? null,
    members: request.members ?? null,
    prioritySymbols: request.prioritySymbols ?? null,
    maxAutoSymbols: request.maxAutoSymbols ?? null,
    references: request.references ?? 'default',
    maxDepth: request.maxDepth ?? null,
    maxReferencedTypes: request.maxReferencedTypes ?? null,
    conditions: request.conditions ?? null,
    wiring: request.wiring ?? null,
    example: request.example ?? null,
    registryId: overrideObjectId(options.registryPackages),
    fsId: overrideObjectId(options.fsImpl),
    installCheckId: overrideObjectId(options.isInstallActive),
  })
  const existing = inFlightContractResolutions.get(inFlightKey)
  if (existing) return existing

  const run = (async (): Promise<PackageContract> => {
    const io = options.fsImpl ?? fs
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
  })()

  inFlightContractResolutions.set(inFlightKey, run)
  try {
    return await run
  } finally {
    if (inFlightContractResolutions.get(inFlightKey) === run) {
      inFlightContractResolutions.delete(inFlightKey)
    }
  }
}

// ---------------------------------------------------------------------------
// Wave 32: `view: "types"` AST comment-stripped declaration view &
// cross-package missing-symbol owner resolution
// ---------------------------------------------------------------------------

const inFlightTypesResolutions = new Map<string, Promise<PackageTypesViewResult>>()

const BUILTIN_TYPES_VIEW_NAMES: ReadonlySet<string> = new Set([
  'AbortSignal',
  'Application',
  'Array',
  'ArrayBuffer',
  'AsyncGenerator',
  'AsyncIterable',
  'Awaited',
  'BigInt',
  'Blob',
  'Boolean',
  'Buffer',
  'CSSProperties',
  'ComponentType',
  'Date',
  'Document',
  'Element',
  'Error',
  'ErrorRequestHandler',
  'Event',
  'Exclude',
  'Express',
  'Extract',
  'FC',
  'File',
  'FormData',
  'Function',
  'FunctionComponent',
  'Generator',
  'HTMLAttributes',
  'HTMLButtonElement',
  'HTMLElement',
  'HTMLFormElement',
  'HTMLInputElement',
  'HTMLSelectElement',
  'HTMLTextAreaElement',
  'Headers',
  'Iterable',
  'JSX',
  'Map',
  'MouseEvent',
  'NextFunction',
  'Node',
  'NonNullable',
  'Number',
  'Object',
  'Omit',
  'Parameters',
  'Partial',
  'Pick',
  'Promise',
  'PromiseLike',
  'React',
  'ReactElement',
  'ReactNode',
  'Readonly',
  'ReadonlyArray',
  'ReadonlyMap',
  'ReadonlySet',
  'Record',
  'Ref',
  'RefObject',
  'RegExp',
  'Request',
  'RequestHandler',
  'RequestInit',
  'Required',
  'Response',
  'ReturnType',
  'Router',
  'Set',
  'Signal',
  'String',
  'Symbol',
  'SyntheticEvent',
  'URL',
  'URLSearchParams',
  'Uint8Array',
  'WeakMap',
  'WeakSet',
  'ZodAny',
  'ZodArray',
  'ZodBoolean',
  'ZodDate',
  'ZodDefault',
  'ZodEffects',
  'ZodEnum',
  'ZodLiteral',
  'ZodNullable',
  'ZodNumber',
  'ZodObject',
  'ZodOptional',
  'ZodRecord',
  'ZodSchema',
  'ZodString',
  'ZodType',
  'ZodUnion',
  'ZodUnknown',
])

const KNOWN_FRAMEWORK_SUFFIXES: ReadonlyArray<readonly [string, string]> = [
  ['-react-native', 'react-native'],
  ['-react', 'react'],
  ['-vue', 'vue'],
  ['-svelte', 'svelte'],
  ['-solid', 'solid'],
  ['-angular', 'angular'],
]

/** An external `@molecule/*` type import discovered inside a `.d.ts` file. */
export interface ExternalTypeImportRef {
  packageName: string
  subpath: string
  importedName: string
}

/** One comment-stripped AST declaration entry indexed by {@link indexCommentFreeDeclarations}. */
export interface PrintedAstDeclEntry {
  name: string
  kind: ContractSymbolKind
  statements: string[]
  path: string
  /** Source file content digest for batch/delivery declaration identity. */
  sourceDigest?: string
  importedTypes: Map<string, ExternalTypeImportRef>
  namespaceImports: Map<string, { packageName: string; subpath: string }>
  behaviorNotes: string[]
}

/** Comment-stripped AST declaration index built from `.d.ts` files (or README fallback blocks). */
export interface PrintedAstIndex {
  byName: Map<string, PrintedAstDeclEntry>
  privateByName: Map<string, PrintedAstDeclEntry>
  aliases: Map<string, string>
  externalImports: Map<string, ExternalTypeImportRef>
  namespaceImports: Map<string, { packageName: string; subpath: string }>
  starReexports: Array<{ packageName: string; subpath: string }>
  exportOrder: string[]
}

/** Request payload for {@link resolvePackageTypesView} (`view: "types"`). */
export interface PackageTypesViewRequest {
  name: string
  subpath?: string
  symbols?: readonly string[]
  members?: readonly string[]
  /** Reference traversal policy (`'default'` semantic boundary vs `'transitive'` full closure). */
  references?: PackageDocReferencesMode
  /** Optional expected package version for version-bound continuations. */
  version?: string
  /** Target doc byte/char ceiling (defaults to `DOC_ALLOWANCE_TYPES_VIEW`, 9,600). */
  maxChars?: number
  /** Optional wiring metadata from registry (verified against installed exports). */
  wiring?: PackageWiringInfo
  /** Tool style for continuation hints (`'mcp'` default, `'cli'`, or `'ide'`). */
  toolStyle?: 'mcp' | 'cli' | 'ide'
  /** Optional package.json export condition priority order. */
  conditions?: readonly string[]
  /** Symbols already delivered in an earlier window (skipped to emit remaining declarations cleanly). */
  excludeSymbols?: ReadonlySet<string>
}

/** Options for {@link resolvePackageTypesView} / {@link resolvePackageTypesViewAsync}. */
export type ResolvePackageTypesOptions = ResolvePackageContractAsyncOptions & {
  /** Optional shared batch declaration ledger for deduplicating supporting declarations across batch entries. */
  batchLedger?: BatchDeclarationLedger
}

/** Structured result returned by {@link resolvePackageTypesView} (`view: "types"`). */
export interface PackageTypesViewResult {
  packageName: string
  importPath: string
  subpath: string
  version?: string
  source: PackageContractSource
  overlayDigest?: string
  availableSubpaths: string[]
  resolvedSubpaths?: Record<string, string>
  deliveredSymbols: string[]
  remainingSymbols: string[]
  omittedReferencedTypes: string[]
  missingSymbols: string[]
  missingSymbolOwners?: Record<string, MissingSymbolOwner[]>
  missingSubpath?: string
  declarationNote?: string
  truncated?: boolean
  nextRequest?: Record<string, unknown>
  /** Rendered comment-free TypeScript declaration document (zero em-dashes). */
  doc: string
  found: boolean
}

function parseMoleculeSpecifierRef(specifier: string): { packageName: string; subpath: string } {
  const spec = normalizePackageSpecifier(specifier)
  if (spec.valid) return { packageName: spec.packageName, subpath: spec.subpath }
  const parts = specifier.split('/')
  const packageName = parts.length >= 2 ? `${parts[0]}/${parts[1]}` : specifier
  const rest = parts.slice(2).join('/')
  return { packageName, subpath: rest ? `./${rest}` : '.' }
}

function moleculePackageStack(pkgName: string): 'app' | 'api' | null {
  if (pkgName.startsWith('@molecule/app-')) return 'app'
  if (pkgName.startsWith('@molecule/api-')) return 'api'
  return null
}

function inferPackageFramework(pkgName: string, meta?: RegistrySymbolMetaLike): string | undefined {
  if (meta?.framework && meta.framework.trim()) return meta.framework.trim().toLowerCase()
  for (const [suffix, fw] of KNOWN_FRAMEWORK_SUFFIXES) {
    if (pkgName.endsWith(suffix)) return fw
  }
  return undefined
}

function isValidTypesTsBlock(ts: TS, code: string): boolean {
  const sf = ts.createSourceFile(
    'types-view.d.ts',
    code,
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.TS,
  )
  const diags = (sf as tsTypes.SourceFile & { parseDiagnostics?: readonly tsTypes.Diagnostic[] })
    .parseDiagnostics
  return (diags?.length ?? 0) === 0
}

function trimLinesToByteBudget(text: string, maxBytes: number): string {
  const lines = text.split('\n')
  const kept: string[] = []
  let used = 0
  for (const line of lines) {
    const lineBytes = Buffer.byteLength(line, 'utf8')
    const sepBytes = kept.length > 0 ? 1 : 0
    if (used + sepBytes + lineBytes > maxBytes) break
    kept.push(line)
    used += sepBytes + lineBytes
  }
  return kept.join('\n')
}

/** Extract compact default/throws/output/runtime semantics from the JSDoc leading a declaration statement. */
function extractDeclBehaviorSnippets(
  sf: tsTypes.SourceFile,
  stmt: tsTypes.Statement,
  name: string,
): string[] {
  const trivia = sf.text.slice(stmt.pos, stmt.getStart(sf))
  const matches = [...trivia.matchAll(/\/\*\*([\s\S]*?)\*\//g)]
  const rawBlock = matches[matches.length - 1]?.[1]
  if (!rawBlock) return []
  const notes: string[] = []
  const tagNotes: string[] = []
  const lines = rawBlock.split('\n').map((l) => l.replace(/^\s*\*\s?/, '').trim())
  const paragraphs: string[] = []
  let currentPara: string[] = []
  let currentTag: string[] = []
  let inExample = false
  const cleanInline = (raw: string): string =>
    stripEmDashes(
      raw
        .replace(/\{@link\s+([^}|]+?)(?:\|([^}]+))?\}/g, (_, target: string, label?: string) =>
          (label ?? target).trim(),
        )
        .replace(/\s+/g, ' ')
        .trim(),
    )
  const flushTag = (): void => {
    if (currentTag.length === 0) return
    const cleaned = cleanInline(currentTag.join(' '))
    currentTag = []
    if (cleaned && !/^[^:]{2,72}:\s*$/.test(cleaned)) {
      tagNotes.push(`${name}: ${cleaned}`)
    }
  }
  const flushPara = (): void => {
    if (currentPara.length === 0) return
    const text = cleanInline(currentPara.join(' '))
    currentPara = []
    if (!text) return
    // Skip empty heading-only stub paragraphs (e.g. `Contract defaults:` with no body).
    if (/^[^:]{2,72}:\s*$/.test(text)) return
    paragraphs.push(text)
  }
  for (const line of lines) {
    if (/^@example\b/i.test(line)) {
      flushPara()
      flushTag()
      inExample = true
      continue
    }
    if (/^@(?:throws?|default)\b/i.test(line)) {
      flushPara()
      flushTag()
      inExample = false
      const cleaned = line.replace(/^@/, '').trim()
      if (cleaned) currentTag.push(cleaned)
      continue
    }
    if (line.startsWith('@')) {
      flushPara()
      flushTag()
      inExample = /^@remarks\b/i.test(line) ? false : inExample
      if (!/^@remarks\b/i.test(line)) continue
      const rest = line.replace(/^@remarks\s*/i, '').trim()
      if (rest) currentPara.push(rest)
      continue
    }
    if (inExample) continue
    if (!line) {
      flushPara()
      flushTag()
      continue
    }
    if (currentTag.length > 0) {
      currentTag.push(line)
      continue
    }
    if (/^[-*]\s+/.test(line)) {
      flushPara()
      currentPara.push(line.replace(/^[-*]\s+/, ''))
      continue
    }
    currentPara.push(line)
  }
  flushPara()
  flushTag()

  const BEHAVIOR_DECL_SIGNAL_RE =
    /\b(?:default(?:s|\s+to)?|when\s+omitted|if\s+omitted|mutually\s+exclusive|throws?|rejects?|fail(?:s|ure|ed)?\s+(?:closed|with|fast)|offline|provider-missing|register[A-Z]\w*|bond\(|bonded\s+provider|must\s+be\s+bonded|setProvider|strict\s+mode|allowlist|whitelist|unlisted|400|401|403|404|409|422|429|500|503|allowedResourceTypes|precedence|minWords|maxWords|maxCharacters|maxAttempts|includeLead|unconditional|conditional|emits?\s+[^.]{2,40}\.(?:json|css|js)|writes?\s+[^.]{2,40}atomically|relocat\w*|restores?|space-separated|data-mn-|non-author|private\b|permission|access\s+policy|rate\s*limit|clamps?\b|idempotent|deeply\s+frozen|server-only|throws?\s+in\s+browser|never\s+short-circuit|retries?\s+up\s+to|debounc\w*|serialized\s+rebuild|trailing-slash|basePath|127\.0\.0\.1)\b/i

  const highSignalParas = paragraphs.filter((p) => {
    if (!BEHAVIOR_DECL_SIGNAL_RE.test(p)) return false
    // Skip ordinary one-line summaries (e.g. "Creates an LLM summarization provider.") that do
    // not state a consequential default, throw, HTTP status, wiring requirement, or runtime effect.
    if (
      /^(?:creates?\s+an?\s+|returns?\s+(?:the|an?)\s+|back-compat\s+alias\b|alias\s+for\b|helper\s+(?:to|for)\b|options?\s+for\b|configuration\s+for\b|config\s+for\b|result\s+(?:of|from)\b|represents?\s+an?\s+)/i.test(
        p,
      ) &&
      !/\b(?:default(?:s|\s+to)?|throws?|rejects?|400|401|403|404|409|422|429|500|503|allowlist|unlisted|precedence|minWords|maxWords|maxAttempts|emits?|atomically|idempotent|offline|debounc\w*|serialized|trailing-slash|127\.0\.0\.1|strict\s+mode|register[A-Z]\w*|setProvider|bond\()\b/i.test(
        p,
      )
    ) {
      return false
    }
    return true
  })
  for (const para of highSignalParas) {
    notes.push(`${name}: ${para}`)
  }
  for (const tn of tagNotes) {
    notes.push(tn)
  }
  return notes
}

/**
 * Extract strictly consequential option/member JSDoc notes from interface or object-type-literal
 * members so comment-stripped `view: "types"` outputs preserve non-obvious defaults, omission or
 * mutual-exclusion semantics, and validation/HTTP status rules (e.g. `allowedResourceTypes` 400
 * vs 404) while excluding ordinary property descriptions and boolean restatements.
 */
function extractMemberBehaviorSnippets(
  ts: TS,
  sf: tsTypes.SourceFile,
  members: tsTypes.NodeArray<tsTypes.TypeElement>,
  ownerName: string,
): string[] {
  const notes: string[] = []
  for (const member of members) {
    if (!ts.isPropertySignature(member) || !member.name) continue
    let propName = ''
    if (ts.isIdentifier(member.name) || ts.isPrivateIdentifier(member.name)) {
      propName = member.name.text
    } else if (ts.isStringLiteral(member.name) || ts.isNumericLiteral(member.name)) {
      propName = member.name.text
    }
    if (!propName) continue
    const trivia = sf.text.slice(member.pos, member.getStart(sf))
    const matches = [...trivia.matchAll(/\/\*\*([\s\S]*?)\*\//g)]
    const rawBlock = matches[matches.length - 1]?.[1]
    if (!rawBlock) continue
    const lines = rawBlock.split('\n').map((l) => l.replace(/^\s*\*\s?/, '').trim())
    const bodyLines: string[] = []
    let defaultVal = ''
    let inExample = false
    for (const line of lines) {
      if (/^@example\b/i.test(line)) {
        inExample = true
        continue
      }
      if (/^@(?:default|defaultValue)\b/i.test(line)) {
        inExample = false
        const val = line.replace(/^@(?:default|defaultValue)\s*/i, '').trim()
        if (val) defaultVal = val
        continue
      }
      if (line.startsWith('@')) {
        inExample = false
        continue
      }
      if (inExample || !line) continue
      bodyLines.push(line)
    }
    let cleaned = stripEmDashes(
      bodyLines
        .join(' ')
        .replace(
          /\{@link\s+([^|}]+?)(?:\s*\|\s*([^}]+))?\}/g,
          (_m, target: string, label?: string) => (label ?? target).trim(),
        )
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    if (defaultVal && !/\bdefault\b/i.test(cleaned)) {
      const cleanDef = stripEmDashes(defaultVal.replace(/\s+/g, ' ').trim())
      cleaned = cleaned ? `${cleaned} Default: ${cleanDef}.` : `Default: ${cleanDef}.`
    }
    if (!cleaned) continue

    const hasConsequential = Boolean(defaultVal) || CONSEQUENTIAL_PROPERTY_BEHAVIOR_RE.test(cleaned)
    if (!hasConsequential) continue

    const isOpt = Boolean(member.questionToken)
    const isOptionsOwner = OPTIONS_LIKE_TYPE_NAME_RE.test(ownerName)
    const hasHighSeverityRule =
      /\b(?:400|401|403|404|409|422|429|500|503|allowlist|whitelist|unlisted|throws?|rejects?|rangeerror|precedence|mutually\s+exclusive|fail\s+closed|non-author|access\s+policy|before\s+parent\s+access|bond(?:ed|ing)?\b|setProvider|register[A-Z]\w*)\b/i.test(
        cleaned,
      )
    if (!isOpt && !isOptionsOwner && !defaultVal && !hasHighSeverityRule) {
      continue
    }
    if (GENERIC_PROP_DESCRIPTION_RE.test(cleaned) && !hasHighSeverityRule && !defaultVal) {
      if (
        !/\b(?:defaults?\s+to|when\s+omitted|if\s+omitted|omitting\b|takes\s+precedence|mutually\s+exclusive|ignored\s+when|falls?\s+back\s+to|clamped?\s+to|must\s+be\b)\b/i.test(
          cleaned,
        )
      ) {
        continue
      }
    }
    const sentences = splitCompleteSentences(cleaned)
    let snippet = ''
    for (const sentence of sentences) {
      const candidate = snippet ? `${snippet} ${sentence}` : sentence
      if (candidate.length <= 280) {
        snippet = candidate
      } else {
        if (!snippet) snippet = sentence
        break
      }
    }
    if (!snippet) snippet = cleaned
    notes.push(`${ownerName}.${propName}: ${snippet}`)
  }
  return notes
}

function extractReadmeDeclarationFiles(
  readme?: string | null,
): Array<{ path: string; text: string }> {
  if (!readme) return []
  const out: Array<{ path: string; text: string }> = []
  const re = /```(?:ts|tsx|typescript)\s*\n([\s\S]*?)```/gi
  let idx = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(readme)) !== null) {
    const body = m[1]?.trim() ?? ''
    if (!body) continue
    if (
      /\b(?:export\s+)?(?:declare\s+)?(?:interface|type|function|class|enum|const)\b/.test(body)
    ) {
      out.push({ path: `README#block-${++idx}.d.ts`, text: body })
    }
  }
  return out
}

function normalizePrintedStatement(ts: TS, raw: string, stmt: tsTypes.Statement): string {
  let printed = stripEmDashes(
    raw.replace(/^((?: {4})+)/gm, (indent) => ' '.repeat(indent.length / 2)).trim(),
  )
  if (
    ts.isTypeAliasDeclaration(stmt) &&
    isLiteralUnionOrEnumDeclaration(printed) &&
    printed.includes('\n')
  ) {
    const compact = printed
      .replace(/\s*\n\s*\|\s*/g, ' | ')
      .replace(/\s*=\s*\|\s*/g, ' = ')
      .replace(/\s+/g, ' ')
      .trim()
    if (isLiteralUnionOrEnumDeclaration(compact) && isValidTypesTsBlock(ts, compact)) {
      printed = compact
    }
  }
  return printed
}

interface ParsedDeclFileInfo {
  filePath: string
  exported: Map<string, PrintedAstDeclEntry>
  priv: Map<string, PrintedAstDeclEntry>
  exportOrder: string[]
  localAliases: Map<string, string>
  localStarReexports: string[]
  localNamedReexports: Array<{ exported: string; local: string; fromFile: string }>
  localImports: string[]
  externalImports: Map<string, ExternalTypeImportRef>
  namespaceImports: Map<string, { packageName: string; subpath: string }>
  externalStarReexports: Array<{ packageName: string; subpath: string }>
  externalNamedReexports: Array<{ exported: string; ref: ExternalTypeImportRef }>
}

function resolveRelativeDeclFile(
  realPkgRoot: string,
  fromFile: string,
  specifier: string,
  io: typeof fs,
): string | undefined {
  const fromDir = dirname(fromFile)
  const rawTarget = resolve(fromDir, specifier)
  const relFromRoot = relative(realPkgRoot, rawTarget)
  if (
    !relFromRoot ||
    relFromRoot === '..' ||
    relFromRoot.startsWith(`..${sep}`) ||
    isAbsolute(relFromRoot)
  ) {
    return undefined
  }
  const candidates: string[] = []
  if (/\.(?:d\.ts|d\.mts|d\.cts)$/.test(relFromRoot)) {
    candidates.push(relFromRoot)
  } else if (relFromRoot.endsWith('.mjs')) {
    candidates.push(relFromRoot.slice(0, -4) + '.d.mts', relFromRoot.slice(0, -4) + '.d.ts')
  } else if (relFromRoot.endsWith('.cjs')) {
    candidates.push(relFromRoot.slice(0, -4) + '.d.cts', relFromRoot.slice(0, -4) + '.d.ts')
  } else if (relFromRoot.endsWith('.js')) {
    candidates.push(relFromRoot.slice(0, -3) + '.d.ts', relFromRoot.slice(0, -3) + '.d.mts')
  } else {
    candidates.push(
      `${relFromRoot}.d.ts`,
      `${relFromRoot}.d.mts`,
      `${relFromRoot}/index.d.ts`,
      `${relFromRoot}/index.d.mts`,
    )
  }
  for (const rel of candidates) {
    const checked = confineDeclarationFile(realPkgRoot, rel, io)
    if (checked.path) return checked.path
  }
  return undefined
}

function parseSingleDeclFileCommentFree(
  ts: TS,
  filePath: string,
  text: string,
  printer: tsTypes.Printer,
  resolveLocalRel?: (specifier: string) => string | undefined,
): ParsedDeclFileInfo {
  const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true)
  const fileDigest = sha256Text(text).slice(0, 16)
  const exported = new Map<string, PrintedAstDeclEntry>()
  const priv = new Map<string, PrintedAstDeclEntry>()
  const exportOrder: string[] = []
  const localAliases = new Map<string, string>()
  const localStarReexports: string[] = []
  const localNamedReexports: Array<{ exported: string; local: string; fromFile: string }> = []
  const localImports: string[] = []
  const externalImports = new Map<string, ExternalTypeImportRef>()
  const namespaceImports = new Map<string, { packageName: string; subpath: string }>()
  const externalStarReexports: Array<{ packageName: string; subpath: string }> = []
  const externalNamedReexports: Array<{ exported: string; ref: ExternalTypeImportRef }> = []
  const sameFileNamedExports: Array<{ exported: string; local: string }> = []

  const record = (entry: PrintedAstDeclEntry, isExp: boolean): void => {
    const withDigest: PrintedAstDeclEntry = entry.sourceDigest
      ? entry
      : { ...entry, sourceDigest: fileDigest }
    if (!isExp) {
      const ex = priv.get(withDigest.name)
      if (!ex) {
        priv.set(withDigest.name, withDigest)
      } else {
        for (const s of withDigest.statements) {
          if (!ex.statements.includes(s)) ex.statements.push(s)
        }
      }
      return
    }
    const existing = exported.get(withDigest.name)
    if (!existing) {
      exported.set(withDigest.name, withDigest)
      exportOrder.push(withDigest.name)
      return
    }
    if (
      existing.kind === withDigest.kind &&
      (withDigest.kind === 'function' ||
        withDigest.kind === 'component' ||
        withDigest.kind === 'hook' ||
        withDigest.kind === 'interface' ||
        withDigest.kind === 'class')
    ) {
      for (const s of withDigest.statements) {
        if (!existing.statements.includes(s)) existing.statements.push(s)
      }
      for (const [k, v] of withDigest.importedTypes) existing.importedTypes.set(k, v)
      for (const [k, v] of withDigest.namespaceImports) existing.namespaceImports.set(k, v)
      for (const note of withDigest.behaviorNotes) {
        if (!existing.behaviorNotes.includes(note)) existing.behaviorNotes.push(note)
      }
    }
  }

  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const mod = stmt.moduleSpecifier.text
      if (mod.startsWith('@molecule/')) {
        const ref = parseMoleculeSpecifierRef(mod)
        const nb = stmt.importClause?.namedBindings
        if (nb && ts.isNamedImports(nb)) {
          for (const el of nb.elements) {
            const localName = el.name.text
            const importedName = el.propertyName ? el.propertyName.text : localName
            externalImports.set(localName, { ...ref, importedName })
          }
        } else if (nb && ts.isNamespaceImport(nb)) {
          namespaceImports.set(nb.name.text, ref)
        }
      } else if (mod.startsWith('.') && resolveLocalRel) {
        const resolved = resolveLocalRel(mod)
        if (resolved && !localImports.includes(resolved)) localImports.push(resolved)
      }
    }
  }

  const printNode = (node: tsTypes.Node): string =>
    printer.printNode(ts.EmitHint.Unspecified, node, sf).trim()

  for (const stmt of sf.statements) {
    if (ts.isExportDeclaration(stmt)) {
      const fromMod =
        stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier)
          ? stmt.moduleSpecifier.text
          : null
      if (!stmt.exportClause && fromMod) {
        if (fromMod.startsWith('@molecule/')) {
          const ref = parseMoleculeSpecifierRef(fromMod)
          if (
            !externalStarReexports.some(
              (r) => r.packageName === ref.packageName && r.subpath === ref.subpath,
            )
          ) {
            externalStarReexports.push(ref)
          }
        } else if (fromMod.startsWith('.') && resolveLocalRel) {
          const resolved = resolveLocalRel(fromMod)
          if (resolved && !localStarReexports.includes(resolved)) {
            localStarReexports.push(resolved)
          }
        }
        continue
      }
      if (
        stmt.exportClause &&
        ts.isNamespaceExport(stmt.exportClause) &&
        fromMod?.startsWith('@molecule/')
      ) {
        namespaceImports.set(stmt.exportClause.name.text, parseMoleculeSpecifierRef(fromMod))
        continue
      }
      if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
        for (const el of stmt.exportClause.elements) {
          const expName = el.name.text
          const locName = el.propertyName ? el.propertyName.text : expName
          if (fromMod?.startsWith('@molecule/')) {
            const ref = parseMoleculeSpecifierRef(fromMod)
            externalNamedReexports.push({
              exported: expName,
              ref: { ...ref, importedName: locName },
            })
          } else if (fromMod?.startsWith('.') && resolveLocalRel) {
            const resolved = resolveLocalRel(fromMod)
            if (resolved) {
              localNamedReexports.push({ exported: expName, local: locName, fromFile: resolved })
            }
          } else {
            sameFileNamedExports.push({ exported: expName, local: locName })
            if (locName !== expName) localAliases.set(expName, locName)
          }
        }
        continue
      }
    }

    const isExp =
      ts.canHaveModifiers(stmt) &&
      Boolean(ts.getModifiers(stmt)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))

    if (ts.isFunctionDeclaration(stmt) && stmt.name) {
      const name = stmt.name.text
      const printed = normalizePrintedStatement(ts, printNode(stmt), stmt)
      if (printed && isValidTypesTsBlock(ts, printed)) {
        const kind: ContractSymbolKind = /^use[A-Z]/.test(name)
          ? 'hook'
          : /^[A-Z]/.test(name)
            ? 'component'
            : 'function'
        record(
          {
            name,
            kind,
            statements: [printed],
            path: filePath,
            importedTypes: new Map(externalImports),
            namespaceImports: new Map(namespaceImports),
            behaviorNotes: extractDeclBehaviorSnippets(sf, stmt, name),
          },
          isExp,
        )
      }
    } else if (ts.isInterfaceDeclaration(stmt)) {
      const name = stmt.name.text
      const printed = normalizePrintedStatement(ts, printNode(stmt), stmt)
      if (printed && isValidTypesTsBlock(ts, printed)) {
        record(
          {
            name,
            kind: 'interface',
            statements: [printed],
            path: filePath,
            importedTypes: new Map(externalImports),
            namespaceImports: new Map(namespaceImports),
            behaviorNotes: [
              ...extractDeclBehaviorSnippets(sf, stmt, name),
              ...extractMemberBehaviorSnippets(ts, sf, stmt.members, name),
            ],
          },
          isExp,
        )
      }
    } else if (ts.isTypeAliasDeclaration(stmt)) {
      const name = stmt.name.text
      const printed = normalizePrintedStatement(ts, printNode(stmt), stmt)
      if (printed && isValidTypesTsBlock(ts, printed)) {
        record(
          {
            name,
            kind: 'type',
            statements: [printed],
            path: filePath,
            importedTypes: new Map(externalImports),
            namespaceImports: new Map(namespaceImports),
            behaviorNotes: [
              ...extractDeclBehaviorSnippets(sf, stmt, name),
              ...(ts.isTypeLiteralNode(stmt.type)
                ? extractMemberBehaviorSnippets(ts, sf, stmt.type.members, name)
                : []),
            ],
          },
          isExp,
        )
      }
    } else if (ts.isClassDeclaration(stmt) && stmt.name) {
      const name = stmt.name.text
      const printed = normalizePrintedStatement(ts, printNode(stmt), stmt)
      if (printed && isValidTypesTsBlock(ts, printed)) {
        record(
          {
            name,
            kind: 'class',
            statements: [printed],
            path: filePath,
            importedTypes: new Map(externalImports),
            namespaceImports: new Map(namespaceImports),
            behaviorNotes: extractDeclBehaviorSnippets(sf, stmt, name),
          },
          isExp,
        )
      }
    } else if (ts.isEnumDeclaration(stmt)) {
      const name = stmt.name.text
      const printed = normalizePrintedStatement(ts, printNode(stmt), stmt)
      if (printed && isValidTypesTsBlock(ts, printed)) {
        record(
          {
            name,
            kind: 'enum',
            statements: [printed],
            path: filePath,
            importedTypes: new Map(externalImports),
            namespaceImports: new Map(namespaceImports),
            behaviorNotes: extractDeclBehaviorSnippets(sf, stmt, name),
          },
          isExp,
        )
      }
    } else if (ts.isVariableStatement(stmt)) {
      const decls = stmt.declarationList.declarations
      const firstDecl = decls[0]
      if (decls.length === 1 && firstDecl && ts.isIdentifier(firstDecl.name)) {
        const name = firstDecl.name.text
        const isLongLiteral =
          firstDecl.type &&
          ts.isLiteralTypeNode(firstDecl.type) &&
          ts.isStringLiteral(firstDecl.type.literal) &&
          firstDecl.type.literal.text.length > 120
        const printed = isLongLiteral
          ? `${isExp ? 'export ' : ''}declare const ${name}: string;`
          : normalizePrintedStatement(ts, printNode(stmt), stmt)
        if (printed && isValidTypesTsBlock(ts, printed)) {
          const isComp =
            /^[A-Z]/.test(name) &&
            /ForwardRefExoticComponent|MemoExoticComponent|ComponentType|FC</.test(printed)
          const kind: ContractSymbolKind = isComp
            ? 'component'
            : /^use[A-Z]/.test(name)
              ? 'hook'
              : 'const'
          record(
            {
              name,
              kind,
              statements: [printed],
              path: filePath,
              importedTypes: new Map(externalImports),
              namespaceImports: new Map(namespaceImports),
              behaviorNotes: extractDeclBehaviorSnippets(sf, stmt, name),
            },
            isExp,
          )
        }
      } else {
        for (const decl of decls) {
          if (!ts.isIdentifier(decl.name)) continue
          const name = decl.name.text
          const declPrinted = stripEmDashes(printNode(decl))
          const candidate = `${isExp ? 'export ' : ''}declare const ${declPrinted}${declPrinted.endsWith(';') ? '' : ';'}`
          if (isValidTypesTsBlock(ts, candidate)) {
            record(
              {
                name,
                kind: 'const',
                statements: [candidate],
                path: filePath,
                importedTypes: new Map(externalImports),
                namespaceImports: new Map(namespaceImports),
                behaviorNotes: extractDeclBehaviorSnippets(sf, stmt, name),
              },
              isExp,
            )
          }
        }
      }
    } else if (ts.isModuleDeclaration(stmt) && ts.isIdentifier(stmt.name)) {
      const name = stmt.name.text
      const printed = normalizePrintedStatement(ts, printNode(stmt), stmt)
      if (printed && isValidTypesTsBlock(ts, printed)) {
        record(
          {
            name,
            kind: 'namespace',
            statements: [printed],
            path: filePath,
            importedTypes: new Map(externalImports),
            namespaceImports: new Map(namespaceImports),
            behaviorNotes: extractDeclBehaviorSnippets(sf, stmt, name),
          },
          isExp,
        )
      }
    }
  }

  for (const { exported: expName, local: locName } of sameFileNamedExports) {
    if (exported.has(expName)) continue
    const privEntry = priv.get(locName)
    if (!privEntry) continue
    exported.set(expName, {
      ...privEntry,
      name: expName,
      statements: privEntry.statements.map((s) => (/^export\b/.test(s) ? s : `export ${s}`)),
    })
    exportOrder.push(expName)
  }

  return {
    filePath,
    exported,
    priv,
    exportOrder,
    localAliases,
    localStarReexports,
    localNamedReexports,
    localImports,
    externalImports,
    namespaceImports,
    externalStarReexports,
    externalNamedReexports,
  }
}

/**
 * Parse `.d.ts` files (or README fallback code blocks) with TypeScript's AST and print every
 * declaration cleanly stripped of JSDoc comments via `ts.createPrinter({ removeComments: true })`,
 * preserving overloads, generics, optionality, literal unions, inheritance, and re-exports.
 */
export function indexCommentFreeDeclarations(
  declarations: ReadonlyArray<{ path: string; text: string }>,
  readme?: string | null,
  preferredDtsPath?: string,
): PrintedAstIndex {
  const ts = loadTypeScript()
  const printer = ts.createPrinter({ removeComments: true })
  const byName = new Map<string, PrintedAstDeclEntry>()
  const privateByName = new Map<string, PrintedAstDeclEntry>()
  const aliases = new Map<string, string>()
  const externalImports = new Map<string, ExternalTypeImportRef>()
  const namespaceImports = new Map<string, { packageName: string; subpath: string }>()
  const starReexports: Array<{ packageName: string; subpath: string }> = []
  const exportOrder: string[] = []

  const preferNative = Boolean(preferredDtsPath && /\.native\.d\.ts$/i.test(preferredDtsPath))
  const files: Array<{ path: string; text: string }> =
    declarations.length > 0
      ? [...declarations].sort((a, b) => {
          if (preferredDtsPath) {
            if (a.path === preferredDtsPath && b.path !== preferredDtsPath) return -1
            if (b.path === preferredDtsPath && a.path !== preferredDtsPath) return 1
          }
          if (!preferNative) {
            const aNative = /\.native\.d\.ts$/i.test(a.path) ? 1 : 0
            const bNative = /\.native\.d\.ts$/i.test(b.path) ? 1 : 0
            if (aNative !== bNative) return aNative - bNative
          }
          return a.path.localeCompare(b.path)
        })
      : extractReadmeDeclarationFiles(readme)

  const mergeExport = (entry: PrintedAstDeclEntry): void => {
    const existing = byName.get(entry.name)
    if (!existing) {
      byName.set(entry.name, {
        ...entry,
        statements: [...entry.statements],
        importedTypes: new Map(entry.importedTypes),
        namespaceImports: new Map(entry.namespaceImports),
        behaviorNotes: [...entry.behaviorNotes],
      })
      exportOrder.push(entry.name)
      return
    }
    if (
      existing.kind === entry.kind &&
      (entry.kind === 'function' ||
        entry.kind === 'component' ||
        entry.kind === 'hook' ||
        entry.kind === 'interface' ||
        entry.kind === 'class')
    ) {
      for (const s of entry.statements) {
        if (!existing.statements.includes(s)) existing.statements.push(s)
      }
      for (const [k, v] of entry.importedTypes) existing.importedTypes.set(k, v)
      for (const [k, v] of entry.namespaceImports) existing.namespaceImports.set(k, v)
      for (const note of entry.behaviorNotes) {
        if (!existing.behaviorNotes.includes(note)) existing.behaviorNotes.push(note)
      }
    }
  }

  for (const file of files) {
    const parsed = parseSingleDeclFileCommentFree(ts, file.path, file.text, printer)
    for (const [k, v] of parsed.externalImports) {
      if (!externalImports.has(k)) externalImports.set(k, v)
    }
    for (const [k, v] of parsed.namespaceImports) {
      if (!namespaceImports.has(k)) namespaceImports.set(k, v)
    }
    for (const ref of parsed.externalStarReexports) {
      if (
        !starReexports.some((r) => r.packageName === ref.packageName && r.subpath === ref.subpath)
      ) {
        starReexports.push(ref)
      }
    }
    for (const { exported: expName, ref } of parsed.externalNamedReexports) {
      externalImports.set(expName, ref)
      if (!exportOrder.includes(expName)) exportOrder.push(expName)
    }
    for (const [alias, target] of parsed.localAliases) aliases.set(alias, target)
    for (const name of parsed.exportOrder) {
      const entry = parsed.exported.get(name)
      if (entry) mergeExport(entry)
    }
    for (const [name, entry] of parsed.priv) {
      if (!privateByName.has(name)) privateByName.set(name, entry)
    }
  }

  return {
    byName,
    privateByName,
    aliases,
    externalImports,
    namespaceImports,
    starReexports,
    exportOrder,
  }
}

/**
 * Graph-confined AST declaration indexer starting from a concrete subpath entry `.d.ts` file:
 * follows relative `export * from` and `export { ... } from` edges strictly inside `realPkgRoot`
 * so root and subpath export surfaces stay accurately isolated while local imported helper types
 * remain available in `privateByName` for `### Referenced types`.
 */
function indexCommentFreeDeclarationsFromEntry(
  ts: TS,
  realPkgRoot: string,
  entryFile: string,
  io: typeof fs,
  fileCache: Map<string, ParsedDeclFileInfo>,
): { index: PrintedAstIndex; entryText: string } {
  const printer = ts.createPrinter({ removeComments: true })
  let bytesBudget = 4 * 1024 * 1024
  let filesBudget = 200

  const loadFile = (absPath: string): ParsedDeclFileInfo | null => {
    const cached = fileCache.get(absPath)
    if (cached) return cached
    if (filesBudget <= 0 || bytesBudget <= 0) return null
    try {
      const stat = io.statSync(absPath)
      if (!stat.isFile() || stat.size > Math.min(MAX_SINGLE_FILE_BYTES, bytesBudget)) return null
      const text = io.readFileSync(absPath, 'utf8')
      bytesBudget -= stat.size
      filesBudget--
      const parsed = parseSingleDeclFileCommentFree(ts, absPath, text, printer, (spec) =>
        resolveRelativeDeclFile(realPkgRoot, absPath, spec, io),
      )
      fileCache.set(absPath, parsed)
      return parsed
    } catch (_error) {
      return null
    }
  }

  const byName = new Map<string, PrintedAstDeclEntry>()
  const privateByName = new Map<string, PrintedAstDeclEntry>()
  const aliases = new Map<string, string>()
  const externalImports = new Map<string, ExternalTypeImportRef>()
  const namespaceImports = new Map<string, { packageName: string; subpath: string }>()
  const starReexports: Array<{ packageName: string; subpath: string }> = []
  const exportOrder: string[] = []
  const visitedForFull = new Set<string>()
  const visitedForPrivate = new Set<string>()

  const mergeExport = (name: string, entry: PrintedAstDeclEntry): void => {
    const existing = byName.get(name)
    if (!existing) {
      byName.set(name, {
        ...entry,
        name,
        statements: [...entry.statements],
        importedTypes: new Map(entry.importedTypes),
        namespaceImports: new Map(entry.namespaceImports),
        behaviorNotes: [...entry.behaviorNotes],
      })
      if (!exportOrder.includes(name)) exportOrder.push(name)
      return
    }
    if (
      existing.kind === entry.kind &&
      (entry.kind === 'function' ||
        entry.kind === 'component' ||
        entry.kind === 'hook' ||
        entry.kind === 'interface' ||
        entry.kind === 'class')
    ) {
      for (const s of entry.statements) {
        if (!existing.statements.includes(s)) existing.statements.push(s)
      }
      for (const [k, v] of entry.importedTypes) existing.importedTypes.set(k, v)
      for (const [k, v] of entry.namespaceImports) existing.namespaceImports.set(k, v)
      for (const note of entry.behaviorNotes) {
        if (!existing.behaviorNotes.includes(note)) existing.behaviorNotes.push(note)
      }
    }
  }

  const recordPrivateFromFile = (absPath: string, depth: number): void => {
    if (depth > 3 || visitedForPrivate.has(absPath)) return
    visitedForPrivate.add(absPath)
    const parsed = loadFile(absPath)
    if (!parsed) return
    for (const [k, v] of parsed.externalImports) {
      if (!externalImports.has(k)) externalImports.set(k, v)
    }
    for (const [k, v] of parsed.namespaceImports) {
      if (!namespaceImports.has(k)) namespaceImports.set(k, v)
    }
    for (const [k, v] of parsed.exported) {
      if (!privateByName.has(k)) privateByName.set(k, v)
    }
    for (const [k, v] of parsed.priv) {
      if (!privateByName.has(k)) privateByName.set(k, v)
    }
    for (const imp of parsed.localImports) {
      recordPrivateFromFile(imp, depth + 1)
    }
  }

  const lookupInFile = (
    absPath: string,
    targetName: string,
    seen: Set<string>,
  ):
    | { entry: PrintedAstDeclEntry; aliasOf?: string }
    | { externalRef: ExternalTypeImportRef }
    | null => {
    const key = `${absPath}\0${targetName}`
    if (seen.has(key)) return null
    seen.add(key)
    const parsed = loadFile(absPath)
    if (!parsed) return null
    const direct = parsed.exported.get(targetName)
    if (direct) return { entry: direct }
    const localTarget = parsed.localAliases.get(targetName)
    if (localTarget) {
      const aliased = parsed.exported.get(localTarget) ?? parsed.priv.get(localTarget)
      if (aliased) return { entry: aliased, aliasOf: localTarget }
    }
    for (const named of parsed.localNamedReexports) {
      if (named.exported !== targetName) continue
      const hit = lookupInFile(named.fromFile, named.local, seen)
      if (hit) {
        if ('entry' in hit && named.local !== targetName && !hit.aliasOf) {
          return { entry: hit.entry, aliasOf: named.local }
        }
        return hit
      }
    }
    for (const ext of parsed.externalNamedReexports) {
      if (ext.exported === targetName) return { externalRef: ext.ref }
    }
    for (const starFile of parsed.localStarReexports) {
      const hit = lookupInFile(starFile, targetName, seen)
      if (hit) return hit
    }
    return null
  }

  const walkExports = (absPath: string): void => {
    if (visitedForFull.has(absPath)) return
    visitedForFull.add(absPath)
    const parsed = loadFile(absPath)
    if (!parsed) return
    for (const [k, v] of parsed.externalImports) {
      if (!externalImports.has(k)) externalImports.set(k, v)
    }
    for (const [k, v] of parsed.namespaceImports) {
      if (!namespaceImports.has(k)) namespaceImports.set(k, v)
    }
    for (const ref of parsed.externalStarReexports) {
      if (
        !starReexports.some((r) => r.packageName === ref.packageName && r.subpath === ref.subpath)
      ) {
        starReexports.push(ref)
      }
    }
    for (const { exported: expName, ref } of parsed.externalNamedReexports) {
      externalImports.set(expName, ref)
      if (!exportOrder.includes(expName)) exportOrder.push(expName)
    }
    for (const [alias, target] of parsed.localAliases) aliases.set(alias, target)
    for (const name of parsed.exportOrder) {
      const entry = parsed.exported.get(name)
      if (entry) mergeExport(name, entry)
    }
    for (const [name, entry] of parsed.priv) {
      if (!privateByName.has(name)) privateByName.set(name, entry)
    }
    for (const named of parsed.localNamedReexports) {
      const hit = lookupInFile(named.fromFile, named.local, new Set<string>())
      if (!hit) continue
      if ('externalRef' in hit) {
        externalImports.set(named.exported, hit.externalRef)
        if (!exportOrder.includes(named.exported)) exportOrder.push(named.exported)
      } else {
        mergeExport(named.exported, hit.entry)
        if (named.local !== named.exported) aliases.set(named.exported, named.local)
      }
      recordPrivateFromFile(named.fromFile, 0)
    }
    for (const starFile of parsed.localStarReexports) {
      walkExports(starFile)
    }
    for (const imp of parsed.localImports) {
      recordPrivateFromFile(imp, 0)
    }
  }

  let entryText: string
  try {
    entryText = io.readFileSync(entryFile, 'utf8')
  } catch (_error) {
    entryText = ''
  }
  walkExports(entryFile)

  return {
    index: {
      byName,
      privateByName,
      aliases,
      externalImports,
      namespaceImports,
      starReexports,
      exportOrder,
    },
    entryText,
  }
}

interface ReferencedTypeTarget {
  localName: string
  targetName: string
  targetPackage?: string
  targetSubpath?: string
}

function referencedTypeTargetsFromDecl(
  declaration: string,
  selfName: string,
  namespaceImports?: ReadonlyMap<string, { packageName: string; subpath: string }>,
  importedTypes?: ReadonlyMap<string, ExternalTypeImportRef>,
): ReferencedTypeTarget[] {
  const out: ReferencedTypeTarget[] = []
  const seen = new Set<string>()
  const push = (target: ReferencedTypeTarget): void => {
    if (!target.targetName || BUILTIN_TYPES_VIEW_NAMES.has(target.targetName)) return
    if (target.targetName.startsWith('$Zod')) return
    if (!target.targetPackage && target.targetName === selfName) return
    const key = `${target.targetPackage ?? ''}:${target.targetSubpath ?? ''}:${target.targetName}`
    if (seen.has(key)) return
    seen.add(key)
    out.push(target)
  }

  let code = declaration.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ')
  code = code.replace(
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)\s*\.\s*([A-Za-z_$][A-Za-z0-9_$]*)/g,
    (_full, spec: string, sym: string) => {
      if (spec.startsWith('@molecule/') && /^[A-Z]/.test(sym)) {
        const ref = parseMoleculeSpecifierRef(spec)
        push({
          localName: `${ref.packageName}:${sym}`,
          targetName: sym,
          targetPackage: ref.packageName,
          targetSubpath: ref.subpath,
        })
      }
      return ' '
    },
  )
  code = code.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, ' ')

  if (namespaceImports && namespaceImports.size > 0) {
    code = code.replace(
      /\b([A-Za-z_$][A-Za-z0-9_$]*)\s*\.\s*([A-Z][A-Za-z0-9_$]*)\b/g,
      (full, ns: string, sym: string) => {
        const ref = namespaceImports.get(ns)
        if (!ref) return full
        push({
          localName: `${ns}.${sym}`,
          targetName: sym,
          targetPackage: ref.packageName,
          targetSubpath: ref.subpath,
        })
        return ' '
      },
    )
  }

  for (const match of code.matchAll(/\b([A-Z][A-Za-z0-9_$]*)\b/g)) {
    const id = match[1]!
    if (namespaceImports?.has(id)) continue
    const ext = importedTypes?.get(id)
    if (ext) {
      push({
        localName: id,
        targetName: ext.importedName,
        targetPackage: ext.packageName,
        targetSubpath: ext.subpath,
      })
    } else {
      push({ localName: id, targetName: id })
    }
  }
  return out
}

/** Narrow an interface or object type alias AST declaration to explicitly requested member names. */
function narrowDeclarationToMembers(
  ts: TS,
  declaration: string,
  memberFilter: ReadonlySet<string>,
): string | null {
  const sf = ts.createSourceFile('narrow.d.ts', declaration, ts.ScriptTarget.Latest, true)
  const parseDiags = (
    sf as tsTypes.SourceFile & { parseDiagnostics?: readonly tsTypes.Diagnostic[] }
  ).parseDiagnostics
  if ((parseDiags?.length ?? 0) > 0 || sf.statements.length !== 1) return null
  const stmt = sf.statements[0]!
  let members: tsTypes.NodeArray<tsTypes.TypeElement> | null = null
  let openBracePos = -1
  let closeBracePos = -1
  if (ts.isInterfaceDeclaration(stmt)) {
    members = stmt.members
    const openTok = stmt.getChildren(sf).find((c) => c.kind === ts.SyntaxKind.OpenBraceToken)
    const closeTok = stmt.getChildren(sf).find((c) => c.kind === ts.SyntaxKind.CloseBraceToken)
    if (openTok && closeTok) {
      openBracePos = openTok.getStart(sf)
      closeBracePos = closeTok.getStart(sf)
    }
  } else if (ts.isTypeAliasDeclaration(stmt) && ts.isTypeLiteralNode(stmt.type)) {
    members = stmt.type.members
    openBracePos = stmt.type.getStart(sf)
    closeBracePos = stmt.type.getEnd() - 1
  }
  if (!members || members.length === 0 || openBracePos < 0 || closeBracePos <= openBracePos) {
    return null
  }
  const matched: string[] = []
  let omittedCount = 0
  for (const member of members) {
    let mName = ''
    if (member.name) {
      if (ts.isIdentifier(member.name) || ts.isPrivateIdentifier(member.name)) {
        mName = member.name.text
      } else if (ts.isStringLiteral(member.name) || ts.isNumericLiteral(member.name)) {
        mName = member.name.text
      }
    }
    if (mName && memberFilter.has(mName)) {
      const raw = declaration.slice(member.getStart(sf, false), member.getEnd()).trim()
      matched.push(`  ${raw.endsWith(';') ? raw : `${raw};`}`)
    } else {
      omittedCount++
    }
  }
  if (matched.length === 0) return null
  const head = declaration.slice(0, openBracePos + 1).trimEnd()
  const tail = declaration.slice(closeBracePos + 1).trim()
  if (omittedCount > 0) {
    matched.push(`  /* +${omittedCount} other members */`)
  }
  const candidate = `${head}\n${matched.join('\n')}\n}${tail}`
  return isValidTypesTsBlock(ts, candidate) ? candidate : null
}

/**
 * Scan installed `@molecule/*` packages in ancestor `node_modules/@molecule/` directories
 * (and optional local overlay + `registry.json` exports) to resolve symbols missing from
 * `queriedPackage` to their actual owning `@molecule/*` package(s).
 *
 * Installed workspace packages always rank ahead of prospective registry matches; ties favor
 * same stack (`app` vs `api`), same framework (`react`, `vue`, etc.), and root entry exports.
 */
export function resolveMissingSymbolOwners(
  missingSymbols: readonly string[],
  queriedPackage: string,
  options: {
    fromDir?: string
    overlayDir?: string | null
    fsImpl?: typeof fs
    registryPackages?: Readonly<Record<string, RegistrySymbolMetaLike>>
    allowProspectiveRegistryFallback?: boolean
    conditions?: readonly string[]
  } = {},
): Record<string, MissingSymbolOwner[]> {
  const uniqueMissing = [...new Set(missingSymbols.map((s) => s.trim()).filter(Boolean))]
  if (uniqueMissing.length === 0) return {}

  const io = options.fsImpl ?? fs
  const fromDir = resolve(options.fromDir ?? process.cwd())
  const conditions = options.conditions?.length ? options.conditions : DEFAULT_EXPORT_CONDITIONS
  const queriedFull = queriedPackage.startsWith('@molecule/')
    ? queriedPackage
    : `@molecule/${queriedPackage}`
  const queriedStack = moleculePackageStack(queriedFull)
  const queriedFramework = inferPackageFramework(
    queriedFull,
    options.registryPackages?.[queriedFull],
  )

  const installedByPkg = new Map<string, string>()
  const scanScopeDir = (scopeDir: string): void => {
    try {
      const entries = io.readdirSync(scopeDir, { withFileTypes: true })
      for (const entry of entries) {
        if (installedByPkg.size >= 2048) break
        if (!entry.isDirectory() && !entry.isSymbolicLink()) continue
        const pkgName = `@molecule/${entry.name}`
        if (pkgName === queriedFull || installedByPkg.has(pkgName)) continue
        try {
          const realRoot = io.realpathSync(join(scopeDir, entry.name))
          if (io.existsSync(join(realRoot, 'package.json'))) {
            installedByPkg.set(pkgName, realRoot)
          }
        } catch (_error) {
          continue
        }
      }
    } catch (_error) {
      // No node_modules/@molecule at this level.
    }
  }

  let dir = fromDir
  for (;;) {
    scanScopeDir(join(dir, 'node_modules', '@molecule'))
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }

  // Also scan direct workspace child packages (e.g. `app/node_modules/@molecule` or
  // `api/node_modules/@molecule`) and sibling sub-apps when invoked from a project root or sub-app.
  const workspaceSubdirs = new Set<string>(['app', 'api', 'web', 'site'])
  const rootPkgJson = readConfinedPackageJson(fromDir, io)
  const rawWorkspaces = Array.isArray(rootPkgJson?.workspaces)
    ? rootPkgJson.workspaces
    : rootPkgJson?.workspaces &&
        typeof rootPkgJson.workspaces === 'object' &&
        Array.isArray((rootPkgJson.workspaces as { packages?: unknown }).packages)
      ? (rootPkgJson.workspaces as { packages: unknown[] }).packages
      : []
  for (const entry of rawWorkspaces) {
    if (typeof entry !== 'string') continue
    const clean = entry
      .replace(/^\.\//, '')
      .replace(/\/\*+$/, '')
      .trim()
    if (clean && !clean.includes('*') && !clean.includes('..')) {
      workspaceSubdirs.add(clean)
    }
  }
  for (const sub of workspaceSubdirs) {
    scanScopeDir(join(fromDir, sub, 'node_modules', '@molecule'))
  }
  const fromBase = relative(dirname(fromDir), fromDir)
  if (fromBase === 'app' || fromBase === 'api' || fromBase === 'web' || fromBase === 'site') {
    for (const sib of ['app', 'api', 'web', 'site']) {
      if (sib !== fromBase) {
        scanScopeDir(join(dirname(fromDir), sib, 'node_modules', '@molecule'))
      }
    }
  }

  // Also check configured local overlay packages not already installed in node_modules.
  const overlayDir =
    options.overlayDir !== undefined
      ? options.overlayDir
      : getConfiguredLocalOverlayDir(process.env)
  if (overlayDir) {
    try {
      const realOverlay = io.realpathSync(overlayDir)
      let overlayAdded = 0
      for (const entry of io.readdirSync(realOverlay, { withFileTypes: true })) {
        if (overlayAdded >= 1024 || installedByPkg.size >= 2048) break
        if (!entry.isDirectory()) continue
        const pkgName = entry.name.startsWith('@molecule/') ? entry.name : `@molecule/${entry.name}`
        if (pkgName === queriedFull || installedByPkg.has(pkgName)) continue
        const verified = resolveVerifiedLocalOverlayRoot(pkgName, realOverlay, io)
        if (verified) {
          installedByPkg.set(pkgName, verified)
          overlayAdded++
        }
      }
    } catch (_error) {
      // Unreadable overlay root is non-fatal.
    }
  }

  const ts = loadTypeScript()
  const ownersBySymbol = new Map<string, MissingSymbolOwner[]>()
  const addOwner = (sym: string, owner: MissingSymbolOwner): void => {
    if (owner.packageName === queriedFull) return
    const list = ownersBySymbol.get(sym) ?? []
    if (!list.some((o) => o.importPath === owner.importPath)) {
      list.push(owner)
      ownersBySymbol.set(sym, list)
    }
  }

  const useScanCache = io === fs
  const condKey = conditions.join(',')
  for (const [pkgName, realRoot] of installedByPkg) {
    let pkgJson: RawPackageJson | null
    let pkgVersion: string | undefined
    let rootEntryFile: string | undefined
    let combinedDeclText: string

    if (useScanCache) {
      let pkgMtimeMs: number
      let distMtimeMs: number
      try {
        pkgMtimeMs = io.statSync(join(realRoot, 'package.json')).mtimeMs
      } catch (_error) {
        continue
      }
      try {
        distMtimeMs = io.statSync(join(realRoot, 'dist')).mtimeMs
      } catch (_error) {
        distMtimeMs = 0
      }
      const cacheKey = `${realRoot}\0${condKey}`
      const cached = installedOwnerScanCache.get(cacheKey)
      if (cached && cached.pkgMtimeMs === pkgMtimeMs && cached.distMtimeMs === distMtimeMs) {
        pkgJson = cached.pkgJson
        pkgVersion = cached.pkgVersion
        rootEntryFile = cached.rootEntryFile
        combinedDeclText = cached.combinedDeclText
      } else {
        pkgJson = readConfinedPackageJson(realRoot, io)
        if (!pkgJson) continue
        pkgVersion = typeof pkgJson.version === 'string' ? pkgJson.version : undefined
        const declFiles = readConfinedOverlayDeclarations(realRoot, io)
        const rootEntry = resolveSubpathDeclarationEntry(realRoot, pkgJson, '.', conditions, io)
        if (rootEntry.status === 'found' && rootEntry.entryFile) {
          rootEntryFile = rootEntry.entryFile
          if (!declFiles.some((f) => resolve(realRoot, f.path) === rootEntry.entryFile)) {
            try {
              declFiles.push({
                path: relative(realRoot, rootEntry.entryFile),
                text: io.readFileSync(rootEntry.entryFile, 'utf8'),
              })
            } catch (_error) {
              // Ignore unreadable root entry.
            }
          }
        }
        combinedDeclText = declFiles.map((f) => f.text).join('\n')
        lruSet(
          installedOwnerScanCache,
          cacheKey,
          {
            pkgMtimeMs,
            distMtimeMs,
            pkgJson,
            ...(pkgVersion ? { pkgVersion } : {}),
            ...(rootEntryFile ? { rootEntryFile } : {}),
            combinedDeclText,
          },
          2048,
        )
      }
    } else {
      pkgJson = readConfinedPackageJson(realRoot, io)
      if (!pkgJson) continue
      pkgVersion = typeof pkgJson.version === 'string' ? pkgJson.version : undefined
      const declFiles = readConfinedOverlayDeclarations(realRoot, io)
      const rootEntry = resolveSubpathDeclarationEntry(realRoot, pkgJson, '.', conditions, io)
      if (rootEntry.status === 'found' && rootEntry.entryFile) {
        rootEntryFile = rootEntry.entryFile
        if (!declFiles.some((f) => resolve(realRoot, f.path) === rootEntry.entryFile)) {
          try {
            declFiles.push({
              path: relative(realRoot, rootEntry.entryFile),
              text: io.readFileSync(rootEntry.entryFile, 'utf8'),
            })
          } catch (_error) {
            // Ignore unreadable root entry.
          }
        }
      }
      combinedDeclText = declFiles.map((f) => f.text).join('\n')
    }

    // Fast substring pre-filter: only parse AST for packages that actually mention a missing symbol.
    const candidateSyms = uniqueMissing.filter((sym) => combinedDeclText.includes(sym))
    if (candidateSyms.length === 0) continue

    const fileCache = new Map<string, ParsedDeclFileInfo>()
    const matchedRoot = new Set<string>()
    if (rootEntryFile) {
      const { index } = indexCommentFreeDeclarationsFromEntry(
        ts,
        realRoot,
        rootEntryFile,
        io,
        fileCache,
      )
      for (const sym of candidateSyms) {
        if (index.byName.has(sym) || index.aliases.has(sym) || index.exportOrder.includes(sym)) {
          addOwner(sym, {
            packageName: pkgName,
            importPath: pkgName,
            ...(pkgVersion ? { version: pkgVersion } : {}),
            source: 'installed',
          })
          matchedRoot.add(sym)
        }
      }
    }

    const remainingForSubpaths = candidateSyms.filter((sym) => !matchedRoot.has(sym))
    if (remainingForSubpaths.length > 0) {
      for (const sp of listPublicSubpaths(pkgJson)) {
        if (sp === '.') continue
        const subEntry = resolveSubpathDeclarationEntry(realRoot, pkgJson, sp, conditions, io)
        if (subEntry.status !== 'found' || !subEntry.entryFile) continue
        const { index } = indexCommentFreeDeclarationsFromEntry(
          ts,
          realRoot,
          subEntry.entryFile,
          io,
          fileCache,
        )
        const cleanSub = sp.replace(/^\.\//, '')
        for (const sym of remainingForSubpaths) {
          if (index.byName.has(sym) || index.aliases.has(sym) || index.exportOrder.includes(sym)) {
            addOwner(sym, {
              packageName: pkgName,
              importPath: `${pkgName}/${cleanSub}`,
              ...(pkgVersion ? { version: pkgVersion } : {}),
              subpath: sp,
              source: 'installed',
            })
          }
        }
      }
    }
  }

  // Fallback to registry.json exports for any missing symbol not already owned by an installed package.
  if (options.registryPackages && options.allowProspectiveRegistryFallback !== false) {
    for (const sym of uniqueMissing) {
      const existing = ownersBySymbol.get(sym)
      if (existing && existing.length > 0) continue
      for (const [pkgName, meta] of Object.entries(options.registryPackages)) {
        if (pkgName === queriedFull) continue
        if (meta.replacedBy || meta.ui?.hidden || meta.selection === 'scaffold-only') continue
        if (Array.isArray(meta.exports) && meta.exports.includes(sym)) {
          addOwner(sym, {
            packageName: pkgName,
            importPath: pkgName,
            source: 'prospective',
          })
        }
      }
    }
  }

  const scoreOwner = (owner: MissingSymbolOwner): number => {
    let score = owner.source === 'installed' ? 100 : 10
    const ownerStack = moleculePackageStack(owner.packageName)
    if (queriedStack && ownerStack === queriedStack) score += 40
    if (queriedFramework) {
      const ownerFw = inferPackageFramework(
        owner.packageName,
        options.registryPackages?.[owner.packageName],
      )
      if (ownerFw === queriedFramework) score += 30
      else if (ownerFw === undefined) score += 10
      else score -= 20
    }
    if (!owner.subpath) score += 4
    return score
  }

  const out: Record<string, MissingSymbolOwner[]> = {}
  for (const sym of uniqueMissing) {
    const collected = ownersBySymbol.get(sym)
    if (!collected || collected.length === 0) continue
    collected.sort(
      (a, b) =>
        scoreOwner(b) - scoreOwner(a) ||
        a.importPath.length - b.importPath.length ||
        a.importPath.localeCompare(b.importPath),
    )
    out[sym] = collected.slice(0, 4)
  }
  return out
}

function formatTypesOwnerCall(
  owner: MissingSymbolOwner,
  sym: string,
  toolStyle: 'mcp' | 'cli' | 'ide',
): string {
  if (toolStyle === 'cli') {
    const verArg = owner.version ? ` --version ${JSON.stringify(owner.version)}` : ''
    return `run ${CLI_COMMAND} docs ${owner.importPath} --view types --symbols ${JSON.stringify(sym)}${verArg}`
  }
  const toolName = toolStyle === 'ide' ? 'read_molecule_doc' : 'read_package_doc'
  const call = JSON.stringify({
    name: owner.importPath,
    view: 'types',
    symbols: [sym],
    ...(owner.version ? { version: owner.version } : {}),
  })
  return `call ${toolName}(${call})`
}

function formatTypesContinuationCall(
  importPath: string,
  symbols: readonly string[],
  version: string | undefined,
  toolStyle: 'mcp' | 'cli' | 'ide',
): { nextRequest: Record<string, unknown>; text: string } {
  const nextRequest: Record<string, unknown> = {
    name: importPath,
    view: 'types',
    symbols: [...symbols],
    ...(version ? { version } : {}),
  }
  if (toolStyle === 'cli') {
    const verArg = version ? ` --version ${JSON.stringify(version)}` : ''
    return {
      nextRequest,
      text: `${CLI_COMMAND} docs ${importPath} --view types --symbols ${JSON.stringify(symbols.join(','))}${verArg}`,
    }
  }
  const toolName = toolStyle === 'ide' ? 'read_molecule_doc' : 'read_package_doc'
  return {
    nextRequest,
    text: `${toolName}(${JSON.stringify(nextRequest)})`,
  }
}

function buildCompactTypesBehaviorBlock(opts: {
  wiring?: PackageWiringInfo
  companions?: readonly ContractCompanionInfo[]
  entryCompanionPackages?: readonly string[]
  declarativeGuarantees?: readonly string[]
  toolStyle?: 'mcp' | 'ide' | 'cli'
  entryText: string
  readmeText: string | null
  subpath?: string
  subpathContextSymbols?: readonly string[]
  deliveredEntries: readonly PrintedAstDeclEntry[]
  referencedEntries?: readonly PrintedAstDeclEntry[]
  requestedSymbols?: readonly string[]
  isExplicitSymbols?: boolean
  maxChars: number
  tightExplicitBudget?: boolean
}): string | undefined {
  if (opts.maxChars < 120) return undefined
  const bullets: string[] = []
  const seenExact = new Set<string>()
  const seenBody = new Set<string>()
  const compactForTight = opts.tightExplicitBudget === true
  const pushBullet = (raw: string, ownerIdentity?: string): void => {
    const clean = stripEmDashes(
      raw
        .replace(/^\s*[-*]\s+/, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    if (!clean) return
    const { exactKey, bodyKey } = canonicalBehaviorDedupKeys(clean, ownerIdentity)
    if (seenExact.has(exactKey) || seenBody.has(bodyKey)) return
    seenExact.add(exactKey)
    seenBody.add(bodyKey)
    const formatted = compactForTight
      ? isConsequentialAuthPrivacyGuarantee(clean)
        ? compactConsequentialGuarantee(clean, 380)
        : formatCompleteBehaviorBullet(
            clean,
            TIGHT_BEHAVIOR_BULLET_MAX_CHARS,
            BEHAVIOR_SINGLE_SENTENCE_MAX_CHARS,
          )
      : clean
    bullets.push(`- ${formatted}`)
  }

  const wiringLines: string[] = []
  if (opts.wiring?.snippet) {
    wiringLines.push(`Wiring: \`${opts.wiring.snippet}\``)
  } else if (opts.wiring?.note) {
    wiringLines.push(`Wiring: ${opts.wiring.note}`)
  } else if (opts.wiring?.implements) {
    wiringLines.push(`Implements: ${opts.wiring.implements}`)
  }
  if (opts.wiring?.envVars && opts.wiring.envVars.length > 0) {
    const envList = opts.wiring.envVars
      .map((e) => `${e.name}${e.required ? ' (required)' : ''}`)
      .join(', ')
    wiringLines.push(`Env: ${envList}`)
  }
  if (opts.companions && opts.companions.length > 0) {
    const compSummary = opts.companions
      .map(
        (c) => `\`${c.packageName}\` [${c.installed ? 'installed' : 'not installed'}]: ${c.role}`,
      )
      .join('; ')
    wiringLines.push(`Companions: ${compSummary}`)
    const missing = opts.companions.filter((c) => c.installSuggested && !c.installed)
    if (missing.length > 0) {
      const names = missing.map((c) => c.packageName)
      const cmd =
        opts.toolStyle === 'cli'
          ? `${CLI_COMMAND} add ${names.join(' ')}`
          : names.length === 1
            ? `add_package({ name: ${JSON.stringify(names[0])} })`
            : `add_package({ names: ${JSON.stringify(names)} })`
      wiringLines.push(`Install missing companions if needed: \`${cmd}\``)
    }
  }

  const isPureTypeOnlyEarly =
    Boolean(opts.isExplicitSymbols) &&
    opts.deliveredEntries.length > 0 &&
    opts.deliveredEntries.every(
      (e) => e.kind === 'interface' || e.kind === 'type' || e.kind === 'enum',
    )
  const installedRes = extractInstalledBehaviorNotes(
    opts.entryText,
    opts.readmeText,
    undefined,
    opts.subpath ?? '.',
    opts.subpathContextSymbols,
    opts.declarativeGuarantees,
    { skipFallbackProse: isPureTypeOnlyEarly },
  )
  const companionPackagesForStrip =
    opts.entryCompanionPackages && opts.entryCompanionPackages.length > 0
      ? opts.entryCompanionPackages
      : (opts.companions ?? []).map((c) => c.packageName)
  const installedNotes =
    companionPackagesForStrip.length > 0
      ? installedRes.notes.filter(
          (note) => !isPureCompanionListNote(note, companionPackagesForStrip),
        )
      : installedRes.notes

  if (opts.isExplicitSymbols) {
    const hasResolvedTargets = opts.deliveredEntries.length > 0
    const propNotePrefixRe = /^[A-Za-z_$][A-Za-z0-9_$]*\.[A-Za-z_$][A-Za-z0-9_$]*\s*:/
    for (const entry of opts.deliveredEntries) {
      for (const note of entry.behaviorNotes) {
        if (
          installedRes.hasAuthoredGuarantees &&
          propNotePrefixRe.test(note) &&
          !HIGH_SEVERITY_PROPERTY_BEHAVIOR_RE.test(note)
        ) {
          continue
        }
        pushBullet(note, entry.name)
      }
    }
    for (const refEntry of opts.referencedEntries ?? []) {
      for (const note of refEntry.behaviorNotes) {
        if (
          installedRes.hasAuthoredGuarantees &&
          propNotePrefixRe.test(note) &&
          !HIGH_SEVERITY_PROPERTY_BEHAVIOR_RE.test(note)
        ) {
          continue
        }
        pushBullet(note, refEntry.name)
      }
    }
    if (!isPureTypeOnlyEarly) {
      for (const w of wiringLines) pushBullet(w)
    }
    const relatedNames = new Set<string>([
      ...(opts.requestedSymbols ?? []),
      ...opts.deliveredEntries.map((e) => e.name),
      ...(opts.referencedEntries ?? []).map((e) => e.name),
    ])
    const needles = [...relatedNames].map((s) => s.toLowerCase()).filter((s) => s.length >= 4)
    const otherTokens = new Set<string>()
    for (const name of opts.subpathContextSymbols ?? []) {
      if (name.length >= 4 && !relatedNames.has(name)) {
        otherTokens.add(name)
        const propsStem = name.endsWith('Props') ? name.slice(0, -5) : ''
        if (propsStem.length >= 4 && !relatedNames.has(propsStem)) otherTokens.add(propsStem)
      }
    }
    const otherExportRegexes = [...otherTokens].map(
      (name) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`),
    )
    const matchingInstalled: string[] = []
    const generalInstalled: string[] = []
    const trailingMeta: string[] = []
    for (const note of installedNotes) {
      if (/^Full tables:/i.test(note)) {
        if (
          !isPureTypeOnlyEarly ||
          opts.deliveredEntries.some((e) => /Margin|Dom|Html|Element|Router|Option/i.test(e.name))
        ) {
          trailingMeta.push(note)
        }
        continue
      }
      if (
        isPureTypeOnlyEarly &&
        /^DOM selectors:/i.test(note) &&
        !opts.deliveredEntries.some((e) => /Margin|Dom|Html|Element|Router|Option/i.test(e.name))
      ) {
        continue
      }
      const low = note.toLowerCase()
      const matchesRelated =
        (needles.length > 0 && needles.some((n) => low.includes(n))) ||
        ((relatedNames.has('UIClassMapPrimitives') || relatedNames.has('UIClassMap')) &&
          /\bcm\./.test(note))
      if (matchesRelated) {
        matchingInstalled.push(note)
      } else if (
        installedRes.hasAuthoredGuarantees ||
        !hasResolvedTargets ||
        !otherExportRegexes.some((re) => re.test(note))
      ) {
        generalInstalled.push(note)
      }
    }
    for (const note of matchingInstalled) pushBullet(note)
    for (const note of generalInstalled) pushBullet(note)
    for (const note of trailingMeta) pushBullet(note)
  } else {
    for (const w of wiringLines) pushBullet(w)
    for (const note of installedNotes) pushBullet(note)
    if (!installedRes.hasAuthoredGuarantees) {
      for (const entry of opts.deliveredEntries) {
        for (const note of entry.behaviorNotes) {
          pushBullet(note, entry.name)
        }
      }
    }
  }

  if (bullets.length === 0) return undefined
  const heading = '### Behavior & wiring'
  const avail = opts.maxChars - heading.length - 1
  if (avail < 60) return undefined
  const kept: string[] = []
  let used = 0
  for (const bullet of bullets) {
    const sepLen = kept.length > 0 ? 1 : 0
    if (used + sepLen + bullet.length > avail) break
    kept.push(bullet)
    used += sepLen + bullet.length
  }
  return kept.length > 0 ? `${heading}\n${kept.join('\n')}` : undefined
}

/**
 * Resolve an installed (or local-overlay) package's exact comment-stripped TypeScript declarations
 * (`view: "types"`) using `ts.createPrinter({ removeComments: true })`, returning complete
 * declarations without mid-block slicing, one compact behavior & wiring block, cross-package
 * missing-symbol owner resolution, and version-bound continuations.
 */
export function resolvePackageTypesView(
  request: PackageTypesViewRequest,
  options: ResolvePackageTypesOptions = {},
): PackageTypesViewResult {
  const io = options.fsImpl ?? fs
  const fromDir = resolve(options.fromDir ?? process.cwd())
  const toolStyle = request.toolStyle ?? 'mcp'
  const conditions = request.conditions?.length
    ? [...request.conditions]
    : [...DEFAULT_EXPORT_CONDITIONS]
  const spec = normalizePackageSpecifier(request.name, request.subpath, {
    defaultScope: options.defaultScope ?? '@molecule',
  })

  if (!spec.valid) {
    const msg = stripEmDashes(spec.error ?? `Invalid package specifier "${request.name}".`)
    return {
      packageName: spec.packageName,
      importPath: spec.importPath,
      subpath: spec.subpath,
      source: 'missing',
      availableSubpaths: [],
      deliveredSymbols: [],
      remainingSymbols: [],
      omittedReferencedTypes: [],
      missingSymbols: request.symbols?.length ? [...request.symbols] : [],
      declarationNote: msg,
      doc: `## ${spec.importPath}\n\n${msg}`,
      found: false,
    }
  }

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
    realPkgRoot = resolveInstalledPackageRoot(spec.packageName, fromDir, io)
    if (realPkgRoot) {
      resolvedSource = 'installed'
    } else if (configuredOverlayDir) {
      realPkgRoot = resolveVerifiedLocalOverlayRoot(spec.packageName, configuredOverlayDir, io)
      if (realPkgRoot) resolvedSource = 'local-overlay'
    }
  }

  if (!realPkgRoot) {
    const msg = `${spec.packageName} is not installed near ${fromDir}.`
    return {
      packageName: spec.packageName,
      importPath: spec.importPath,
      subpath: spec.subpath,
      source: 'missing',
      availableSubpaths: [],
      deliveredSymbols: [],
      remainingSymbols: [],
      omittedReferencedTypes: [],
      missingSymbols: request.symbols?.length ? [...request.symbols] : [],
      declarationNote: msg,
      doc: `## ${spec.importPath}\n\n${msg}`,
      found: false,
    }
  }

  const pkgJson = readConfinedPackageJson(realPkgRoot, io)
  const version = typeof pkgJson?.version === 'string' ? pkgJson.version : undefined
  const installedReadme = readConfinedPackageReadme(realPkgRoot, io)

  if (!pkgJson) {
    const msg = `${spec.packageName} has no readable package.json at its ${resolvedSource === 'local-overlay' ? 'local overlay' : 'installed'} location.`
    return {
      packageName: spec.packageName,
      importPath: spec.importPath,
      subpath: spec.subpath,
      ...(version ? { version } : {}),
      source: resolvedSource,
      availableSubpaths: [],
      deliveredSymbols: [],
      remainingSymbols: [],
      omittedReferencedTypes: [],
      missingSymbols: request.symbols?.length ? [...request.symbols] : [],
      declarationNote: msg,
      doc: `## ${spec.importPath}\n\n${msg}`,
      found: false,
    }
  }

  const entryRes = resolveSubpathDeclarationEntry(
    realPkgRoot,
    pkgJson,
    spec.subpath,
    conditions,
    io,
  )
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

  if (entryRes.status === 'missing_subpath' || entryRes.status === 'escaped') {
    const avail =
      entryRes.availableSubpaths.length > 0 ? entryRes.availableSubpaths.join(', ') : '.'
    const errMsg = stripEmDashes(
      entryRes.status === 'escaped'
        ? `Subpath "${spec.subpath}" of ${spec.packageName} escaped the package root and was blocked.`
        : `Subpath "${spec.subpath}" is not exported by ${spec.packageName}${version ? `@${version}` : ''}. Available subpaths: ${avail}. Root declarations are not substituted for an unavailable subpath.`,
    )
    return {
      packageName: spec.packageName,
      importPath: spec.importPath,
      subpath: spec.subpath,
      ...(version ? { version } : {}),
      source: resolvedSource,
      ...(overlayDigest ? { overlayDigest } : {}),
      availableSubpaths: entryRes.availableSubpaths,
      deliveredSymbols: [],
      remainingSymbols: [],
      omittedReferencedTypes: [],
      missingSymbols: request.symbols?.length ? [...request.symbols] : [],
      missingSubpath: spec.subpath,
      declarationNote: errMsg,
      doc: `## ${spec.importPath}\n\n${errMsg}`,
      found: false,
    }
  }

  const ts = loadTypeScript()
  const pkgFileCache = new Map<string, ParsedDeclFileInfo>()

  let index: PrintedAstIndex
  let entryText = ''
  if (entryRes.status === 'found' && entryRes.entryFile) {
    const indexed = indexCommentFreeDeclarationsFromEntry(
      ts,
      realPkgRoot,
      entryRes.entryFile,
      io,
      pkgFileCache,
    )
    index = indexed.index
    entryText = indexed.entryText
  } else {
    index = indexCommentFreeDeclarations([], installedReadme?.text ?? null)
  }

  const rootIndex =
    spec.subpath === '.'
      ? index
      : (() => {
          const rootEntry = resolveSubpathDeclarationEntry(
            realPkgRoot,
            pkgJson,
            '.',
            conditions,
            io,
          )
          return rootEntry.status === 'found' && rootEntry.entryFile
            ? indexCommentFreeDeclarationsFromEntry(
                ts,
                realPkgRoot,
                rootEntry.entryFile,
                io,
                pkgFileCache,
              ).index
            : index
        })()

  // Lazily index sibling public subpaths when needed (cross-subpath symbol hits or suggestions).
  let cachedSubpathIndexes: Array<{
    subpath: string
    importPath: string
    index: PrintedAstIndex
  }> | null = null
  const getSubpathIndexes = (): Array<{
    subpath: string
    importPath: string
    index: PrintedAstIndex
  }> => {
    if (cachedSubpathIndexes) return cachedSubpathIndexes
    cachedSubpathIndexes = []
    for (const sp of orderFallbackSubpaths(entryRes.availableSubpaths, spec.subpath)) {
      const subEntry = resolveSubpathDeclarationEntry(realPkgRoot, pkgJson, sp, conditions, io)
      if (subEntry.status !== 'found' || !subEntry.entryFile) continue
      const { index: spIdx } = indexCommentFreeDeclarationsFromEntry(
        ts,
        realPkgRoot,
        subEntry.entryFile,
        io,
        pkgFileCache,
      )
      cachedSubpathIndexes.push({
        subpath: sp,
        importPath:
          sp === '.' ? spec.packageName : `${spec.packageName}/${sp.replace(/^\.\//, '')}`,
        index: spIdx,
      })
    }
    return cachedSubpathIndexes
  }

  // Lazily index peer installed `@molecule/*` packages for cross-package re-exports & referenced types.
  const peerAstIndexes = new Map<string, { index: PrintedAstIndex; version?: string } | null>()
  const getPeerAstMeta = (
    peerPkgName: string,
    peerSubpath = '.',
  ): { index: PrintedAstIndex; version?: string } | null => {
    const key = `${peerPkgName}\0${peerSubpath}`
    if (peerAstIndexes.has(key)) return peerAstIndexes.get(key)!
    let peerRoot =
      resolveInstalledPackageRoot(peerPkgName, realPkgRoot, io) ??
      resolveInstalledPackageRoot(peerPkgName, fromDir, io)
    if (!peerRoot && configuredOverlayDir) {
      peerRoot = resolveVerifiedLocalOverlayRoot(peerPkgName, configuredOverlayDir, io)
    }
    if (!peerRoot) {
      peerAstIndexes.set(key, null)
      return null
    }
    const peerJson = readConfinedPackageJson(peerRoot, io)
    if (!peerJson) {
      peerAstIndexes.set(key, null)
      return null
    }
    const peerVersion = typeof peerJson.version === 'string' ? peerJson.version : undefined
    const peerEntry = resolveSubpathDeclarationEntry(
      peerRoot,
      peerJson,
      peerSubpath,
      conditions,
      io,
    )
    if (peerEntry.status !== 'found' || !peerEntry.entryFile) {
      peerAstIndexes.set(key, null)
      return null
    }
    const { index: peerIdx } = indexCommentFreeDeclarationsFromEntry(
      ts,
      peerRoot,
      peerEntry.entryFile,
      io,
      new Map<string, ParsedDeclFileInfo>(),
    )
    const meta = { index: peerIdx, ...(peerVersion ? { version: peerVersion } : {}) }
    peerAstIndexes.set(key, meta)
    return meta
  }
  const getPeerAstIndex = (peerPkgName: string, peerSubpath = '.'): PrintedAstIndex | null =>
    getPeerAstMeta(peerPkgName, peerSubpath)?.index ?? null

  const lookupPrinted = (
    sym: string,
    idx: PrintedAstIndex,
    includePrivate = false,
  ): { entry: PrintedAstDeclEntry; aliasOf?: string } | null => {
    const direct = idx.byName.get(sym)
    if (direct) return { entry: direct }
    const target = idx.aliases.get(sym)
    if (target) {
      const aliased = idx.byName.get(target)
      if (aliased) return { entry: aliased, aliasOf: target }
    }
    if (includePrivate) {
      const priv = idx.privateByName.get(sym)
      if (priv) return { entry: priv }
    }
    return null
  }

  const resolvePeerReexportAst = (
    sym: string,
    idx: PrintedAstIndex,
    visitedPkgs = new Set<string>(),
  ): {
    entry: PrintedAstDeclEntry
    aliasOf?: string
    fromPkg: string
    peerIndex: PrintedAstIndex
  } | null => {
    const candidates: Array<{ pkg: string; sub: string; targetSym: string }> = []
    const directExt = idx.externalImports.get(sym)
    if (directExt) {
      candidates.push({
        pkg: directExt.packageName,
        sub: directExt.subpath,
        targetSym: directExt.importedName,
      })
    }
    for (const star of idx.starReexports) {
      if (
        !candidates.some(
          (c) => c.pkg === star.packageName && c.sub === star.subpath && c.targetSym === sym,
        )
      ) {
        candidates.push({ pkg: star.packageName, sub: star.subpath, targetSym: sym })
      }
    }
    for (const { pkg, sub, targetSym } of candidates) {
      const vKey = `${pkg}\0${sub}\0${targetSym}`
      if (visitedPkgs.has(vKey)) continue
      visitedPkgs.add(vKey)
      const peerIdx = getPeerAstIndex(pkg, sub)
      if (!peerIdx) continue
      const hit = lookupPrinted(targetSym, peerIdx)
      if (hit) {
        return {
          ...hit,
          ...(targetSym !== sym && !hit.aliasOf ? { aliasOf: targetSym } : {}),
          fromPkg: sub === '.' ? pkg : `${pkg}/${sub.replace(/^\.\//, '')}`,
          peerIndex: peerIdx,
        }
      }
      const nested = resolvePeerReexportAst(targetSym, peerIdx, visitedPkgs)
      if (nested) return nested
    }
    return null
  }

  const isReferencedByPublic = (candidateName: string, idx: PrintedAstIndex): boolean => {
    const re = new RegExp(`\\b${candidateName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)
    for (const expEntry of idx.byName.values()) {
      if (expEntry.statements.some((s) => re.test(s))) return true
    }
    return false
  }

  const requestedSymbols = request.symbols?.length
    ? [...new Set(request.symbols.map((s) => s.trim()).filter(Boolean))]
    : []
  const isExplicitSymbols = requestedSymbols.length > 0
  const excludeSymbols = request.excludeSymbols

  const orderedBareTargets = (): string[] => {
    const all = index.exportOrder.filter((name) => !excludeSymbols?.has(name))
    const callables: string[] = []
    const constants: string[] = []
    const directOfCallables: string[] = []
    const rest: string[] = []
    const seen = new Set<string>()
    for (const name of all) {
      const entry = index.byName.get(name)
      if (!entry) continue
      if (
        entry.kind === 'function' ||
        entry.kind === 'hook' ||
        entry.kind === 'component' ||
        entry.kind === 'class'
      ) {
        callables.push(name)
        seen.add(name)
      } else if (entry.kind === 'const' && /^DEFAULT_/.test(name)) {
        constants.push(name)
        seen.add(name)
      }
    }
    for (const name of callables) {
      const entry = index.byName.get(name)
      if (!entry) continue
      for (const ref of referencedTypeTargetsFromDecl(
        entry.statements.join('\n'),
        entry.name,
        entry.namespaceImports,
        entry.importedTypes,
      )) {
        if (
          !ref.targetPackage &&
          index.byName.has(ref.targetName) &&
          !seen.has(ref.targetName) &&
          !excludeSymbols?.has(ref.targetName)
        ) {
          directOfCallables.push(ref.targetName)
          seen.add(ref.targetName)
        }
      }
    }
    for (const name of all) {
      if (!seen.has(name)) {
        rest.push(name)
        seen.add(name)
      }
    }
    return [...callables, ...directOfCallables, ...constants, ...rest]
  }

  const targetSymbols = isExplicitSymbols ? requestedSymbols : orderedBareTargets()
  const resolvedSubpaths: Record<string, string> = {}
  const missingSymbols: string[] = []
  const memberFilter = request.members?.length
    ? new Set(request.members.map((m) => m.trim()).filter(Boolean))
    : undefined

  interface ResolvedTargetDecl {
    name: string
    entry: PrintedAstDeclEntry
    originIndex: PrintedAstIndex
    originPkg?: string
    declaration: string
  }
  const resolvedTargets: ResolvedTargetDecl[] = []
  const seenTargetNames = new Set<string>()

  for (const sym of targetSymbols) {
    if (seenTargetNames.has(sym)) continue
    seenTargetNames.add(sym)

    let found = lookupPrinted(sym, index)
    let originIndex = index
    let originPkg: string | undefined
    let autoSubpath: { subpath: string; importPath: string } | undefined
    let isInternalType = false

    if (!found && spec.subpath === '.' && entryRes.availableSubpaths.length > 1) {
      for (const sp of getSubpathIndexes()) {
        if (sp.subpath === '.') continue
        const spHit = lookupPrinted(sym, sp.index)
        if (spHit) {
          found = spHit
          originIndex = sp.index
          autoSubpath = { subpath: sp.subpath, importPath: sp.importPath }
          resolvedSubpaths[sym] = sp.importPath
          break
        }
      }
    }
    if (!found) {
      const peerHit = resolvePeerReexportAst(sym, index)
      if (peerHit) {
        found = { entry: peerHit.entry, ...(peerHit.aliasOf ? { aliasOf: peerHit.aliasOf } : {}) }
        originIndex = peerHit.peerIndex
        originPkg = peerHit.fromPkg
      } else if (isExplicitSymbols) {
        const priv = index.privateByName.get(sym)
        if (
          priv &&
          (priv.kind === 'interface' || priv.kind === 'type' || priv.kind === 'enum') &&
          isReferencedByPublic(sym, index)
        ) {
          found = { entry: priv }
          isInternalType = true
        } else {
          missingSymbols.push(sym)
          continue
        }
      } else {
        continue
      }
    }

    const { entry, aliasOf } = found
    let declBody = entry.statements.join('\n')
    if (memberFilter && memberFilter.size > 0) {
      const narrowed = narrowDeclarationToMembers(ts, declBody, memberFilter)
      if (narrowed) declBody = narrowed
    }
    const prefixNotes: string[] = []
    if (autoSubpath) prefixNotes.push(`// import from '${autoSubpath.importPath}'`)
    if (originPkg) prefixNotes.push(`// re-exported from ${originPkg}`)
    if (aliasOf) prefixNotes.push(`// re-exported as ${sym}`)
    if (isInternalType) prefixNotes.push('// internal type (not exported directly)')
    const declaration = prefixNotes.length > 0 ? `${prefixNotes.join('\n')}\n${declBody}` : declBody

    resolvedTargets.push({
      name: sym,
      entry,
      originIndex,
      ...(originPkg ? { originPkg } : {}),
      declaration,
    })
  }

  // Missing-symbol cross-package owner lookup FIRST, then fixed PascalCase ranking fallback.
  const missingSymbolOwners =
    missingSymbols.length > 0
      ? resolveMissingSymbolOwners(missingSymbols, spec.packageName, {
          fromDir,
          overlayDir: configuredOverlayDir,
          fsImpl: io,
          registryPackages: options.registryPackages,
          conditions,
        })
      : {}

  const candidateInputs: MissingSymbolCandidateInput[] = []
  const subpathExportOrigins: Record<string, string> = {}
  const seenCand = new Set<string>()
  for (const name of index.exportOrder) {
    if (seenCand.has(name)) continue
    seenCand.add(name)
    const ent = index.byName.get(name)
    candidateInputs.push({ name, ...(ent ? { kind: ent.kind } : {}), importPath: spec.importPath })
  }
  if (missingSymbols.length > 0) {
    if (spec.subpath !== '.') {
      for (const name of rootIndex.exportOrder) {
        if (seenCand.has(name)) continue
        seenCand.add(name)
        const ent = rootIndex.byName.get(name)
        subpathExportOrigins[name] = spec.packageName
        candidateInputs.push({
          name,
          ...(ent ? { kind: ent.kind } : {}),
          importPath: spec.packageName,
        })
      }
    }
    for (const sp of getSubpathIndexes()) {
      if (sp.subpath === spec.subpath) continue
      for (const name of sp.index.exportOrder) {
        if (seenCand.has(name)) continue
        seenCand.add(name)
        const ent = sp.index.byName.get(name)
        subpathExportOrigins[name] = sp.importPath
        candidateInputs.push({
          name,
          ...(ent ? { kind: ent.kind } : {}),
          importPath: sp.importPath,
        })
      }
    }
  }

  const verifiedWiring =
    spec.subpath === '.' && request.wiring
      ? verifyWiringInfoAgainstInstalledExports(spec.packageName, request.wiring, index.exportOrder)
      : undefined

  const noteParts: string[] = []
  if (request.version && version && request.version !== version) {
    noteParts.push(
      `Installed version changed from ${request.version} to ${version}; serving current ${version} declarations.`,
    )
  }
  if (entryRes.mismatchNote) noteParts.push(stripEmDashes(entryRes.mismatchNote))
  if (entryRes.status === 'no_declarations' && installedReadme?.text) {
    noteParts.push(
      'No installed dist/**/*.d.ts files were readable; declarations below were extracted from README code blocks.',
    )
  }
  const declarationNote = noteParts.length > 0 ? noteParts.join(' ') : undefined

  const hasExplicitMaxChars = request.maxChars !== undefined && Number.isFinite(request.maxChars)
  const docBudget = Math.max(
    400,
    Math.min(
      DOC_TRANSPORT_MAX_CHARS,
      Math.floor(hasExplicitMaxChars ? request.maxChars! : DOC_ALLOWANCE_TYPES_VIEW),
    ),
  )
  const utf8Bytes = (s: string): number => Buffer.byteLength(s, 'utf8')

  const versionSuffix = version ? `@${version}` : ''
  const provenanceLabel = resolvedSource === 'local-overlay' ? 'local-overlay' : 'installed'
  const headerLines = [`## ${spec.importPath}${versionSuffix} (${provenanceLabel})`]
  if (spec.subpath === '.' && entryRes.availableSubpaths.length > 1) {
    headerLines.push(`Subpaths: ${entryRes.availableSubpaths.join(', ')}`)
  }
  if (declarationNote) headerLines.push(`Note: ${declarationNote}`)
  const headerText = stripEmDashes(headerLines.join('\n'))

  // Resolve strong same-package replacements for missing symbols that have no external owner
  // (e.g. `ClassMap` -> `UIClassMap`), so callers get the real declaration + inherited members
  // + referenced types (like `DisplayBox`) in the same first pass.
  const replacementTargets: Array<{ missingName: string; target: ResolvedTargetDecl }> = []
  const seenReplacementNames = new Set<string>(resolvedTargets.map((t) => t.name))

  let missingBlock = ''
  if (missingSymbols.length > 0) {
    const parts = missingSymbols.map((sym) => {
      const owners = missingSymbolOwners[sym]
      if (owners && owners.length > 0) {
        const primary = owners[0]!
        const provTag = primary.source === 'prospective' ? ', prospective' : ''
        const callHint = formatTypesOwnerCall(primary, sym, toolStyle)
        const alt =
          owners.length > 1
            ? `; also in ${owners
                .slice(1, 3)
                .map((o) => `'${o.importPath}'`)
                .join(', ')}`
            : ''
        return `${sym} (exported by '${primary.importPath}'${provTag}; ${callHint}${alt})`
      }
      const ranked = rankMissingSymbolCandidates(sym, candidateInputs, 3)
      const best = ranked[0]
      const second = ranked[1]
      const strongReplacement =
        best &&
        best.score >= 0.72 &&
        (!second || second.score < best.score * 0.85) &&
        !seenReplacementNames.has(best.name)
      if (strongReplacement && best) {
        let repHit = lookupPrinted(best.name, index)
        let repOriginIndex = index
        let repImportPath = spec.importPath
        if (!repHit && spec.subpath !== '.') {
          repHit = lookupPrinted(best.name, rootIndex)
          if (repHit) {
            repOriginIndex = rootIndex
            repImportPath = spec.packageName
          }
        }
        if (!repHit) {
          for (const sp of getSubpathIndexes()) {
            const spHit = lookupPrinted(best.name, sp.index)
            if (spHit) {
              repHit = spHit
              repOriginIndex = sp.index
              repImportPath = sp.importPath
              break
            }
          }
        }
        if (repHit) {
          seenReplacementNames.add(best.name)
          let repDeclBody = repHit.entry.statements.join('\n')
          if (memberFilter && memberFilter.size > 0) {
            const narrowed = narrowDeclarationToMembers(ts, repDeclBody, memberFilter)
            if (narrowed) repDeclBody = narrowed
          }
          const repDeclaration = `// Closest replacement for missing "${sym}" (import from '${repImportPath}'):\n${repDeclBody}`
          replacementTargets.push({
            missingName: sym,
            target: {
              name: best.name,
              entry: repHit.entry,
              originIndex: repOriginIndex,
              declaration: repDeclaration,
            },
          })
        }
      }
      const nearest = ranked.map((cand) => {
        const origin = subpathExportOrigins[cand.name]
        return origin ? `${cand.name} (from '${origin}')` : cand.name
      })
      return nearest.length > 0 ? `${sym} (closest: ${nearest.join(', ')})` : sym
    })
    missingBlock = stripEmDashes(
      `Missing export${missingSymbols.length === 1 ? '' : 's'}: ${parts.join('; ')}`,
    )
  }

  const directReferencedEntries: PrintedAstDeclEntry[] = []
  if (isExplicitSymbols) {
    const primaryNames = new Set([
      ...resolvedTargets.map((t) => t.name),
      ...replacementTargets.map((r) => r.target.name),
    ])
    const seenDirectRef = new Set<string>(primaryNames)
    for (const t of [...resolvedTargets, ...replacementTargets.map((r) => r.target)]) {
      // Skip scraping behavior notes from all 70+ method parameter types of large method-bearing
      // interfaces (e.g. `UIClassMapPrimitives`) when the caller did not scope via `members`.
      if (!memberFilter?.size && t.entry.kind === 'interface') {
        const methodLines = (t.declaration.match(/^\s+[a-zA-Z_$][a-zA-Z0-9_$]*\s*\(/gm) ?? [])
          .length
        if (methodLines > 20) continue
      }
      const nsMap = new Map(t.originIndex.namespaceImports)
      for (const [k, v] of t.entry.namespaceImports) nsMap.set(k, v)
      const impMap = new Map(t.originIndex.externalImports)
      for (const [k, v] of t.entry.importedTypes) impMap.set(k, v)
      for (const ref of referencedTypeTargetsFromDecl(t.declaration, t.entry.name, nsMap, impMap)) {
        if (FRAMEWORK_PLUMBING_TYPE_NAMES.has(ref.targetName)) continue
        if (seenDirectRef.has(ref.targetName)) continue
        let hit: PrintedAstDeclEntry | undefined
        if (ref.targetPackage && ref.targetPackage !== spec.packageName) {
          const peerIdx = getPeerAstIndex(ref.targetPackage, ref.targetSubpath ?? '.')
          hit = peerIdx ? lookupPrinted(ref.targetName, peerIdx, true)?.entry : undefined
        } else {
          hit =
            lookupPrinted(ref.targetName, t.originIndex, true)?.entry ??
            (t.originIndex !== index
              ? lookupPrinted(ref.targetName, index, true)?.entry
              : undefined)
        }
        if (hit && hit.behaviorNotes.length > 0) {
          seenDirectRef.add(ref.targetName)
          directReferencedEntries.push(hit)
        }
      }
    }
  }

  const typesSubpathMeta = extractSubpathContractMetadata(pkgJson, entryText, spec.subpath)
  const typesEntrySf = ts.createSourceFile(
    entryRes.entryFile ?? 'entry.d.ts',
    entryText,
    ts.ScriptTarget.Latest,
    true,
  )
  const { companions: typesCompanions, entryCompanionPackages: typesEntryCompanionPackages } =
    discoverEntryCompanions({
      ts,
      pkgJson,
      packageName: spec.packageName,
      subpath: spec.subpath,
      entrySourceFiles: [typesEntrySf],
      subpathContractMeta: typesSubpathMeta,
      fromDir,
      io,
      registryPackages: options.registryPackages,
      requestedSymbols: isExplicitSymbols ? requestedSymbols : undefined,
      resolvedSymbolNames: resolvedTargets.map((t) => t.name),
      directTypeNames: directReferencedEntries.map((e) => e.name),
      resolvedDeclarationsText: [
        ...resolvedTargets.map((t) => t.declaration),
        ...directReferencedEntries.flatMap((e) => e.statements),
      ].join('\n'),
    })

  const maxBehaviorChars = hasExplicitMaxChars
    ? Math.max(480, Math.floor(docBudget * 0.36))
    : docBudget
  const rawBehaviorBlock = buildCompactTypesBehaviorBlock({
    wiring: verifiedWiring,
    companions: typesCompanions,
    entryCompanionPackages: typesEntryCompanionPackages,
    declarativeGuarantees: typesSubpathMeta.guarantees,
    toolStyle,
    entryText,
    readmeText: installedReadme?.text ?? null,
    subpath: spec.subpath,
    subpathContextSymbols: index.exportOrder,
    deliveredEntries: [
      ...resolvedTargets.map((t) => t.entry),
      ...replacementTargets.map((r) => r.target.entry),
    ],
    referencedEntries: directReferencedEntries,
    requestedSymbols,
    isExplicitSymbols,
    maxChars: maxBehaviorChars,
    tightExplicitBudget: hasExplicitMaxChars && docBudget < 6_000,
  })

  // Pack COMPLETE declarations without ever slicing a declaration mid-block, while reserving
  // guaranteed space for `### Behavior & wiring` whenever the package documents guarantees.
  const fenceOverhead = '```ts\n\n```'.length + 2
  const missingReserve = missingBlock ? utf8Bytes(missingBlock) + 2 : 0
  const behaviorReserve =
    rawBehaviorBlock && docBudget >= 1_000
      ? Math.min(utf8Bytes(rawBehaviorBlock) + 2, maxBehaviorChars + 2)
      : 0
  const minExplicitBehaviorReserve =
    rawBehaviorBlock && docBudget >= 1_200 ? Math.min(behaviorReserve, 640) : 0
  const continuationReserve = hasExplicitMaxChars ? 240 : 0
  const primaryBudget = Math.max(
    200,
    docBudget -
      utf8Bytes(headerText) -
      fenceOverhead -
      missingReserve -
      behaviorReserve -
      continuationReserve,
  )

  const deliveredTargets: ResolvedTargetDecl[] = []
  const remainingSymbols: string[] = []
  let primaryUsedBytes = 0
  let stoppedPacking = false

  for (const item of resolvedTargets) {
    const itemBytes = utf8Bytes(item.declaration)
    const sepBytes = deliveredTargets.length > 0 ? 2 : 0
    if (!stoppedPacking && primaryUsedBytes + sepBytes + itemBytes <= primaryBudget) {
      deliveredTargets.push(item)
      primaryUsedBytes += sepBytes + itemBytes
      continue
    }
    const relaxedBudget =
      docBudget -
      utf8Bytes(headerText) -
      fenceOverhead -
      missingReserve -
      (deliveredTargets.length >= 1 ? minExplicitBehaviorReserve : 0)
    if (
      !stoppedPacking &&
      isExplicitSymbols &&
      primaryUsedBytes + sepBytes + itemBytes <= relaxedBudget
    ) {
      deliveredTargets.push(item)
      primaryUsedBytes += sepBytes + itemBytes
      continue
    }
    stoppedPacking = true
    remainingSymbols.push(item.name)
  }

  const deliveredReplacementTargets: ResolvedTargetDecl[] = []
  for (const rep of replacementTargets) {
    const itemBytes = utf8Bytes(rep.target.declaration)
    const sepBytes = deliveredTargets.length + deliveredReplacementTargets.length > 0 ? 2 : 0
    if (primaryUsedBytes + sepBytes + itemBytes <= primaryBudget) {
      deliveredReplacementTargets.push(rep.target)
      primaryUsedBytes += sepBytes + itemBytes
    }
  }

  const deliveredSymbols = deliveredTargets.map((t) => t.name)
  const parts: string[] = [headerText]
  const allPrimaryCodeTargets = [...deliveredTargets, ...deliveredReplacementTargets]
  if (allPrimaryCodeTargets.length > 0) {
    const primaryCode = allPrimaryCodeTargets.map((t) => t.declaration).join('\n\n')
    parts.push(`\`\`\`ts\n${primaryCode}\n\`\`\``)
  }

  const currentBytes = (): number => utf8Bytes(parts.join('\n\n'))
  if (rawBehaviorBlock) {
    const availForBehavior =
      docBudget - currentBytes() - 2 - missingReserve - (remainingSymbols.length > 0 ? 220 : 0)
    if (availForBehavior >= 100) {
      const fittedBehavior =
        utf8Bytes(rawBehaviorBlock) <= availForBehavior
          ? rawBehaviorBlock
          : trimLinesToByteBudget(rawBehaviorBlock, availForBehavior)
      if (fittedBehavior && fittedBehavior.includes('\n')) {
        parts.push(fittedBehavior)
      }
    }
  }

  // Pack semantically bounded referenced Molecule types (keyed by `${ownerPackage}:${subpath}:${symbolName}`
  // so distinct same-named types such as `@molecule/app-ui-react` ButtonProps and `@molecule/app-ui`
  // ButtonProps never collide). In default mode (`references !== "transitive"`), enforces the depth-1
  // boundary with semantic exceptions for inheritance/aliases, required construction inputs,
  // discriminated union arms, literal unions/enums, and explicitly requested members, while keeping
  // optional nested configuration as named references and external provider protocols as import refs.
  const typesReferencesMode: PackageDocReferencesMode =
    request.references === 'transitive' ? 'transitive' : 'default'
  const batchLedger = options.batchLedger
  const omittedReferencedTypes: string[] = []
  const deliveredPrimaryToRecord: Array<{
    ownerPackage: string
    subpath: string
    version?: string
    sourceDigest?: string
    name: string
    declaration: string
  }> = []
  for (const dt of allPrimaryCodeTargets) {
    const ownerPkg = dt.originPkg
      ? parseMoleculeSpecifierRef(dt.originPkg).packageName
      : spec.packageName
    const ownerSub = dt.originPkg
      ? parseMoleculeSpecifierRef(dt.originPkg).subpath
      : dt.entry.path === entryRes.entryFile
        ? spec.subpath
        : '.'
    const ownerVer =
      ownerPkg === spec.packageName ? version : getPeerAstMeta(ownerPkg, ownerSub)?.version
    deliveredPrimaryToRecord.push({
      ownerPackage: ownerPkg,
      subpath: ownerSub,
      ...(ownerVer ? { version: ownerVer } : {}),
      ...(dt.entry.sourceDigest ? { sourceDigest: dt.entry.sourceDigest } : {}),
      name: dt.entry.name,
      declaration: dt.entry.statements.join('\n'),
    })
  }

  if (isExplicitSymbols && allPrimaryCodeTargets.length > 0) {
    const ownerKeyOf = (pkg: string, sub: string, symName: string): string =>
      `${pkg}:${sub || '.'}:${symName}`
    const deliveredOwnerKeys = new Set<string>(
      allPrimaryCodeTargets.map((dt) =>
        ownerKeyOf(dt.originPkg ?? spec.packageName, dt.originPkg ? '.' : spec.subpath, dt.name),
      ),
    )

    type TypesRefReason =
      | 'direct'
      | 'inheritance_or_alias'
      | 'required_input'
      | 'discriminated_arm'
      | 'literal_union'
      | 'transitive'

    interface RefQueueItem {
      name: string
      targetPackage?: string
      targetSubpath?: string
      depth: number
      reason: TypesRefReason
      isInput: boolean
      fromOptionalProp?: boolean
      originIndex: PrintedAstIndex
      originPkg?: string
      originSubpath?: string
    }

    const inspectAstDecl = (
      code: string,
      selfName: string,
      nsMap: ReadonlyMap<string, { packageName: string; subpath: string }>,
      impMap: ReadonlyMap<string, ExternalTypeImportRef>,
    ): {
      isLargeMethodInterface: boolean
      isProviderProtocol: boolean
      isLiteralUnionOrEnum: boolean
      isUnionAlias: boolean
      isAlias: boolean
      isCompactRequiredLeaf: boolean
      heritageRefs: ReferencedTypeTarget[]
      requiredRefs: ReferencedTypeTarget[]
      optionalRefs: ReferencedTypeTarget[]
      inputParamRefs: ReferencedTypeTarget[]
    } => {
      const sf = ts.createSourceFile('inspect.d.ts', code, ts.ScriptTarget.Latest, true)
      const isLiteral = isLiteralUnionOrEnumDeclaration(code)
      let isLargeMethodInterface = false
      let isProviderProtocol = false
      let isUnionAlias = false
      let isAlias = false
      let isCompactRequiredLeaf = false
      const heritageCode: string[] = []
      const requiredCode: string[] = []
      const optionalCode: string[] = []
      const inputParamCode: string[] = []

      const NON_PROTO_TYPES_RE =
        /(?:Props|Result|Return|State|Options|Config|Settings|Params|Context|Input|Output|Item|Entry|Event|Meta|Summary|Record|Info|Data|Payload|Response|Request|Spec|Schema|Policy|Filter|Selection|Change|Auth|Stats|Span|Turn|Node|Block|Section|Post|Note|Kind|Asset|Link|Route)$/
      const PROTO_SERVICE_RE =
        /(?:Provider|Client|Adapter|Transport|Driver|Store|Cache|Logger|Reader|Writer|Service|Engine|Queue|Pool|Session|Summarizer|Renderer|Runner|Manager|Registry|Broker|Dispatcher|Handler|Gateway|Bridge|Connector|Validator|Parser|Serializer|Compiler|Resolver|Fetcher|Loader|Signer|Verifier|Hasher|Cipher|Mailer|Notifier|Scheduler|Tracker|Monitor|Tracer|Profiler|Meter|Collector|Exporter|Importer|Processor|Pipeline|Executor|Orchestrator|Controller|Coordinator)$/

      const collectMembers = (members: tsTypes.NodeArray<tsTypes.TypeElement>): void => {
        let methodSigCount = 0
        let fnPropCount = 0
        let propCount = 0
        let reqCount = 0
        for (const m of members) {
          if (ts.isMethodSignature(m) || ts.isCallSignatureDeclaration(m)) {
            methodSigCount++
            requiredCode.push(m.getText(sf))
          } else if (ts.isPropertySignature(m)) {
            propCount++
            if (m.type && ts.isFunctionTypeNode(m.type)) fnPropCount++
            if (m.questionToken) {
              optionalCode.push(m.getText(sf))
            } else {
              reqCount++
              requiredCode.push(m.getText(sf))
            }
          } else {
            requiredCode.push(m.getText(sf))
          }
        }
        const total = methodSigCount + propCount
        const callableTotal = methodSigCount + fnPropCount
        if (total > 20 && callableTotal / total >= 0.5) {
          isLargeMethodInterface = true
        }
        if (
          methodSigCount > 0 &&
          !NON_PROTO_TYPES_RE.test(selfName) &&
          (PROTO_SERVICE_RE.test(selfName) || (total > 0 && methodSigCount / total >= 0.4))
        ) {
          isProviderProtocol = true
        }
        if (propCount > 0 && propCount <= 4 && reqCount > 0 && callableTotal === 0) {
          const allRefs = referencedTypeTargetsFromDecl(
            members.map((m) => m.getText(sf)).join('\n'),
            selfName,
            nsMap,
            impMap,
          )
          isCompactRequiredLeaf = allRefs.length === 0
        }
      }

      for (const stmt of sf.statements) {
        if (ts.isInterfaceDeclaration(stmt)) {
          for (const hc of stmt.heritageClauses ?? []) {
            for (const ht of hc.types) {
              heritageCode.push(ht.getText(sf))
            }
          }
          collectMembers(stmt.members)
        } else if (ts.isClassDeclaration(stmt)) {
          for (const hc of stmt.heritageClauses ?? []) {
            for (const ht of hc.types) heritageCode.push(ht.getText(sf))
          }
          let methodCount = 0
          for (const m of stmt.members) {
            if (ts.isMethodDeclaration(m)) {
              methodCount++
              isProviderProtocol = true
            }
            requiredCode.push(m.getText(sf))
          }
          if (stmt.members.length > 20 && methodCount / stmt.members.length >= 0.5) {
            isLargeMethodInterface = true
          }
        } else if (ts.isTypeAliasDeclaration(stmt)) {
          isAlias = true
          if (ts.isUnionTypeNode(stmt.type)) {
            isUnionAlias = !isLiteral && stmt.type.types.length >= 2 && stmt.type.types.length <= 6
            requiredCode.push(stmt.type.getText(sf))
          } else if (ts.isTypeLiteralNode(stmt.type)) {
            collectMembers(stmt.type.members)
          } else {
            requiredCode.push(stmt.type.getText(sf))
          }
        } else if (ts.isFunctionDeclaration(stmt)) {
          const hasReqParam = stmt.parameters.some((p) => !p.questionToken && !p.initializer)
          for (const p of stmt.parameters) {
            const pText = p.type ? p.type.getText(sf) : ''
            if (!pText) continue
            if ((p.questionToken || p.initializer) && hasReqParam) {
              optionalCode.push(pText)
            } else {
              inputParamCode.push(pText)
            }
          }
          if (stmt.type) requiredCode.push(stmt.type.getText(sf))
        } else if (ts.isVariableStatement(stmt)) {
          for (const decl of stmt.declarationList.declarations) {
            if (decl.type) {
              const tText = decl.type.getText(sf)
              if (/ForwardRefExoticComponent|MemoExoticComponent|ComponentType|FC</.test(tText)) {
                heritageCode.push(tText)
              } else {
                requiredCode.push(tText)
              }
            }
          }
        }
      }

      const toTargets = (chunks: readonly string[]): ReferencedTypeTarget[] =>
        chunks.length > 0
          ? referencedTypeTargetsFromDecl(chunks.join('\n'), selfName, nsMap, impMap)
          : []
      return {
        isLargeMethodInterface,
        isProviderProtocol,
        isLiteralUnionOrEnum: isLiteral,
        isUnionAlias,
        isAlias,
        isCompactRequiredLeaf,
        heritageRefs: toTargets(heritageCode),
        requiredRefs: toTargets(requiredCode),
        optionalRefs: toTargets(optionalCode),
        inputParamRefs: toTargets(inputParamCode),
      }
    }

    const resolveTargetHit = (
      targetName: string,
      targetPackage: string | undefined,
      targetSubpath: string | undefined,
      originIdx: PrintedAstIndex,
      originPkg: string | undefined,
      originSubpath: string | undefined,
    ): {
      entry: PrintedAstDeclEntry
      fromPkg?: string
      fromSubpath?: string
      fromVersion?: string
      idx: PrintedAstIndex
    } | null => {
      if (targetPackage && targetPackage !== spec.packageName) {
        const peerSub = targetSubpath ?? '.'
        const peerMeta = getPeerAstMeta(targetPackage, peerSub)
        const pHit = peerMeta ? lookupPrinted(targetName, peerMeta.index, true) : null
        if (pHit && peerMeta) {
          return {
            entry: pHit.entry,
            fromPkg: targetPackage,
            fromSubpath: peerSub,
            ...(peerMeta.version ? { fromVersion: peerMeta.version } : {}),
            idx: peerMeta.index,
          }
        }
        return null
      }
      const localHit =
        lookupPrinted(targetName, originIdx, true) ??
        (originIdx !== index ? lookupPrinted(targetName, index, true) : null)
      if (localHit) {
        const ownerPkg = originPkg ?? spec.packageName
        const ownerVer =
          ownerPkg === spec.packageName
            ? version
            : getPeerAstMeta(ownerPkg, originSubpath ?? '.')?.version
        return {
          entry: localHit.entry,
          fromPkg: originPkg,
          fromSubpath: originSubpath ?? spec.subpath,
          ...(ownerVer ? { fromVersion: ownerVer } : {}),
          idx: originIdx,
        }
      }
      const ext = originIdx.externalImports.get(targetName) ?? index.externalImports.get(targetName)
      if (ext) {
        const peerMeta = getPeerAstMeta(ext.packageName, ext.subpath)
        const pHit = peerMeta ? lookupPrinted(ext.importedName, peerMeta.index, true) : null
        if (pHit && peerMeta) {
          return {
            entry: pHit.entry,
            fromPkg: ext.packageName,
            fromSubpath: ext.subpath,
            ...(peerMeta.version ? { fromVersion: peerMeta.version } : {}),
            idx: peerMeta.index,
          }
        }
      }
      const peerStar = resolvePeerReexportAst(targetName, originIdx)
      if (peerStar) {
        const starParsed = parseMoleculeSpecifierRef(peerStar.fromPkg)
        const starVer = getPeerAstMeta(starParsed.packageName, starParsed.subpath)?.version
        return {
          entry: peerStar.entry,
          fromPkg: starParsed.packageName,
          fromSubpath: starParsed.subpath,
          ...(starVer ? { fromVersion: starVer } : {}),
          idx: peerStar.peerIndex,
        }
      }
      return null
    }

    const visitedRefs = new Set<string>(deliveredOwnerKeys)
    const queue: RefQueueItem[] = []
    const pushQueueItem = (
      ref: ReferencedTypeTarget,
      originIdx: PrintedAstIndex,
      originPkg: string | undefined,
      originSubpath: string | undefined,
      nextDepth: number,
      reason: TypesRefReason,
      isInput: boolean,
      fromOptionalProp = false,
    ): void => {
      if (FRAMEWORK_PLUMBING_TYPE_NAMES.has(ref.targetName)) return
      const targetPkg = ref.targetPackage ?? originPkg ?? spec.packageName
      const targetSub =
        ref.targetSubpath ?? (ref.targetPackage ? '.' : (originSubpath ?? spec.subpath))
      const key = ownerKeyOf(targetPkg, targetSub, ref.targetName)
      if (visitedRefs.has(key)) return
      visitedRefs.add(key)
      queue.push({
        name: ref.targetName,
        ...(ref.targetPackage ? { targetPackage: ref.targetPackage } : {}),
        ...(ref.targetSubpath ? { targetSubpath: ref.targetSubpath } : {}),
        depth: nextDepth,
        reason,
        isInput,
        ...(fromOptionalProp ? { fromOptionalProp: true } : {}),
        originIndex: originIdx,
        ...(originPkg ? { originPkg } : {}),
        ...(originSubpath ? { originSubpath } : {}),
      })
    }

    const enqueueFromDecl = (
      code: string,
      entry: PrintedAstDeclEntry,
      originIdx: PrintedAstIndex,
      originPkg: string | undefined,
      originSubpath: string | undefined,
      nextDepth: number,
      parentIsInput: boolean,
      isRootTarget: boolean,
    ): void => {
      const nsMap = new Map(originIdx.namespaceImports)
      for (const [k, v] of entry.namespaceImports) nsMap.set(k, v)
      const impMap = new Map(originIdx.externalImports)
      for (const [k, v] of entry.importedTypes) impMap.set(k, v)

      if (typesReferencesMode === 'transitive') {
        for (const ref of referencedTypeTargetsFromDecl(code, entry.name, nsMap, impMap)) {
          pushQueueItem(
            ref,
            originIdx,
            originPkg,
            originSubpath,
            nextDepth,
            'transitive',
            parentIsInput,
          )
        }
        return
      }

      const info = inspectAstDecl(code, entry.name, nsMap, impMap)

      // 1. Always follow `extends` heritage clauses & component `*Props` wrappers (`inheritance_or_alias`).
      for (const ref of info.heritageRefs) {
        pushQueueItem(
          ref,
          originIdx,
          originPkg,
          originSubpath,
          nextDepth,
          'inheritance_or_alias',
          true,
        )
      }

      // 2. Large method-bearing interface explicitly requested without `members` (e.g. `UIClassMapPrimitives`):
      //    keep ONLY directly referenced literal token unions / enums by default (skip 30+ nested option objects).
      if (
        isRootTarget &&
        info.isLargeMethodInterface &&
        (!memberFilter || memberFilter.size === 0)
      ) {
        for (const ref of [...info.requiredRefs, ...info.optionalRefs]) {
          const cand = resolveTargetHit(
            ref.targetName,
            ref.targetPackage,
            ref.targetSubpath,
            originIdx,
            originPkg,
            originSubpath,
          )
          if (cand && isLiteralUnionOrEnumDeclaration(cand.entry.statements.join('\n'))) {
            pushQueueItem(
              ref,
              originIdx,
              originPkg,
              originSubpath,
              nextDepth,
              'literal_union',
              false,
              true,
            )
          }
        }
        return
      }

      // 3. Root targets enqueue depth-1 direct params (`isInput: true`), returns, and direct options.
      if (isRootTarget) {
        for (const ref of info.inputParamRefs) {
          pushQueueItem(ref, originIdx, originPkg, originSubpath, nextDepth, 'required_input', true)
        }
        for (const ref of info.requiredRefs) {
          const isOptOwner = OPTIONS_LIKE_TYPE_NAME_RE.test(entry.name)
          pushQueueItem(
            ref,
            originIdx,
            originPkg,
            originSubpath,
            nextDepth,
            info.isUnionAlias ? 'discriminated_arm' : isOptOwner ? 'required_input' : 'direct',
            isOptOwner || parentIsInput,
          )
        }
        for (const ref of info.optionalRefs) {
          pushQueueItem(ref, originIdx, originPkg, originSubpath, nextDepth, 'direct', false, true)
        }
        return
      }

      // 4. Depth >= 1 expansion: stop at depth 1 EXCEPT for inheritance/alias, discriminated arms,
      //    literal unions/enums, and required construction inputs (on input types).
      for (const ref of info.requiredRefs) {
        const cand = resolveTargetHit(
          ref.targetName,
          ref.targetPackage,
          ref.targetSubpath,
          originIdx,
          originPkg,
          originSubpath,
        )
        if (!cand) continue
        const candBody = cand.entry.statements.join('\n')
        const candIsLiteral = isLiteralUnionOrEnumDeclaration(candBody)
        if (candIsLiteral) {
          pushQueueItem(ref, originIdx, originPkg, originSubpath, nextDepth, 'literal_union', false)
          continue
        }
        if (info.isUnionAlias) {
          pushQueueItem(
            ref,
            originIdx,
            originPkg,
            originSubpath,
            nextDepth,
            'discriminated_arm',
            parentIsInput,
          )
          continue
        }
        if (info.isAlias) {
          pushQueueItem(
            ref,
            originIdx,
            originPkg,
            originSubpath,
            nextDepth,
            'inheritance_or_alias',
            parentIsInput,
          )
          continue
        }
        const candInfo = inspectAstDecl(
          candBody,
          cand.entry.name,
          cand.idx.namespaceImports,
          cand.idx.externalImports,
        )
        if (candInfo.isUnionAlias) {
          pushQueueItem(
            ref,
            originIdx,
            originPkg,
            originSubpath,
            nextDepth,
            'discriminated_arm',
            false,
          )
          continue
        }
        if (parentIsInput) {
          pushQueueItem(ref, originIdx, originPkg, originSubpath, nextDepth, 'required_input', true)
        } else if (nextDepth === 2 && candInfo.isCompactRequiredLeaf) {
          pushQueueItem(
            ref,
            originIdx,
            originPkg,
            originSubpath,
            nextDepth,
            'required_input',
            false,
          )
        }
      }

      for (const ref of info.optionalRefs) {
        const cand = resolveTargetHit(
          ref.targetName,
          ref.targetPackage,
          ref.targetSubpath,
          originIdx,
          originPkg,
          originSubpath,
        )
        if (!cand) continue
        const candBody = cand.entry.statements.join('\n')
        if (isLiteralUnionOrEnumDeclaration(candBody)) {
          pushQueueItem(ref, originIdx, originPkg, originSubpath, nextDepth, 'literal_union', false)
          continue
        }
        const candPkg = cand.fromPkg ?? spec.packageName
        const candInfo = inspectAstDecl(
          candBody,
          cand.entry.name,
          cand.idx.namespaceImports,
          cand.idx.externalImports,
        )
        if (candPkg !== spec.packageName && candInfo.isProviderProtocol) {
          pushQueueItem(ref, originIdx, originPkg, originSubpath, nextDepth, 'direct', false, true)
        }
      }
    }

    for (const dt of allPrimaryCodeTargets) {
      enqueueFromDecl(
        dt.declaration,
        dt.entry,
        dt.originIndex,
        dt.originPkg,
        dt.originPkg ? '.' : spec.subpath,
        1,
        OPTIONS_LIKE_TYPE_NAME_RE.test(dt.name),
        true,
      )
    }

    const refBlocks: Array<{
      name: string
      declaration: string
      ledgerRecord?: {
        ownerPackage: string
        subpath: string
        version?: string
        sourceDigest?: string
        name: string
        declaration: string
      }
    }> = []
    const sharedBackrefsByEntry = new Map<string, string[]>()
    const importOnlyByPackage = new Map<string, string[]>()
    const seenRefNames = new Set<string>(deliveredOwnerKeys)
    const refWrapperBytes = utf8Bytes('### Referenced types\n```ts\n\n```') + 2
    const refBudget = Math.max(
      0,
      docBudget -
        currentBytes() -
        refWrapperBytes -
        missingReserve -
        (hasExplicitMaxChars ? 200 : 0),
    )
    let refUsedBytes = 0
    let refBudgetExhausted = false

    while (queue.length > 0) {
      const next = queue.shift()!
      const provisionalPkg = next.targetPackage ?? next.originPkg ?? spec.packageName
      const provisionalSub =
        next.targetSubpath ?? (next.targetPackage ? '.' : (next.originSubpath ?? spec.subpath))
      if (seenRefNames.has(ownerKeyOf(provisionalPkg, provisionalSub, next.name))) continue

      const hit = resolveTargetHit(
        next.name,
        next.targetPackage,
        next.targetSubpath,
        next.originIndex,
        next.originPkg,
        next.originSubpath,
      )
      if (!hit) continue

      const resolvedOwnerPkg = hit.fromPkg ?? spec.packageName
      const resolvedOwnerSub =
        hit.fromPkg && hit.fromPkg !== spec.packageName
          ? (hit.fromSubpath ?? '.')
          : hit.entry.path === entryRes.entryFile
            ? spec.subpath
            : '.'
      const resolvedOwnerKey = ownerKeyOf(resolvedOwnerPkg, resolvedOwnerSub, hit.entry.name)
      if (seenRefNames.has(resolvedOwnerKey)) continue
      seenRefNames.add(resolvedOwnerKey)
      seenRefNames.add(ownerKeyOf(provisionalPkg, provisionalSub, next.name))

      let refBody = hit.entry.statements.join('\n')
      if (memberFilter && memberFilter.size > 0) {
        const narrowed = narrowDeclarationToMembers(ts, refBody, memberFilter)
        if (narrowed) refBody = narrowed
      }

      // Check external provider protocol policy in default mode.
      const hitInfo =
        typesReferencesMode !== 'transitive'
          ? inspectAstDecl(
              refBody,
              hit.entry.name,
              hit.idx.namespaceImports,
              hit.idx.externalImports,
            )
          : null
      if (
        typesReferencesMode !== 'transitive' &&
        hitInfo &&
        resolvedOwnerPkg !== spec.packageName &&
        hitInfo.isProviderProtocol
      ) {
        const isImplementedCore =
          Boolean(request.wiring?.implements) && request.wiring!.implements === resolvedOwnerPkg
        if (next.fromOptionalProp || !isImplementedCore) {
          const importSpec =
            resolvedOwnerSub === '.'
              ? resolvedOwnerPkg
              : `${resolvedOwnerPkg}/${resolvedOwnerSub.replace(/^\.\//, '')}`
          const list = importOnlyByPackage.get(importSpec) ?? []
          if (!list.includes(hit.entry.name)) list.push(hit.entry.name)
          importOnlyByPackage.set(importSpec, list)
          continue
        }
      }

      const enqueueChildrenOrRecordDepthStop = (codeForDepthStop: string): void => {
        const stopShallowLiteral =
          typesReferencesMode !== 'transitive' &&
          next.reason === 'literal_union' &&
          Boolean(next.fromOptionalProp)
        const stopExternalProtocol =
          typesReferencesMode !== 'transitive' &&
          Boolean(hitInfo?.isProviderProtocol && resolvedOwnerPkg !== spec.packageName)
        if (
          !stopExternalProtocol &&
          !stopShallowLiteral &&
          next.depth < CONTRACT_DEFAULT_MAX_DEPTH
        ) {
          enqueueFromDecl(
            refBody,
            hit.entry,
            hit.idx,
            hit.fromPkg,
            hit.fromSubpath,
            next.depth + 1,
            next.isInput,
            false,
          )
        } else if (
          !stopExternalProtocol &&
          !stopShallowLiteral &&
          next.depth >= CONTRACT_DEFAULT_MAX_DEPTH
        ) {
          // Depth safety guard stopped transitive traversal: record unvisited resolvable child types.
          const nsMap = new Map(hit.idx.namespaceImports)
          for (const [k, v] of hit.entry.namespaceImports) nsMap.set(k, v)
          const impMap = new Map(hit.idx.externalImports)
          for (const [k, v] of hit.entry.importedTypes) impMap.set(k, v)
          for (const ref of referencedTypeTargetsFromDecl(
            codeForDepthStop,
            hit.entry.name,
            nsMap,
            impMap,
          )) {
            if (FRAMEWORK_PLUMBING_TYPE_NAMES.has(ref.targetName)) continue
            const childPkg = ref.targetPackage ?? hit.fromPkg ?? spec.packageName
            const childSub =
              ref.targetSubpath ?? (ref.targetPackage ? '.' : (hit.fromSubpath ?? spec.subpath))
            const childKey = ownerKeyOf(childPkg, childSub, ref.targetName)
            if (visitedRefs.has(childKey) || seenRefNames.has(childKey)) continue
            const childHit = resolveTargetHit(
              ref.targetName,
              ref.targetPackage,
              ref.targetSubpath,
              hit.idx,
              hit.fromPkg,
              hit.fromSubpath,
            )
            if (childHit && !omittedReferencedTypes.includes(ref.targetName)) {
              omittedReferencedTypes.push(ref.targetName)
            }
          }
        }
      }

      // Check batch declaration ledger before repeating an identical supporting declaration
      // already delivered in an earlier entry of this batch. Always emit the shared-above import
      // against the resolved owner package (never an earlier consuming package), and when
      // `references === 'transitive'`, continue traversing child types so deeper declarations
      // omitted by an earlier default-mode entry are still delivered.
      const ledgerId = {
        ownerPackage: resolvedOwnerPkg,
        subpath: resolvedOwnerSub,
        ...(hit.fromVersion ? { version: hit.fromVersion } : {}),
        ...(hit.entry.sourceDigest ? { sourceDigest: hit.entry.sourceDigest } : {}),
        name: hit.entry.name,
        declaration: refBody,
      }
      const priorDelivered = batchLedger?.get(ledgerId)
      if (priorDelivered && priorDelivered.deliveredIn !== spec.importPath) {
        const ownerImportSpec =
          priorDelivered.subpath && priorDelivered.subpath !== '.'
            ? `${priorDelivered.ownerPackage}/${priorDelivered.subpath.replace(/^\.\//, '')}`
            : priorDelivered.ownerPackage
        const list = sharedBackrefsByEntry.get(ownerImportSpec) ?? []
        if (!list.includes(hit.entry.name)) list.push(hit.entry.name)
        sharedBackrefsByEntry.set(ownerImportSpec, list)
        if (typesReferencesMode === 'transitive') {
          enqueueChildrenOrRecordDepthStop(refBody)
        }
        continue
      }

      const originComment =
        hit.fromPkg && hit.fromPkg !== spec.packageName ? `// from ${hit.fromPkg}\n` : ''
      const refDecl = `${originComment}${refBody}`
      const refBytes = utf8Bytes(refDecl)
      const sepBytes = refBlocks.length > 0 ? 2 : 0
      if (!refBudgetExhausted && refUsedBytes + sepBytes + refBytes <= refBudget) {
        refBlocks.push({ name: next.name, declaration: refDecl, ledgerRecord: ledgerId })
        refUsedBytes += sepBytes + refBytes
        enqueueChildrenOrRecordDepthStop(refDecl)
      } else {
        refBudgetExhausted = true
        if (!omittedReferencedTypes.includes(next.name)) omittedReferencedTypes.push(next.name)
      }
    }

    const refBodyLines: string[] = []
    for (const [ownerImportSpec, names] of sharedBackrefsByEntry) {
      refBodyLines.push(
        `import type { ${names.join(', ')} } from ${JSON.stringify(ownerImportSpec)}; // shared above`,
      )
    }
    for (const [importSpec, names] of importOnlyByPackage) {
      refBodyLines.push(`import type { ${names.join(', ')} } from ${JSON.stringify(importSpec)};`)
    }
    for (const r of refBlocks) {
      refBodyLines.push(r.declaration)
    }
    if (refBodyLines.length > 0) {
      parts.push(`### Referenced types\n\`\`\`ts\n${refBodyLines.join('\n\n')}\n\`\`\``)
      if (batchLedger) {
        for (const r of refBlocks) {
          if (r.ledgerRecord) batchLedger.record(r.ledgerRecord, spec.importPath)
        }
      }
    }
  }

  // Record delivered primary declarations into the batch ledger ONLY after packing succeeded.
  if (batchLedger) {
    for (const rec of deliveredPrimaryToRecord) {
      batchLedger.record(rec, spec.importPath)
    }
  }

  if (missingBlock) {
    parts.push(missingBlock)
  }

  // Version-bound continuation when declarations or referenced types remain.
  let nextRequest: Record<string, unknown> | undefined
  if (remainingSymbols.length > 0) {
    const nextBatch = remainingSymbols.slice(0, 12)
    const cont = formatTypesContinuationCall(spec.importPath, nextBatch, version, toolStyle)
    nextRequest = cont.nextRequest
    const tail =
      remainingSymbols.length > nextBatch.length
        ? `, +${remainingSymbols.length - nextBatch.length} more`
        : ''
    const contLine = stripEmDashes(
      `Remaining declarations (${remainingSymbols.length}): ${nextBatch.join(', ')}${tail}. Continue with ${cont.text}.`,
    )
    if (currentBytes() + utf8Bytes(contLine) + 2 <= docBudget || deliveredSymbols.length === 0) {
      parts.push(contLine)
    }
  } else if (omittedReferencedTypes.length > 0) {
    const nextBatch = omittedReferencedTypes.slice(0, 8)
    const cont = formatTypesContinuationCall(spec.importPath, nextBatch, version, toolStyle)
    nextRequest = cont.nextRequest
    const tail =
      omittedReferencedTypes.length > nextBatch.length
        ? `, +${omittedReferencedTypes.length - nextBatch.length} more`
        : ''
    const contLine = stripEmDashes(
      `Additional referenced types (${omittedReferencedTypes.length}): ${nextBatch.join(', ')}${tail}. Inspect with ${cont.text}.`,
    )
    if (currentBytes() + utf8Bytes(contLine) + 2 <= docBudget) {
      parts.push(contLine)
    }
  } else if (deliveredSymbols.length === 0 && missingSymbols.length > 0) {
    const ownerList = missingSymbols
      .map((s) => missingSymbolOwners[s]?.[0])
      .filter((o): o is MissingSymbolOwner => Boolean(o))
    const distinctImports = [...new Set(ownerList.map((o) => o.importPath))]
    if (distinctImports.length === 1 && ownerList.length === missingSymbols.length) {
      const onlyOwner = ownerList[0]!
      nextRequest = {
        name: onlyOwner.importPath,
        view: 'types',
        symbols: [...missingSymbols],
        ...(onlyOwner.version ? { version: onlyOwner.version } : {}),
      }
    }
  }

  const doc = stripEmDashes(parts.join('\n\n'))
  const truncated = remainingSymbols.length > 0 || omittedReferencedTypes.length > 0
  const allRequestedMissing = Boolean(
    isExplicitSymbols && deliveredSymbols.length === 0 && remainingSymbols.length === 0,
  )

  return {
    packageName: spec.packageName,
    importPath: spec.importPath,
    subpath: spec.subpath,
    ...(version ? { version } : {}),
    source: resolvedSource,
    ...(overlayDigest ? { overlayDigest } : {}),
    availableSubpaths: entryRes.availableSubpaths,
    ...(Object.keys(resolvedSubpaths).length > 0 ? { resolvedSubpaths } : {}),
    deliveredSymbols,
    remainingSymbols,
    omittedReferencedTypes,
    missingSymbols,
    ...(Object.keys(missingSymbolOwners).length > 0 ? { missingSymbolOwners } : {}),
    ...(declarationNote ? { declarationNote } : {}),
    ...(truncated ? { truncated: true } : {}),
    ...(nextRequest ? { nextRequest } : {}),
    doc,
    found: !allRequestedMissing,
  }
}

/**
 * Async wrapper around {@link resolvePackageTypesView} with bounded waiting when an active
 * `mlcl` project install or creation lock is held and declarations are still unpacking.
 */
export async function resolvePackageTypesViewAsync(
  request: PackageTypesViewRequest,
  options: ResolvePackageTypesOptions = {},
): Promise<PackageTypesViewResult> {
  const fromDir = resolve(options.fromDir ?? process.cwd())
  const overlayDir =
    options.overlayDir !== undefined ? options.overlayDir : getConfiguredLocalOverlayDir()
  const spec = normalizePackageSpecifier(request.name, request.subpath, {
    defaultScope: options.defaultScope ?? '@molecule',
  })
  const inFlightKey = JSON.stringify({
    fromDir,
    packageDir: options.packageDir ? resolve(options.packageDir) : '',
    overlayDir: overlayDir ?? '',
    packageName: spec.packageName,
    subpath: spec.subpath,
    symbols: request.symbols ?? null,
    members: request.members ?? null,
    references: request.references ?? 'default',
    version: request.version ?? null,
    maxChars: request.maxChars ?? null,
    toolStyle: request.toolStyle ?? 'mcp',
    wiring: request.wiring ?? null,
    excludeSymbols: request.excludeSymbols ? [...request.excludeSymbols] : null,
    registryId: overrideObjectId(options.registryPackages),
    fsId: overrideObjectId(options.fsImpl),
    installCheckId: overrideObjectId(options.isInstallActive),
  })
  const existing = inFlightTypesResolutions.get(inFlightKey)
  if (existing) return existing

  const run = (async (): Promise<PackageTypesViewResult> => {
    const io = options.fsImpl ?? fs
    let result = resolvePackageTypesView(request, options)
    if (result.source === 'installed' || result.source === 'local-overlay') {
      return result
    }
    const checkActive = (): ActiveProjectInstall | null =>
      options.isInstallActive
        ? options.isInstallActive(fromDir)
        : detectActiveProjectInstall(fromDir, io, { ignoreSelf: options.ignoreSelfLock ?? true })
    const active = checkActive()
    if (!active?.active) return result

    const waitMs = Math.max(0, options.installWaitMs ?? DEFAULT_INSTALL_WAIT_MS)
    const pollMs = Math.max(10, options.installPollMs ?? DEFAULT_INSTALL_POLL_MS)
    const deadline = Date.now() + waitMs
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, Math.min(pollMs, Math.max(1, deadline - Date.now()))))
      const stillActive = checkActive()
      result = resolvePackageTypesView(request, options)
      if (
        !stillActive?.active ||
        result.source === 'installed' ||
        result.source === 'local-overlay'
      ) {
        return result
      }
    }
    return resolvePackageTypesView(request, options)
  })()

  inFlightTypesResolutions.set(inFlightKey, run)
  try {
    return await run
  } finally {
    if (inFlightTypesResolutions.get(inFlightKey) === run) {
      inFlightTypesResolutions.delete(inFlightKey)
    }
  }
}
