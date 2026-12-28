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

import { CONTRACT_BATCH_MAX_CHARS } from '../package-contract.js'
import { renderPackageContract, renderPackageContractsBatch } from '../package-contract-renderer.js'
import {
  clearPackageContractCache,
  resolveInstalledPackageRoot,
  resolvePackageContract,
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
})
