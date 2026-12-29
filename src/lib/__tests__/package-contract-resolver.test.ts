// @vitest-environment node
/**
 * Canonical installed-version TypeScript contract engine regression suite:
 * - Resolves installed package `exports`, `types`, `#imports`, subpaths, aliases, overloads,
 *   inheritance, mapped/utility types, and cross-package types via TypeScript's checker.
 * - Consumer compilation test compiles a complete multi-package feature using ONLY the
 *   returned rendered contract (unrelated inventory, booking, and upload fixtures + real
 *   installed `@molecule/*` packages).
 * - Covers two installed versions, missing subpaths, cycles, unresolved types, omission
 *   markers, confined filesystem reads (symlink escape blocked), content-hash cache
 *   invalidation, single-pass batch budgeting, and zero em-dashes.
 *
 * @module
 */

import * as fs from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import { CONTRACT_BATCH_MAX_CHARS, normalizePackageDocRequests } from '../package-contract.js'
import { renderPackageContract, renderPackageContractsBatch } from '../package-contract-renderer.js'
import {
  clearPackageContractCache,
  resolveInstalledPackageRoot,
  resolvePackageContract,
  resolvePackageContractAsync,
} from '../package-contract-resolver.js'

const tempRoots: string[] = []

afterEach(() => {
  clearPackageContractCache()
  for (const root of tempRoots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

function makeWorkspace(): string {
  const dir = fs.mkdtempSync(join(tmpdir(), 'mlcl-contract-engine-'))
  tempRoots.push(dir)
  return dir
}

function installFixturePkg(
  baseDir: string,
  pkgName: string,
  files: Record<string, string>,
): string {
  const pkgRoot = join(baseDir, 'node_modules', pkgName)
  for (const [relPath, content] of Object.entries(files)) {
    const full = join(pkgRoot, relPath)
    fs.mkdirSync(dirname(full), { recursive: true })
    fs.writeFileSync(full, content, 'utf8')
  }
  return pkgRoot
}

/**
 * Extract the TypeScript contract code fence from a rendered contract block and wrap it as
 * an ambient `declare module "<importPath>"` so TypeScript can compile a real consumer file
 * using ONLY what the contract renderer returned (zero access to `node_modules`).
 */
function ambientModulesFromRenderedContract(rendered: string): string {
  const sections = rendered.split('\n\n===\n\n')
  const moduleBlocks: string[] = []
  for (const section of sections) {
    const importMatch = section.match(/Import: `from '([^']+)'`/)
    const fenceMatch = section.match(/```ts\n([\s\S]*?)\n```/)
    if (!importMatch?.[1] || !fenceMatch?.[1]) continue
    const importPath = importMatch[1]
    const bodyLines = fenceMatch[1]
      .split('\n')
      // Turn top-level printed declarations inside `declare module` into exported declarations.
      .map((line) =>
        /^(?:function|const|class|interface|type|enum)\s+/.test(line) ? `export ${line}` : line,
      )
    moduleBlocks.push(`declare module ${JSON.stringify(importPath)} {\n${bodyLines.join('\n')}\n}`)
  }
  return moduleBlocks.join('\n\n')
}

/** Compile consumer TypeScript source strictly against ambient declarations derived ONLY from rendered contracts. */
function compileAgainstContractOnly(renderedContract: string, consumerSource: string): string[] {
  const dtsText = ambientModulesFromRenderedContract(renderedContract)
  const dtsPath = '/virtual/contracts.d.ts'
  const consumerPath = '/virtual/feature.ts'
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
  }
  const baseHost = ts.createCompilerHost(options)
  const origGetSourceFile = baseHost.getSourceFile.bind(baseHost)
  const origFileExists = baseHost.fileExists.bind(baseHost)
  const origReadFile = baseHost.readFile.bind(baseHost)

  baseHost.getSourceFile = (fileName, lang) => {
    if (fileName === dtsPath) return ts.createSourceFile(fileName, dtsText, lang, true)
    if (fileName === consumerPath) return ts.createSourceFile(fileName, consumerSource, lang, true)
    return origGetSourceFile(fileName, lang)
  }
  baseHost.fileExists = (fileName) =>
    fileName === dtsPath || fileName === consumerPath || origFileExists(fileName)
  baseHost.readFile = (fileName) => {
    if (fileName === dtsPath) return dtsText
    if (fileName === consumerPath) return consumerSource
    return origReadFile(fileName)
  }

  const program = ts.createProgram([dtsPath, consumerPath], options, baseHost)
  const sf = program.getSourceFile(consumerPath)!
  const diagnostics = [
    ...program.getSyntacticDiagnostics(sf),
    ...program.getSemanticDiagnostics(sf),
  ]
  return diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
}

describe('package contract resolver & renderer', () => {
  it('compiles a complete multi-package feature (inventory, booking, upload) using ONLY the returned rendered contract', () => {
    const ws = makeWorkspace()

    // Shared money/pagination types package (cross-package dependency).
    installFixturePkg(ws, '@acme/shared-types', {
      'package.json': JSON.stringify({
        name: '@acme/shared-types',
        version: '1.2.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface MoneyAmount {',
        '  cents: number;',
        "  currency: 'USD' | 'EUR';",
        '}',
        'export interface AuditRecord {',
        '  id: string;',
        '  createdAt: string;',
        '}',
      ].join('\n'),
    })

    // Unrelated Package 1: Inventory with inheritance + mapped/utility types.
    installFixturePkg(ws, '@acme/inventory', {
      'package.json': JSON.stringify({
        name: '@acme/inventory',
        version: '2.1.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { AuditRecord, MoneyAmount } from '@acme/shared-types';",
        'export interface InventoryItem extends AuditRecord {',
        '  sku: string;',
        '  available: number;',
        '  unitPrice: MoneyAmount;',
        '}',
        "export type InventoryPatch = Partial<Omit<InventoryItem, 'id' | 'createdAt'>>;",
        '/** Reserve inventory units for an order — throws when stock is insufficient. */',
        'export declare function reserveStock(sku: string, quantity: number): Promise<InventoryItem>;',
        'export declare function updateStockItem(id: string, patch: InventoryPatch): Promise<InventoryItem>;',
      ].join('\n'),
    })

    // Unrelated Package 2: Booking with subpath exports & re-exported cross-package aliases.
    installFixturePkg(ws, '@acme/booking', {
      'package.json': JSON.stringify({
        name: '@acme/booking',
        version: '3.4.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './client': { types: './dist/client.d.ts', import: './dist/client.js' },
        },
      }),
      'dist/index.d.ts': [
        "import type { MoneyAmount } from '@acme/shared-types';",
        'export interface BookingInput {',
        '  roomId: string;',
        '  guestEmail: string;',
        '  nights: number;',
        '  rate: MoneyAmount;',
        '}',
        'export interface BookingConfirmation {',
        '  bookingCode: string;',
        '  total: MoneyAmount;',
        "  status: 'confirmed' | 'pending';",
        '}',
        'export declare function createBooking(input: BookingInput): Promise<BookingConfirmation>;',
      ].join('\n'),
      'dist/client.d.ts': [
        "export type { BookingConfirmation as ReservationReceipt } from './index.js';",
        'export declare function cancelBooking(bookingCode: string, reason?: string): Promise<{ cancelled: boolean }>;',
      ].join('\n'),
    })

    // Unrelated Package 3: Upload with overloaded functions & distinct input/output types.
    installFixturePkg(ws, '@acme/upload', {
      'package.json': JSON.stringify({
        name: '@acme/upload',
        version: '1.0.5',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface BufferUploadOptions {',
        '  filename: string;',
        '  contentType: string;',
        '}',
        'export interface UrlUploadOptions {',
        '  sourceUrl: string;',
        '  maxBytes?: number;',
        '}',
        'export interface UploadReceipt {',
        '  assetId: string;',
        '  url: string;',
        '  bytes: number;',
        '}',
        'export declare function uploadAsset(data: Uint8Array, options: BufferUploadOptions): Promise<UploadReceipt>;',
        'export declare function uploadAsset(options: UrlUploadOptions): Promise<UploadReceipt>;',
      ].join('\n'),
    })

    const contracts = [
      resolvePackageContract(
        { name: '@acme/inventory', symbols: ['reserveStock', 'updateStockItem'] },
        { fromDir: ws },
      ),
      resolvePackageContract(
        { name: '@acme/booking', symbols: ['createBooking'] },
        { fromDir: ws },
      ),
      resolvePackageContract(
        { name: '@acme/booking/client', symbols: ['cancelBooking'] },
        { fromDir: ws },
      ),
      resolvePackageContract({ name: '@acme/upload', symbols: ['uploadAsset'] }, { fromDir: ws }),
    ]

    const rendered = renderPackageContractsBatch(contracts, { maxChars: 6_000 })
    expect(rendered.length).toBeLessThanOrEqual(6_000)
    expect(rendered).not.toContain('\u2014')
    // Cross-package MoneyAmount & AuditRecord automatically followed!
    expect(rendered).toContain('interface MoneyAmount')
    expect(rendered).toContain('interface AuditRecord')
    // Both uploadAsset overloads preserved!
    expect(rendered).toContain(
      'function uploadAsset(data: Uint8Array, options: BufferUploadOptions)',
    )
    expect(rendered).toContain('function uploadAsset(options: UrlUploadOptions)')

    // Compile a real consumer feature using ONLY the rendered contract output!
    const consumerCode = [
      "import { reserveStock, updateStockItem } from '@acme/inventory';",
      "import { createBooking } from '@acme/booking';",
      "import { cancelBooking } from '@acme/booking/client';",
      "import { uploadAsset } from '@acme/upload';",
      '',
      'export async function fulfillReservation(payload: Uint8Array): Promise<string> {',
      "  const item = await reserveStock('ROOM-DELUXE', 1);",
      '  await updateStockItem(item.id, { available: item.available - 1 });',
      '  const confirmation = await createBooking({',
      '    roomId: item.sku,',
      "    guestEmail: 'guest@example.com',",
      '    nights: 2,',
      "    rate: { cents: item.unitPrice.cents, currency: 'USD' },",
      '  });',
      '  const receiptA = await uploadAsset(payload, {',
      "    filename: 'voucher.pdf',",
      "    contentType: 'application/pdf',",
      '  });',
      '  const receiptB = await uploadAsset({ sourceUrl: receiptA.url, maxBytes: 1024 });',
      "  if (confirmation.status === 'pending') {",
      "    await cancelBooking(confirmation.bookingCode, 'timeout');",
      '  }',
      '  return `${confirmation.bookingCode}:${receiptB.assetId}:${item.createdAt}`;',
      '}',
    ].join('\n')

    const errors = compileAgainstContractOnly(rendered, consumerCode)
    expect(errors).toEqual([])

    // Negative control: invalid currency or invalid prop fails compilation against the SAME contract!
    const brokenConsumer = [
      "import { createBooking } from '@acme/booking';",
      "void createBooking({ roomId: 'r1', guestEmail: 'a@b.c', nights: 1, rate: { cents: 100, currency: 'INVALID' } });",
    ].join('\n')
    const brokenErrors = compileAgainstContractOnly(rendered, brokenConsumer)
    expect(brokenErrors.length).toBeGreaterThan(0)
  })

  it('resolves two installed versions of the same package strictly by workspace resolution order', () => {
    const ws = makeWorkspace()
    const nestedApp = join(ws, 'apps', 'worker')
    fs.mkdirSync(nestedApp, { recursive: true })

    installFixturePkg(ws, '@acme/booking', {
      'package.json': JSON.stringify({
        name: '@acme/booking',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts':
        'export declare function bookSlot(slotId: string): Promise<{ ok: boolean }>;\n',
    })

    installFixturePkg(nestedApp, '@acme/booking', {
      'package.json': JSON.stringify({
        name: '@acme/booking',
        version: '2.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface BookSlotV2Options { slotId: string; idempotencyKey: string }',
        'export declare function bookSlot(options: BookSlotV2Options): Promise<{ bookingId: string }>;',
      ].join('\n'),
    })

    const v1 = resolvePackageContract(
      { name: '@acme/booking', symbols: ['bookSlot'] },
      { fromDir: ws },
    )
    const v2 = resolvePackageContract(
      { name: '@acme/booking', symbols: ['bookSlot'] },
      { fromDir: nestedApp },
    )

    expect(v1.version).toBe('1.0.0')
    expect(v1.symbols[0]?.declarations[0]).toContain('slotId: string')
    expect(v2.version).toBe('2.0.0')
    expect(v2.symbols[0]?.declarations[0]).toContain('BookSlotV2Options')
    expect(v2.referencedTypes.map((t) => t.name)).toContain('BookSlotV2Options')
    expect(v1.cacheKey).not.toBe(v2.cacheKey)
  })

  it('resolves cross-package aliases, mapped types (WithNodes), and indexed provider methods', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/core-ui', {
      'package.json': JSON.stringify({
        name: '@acme/core-ui',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface CoreFormProps {',
        '  children?: unknown;',
        '  noValidate?: boolean;',
        '  onSubmit?: (values: Record<string, string>) => Promise<void>;',
        '}',
        'export interface CoreFormatterOptions {',
        "  dateStyle?: 'short' | 'medium' | 'long';",
        '  relative?: boolean;',
        '}',
        'export interface CoreFormatter {',
        '  formatDate(input: Date | string, options?: CoreFormatterOptions): string;',
        '}',
      ].join('\n'),
    })

    installFixturePkg(ws, '@acme/react-ui', {
      'package.json': JSON.stringify({
        name: '@acme/react-ui',
        version: '2.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type * as React from 'react';",
        "import type * as Core from '@acme/core-ui';",
        'type WithNodes<Props, Slots extends string> = {',
        '  [K in keyof Props]: K extends Slots ? React.ReactNode : Props[K];',
        '};',
        "export type FormProps = WithNodes<Core.CoreFormProps, 'children'>;",
        'export interface ReactFormProps extends FormProps { submitError?: string }',
        'export declare const Form: React.ForwardRefExoticComponent<ReactFormProps & React.RefAttributes<HTMLFormElement>>;',
        'export interface FormatterHookResult {',
        '  locale: string;',
        "  formatDate: Core.CoreFormatter['formatDate'];",
        '}',
        'export declare function useFormatter(): FormatterHookResult;',
      ].join('\n'),
    })

    const formContract = resolvePackageContract(
      { name: '@acme/react-ui', symbols: ['Form', 'FormProps'] },
      { fromDir: ws },
    )
    const formSym = formContract.symbols.find((s) => s.name === 'Form')!
    expect(formSym.kind).toBe('component')
    expect(formSym.expanded?.declaration).toContain('submitError?: string;')
    expect(formSym.expanded?.declaration).toContain('children?: ReactNode;')
    expect(formSym.expanded?.declaration).toContain('noValidate?: boolean;')
    expect(formSym.expanded?.declaration).not.toContain('initial?:')

    const formPropsSym = formContract.symbols.find((s) => s.name === 'FormProps')!
    expect(formPropsSym.expanded?.declaration).toContain('children?: ReactNode;')
    expect(formPropsSym.expanded?.declaration).toContain('noValidate?: boolean;')

    const hookContract = resolvePackageContract(
      { name: '@acme/react-ui', symbols: ['useFormatter'], members: ['locale', 'formatDate'] },
      { fromDir: ws },
    )
    const hookSym = hookContract.symbols[0]!
    expect(hookSym.selectedMembers).toEqual([
      expect.objectContaining({ name: 'locale', type: 'string' }),
      expect.objectContaining({
        name: 'formatDate',
        type: '(input: string | Date, options?: CoreFormatterOptions) => string',
      }),
    ])
    expect(hookContract.referencedTypes.map((t) => t.name)).toContain('CoreFormatterOptions')
    const optsType = hookContract.referencedTypes.find((t) => t.name === 'CoreFormatterOptions')!
    expect(optsType.packageName).toBe('@acme/core-ui')
    expect(optsType.declaration).toContain("dateStyle?: 'short' | 'medium' | 'long'")
  })

  it('handles missing subpaths, missing symbols, missing members, cycles, unresolved types, and large interface omissions explicitly', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/catalog', {
      'package.json': JSON.stringify({
        name: '@acme/catalog',
        version: '1.3.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './admin': { types: './dist/admin.d.ts', import: './dist/admin.js' },
        },
      }),
      'dist/index.d.ts': [
        'export interface CategoryTree {',
        '  id: string;',
        '  parent?: CategoryTree;',
        '  children: CategoryTree[];',
        '}',
        'export interface HugeConfig {',
        '  requiredEndpoint: string;',
        ...Array.from({ length: 34 }, (_, i) => `  optField${i}?: string;`),
        '}',
        'export declare function loadTree(config: HugeConfig, ext: MissingExternalType): CategoryTree;',
      ].join('\n'),
      'dist/admin.d.ts': 'export declare function reindexCatalog(): Promise<number>;\n',
      // Unexported internal file must NOT be exposed when requesting `./secret`.
      'dist/secret.d.ts': 'export declare const internalOnly: string;\n',
    })

    // 1. Missing subpath is refused explicitly and lists available public subpaths.
    const missingSub = resolvePackageContract({ name: '@acme/catalog/secret' }, { fromDir: ws })
    expect(missingSub.source).toBe('installed')
    expect(missingSub.symbols).toEqual([])
    expect(missingSub.availableSubpaths).toEqual(['.', './admin'])
    expect(missingSub.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'missing_subpath',
          suggestions: ['.', './admin'],
        }),
      ]),
    )

    // 2. Valid exported subpath resolves cleanly.
    const adminSub = resolvePackageContract(
      { name: '@acme/catalog', subpath: './admin', symbols: ['reindexCatalog'] },
      { fromDir: ws },
    )
    expect(adminSub.importPath).toBe('@acme/catalog/admin')
    expect(adminSub.symbols[0]?.declarations[0]).toContain(
      'function reindexCatalog(): Promise<number>;',
    )

    // 3. Cycles terminate cleanly, unresolved types are disclosed, and >24-member interfaces report omitted members.
    const rootContract = resolvePackageContract(
      { name: '@acme/catalog', symbols: ['loadTree', 'loadTre'] },
      { fromDir: ws },
    )
    expect(rootContract.symbols.map((s) => s.name)).toEqual(['loadTree'])
    expect(rootContract.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'missing_symbol',
          target: 'loadTre',
          suggestions: expect.arrayContaining(['loadTree']),
        }),
      ]),
    )
    expect(rootContract.unresolvedTypes).toContain('MissingExternalType')
    const hugeRef = rootContract.referencedTypes.find((t) => t.name === 'HugeConfig')!
    expect(hugeRef.omittedMemberCount).toBeGreaterThan(0)
    expect(hugeRef.declaration).toContain('requiredEndpoint: string;')
    const rendered = renderPackageContract(rootContract)
    expect(rendered).toContain('omitted members on HugeConfig')
    expect(rendered).toContain('Unresolved types: MissingExternalType')
    expect(rendered).not.toContain('\u2014')
  })

  it('refuses symlink escapes outside the package root and invalidates content-hash cache when declarations change', () => {
    const ws = makeWorkspace()
    const secretFile = join(ws, 'outside-secret.d.ts')
    fs.writeFileSync(secretFile, 'export interface LeakedSecret { token: string }\n', 'utf8')

    const pkgRoot = installFixturePkg(ws, '@acme/safe', {
      'package.json': JSON.stringify({
        name: '@acme/safe',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "export * from './escaped.js';",
        'export declare function ping(): string;',
      ].join('\n'),
      'dist/impl.js': 'export const secretRuntimeCode = "never-read";\n',
    })
    fs.symlinkSync(secretFile, join(pkgRoot, 'dist', 'escaped.d.ts'))

    const first = resolvePackageContract({ name: '@acme/safe' }, { fromDir: ws })
    expect(first.incomplete).toBe(true)
    expect(first.allExports).not.toContain('LeakedSecret')
    expect(first.symbols.map((s) => s.name)).toContain('ping')
    expect(
      first.diagnostics.some((d) => d.code === 'scan_incomplete' || d.code === 'unresolved_type'),
    ).toBe(true)

    // Path traversal package names are rejected outright.
    expect(resolveInstalledPackageRoot('..', ws)).toBeNull()
    const traversal = resolvePackageContract({ name: '@acme/safe/../other' }, { fromDir: ws })
    expect(traversal.diagnostics[0]?.code).toBe('invalid_specifier')

    // Content-hash cache invalidates immediately on declaration rewrite (even within the same millisecond).
    const second = resolvePackageContract(
      { name: '@acme/safe', symbols: ['ping'] },
      { fromDir: ws },
    )
    const thirdCached = resolvePackageContract(
      { name: '@acme/safe', symbols: ['ping'] },
      { fromDir: ws },
    )
    expect(thirdCached.cacheKey).toBe(second.cacheKey)

    fs.writeFileSync(
      join(pkgRoot, 'dist', 'index.d.ts'),
      'export declare function ping(timeoutMs: number): Promise<boolean>;\n',
      'utf8',
    )
    const afterEdit = resolvePackageContract(
      { name: '@acme/safe', symbols: ['ping'] },
      { fromDir: ws },
    )
    expect(afterEdit.cacheKey).not.toBe(second.cacheKey)
    expect(afterEdit.symbols[0]?.declarations[0]).toContain('timeoutMs: number')
  })

  it('resolves real installed @molecule packages (Form, Pagination, useListRoute, defineRoute, useTranslation) in one single-pass batch', () => {
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    const hasMonorepoPackages =
      fs.existsSync(join(workspaceRoot, 'node_modules/@molecule/app-ui-react/package.json')) &&
      fs.existsSync(
        join(workspaceRoot, 'node_modules/@molecule/app-routing-react-router/package.json'),
      ) &&
      fs.existsSync(join(workspaceRoot, 'node_modules/@molecule/app-react/package.json'))
    const fixtureDir = makeWorkspace()
    installFixturePkg(fixtureDir, '@molecule/app-ui', {
      'package.json': JSON.stringify({
        name: '@molecule/app-ui',
        version: '1.26.0',
        types: './dist/index.d.ts',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface FormProps { noValidate?: boolean; submitError?: unknown; onFormSubmit?: (data: Record<string, unknown>) => void; }',
        'export interface PaginationProps { page: number; totalPages: number; onChange: (page: number) => void; }',
      ].join('\n'),
    })
    installFixturePkg(fixtureDir, '@molecule/app-ui-react', {
      'package.json': JSON.stringify({
        name: '@molecule/app-ui-react',
        version: '4.20.0',
        types: './dist/index.d.ts',
        imports: { '#kit': './dist/kit.d.ts' },
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/kit.d.ts':
        "import type { PaginationProps } from '@molecule/app-ui';\nexport declare function Pagination(props: PaginationProps): unknown;\n",
      'dist/index.d.ts': [
        "import type { FormProps as CoreFormProps } from '@molecule/app-ui';",
        'export type WithNodes<T, K extends string> = T & Record<K, unknown>;',
        "export declare function Form(props: WithNodes<CoreFormProps, 'children'>): unknown;",
        "export { Pagination } from '#kit';",
      ].join('\n'),
    })
    installFixturePkg(fixtureDir, '@molecule/app-routing-react-router', {
      'package.json': JSON.stringify({
        name: '@molecule/app-routing-react-router',
        version: '2.0.0',
        types: './dist/index.d.ts',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface ListRouteResult { page: number; setPage: (next: number) => void; }',
        'export declare function useListRoute(opts?: { pageSize?: number; pageParam?: string }): ListRouteResult;',
        'export declare function defineRoute<T extends string>(path: T): { path: T };',
      ].join('\n'),
    })
    installFixturePkg(fixtureDir, '@molecule/app-i18n', {
      'package.json': JSON.stringify({
        name: '@molecule/app-i18n',
        version: '1.10.0',
        types: './dist/index.d.ts',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "export interface DateFormatOptions { dateStyle?: 'full' | 'long' | 'medium' | 'short'; }",
        'export interface I18nProvider { formatDate(value: Date | string, options?: DateFormatOptions): string; }',
      ].join('\n'),
    })
    installFixturePkg(fixtureDir, '@molecule/app-react', {
      'package.json': JSON.stringify({
        name: '@molecule/app-react',
        version: '2.5.0',
        types: './dist/index.d.ts',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { I18nProvider } from '@molecule/app-i18n';",
        "export interface UseTranslationResult { locale: string; formatDate: I18nProvider['formatDate']; }",
        'export declare function useTranslation(): UseTranslationResult;',
      ].join('\n'),
    })
    for (const fromDir of hasMonorepoPackages ? [fixtureDir, workspaceRoot] : [fixtureDir]) {
      const c1 = resolvePackageContract(
        { name: '@molecule/app-ui-react', symbols: ['Form', 'Pagination'] },
        { fromDir },
      )
      const c2 = resolvePackageContract(
        { name: '@molecule/app-routing-react-router', symbols: ['useListRoute', 'defineRoute'] },
        { fromDir },
      )
      const c3 = resolvePackageContract(
        {
          name: '@molecule/app-react',
          symbols: ['useTranslation'],
          members: ['locale', 'formatDate'],
        },
        { fromDir },
      )

      const rendered = renderPackageContractsBatch([c1, c2, c3], {
        maxChars: CONTRACT_BATCH_MAX_CHARS,
      })
      expect(rendered.length).toBeLessThanOrEqual(CONTRACT_BATCH_MAX_CHARS)
      expect(rendered).not.toContain('\u2014')
      // Resolved Form props (no `initial` prop!) + Pagination props resolved through `#kit`.
      expect(rendered).toContain('submitError?: unknown;')
      expect(rendered).toContain('noValidate?: boolean;')
      expect(rendered).toContain('page: number;')
      expect(rendered).toContain('totalPages: number;')
      expect(rendered).toContain('onChange: (page: number) => void;')
      // Resolved useListRoute & ListRouteResult.
      expect(rendered).toContain('interface ListRouteResult')
      expect(rendered).toContain('setPage:')
      // Resolved useTranslation.formatDate -> DateFormatOptions across @molecule/app-i18n!
      expect(rendered).toContain('interface DateFormatOptions')
      expect(rendered).toContain("dateStyle?: 'full' | 'long' | 'medium' | 'short';")
    }
  })

  it('replays Wave 19 Event 50: indivisible usable contract survives 3 wrong symbol guesses inside a 736-char slice with deduplicated suggestions, collapsed string literals, and runtime behavior notes', () => {
    const ws = makeWorkspace()
    const bigCssLiteral = `.a{--mn-measure:36rem;${'color:red;'.repeat(400)}}`
    installFixturePkg(ws, '@molecule/app-margin-notes-html', {
      'package.json': JSON.stringify({
        name: '@molecule/app-margin-notes-html',
        version: '1.5.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/app-margin-notes-html',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { renderMarginNotes, marginNotesStyleTag, marginNotesScriptTag, marginNotesCss } from '@molecule/app-margin-notes-html'",
        'const layout = renderMarginNotes({ blocks: [], notes: [] })',
        '```',
        '',
        '## Injection Notes',
        '',
        '- Order the stylesheet BEFORE your site CSS (mobile breakpoint 768px).',
        '- Single-node guarantee: never duplicate notes into the mobile panel; hover and keyboard focus highlight linked notes independently.',
        '',
        '### Styling & CSS variables',
        '',
        'Overrides on `:root`: `--mn-measure`, `--mn-gutter`, `--mn-gap`, `--mn-prose-size`, `--mn-line-height`, `--mn-note-scale`, `--mn-sticky-top`, `--mn-surface`.',
        '',
        '### Browser Behavior',
        '',
        '- Synchronizes desktop `[data-mn-switches="side"]` and mobile `[data-mn-switches="bar"]` switches, hover/focus tinting, and mobile tap/Escape dismissal.',
        '',
        '### Selectors for tests',
        '',
        'Root `[data-mn-root]`, blocks `[data-mn-block]`, inner targets `[data-mn-target]`, notes `[data-mn-note]`, `[data-mn-panel]`, and `data-mol-id`.',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface MarginNotesBlock { id: string; html: string; noteIds?: string[]; section?: string; }',
        'export interface MarginNote { id: string; kind: string; label?: string; html: string; }',
        "export interface MarginNoteKind { id: string; label: string; defaultOn?: boolean; panel?: 'follow' | 'tap'; }",
        'export interface RenderMarginNotesOptions {',
        '  blocks: MarginNotesBlock[];',
        '  notes?: MarginNote[];',
        '  kinds?: MarginNoteKind[];',
        '  markLabel?: string;',
        "  align?: 'row' | 'first-target';",
        '}',
        'export interface RenderedMarginNotes {',
        '  html: string;',
        '  switchesHtml: string;',
        '  hasNotes: boolean;',
        '}',
        'export declare function renderMarginNotes(options: RenderMarginNotesOptions): RenderedMarginNotes;',
        `export declare const marginNotesCss = ${JSON.stringify(bigCssLiteral)};`,
        'export declare const marginNotesScript: string;',
        'export declare function marginNotesStyleTag(): string;',
        'export declare function marginNotesScriptTag(): string;',
        'export declare function escapeHtml(s: string): string;',
      ].join('\n'),
    })

    // Exact Wave 19 Event 50: 1 valid symbol + 3 wrong guesses in a 736-char slice.
    const event50 = resolvePackageContract(
      {
        name: '@molecule/app-margin-notes-html',
        symbols: [
          'renderMarginNotes',
          'MarginNotesOptions',
          'MarginNotesScript',
          'MarginNotesStyle',
        ],
      },
      { fromDir: ws },
    )
    const slice736 = renderPackageContract(event50, { maxChars: 736 })
    expect(slice736.length).toBeLessThanOrEqual(736)
    expect(slice736).not.toContain('\u2014')
    expect(slice736).toContain(
      'function renderMarginNotes(options: RenderMarginNotesOptions): RenderedMarginNotes;',
    )
    // Required direct input and output types MUST survive inside the 736-char slice!
    expect(slice736).toContain('interface RenderMarginNotesOptions')
    expect(slice736).toContain('blocks: MarginNotesBlock[];')
    expect(slice736).toContain('interface RenderedMarginNotes')
    // Missing targets and omitted nested types MUST still be explicitly disclosed!
    expect(slice736).toContain('"MarginNotesOptions"')
    expect(slice736).toContain('"MarginNotesScript"')
    expect(slice736).toContain('"MarginNotesStyle"')
    expect(slice736).toContain('Omitted')
    expect((slice736.match(/^```/gm) ?? []).length % 2).toBe(0)

    // With normal budget: deduplicated missing suggestions + concise runtime behavior notes + collapsed CSS string constant.
    const fullRendered = renderPackageContract(event50, { maxChars: 3_500 })
    expect(fullRendered).toContain('Runtime behavior:')
    expect(fullRendered).toContain('--mn-measure')
    expect(fullRendered).toContain('768px')
    expect(fullRendered).toContain('data-mn-root')
    expect(fullRendered).toContain('data-mol-id')
    expect(fullRendered).toContain('Full tables: sections [')
    expect(fullRendered).toContain('closest:')
    // Deduplicated: ONE combined Missing exports line, never 3 repetitive Warning lines.
    expect(fullRendered.match(/Missing exports:/g)).toHaveLength(1)

    // Bare contract collapses 6 KB string literal constant `marginNotesCss` to `const marginNotesCss: string;`.
    const bare = resolvePackageContract(
      { name: '@molecule/app-margin-notes-html' },
      { fromDir: ws },
    )
    const cssSym = bare.symbols.find((s) => s.name === 'marginNotesCss')
    expect(cssSym?.declarations).toEqual(['const marginNotesCss: string;'])
    expect(bare.behaviorNotes?.join('\n').length ?? 0).toBeGreaterThan(150)
    expect(bare.behaviorNotes?.join('\n').length ?? 0).toBeLessThanOrEqual(880)

    // Tight 280-char ceiling still emits zero partial declarations and zero unclosed fences.
    const ultraTight = renderPackageContract(event50, { maxChars: 280 })
    expect((ultraTight.match(/^```/gm) ?? []).length % 2).toBe(0)
    expect(ultraTight).not.toContain('\u2014')
  })

  it('replays Wave 19 Events 32, 39, 44, 64, 72: Quick Start prioritySymbols beats error classes, Zod internals collapse cleanly, requests coalesce, and HTTP statuses surface', () => {
    const ws = makeWorkspace()

    // Fake installed zod package to verify third-party Zod internals NEVER leak into referencedTypes.
    installFixturePkg(ws, 'zod', {
      'package.json': JSON.stringify({
        name: 'zod',
        version: '4.0.0',
        exports: { '.': { types: './index.d.ts', import: './index.js' } },
      }),
      'index.d.ts': [
        'export declare namespace z {',
        '  export namespace core {',
        '    export interface $ZodTypeInternals<Out, In> { output: Out; input: In; }',
        '    export interface $strip { kind: "strip"; }',
        '  }',
        '  export interface ZodType<Out = unknown, In = unknown, _I = core.$ZodTypeInternals<Out, In>> { _output: Out; _input: In; safeParse(v: unknown): unknown; }',
        '  export interface ZodUnknown extends ZodType<unknown, unknown> {}',
        '  export interface ZodString extends ZodType<string, string> {}',
        '  export interface ZodBoolean extends ZodType<boolean, boolean> {}',
        '  export interface ZodLiteral<T> extends ZodType<T, T> {}',
        '  export interface ZodOptional<T extends ZodType> extends ZodType<T["_output"] | undefined, T["_input"] | undefined> {}',
        '  export interface ZodArray<T extends ZodType> extends ZodType<T["_output"][], T["_input"][]> {}',
        '  export interface ZodEnum<T extends Record<string, string>> extends ZodType<T[keyof T], T[keyof T]> {}',
        '  export interface ZodUnion<T extends readonly ZodType[]> extends ZodType<T[number]["_output"], T[number]["_input"]> {}',
        '  export interface ZodObject<Shape extends Record<string, ZodType>, _Config = core.$strip> extends ZodType<{ [K in keyof Shape]: Shape[K]["_output"] }> { shape: Shape; }',
        '}',
      ].join('\n'),
    })

    installFixturePkg(ws, '@molecule/api-resource-article', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-article',
        version: '1.12.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './express': { types: './dist/router.d.ts', import: './dist/router.js' },
        },
      }),
      'README.md': [
        '# @molecule/api-resource-article',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { createArticle, listArticles, createArticleHandlers } from '@molecule/api-resource-article'",
        "await createArticle('u1', { title: 'Hello', body: 'World' })",
        '```',
        '',
        '## Injection Notes',
        '',
        '- Validation limits: blank titles or bodies are rejected with HTTP 400 (article.error.validationFailed).',
        '- Draft visibility: status defaults to published; drafts are private to their author. GET /articles rejects unauthenticated status=draft with 401 and cross-author authorId with 403; update/delete returns 404 to non-authors on drafts and 403 on published articles.',
        '- Optional features return HTTP 503 when backing storage tables are absent.',
        '- Built-in tags via GET /articles/tags; preserveSlug defaults to published on PUT; metadata is omitted unless metadataSchema is provided.',
      ].join('\n'),
      'dist/index.d.ts': [
        "import type { z } from 'zod';",
        'export declare class ArticleFeatureUnavailableError extends Error { readonly code: string; }',
        'export declare class ArticleValidationError extends Error { readonly code: string; }',
        'export declare function assertArticleFeaturePackage(name: string): void;',
        'export interface CreateArticleInput { title: string; body: string; tagList?: string[]; }',
        "export interface Article { id: string; slug: string; title: string; body: string; status: 'draft' | 'published'; }",
        'export interface ListArticlesOptions { tag?: string; authorId?: string; limit?: number; offset?: number; }',
        'export interface PaginatedArticles { data: Article[]; total: number; limit: number; offset: number; }',
        'export declare function createArticle(authorId: string, input: CreateArticleInput): Promise<Article>;',
        'export declare function listArticles(options?: ListArticlesOptions): Promise<PaginatedArticles>;',
        'export declare function createArticleHandlers(opts?: { registerAccessPolicy?: boolean }): Record<string, unknown>;',
        'export declare const createArticleSchema: z.ZodObject<{',
        '  title: z.ZodString;',
        '  description: z.ZodOptional<z.ZodString>;',
        '  body: z.ZodString;',
        '  tagList: z.ZodOptional<z.ZodArray<z.ZodString>>;',
        '  status: z.ZodOptional<z.ZodEnum<{ draft: "draft"; published: "published"; }>>;',
        '  metadata: z.ZodOptional<z.ZodUnknown & z.ZodType<Record<string, unknown>, unknown, z.core.$ZodTypeInternals<Record<string, unknown>, unknown>>>;',
        '}, z.core.$strip>;',
      ].join('\n'),
      'dist/router.d.ts': [
        "import type { z } from 'zod';",
        'export interface CreateArticleRouterOptions {',
        '  metadataSchema?: z.ZodType;',
        "  preserveSlug?: boolean | 'published';",
        '  enableFeed?: boolean;',
        '}',
        'export declare function createArticleRouter(options?: CreateArticleRouterOptions): unknown;',
      ].join('\n'),
    })

    // Event 39: bare contract ranks Quick Start APIs ahead of alphabetical error classes & assert guards!
    const bare = resolvePackageContract(
      { name: '@molecule/api-resource-article', maxAutoSymbols: 4 },
      { fromDir: ws },
    )
    expect(bare.symbols.slice(0, 3).map((s) => s.name)).toEqual([
      'createArticle',
      'listArticles',
      'createArticleHandlers',
    ])
    expect(bare.symbols.map((s) => s.name)).not.toContain('ArticleFeatureUnavailableError')
    expect(bare.symbols.map((s) => s.name)).not.toContain('assertArticleFeaturePackage')

    // Events 64 & 72: runtime behavior surfaces documented HTTP statuses & resource defaults cleanly.
    const bareRendered = renderPackageContract(bare)
    expect(bareRendered).toContain('Runtime behavior:')
    expect(bareRendered).toContain('HTTP statuses:')
    for (const status of ['400', '401', '403', '404', '503']) {
      expect(bareRendered).toContain(status)
    }
    expect(bareRendered).not.toContain('\u2014')

    // Event 32: 3 wrong guesses do NOT crowd out required CreateArticleInput / Article types.
    const event32 = resolvePackageContract(
      {
        name: '@molecule/api-resource-article',
        symbols: ['createArticle', 'WrongArticleA', 'WrongArticleB', 'WrongArticleC'],
      },
      { fromDir: ws },
    )
    const rendered32 = renderPackageContract(event32, { maxChars: 1_000 })
    expect(rendered32).toContain(
      'function createArticle(authorId: string, input: CreateArticleInput): Promise<Article>;',
    )
    expect(rendered32).toContain('interface CreateArticleInput')
    expect(rendered32).toContain('"WrongArticleA"')

    // Event 44: Zod internals ($ZodTypeInternals, $strip, ZodObject) collapsed & schema shape extracted.
    const schemaContract = resolvePackageContract(
      { name: '@molecule/api-resource-article', symbols: ['createArticleSchema'] },
      { fromDir: ws },
    )
    const schemaRendered = renderPackageContract(schemaContract)
    expect(schemaRendered).not.toContain('$ZodTypeInternals')
    expect(schemaRendered).not.toContain('$strip')
    expect(schemaContract.referencedTypes.map((t) => t.name)).not.toContain('ZodObject')
    expect(schemaContract.referencedTypes.map((t) => t.name)).not.toContain('$ZodTypeInternals')
    expect(schemaRendered).toContain('// Schema shape for createArticleSchema:')
    expect(schemaRendered).toContain('title: string;')
    expect(schemaRendered).toContain('description?: string;')
    expect(schemaRendered).toContain('status?: "draft" | "published";')
    expect(schemaRendered).toContain('metadata?: Record<string, unknown>;')

    // Request normalization coalesces repeated (package, subpath) entries and preserves distinct subpaths + mixed selectors.
    const coalesced = normalizePackageDocRequests(
      [
        { name: '@molecule/api-resource-article', view: 'contract', symbols: ['createArticle'] },
        {
          name: '@molecule/api-resource-article',
          view: 'contract',
          symbols: ['createArticleSchema'],
          sections: ['Quick Start'],
          search: ['preserveSlug'],
        },
        { name: '@molecule/api-resource-article/express', view: 'contract' },
      ],
      { defaultScope: '@molecule' },
    )
    expect(coalesced).toHaveLength(2)
    expect(coalesced[0]!.importPath).toBe('@molecule/api-resource-article')
    expect(coalesced[0]!.symbols).toEqual(['createArticle', 'createArticleSchema'])
    expect(coalesced[0]!.sections).toEqual(['Quick Start'])
    expect(coalesced[0]!.search).toEqual(['preserveSlug'])
    expect(coalesced[1]!.importPath).toBe('@molecule/api-resource-article/express')
  })

  it('replays Wave 19 Event 20: active install lock triggers bounded wait, never caches incomplete declarations, and leaves unrelated workspaces immediately readable', async () => {
    const lockedProject = makeWorkspace()
    const unrelatedProject = makeWorkspace()

    // Unrelated project has a complete installed package ready right away.
    installFixturePkg(unrelatedProject, '@molecule/api-unrelated', {
      'package.json': JSON.stringify({
        name: '@molecule/api-unrelated',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function pingUnrelated(): string;\n',
    })

    // Locked project is mid-install: package.json exists at 1.0.0, dist/index.d.ts has NOT unpacked yet!
    const pkgRoot = installFixturePkg(lockedProject, '@molecule/api-resource-user', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-user',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    })
    const lockFile = join(lockedProject, 'node_modules', '.cache', 'mlcl', 'project.lock')
    fs.mkdirSync(dirname(lockFile), { recursive: true })
    fs.writeFileSync(lockFile, `${process.pid}\n`, 'utf8')

    // 1. Mid-install sync read reports incomplete + no_declarations and NEVER caches it.
    const midRead = resolvePackageContract(
      { name: '@molecule/api-resource-user' },
      { fromDir: lockedProject, ignoreSelfLock: false },
    )
    expect(midRead.incomplete).toBe(true)
    expect(midRead.diagnostics.some((d) => d.code === 'no_declarations')).toBe(true)
    expect(midRead.diagnostics.some((d) => d.code === 'scan_incomplete')).toBe(true)

    // 2. Unrelated workspace remains immediately readable while `lockedProject` holds its lock.
    const t0 = Date.now()
    const unrelatedRes = await resolvePackageContractAsync(
      { name: '@molecule/api-unrelated', symbols: ['pingUnrelated'] },
      { fromDir: unrelatedProject, ignoreSelfLock: false, installWaitMs: 3_000 },
    )
    expect(unrelatedRes.source).toBe('installed')
    expect(unrelatedRes.symbols[0]?.name).toBe('pingUnrelated')
    expect(Date.now() - t0).toBeLessThan(1_000)

    // 3. Bounded async wait resolves the authoritative declarations once unpacked & lock released.
    const timer = setTimeout(() => {
      fs.mkdirSync(join(pkgRoot, 'dist'), { recursive: true })
      fs.writeFileSync(
        join(pkgRoot, 'dist', 'index.d.ts'),
        'export declare function getPublicProfiles(ids: string[]): Promise<Record<string, unknown>>;\n',
        'utf8',
      )
      fs.rmSync(lockFile, { force: true })
    }, 80)

    try {
      const awaited = await resolvePackageContractAsync(
        { name: '@molecule/api-resource-user' },
        { fromDir: lockedProject, ignoreSelfLock: false, installWaitMs: 2_000, installPollMs: 30 },
      )
      expect(awaited.source).toBe('installed')
      expect(awaited.incomplete).toBe(false)
      expect(awaited.version).toBe('1.0.0')
      expect(awaited.symbols.map((s) => s.name)).toContain('getPublicProfiles')
    } finally {
      clearTimeout(timer)
    }

    // 4. Stale / dead-pid lock (interrupted install) does NOT block reads.
    fs.mkdirSync(dirname(lockFile), { recursive: true })
    fs.writeFileSync(lockFile, '999999999\n', 'utf8')
    const staleStart = Date.now()
    const staleRes = await resolvePackageContractAsync(
      { name: '@molecule/api-nonexistent' },
      { fromDir: lockedProject, ignoreSelfLock: false, installWaitMs: 2_000, installPollMs: 30 },
    )
    expect(staleRes.source).toBe('missing')
    expect(Date.now() - staleStart).toBeLessThan(500)
  })

  it('0-ref slot-0 symbol does not hijack package depth-1 types or evict slot-1+ input types', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/api-resource-article', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-article',
        version: '1.12.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export declare function registerArticleResourceAccess(force?: boolean): void;',
        'export interface CreateArticleInput {',
        '  title: string;',
        '  description?: string;',
        '  body: string;',
        '  tagList?: string[];',
        '}',
        'export interface UpdateArticleInput {',
        '  title?: string;',
        '  description?: string;',
        '  body?: string;',
        '  tagList?: string[];',
        '}',
        'export interface ListArticlesOptions {',
        '  tag?: string;',
        '  authorId?: string;',
        "  status?: 'draft' | 'published' | 'all';",
        '  q?: string;',
        '  limit?: number;',
        '  offset?: number;',
        '}',
        'export interface HugeAuxiliaryType {',
        ...Array.from({ length: 18 }, (_, i) => `  auxField${i}: string;`),
        '}',
        'export interface Article { id: string; slug: string; title: string; }',
        'export declare function createArticle(authorId: string, input: CreateArticleInput): Promise<Article>;',
        'export declare function updateArticle(slug: string, input: UpdateArticleInput): Promise<Article>;',
        'export declare function listArticles(options?: ListArticlesOptions): Promise<Article[]>;',
        'export declare function auxiliaryOp(aux: HugeAuxiliaryType): void;',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      {
        name: '@molecule/api-resource-article',
        symbols: [
          'registerArticleResourceAccess',
          'createArticle',
          'updateArticle',
          'listArticles',
          'auxiliaryOp',
        ],
      },
      { fromDir: ws },
    )

    // 0-ref symbol explicitly records `directReferencedTypes: []`, never `undefined`.
    expect(contract.symbols[0]?.name).toBe('registerArticleResourceAccess')
    expect(contract.symbols[0]?.directReferencedTypes).toEqual([])

    // Under a tight budget where slot 0 + slot 1..3 + their input types fit, slot 0 MUST NOT
    // hijack `HugeAuxiliaryType` or blow the budget and evict `CreateArticleInput`/`UpdateArticleInput`/`ListArticlesOptions`.
    const rendered = renderPackageContract(contract, { maxChars: 1_250 })
    expect(rendered.length).toBeLessThanOrEqual(1_250)
    expect(rendered).toContain('function registerArticleResourceAccess(force?: boolean): void;')
    expect(rendered).toContain('interface CreateArticleInput')
    expect(rendered).toContain('interface UpdateArticleInput')
    expect(rendered).toContain('interface ListArticlesOptions')
    expect(rendered).not.toContain('\u2014')

    // Hand-built contracts without `directReferencedTypes` still preserve the legacy slot-0 fallback.
    const handBuilt = renderPackageContract({
      packageName: '@acme/handbuilt',
      importPath: '@acme/handbuilt',
      subpath: '.',
      version: '1.0.0',
      source: 'installed',
      availableSubpaths: ['.'],
      allExports: ['run'],
      symbols: [
        {
          name: 'run',
          kind: 'function',
          importPath: '@acme/handbuilt',
          declarations: ['function run(opts: RunOpts): void;'],
        },
      ],
      referencedTypes: [
        {
          name: 'RunOpts',
          packageName: '@acme/handbuilt',
          declaration: 'interface RunOpts { dryRun?: boolean; }',
          depth: 1,
        },
      ],
      diagnostics: [],
      omittedExports: [],
      unresolvedTypes: [],
      incomplete: false,
    })
    expect(handBuilt).toContain('interface RunOpts')
  })

  it('auto-resolves missing requested symbols from declared exports subpaths and annotates their import path', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/api-resource-article', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-article',
        version: '1.12.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './express': { types: './dist/router.d.ts', import: './dist/router.js' },
        },
      }),
      'dist/index.d.ts': [
        'export interface CreateArticleInput { title: string; body: string; }',
        'export interface Article { id: string; slug: string; title: string; }',
        'export declare function createArticle(authorId: string, input: CreateArticleInput): Promise<Article>;',
      ].join('\n'),
      'dist/router.d.ts': [
        'export interface CreateArticleRouterOptions {',
        '  enableFeed?: boolean;',
        '  enableFavorites?: boolean;',
        "  preserveSlug?: boolean | 'published';",
        '}',
        'export declare function createArticleRouter(options?: CreateArticleRouterOptions): unknown;',
      ].join('\n'),
    })

    // Requesting `createArticleRouter` on bare `@molecule/api-resource-article` resolves from `./express`
    // without emitting `Missing export`, preserving requested order alongside `.` exports.
    const contract = resolvePackageContract(
      {
        name: '@molecule/api-resource-article',
        symbols: ['createArticleRouter', 'createArticle', 'TrulyMissingExport'],
      },
      { fromDir: ws },
    )

    expect(contract.symbols.map((s) => s.name)).toEqual(['createArticleRouter', 'createArticle'])
    expect(contract.symbols[0]?.importPath).toBe('@molecule/api-resource-article/express')
    expect(contract.symbols[1]?.importPath).toBe('@molecule/api-resource-article')
    expect(contract.referencedTypes.map((t) => t.name)).toContain('CreateArticleRouterOptions')
    expect(contract.referencedTypes.map((t) => t.name)).toContain('CreateArticleInput')
    // No Missing export for createArticleRouter; still reported for TrulyMissingExport.
    const missingTargets = contract.diagnostics
      .filter((d) => d.code === 'missing_symbol')
      .map((d) => d.target)
    expect(missingTargets).toEqual(['TrulyMissingExport'])

    const rendered = renderPackageContract(contract)
    expect(rendered).toContain("// import from '@molecule/api-resource-article/express'")
    expect(rendered).toContain('function createArticleRouter(options?: CreateArticleRouterOptions)')
    expect(rendered).toContain('interface CreateArticleRouterOptions')
    expect(rendered).toContain('Missing export: "TrulyMissingExport"')
    expect(rendered).not.toContain('Missing export: "createArticleRouter"')
    expect(rendered).not.toContain('\u2014')
  })

  it('deprioritizes framework plumbing types so MoleculeRequest/MoleculeResponse/Router/RequestHandler/NextFunction never evict domain input types', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/api-resource', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource',
        version: '1.5.1',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface MoleculeRequest {',
        ...Array.from({ length: 16 }, (_, i) => `  reqField${i}?: Record<string, string>;`),
        '}',
        'export interface MoleculeResponse {',
        ...Array.from({ length: 16 }, (_, i) => `  resMethod${i}(arg: unknown): this;`),
        '}',
        'export type NextFunction = (err?: unknown) => void;',
        'export type RequestHandler = (req: MoleculeRequest, res: MoleculeResponse, next: NextFunction) => void;',
        'export interface Router {',
        ...Array.from(
          { length: 12 },
          (_, i) => `  routeMethod${i}(path: string, h: RequestHandler): this;`,
        ),
        '}',
      ].join('\n'),
    })
    installFixturePkg(ws, '@molecule/api-resource-article', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-article',
        version: '1.12.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { MoleculeRequest, MoleculeResponse, NextFunction, RequestHandler, Router } from '@molecule/api-resource';",
        'export interface CreateArticleInput { title: string; body: string; tagList?: string[]; }',
        'export interface UpdateArticleInput { title?: string; body?: string; }',
        'export interface ListArticlesOptions { q?: string; tag?: string; status?: string; }',
        'export interface Article { id: string; slug: string; title: string; }',
        'export declare function mountHandlers(req: MoleculeRequest, res: MoleculeResponse, next: NextFunction, h: RequestHandler): Router;',
        'export declare function createArticle(authorId: string, input: CreateArticleInput): Promise<Article>;',
        'export declare function updateArticle(slug: string, input: UpdateArticleInput): Promise<Article>;',
        'export declare function listArticles(options?: ListArticlesOptions): Promise<Article[]>;',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      {
        name: '@molecule/api-resource-article',
        symbols: ['mountHandlers', 'createArticle', 'updateArticle', 'listArticles'],
      },
      { fromDir: ws },
    )

    // Tight budget fits all 4 requested symbols + all domain input/output types, NOT huge plumbing interfaces.
    const rendered = renderPackageContract(contract, { maxChars: 1_200 })
    expect(rendered.length).toBeLessThanOrEqual(1_200)
    expect(rendered).toContain('function createArticle(')
    expect(rendered).toContain('function updateArticle(')
    expect(rendered).toContain('function listArticles(')
    expect(rendered).toContain('interface CreateArticleInput')
    expect(rendered).toContain('interface UpdateArticleInput')
    expect(rendered).toContain('interface ListArticlesOptions')
    expect(rendered).not.toContain('interface MoleculeRequest {')
    expect(rendered).not.toContain('interface MoleculeResponse {')
    expect(rendered).not.toContain('interface Router {')
    expect(rendered).not.toContain('\u2014')
  })

  it('includes compact HTTP Routes and Query Parameters summary for @molecule/api-resource-* packages', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/api-resource-article', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-article',
        version: '1.12.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/api-resource-article',
        '',
        '## HTTP Routes',
        '',
        '| Method | Path | Description |',
        '| --- | --- | --- |',
        '| GET | /articles | List published articles |',
        '| POST | /articles | Create an article |',
        '| GET | /articles/:slug | Read an article |',
        '| PUT | /articles/:slug | Update an article |',
        '| DELETE | /articles/:slug | Delete an article |',
        '',
        '## Query Parameters',
        '',
        '- `?q=` : Full-text search across title, description, body, and tags',
        '- `?tag=` : Filter by tag name',
        '- `?author=` : Filter by author ID or handle',
        '- `?status=` : Filter by published, draft, or all',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface ListArticlesOptions { q?: string; tag?: string; authorId?: string; status?: string; limit?: number; offset?: number; }',
        'export declare function listArticles(options?: ListArticlesOptions): Promise<unknown>;',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      { name: '@molecule/api-resource-article', symbols: ['listArticles'] },
      { fromDir: ws },
    )
    const rendered = renderPackageContract(contract)
    expect(rendered).toContain('HTTP routes:')
    expect(rendered).toContain('GET /articles')
    expect(rendered).toContain('POST /articles')
    expect(rendered).toContain('DELETE /articles/:slug')
    expect(rendered).toContain('Query params:')
    expect(rendered).toContain('?q=')
    expect(rendered).toContain('?tag=')
    expect(rendered).toContain('?author=')
    expect(rendered).toContain('?status=')
    expect(rendered).not.toContain('\u2014')

    // Also verify structured `routes` tuple extraction when README has no explicit HTTP Routes heading.
    installFixturePkg(ws, '@molecule/api-resource-journal', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-journal',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface JournalListQuery { q?: string; status?: string; limit?: number; }',
        'export declare const routes: readonly [',
        '  { readonly method: "get"; readonly path: "/journals"; readonly handler: "list"; },',
        '  { readonly method: "post"; readonly path: "/journals"; readonly handler: "create"; },',
        '  { readonly method: "delete"; readonly path: "/journals/:id"; readonly handler: "del"; },',
        '];',
        'export declare function listJournals(query?: JournalListQuery): Promise<unknown>;',
      ].join('\n'),
    })
    const tupleContract = resolvePackageContract(
      { name: '@molecule/api-resource-journal', symbols: ['listJournals'] },
      { fromDir: ws },
    )
    const tupleRendered = renderPackageContract(tupleContract)
    expect(tupleRendered).toContain(
      'HTTP routes: GET /journals, POST /journals, DELETE /journals/:id.',
    )
    expect(tupleRendered).toContain('Query params: ?q=, ?status=, ?limit=.')
    expect(tupleRendered).not.toContain('\u2014')

    // When the real monorepo `@molecule/api-resource-article` is installed, verify end-to-end
    // cross-subpath resolution (`createArticleRouter` from `./express`), 0-ref slot-0 safety,
    // plumbing deprioritization, and HTTP routes/query params summary!
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    if (
      fs.existsSync(join(workspaceRoot, 'node_modules/@molecule/api-resource-article/package.json'))
    ) {
      const realContract = resolvePackageContract(
        {
          name: '@molecule/api-resource-article',
          symbols: [
            'registerArticleResourceAccess',
            'createArticleRouter',
            'createArticle',
            'updateArticle',
            'listArticles',
          ],
        },
        { fromDir: workspaceRoot },
      )
      expect(realContract.symbols[0]?.directReferencedTypes).toEqual([])
      expect(realContract.symbols.find((s) => s.name === 'createArticleRouter')?.importPath).toBe(
        '@molecule/api-resource-article/express',
      )
      expect(realContract.diagnostics.some((d) => d.code === 'missing_symbol')).toBe(false)
      const realRendered = renderPackageContract(realContract, { maxChars: 4_500 })
      expect(realRendered).toContain("// import from '@molecule/api-resource-article/express'")
      expect(realRendered).toContain('interface CreateArticleInput')
      expect(realRendered).toContain('interface UpdateArticleInput')
      expect(realRendered).toContain('interface ListArticlesOptions')
      expect(realRendered).toContain('HTTP routes:')
      expect(realRendered).toContain('Query params:')
      expect(realRendered).toContain('?q=')
      expect(realRendered).not.toContain('\u2014')
    }
  })

  it('Wave 22: reserves budget for EVERY explicitly requested symbol before expanding depth-1 types across multi-symbol and mixed batch calls', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/api-resource-article', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-article',
        version: '1.14.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './express': { types: './dist/express.d.ts', import: './dist/express.js' },
        },
      }),
      'dist/index.d.ts': [
        'export interface ArticleRouterOptions {',
        ...Array.from({ length: 16 }, (_, i) => `  optionFlag${i}?: string;`),
        '}',
        'export interface Article {',
        '  id: string;',
        '  slug: string;',
        '  title: string;',
        '  body: string;',
        '  tagList: string[];',
        '}',
        'export interface TagCount { tag: string; count: number; }',
        'export declare const createArticleSchema: { parse(input: unknown): { title: string; body: string } };',
        'export declare const updateArticleSchema: { parse(input: unknown): { title?: string; body?: string } };',
        'export declare function allTags(): Promise<TagCount[]>;',
      ].join('\n'),
      'dist/express.d.ts': [
        "import type { ArticleRouterOptions } from './index.js';",
        'export declare function createArticleRouter(options?: ArticleRouterOptions): unknown;',
      ].join('\n'),
    })
    installFixturePkg(ws, '@molecule/api-resource-comment', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-comment',
        version: '1.8.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './express': { types: './dist/express.d.ts', import: './dist/express.js' },
        },
      }),
      'dist/index.d.ts': [
        'export interface CommentRouterOptions {',
        ...Array.from({ length: 14 }, (_, i) => `  commentOpt${i}?: boolean;`),
        '}',
        'export interface Comment { id: string; resourceType: string; resourceId: string; body: string; }',
        'export declare function getCommentsByResource(resourceType: string, resourceId: string): Promise<Comment[]>;',
      ].join('\n'),
      'dist/express.d.ts': [
        "import type { CommentRouterOptions } from './index.js';",
        'export declare function createCommentRouter(options?: CommentRouterOptions): unknown;',
      ].join('\n'),
    })

    const articleContract = resolvePackageContract(
      {
        name: '@molecule/api-resource-article',
        symbols: [
          'createArticleRouter',
          'Article',
          'createArticleSchema',
          'updateArticleSchema',
          'allTags',
        ],
      },
      { fromDir: ws },
    )
    const commentContract = resolvePackageContract(
      {
        name: '@molecule/api-resource-comment',
        symbols: ['createCommentRouter', 'getCommentsByResource'],
      },
      { fromDir: ws },
    )

    // Tight budget (1,450 chars) where expanding ArticleRouterOptions + CommentRouterOptions first
    // would starve trailing requested exports (`updateArticleSchema`, `allTags`, `createCommentRouter`).
    const rendered = renderPackageContractsBatch([articleContract, commentContract], {
      maxChars: 1_450,
    })
    expect(rendered.length).toBeLessThanOrEqual(1_450)
    expect(rendered).not.toContain('\u2014')
    expect(rendered).toContain('function createArticleRouter(options?: ArticleRouterOptions)')
    expect(rendered).toContain('interface Article')
    expect(rendered).toContain('const createArticleSchema:')
    expect(rendered).toContain('const updateArticleSchema:')
    expect(rendered).toContain('function allTags(): Promise<TagCount[]>;')
    expect(rendered).toContain('function createCommentRouter(options?: CommentRouterOptions)')
    expect(rendered).toContain('function getCommentsByResource(')
  })

  it('Wave 22: preserves behavioral JSDoc on discriminated union and optional boolean option properties while keeping contracts valid TypeScript', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/app-margin-notes-html', {
      'package.json': JSON.stringify({
        name: '@molecule/app-margin-notes-html',
        version: '1.7.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface MarginNoteKind {',
        '  /** Stable id, referenced from notes. */',
        '  id: string;',
        '  /** The visible switch label. */',
        '  label: string;',
        '  /** Whether this kind shows before the reader touches its switch. Default `true`. */',
        '  defaultOn?: boolean;',
        '  /**',
        "   * How this kind reaches the phone panel. `'follow'` (default): the panel",
        "   * shows it for the section being read, following the reader. `'tap'`: for",
        '   * notes about one paragraph rather than the section — while its switch is',
        '   * OFF, only a tap on a block it belongs to shows it (gone on the second tap);',
        "   * while its switch is ON it follows the reader like `'follow'`.",
        '   */',
        "  panel?: 'follow' | 'tap';",
        '}',
        'export interface RenderMarginNotesOptions {',
        '  kinds?: MarginNoteKind[];',
        '  /**',
        "   * Vertical alignment strategy (`'row'` or `'first-target'`).",
        "   * - `'row'` (default): aligns each row's sticky stack to its opening block.",
        "   * - `'first-target'`: aligns each visible note beside its first target element.",
        '   */',
        "  align?: 'row' | 'first-target';",
        '}',
        'export declare function renderMarginNotes(options: RenderMarginNotesOptions): { html: string };',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      {
        name: '@molecule/app-margin-notes-html',
        symbols: ['renderMarginNotes', 'MarginNoteKind'],
      },
      { fromDir: ws },
    )
    const rendered = renderPackageContract(contract, { maxChars: 3_500 })
    expect(rendered).not.toContain('\u2014')
    // Discriminated union property `panel?: 'follow' | 'tap'` preserves BOTH variant behaviors!
    expect(rendered).toContain("panel?: 'follow' | 'tap'; //")
    expect(rendered).toContain("'follow' (default)")
    expect(rendered).toContain("'tap'")
    expect(rendered).toContain('second tap')
    // Discriminated union property `align?: 'row' | 'first-target'` preserves variant behaviors!
    expect(rendered).toContain("align?: 'row' | 'first-target'; //")
    expect(rendered).toContain("'first-target'")
    // Optional boolean option `defaultOn?: boolean` preserves default true!
    expect(rendered).toContain('defaultOn?: boolean; //')
    expect(rendered).toContain('Default true')
    // Plain fields `id` and `label` stay compact without comment noise.
    expect(rendered).toMatch(/^\s+id: string;$/m)
    expect(rendered).toMatch(/^\s+label: string;$/m)

    // Comments MUST remain 100% valid TypeScript that compiles cleanly and still catches type errors.
    const okErrors = compileAgainstContractOnly(
      rendered,
      [
        "import { renderMarginNotes } from '@molecule/app-margin-notes-html';",
        "renderMarginNotes({ align: 'first-target', kinds: [{ id: 'p', label: 'Prompts', defaultOn: false, panel: 'tap' }] });",
      ].join('\n'),
    )
    expect(okErrors).toEqual([])
    const badErrors = compileAgainstContractOnly(
      rendered,
      [
        "import { renderMarginNotes } from '@molecule/app-margin-notes-html';",
        "renderMarginNotes({ kinds: [{ id: 'p', label: 'Prompts', panel: 'invalid' }] });",
      ].join('\n'),
    )
    expect(badErrors.length).toBeGreaterThan(0)
  })

  it('Wave 22: preserves 4-5 concise runtime/interaction bullets within ~860-char notes budget instead of clipping at 2 bullets', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/app-reader-notes', {
      'package.json': JSON.stringify({
        name: '@molecule/app-reader-notes',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/app-reader-notes',
        '',
        '### Runtime contract',
        '',
        '- IntersectionObserver watches section anchors and selects the topmost visible section below --mn-sticky-top.',
        '- ResizeObserver measures the mobile bottom bar and updates --mn-bar-space clearance so trailing prose is never covered.',
        '- Tapping a block pins tap-kind notes while the switch is off; second tap or Escape dismisses the panel cleanly.',
        '- Moves single canonical note nodes into the phone panel and restores exact gutter order on resize to desktop.',
        '- Without JS, default-on notes stay visible inline beneath their section with zero duplicate text.',
      ].join('\n'),
      'dist/index.d.ts': 'export declare function attachReaderNotes(): void;\n',
    })

    const contract = resolvePackageContract(
      { name: '@molecule/app-reader-notes', symbols: ['attachReaderNotes'] },
      { fromDir: ws },
    )
    expect(contract.behaviorNotes).toBeDefined()
    const notes = contract.behaviorNotes ?? []
    expect(notes.length).toBeGreaterThanOrEqual(4)
    expect(notes.join('\n').length).toBeLessThanOrEqual(880)
    const joined = notes.join('\n')
    expect(joined).toContain('IntersectionObserver')
    expect(joined).toContain('ResizeObserver')
    expect(joined).toContain('Escape')
    expect(joined).toContain('canonical')
    expect(joined).not.toContain('\u2014')
  })

  it('Wave 22: deduplicates repeated referenced shapes and repeated continuation footers across batch entries', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/shared-page', {
      'package.json': JSON.stringify({
        name: '@acme/shared-page',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface PaginatedResult<T> {',
        '  data: T[];',
        '  total: number;',
        '  limit: number;',
        '  offset: number;',
        '}',
      ].join('\n'),
    })
    installFixturePkg(ws, '@acme/articles', {
      'package.json': JSON.stringify({
        name: '@acme/articles',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { PaginatedResult } from '@acme/shared-page';",
        'export interface Article { id: string; title: string; }',
        'export declare function listArticles(): Promise<PaginatedResult<Article>>;',
        'export declare function extraArticleHelper(): void;',
      ].join('\n'),
    })
    installFixturePkg(ws, '@acme/comments', {
      'package.json': JSON.stringify({
        name: '@acme/comments',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { PaginatedResult } from '@acme/shared-page';",
        'export interface Comment { id: string; body: string; }',
        'export declare function listComments(): Promise<PaginatedResult<Comment>>;',
        'export declare function extraCommentHelper(): void;',
      ].join('\n'),
    })

    const c1 = resolvePackageContract(
      {
        name: '@acme/articles',
        symbols: ['listArticles'],
        example: { sourcePackage: '@acme/articles', code: 'await listArticles()' },
      },
      { fromDir: ws },
    )
    const c2 = resolvePackageContract(
      {
        name: '@acme/comments',
        symbols: ['listComments'],
        example: { sourcePackage: '@acme/comments', code: 'await listComments()' },
      },
      { fromDir: ws },
    )

    const rendered = renderPackageContractsBatch([c1, c2], { maxChars: 2_200 })
    // `interface PaginatedResult<T>` appears ONLY ONCE across the whole batch; second package references it via `import type`.
    expect(rendered.match(/interface PaginatedResult<T>/g)).toHaveLength(1)
    expect(rendered).toContain('import type { PaginatedResult } from "@acme/articles"')
    // Continuation footer appears AT MOST ONCE across the entire batch!
    expect(rendered.match(/Inspect more symbols via/g) ?? []).toHaveLength(1)
    // Both packages still compile cleanly against ONLY the deduplicated rendered contract.
    const compileErrors = compileAgainstContractOnly(
      rendered,
      [
        "import { listArticles } from '@acme/articles';",
        "import { listComments } from '@acme/comments';",
        'export async function check(): Promise<number> {',
        '  const a = await listArticles();',
        '  const c = await listComments();',
        '  return a.total + c.total;',
        '}',
      ].join('\n'),
    )
    expect(compileErrors).toEqual([])
  })
})
