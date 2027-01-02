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

import {
  clampDocMaxChars,
  clampExplicitDocMaxChars,
  CONTRACT_BATCH_HARD_MAX_CHARS,
  CONTRACT_BATCH_MAX_CHARS,
  CONTRACT_EXPLICIT_BATCH_DEFAULT_MAX_CHARS,
  CONTRACT_PROSPECTIVE_BATCH_MAX_CHARS,
  CONTRACT_SINGLE_HARD_MAX_CHARS,
  CONTRACT_SINGLE_MAX_CHARS,
  CONTRACT_TARGETED_BATCH_DEFAULT_MAX_CHARS,
  CONTRACT_TARGETED_BATCH_HARD_MAX_CHARS,
  DOC_ALLOWANCE_TYPES_VIEW,
  DOC_BATCH_HARD_MAX_CHARS,
  DOC_MAX_CHARS_HARD_CAP,
  DOC_SERIALIZED_TYPES_SINGLE_BYTES,
  DOC_TRANSPORT_MAX_CHARS,
  DOC_TRANSPORT_SERIALIZED_BYTES,
  findClosestSymbols,
  normalizePackageDocRequests,
  type PackageContract,
  PackageContractDeliveryTracker,
  rankMissingSymbolCandidates,
  resolveDocBatchBudgets,
  resolveReadPackageDocRawInputs,
} from '../package-contract.js'
import {
  renderJointDocBatch,
  renderPackageContract,
  renderPackageContractsBatch,
  renderPackageContractsBatchDetailed,
} from '../package-contract-renderer.js'
import {
  clearPackageContractCache,
  indexCommentFreeDeclarations,
  resolveInstalledPackageRoot,
  resolveMissingSymbolOwners,
  resolvePackageContract,
  resolvePackageContractAsync,
  resolvePackageTypesView,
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
  const externalOwnerDecls = new Map<string, string[]>()
  for (const section of sections) {
    const importMatch = section.match(/Import: `from '([^']+)'`/)
    const fenceMatch = section.match(/```ts\n([\s\S]*?)\n```/)
    if (!importMatch?.[1] || !fenceMatch?.[1]) continue
    const importPath = importMatch[1]
    const rawLines = fenceMatch[1].split('\n')
    const bodyLines = rawLines.map((line) =>
      /^(?:function|const|class|interface|type|enum)\s+/.test(line) ? `export ${line}` : line,
    )
    // Also register declarations annotated with `// from <ownerPkg>` under their real owner module
    // so `import type { X } from "<ownerPkg>"; // shared above` compiles strictly against the owner.
    let activeOwner: string | null = null
    let collecting: string[] = []
    let braceDepth = 0
    const flushOwnerDecl = (): void => {
      if (activeOwner && collecting.length > 0) {
        const list = externalOwnerDecls.get(activeOwner) ?? []
        const block = collecting
          .map((l, idx) =>
            idx === 0 && /^(?:function|const|class|interface|type|enum)\s+/.test(l)
              ? `export ${l}`
              : l,
          )
          .join('\n')
        if (!list.includes(block)) list.push(block)
        externalOwnerDecls.set(activeOwner, list)
      }
      activeOwner = null
      collecting = []
      braceDepth = 0
    }
    for (const line of rawLines) {
      const fromMatch = /^\/\/\s*from\s+(\S+)\s*$/.exec(line)
      if (fromMatch?.[1]) {
        flushOwnerDecl()
        activeOwner = fromMatch[1]
        continue
      }
      if (activeOwner) {
        if (collecting.length > 0 && braceDepth <= 0 && !/^\s/.test(line)) {
          flushOwnerDecl()
          continue
        }
        if (line.trim() === '' || line.startsWith('//')) {
          if (collecting.length > 0 && braceDepth <= 0) flushOwnerDecl()
          continue
        }
        collecting.push(line)
        for (const ch of line) {
          if (ch === '{') braceDepth++
          else if (ch === '}') braceDepth--
        }
        if (braceDepth <= 0 && (line.trimEnd().endsWith(';') || line.trimEnd().endsWith('}'))) {
          flushOwnerDecl()
        }
      }
    }
    flushOwnerDecl()
    moduleBlocks.push(`declare module ${JSON.stringify(importPath)} {\n${bodyLines.join('\n')}\n}`)
  }
  for (const [ownerPkg, decls] of externalOwnerDecls) {
    moduleBlocks.push(`declare module ${JSON.stringify(ownerPkg)} {\n${decls.join('\n')}\n}`)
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

    // 3. Cycles terminate cleanly, unresolved types are disclosed, and large >24-member interfaces are preserved losslessly.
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
    expect(hugeRef.omittedMemberCount).toBeUndefined()
    expect(hugeRef.declaration).toContain('requiredEndpoint: string;')
    expect(hugeRef.declaration).toContain('optField33?: string;')
    const rendered = renderPackageContract(rootContract)
    expect(rendered).toContain('optField33?: string;')
    expect(rendered).not.toContain('omitted members on HugeConfig')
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
        maxChars: CONTRACT_TARGETED_BATCH_DEFAULT_MAX_CHARS,
      })
      expect(rendered.length).toBeLessThanOrEqual(CONTRACT_TARGETED_BATCH_DEFAULT_MAX_CHARS)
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
    // Declarations stay comment-free (W38-02) while consequential option behaviors are preserved once in Runtime behavior.
    expect(rendered).toContain("panel?: 'follow' | 'tap';")
    expect(rendered).not.toContain("panel?: 'follow' | 'tap'; //")
    expect(rendered).toContain('Runtime behavior:')
    expect(rendered).toContain('MarginNoteKind.panel:')
    expect(rendered).toContain("'follow' (default)")
    expect(rendered).toContain("'tap'")
    expect(rendered).toContain('second tap')
    // Discriminated union property `align?: 'row' | 'first-target'` preserves variant behaviors!
    expect(rendered).toContain("align?: 'row' | 'first-target';")
    expect(rendered).toContain('RenderMarginNotesOptions.align:')
    expect(rendered).toContain("'first-target'")
    // Optional boolean option `defaultOn?: boolean` preserves default true!
    expect(rendered).toContain('defaultOn?: boolean;')
    expect(rendered).toContain('MarginNoteKind.defaultOn:')
    expect(rendered).toContain('Default true')
    // Plain fields `id` and `label` stay compact without comment noise or behavior prose.
    expect(rendered).toMatch(/^\s+id: string;$/m)
    expect(rendered).toMatch(/^\s+label: string;$/m)
    expect(rendered).not.toContain('MarginNoteKind.id:')
    expect(rendered).not.toContain('MarginNoteKind.label:')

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
    // `interface PaginatedResult<T>` appears ONLY ONCE across the whole batch; second package references it via `import type` from the real owner.
    expect(rendered.match(/interface PaginatedResult<T>/g)).toHaveLength(1)
    expect(rendered).toContain('import type { PaginatedResult } from "@acme/shared-page"')
    // Wave 29d: unsolicited continuation footers are omitted when zero requested symbols/types were cut!
    expect(rendered.match(/Inspect more symbols via/g) ?? []).toHaveLength(0)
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

  it('Wave 23: renders Button, Input, and Textarea in ONE compact projection <= 2,000 chars with callbacks retained and declaration-origin DOM filtering', () => {
    const ws = makeWorkspace()
    // Fixture proving declaration-origin filtering: a component that owns `role` and `title`
    // directly on its own interface retains them, while props inherited from React HTMLAttributes collapse.
    installFixturePkg(ws, '@acme/owned-dom-ui', {
      'package.json': JSON.stringify({
        name: '@acme/owned-dom-ui',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type * as React from 'react';",
        'export interface StatusBannerProps extends React.HTMLAttributes<HTMLDivElement> {',
        '  /** Banner heading text. */',
        '  title: string;',
        '  /** Explicit ARIA landmark owned by this banner. */',
        "  role: 'status' | 'alert';",
        '  onDismiss?: () => void;',
        '}',
        'export declare const StatusBanner: React.ForwardRefExoticComponent<StatusBannerProps & React.RefAttributes<HTMLDivElement>>;',
      ].join('\n'),
    })

    const ownedContract = resolvePackageContract(
      { name: '@acme/owned-dom-ui', symbols: ['StatusBanner'] },
      { fromDir: ws },
    )
    const ownedRendered = renderPackageContract(ownedContract, { maxChars: 2_000 })
    expect(ownedRendered).toContain('title: string;')
    expect(ownedRendered).toContain('role: "status" | "alert";')
    expect(ownedRendered).toContain('onDismiss?: (() => void);')
    expect(ownedRendered).toContain('inherited HTML/ARIA props')
    expect(ownedRendered).not.toContain('tabIndex?:')
    expect(ownedRendered).not.toContain('\u2014')

    // Real installed `@molecule/app-ui-react`: Button + Input + Textarea together <= 2,000 chars,
    // no double-rendering, useful callbacks retained, and explicit `members` recovers DOM/ARIA props.
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    if (fs.existsSync(join(workspaceRoot, 'node_modules/@molecule/app-ui-react/package.json'))) {
      const uiContract = resolvePackageContract(
        {
          name: '@molecule/app-ui-react',
          symbols: ['Button', 'Input', 'Textarea'],
          wiring: {
            implements: '@molecule/app-ui',
            kind: 'framework_binding',
            snippet:
              'Framework binding for @molecule/app-ui: import directly; initialize setClassMap(...) via a styling bond.',
          },
        },
        { fromDir: workspaceRoot },
      )
      const rendered = renderPackageContract(uiContract, { maxChars: 4_200 })
      expect(rendered.length).toBeLessThanOrEqual(4_200)
      expect(rendered).not.toContain('\u2014')
      expect(rendered).not.toContain('import { provider }')
      expect(rendered).toContain('const Button: ForwardRefExoticComponent<')
      expect(rendered).toContain('const Input: ForwardRefExoticComponent<')
      expect(rendered).toContain('const Textarea: ForwardRefExoticComponent<')
      expect(rendered).toContain('// Resolved props for Button:')
      expect(rendered).toContain('// Resolved props for Input:')
      expect(rendered).toContain('// Resolved props for Textarea:')
      expect(rendered).toContain('onClick?:')
      expect(rendered).toContain('onChange?:')
      expect(rendered).toContain('onValueChange?:')
      expect(rendered).toContain('inherited HTML/ARIA props')
      expect(rendered).not.toContain("'aria-labelledby'")

      // Omitting maxChars renders the full lossless transitive Molecule contract within transport limits.
      const losslessRendered = renderPackageContract(uiContract)
      expect(losslessRendered.length).toBeLessThanOrEqual(DOC_TRANSPORT_MAX_CHARS)
      expect(losslessRendered).toContain('ButtonProps')
      expect(losslessRendered).toContain('InputProps')
      expect(losslessRendered).toContain('TextareaProps')

      // Explicit `members` still recovers collapsed inherited HTML/ARIA props on demand.
      const ariaMember = resolvePackageContract(
        {
          name: '@molecule/app-ui-react',
          symbols: ['Button'],
          members: ['aria-label', 'tabIndex'],
        },
        { fromDir: workspaceRoot },
      )
      const ariaRendered = renderPackageContract(ariaMember, { maxChars: 2_000 })
      expect(ariaRendered).toContain('aria-label?: string')
      expect(ariaRendered).toContain('tabIndex?: number')
    }
  })

  it('Wave 23: renders selectedMembers independently when parent declaration is oversized (UIClassMap.searchFieldClear at 2,000 chars)', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/huge-classmap', {
      'package.json': JSON.stringify({
        name: '@acme/huge-classmap',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface BigClassMap {',
        ...Array.from(
          { length: 260 },
          (_, i) => `  tokenSlot_${i}(opts?: { size?: string }): string;`,
        ),
        '  /** SearchBox icon-only clear button. */',
        '  searchFieldClear: string;',
        '}',
      ].join('\n'),
    })

    const fixtureContract = resolvePackageContract(
      { name: '@acme/huge-classmap', symbols: ['BigClassMap'], members: ['searchFieldClear'] },
      { fromDir: ws },
    )
    expect(fixtureContract.symbols[0]?.declarations[0]?.length).toBeGreaterThan(10_000)
    const fixtureRendered = renderPackageContract(fixtureContract, { maxChars: 2_000 })
    expect(fixtureRendered.length).toBeLessThanOrEqual(2_000)
    expect(fixtureRendered).toContain('searchFieldClear: string')
    expect(fixtureRendered).toContain('SearchBox icon-only clear button.')
    expect(fixtureRendered).not.toContain('Omitted symbols (budget): BigClassMap')
    expect(fixtureRendered).not.toContain('\u2014')

    // Real installed `@molecule/app-ui` UIClassMap + members: ['searchFieldClear'] at maxChars: 2000.
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    if (fs.existsSync(join(workspaceRoot, 'node_modules/@molecule/app-ui/package.json'))) {
      const realCm = resolvePackageContract(
        { name: '@molecule/app-ui', symbols: ['UIClassMap'], members: ['searchFieldClear'] },
        { fromDir: workspaceRoot },
      )
      const realRendered = renderPackageContract(realCm, { maxChars: 2_000 })
      expect(realRendered.length).toBeLessThanOrEqual(2_000)
      expect(realRendered).toContain('searchFieldClear: string')
      expect(realRendered).not.toContain('Omitted symbols (budget): UIClassMap')
      expect(realRendered).not.toContain('\u2014')
    }
  })

  it('Wave 23: bounds transitive type expansion on optional callback/hook graphs while keeping required inputs, discriminated results, optional-only APIs, and missing symbols accurate', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/accounts', {
      'package.json': JSON.stringify({
        name: '@acme/accounts',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface HookCtxA { a: string; }',
        'export interface HookCtxB { b: string; }',
        'export interface HookCtxC { c: string; }',
        'export interface AccountResourceHooks {',
        '  onBeforeCreate?: (ctx: HookCtxA) => Promise<void>;',
        '  onAfterCreate?: (ctx: HookCtxB) => Promise<void>;',
        '  onBeforeDelete?: (ctx: HookCtxC) => Promise<void>;',
        '}',
        'export interface HandlerResource {',
        '  name: string;',
        '  hooks?: AccountResourceHooks;',
        '}',
        'export interface CreateAccountInput { email: string; password: string; }',
        'export interface SessionContext { requestId: string; }',
        "export type AccountFailureReason = 'email-taken' | 'password-too-short';",
        'export type AccountResult = { ok: true; token: string } | { ok: false; reason: AccountFailureReason; message: string };',
        'export declare function createAccount(input: CreateAccountInput, context: SessionContext, resource?: HandlerResource): Promise<AccountResult>;',
        'export declare function signIn(email: string, password: string): Promise<AccountResult>;',
        'export interface RouterOptions { rateLimit?: boolean; prefix?: string; }',
        'export declare function createRouter(options?: RouterOptions): { mount(): void };',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      { name: '@acme/accounts', symbols: ['createAccount', 'signUp', 'AccountSignUpInput'] },
      { fromDir: ws },
    )
    const refNames = contract.referencedTypes.map((r) => r.name)
    expect(refNames).toContain('CreateAccountInput')
    expect(refNames).toContain('SessionContext')
    expect(refNames).toContain('AccountResult')
    expect(refNames).toContain('AccountFailureReason')
    expect(refNames).toContain('HandlerResource')
    // Optional parameter's nested hook graph MUST NOT auto-expand!
    expect(refNames).not.toContain('AccountResourceHooks')
    expect(refNames).not.toContain('HookCtxA')
    expect(refNames).not.toContain('HookCtxB')

    const rendered = renderPackageContract(contract, { maxChars: 2_000 })
    expect(rendered.length).toBeLessThanOrEqual(2_000)
    expect(rendered).toContain('interface CreateAccountInput')
    expect(rendered).toContain('type AccountResult')
    expect(rendered).toContain('type AccountFailureReason')
    expect(rendered).toContain('Missing exports: "signUp", "AccountSignUpInput"')
    expect(rendered).toContain('closest:')
    expect(rendered).not.toContain('interface AccountResourceHooks')

    // Optional-only API control: `createRouter(options?: RouterOptions)` still expands `RouterOptions`!
    const optOnly = resolvePackageContract(
      { name: '@acme/accounts', symbols: ['createRouter'] },
      { fromDir: ws },
    )
    expect(optOnly.referencedTypes.map((r) => r.name)).toContain('RouterOptions')

    // Real `@molecule/api-resource-user`: createAccount + 2 missing names fits cleanly <= 2,000 chars!
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    if (
      fs.existsSync(join(workspaceRoot, 'node_modules/@molecule/api-resource-user/package.json'))
    ) {
      const realUser = resolvePackageContract(
        {
          name: '@molecule/api-resource-user',
          symbols: ['createAccount', 'signUp', 'AccountSignUpInput'],
        },
        { fromDir: workspaceRoot },
      )
      const realRefNames = realUser.referencedTypes.map((r) => r.name)
      expect(realRefNames).not.toContain('UserResourceHooks')
      expect(realRefNames).not.toContain('ForgotPasswordRequest')
      const realRendered = renderPackageContract(realUser, { maxChars: 2_000 })
      expect(realRendered.length).toBeLessThanOrEqual(2_000)
      expect(realRendered).toContain('interface CreateAccountInput')
      expect(realRendered).toContain('interface AccountFailure')
      expect(realRendered).toContain('type AccountFailureReason')
      expect(realRendered).toContain('Missing exports: "signUp", "AccountSignUpInput"')
      expect(realRendered).toContain('closest:')
      expect(realRendered).not.toContain('interface UserResourceHooks')
      expect(realRendered).not.toContain('\u2014')
    }
  })

  it('Wave 23: never scrapes HTTP verbs or prose words (?POST=, ?GET=, ?PUT=, ?PATCH=, ?DELETE=, ?Optional=) as query params on api-resource-* packages', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/api-resource-notes', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-notes',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/api-resource-notes',
        '',
        '## HTTP Routes & Query Parameters',
        '',
        '- `POST /notes` (auth): create a note.',
        '- `GET /notes` (public): query params `?q=`, `?limit=`, `?offset=`, `?order=asc|desc`.',
        '- `PATCH /notes/:id` (auth): update a note.',
        '- `PUT /notes/:id` (auth): replace a note.',
        '- `DELETE /notes/:id` (auth): delete a note.',
        '- Optional features return 503 when disabled.',
      ].join('\n'),
      'dist/index.d.ts': 'export declare function listNotes(): Promise<unknown>;\n',
    })

    const notesContract = resolvePackageContract(
      { name: '@molecule/api-resource-notes', symbols: ['listNotes'] },
      { fromDir: ws },
    )
    const notesBehavior = (notesContract.behaviorNotes ?? []).join('\n')
    expect(notesBehavior).toContain('?q=')
    expect(notesBehavior).toContain('?limit=')
    expect(notesBehavior).toContain('?offset=')
    expect(notesBehavior).toContain('?order=')
    for (const bad of ['?POST=', '?GET=', '?PUT=', '?PATCH=', '?DELETE=', '?Optional=']) {
      expect(notesBehavior).not.toContain(bad)
    }

    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    for (const pkgName of ['@molecule/api-resource-article', '@molecule/api-resource-comment']) {
      if (!fs.existsSync(join(workspaceRoot, 'node_modules', pkgName, 'package.json'))) continue
      const c = resolvePackageContract({ name: pkgName }, { fromDir: workspaceRoot })
      const behavior = (c.behaviorNotes ?? []).join('\n')
      expect(behavior).toContain('Query params:')
      for (const bad of ['?POST=', '?GET=', '?PUT=', '?PATCH=', '?DELETE=', '?Optional=']) {
        expect(behavior, `${pkgName} must not invent ${bad}`).not.toContain(bad)
      }
    }
  })

  it('Wave 23: finds Quick Start / Usage headings past 4,500 chars, fixes mixed symbols+section normalization, and clamps oversized maxChars', () => {
    const ws = makeWorkspace()
    const longPreamble = `${'Long introductory architectural note explaining domain semantics.\n'.repeat(120)}\n`
    expect(longPreamble.length).toBeGreaterThan(7_500)
    installFixturePkg(ws, '@acme/long-readme-pkg', {
      'package.json': JSON.stringify({
        name: '@acme/long-readme-pkg',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @acme/long-readme-pkg',
        '',
        longPreamble,
        '```md',
        '## Quick Start',
        'import { aaaDecoy } from "@acme/long-readme-pkg"',
        '```',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { zzzPrimaryRender, type HelperType } from '@acme/long-readme-pkg'",
        "const html = zzzPrimaryRender({ text: 'hello' })",
        '```',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface HelperType { text: string; }',
        'export declare function aaaDecoy(): void;',
        'export declare function aaaFirstAlpha(): void;',
        'export declare function bbbSecondAlpha(): void;',
        'export declare function zzzPrimaryRender(input: HelperType): string;',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      { name: '@acme/long-readme-pkg', maxAutoSymbols: 2 },
      { fromDir: ws },
    )
    expect(contract.symbols[0]?.name).toBe('zzzPrimaryRender')

    // Mixed symbols + section/search normalization is order-independent and preserves BOTH selectors.
    const singleMixed = normalizePackageDocRequests(
      [{ name: '@acme/long-readme-pkg', symbols: ['zzzPrimaryRender'], section: 'Quick Start' }],
      { defaultScope: '@molecule' },
    )
    const pairAB = normalizePackageDocRequests(
      [
        { name: '@acme/long-readme-pkg', symbols: ['zzzPrimaryRender'] },
        { name: '@acme/long-readme-pkg', section: 'Quick Start' },
      ],
      { defaultScope: '@molecule' },
    )
    const pairBA = normalizePackageDocRequests(
      [
        { name: '@acme/long-readme-pkg', section: 'Quick Start' },
        { name: '@acme/long-readme-pkg', symbols: ['zzzPrimaryRender'] },
      ],
      { defaultScope: '@molecule' },
    )
    for (const res of [singleMixed, pairAB, pairBA]) {
      expect(res).toHaveLength(1)
      expect(res[0]!.includeContract).toBe(true)
      expect(res[0]!.symbols).toEqual(['zzzPrimaryRender'])
      expect(res[0]!.sections).toEqual(['Quick Start'])
      expect(res[0]!.autoSelectSymbols).toBe(false)
    }

    // Hard ceiling enforcement: passing maxChars: 33_000 on a large single contract still clamps <= 4,000.
    installFixturePkg(ws, '@acme/large-api', {
      'package.json': JSON.stringify({
        name: '@acme/large-api',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': Array.from(
        { length: 20 },
        (_, i) =>
          `export interface LargePayload_${i} { ${Array.from({ length: 12 }, (_, j) => `field_${i}_${j}: string;`).join(' ')} }\nexport declare function action_${i}(p: LargePayload_${i}): Promise<LargePayload_${i}>;`,
      ).join('\n'),
    })
    const largeContract = resolvePackageContract(
      {
        name: '@acme/large-api',
        symbols: Array.from({ length: 16 }, (_, i) => `action_${i}`),
      },
      { fromDir: ws },
    )
    const clamped = renderPackageContract(largeContract, { maxChars: 33_000 })
    expect(clamped.length).toBeLessThanOrEqual(CONTRACT_SINGLE_HARD_MAX_CHARS)
  })

  it('H11: resolves requested members across discriminated union arms and call overloads without losing literals or arm-only properties', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/union-api', {
      'package.json': JSON.stringify({
        name: '@acme/union-api',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export type FailureCode = "invalid" | "taken";',
        'export interface SuccessArm { ok: true; user: { id: string }; token: string; }',
        'export interface FailureArm { ok: false; /** Cause for switching. */ reason: FailureCode; statusCode: number; }',
        'export type ActionResult = SuccessArm | FailureArm;',
        'export declare function performAction(id: string): Promise<ActionResult>;',
        'export declare function overloadedOp(mode: "a"): { alpha: string };',
        'export declare function overloadedOp(mode: "b"): { beta: number };',
      ].join('\n'),
    })

    const fnContract = resolvePackageContract(
      { name: '@acme/union-api', symbols: ['performAction'], members: ['ok', 'user', 'reason'] },
      { fromDir: ws },
    )
    expect(fnContract.symbols[0]?.missingMembers).toBeUndefined()
    const okMem = fnContract.symbols[0]?.selectedMembers?.find((m) => m.name === 'ok')
    const userMem = fnContract.symbols[0]?.selectedMembers?.find((m) => m.name === 'user')
    const reasonMem = fnContract.symbols[0]?.selectedMembers?.find((m) => m.name === 'reason')
    expect(okMem?.type).toBe('true | false')
    expect(okMem?.doc).toContain('discriminant')
    expect(okMem?.doc).toContain('SuccessArm')
    expect(okMem?.doc).toContain('FailureArm')
    expect(userMem?.doc).toContain('SuccessArm (ok: true)')
    expect(reasonMem?.type).toBe('FailureCode')
    expect(reasonMem?.doc).toContain('FailureArm (ok: false)')
    expect(fnContract.referencedTypes.map((t) => t.name)).toContain('FailureCode')

    // Multi-overload return traversal finds members from BOTH overloads.
    const overloadContract = resolvePackageContract(
      { name: '@acme/union-api', symbols: ['overloadedOp'], members: ['alpha', 'beta'] },
      { fromDir: ws },
    )
    expect(overloadContract.symbols[0]?.missingMembers).toBeUndefined()
    expect(overloadContract.symbols[0]?.selectedMembers?.map((m) => m.name)).toEqual([
      'alpha',
      'beta',
    ])

    // Real workspace check on `@molecule/api-resource-user` `createAccount` with `['ok', 'user', 'reason']`.
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    if (
      fs.existsSync(
        join(workspaceRoot, 'node_modules', '@molecule/api-resource-user', 'package.json'),
      )
    ) {
      const acct = resolvePackageContract(
        {
          name: '@molecule/api-resource-user',
          symbols: ['createAccount'],
          members: ['ok', 'user', 'reason'],
        },
        { fromDir: workspaceRoot },
      )
      expect(acct.symbols[0]?.missingMembers).toBeUndefined()
      expect(acct.symbols[0]?.selectedMembers?.map((m) => m.name)).toEqual(['ok', 'user', 'reason'])
      expect(acct.symbols[0]?.selectedMembers?.[0]?.type).toBe('true | false')
      expect(acct.symbols[0]?.selectedMembers?.[0]?.doc).toContain('AccountSession')
      expect(acct.symbols[0]?.selectedMembers?.[0]?.doc).toContain('AccountFailure')
      expect(acct.symbols[0]?.selectedMembers?.[1]?.doc).toContain('AccountSession (ok: true)')
      expect(acct.symbols[0]?.selectedMembers?.[2]?.doc).toContain('AccountFailure (ok: false)')
    }
  })

  it('H11: allocates requested members FIRST at 500 chars with omitted-member continuation, and never mislabels own props as inherited HTML/ARIA props', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/custom-ui', {
      'package.json': JSON.stringify({
        name: '@acme/custom-ui',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface CustomWidgetProps {',
        '  onChange?: (val: string) => void;',
        ...Array.from({ length: 16 }, (_, i) => `  customProp${i}?: string;`),
        '}',
        "export declare const CustomWidget: import('react').FC<CustomWidgetProps>;",
      ].join('\n'),
    })

    // Package with ONLY package-owned props preserves all own props losslessly and NEVER mislabels them as inherited HTML/ARIA props.
    const ownOnly = resolvePackageContract(
      { name: '@acme/custom-ui', symbols: ['CustomWidget'] },
      { fromDir: ws },
    )
    expect(ownOnly.symbols[0]?.expanded?.omittedOwnMembers).toBeUndefined()
    expect(ownOnly.symbols[0]?.expanded?.omittedInheritedDomCount).toBeUndefined()
    expect(ownOnly.symbols[0]?.expanded?.declaration).toContain(
      'onChange?: ((val: string) => void);',
    )
    expect(ownOnly.symbols[0]?.expanded?.declaration).toContain('customProp15?: string;')
    expect(ownOnly.symbols[0]?.expanded?.declaration).not.toContain('inherited HTML/ARIA props')

    // Tight 500-char request with 15 explicit members delivers member-first subset + explicit omitted-members continuation strictly <= 500 chars.
    const allReqMembers = Array.from({ length: 15 }, (_, i) => `customProp${i}`)
    const mem15 = resolvePackageContract(
      { name: '@acme/custom-ui', symbols: ['CustomWidget'], members: allReqMembers },
      { fromDir: ws },
    )
    const rendered500 = renderPackageContract(mem15, { maxChars: 500 })
    expect(rendered500.length).toBeLessThanOrEqual(500)
    expect(rendered500).toContain('// Selected members on CustomWidget')
    expect(rendered500).toContain('customProp0?: string')
    expect(rendered500).toContain('// Omitted members (budget):')
    expect(rendered500).toContain('request members: [')
    expect(rendered500).not.toContain('\u2014')

    // Real workspace check: `@molecule/app-ui-react` Button/Input/Textarea preserves all own props losslessly
    // while keeping inherited DOM props separate, and 500-char Button with 9 requested members renders member-first <= 500 chars.
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    if (
      fs.existsSync(join(workspaceRoot, 'node_modules', '@molecule/app-ui-react', 'package.json'))
    ) {
      const ui3 = resolvePackageContract(
        { name: '@molecule/app-ui-react', symbols: ['Button', 'Input', 'Textarea'] },
        { fromDir: workspaceRoot },
      )
      const inputSym = ui3.symbols.find((s) => s.name === 'Input')
      expect(inputSym?.expanded?.omittedOwnMembers).toBeUndefined()
      expect(inputSym?.expanded?.declaration).toContain('clearable')
      expect(inputSym?.expanded?.omittedInheritedDomCount).toBeGreaterThan(0)
      expect(inputSym?.expanded?.declaration).toContain('inherited HTML/ARIA props')

      const renderedUi3 = renderPackageContract(ui3, { maxChars: 2_000 })
      expect(renderedUi3.length).toBeLessThanOrEqual(2_000)

      const btn9 = resolvePackageContract(
        {
          name: '@molecule/app-ui-react',
          symbols: ['Button'],
          members: [
            'variant',
            'color',
            'size',
            'loading',
            'loadingText',
            'fullWidth',
            'disabled',
            'onClick',
            'children',
          ],
        },
        { fromDir: workspaceRoot },
      )
      const btn500 = renderPackageContract(btn9, { maxChars: 500 })
      expect(btn500.length).toBeLessThanOrEqual(500)
      expect(btn500).toContain('// Selected members on Button')
      expect(btn500).toContain('variant?: ButtonVariant')
    }
  })

  it('M3 & H10: clampDocMaxChars uses transport defaults when omitted while strictly honoring explicit max_chars up to 100,000, 500-char batches stay <= 500, and catalog provenance is labeled prospective', () => {
    // Omitted max_chars uses defaultMax (transport ceiling); explicit max_chars is honored cleanly within [500, hardMax].
    expect(
      clampDocMaxChars(undefined, CONTRACT_SINGLE_MAX_CHARS, CONTRACT_SINGLE_HARD_MAX_CHARS),
    ).toBe(CONTRACT_SINGLE_MAX_CHARS)
    expect(clampDocMaxChars(7_800, CONTRACT_SINGLE_MAX_CHARS, CONTRACT_SINGLE_HARD_MAX_CHARS)).toBe(
      7_800,
    )
    expect(
      clampDocMaxChars(150_000, CONTRACT_SINGLE_MAX_CHARS, CONTRACT_SINGLE_HARD_MAX_CHARS),
    ).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(clampDocMaxChars(7_000, 3_500, 7_800)).toBe(7_000)
    expect(clampDocMaxChars(99_000, 3_500, 7_800)).toBe(7_800)
    expect(clampDocMaxChars(500, CONTRACT_SINGLE_MAX_CHARS, CONTRACT_SINGLE_HARD_MAX_CHARS)).toBe(
      500,
    )
    expect(clampDocMaxChars(1_200, CONTRACT_SINGLE_MAX_CHARS, CONTRACT_SINGLE_HARD_MAX_CHARS)).toBe(
      1_200,
    )

    const ws = makeWorkspace()
    const contracts = Array.from({ length: 10 }, (_, idx) => {
      const name = `@acme/batch-pkg-${idx}`
      installFixturePkg(ws, name, {
        'package.json': JSON.stringify({
          name,
          version: '1.0.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          `export interface BatchOpts_${idx} { flag: boolean; label: string; }`,
          `export declare function runBatch_${idx}(opts: BatchOpts_${idx}): Promise<void>;`,
        ].join('\n'),
      })
      return resolvePackageContract({ name, symbols: [`runBatch_${idx}`] }, { fromDir: ws })
    })

    // 4 compact packages all fit real declarations cleanly <= 500 chars; 6 packages render inline
    // per-package budget omissions; 10 packages fold trailing packages into the aggregate marker.
    const batch4 = renderPackageContractsBatch(contracts.slice(0, 4), { maxChars: 500 })
    expect(batch4.length).toBeLessThanOrEqual(500)
    expect(batch4).toContain('function runBatch_0(opts: BatchOpts_0): Promise<void>;')
    expect(batch4).not.toContain('\u2014')

    const batch6 = renderPackageContractsBatch(contracts.slice(0, 6), { maxChars: 500 })
    expect(batch6.length).toBeLessThanOrEqual(500)
    expect(batch6).toContain('function runBatch_0(opts: BatchOpts_0): Promise<void>;')
    // Wave 29d compact envelope fits 4 packages and reports exact omitted packages + selectors + required min!
    expect(batch6).toMatch(/Omitted packages \(budget 500 chars, required min ~\d+ chars\):/)
    expect(batch6).toContain('@acme/batch-pkg-4')
    expect(batch6).not.toContain('\u2014')

    const batch500 = renderPackageContractsBatch(contracts, { maxChars: 500 })
    expect(batch500.length).toBeLessThanOrEqual(500)
    expect(batch500).toContain('function runBatch_0(opts: BatchOpts_0): Promise<void>;')
    expect(batch500).toMatch(/Omitted packages \(budget 500 chars/)
    expect(batch500).not.toContain('\u2014')

    // H10: Hosted catalog contracts MUST clearly label prospective provenance (never claim local install).
    const catalogRendered = renderPackageContract({ ...contracts[0]!, source: 'catalog' })
    expect(catalogRendered).toContain(
      '## @acme/batch-pkg-0@1.0.0 (prospective catalog: project installation unverified)',
    )
    expect(catalogRendered).toContain("Import: `from '@acme/batch-pkg-0'`")
  })

  it('M5: preserves legitimate declared query fields (type, query, from) while rejecting HTTP verbs and prose words from README scraping', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/api-resource-search', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-search',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/api-resource-search',
        '',
        '## HTTP Routes',
        '',
        '| Method | Path | Notes |',
        '| --- | --- | --- |',
        '| GET | /search | Supports ?POST=bad ?GET=bad ?Optional=bad and ?tag=news |',
        '| Optional | /extra | Prose word row |',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface SearchListQuery {',
        '  type?: string;',
        '  query?: string;',
        '  from?: string;',
        '  limit?: number;',
        '  viewerId?: string;',
        '}',
        'export declare function listSearch(q?: SearchListQuery): Promise<string[]>;',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      { name: '@molecule/api-resource-search' },
      { fromDir: ws },
    )
    const behavior = (contract.behaviorNotes ?? []).join('\n')
    expect(behavior).toContain('?tag=')
    expect(behavior).toContain('?type=')
    expect(behavior).toContain('?query=')
    expect(behavior).toContain('?from=')
    expect(behavior).toContain('?limit=')
    expect(behavior).not.toContain('?POST=')
    expect(behavior).not.toContain('?GET=')
    expect(behavior).not.toContain('?Optional=')
    expect(behavior).not.toContain('?viewerId=')
  })

  it('H11 & M5 Round 2: declaration-origin preserves package-owned Modal.title as own prop and ignores ?utm_source=guide in prose links', () => {
    const ws = makeWorkspace()
    // Synthetic component extending DOM base interface while declaring its OWN `title` prop.
    installFixturePkg(ws, '@acme/modal-kit', {
      'package.json': JSON.stringify({
        name: '@acme/modal-kit',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface HTMLElementProps {',
        '  id?: string;',
        '  title?: string;',
        '  tabIndex?: number;',
        '  role?: string;',
        '  "aria-label"?: string;',
        ...Array.from({ length: 16 }, (_, i) => `  "aria-prop-${i}"?: string;`),
        '}',
        'export interface DialogProps extends HTMLElementProps {',
        '  open: boolean;',
        '  onClose: () => void;',
        '  title?: string;',
        '  maxWidth?: string;',
        '}',
        "export declare const Dialog: import('react').FC<DialogProps>;",
      ].join('\n'),
    })
    const dialogContract = resolvePackageContract(
      { name: '@acme/modal-kit', symbols: ['Dialog'] },
      { fromDir: ws },
    )
    expect(dialogContract.symbols[0]?.expanded?.declaration).toContain('title?: string;')
    expect(dialogContract.symbols[0]?.expanded?.omittedMembers ?? []).not.toContain('title')

    // Real workspace check: `@molecule/app-ui-react` `Modal` preserves `ModalProps.title` as an own prop,
    // while `Button` still collapses inherited `HTMLElementProps.title` into inherited HTML/ARIA props.
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    if (
      fs.existsSync(join(workspaceRoot, 'node_modules', '@molecule/app-ui-react', 'package.json'))
    ) {
      const modalContract = resolvePackageContract(
        { name: '@molecule/app-ui-react', symbols: ['Modal'] },
        { fromDir: workspaceRoot },
      )
      expect(modalContract.symbols[0]?.expanded?.declaration).toContain('title?: string;')
      expect(modalContract.symbols[0]?.expanded?.omittedMembers ?? []).not.toContain('title')
    }

    // M5 Round 2: `?utm_source=guide` and tracking/doc links in installation/overview prose MUST NOT
    // be extracted as route query parameters, while documented HTTP endpoints (`GET /items?tag=a`)
    // and declared `*ListQuery` fields survive cleanly.
    installFixturePkg(ws, '@molecule/api-resource-catalog', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-catalog',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/api-resource-catalog',
        '',
        '## Installation',
        '',
        'See the [setup guide](https://docs.molecule.dev/install?utm_source=guide&utm_medium=docs) or [local guide](/docs/setup?utm_source=guide&promo=1).',
        'For bare references visit //example.com/start?ref=abc&track=1.',
        'Example call: `GET /catalog?category=books&page=1`.',
        '',
        '## HTTP Routes',
        '',
        '| Method | Path | Notes |',
        '| --- | --- | --- |',
        '| GET | /catalog | See [docs](https://docs.molecule.dev/api?utm_source=guide) for `?sort=recent` |',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface CatalogListQuery { type?: string; query?: string; from?: string; }',
        'export declare function listCatalog(q?: CatalogListQuery): Promise<string[]>;',
      ].join('\n'),
    })
    const catalogContract = resolvePackageContract(
      { name: '@molecule/api-resource-catalog' },
      { fromDir: ws },
    )
    const behavior = (catalogContract.behaviorNotes ?? []).join('\n')
    expect(behavior).toContain('?category=')
    expect(behavior).toContain('?page=')
    expect(behavior).toContain('?sort=')
    expect(behavior).toContain('?type=')
    expect(behavior).toContain('?query=')
    expect(behavior).toContain('?from=')
    expect(behavior).not.toContain('utm_source')
    expect(behavior).not.toContain('utm_medium')
    expect(behavior).not.toContain('promo')
    expect(behavior).not.toContain('track')
    expect(behavior).not.toContain('?ref=')
  })

  it('Round 3 Defect 2: 500-char member priority renders BOTH user and reason (compacting oversized inline object types instead of dropping both)', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/verbose-union', {
      'package.json': JSON.stringify({
        name: '@acme/verbose-union',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export type FailReason = "invalid" | "taken";',
        'export interface BigSuccess {',
        '  ok: true;',
        '  /** Very detailed user profile record with every secret field stripped before sending to clients. */',
        '  user: {',
        ...Array.from({ length: 16 }, (_, i) => `    field_${i}?: string | null;`),
        '  };',
        '}',
        'export interface SmallFailure {',
        '  ok: false;',
        '  /** Cause for switching. */',
        '  reason: FailReason;',
        '}',
        'export type CreateResult = BigSuccess | SmallFailure;',
        'export declare function createRecord(input: { name: string }): Promise<CreateResult>;',
      ].join('\n'),
    })
    const synthetic = resolvePackageContract(
      { name: '@acme/verbose-union', symbols: ['createRecord'], members: ['user', 'reason'] },
      { fromDir: ws },
    )
    const renderedSyn = renderPackageContract(synthetic, { maxChars: 500 })
    expect(renderedSyn.length).toBeLessThanOrEqual(500)
    expect(renderedSyn).toContain('//   user:')
    expect(renderedSyn).toContain('//   reason: FailReason')
    expect(renderedSyn).not.toContain('Omitted members (budget): user, reason')

    // Real workspace check: `createAccount` + `members: ['user', 'reason']` at `maxChars: 500`.
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    if (
      fs.existsSync(
        join(workspaceRoot, 'node_modules', '@molecule/api-resource-user', 'package.json'),
      )
    ) {
      const acct = resolvePackageContract(
        {
          name: '@molecule/api-resource-user',
          symbols: ['createAccount'],
          members: ['user', 'reason'],
        },
        { fromDir: workspaceRoot },
      )
      const renderedAcct = renderPackageContract(acct, { maxChars: 500 })
      expect(renderedAcct.length).toBeLessThanOrEqual(500)
      expect(renderedAcct).toContain('//   user:')
      expect(renderedAcct).toContain('//   reason: AccountFailureReason')
      expect(renderedAcct).toContain('on AccountSession (ok: true)')
      expect(renderedAcct).toContain('on AccountFailure (ok: false)')
      expect(renderedAcct).not.toContain('Omitted members (budget)')
    }
  })

  it('suggests cross-subpath near matches, summarizes oversized requested types instead of dropping them, and surfaces structured Behavioral Guarantees cleanly', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/api-resource-article', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-article',
        version: '1.12.2',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './express': { types: './dist/router.d.ts', import: './dist/router.js' },
        },
      }),
      'README.md': [
        '# @molecule/api-resource-article',
        '',
        'Article resource package.',
        '',
        '## Behavioral Guarantees',
        '',
        '- `GET /articles/tags` returns a bare `TagCount[]` array, not a paginated envelope.',
        '- `GET /articles/:slug` returns 404 when a draft article is requested by a non-author.',
        '- `preserveSlug: "published"` keeps published slugs immutable while allowing draft renames.',
        '',
        '## Notes',
        '',
        '- Unrelated marketing bullet with fallback cache timeout retry keywords that must not trigger prose scoring when structured guarantees exist.',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface ArticleHandlerOptions { allowDrafts?: boolean; }',
        'export interface UpdateArticleInput {',
        '  title?: string;',
        '  description?: string;',
        '  body?: string;',
        '  tagList?: string[];',
        '  preserveSlug?: boolean | "published";',
        '}',
        'export declare function updateArticle(slug: string, userId: string, input: UpdateArticleInput): Promise<void>;',
      ].join('\n'),
      'dist/router.d.ts': [
        'export interface CreateArticleRouterOptions {',
        '  enableFeed?: boolean;',
        '  enableFavorites?: boolean;',
        '  enableFavoritesFilter?: boolean;',
        '  preserveSlug?: boolean | "published";',
        '}',
        'export declare function createArticleRouter(options?: CreateArticleRouterOptions): unknown;',
      ].join('\n'),
    })

    // Ask root for `createArticleRouter` + misspelled `ArticleRouterOptions` + `UpdateArticleInput`.
    const articleRes = resolvePackageContract(
      {
        name: '@molecule/api-resource-article',
        symbols: ['createArticleRouter', 'ArticleRouterOptions', 'UpdateArticleInput'],
      },
      { fromDir: ws },
    )
    const missingDiag = articleRes.diagnostics.find(
      (d) => d.code === 'missing_symbol' && d.target === 'ArticleRouterOptions',
    )
    expect(missingDiag).toBeDefined()
    expect(missingDiag?.suggestions?.[0]).toBe(
      'CreateArticleRouterOptions (@molecule/api-resource-article/express)',
    )
    const renderedArticle = renderPackageContract(articleRes, { maxChars: 4_000 })
    expect(renderedArticle).toContain('createArticleRouter')
    expect(renderedArticle).toContain('interface UpdateArticleInput')
    expect(renderedArticle).toContain('./express: CreateArticleRouterOptions')
    // Structured Behavioral Guarantees surfaced directly without prose-scoring or status-scraping bloat.
    expect(renderedArticle).toContain('Runtime behavior:')
    expect(renderedArticle).toContain('bare TagCount[] array')
    expect(renderedArticle).toContain('preserveSlug: "published"')
    expect(renderedArticle).not.toContain('HTTP statuses:')
    expect(renderedArticle).not.toContain('Unrelated marketing bullet')
    expect(renderedArticle).not.toContain('\u2014')

    // Oversized explicitly requested type MUST emit a compact structural summary of required fields
    // plus explicit omitted member list rather than being silently dropped while smaller helpers survive.
    installFixturePkg(ws, '@acme/tight-types', {
      'package.json': JSON.stringify({
        name: '@acme/tight-types',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface LargePipelineConfig {',
        '  /** Required target endpoint. */',
        '  endpoint: string;',
        '  /** Required auth token. */',
        '  apiKey: string;',
        ...Array.from(
          { length: 24 },
          (_, i) =>
            `  /** Optional tuning parameter ${i} with extended documentation text. */\n  optionalSetting_${i}?: string | number;`,
        ),
        '}',
        'export declare function tinyHelper(x: string): string;',
      ].join('\n'),
    })
    const tightRes = resolvePackageContract(
      { name: '@acme/tight-types', symbols: ['LargePipelineConfig', 'tinyHelper'] },
      { fromDir: ws },
    )
    const tightOut = renderPackageContract(tightRes, { maxChars: 650 })
    expect(tightOut.length).toBeLessThanOrEqual(650)
    expect(tightOut).toContain('interface LargePipelineConfig')
    expect(tightOut).toContain('endpoint: string;')
    expect(tightOut).toContain('apiKey: string;')
    expect(tightOut).toContain('/* omitted members (budget):')
    expect(tightOut).not.toContain('Omitted symbols (budget): LargePipelineConfig')
    expect(tightOut).not.toContain('\u2014')
  })

  it('always emits TypeScript-parse-valid compact contracts across tight and medium budgets and terminates Behavioral Guarantees cleanly at JSDoc tags', () => {
    const parseTsErrors = (code: string): string[] => {
      const sf = ts.createSourceFile(
        'verify.d.ts',
        code,
        ts.ScriptTarget.Latest,
        false,
        ts.ScriptKind.TS,
      )
      const diags =
        (sf as ts.SourceFile & { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics ??
        []
      return diags.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
    }

    const assertEveryTsFenceValid = (rendered: string, label: string): void => {
      const fenceLines = rendered.match(/^```/gm) ?? []
      expect(fenceLines.length % 2, `${label}: balanced fences`).toBe(0)
      for (const match of rendered.matchAll(/```ts\n([\s\S]*?)```/g)) {
        expect(parseTsErrors(match[1]!), `${label}: valid TS block`).toEqual([])
      }
      expect(rendered, `${label}: zero em-dashes`).not.toContain('\u2014')
    }

    // 1. Real installed `@molecule/app-e2e-fixtures-default` `expectHttpResponse` at 2400 chars
    //    and tiny budgets: nested object/overload signatures on `Page` must never be sliced into
    //    unbalanced TS, and Behavioral Guarantees must never duplicate the final item or leak `@module`.
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    if (
      fs.existsSync(
        join(
          workspaceRoot,
          'node_modules',
          '@molecule',
          'app-e2e-fixtures-default',
          'package.json',
        ),
      )
    ) {
      const fixturesContract = resolvePackageContract(
        { name: '@molecule/app-e2e-fixtures-default', symbols: ['expectHttpResponse'] },
        { fromDir: workspaceRoot },
      )
      const notes = fixturesContract.behaviorNotes ?? []
      expect(notes.length).toBeGreaterThan(0)
      expect(notes.some((n) => n.includes('@module'))).toBe(false)
      const normalizedNotes = notes.map((n) => n.toLowerCase().replace(/\s+/g, ' ').trim())
      expect(new Set(normalizedNotes).size).toBe(normalizedNotes.length)

      for (const budget of [200, 350, 500, 800, 1200, 2400]) {
        const rendered = renderPackageContract(fixturesContract, { maxChars: budget })
        expect(rendered.length, `budget ${budget}`).toBeLessThanOrEqual(budget)
        assertEveryTsFenceValid(rendered, `e2e-fixtures@${budget}`)
      }
    }

    // 2. Synthetic JSDoc `@remarks` + `@module` + `@example` + README duplicate fixture:
    //    terminates cleanly at JSDoc tags and deduplicates normalized statements.
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/nested-overloads', {
      'package.json': JSON.stringify({
        name: '@acme/nested-overloads',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @acme/nested-overloads',
        '',
        '### Behavioral Guarantees',
        '',
        '- **Scoped expectations:** binds strictly to exact method, path, and status code.',
        '- **Factory helper:** builds the adapter over any transport.',
      ].join('\n'),
      'dist/index.d.ts': [
        '/**',
        ' * Nested overload fixture.',
        ' *',
        ' * @remarks',
        ' * ### Behavioral Guarantees',
        ' *',
        ' * - **Scoped expectations:** binds strictly to exact method, path, and status code.',
        ' * - **Factory helper:** builds the adapter over any transport.',
        ' *',
        ' * @module',
        ' * @example',
        ' * ```ts',
        ' * runProbe(target)',
        ' * ```',
        ' */',
        'export interface ComplexTarget {',
        '  evaluate: { <R, Arg>(fn: (arg: Arg) => R, arg: Arg, options?: { exposeFunctions?: boolean; timeoutMs?: number; retries?: number; strict?: boolean; }): Promise<R>; <R>(fn: () => R): Promise<R>; };',
        '  query: { <K extends string>(selector: K, options?: { strict: boolean; timeoutMs?: number; includeHidden?: boolean; }): Promise<string | null>; (selector: string): Promise<string | null>; };',
        '  close: () => Promise<void>;',
        '  extraA?: string;',
        '  extraB?: number;',
        '  extraC?: boolean;',
        '}',
        'export declare function runProbe(target: ComplexTarget): Promise<void>;',
      ].join('\n'),
    })
    const synthetic = resolvePackageContract(
      { name: '@acme/nested-overloads', symbols: ['runProbe'] },
      { fromDir: ws },
    )
    expect(synthetic.behaviorNotes).toEqual([
      'Scoped expectations: binds strictly to exact method, path, and status code.',
      'Factory helper: builds the adapter over any transport.',
    ])
    for (const budget of [200, 300, 420, 600, 900]) {
      const rendered = renderPackageContract(synthetic, { maxChars: budget })
      expect(rendered.length, `synthetic@${budget}`).toBeLessThanOrEqual(budget)
      assertEveryTsFenceValid(rendered, `synthetic@${budget}`)
    }

    // 3. Expanded component props (`Button` from `@molecule/app-ui-react` + complex multi-prop
    //    component fixture) MUST emit directly parse-valid TypeScript blocks (never bare `{ ... }`
    //    object literals that only passed via wrapper rewriting!) across tight and medium budgets.
    if (
      fs.existsSync(
        join(workspaceRoot, 'node_modules', '@molecule', 'app-ui-react', 'package.json'),
      )
    ) {
      const buttonContract = resolvePackageContract(
        { name: '@molecule/app-ui-react', symbols: ['Button'] },
        { fromDir: workspaceRoot },
      )
      let sawResolvedProps = false
      for (const budget of [240, 380, 500, 800, 1200, 2000]) {
        const rendered = renderPackageContract(buttonContract, { maxChars: budget })
        expect(rendered.length, `Button@${budget}`).toBeLessThanOrEqual(budget)
        assertEveryTsFenceValid(rendered, `Button@${budget}`)
        if (rendered.includes('// Resolved props for Button:')) {
          sawResolvedProps = true
          expect(rendered).toContain('type Button_Props = {')
        }
      }
      expect(sawResolvedProps).toBe(true)
    }

    installFixturePkg(ws, '@acme/ui-button', {
      'package.json': JSON.stringify({
        name: '@acme/ui-button',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export type ButtonVariant = "solid" | "outline" | "ghost";',
        'export type ButtonSize = "xs" | "sm" | "md" | "lg";',
        'export interface BaseButtonProps {',
        '  variant?: ButtonVariant;',
        '  size?: ButtonSize;',
        '  loading?: boolean;',
        '  loadingText?: string;',
        '  fullWidth?: boolean;',
        '  disabled?: boolean;',
        '  onClick?: (event: { preventDefault(): void }) => void;',
        '  children?: unknown;',
        '}',
        'export declare const ActionButton: (props: BaseButtonProps) => unknown;',
      ].join('\n'),
    })
    const fixtureBtn = resolvePackageContract(
      { name: '@acme/ui-button', symbols: ['ActionButton'] },
      { fromDir: ws },
    )
    let sawFixtureProps = false
    for (const budget of [220, 350, 500, 800, 1400]) {
      const rendered = renderPackageContract(fixtureBtn, { maxChars: budget })
      expect(rendered.length, `ActionButton@${budget}`).toBeLessThanOrEqual(budget)
      assertEveryTsFenceValid(rendered, `ActionButton@${budget}`)
      if (rendered.includes('// Resolved props for ActionButton:')) {
        sawFixtureProps = true
        expect(rendered).toContain('type ActionButton_Props = {')
      }
    }
    expect(sawFixtureProps).toBe(true)
  })

  it('surfaces custom-property and layout-geometry table headings in Full tables contract pointers', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/layout-html', {
      'package.json': JSON.stringify({
        name: '@acme/layout-html',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function renderLayout(html: string): string;\n',
      'README.md': [
        '# @acme/layout-html',
        '',
        '### Behavioral Guarantees',
        '',
        '- Keeps layout geometry synchronized across desktop and mobile viewports.',
        '',
        '### Layout Geometry & Custom Properties',
        '',
        'Exposes `:root` CSS custom properties (breakpoint fixed at `768px`):',
        '',
        '| property | default | purpose |',
        '|---|---|---|',
        '| `--acme-measure` | `36rem` | prose width |',
        '| `--acme-gutter` | `18rem` | notes width |',
        '',
        '### Selectors for Tests',
        '',
        '| Element | selector |',
        '|---|---|',
        '| root | `[data-acme-root]` |',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      { name: '@acme/layout-html', symbols: ['renderLayout'] },
      { fromDir: ws },
    )
    const rendered = renderPackageContract(contract, { maxChars: 3_500 })
    expect(rendered).toContain('Full tables: sections ["Layout Geometry & Custom Properties"')
    expect(rendered).toContain('"Selectors for Tests"')
    expect(rendered).toContain('--acme-measure')
  })

  it('Wave 25: allocates batch character budget fairly BEFORE expanding any one package and water-fills unused surplus', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/massive-one', {
      'package.json': JSON.stringify({
        name: '@acme/massive-one',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        ...Array.from(
          { length: 6 },
          (_, i) =>
            `export interface MassiveOpts_${i} {\n${Array.from({ length: 14 }, (_, j) => `  prop_${i}_${j}: string;`).join('\n')}\n}\n` +
            `export declare function executeMassive_${i}(opts: MassiveOpts_${i}): Promise<boolean>;`,
        ),
      ].join('\n'),
    })
    installFixturePkg(ws, '@acme/massive-two', {
      'package.json': JSON.stringify({
        name: '@acme/massive-two',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        ...Array.from(
          { length: 6 },
          (_, i) =>
            `export interface SecondOpts_${i} {\n${Array.from({ length: 14 }, (_, j) => `  arg_${i}_${j}: number;`).join('\n')}\n}\n` +
            `export declare function runSecond_${i}(opts: SecondOpts_${i}): Promise<number>;`,
        ),
      ].join('\n'),
    })
    installFixturePkg(ws, '@acme/tiny-peer', {
      'package.json': JSON.stringify({
        name: '@acme/tiny-peer',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function pingTiny(id: string): boolean;\n',
    })

    const cMassive1 = resolvePackageContract({ name: '@acme/massive-one' }, { fromDir: ws })
    const cMassive2 = resolvePackageContract({ name: '@acme/massive-two' }, { fromDir: ws })
    const cTiny = resolvePackageContract({ name: '@acme/tiny-peer' }, { fromDir: ws })

    // 1. Two huge packages at 6,000 chars: BOTH get fair floor (~half), neither is starved or omitted!
    const twoHuge = renderPackageContractsBatch([cMassive1, cMassive2], { maxChars: 6_000 })
    expect(twoHuge.length).toBeLessThanOrEqual(6_000)
    expect(twoHuge).not.toContain('Omitted packages')
    expect(twoHuge).not.toContain('\u2014')
    const [sec1 = '', sec2 = ''] = twoHuge.split('\n\n===\n\n')
    expect(sec1).toContain('## @acme/massive-one@1.0.0')
    expect(sec1).toContain('function executeMassive_0')
    expect(sec2).toContain('## @acme/massive-two@1.0.0')
    expect(sec2).toContain('function runSecond_0')
    expect(sec2).toContain('interface SecondOpts_0')
    // Neither package consumes >70% of the total batch budget when both have rich contracts.
    expect(sec1.length).toBeLessThan(4_200)
    expect(sec2.length).toBeGreaterThan(1_200)

    // 2. Tiny package + huge package at 6,000 chars: unused surplus water-fills into the huge package!
    const mixedSize = renderPackageContractsBatch([cTiny, cMassive1], { maxChars: 6_000 })
    expect(mixedSize.length).toBeLessThanOrEqual(6_000)
    expect(mixedSize).toContain('function pingTiny(id: string): boolean;')
    expect(mixedSize).toContain('function executeMassive_0')
    expect(mixedSize).toContain('function executeMassive_3')
  })

  it('Wave 26 P1.1: allocates 1/2/4/6/8-package batches with compact floors, surplus water-fill, priority ordering, component *Props & hook return auto-exposure, declaration mismatch, and mixed joint parity', () => {
    const ws = makeWorkspace()

    // Transitive peer version test: pkg-alpha uses peer-shared@1.0.0, pkg-beta uses peer-shared@2.0.0.
    installFixturePkg(ws, '@acme/pkg-alpha', {
      'package.json': JSON.stringify({
        name: '@acme/pkg-alpha',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { SharedToken } from '@acme/peer-shared';",
        'export declare function issueAlpha(token: SharedToken): Promise<{ issued: true; v: 1 }>;',
      ].join('\n'),
      'node_modules/@acme/peer-shared/package.json': JSON.stringify({
        name: '@acme/peer-shared',
        version: '1.0.0',
        types: './index.d.ts',
      }),
      'node_modules/@acme/peer-shared/index.d.ts':
        'export interface SharedToken { legacyId: string; scope: "v1"; }\n',
    })
    installFixturePkg(ws, '@acme/pkg-beta', {
      'package.json': JSON.stringify({
        name: '@acme/pkg-beta',
        version: '2.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { SharedToken } from '@acme/peer-shared';",
        'export declare function issueBeta(token: SharedToken): Promise<{ issued: true; v: 2 }>;',
      ].join('\n'),
      'node_modules/@acme/peer-shared/package.json': JSON.stringify({
        name: '@acme/peer-shared',
        version: '2.0.0',
        types: './index.d.ts',
      }),
      'node_modules/@acme/peer-shared/index.d.ts':
        'export interface SharedToken { modernKey: string; scope: "v2"; }\n',
    })

    // Function-declared UI component (auto-exposes *Props) + Hook with intersection return type (auto-exposes return shape)
    installFixturePkg(ws, '@acme/ui-kit', {
      'package.json': JSON.stringify({
        name: '@acme/ui-kit',
        version: '3.1.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { ReactElement } from 'react';",
        'export interface BannerProps { title: string; tone?: "info" | "warn"; dismissible?: boolean; }',
        'export declare function Banner(props: BannerProps): ReactElement;',
        'export interface BaseQueryMeta { isLoading: boolean; error: string | null; }',
        'export interface FilterParams { page?: number; q?: string; }',
        'export declare function useCatalogQuery<T>(params?: FilterParams): BaseQueryMeta & { items: T[]; refetch: () => Promise<void> };',
      ].join('\n'),
    })

    // Package with declaration mismatch (package.json types missing on disk, falls back to dist/index.d.ts)
    installFixturePkg(ws, '@acme/mismatched', {
      'package.json': JSON.stringify({
        name: '@acme/mismatched',
        version: '0.9.0',
        types: './dist/missing.d.ts',
      }),
      'dist/index.d.ts': 'export declare function fallbackApi(id: string): number;\n',
    })

    // 8 packages total for 1/2/4/6/8-package batch scaling tests
    const batchNames: string[] = []
    for (let i = 0; i < 8; i++) {
      const name = `@acme/batch-pkg-${i}`
      batchNames.push(name)
      installFixturePkg(ws, name, {
        'package.json': JSON.stringify({
          name,
          version: `1.${i}.0`,
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          `export interface BatchInput_${i} { id: string; mode: "fast" | "safe"; retries?: number; }`,
          `export interface BatchResult_${i} { ok: boolean; count: number; }`,
          `export declare function runBatch_${i}(input: BatchInput_${i}): Promise<BatchResult_${i}>;`,
        ].join('\n'),
        'README.md': [
          `# ${name}`,
          '',
          '## Behavioral Guarantees',
          `- Guarantees idempotent execution for batch ${i} with bounded retry backoff.`,
          '',
          '## Quick Start',
          '```ts',
          `import { runBatch_${i} } from '${name}'`,
          `await runBatch_${i}({ id: '1', mode: 'fast' })`,
          '```',
        ].join('\n'),
      })
    }

    // 1. Conflicting transitive peer versions resolve accurately per package!
    const alphaContract = resolvePackageContract({ name: '@acme/pkg-alpha' }, { fromDir: ws })
    const betaContract = resolvePackageContract({ name: '@acme/pkg-beta' }, { fromDir: ws })
    const alphaRendered = renderPackageContractsBatch([alphaContract], { maxChars: 2_000 })
    const betaRendered = renderPackageContractsBatch([betaContract], { maxChars: 2_000 })
    expect(alphaRendered).toContain('legacyId: string')
    expect(alphaRendered).not.toContain('modernKey')
    expect(betaRendered).toContain('modernKey: string')
    expect(betaRendered).not.toContain('legacyId')
    // Joint batch keeps BOTH conflicting peer versions distinct (never falsely deduplicated!).
    const peerBatch = renderPackageContractsBatch([alphaContract, betaContract], {
      maxChars: 4_000,
    })
    expect(peerBatch).toContain('legacyId: string')
    expect(peerBatch).toContain('modernKey: string')

    // 2. Function-declared UI component auto-exposes *Props, and hook auto-exposes usable return shape!
    const bannerContract = resolvePackageContract(
      { name: '@acme/ui-kit', symbols: ['Banner'] },
      { fromDir: ws },
    )
    expect(bannerContract.symbols[0]?.kind).toBe('component')
    expect(bannerContract.symbols[0]?.expanded?.label).toBe('Resolved props')
    expect(bannerContract.referencedTypes.some((r) => r.name === 'BannerProps')).toBe(true)
    const bannerRendered = renderPackageContractsBatch([bannerContract], { maxChars: 2_000 })
    expect(bannerRendered).toContain('Resolved props for Banner')
    expect(bannerRendered).toContain('title: string')
    expect(bannerRendered).toContain('dismissible?: boolean')

    const hookContract = resolvePackageContract(
      { name: '@acme/ui-kit', symbols: ['useCatalogQuery'] },
      { fromDir: ws },
    )
    expect(hookContract.symbols[0]?.kind).toBe('hook')
    expect(hookContract.symbols[0]?.expanded?.label).toBe('Resolved return type')
    const hookRendered = renderPackageContractsBatch([hookContract], { maxChars: 2_000 })
    expect(hookRendered).toContain('Resolved return type for useCatalogQuery')
    expect(hookRendered).toContain('isLoading: boolean')
    expect(hookRendered).toContain('refetch:')
    expect(hookRendered).not.toContain('\u2014')

    // 3. Priority 1 declaration mismatch surfaces directly in header!
    const mismatchContract = resolvePackageContract({ name: '@acme/mismatched' }, { fromDir: ws })
    expect(mismatchContract.diagnostics.some((d) => d.code === 'declaration_mismatch')).toBe(true)
    const mismatchRendered = renderPackageContractsBatch([mismatchContract], { maxChars: 1_500 })
    expect(mismatchRendered).toContain('Declaration mismatch:')
    expect(mismatchRendered).toContain('function fallbackApi(id: string): number;')

    // 4. 1, 2, 4, 6, and 8-package batches ALL reserve a compact entry for every requested package
    //    within the 7,800-char ceiling and preserve balanced code fences with zero em-dashes!
    const batchContracts = batchNames.map((name) =>
      resolvePackageContract({ name }, { fromDir: ws }),
    )
    for (const count of [1, 2, 4, 6, 8]) {
      const slice = batchContracts.slice(0, count)
      const cap = count === 1 ? 2_000 : 7_800
      const out = renderPackageContractsBatch(slice, { maxChars: cap })
      expect(out.length).toBeLessThanOrEqual(cap)
      expect(out).not.toContain('Omitted packages')
      expect(out).not.toContain('\u2014')
      expect((out.match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)
      for (let i = 0; i < count; i++) {
        expect(out).toContain(`## @acme/batch-pkg-${i}@1.${i}.0`)
        expect(out).toContain(`function runBatch_${i}`)
        expect(out).toContain(`interface BatchInput_${i}`)
      }
    }

    // 5. Scalar vs pure-batch vs mixed-joint-batch symbol parity via `renderJointDocBatch`!
    const scalarBanner = renderPackageContractsBatch([bannerContract], { maxChars: 2_000 })
    const pureBatchBanner = renderPackageContractsBatch([bannerContract, hookContract], {
      maxChars: 4_000,
    })
    const mixedJoint = renderJointDocBatch(
      [
        { kind: 'contract', contract: bannerContract },
        {
          kind: 'contract',
          contract: hookContract,
          docSupplement: {
            estimatedChars: 120,
            renderToBudget: () => '### Notes\n\nHook caches by filter params.',
          },
        },
        {
          kind: 'doc',
          short: '@acme/guide',
          estimatedChars: 100,
          renderToBudget: () => 'Quick guide prose.',
        },
      ],
      { maxChars: 5_000, toolStyle: 'mcp' },
    )
    expect(mixedJoint.length).toBeLessThanOrEqual(5_000)
    expect(mixedJoint).not.toContain('\u2014')
    for (const rendered of [scalarBanner, pureBatchBanner, mixedJoint]) {
      expect(rendered).toContain('function Banner(props: BannerProps): ReactElement;')
      expect(rendered).toContain('title: string')
    }
    expect(mixedJoint).toContain('function useCatalogQuery')
    expect(mixedJoint).toContain('Hook caches by filter params.')
    expect(mixedJoint).toContain('## @acme/guide')

    // 6. Priority 2 unresolved requested symbols beat Priority 4 behavior notes across packages in a tight batch!
    const notesHeavy = resolvePackageContract(
      { name: '@acme/batch-pkg-0', symbols: ['runBatch_0'] },
      { fromDir: ws },
    )
    notesHeavy.behaviorNotes = Array.from(
      { length: 6 },
      (_, idx) => `Verbose runtime behavior note ${idx}: ${'detail '.repeat(18)}`,
    )
    const multiSym = resolvePackageContract(
      { name: '@acme/ui-kit', symbols: ['Banner', 'useCatalogQuery'] },
      { fromDir: ws },
    )
    const prioritized = renderPackageContractsBatch([notesHeavy, multiSym], { maxChars: 1_500 })
    expect(prioritized.length).toBeLessThanOrEqual(1_500)
    expect(prioritized).toContain('function runBatch_0')
    expect(prioritized).toContain('function Banner')
    expect(prioritized).toContain('function useCatalogQuery')
  })

  it('Wave 27 P0.3: reserves cross-subpath missing export candidates before secondary expansion on 4-package replay and unrelated multi-subpath packages, and reallocates prospective/inner-capped budgets', () => {
    const ws = makeWorkspace()

    // 1. Real 4-package replay at max_chars: 7800 (article + comment + app-ui-react + app-routing-react-router).
    const articleDir = join(
      import.meta.dirname,
      '../../../../molecule/packages/api/resources/article',
    )
    const commentDir = join(
      import.meta.dirname,
      '../../../../molecule/packages/api/resources/comment',
    )
    const uiDir = join(import.meta.dirname, '../../../../molecule/packages/app/frameworks/react-ui')
    const routingDir = join(
      import.meta.dirname,
      '../../../../molecule/packages/app/bonds/routing/react-router',
    )
    const molRoot = join(import.meta.dirname, '../../../../molecule')
    if (
      fs.existsSync(join(articleDir, 'dist')) &&
      fs.existsSync(join(commentDir, 'dist')) &&
      fs.existsSync(join(uiDir, 'dist')) &&
      fs.existsSync(join(routingDir, 'dist'))
    ) {
      // Case A: missing exports alongside resolved siblings (pressures 7,800 budget).
      const contractsWithSiblings = [
        resolvePackageContract(
          {
            name: '@molecule/api-resource-article',
            symbols: ['createArticleRouter', 'ArticleRouterOptions', 'allTags', 'listArticles'],
          },
          { packageDir: articleDir, fromDir: molRoot },
        ),
        resolvePackageContract(
          {
            name: '@molecule/api-resource-comment',
            symbols: ['createCommentRouter', 'CommentRouterOptions', 'getCommentsByResource'],
          },
          { packageDir: commentDir, fromDir: molRoot },
        ),
        resolvePackageContract(
          { name: '@molecule/app-ui-react', symbols: ['Button', 'Form'] },
          { packageDir: uiDir, fromDir: molRoot },
        ),
        resolvePackageContract(
          { name: '@molecule/app-routing-react-router', symbols: ['useListRoute'] },
          { packageDir: routingDir, fromDir: molRoot },
        ),
      ]
      const replayA = renderPackageContractsBatch(contractsWithSiblings, {
        maxChars: 7_800,
        toolStyle: 'mcp',
      })
      expect(replayA.length).toBeLessThanOrEqual(7_800)
      expect(replayA).toContain('Missing export: "ArticleRouterOptions"')
      expect(replayA).toContain('./express: CreateArticleRouterOptions')
      expect(replayA).toContain('Missing export: "CommentRouterOptions"')
      expect(replayA).toContain('./express: CreateCommentRouterOptions')
      expect(replayA).not.toContain('\u2014')
      expect((replayA.match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)

      // Case B: missing-only symbols for article + comment alongside Button,Form + useListRoute.
      const contractsMissingOnly = [
        resolvePackageContract(
          { name: '@molecule/api-resource-article', symbols: ['ArticleRouterOptions'] },
          { packageDir: articleDir, fromDir: molRoot },
        ),
        resolvePackageContract(
          { name: '@molecule/api-resource-comment', symbols: ['CommentRouterOptions'] },
          { packageDir: commentDir, fromDir: molRoot },
        ),
        resolvePackageContract(
          { name: '@molecule/app-ui-react', symbols: ['Button', 'Form'] },
          { packageDir: uiDir, fromDir: molRoot },
        ),
        resolvePackageContract(
          { name: '@molecule/app-routing-react-router', symbols: ['useListRoute'] },
          { packageDir: routingDir, fromDir: molRoot },
        ),
      ]
      const replayB = renderPackageContractsBatch(contractsMissingOnly, {
        maxChars: 7_800,
        toolStyle: 'mcp',
      })
      expect(replayB.length).toBeLessThanOrEqual(7_800)
      expect(replayB).toContain('Missing export: "ArticleRouterOptions"')
      expect(replayB).toContain('./express: CreateArticleRouterOptions')
      expect(replayB).toContain('Missing export: "CommentRouterOptions"')
      expect(replayB).toContain('./express: CreateCommentRouterOptions')
      expect(replayB).not.toContain('\u2014')
    }

    // 2. Unrelated package with multiple public entry points (`.`, `./server`, `./worker`):
    //    reserves top cross-subpath candidate (`./worker: CreateWorkerOptions`) explicitly
    //    without silently substituting it, while keeping exact hits intact.
    installFixturePkg(ws, '@acme/job-pipeline', {
      'package.json': JSON.stringify({
        name: '@acme/job-pipeline',
        version: '3.1.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './server': { types: './dist/server.d.ts', import: './dist/server.js' },
          './worker': { types: './dist/worker.d.ts', import: './dist/worker.js' },
        },
      }),
      'dist/index.d.ts': [
        'export interface JobPayload { id: string; kind: string; data: Record<string, unknown>; }',
        'export declare function submitJob(payload: JobPayload): Promise<string>;',
      ].join('\n'),
      'dist/server.d.ts': [
        'export interface ServerMountOptions { prefix?: string; maxBodyBytes?: number; }',
        'export declare function createServerAdapter(opts?: ServerMountOptions): unknown;',
      ].join('\n'),
      'dist/worker.d.ts': [
        'export interface CreateWorkerOptions { concurrency?: number; pollMs?: number; }',
        'export declare function startWorker(opts?: CreateWorkerOptions): Promise<void>;',
      ].join('\n'),
    })
    installFixturePkg(ws, '@acme/heavy-sibling', {
      'package.json': JSON.stringify({
        name: '@acme/heavy-sibling',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface HeavyConfig {\n' +
          Array.from({ length: 24 }, (_, i) => `  setting_${i}?: string;`).join('\n') +
          '\n}',
        'export declare function runHeavy(cfg: HeavyConfig): Promise<void>;',
      ].join('\n'),
    })

    const pipelineContract = resolvePackageContract(
      { name: '@acme/job-pipeline', symbols: ['submitJob', 'WorkerOptions'] },
      { fromDir: ws },
    )
    const heavyContract = resolvePackageContract(
      { name: '@acme/heavy-sibling', symbols: ['runHeavy'] },
      { fromDir: ws },
    )
    // Miss remains explicit (never silently substitutes CreateWorkerOptions into symbols[]),
    // while Wave 30 immediately surfaces the ranked replacement declaration with its subpath import.
    expect(pipelineContract.symbols.map((s) => s.name)).toEqual(['submitJob'])
    const tightBatch = renderPackageContractsBatch([pipelineContract, heavyContract], {
      maxChars: 1_200,
      toolStyle: 'mcp',
    })
    expect(tightBatch.length).toBeLessThanOrEqual(1_200)
    expect(tightBatch).toContain('Missing export: "WorkerOptions"')
    expect(tightBatch).toContain('./worker: CreateWorkerOptions')
    expect(tightBatch).toContain('Closest replacement for missing "WorkerOptions"')
    expect(tightBatch).toContain('interface CreateWorkerOptions {')

    // 3. Nested `max_chars` entry ceilings cap ONLY their entry and redistribute surplus to siblings.
    const innerCapped = renderPackageContractsBatch([heavyContract, pipelineContract], {
      maxChars: 2_600,
      entryMaxChars: [650, undefined],
      toolStyle: 'mcp',
    })
    expect(innerCapped.length).toBeLessThanOrEqual(2_600)
    const [heavyPart, pipelinePart] = innerCapped.split('\n\n===\n\n')
    expect((heavyPart ?? '').length).toBeLessThanOrEqual(700)
    expect(pipelinePart).toContain('function submitJob')
    expect(pipelinePart).toContain('./worker: CreateWorkerOptions')

    // 4. Prospective `renderJointDocBatch` reallocates unused slot space across siblings cleanly.
    const allocated: Record<string, number> = {}
    const prospectiveBatch = renderJointDocBatch(
      [
        {
          kind: 'doc',
          short: 'short-prospective',
          estimatedChars: 60,
          renderToBudget: (budget) => {
            allocated.short = Math.max(allocated.short ?? 0, budget)
            return 'Short prospective summary.'
          },
        },
        {
          kind: 'doc',
          short: 'rich-prospective',
          estimatedChars: 2_400,
          renderToBudget: (budget) => {
            allocated.rich = Math.max(allocated.rich ?? 0, budget)
            return budget >= 1_200
              ? '## Quick Start\n\n```ts\nconst ok = runRich()\n```\n\n' + 'r'.repeat(800)
              : 'Quick Start omitted (exceeds budget): read section "Quick Start"'
          },
        },
      ],
      { maxChars: 2_200, toolStyle: 'mcp' },
    )
    expect(prospectiveBatch.length).toBeLessThanOrEqual(2_200)
    expect(allocated.rich).toBeGreaterThanOrEqual(1_200)
    expect(prospectiveBatch).toContain('const ok = runRich()')
    expect(prospectiveBatch).not.toContain('Quick Start omitted')
  })

  it('Wave 28 L2: selects principal operations over alphabetically earlier utility helpers, preserves auth/privacy 404 vs 403 distinctions, handles version divergence/inherited types/unavailable symbols, deduplicates overlapping Quick Starts, and never truncates executable examples', () => {
    const wsV1 = makeWorkspace()
    const wsV2 = makeWorkspace()

    // 1. Reordered Quick Start imports: utility helper `escapeHtml` and zero-arg tag getters are
    //    imported BEFORE the principal renderer `renderCalloutNotes`.
    installFixturePkg(wsV1, '@molecule/app-callout-notes-html', {
      'package.json': JSON.stringify({
        name: '@molecule/app-callout-notes-html',
        version: '1.2.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/app-callout-notes-html',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { calloutScriptTag, calloutStyleTag, escapeHtml, renderCalloutNotes } from '@molecule/app-callout-notes-html'",
        '',
        'const layout = renderCalloutNotes({',
        "  blocks: [{ id: 'b0', html: `<p>${escapeHtml('Hello')}</p>`, noteIds: ['n0'] }],",
        "  notes: [{ id: 'n0', label: 'Note', html: '<p>Side note</p>' }],",
        '})',
        'const head = calloutStyleTag()',
        "const body = `${layout.html}${layout.hasNotes ? calloutScriptTag() : ''}`",
        '```',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface CalloutBlock { id: string; html: string; noteIds?: string[]; }',
        'export interface CalloutNote { id: string; label: string; html: string; }',
        'export interface CalloutNotesInput { blocks: CalloutBlock[]; notes?: CalloutNote[]; align?: "row" | "first-target"; }',
        'export interface CalloutNotesLayout { html: string; switchesHtml: string; hasNotes: boolean; }',
        'export declare function escapeHtml(text: string): string;',
        'export declare function calloutStyleTag(): string;',
        'export declare function calloutScriptTag(): string;',
        'export declare function renderCalloutNotes(input: CalloutNotesInput): CalloutNotesLayout;',
      ].join('\n'),
    })

    const reordered = resolvePackageContract(
      {
        name: '@molecule/app-callout-notes-html',
        // Mirror caller passing alphabetical Quick Start imports as prioritySymbols!
        prioritySymbols: [
          'calloutScriptTag',
          'calloutStyleTag',
          'escapeHtml',
          'renderCalloutNotes',
        ],
      },
      { fromDir: wsV1 },
    )
    expect(reordered.symbols[0]?.name).toBe('renderCalloutNotes')
    const reorderedRendered = renderPackageContract(reordered, { maxChars: 2_000 })
    expect(reorderedRendered).toContain('function renderCalloutNotes')
    expect(reorderedRendered).toContain('interface CalloutNotesInput')
    expect(reorderedRendered).toContain('interface CalloutNotesLayout')
    expect(reorderedRendered).not.toContain('\u2014')

    // 2. Authorization / privacy status distinctions (404 non-author draft vs 403 published)
    //    survive even when placed late in a long Behavioral Guarantees section with verbose limits!
    installFixturePkg(wsV1, '@molecule/api-base-records', {
      'package.json': JSON.stringify({
        name: '@molecule/api-base-records',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface BaseAuditedRecord { id: string; createdAt: string; updatedAt: string; }',
      ].join('\n'),
    })

    installFixturePkg(wsV1, '@molecule/api-resource-journal', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-journal',
        version: '1.0.0',
        dependencies: { '@molecule/api-base-records': '1.0.0' },
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/api-resource-journal',
        '',
        '## Behavioral Guarantees',
        '',
        '- **Router mounting:** mounts CRUD endpoints with configurable pagination defaults and optional webhook hooks.',
        '- **Identifiers:** entries have immutable UUID ids and derived slugs with collision counters.',
        '- **Pagination:** list queries default to limit 20, max 100, newest first.',
        '- **HTTP error statuses and access policy:** 400 validation failure (JOURNAL_LIMITS: title <= 300, summary <= 1_000, body <= 200_000, tags <= 20 of <= 50 chars, metadata <= 16_384 UTF-8 bytes); 401 unauthenticated; 403 non-author write on a published entry; 404 missing entry OR non-author access to a draft (avoiding a draft-slug oracle).',
      ].join('\n'),
      'dist/index.d.ts': [
        "import type { BaseAuditedRecord } from '@molecule/api-base-records';",
        "export interface JournalEntry extends BaseAuditedRecord { slug: string; title: string; status: 'draft' | 'published'; }",
        'export interface CreateJournalInput { title: string; body: string; }',
        'export declare function createJournal(authorId: string, input: CreateJournalInput): Promise<JournalEntry>;',
        'export declare function updateJournal(slug: string, input: Partial<CreateJournalInput>): Promise<JournalEntry>;',
        'export declare function listJournals(opts?: { limit?: number }): Promise<JournalEntry[]>;',
        'export declare function helperFormatSlug(raw: string): string;',
      ].join('\n'),
    })

    const journalV1 = resolvePackageContract(
      { name: '@molecule/api-resource-journal' },
      { fromDir: wsV1 },
    )
    // Inherited cross-package base type `BaseAuditedRecord` is followed cleanly.
    expect(journalV1.referencedTypes.map((r) => r.name)).toContain('BaseAuditedRecord')
    const journalRendered = renderPackageContract(journalV1, { maxChars: 2_000 })
    expect(journalRendered).toContain('403')
    expect(journalRendered).toContain('404')
    expect(journalRendered).toMatch(/non-author.*draft|draft.*404/i)
    expect(journalRendered).not.toContain('\u2014')

    // 3. Installed-version divergence: v2 in wsV2 adds `visibility` and returns `JournalPage`.
    installFixturePkg(wsV2, '@molecule/api-base-records', {
      'package.json': JSON.stringify({
        name: '@molecule/api-base-records',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface BaseAuditedRecord { id: string; createdAt: string; updatedAt: string; }',
      ].join('\n'),
    })
    installFixturePkg(wsV2, '@molecule/api-resource-journal', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-journal',
        version: '2.0.0',
        dependencies: { '@molecule/api-base-records': '1.0.0' },
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { BaseAuditedRecord } from '@molecule/api-base-records';",
        "export interface JournalEntry extends BaseAuditedRecord { slug: string; title: string; visibility: 'private' | 'public'; }",
        'export interface JournalPage { items: JournalEntry[]; nextCursor: string | null; }',
        'export declare function listJournals(opts?: { cursor?: string }): Promise<JournalPage>;',
      ].join('\n'),
    })
    const journalV2 = resolvePackageContract(
      { name: '@molecule/api-resource-journal' },
      { fromDir: wsV2 },
    )
    expect(journalV1.version).toBe('1.0.0')
    expect(journalV2.version).toBe('2.0.0')
    expect(renderPackageContract(journalV2)).toContain('JournalPage')
    expect(renderPackageContract(journalV2)).toContain('nextCursor')

    // 4. Unavailable symbols surface explicit missing_symbol diagnostics with suggestions.
    const unavailable = resolvePackageContract(
      { name: '@molecule/api-resource-journal', symbols: ['deleteJournalEntry'] },
      { fromDir: wsV1 },
    )
    expect(unavailable.symbols).toHaveLength(0)
    expect(unavailable.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'missing_symbol',
          target: 'deleteJournalEntry',
        }),
      ]),
    )
    const unavailableRendered = renderPackageContract(unavailable)
    expect(unavailableRendered).toContain('Missing export: "deleteJournalEntry"')

    // 5. Deduplicating overlapping Quick Start / contract / symbol requests & never truncating examples.
    const normalized = normalizePackageDocRequests([
      { name: '@molecule/app-callout-notes-html', section: 'Quick Start' },
      { name: '@molecule/app-callout-notes-html', section: 'quick start' },
      { name: '@molecule/app-callout-notes-html', symbols: ['renderCalloutNotes'] },
      { name: '@molecule/app-callout-notes-html' },
    ])
    expect(normalized).toHaveLength(1)
    expect(normalized[0]?.sections).toEqual(['Quick Start'])
    expect(normalized[0]?.symbols).toEqual(['renderCalloutNotes'])

    const jointDedup = renderJointDocBatch(
      [
        {
          kind: 'contract',
          contract: reordered,
          docSupplement: {
            renderToBudget: () =>
              ['## Quick Start', '', '```ts', reordered.example!.code, '```'].join('\n'),
          },
        },
      ],
      { maxChars: 4_500 },
    )
    const snippetMatches = jointDedup.match(/renderCalloutNotes\(\{/g) ?? []
    expect(snippetMatches).toHaveLength(1)

    // Sibling batch sharing the exact same Quick Start example renders it at most once.
    const siblingA: PackageContract = {
      ...reordered,
      packageName: '@molecule/app-callout-a',
      importPath: '@molecule/app-callout-a',
    }
    const siblingB: PackageContract = {
      ...reordered,
      packageName: '@molecule/app-callout-b',
      importPath: '@molecule/app-callout-b',
    }
    const siblingBatch = renderPackageContractsBatch([siblingA, siblingB], { maxChars: 5_000 })
    expect((siblingBatch.match(/renderCalloutNotes\(\{/g) ?? []).length).toBeLessThanOrEqual(1)

    // Never truncate executable examples mid-statement across tight budgets.
    for (const cap of [550, 900, 1_400]) {
      const tight = renderPackageContract(reordered, { maxChars: cap })
      expect(tight.length).toBeLessThanOrEqual(cap)
      expect((tight.match(/^```/gm) ?? []).length % 2).toBe(0)
      if (tight.includes('renderCalloutNotes({')) {
        // When included, the entire executable example including its final statement must be intact.
        expect(tight).toContain('calloutScriptTag()')
      }
    }
  })

  it('Wave 29 L1: uses transport safety ceilings when max_chars is omitted, strictly enforces explicit max_chars, prioritizes direct generic aliases and runnable examples, and distinguishes missing vs depth vs budget', () => {
    // 1. Transport safety ceilings replace artificial default truncation caps while strictly honoring explicit max_chars.
    expect(DOC_MAX_CHARS_HARD_CAP).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(CONTRACT_SINGLE_HARD_MAX_CHARS).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(CONTRACT_PROSPECTIVE_BATCH_MAX_CHARS).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(CONTRACT_BATCH_MAX_CHARS).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(CONTRACT_TARGETED_BATCH_DEFAULT_MAX_CHARS).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(CONTRACT_TARGETED_BATCH_HARD_MAX_CHARS).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(DOC_BATCH_HARD_MAX_CHARS).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(CONTRACT_BATCH_HARD_MAX_CHARS).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(clampExplicitDocMaxChars(30_000)).toBe(30_000)
    expect(clampExplicitDocMaxChars(150_000)).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(clampExplicitDocMaxChars(150_000, DOC_BATCH_HARD_MAX_CHARS)).toBe(
      DOC_TRANSPORT_MAX_CHARS,
    )

    const budgetDefaults = {
      defaultSingle: CONTRACT_SINGLE_MAX_CHARS,
      defaultBatch: CONTRACT_BATCH_MAX_CHARS,
      hardSingle: CONTRACT_SINGLE_HARD_MAX_CHARS,
      hardBatch: CONTRACT_BATCH_HARD_MAX_CHARS,
    }

    // Single-entry explicit max_chars is honored cleanly up to the transport ceiling.
    const singleBig = resolveDocBatchBudgets([{ symbols: ['run'] }], 15_600, budgetDefaults)
    expect(singleBig.totalBudget).toBe(15_600)
    expect(singleBig.entryCaps).toEqual([15_600])

    // Bare multi-package batches use the transport safety ceiling when max_chars is omitted.
    for (const count of [2, 4, 6]) {
      const bareBatch = resolveDocBatchBudgets(
        Array.from({ length: count }, () => ({})),
        undefined,
        budgetDefaults,
      )
      expect(bareBatch.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
      expect(bareBatch.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

      const bareProspective = resolveDocBatchBudgets(
        Array.from({ length: count }, () => ({ prospective: true })),
        undefined,
        budgetDefaults,
      )
      expect(bareProspective.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
      expect(bareProspective.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)
    }

    const twoDetailed = resolveDocBatchBudgets(
      [{ symbols: ['a'] }, { symbols: ['b'] }],
      undefined,
      budgetDefaults,
    )
    expect(twoDetailed.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(twoDetailed.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    const fourExplicitContracts = resolveDocBatchBudgets(
      [{ symbols: ['a'] }, { sections: ['Usage'] }, { search: ['retry'] }, { symbols: ['d'] }],
      undefined,
      budgetDefaults,
    )
    expect(fourExplicitContracts.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(fourExplicitContracts.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    const fourDetailed = resolveDocBatchBudgets(
      [{ symbols: ['a'] }, { sections: ['Usage'] }, { search: ['retry'] }, { fullView: true }],
      undefined,
      budgetDefaults,
    )
    expect(fourDetailed.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(fourDetailed.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    // Explicit per-entry maxChars caps are strictly respected.
    const sixPerEntryCaps = resolveDocBatchBudgets(
      [
        { symbols: ['a'], maxChars: 4_500 },
        { symbols: ['b'], maxChars: 4_000 },
        { symbols: ['c'], maxChars: 3_500 },
        { symbols: ['d'], maxChars: 3_500 },
        { symbols: ['e'], maxChars: 3_000 },
        { symbols: ['f'], maxChars: 2_500 },
      ],
      undefined,
      budgetDefaults,
    )
    expect(sixPerEntryCaps.totalBudget).toBe(21_035)
    expect(sixPerEntryCaps.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)
    expect(sixPerEntryCaps.entryCaps).toEqual([4_500, 4_000, 3_500, 3_500, 3_000, 2_500])

    // Explicit outer max_chars and per-entry max_chars are both strictly enforced.
    const rawOuter15k = resolveReadPackageDocRawInputs({
      max_chars: 15_600,
      packages: [
        { name: '@acme/one', symbols: ['fnA'], view: 'full' },
        { name: '@acme/two', symbols: ['fnB'], max_chars: 3_200 },
      ],
    })
    expect(rawOuter15k.ok).toBe(true)
    if (rawOuter15k.ok) {
      const norm = normalizePackageDocRequests(rawOuter15k.inputs)
      const resolved = resolveDocBatchBudgets(norm, 15_600, budgetDefaults)
      expect(resolved.totalBudget).toBe(15_600)
      expect(resolved.serializedCap).toBe(15_600)
      expect(resolved.entryCaps).toEqual([undefined, 3_200])
    }

    // 2. Direct generic type aliases (like `type QuerySource<T> = T;`) survive inside 2,000 chars
    //    BEFORE general runtime prose, even when referenced at depth 2 behind a mapped input type.
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/query-hooks', {
      'package.json': JSON.stringify({
        name: '@acme/query-hooks',
        version: '2.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export type QuerySource<T> = T;',
        'export type QueryInputs<Values> = { readonly [K in keyof Values]: QuerySource<Values[K]>; };',
        'export interface QueryRoute { readonly canLoad: boolean; readonly pageSize: number; readonly offset: number; readonly filters: Record<string, string | undefined>; }',
        'export interface QueryState<T> { data: T | undefined; status: QueryPhase; error: Error | undefined; isFetching: boolean; updatedAt: number | undefined; }',
        "export type QueryPhase = 'idle' | 'loading' | 'success' | 'error';",
        'export interface QueryHookResult<T> extends QueryState<T> { isLoading: boolean; refetch: () => Promise<QueryState<T>>; }',
        'export interface QueryRequestOptions<T> { key: readonly unknown[]; fetch: () => Promise<T>; staleMs?: number; gcMs?: number; enabled?: boolean; principal?: string; keepPreviousData?: boolean; }',
        'export declare function useCatalogList<T, Values extends { viewer: string | null }>(route: QueryRoute, inputs: QueryInputs<Values>, build: (values: Values) => QueryRequestOptions<T>): QueryHookResult<T>;',
      ].join('\n'),
      'README.md': [
        '# @acme/query-hooks',
        '',
        '## Behavioral Guarantees',
        '- General overview note A: caches responses per principal and clears stale entries asynchronously after unmount across every mounted tree observer.',
        '- General overview note B: background retries back off exponentially while preserving previously rendered pagination results across route transitions.',
        '- General overview note C: hydration seeds state synchronously on initial render before scheduling a quiet freshness verification pass.',
      ].join('\n'),
    })

    const aliasContract = resolvePackageContract(
      { name: '@acme/query-hooks', symbols: ['useCatalogList'] },
      { fromDir: ws },
    )
    const aliasRendered = renderPackageContract(aliasContract, { maxChars: 1_550 })
    expect(aliasRendered.length).toBeLessThanOrEqual(1_550)
    expect(aliasRendered).toContain('function useCatalogList')
    expect(aliasRendered).toContain('type QuerySource<T> = T;')
    expect(aliasRendered).toContain("type QueryPhase = 'idle' | 'loading' | 'success' | 'error';")
    expect(aliasRendered).not.toContain('\u2014')

    // 3. Complete runnable Quick Start examples are prioritized BEFORE Topics prose, JSDoc blurbs,
    //    and framework plumbing types (`MoleculeRequest`, `MoleculeResponse`).
    installFixturePkg(ws, '@acme/http-resource', {
      'package.json': JSON.stringify({
        name: '@acme/http-resource',
        version: '1.3.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface MoleculeRequest { method: string; path: string; headers: Record<string, string>; body: unknown; query: Record<string, string>; params: Record<string, string>; ip: string; }',
        'export interface MoleculeResponse { status(code: number): MoleculeResponse; json(payload: unknown): void; send(body: string): void; setHeader(name: string, value: string): void; }',
        'export interface WidgetRecord { id: string; title: string; }',
        'export interface DeepWidgetMeta { revision: number; checksum: string; auditTrail: string[]; ownerRegion: string; }',
        'export interface WidgetDetail extends WidgetRecord { meta: DeepWidgetMeta; }',
        'export declare function createWidget(title: string): Promise<WidgetDetail>;',
        'export declare function handleWidget(req: MoleculeRequest, res: MoleculeResponse): Promise<void>;',
      ].join('\n'),
      'README.md': [
        '# @acme/http-resource',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { createWidget } from '@acme/http-resource'",
        "const created = await createWidget('Compass')",
        'console.log(created.id)',
        '```',
        '',
        '## Installation',
        '',
        'Install details.',
        '',
        '## Advanced Tuning',
        '',
        'Tuning details.',
      ].join('\n'),
    })

    const exContract = resolvePackageContract({ name: '@acme/http-resource' }, { fromDir: ws })
    // Budget large enough for declarations + runnable example, but too tight for example + plumbing + Topics.
    const exRendered = renderPackageContract(exContract, { maxChars: 650 })
    expect(exRendered.length).toBeLessThanOrEqual(650)
    expect(exRendered).toContain("const created = await createWidget('Compass')")
    expect(exRendered).toContain('console.log(created.id)')
    expect(exRendered).not.toContain('interface MoleculeRequest')
    expect(exRendered).not.toContain('Topics:')
    expect(exRendered).not.toContain('\u2014')

    // 4. Unmistakable three-way distinction between missing export, depth truncation, and budget omission
    //    (with exact continuation call naming omitted targets, and zero duplicated continuation in mixed batches).
    installFixturePkg(ws, '@acme/deep-ledger', {
      'package.json': JSON.stringify({
        name: '@acme/deep-ledger',
        version: '3.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface Level3Leaf { leafCode: string; leafWeight: number; }',
        'export interface Level2Node { leaf: Level3Leaf; label: string; auditHash: string; regionTag: string; batchRef: string; externalKey: string; notesText: string; correlationId: string; traceSpan: string; ledgerPartition: string; verifiedAt: string; }',
        'export interface Level1Root { node: Level2Node; accountId: string; amountCents: number; currency: string; memo: string; referenceCode: string; postingDate: string; ledgerBook: string; costCenter: string; }',
        'export interface SecondaryReport { reportId: string; rows: string[]; generatedAt: string; summaryText: string; periodStart: string; periodEnd: string; totalsJson: string; preparedBy: string; }',
        'export declare function recordEntry(input: Level1Root): Promise<Level1Root>;',
        'export declare function buildLedgerReport(accountId: string): Promise<SecondaryReport>;',
      ].join('\n'),
    })

    // Default depth resolves full transitive closure including Level3Leaf with zero depth truncation.
    const triFullContract = resolvePackageContract(
      {
        name: '@acme/deep-ledger',
        symbols: ['recordEntry', 'buildLedgerReport', 'missingLedgerExport'],
      },
      { fromDir: ws },
    )
    expect(triFullContract.diagnostics.some((d) => d.code === 'depth_limit')).toBe(false)
    expect(triFullContract.referencedTypes.some((t) => t.name === 'Level3Leaf')).toBe(true)

    // Explicit maxDepth: 2 enforces depth_limit cleanly and distinguishes missing vs depth vs budget.
    const triContract = resolvePackageContract(
      {
        name: '@acme/deep-ledger',
        symbols: ['recordEntry', 'buildLedgerReport', 'missingLedgerExport'],
        maxDepth: 2,
      },
      { fromDir: ws },
    )
    expect(triContract.diagnostics.some((d) => d.code === 'missing_symbol')).toBe(true)
    expect(triContract.diagnostics.some((d) => d.code === 'depth_limit')).toBe(true)

    const triTight = renderPackageContract(triContract, { maxChars: 620, toolStyle: 'mcp' })
    expect(triTight.length).toBeLessThanOrEqual(620)
    // Distinct missing export marker
    expect(triTight).toContain('Missing export: "missingLedgerExport"')
    // Distinct depth truncation marker (Level3Leaf is at depth 3 > maxDepth 2)
    expect(triTight).toContain('Depth truncation')
    expect(triTight).toContain('Level3Leaf')
    // Distinct budget omission marker
    expect(triTight).toMatch(/Omitted.*\(budget\)/)
    expect(triTight).not.toContain('\u2014')

    // Medium budget (>= 1,000 chars for full footers) where Level2Node is omitted for budget:
    // exact continuation names `Level2Node` (not "<symbol>").
    const triMedium = renderPackageContract(triContract, { maxChars: 1_000, toolStyle: 'mcp' })
    expect(triMedium.length).toBeLessThanOrEqual(1_000)
    expect(triMedium).toContain('Missing export: "missingLedgerExport"')
    expect(triMedium).toContain('Depth truncation (depth 2):')
    expect(triMedium).toContain('Omitted referenced types (budget): Level2Node.')
    expect(triMedium).toContain('symbols: ["Level2Node"]')
    expect(triMedium).not.toContain('symbols: ["<symbol>"]')

    // Mixed 1-contract + 1-doc joint batch emits ONE consolidated continuation (never duplicated inline).
    const jointMixed = renderJointDocBatch(
      [
        { kind: 'contract', contract: triContract },
        {
          kind: 'doc',
          short: '@acme/guide',
          estimatedChars: 80,
          renderToBudget: () => 'Compact guide note.',
        },
      ],
      { maxChars: 900, toolStyle: 'mcp' },
    )
    expect((jointMixed.match(/read_package_doc\(/g) ?? []).length).toBeLessThanOrEqual(1)
    expect(jointMixed).not.toContain('\u2014')
  })

  it('Wave 29b: resolves inherited interface members (real @molecule/app-ui UIClassMap and synthetic ChildConfig extends BaseConfig)', () => {
    const workspaceRoot = dirname(process.cwd())
    const appUiRoot = join(workspaceRoot, 'node_modules', '@molecule', 'app-ui')
    if (fs.existsSync(appUiRoot)) {
      const uiContract = resolvePackageContract(
        { name: '@molecule/app-ui', symbols: ['UIClassMap'] },
        { fromDir: workspaceRoot },
      )
      const uiSym = uiContract.symbols.find((s) => s.name === 'UIClassMap')
      expect(uiSym).toBeDefined()
      expect(uiSym?.inheritedGroups?.length).toBeGreaterThanOrEqual(2)
      const primitivesGroup = uiSym?.inheritedGroups?.find(
        (g) => g.parentName === 'UIClassMapPrimitives',
      )
      expect(primitivesGroup).toBeDefined()
      expect(primitivesGroup?.methodNames).toEqual(expect.arrayContaining(['sp', 'maxW', 'when']))

      const renderedUi = renderPackageContract(uiContract, { maxChars: 2_000 })
      expect(renderedUi.length).toBeLessThanOrEqual(2_000)
      expect(renderedUi).toContain('interface UIClassMap extends')
      expect(renderedUi).toContain('Inherited members (UIClassMap):')
      expect(renderedUi).toContain('From `UIClassMapPrimitives`')
      for (const token of ['flex', 'grid', 'sp', 'maxW', 'textMuted', 'surface', 'when']) {
        expect(renderedUi, `UIClassMap summary surfaces ${token}`).toMatch(
          new RegExp(`\\b${token}\\b`),
        )
      }
      expect(renderedUi).not.toContain('\u2014')

      // Explicit inherited members on UIClassMap keep exact overloaded signatures (never `sp: sp`)
      // and follow option unions like SpacingProperty / SpacingScale / StyleCondition.
      const uiMembers = resolvePackageContract(
        { name: '@molecule/app-ui', symbols: ['UIClassMap'], members: ['sp', 'maxW', 'when'] },
        { fromDir: workspaceRoot },
      )
      const renderedMembers = renderPackageContract(uiMembers, { maxChars: 2_500 })
      expect(renderedMembers.length).toBeLessThanOrEqual(2_500)
      expect(renderedMembers).toContain('sp: (property: SpacingProperty')
      expect(renderedMembers).toContain('overrides: SpacingOverrides')
      expect(renderedMembers).not.toMatch(/\bsp:\s*sp\b/)
      expect(renderedMembers).toContain('maxW: (value: MaxWidthScale | Length) => string')
      expect(renderedMembers).toContain('when: (condition: StyleCondition) => UIClassMapPrimitives')
      expect(renderedMembers).toContain('type SpacingProperty =')
      expect(renderedMembers).toContain('interface StyleCondition')
      expect(renderedMembers).not.toContain('\u2014')
    }

    // General counterexample: unrelated synthetic inherited interface (`ChildConfig extends BaseConfig`)
    // with multi-level inheritance, generic ancestor instantiation, option unions, and child overrides.
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/service-config', {
      'package.json': JSON.stringify({
        name: '@acme/service-config',
        version: '2.1.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "export type RetryStrategy = 'exponential' | 'linear' | 'none';",
        'export interface RootAuditConfig {',
        '  readonly traceEnabled: boolean;',
        '  flushTrace(): Promise<void>;',
        '}',
        'export interface BaseConfig<TContext = string> extends RootAuditConfig {',
        '  host: string;',
        '  port: number;',
        '  retryMode?: RetryStrategy;',
        '  connect(ctx: TContext): Promise<boolean>;',
        '  describe(): string;',
        '}',
        'export interface ChildConfig extends BaseConfig<{ tenantId: string }> {',
        '  serviceName: string;',
        '  /** Overridden on child to narrow return type. */',
        '  describe(): `svc:${string}`;',
        '}',
      ].join('\n'),
    })

    const childContract = resolvePackageContract(
      { name: '@acme/service-config', symbols: ['ChildConfig'] },
      { fromDir: ws },
    )
    const childSym = childContract.symbols.find((s) => s.name === 'ChildConfig')
    expect(childSym?.inheritedGroups?.map((g) => g.parentName)).toEqual(
      expect.arrayContaining(['BaseConfig', 'RootAuditConfig']),
    )
    const baseGroup = childSym?.inheritedGroups?.find((g) => g.parentName === 'BaseConfig')
    expect(baseGroup?.propertyNames).toEqual(expect.arrayContaining(['host', 'port', 'retryMode']))
    expect(baseGroup?.methodNames).toContain('connect')
    // Overridden `describe` belongs to ChildConfig and must not be duplicated in BaseConfig inherited group.
    expect(baseGroup?.methodNames).not.toContain('describe')

    const renderedChild = renderPackageContract(childContract, { maxChars: 2_000 })
    expect(renderedChild.length).toBeLessThanOrEqual(2_000)
    expect(renderedChild).toContain('interface ChildConfig extends BaseConfig')
    expect(renderedChild).toContain('Inherited members (ChildConfig):')
    expect(renderedChild).toContain('From `BaseConfig`')
    expect(renderedChild).toContain('host: string')
    expect(renderedChild).toContain('retryMode?: RetryStrategy')
    expect(renderedChild).toContain('connect: (ctx: { tenantId: string; }) => Promise<boolean>')
    expect(renderedChild).toContain('From `RootAuditConfig`')
    expect(renderedChild).toContain('flushTrace(): Promise<void>')
    expect(renderedChild).toContain("type RetryStrategy = 'exponential' | 'linear' | 'none'")
    expect(renderedChild).not.toContain('\u2014')
  })

  it('Wave 29b: reshapes L1 batch budgets (8k-10k explicit default, 15.6k full/explicit, never inflates compact) and preserves runnable Quick Starts across a realistic 5-package batch', () => {
    const budgetDefaults = {
      defaultSingle: CONTRACT_SINGLE_MAX_CHARS,
      hardSingle: CONTRACT_SINGLE_HARD_MAX_CHARS,
      defaultBatch: CONTRACT_BATCH_MAX_CHARS,
      defaultExplicitBatch: CONTRACT_EXPLICIT_BATCH_DEFAULT_MAX_CHARS,
      hardBatch: CONTRACT_BATCH_HARD_MAX_CHARS,
    }

    // Omitted max_chars uses transport ceilings without padding compact packages; explicit max_chars is strictly honored.
    const twoTargeted = resolveDocBatchBudgets(
      [{ symbols: ['a'] }, { symbols: ['b'] }],
      undefined,
      budgetDefaults,
    )
    expect(twoTargeted.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(twoTargeted.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)
    const fiveSpec = [
      { name: '@molecule/api-text-provenance', symbols: ['createPublishedProvenance'] },
      { name: '@molecule/app-margin-notes-html', symbols: ['renderMarginNotes'] },
      { name: '@molecule/api-resource-article', symbols: ['createArticleRouter'] },
      { name: '@molecule/app-ui', symbols: ['UIClassMap'] },
      { name: '@molecule/app-query-react', symbols: ['useQuery'] },
    ]
    const fiveBudgets = resolveDocBatchBudgets(
      fiveSpec.map((s) => ({ symbols: s.symbols })),
      undefined,
      budgetDefaults,
    )
    expect(fiveBudgets.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(fiveBudgets.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)
    expect(
      resolveDocBatchBudgets(
        fiveSpec.map((s) => ({ symbols: s.symbols })),
        15_600,
        budgetDefaults,
      ).totalBudget,
    ).toBe(15_600)
    expect(
      resolveDocBatchBudgets(
        fiveSpec.map((s) => ({ symbols: s.symbols })),
        15_600,
        { ...budgetDefaults, explicitContinuation: true },
      ).totalBudget,
    ).toBe(15_600)
    expect(
      resolveDocBatchBudgets(
        fiveSpec.map((s) => ({ symbols: s.symbols, requiredFloor: 4_500 })),
        undefined,
        { ...budgetDefaults, explicitContinuation: true },
      ).totalBudget,
    ).toBe(DOC_TRANSPORT_MAX_CHARS)

    // Compact packages are never inflated to consume max_chars.
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/tiny-util', {
      'package.json': JSON.stringify({
        name: '@acme/tiny-util',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function clampCount(n: number, max: number): number;\n',
    })
    const tiny = resolvePackageContract(
      { name: '@acme/tiny-util', symbols: ['clampCount'] },
      { fromDir: ws },
    )
    const tinyRendered = renderPackageContract(tiny, { maxChars: 7_800 })
    expect(tinyRendered.length).toBeLessThan(400)
    expect(tinyRendered).toContain('function clampCount(n: number, max: number): number;')

    // Replay realistic 5-package contract batch against workspace-installed @molecule/* packages.
    const workspaceRoot = dirname(process.cwd())
    const allInstalled = fiveSpec.every((s) =>
      fs.existsSync(join(workspaceRoot, 'node_modules', ...s.name.split('/'))),
    )
    if (allInstalled) {
      const contracts = fiveSpec.map((s) =>
        resolvePackageContract({ name: s.name, symbols: s.symbols }, { fromDir: workspaceRoot }),
      )
      const rendered = renderPackageContractsBatch(contracts, {
        maxChars: fiveBudgets.totalBudget,
        entryMaxChars: fiveBudgets.entryCaps,
      })
      expect(rendered.length).toBeLessThanOrEqual(fiveBudgets.totalBudget)
      expect(rendered).not.toContain('\u2014')

      // Every requested symbol signature survives.
      expect(rendered).toContain('createPublishedProvenance(')
      expect(rendered).toContain('renderMarginNotes(')
      expect(rendered).toContain('createArticleRouter:')
      expect(rendered).toContain('interface UIClassMap extends')
      expect(rendered).toContain('function useQuery')

      // Inherited UIClassMap primitives are surfaced inside the batch.
      for (const token of ['flex', 'grid', 'sp', 'maxW', 'textMuted', 'surface', 'when']) {
        expect(rendered, `5-pkg batch surfaces UIClassMap.${token}`).toMatch(
          new RegExp(`\\b${token}\\b`),
        )
      }

      // Wave 30: targeted symbol batches omit unrelated Quick Start examples to keep targeted
      // contracts focused on the requested declarations and their necessary direct types.
      expect(rendered).not.toContain('Example:')
      expect(rendered).not.toContain('Examples omitted for budget')

      // Bare first-read contracts of those same packages preserve runnable Quick Starts cleanly.
      const bareContracts = fiveSpec
        .slice(0, 3)
        .map((s) => resolvePackageContract({ name: s.name }, { fromDir: workspaceRoot }))
      const renderedBare = renderPackageContractsBatch(bareContracts, {
        maxChars: CONTRACT_EXPLICIT_BATCH_DEFAULT_MAX_CHARS,
      })
      expect(renderedBare.length).toBeLessThanOrEqual(CONTRACT_EXPLICIT_BATCH_DEFAULT_MAX_CHARS)
      const bareWithExamples = bareContracts.filter((c) => Boolean(c.example))
      expect(bareWithExamples.length).toBeGreaterThanOrEqual(2)
      let bareIncluded = 0
      for (const c of bareWithExamples) {
        if (renderedBare.includes(c.example!.code.slice(0, 40))) bareIncluded++
      }
      expect(bareIncluded).toBeGreaterThanOrEqual(1)

      // Explicit tight budgets still report omissions honestly (never silently dropped).
      const renderedTight = renderPackageContractsBatch(contracts, { maxChars: 5_000 })
      expect(renderedTight.length).toBeLessThanOrEqual(5_000)
      expect(renderedTight).toMatch(/Omitted.*\(budget\)|Depth truncation/)
    }
  })

  it('Wave 32: ranks PascalCase type/interface suffix matches ahead of camelCase helpers (ClassMap -> UIClassMap #1)', () => {
    const candidates = [
      { name: 'getClassMap', kind: 'function' as const },
      { name: 'hasClassMap', kind: 'function' as const },
      { name: 'setClassMap', kind: 'function' as const },
      { name: 'UIClassMap', kind: 'interface' as const },
      { name: 'UIClassMapPrimitives', kind: 'interface' as const },
    ]
    const ranked = rankMissingSymbolCandidates('ClassMap', candidates, 5)
    expect(ranked[0]?.name).toBe('UIClassMap')
    expect(ranked[1]?.name).toBe('UIClassMapPrimitives')

    // String-only `findClosestSymbols` (without kind metadata) also ranks PascalCase suffix match #1.
    const closest = findClosestSymbols(
      'ClassMap',
      ['getClassMap', 'hasClassMap', 'setClassMap', 'UIClassMap'],
      3,
    )
    expect(closest[0]).toBe('UIClassMap')

    // Counterexample: PascalCase component query ranks component ahead of Props interface and camelCase getter.
    const headerRanked = rankMissingSymbolCandidates(
      'Header',
      [
        { name: 'getHeader', kind: 'function' },
        { name: 'AppHeaderProps', kind: 'interface' },
        { name: 'AppHeader', kind: 'component' },
      ],
      3,
    )
    expect(headerRanked[0]?.name).toBe('AppHeader')

    // End-to-end contract resolution on an installed fixture package.
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/app-ui', {
      'package.json': JSON.stringify({
        name: '@molecule/app-ui',
        version: '1.4.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface UIClassMap { button: (opts?: { size?: "sm" | "md" }) => string; card: string; }',
        'export declare function getClassMap(): UIClassMap;',
        'export declare function hasClassMap(): boolean;',
        'export declare function setClassMap(map: UIClassMap): void;',
      ].join('\n'),
    })
    const contract = resolvePackageContract(
      { name: '@molecule/app-ui', symbols: ['ClassMap'] },
      { fromDir: ws },
    )
    const rendered = renderPackageContract(contract)
    expect(rendered).toContain('Missing export: "ClassMap" (closest: UIClassMap')
    expect(rendered).toContain('interface UIClassMap')
    expect(rendered).not.toContain('\u2014')
  })

  it('Wave 32: resolves missing symbols across installed @molecule/* packages first and falls back to registry exports', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/app-ui-react', {
      'package.json': JSON.stringify({
        name: '@molecule/app-ui-react',
        version: '1.2.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function Button(props: { label: string }): unknown;\n',
    })
    installFixturePkg(ws, '@molecule/app-query-react', {
      'package.json': JSON.stringify({
        name: '@molecule/app-query-react',
        version: '1.5.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': "export * from './components.js';\n",
      'dist/components.d.ts': [
        'export interface QueryContentProps<T> { data?: T; loading?: boolean; error?: Error | null; }',
        'export declare function QueryContent<T>(props: QueryContentProps<T>): unknown;',
      ].join('\n'),
    })

    const owners = resolveMissingSymbolOwners(
      ['QueryContent', 'RegistryOnlyWidget'],
      '@molecule/app-ui-react',
      {
        fromDir: ws,
        registryPackages: {
          '@molecule/app-query-react': {
            exports: ['QueryContent'],
            framework: 'react',
            stack: 'app',
          },
          '@molecule/app-query-vue': { exports: ['QueryContent'], framework: 'vue', stack: 'app' },
          '@molecule/app-widgets-react': {
            exports: ['RegistryOnlyWidget'],
            framework: 'react',
            stack: 'app',
          },
        },
      },
    )
    expect(owners.QueryContent?.[0]).toMatchObject({
      packageName: '@molecule/app-query-react',
      importPath: '@molecule/app-query-react',
      version: '1.5.0',
      source: 'installed',
    })
    expect(owners.RegistryOnlyWidget?.[0]).toMatchObject({
      packageName: '@molecule/app-widgets-react',
      importPath: '@molecule/app-widgets-react',
      source: 'prospective',
    })

    // Contract resolution immediately points to `@molecule/app-query-react` instead of fuzzy same-package guesses.
    const contract = resolvePackageContract(
      { name: '@molecule/app-ui-react', symbols: ['QueryContent'] },
      { fromDir: ws },
    )
    const rendered = renderPackageContract(contract, { toolStyle: 'mcp' })
    expect(rendered).toContain("exported by '@molecule/app-query-react'")
    expect(rendered).toContain('"view":"types"')
    expect(rendered).toContain('"symbols":["QueryContent"]')
    expect(rendered).not.toContain('\u2014')
  })

  it('Wave 32: view: "types" prints comment-stripped AST declarations, behavior block, cross-subpath hits, and version-bound continuations without mid-block slicing', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@molecule/api-ledger', {
      'package.json': JSON.stringify({
        name: '@molecule/api-ledger',
        version: '2.4.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './http': { types: './dist/http.d.ts', import: './dist/http.js' },
        },
      }),
      'README.md': [
        '# @molecule/api-ledger',
        '',
        '## Behavioral Guarantees',
        '',
        '- Ledger writes default to strict mode and throw on duplicate idempotency keys.',
      ].join('\n'),
      'dist/index.d.ts': [
        "export * from './types.js';",
        '/**',
        ' * Record a ledger entry with optional currency override.',
        ' * @default currency "USD"',
        ' * @throws Error when amount is negative.',
        ' */',
        'export declare function recordEntry(input: LedgerEntryInput): Promise<LedgerEntry>;',
        'export declare function recordEntry(inputs: readonly LedgerEntryInput[]): Promise<LedgerEntry[]>;',
      ].join('\n'),
      'dist/types.d.ts': [
        '/** Base audited entity with timestamp metadata. */',
        'export interface AuditedRecord { readonly id: string; createdAt: string; }',
        "export type LedgerStatus = 'pending' | 'posted' | 'void';",
        '/** Input payload for creating a ledger entry. */',
        'export interface LedgerEntryInput {',
        '  /** Account code. */',
        '  accountId: string;',
        '  amountCents: number;',
        '  status?: LedgerStatus;',
        '}',
        'export interface LedgerEntry extends AuditedRecord {',
        '  accountId: string;',
        '  amountCents: number;',
        '  status: LedgerStatus;',
        '}',
        ...Array.from(
          { length: 14 },
          (_, i) =>
            `export interface ExtraLedgerShape${i} { ${Array.from({ length: 8 }, (__, j) => `field_${i}_${j}?: string;`).join(' ')} }`,
        ),
      ].join('\n'),
      'dist/http.d.ts': [
        'export interface LedgerRouterOptions { basePath?: string; strict?: boolean; }',
        'export declare function createLedgerRouter(options?: LedgerRouterOptions): { mount(): void };',
      ].join('\n'),
    })

    // Direct AST indexer strips all JSDoc comments while keeping overloads and literal unions.
    const indexed = indexCommentFreeDeclarations([
      {
        path: 'dist/index.d.ts',
        text: '/** Doc comment */\nexport declare function ping(a: string): void;\nexport declare function ping(a: number): number;\n',
      },
    ])
    expect(indexed.byName.get('ping')?.statements).toHaveLength(2)
    expect(indexed.byName.get('ping')?.statements.join('\n')).not.toContain('Doc comment')

    // Targeted `view: "types"` returns overloads, referenced types, cross-subpath hit, and behavior block cleanly.
    const targeted = resolvePackageTypesView(
      {
        name: '@molecule/api-ledger',
        symbols: ['recordEntry', 'createLedgerRouter'],
        toolStyle: 'mcp',
      },
      { fromDir: ws },
    )
    expect(targeted.found).toBe(true)
    expect(targeted.deliveredSymbols).toEqual(['recordEntry', 'createLedgerRouter'])
    expect(targeted.remainingSymbols).toEqual([])
    expect(targeted.resolvedSubpaths?.createLedgerRouter).toBe('@molecule/api-ledger/http')
    expect(Buffer.byteLength(targeted.doc, 'utf8')).toBeLessThanOrEqual(DOC_ALLOWANCE_TYPES_VIEW)
    expect(targeted.doc).toContain('export declare function recordEntry(input: LedgerEntryInput)')
    expect(targeted.doc).toContain(
      'export declare function recordEntry(inputs: readonly LedgerEntryInput[])',
    )
    expect(targeted.doc).toContain("// import from '@molecule/api-ledger/http'")
    expect(targeted.doc).toContain('### Behavior & wiring')
    expect(targeted.doc).toContain('strict mode')
    expect(targeted.doc).toContain('### Referenced types')
    expect(targeted.doc).toContain("export type LedgerStatus = 'pending' | 'posted' | 'void';")
    expect(targeted.doc).not.toContain('/**')
    expect(targeted.doc).not.toContain('\u2014')

    // Bare `view: "types"` under tight budget emits exact `deliveredSymbols`, `remainingSymbols`,
    // and version-bound continuation WITHOUT slicing any declaration mid-block.
    const page1 = resolvePackageTypesView(
      { name: '@molecule/api-ledger', maxChars: 1_800, toolStyle: 'mcp' },
      { fromDir: ws },
    )
    expect(page1.deliveredSymbols.length).toBeGreaterThan(0)
    expect(page1.remainingSymbols.length).toBeGreaterThan(0)
    expect(page1.truncated).toBe(true)
    expect(page1.nextRequest).toMatchObject({
      name: '@molecule/api-ledger',
      view: 'types',
      version: '2.4.0',
    })
    expect(Buffer.byteLength(page1.doc, 'utf8')).toBeLessThanOrEqual(1_800)
    // Verify every TS code block parses with 0 syntax diagnostics (zero mid-block slicing).
    const fenceRe = /```ts\n([\s\S]*?)```/g
    let fm: RegExpExecArray | null
    while ((fm = fenceRe.exec(page1.doc)) !== null) {
      const sf = ts.createSourceFile('check.d.ts', fm[1]!, ts.ScriptTarget.Latest, false)
      const diags = (sf as ts.SourceFile & { parseDiagnostics?: readonly ts.Diagnostic[] })
        .parseDiagnostics
      expect(diags ?? []).toEqual([])
    }

    // Continuing with a stale version triggers an explicit version-change note while serving current version.
    const page2 = resolvePackageTypesView(
      {
        name: '@molecule/api-ledger',
        symbols: page1.remainingSymbols.slice(0, 4),
        version: '2.3.0',
        toolStyle: 'mcp',
      },
      { fromDir: ws },
    )
    expect(page2.doc).toContain('Installed version changed from 2.3.0 to 2.4.0')
    expect(page2.deliveredSymbols).toEqual(page1.remainingSymbols.slice(0, 4))

    // Unavailable subpath never falls back to root declarations.
    const missingSub = resolvePackageTypesView(
      { name: '@molecule/api-ledger/nope', toolStyle: 'mcp' },
      { fromDir: ws },
    )
    expect(missingSub.found).toBe(false)
    expect(missingSub.missingSubpath).toBe('./nope')
    expect(missingSub.doc).toContain('Available subpaths: ., ./http')

    // Budget helper allocates 9,600 doc / 12,000 serialized bytes for single `view: "types"`.
    const typesBudget = resolveDocBatchBudgets([{ typesView: true }], undefined)
    expect(typesBudget.totalBudget).toBe(DOC_ALLOWANCE_TYPES_VIEW)
    expect(typesBudget.serializedCap).toBe(DOC_SERIALIZED_TYPES_SINGLE_BYTES)
  })

  it('Wave 33: prioritizes requested-symbol defaults, outputs, and error contracts ahead of verbose generic module prose in both view: "types" and targeted contract reads', () => {
    const ws = makeWorkspace()
    const longGenericBullets = Array.from(
      { length: 8 },
      (_, i) =>
        ` * - **General note ${i + 1}:** standard organizational workflow background guidance covering deployment cadence, monitoring checklists, and team handoff conventions across environments.`,
    ).join('\n')

    installFixturePkg(ws, '@molecule/api-digest-pipeline', {
      'package.json': JSON.stringify({
        name: '@molecule/api-digest-pipeline',
        version: '1.2.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
        },
      }),
      'dist/index.d.ts': [
        '/**',
        ' * Digest pipeline package.',
        ' *',
        ' * ### Key Contracts',
        ' *',
        longGenericBullets,
        ' */',
        '/**',
        ' * Groups input documents with default threshold minWords: 40 non-heading prose words',
        ' * and emits digest.json unconditionally while emitting client.js conditionally.',
        ' * @throws Error when input documents contain duplicate IDs.',
        ' */',
        'export declare function compileDigest(docs: readonly string[]): { count: number; files: Record<string, string> };',
        'export declare function listDigestPresets(): readonly string[];',
      ].join('\n'),
      'README.md': [
        '# @molecule/api-digest-pipeline',
        '',
        'Digest pipeline.',
        '',
        '## Behavioral Guarantees',
        '',
        ...Array.from(
          { length: 6 },
          (_, i) =>
            `- Generic operational note ${i + 1}: teams maintain consistent changelog review schedules across releases.`,
        ),
      ].join('\n'),
    })

    // 1. Targeted `view: "types"` under tight budget puts `compileDigest`'s own behavioral notes FIRST.
    const typesRes = resolvePackageTypesView(
      {
        name: '@molecule/api-digest-pipeline',
        symbols: ['compileDigest'],
        maxChars: 1_800,
        toolStyle: 'mcp',
      },
      { fromDir: ws },
    )
    expect(typesRes.found).toBe(true)
    expect(typesRes.doc).toContain('### Behavior & wiring')
    expect(typesRes.doc).toContain('compileDigest:')
    expect(typesRes.doc).toContain('minWords: 40')
    expect(typesRes.doc).toContain('digest.json')
    expect(typesRes.doc).toContain('duplicate IDs')
    expect(typesRes.doc).not.toContain('\u2014')
    expect(Buffer.byteLength(typesRes.doc, 'utf8')).toBeLessThanOrEqual(1_800)

    // 2. Targeted `view: "contract"` also surfaces requested-symbol behavior FIRST ahead of generic prose.
    const contract = resolvePackageContract(
      { name: '@molecule/api-digest-pipeline', symbols: ['compileDigest'] },
      { fromDir: ws },
    )
    expect(contract.behaviorNotes?.[0]).toContain('compileDigest:')
    const rendered = renderPackageContract(contract, { maxChars: 1_600 })
    expect(rendered).toContain('compileDigest:')
    expect(rendered).toContain('minWords: 40')
    expect(rendered).not.toContain('\u2014')
  })

  it('W40-07: handles cyclic types, explicit members omission continuation, mismatched versions, repeated package subpaths, and never marks omitted or clamped symbols as seen', () => {
    const ws = makeWorkspace()

    // 1. Cyclic types + generic alias + overloads under constrained batch.
    installFixturePkg(ws, '@acme/graph-cycle', {
      'package.json': JSON.stringify({
        name: '@acme/graph-cycle',
        version: '1.3.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './extra': { types: './dist/extra.d.ts', import: './dist/extra.js' },
        },
      }),
      'dist/index.d.ts': [
        'export type CycleResult<T> = { ok: true; value: T } | { ok: false; error: string };',
        'export interface GraphNode { id: string; parent?: GraphNode; edges: GraphEdge[]; }',
        'export interface GraphEdge { from: GraphNode; to: GraphNode; weight: number; }',
        'export declare function walkGraph(root: GraphNode): CycleResult<GraphNode[]>;',
        'export declare function walkGraph(root: GraphNode, maxDepth: number): CycleResult<GraphNode[]>;',
        'export declare function extraGraphHelper(n: number): number;',
      ].join('\n'),
      'dist/extra.d.ts': [
        'export interface ExtraNodeMeta { label: string; depth: number; }',
        'export declare function annotateNode(id: string, meta: ExtraNodeMeta): string;',
        'export declare function extraUtilA(): void;',
        'export declare function extraUtilB(): void;',
      ].join('\n'),
    })

    // 2. Explicit members omission + mismatched request-local version.
    installFixturePkg(ws, '@acme/widget-members', {
      'package.json': JSON.stringify({
        name: '@acme/widget-members',
        version: '2.4.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface WidgetApi {',
        '  render: (target: string, options: { width: number; height: number; padding: number }) => string;',
        '  measure: (target: string, options: { includeMargin: boolean; dpr: number }) => { w: number; h: number };',
        '  destroy: (target: string, options: { keepDom: boolean; flush: boolean }) => void;',
        '  reset: (target: string, options: { clearCache: boolean; notify: boolean }) => void;',
        '}',
      ].join('\n'),
    })

    const cGraphRoot = resolvePackageContract({ name: '@acme/graph-cycle' }, { fromDir: ws })
    const cGraphExtra = resolvePackageContract(
      { name: '@acme/graph-cycle', subpath: './extra' },
      { fromDir: ws },
    )
    const cWidget = resolvePackageContract(
      {
        name: '@acme/widget-members',
        symbols: ['WidgetApi'],
        members: ['render', 'measure', 'destroy', 'reset'],
      },
      { fromDir: ws },
    )

    // Render cyclic + repeated subpath + explicit members under a tight cap where some members/siblings omit.
    const detailed = renderPackageContractsBatchDetailed([cGraphRoot, cGraphExtra, cWidget], {
      maxChars: 960,
      toolStyle: 'mcp',
      requestMeta: [
        { version: '1.3.0', subpath: '.', view: 'contract' },
        { version: '1.3.0', subpath: './extra', view: 'contract' },
        {
          version: '2.4.0',
          subpath: '.',
          view: 'contract',
          members: ['render', 'measure', 'destroy', 'reset'],
        },
      ],
    })
    expect(detailed.fullText.length).toBeLessThanOrEqual(960)
    expect(detailed.fullText).not.toContain('\u2014')
    // Cyclic graph terminates cleanly and keeps generic alias / overloads.
    expect(detailed.fullText).toContain('walkGraph')
    const contLine = detailed.trailingLines.find((l) => l.startsWith('Continue with '))
    expect(contLine).toBeDefined()
    // Continuation must preserve request-local version and explicit subpath, and NEVER emit broken `"WidgetApi.reset"` as a symbol!
    expect(contLine).not.toContain('WidgetApi.')
    expect(contLine).toContain('version: "1.3.0"')
    if (contLine!.includes('@acme/widget-members')) {
      expect(contLine).toContain('version: "2.4.0"')
      expect(contLine).toContain('members: [')
    }
    if (contLine!.includes('./extra')) {
      expect(contLine).toContain('subpath: "./extra"')
    }

    // 3. Delivery tracker NEVER marks omitted or clamped symbols/types as seen!
    const tracker = new PackageContractDeliveryTracker()
    const ctx = { contextEpoch: 1, contextRetained: true }
    const tightTracked = renderPackageContractsBatchDetailed([cGraphRoot], {
      maxChars: 350,
      delivery: {
        tracker,
        context: ctx,
        selectorsByIndex: [{ view: 'contract' }],
      },
    })
    expect(tightTracked.fullText.length).toBeLessThanOrEqual(350)
    // Repeating at full budget MUST deliver full declarations (never "Already delivered unchanged" or "Already in context").
    const fullAfterClamp = renderPackageContractsBatchDetailed([cGraphRoot], {
      maxChars: 10_000,
      delivery: {
        tracker,
        context: ctx,
        selectorsByIndex: [{ view: 'contract' }],
      },
    })
    expect(fullAfterClamp.fullText).not.toContain('Already delivered unchanged')
    expect(fullAfterClamp.fullText).toContain('interface GraphNode')
    expect(fullAfterClamp.fullText).toContain('interface GraphEdge')
    expect(fullAfterClamp.fullText).toContain('type CycleResult')
  })
})
