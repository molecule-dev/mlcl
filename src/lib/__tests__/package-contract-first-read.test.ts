// @vitest-environment node
/**
 * Wave 30 P0-A first-read contract completeness, compression, missing-symbol replacement,
 * delivery-aware deduplication, and real TypeScript compilation verification suite.
 *
 * Exercises synthetic inventory, scheduling, and document-processing packages (zero benchmark
 * logic) with real `.d.ts` files on disk and real `ts.createProgram` compilation checks.
 *
 * @module
 */

import * as fs from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import {
  decodeDocContinuationCursor,
  deduplicateOverlappingContracts,
  DOC_BATCH_HARD_MAX_CHARS,
  DOC_BATCH_SOFT_MAX_CHARS,
  DOC_SERIALIZED_NORMAL_BATCH_MAX_CHARS,
  isLiteralUnionOrEnumDeclaration,
  normalizePackageDocRequests,
  type PackageContract,
  PackageContractDeliveryTracker,
  rankMissingSymbolCandidates,
  resolveDocBatchBudgets,
} from '../package-contract.js'
import {
  estimateContractRequiredFloor,
  type JointBatchDocItem,
  renderJointDocBatch,
  renderPackageContract,
  renderPackageContractsBatch,
  renderPackageContractsBatchDetailed,
} from '../package-contract-renderer.js'
import {
  clearPackageContractCache,
  resolvePackageContract,
  resolvePackageContractAsync,
  resolvePackageTypesView,
} from '../package-contract-resolver.js'
import { packageDocView, repackWholeUnitsForSerializedBudget } from '../package-doc-view.js'

const tempRoots: string[] = []
const savedOverlayDir = process.env.MOL_DEV_OVERLAY_DIR
const savedOverlayDocsDir = process.env.MOL_DEV_OVERLAY_DOCS_DIR

afterEach(() => {
  clearPackageContractCache()
  if (savedOverlayDir === undefined) delete process.env.MOL_DEV_OVERLAY_DIR
  else process.env.MOL_DEV_OVERLAY_DIR = savedOverlayDir
  if (savedOverlayDocsDir === undefined) delete process.env.MOL_DEV_OVERLAY_DOCS_DIR
  else process.env.MOL_DEV_OVERLAY_DOCS_DIR = savedOverlayDocsDir
  for (const root of tempRoots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

function makeWorkspace(prefix = 'wave30-p0a-'): string {
  const dir = fs.mkdtempSync(join(tmpdir(), prefix))
  tempRoots.push(dir)
  return dir
}

function writeFiles(root: string, files: Record<string, string>): void {
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel)
    fs.mkdirSync(dirname(abs), { recursive: true })
    fs.writeFileSync(abs, content, 'utf8')
  }
}

function installPkg(ws: string, pkgName: string, files: Record<string, string>): string {
  const dir = join(ws, 'node_modules', ...pkgName.split('/'))
  writeFiles(dir, files)
  return dir
}

/** Verify every `ts`/`tsx` fenced block in rendered markdown parses with 0 TypeScript diagnostics. */
function assertAllTsFencesParseCleanly(markdown: string): void {
  const fenceLines = markdown.match(/^\s*```/gm) ?? []
  expect(fenceLines.length % 2, 'balanced markdown fences').toBe(0)
  const fenceRe = /```(ts|tsx|typescript)\n([\s\S]*?)```/g
  let m: RegExpExecArray | null
  while ((m = fenceRe.exec(markdown)) !== null) {
    const lang = m[1]!
    const code = m[2]!
    const kind = lang === 'tsx' ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    const sf = ts.createSourceFile(
      lang === 'tsx' ? 'check.tsx' : 'check.ts',
      code,
      ts.ScriptTarget.Latest,
      false,
      kind,
    )
    const diags = (sf as ts.SourceFile & { parseDiagnostics?: readonly ts.Diagnostic[] })
      .parseDiagnostics
    expect(diags ?? [], `TS parse diagnostics in fence:\n${code}`).toEqual([])
  }
}

/**
 * Compile TypeScript usage source against the real workspace `node_modules` declarations using
 * the real TypeScript compiler (`ts.createProgram` + `ts.getPreEmitDiagnostics`, equivalent to
 * `tsc --noEmit`).
 */
function typecheckWorkspaceUsage(
  ws: string,
  files: Record<string, string>,
): { ok: boolean; diagnostics: Array<{ code: number; message: string }> } {
  const entryPaths: string[] = []
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(ws, rel)
    fs.mkdirSync(dirname(abs), { recursive: true })
    fs.writeFileSync(abs, content, 'utf8')
    entryPaths.push(abs)
  }
  const compilerOptions: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    types: [],
  }
  const host = ts.createCompilerHost(compilerOptions)
  const origGetCurrentDirectory = host.getCurrentDirectory.bind(host)
  host.getCurrentDirectory = () => ws
  const program = ts.createProgram(entryPaths, compilerOptions, host)
  const rawDiags = ts.getPreEmitDiagnostics(program)
  const diagnostics = rawDiags.map((d) => ({
    code: d.code,
    message: ts.flattenDiagnosticMessageText(d.messageText, '\n'),
  }))
  // Keep compiler host reference clean.
  void origGetCurrentDirectory
  return { ok: diagnostics.length === 0, diagnostics }
}

/** Install the three synthetic domain packages (inventory, scheduling, document processing). */
function installSyntheticDomainSuite(ws: string): void {
  const verboseFiller = Array.from(
    { length: 24 },
    (_, i) =>
      `Architectural narrative paragraph ${i + 1}: teams across distributed warehouses adopt consistent operational terminology for auditability and lifecycle observability.`,
  ).join('\n\n')

  // 1. Synthetic Inventory package with overloads, discriminated unions, nested literal unions,
  //    enum, subpaths (./http, ./testing), wiring, behavioral constraints, and filler noise.
  installPkg(ws, '@acme/inventory-ledger', {
    'package.json': JSON.stringify({
      name: '@acme/inventory-ledger',
      version: '2.4.0',
      type: 'module',
      exports: {
        '.': { types: './dist/index.d.ts', import: './dist/index.js' },
        './http': { types: './dist/http.d.ts', import: './dist/http.js' },
        './testing': { types: './dist/testing.d.ts', import: './dist/testing.js' },
      },
    }),
    'dist/index.d.ts': [
      'export interface MoleculeRequest { raw: unknown; headers: Record<string, string>; }',
      'export interface Router { use(fn: unknown): void; }',
      'export enum InventoryCategory {',
      '  Hardware = "hardware",',
      '  Consumable = "consumable",',
      '  Digital = "digital",',
      '}',
      'export interface CustomInventoryBadges {}',
      'export type CoreInventoryBadge =',
      "  | 'in-stock'",
      "  | 'low-stock'",
      "  | 'backorder'",
      "  | 'fragile'",
      "  | 'hazmat'",
      "  | 'perishable'",
      "  | 'serialized'",
      "  | 'oversized'",
      "  | 'cold-chain'",
      "  | 'quarantined'",
      "  | 'reserved'",
      "  | 'archived';",
      'export type InventoryBadge = CoreInventoryBadge | (keyof CustomInventoryBadges & string);',
      'export interface CreateInventoryItemInput {',
      '  sku: string;',
      '  warehouseId: string;',
      '  quantity: number;',
      '  category: InventoryCategory;',
      '  badge?: InventoryBadge;',
      '  notes?: string;',
      '}',
      'export interface UpdateInventoryItemInput {',
      '  quantity?: number;',
      '  badge?: InventoryBadge;',
      '  notes?: string;',
      '}',
      'export interface InventoryItem {',
      '  id: string;',
      '  sku: string;',
      '  warehouseId: string;',
      '  quantity: number;',
      '  category: InventoryCategory;',
      '  badge?: InventoryBadge;',
      '}',
      'export type InventoryErrorCode = "duplicate_sku" | "warehouse_closed" | "negative_quantity";',
      'export type InventoryMutationOutcome =',
      '  | { ok: true; item: InventoryItem; revision: number }',
      '  | { ok: false; code: InventoryErrorCode; retryable: boolean };',
      'export interface InventoryAccessPolicy {',
      '  allowCrossWarehouseRead?: boolean;',
      '  requireSupervisorForWrite?: boolean;',
      '}',
      'export interface ListInventoryOptions { warehouseId?: string; limit?: number; cursor?: string; }',
      'export declare function createInventoryItem(input: CreateInventoryItemInput): Promise<InventoryMutationOutcome>;',
      'export declare function createInventoryItem(inputs: readonly CreateInventoryItemInput[]): Promise<InventoryMutationOutcome[]>;',
      'export declare function updateInventoryItem(id: string, patch: UpdateInventoryItemInput): Promise<InventoryMutationOutcome>;',
      'export declare function listInventoryItems(options?: ListInventoryOptions): Promise<{ items: InventoryItem[]; nextCursor?: string }>;',
      'export declare function registerInventoryAccess(policy: InventoryAccessPolicy): void;',
      'export declare function normalizeSkuInternal(raw: string): string;',
      'export declare function formatDebugLedgerLine(req: MoleculeRequest): string;',
    ].join('\n'),
    'dist/http.d.ts': [
      'export interface CreateInventoryRouterOptions {',
      '  requireAuth?: boolean;',
      '  maxPageSize?: number;',
      '  allowBackorderPatch?: boolean;',
      '}',
      'export declare function createInventoryRouter(options?: CreateInventoryRouterOptions): { mountPath: string };',
    ].join('\n'),
    'dist/testing.d.ts': [
      'export interface InventoryTestHarness { reset(): Promise<void>; seedCount(): number; }',
      'export declare function createInventoryTestHarness(): InventoryTestHarness;',
    ].join('\n'),
    'README.md': [
      '# @acme/inventory-ledger',
      '',
      'Typed warehouse inventory ledger.',
      '',
      '## Quick Start',
      '',
      '```ts',
      "import { createInventoryItem, InventoryCategory } from '@acme/inventory-ledger'",
      'const outcome = await createInventoryItem({',
      "  sku: 'BOLT-42',",
      "  warehouseId: 'wh-east',",
      '  quantity: 10,',
      '  category: InventoryCategory.Hardware,',
      "  badge: 'fragile',",
      '})',
      'if (outcome.ok) console.log(outcome.item.sku, outcome.revision)',
      '```',
      '',
      '## Behavioral Guarantees',
      '',
      '- Unauthenticated write calls return HTTP 401; non-supervisor mutations return HTTP 403; unknown SKUs return HTTP 404.',
      '- `listInventoryItems` defaults `limit` to 25 and clamps values above 100.',
      '',
      '## Background Narrative',
      '',
      verboseFiller,
    ].join('\n'),
  })

  // 2. Synthetic Scheduling package with interface inheritance, discriminated union, literal union,
  //    subpath ./worker, and behavioral constraints.
  installPkg(ws, '@acme/cron-scheduler', {
    'package.json': JSON.stringify({
      name: '@acme/cron-scheduler',
      version: '1.8.0',
      type: 'module',
      exports: {
        '.': { types: './dist/index.d.ts', import: './dist/index.js' },
        './worker': { types: './dist/worker.d.ts', import: './dist/worker.js' },
      },
    }),
    'dist/index.d.ts': [
      "export type ScheduleQueue = 'default' | 'critical' | 'batch' | 'nightly' | 'maintenance' | 'webhook';",
      'export interface BaseSchedulePolicy {',
      '  timezone: string;',
      '  maxRetries: number;',
      '  backoffMs?: number;',
      '}',
      'export interface ManagedSchedulePolicy extends BaseSchedulePolicy {',
      '  queue: ScheduleQueue;',
      '  concurrency: number;',
      '  pauseOnFailure?: boolean;',
      '}',
      'export interface ScheduleJobInput {',
      '  jobKey: string;',
      '  cron: string;',
      '  policy: ManagedSchedulePolicy;',
      '}',
      'export type ScheduleRejectionReason = "quota_exceeded" | "invalid_cron" | "queue_paused";',
      'export type ScheduleJobResult =',
      '  | { status: "accepted"; runId: string; nextRunAt: string }',
      '  | { status: "rejected"; reason: ScheduleRejectionReason };',
      'export interface UnrelatedDeepAuditLeaf { traceId: string; host: string; checksum: string; }',
      'export interface UnrelatedAuditMeta { leaf: UnrelatedDeepAuditLeaf; region: string; }',
      'export declare function scheduleJob(input: ScheduleJobInput): Promise<ScheduleJobResult>;',
      'export declare function cancelJob(jobKey: string): Promise<{ canceled: boolean }>;',
      'export declare function inspectSchedulePolicy(policy: ManagedSchedulePolicy): { valid: boolean; audit?: UnrelatedAuditMeta };',
    ].join('\n'),
    'dist/worker.d.ts': [
      'export interface StartWorkerOptions {',
      '  queues: readonly string[];',
      '  pollIntervalMs?: number;',
      '  shutdownTimeoutMs?: number;',
      '}',
      'export declare function startScheduleWorker(options: StartWorkerOptions): Promise<{ stop(): Promise<void> }>;',
    ].join('\n'),
    'README.md': [
      '# @acme/cron-scheduler',
      '',
      'Deterministic UTC job scheduler.',
      '',
      '## Quick Start',
      '',
      '```ts',
      "import { scheduleJob } from '@acme/cron-scheduler'",
      'const res = await scheduleJob({',
      "  jobKey: 'nightly-rollup',",
      "  cron: '0 2 * * *',",
      "  policy: { timezone: 'UTC', maxRetries: 3, queue: 'nightly', concurrency: 2 },",
      '})',
      "if (res.status === 'accepted') console.log(res.runId)",
      '```',
      '',
      '## Behavioral Guarantees',
      '',
      '- Duplicate `jobKey` registrations are idempotent and keep the original `runId`.',
      '- All cron expressions evaluate strictly in the supplied `timezone` (recommended: UTC).',
      '',
      '## Extended Background',
      '',
      verboseFiller,
    ].join('\n'),
  })

  // 3. Synthetic Document Processing package with required input fields (`dir`, `files`, `rootDir`),
  //    literal union output formats, overloads, and ./render subpath with CSS/DOM runtime tokens.
  installPkg(ws, '@acme/doc-pipeline', {
    'package.json': JSON.stringify({
      name: '@acme/doc-pipeline',
      version: '3.0.1',
      type: 'module',
      exports: {
        '.': { types: './dist/index.d.ts', import: './dist/index.js' },
        './render': { types: './dist/render.d.ts', import: './dist/render.js' },
      },
    }),
    'dist/index.d.ts': [
      "export type DocumentOutputFormat = 'markdown' | 'html' | 'json' | 'pdf' | 'plain' | 'epub';",
      'export interface DeclaredDocumentsInput {',
      '  dir: string;',
      '  files: readonly string[];',
      '  rootDir?: string;',
      '  format?: DocumentOutputFormat;',
      '}',
      'export interface CompileDocumentOptions {',
      '  strictLinks?: boolean;',
      '  format?: DocumentOutputFormat;',
      '}',
      'export interface CompiledDocumentBundle {',
      '  documentCount: number;',
      '  format: DocumentOutputFormat;',
      '  entryFiles: string[];',
      '}',
      'export declare function compileDocuments(input: DeclaredDocumentsInput): Promise<CompiledDocumentBundle>;',
      'export declare function compileDocuments(input: DeclaredDocumentsInput, options: CompileDocumentOptions): Promise<CompiledDocumentBundle>;',
      'export declare function validateDocumentManifest(input: DeclaredDocumentsInput): { valid: boolean; errors: string[] };',
    ].join('\n'),
    'dist/render.d.ts': [
      '/**',
      ' * HTML document renderer.',
      ' *',
      ' * @remarks',
      ' * Behavioral Guarantees:',
      ' * - Uses `--doc-measure` and `--doc-gap` custom properties with mobile breakpoint 768px and `data-doc-root` hooks.',
      ' *',
      ' * @example',
      ' * ```ts',
      " * import { renderDocumentHtml } from '@acme/doc-pipeline/render'",
      " * const html = renderDocumentHtml({ title: 'Spec', body: '<p>Hello</p>', theme: 'paper' })",
      ' * ```',
      ' */',
      "export type RenderDocumentTheme = 'paper' | 'slate' | 'contrast';",
      'export interface RenderDocumentInput {',
      '  title: string;',
      '  body: string;',
      '  theme?: RenderDocumentTheme;',
      '}',
      'export declare function renderDocumentHtml(input: RenderDocumentInput): string;',
    ].join('\n'),
    'README.md': [
      '# @acme/doc-pipeline',
      '',
      'Typed document compilation pipeline.',
      '',
      '## Quick Start',
      '',
      '```ts',
      "import { compileDocuments } from '@acme/doc-pipeline'",
      'const bundle = await compileDocuments({',
      "  dir: 'docs',",
      "  files: ['intro.md'],",
      "  format: 'epub',",
      '})',
      'console.log(bundle.documentCount)',
      '```',
      '',
      '## Behavioral Guarantees',
      '',
      '- Missing files listed in `files` fail fast before rendering; `rootDir` defaults to `process.cwd()`.',
      '',
      '## Long Notes',
      '',
      verboseFiller,
    ].join('\n'),
  })
}

describe('Wave 30 P0-A: compact self-contained first-read contracts & real TypeScript compilation', () => {
  it('delivers TypeScript-self-contained first-read contracts within <= 8,000 serialized batch budget and compiles real usage with 0 tsc diagnostics', () => {
    const ws = makeWorkspace()
    installSyntheticDomainSuite(ws)

    const invContract = resolvePackageContract(
      {
        name: '@acme/inventory-ledger',
        wiring: { snippet: 'registerInventoryAccess({ requireSupervisorForWrite: true })' },
      },
      { fromDir: ws },
    )
    const schedContract = resolvePackageContract({ name: '@acme/cron-scheduler' }, { fromDir: ws })
    const docContract = resolvePackageContract({ name: '@acme/doc-pipeline' }, { fromDir: ws })
    const renderSubContract = resolvePackageContract(
      { name: '@acme/doc-pipeline/render' },
      { fromDir: ws },
    )

    // 1. Multi-package batch honors explicit caller max_chars strictly and defaults to transport ceiling when omitted.
    const normalBudget = resolveDocBatchBudgets([{}, {}, {}], 26_000)
    expect(normalBudget.totalBudget).toBe(26_000)
    expect(normalBudget.serializedCap).toBe(26_000)

    const tightBatchText = renderPackageContractsBatch([invContract, schedContract, docContract], {
      maxChars: 8_000,
      toolStyle: 'mcp',
    })
    expect(tightBatchText.length).toBeLessThanOrEqual(8_000)
    expect(tightBatchText).not.toContain('\u2014')
    assertAllTsFencesParseCleanly(tightBatchText)

    const batchText = renderPackageContractsBatch([invContract, schedContract, docContract], {
      maxChars: normalBudget.totalBudget,
      toolStyle: 'mcp',
    })
    expect(
      JSON.stringify({ content: [{ type: 'text', text: batchText }] }).length,
    ).toBeLessThanOrEqual(normalBudget.serializedCap)
    expect(batchText).not.toContain('\u2014')
    assertAllTsFencesParseCleanly(batchText)

    // 2. Single first-read contracts are self-contained and distinguish required content from max_chars allowance.
    const invDefault = renderPackageContract(invContract, { toolStyle: 'mcp' })
    const invLargeCap = renderPackageContract(invContract, { maxChars: 7_800, toolStyle: 'mcp' })
    expect(invDefault).not.toContain('\u2014')
    expect(invLargeCap).not.toContain('\u2014')
    assertAllTsFencesParseCleanly(invDefault)
    assertAllTsFencesParseCleanly(invLargeCap)
    // Large max_chars must NOT expand filler prose or framework plumbing (`MoleculeRequest`, `Router`).
    expect(invLargeCap).not.toContain('Architectural narrative paragraph')
    expect(invLargeCap).not.toContain('interface MoleculeRequest')
    expect(invLargeCap).not.toContain('interface Router')

    // First-read inventory contract carries exact import, subpaths, overloads, required input fields,
    // discriminated union, nested literal union (`CoreInventoryBadge`), enum, wiring, behavioral rules, and example.
    expect(invDefault).toContain("from '@acme/inventory-ledger'")
    expect(invDefault).toContain('./http')
    expect(invDefault).toContain('./testing')
    expect(invDefault).toContain('function createInventoryItem(input: CreateInventoryItemInput)')
    expect(invDefault).toContain(
      'function createInventoryItem(inputs: readonly CreateInventoryItemInput[])',
    )
    expect(invDefault).toContain('interface CreateInventoryItemInput')
    expect(invDefault).toContain('sku: string;')
    expect(invDefault).toContain('warehouseId: string;')
    expect(invDefault).toContain('quantity: number;')
    expect(invDefault).toContain('enum InventoryCategory')
    expect(invDefault).toContain('type InventoryBadge =')
    expect(invDefault).toContain('type CoreInventoryBadge =')
    expect(invDefault).toContain("'fragile'")
    expect(invDefault).toContain("'hazmat'")
    expect(invDefault).toContain('type InventoryMutationOutcome =')
    expect(invDefault).toContain('HTTP 401')
    expect(invDefault).toContain('HTTP 403')
    expect(invDefault).toContain('HTTP 404')
    expect(invDefault).toContain('Wiring:')
    expect(invDefault).toContain('Example:')

    // First-read scheduler contract preserves inherited BaseSchedulePolicy fields + literal union ScheduleQueue + discriminant.
    const schedDefault = renderPackageContract(schedContract, { toolStyle: 'mcp' })
    expect(schedDefault).toContain("from '@acme/cron-scheduler'")
    expect(schedDefault).toContain('./worker')
    expect(schedDefault).toContain('function scheduleJob(input: ScheduleJobInput)')
    expect(schedDefault).toContain('interface ManagedSchedulePolicy extends BaseSchedulePolicy')
    expect(schedDefault).toContain('interface BaseSchedulePolicy')
    expect(schedDefault).toContain('timezone: string;')
    expect(schedDefault).toContain('maxRetries: number;')
    expect(schedDefault).toContain('type ScheduleQueue =')
    expect(schedDefault).toContain("'nightly'")
    expect(schedDefault).toContain('type ScheduleJobResult =')
    expect(schedDefault).toContain('idempotent')

    // First-read document-pipeline contract + /render subpath preserve exact required fields, overloads, literal union, CSS/DOM constraints.
    const docDefault = renderPackageContract(docContract, { toolStyle: 'mcp' })
    expect(docDefault).toContain("from '@acme/doc-pipeline'")
    expect(docDefault).toContain('./render')
    expect(docDefault).toContain('interface DeclaredDocumentsInput')
    expect(docDefault).toContain('dir: string;')
    expect(docDefault).toContain('files: readonly string[];')
    expect(docDefault).toContain('rootDir?: string;')
    expect(docDefault).toContain('type DocumentOutputFormat =')
    expect(docDefault).toContain("'epub'")

    const renderSubDefault = renderPackageContract(renderSubContract, { toolStyle: 'mcp' })
    expect(renderSubDefault).toContain("from '@acme/doc-pipeline/render'")
    expect(renderSubDefault).toContain('function renderDocumentHtml(input: RenderDocumentInput)')
    expect(renderSubDefault).toContain("type RenderDocumentTheme = 'paper' | 'slate' | 'contrast'")
    expect(renderSubDefault).toContain('--doc-measure')
    expect(renderSubDefault).toContain('768px')
    expect(renderSubDefault).toContain('data-doc-root')

    // 3. Compile REAL TypeScript usage authored solely from the facts verified above in first-read contracts.
    const compileResult = typecheckWorkspaceUsage(ws, {
      'src/use-first-read.ts': [
        "import { createInventoryItem, updateInventoryItem, InventoryCategory, registerInventoryAccess } from '@acme/inventory-ledger'",
        "import { scheduleJob } from '@acme/cron-scheduler'",
        "import { compileDocuments } from '@acme/doc-pipeline'",
        "import { renderDocumentHtml } from '@acme/doc-pipeline/render'",
        '',
        'export async function runAll(): Promise<string> {',
        '  registerInventoryAccess({ requireSupervisorForWrite: true })',
        '  const single = await createInventoryItem({',
        "    sku: 'ITEM-1',",
        "    warehouseId: 'wh-1',",
        '    quantity: 5,',
        '    category: InventoryCategory.Hardware,',
        "    badge: 'hazmat',",
        '  })',
        '  const batch = await createInventoryItem([',
        "    { sku: 'ITEM-2', warehouseId: 'wh-1', quantity: 2, category: InventoryCategory.Digital, badge: 'fragile' },",
        '  ])',
        '  if (single.ok) await updateInventoryItem(single.item.id, { quantity: single.item.quantity + batch.length })',
        '  const scheduled = await scheduleJob({',
        "    jobKey: 'sync-1',",
        "    cron: '0 3 * * *',",
        "    policy: { timezone: 'UTC', maxRetries: 2, queue: 'nightly', concurrency: 4 },",
        '  })',
        "  const runTag = scheduled.status === 'accepted' ? scheduled.runId : scheduled.reason",
        '  const bundle = await compileDocuments(',
        "    { dir: 'docs', files: ['guide.md'], rootDir: '.', format: 'epub' },",
        "    { strictLinks: true, format: 'html' },",
        '  )',
        "  return renderDocumentHtml({ title: runTag, body: String(bundle.documentCount), theme: 'contrast' })",
        '}',
      ].join('\n'),
    })
    expect(compileResult.diagnostics).toEqual([])
    expect(compileResult.ok).toBe(true)
  })

  it('replays multi-selector sequences: targeted reads omit unrelated examples/filler, missing guessed symbols return ranked callable replacements, and large targeted requests expand cleanly', () => {
    const ws = makeWorkspace()
    installSyntheticDomainSuite(ws)

    // 1. Targeted type-only read omits unrelated Quick Start example, topics, and plumbing.
    const targetedType = resolvePackageContract(
      { name: '@acme/doc-pipeline', symbols: ['DeclaredDocumentsInput'] },
      { fromDir: ws },
    )
    const targetedTypeText = renderPackageContract(targetedType, {
      maxChars: 7_800,
      toolStyle: 'mcp',
    })
    expect(targetedTypeText).toContain('interface DeclaredDocumentsInput')
    expect(targetedTypeText).toContain('type DocumentOutputFormat =')
    expect(targetedTypeText).not.toContain('Example:')
    expect(targetedTypeText).not.toContain('Topics:')
    expect(targetedTypeText).not.toContain('Architectural narrative')
    expect(targetedTypeText).not.toContain('\u2014')
    assertAllTsFencesParseCleanly(targetedTypeText)

    // 2. Missing guessed callable (`setInventoryAccessPolicy`) immediately returns ranked callable
    //    replacement (`registerInventoryAccess`) with its real declaration + required input type.
    const missedCallable = resolvePackageContract(
      { name: '@acme/inventory-ledger', symbols: ['setInventoryAccessPolicy'] },
      { fromDir: ws },
    )
    expect(missedCallable.symbols).toEqual([])
    const missDiag = missedCallable.diagnostics.find((d) => d.code === 'missing_symbol')
    expect(missDiag?.replacement?.name).toBe('registerInventoryAccess')
    expect(missDiag?.replacement?.declarations[0]).toContain(
      'function registerInventoryAccess(policy: InventoryAccessPolicy): void;',
    )
    const missedCallableText = renderPackageContract(missedCallable, { toolStyle: 'mcp' })
    expect(missedCallableText).toContain('Missing export: "setInventoryAccessPolicy"')
    expect(missedCallableText).toContain(
      'Closest replacement for missing "setInventoryAccessPolicy"',
    )
    expect(missedCallableText).toContain(
      'function registerInventoryAccess(policy: InventoryAccessPolicy): void;',
    )
    expect(missedCallableText).toContain('interface InventoryAccessPolicy')
    assertAllTsFencesParseCleanly(missedCallableText)

    // 3. Cross-subpath missing guess (`UseWorkerOptions` on root `@acme/cron-scheduler`) immediately
    //    returns ranked replacement (`StartWorkerOptions` from `./worker`) with real declaration.
    const missedCrossSubpath = resolvePackageContract(
      { name: '@acme/cron-scheduler', symbols: ['UseWorkerOptions'] },
      { fromDir: ws },
    )
    const subDiag = missedCrossSubpath.diagnostics.find((d) => d.code === 'missing_symbol')
    expect(subDiag?.replacement?.name).toBe('StartWorkerOptions')
    expect(subDiag?.replacement?.importPath).toBe('@acme/cron-scheduler/worker')
    const subText = renderPackageContract(missedCrossSubpath, { toolStyle: 'mcp' })
    expect(subText).toContain('interface StartWorkerOptions')
    expect(subText).toContain("import from '@acme/cron-scheduler/worker'")
    assertAllTsFencesParseCleanly(subText)

    // 4. Completely invented symbol (`totallyBogusZzzOp`) reports missing_symbol + Relevant exports
    //    without fabricating a match or pretending the export exists.
    const totallyInvented = resolvePackageContract(
      { name: '@acme/inventory-ledger', symbols: ['totallyBogusZzzOp'] },
      { fromDir: ws },
    )
    expect(totallyInvented.symbols).toEqual([])
    const bogusDiag = totallyInvented.diagnostics.find((d) => d.code === 'missing_symbol')
    expect(bogusDiag?.replacement).toBeUndefined()
    expect(bogusDiag?.relevantExports?.length ?? 0).toBeGreaterThan(0)
    const bogusText = renderPackageContract(totallyInvented, { toolStyle: 'mcp' })
    expect(bogusText).toContain('Missing export: "totallyBogusZzzOp"')
    expect(bogusText).toContain('Relevant exports:')

    // 5. Wave 31: default detailed/targeted batches stay compact <= 7,200 doc / <= 8,000 serialized
    //    even with >= 4 selectors, heavy floors, or view: "full"; expansion flows ONLY on explicit
    //    continuation (`explicitContinuation: true`). Tiny budgets emit deterministic continuation
    //    and never slice declarations. Omitted max_chars defaults to the transport ceiling (100,000)
    //    while explicit max_chars strictly enforces the caller ceiling.
    const largeTargetedDefault = resolveDocBatchBudgets(
      Array.from({ length: 5 }, (_, i) => ({
        symbols: [`op${i}`, `input${i}`],
        requiredFloor: 3_600,
      })),
      undefined,
    )
    expect(largeTargetedDefault.totalBudget).toBe(DOC_BATCH_SOFT_MAX_CHARS)
    expect(largeTargetedDefault.serializedCap).toBe(DOC_SERIALIZED_NORMAL_BATCH_MAX_CHARS)

    const largeTargetedExplicit = resolveDocBatchBudgets(
      Array.from({ length: 5 }, (_, i) => ({
        symbols: [`op${i}`, `input${i}`],
        requiredFloor: 3_600,
      })),
      18_000,
    )
    expect(largeTargetedExplicit.totalBudget).toBe(18_000)
    expect(largeTargetedExplicit.serializedCap).toBe(18_000)

    const fullViewDefault = resolveDocBatchBudgets(
      [{ fullView: true }, { fullView: true }],
      undefined,
    )
    expect(fullViewDefault.totalBudget).toBe(DOC_BATCH_SOFT_MAX_CHARS)
    expect(fullViewDefault.serializedCap).toBe(DOC_SERIALIZED_NORMAL_BATCH_MAX_CHARS)

    const fullViewExplicit = resolveDocBatchBudgets(
      [{ fullView: true }, { fullView: true }],
      15_600,
    )
    expect(fullViewExplicit.totalBudget).toBe(15_600)
    expect(fullViewExplicit.serializedCap).toBe(15_600)

    // Tight explicit ceiling never slices a declaration mid-block and reports deterministic continuation.
    const invAll = resolvePackageContract(
      {
        name: '@acme/inventory-ledger',
        symbols: ['createInventoryItem', 'updateInventoryItem', 'listInventoryItems'],
      },
      { fromDir: ws },
    )
    const tightDetailed = renderPackageContractsBatchDetailed([invAll], {
      maxChars: 520,
      toolStyle: 'mcp',
    })
    expect(tightDetailed.fullText.length).toBeLessThanOrEqual(520)
    expect(tightDetailed.entries[0]?.truncated).toBe(true)
    expect(tightDetailed.entries[0]?.continuation).toBeDefined()
    assertAllTsFencesParseCleanly(tightDetailed.fullText)
    expect(estimateContractRequiredFloor(invAll)).toBeGreaterThan(520)
  })

  it('reuses identical in-flight resolutions and performs opt-in delivery-aware deduplication with overlay, version, selector, and compaction invalidation', async () => {
    const ws = makeWorkspace()
    installSyntheticDomainSuite(ws)

    // 1. In-flight resolution reuse: two concurrent identical calls share ONE underlying read pass.
    let readFileCount = 0
    const countingFs: typeof fs = {
      ...fs,
      readFileSync: ((...args: Parameters<typeof fs.readFileSync>) => {
        readFileCount++
        return fs.readFileSync(...args)
      }) as typeof fs.readFileSync,
    }
    const [r1, r2] = await Promise.all([
      resolvePackageContractAsync(
        { name: '@acme/cron-scheduler' },
        { fromDir: ws, fsImpl: countingFs },
      ),
      resolvePackageContractAsync(
        { name: '@acme/cron-scheduler' },
        { fromDir: ws, fsImpl: countingFs },
      ),
    ])
    expect(r1).toBe(r2)
    const readsAfterConcurrent = readFileCount
    expect(readsAfterConcurrent).toBeGreaterThan(0)

    // 2. Delivery-aware deduplication:
    const tracker = new PackageContractDeliveryTracker()
    const schedBare = resolvePackageContract({ name: '@acme/cron-scheduler' }, { fromDir: ws })

    // Unknown context retention (`contextRetained: false`): ZERO suppression across repeats!
    const unretainedA = renderPackageContract(schedBare, {
      delivery: { tracker, context: { contextEpoch: 1, contextRetained: false } },
    })
    const unretainedB = renderPackageContract(schedBare, {
      delivery: { tracker, context: { contextEpoch: 1, contextRetained: false } },
    })
    expect(unretainedB).toBe(unretainedA)
    expect(tracker.size).toBe(0)

    // Known retained context (`contextRetained: true`, epoch 1):
    // First read delivers full self-contained contract.
    const retained1 = renderPackageContract(schedBare, {
      delivery: { tracker, context: { contextEpoch: 1, contextRetained: true } },
    })
    expect(retained1).toContain('function scheduleJob')
    expect(retained1).toContain('Example:')
    expect(retained1).toContain('Runtime behavior:')

    // Identical repeat in same retained epoch suppresses previously delivered blocks cleanly.
    const retainedRepeat = renderPackageContract(schedBare, {
      delivery: { tracker, context: { contextEpoch: 1, contextRetained: true } },
    })
    expect(retainedRepeat).toContain('Already delivered unchanged in current context')
    expect(retainedRepeat.length).toBeLessThan(retained1.length * 0.35)
    expect(retainedRepeat).not.toContain('\u2014')

    // Overlapping targeted request (`symbols: ['cancelJob']`) emits new symbol, suppresses already-delivered
    // behavior/example/topics, and never re-emits unchanged retained blocks.
    const schedCancel = resolvePackageContract(
      { name: '@acme/cron-scheduler', symbols: ['cancelJob'] },
      { fromDir: ws },
    )
    const overlapping = renderPackageContract(schedCancel, {
      delivery: { tracker, context: { contextEpoch: 1, contextRetained: true } },
    })
    expect(overlapping).toContain('function cancelJob(jobKey: string)')
    expect(overlapping).not.toContain('Already delivered unchanged in current context')
    expect(overlapping).not.toContain('Example:')
    expect(overlapping).not.toContain('Runtime behavior:')

    // Explicit reread preserves full self-contained output even in the same epoch!
    const explicitReread = renderPackageContract(schedBare, {
      delivery: {
        tracker,
        context: { contextEpoch: 1, contextRetained: true, explicitReread: true },
      },
    })
    expect(explicitReread).toContain('function scheduleJob')
    expect(explicitReread).toContain('Example:')
    expect(explicitReread).not.toContain('Already delivered unchanged in current context')

    // Post-compaction reread (contextEpoch advances 1 -> 2) invalidates and delivers full contract again!
    const postCompaction = renderPackageContract(schedBare, {
      delivery: { tracker, context: { contextEpoch: 2, contextRetained: true } },
    })
    expect(postCompaction).toContain('function scheduleJob')
    expect(postCompaction).toContain('Example:')
    expect(postCompaction).not.toContain('Already delivered unchanged in current context')

    // Changed local overlay digest invalidates immediately even within the same context epoch!
    const overlayRoot = makeWorkspace('wave30-overlay-')
    const emptyProj = makeWorkspace('wave30-empty-proj-')
    writeFiles(join(overlayRoot, 'overlay-queue'), {
      'package.json': JSON.stringify({
        name: '@molecule/overlay-queue',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function enqueueWork(jobId: string): Promise<void>;\n',
    })
    const overlayV1 = resolvePackageContract(
      { name: '@molecule/overlay-queue' },
      { fromDir: emptyProj, overlayDir: overlayRoot },
    )
    const ov1Text = renderPackageContract(overlayV1, {
      delivery: { tracker, context: { contextEpoch: 2, contextRetained: true } },
    })
    expect(ov1Text).toContain('function enqueueWork(jobId: string)')

    // Same semver (1.0.0), edited declaration -> new overlayDigest -> automatic invalidation!
    writeFiles(join(overlayRoot, 'overlay-queue'), {
      'dist/index.d.ts':
        'export declare function enqueueWork(jobId: string, priority: "high" | "normal"): Promise<void>;\n',
    })
    clearPackageContractCache()
    const overlayV2 = resolvePackageContract(
      { name: '@molecule/overlay-queue' },
      { fromDir: emptyProj, overlayDir: overlayRoot },
    )
    expect(overlayV2.overlayDigest).not.toBe(overlayV1.overlayDigest)
    const ov2Text = renderPackageContract(overlayV2, {
      delivery: { tracker, context: { contextEpoch: 2, contextRetained: true } },
    })
    expect(ov2Text).toContain('priority: "high" | "normal"')
    expect(ov2Text).not.toContain('Already delivered unchanged in current context')
  })

  it('negative controls fail for missing required properties, invented exports, invalid literal union values, and truncated examples', () => {
    const ws = makeWorkspace()
    installSyntheticDomainSuite(ws)

    // 1. Missing required property (`warehouseId`, `quantity`, `category` omitted) MUST fail tsc!
    const missingRequiredProp = typecheckWorkspaceUsage(ws, {
      'src/neg-missing-prop.ts': [
        "import { createInventoryItem } from '@acme/inventory-ledger'",
        "export const bad = createInventoryItem({ sku: 'ONLY-SKU' })",
      ].join('\n'),
    })
    expect(missingRequiredProp.ok).toBe(false)
    expect(missingRequiredProp.diagnostics.some((d) => d.code === 2345 || d.code === 2769)).toBe(
      true,
    )

    // 2. Invented export MUST fail tsc AND contract must report missing_symbol without fabricating it!
    const inventedExportCheck = typecheckWorkspaceUsage(ws, {
      'src/neg-invented.ts': [
        "import { setInventoryAccessPolicy } from '@acme/inventory-ledger'",
        'export const bad = setInventoryAccessPolicy({})',
      ].join('\n'),
    })
    expect(inventedExportCheck.ok).toBe(false)
    expect(
      inventedExportCheck.diagnostics.some(
        (d) => d.code === 2305 || d.code === 2724 || d.code === 2614,
      ),
    ).toBe(true)

    // 3. Contradictory default / invalid literal union value MUST fail tsc!
    const invalidLiteralCheck = typecheckWorkspaceUsage(ws, {
      'src/neg-bad-literal.ts': [
        "import { scheduleJob } from '@acme/cron-scheduler'",
        'export const bad = scheduleJob({',
        "  jobKey: 'k',",
        "  cron: '* * * * *',",
        "  policy: { timezone: 'UTC', maxRetries: 1, queue: 'nonexistent-queue', concurrency: 1 },",
        '})',
      ].join('\n'),
    })
    expect(invalidLiteralCheck.ok).toBe(false)
    expect(invalidLiteralCheck.diagnostics.some((d) => d.code === 2322)).toBe(true)

    // 4. Truncated / syntactically broken example is rejected by the contract renderer (never emitted!).
    installPkg(ws, '@acme/broken-example-pkg', {
      'package.json': JSON.stringify({
        name: '@acme/broken-example-pkg',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function processBatch(ids: string[]): Promise<number>;\n',
      'README.md': [
        '# @acme/broken-example-pkg',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { processBatch } from '@acme/broken-example-pkg'",
        'const n = await processBatch([',
        '```',
      ].join('\n'),
    })
    const brokenExContract = resolvePackageContract(
      { name: '@acme/broken-example-pkg' },
      { fromDir: ws },
    )
    const renderedBrokenEx = renderPackageContract(brokenExContract, { toolStyle: 'mcp' })
    expect(renderedBrokenEx).toContain('function processBatch(ids: string[]): Promise<number>;')
    expect(renderedBrokenEx).not.toContain('const n = await processBatch([')
    assertAllTsFencesParseCleanly(renderedBrokenEx)
    expect(isLiteralUnionOrEnumDeclaration('type Bad = { a: string }')).toBe(false)
    expect(isLiteralUnionOrEnumDeclaration("type Good = 'alpha' | 'beta' | 'gamma';")).toBe(true)
  })

  it('Wave 31: clamps oversized 4+ selector batches and oversized max_chars to <= 8,000 serialized chars by default with surviving facts and working continuation', () => {
    const ws = makeWorkspace()
    installSyntheticDomainSuite(ws)
    for (let i = 0; i < 3; i++) {
      installPkg(ws, `@acme/analytics-mod-${i}`, {
        'package.json': JSON.stringify({
          name: `@acme/analytics-mod-${i}`,
          version: '1.0.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          `export interface MetricWindow${i} {`,
          `  readonly bucketId: string;`,
          `  readonly granularity: 'minute' | 'hour' | 'day';`,
          `  readonly startIso: string;`,
          `  readonly endIso: string;`,
          `  readonly tags?: readonly string[];`,
          `  readonly notes?: string;`,
          `}`,
          `export declare function aggregateMetric${i}(window: MetricWindow${i}): Promise<{ total: number; count: number }>;`,
          `export declare function exportMetricCsv${i}(window: MetricWindow${i}, delimiter?: string): Promise<string>;`,
        ].join('\n'),
        'README.md': [
          `# @acme/analytics-mod-${i}`,
          '',
          '## Quick Start',
          '',
          '```ts',
          `import { aggregateMetric${i} } from '@acme/analytics-mod-${i}'`,
          `const out = await aggregateMetric${i}({ bucketId: 'b1', granularity: 'hour', startIso: '2026-01-01T00:00:00Z', endIso: '2026-01-01T01:00:00Z' })`,
          '```',
          '',
          '## Detailed Reference',
          '',
          `Extended reference prose ${i}. `.repeat(160),
        ].join('\n'),
      })
    }

    const sixRequests = [
      { name: '@acme/inventory-ledger', symbols: ['createInventoryItem', 'updateInventoryItem'] },
      { name: '@acme/cron-scheduler', symbols: ['scheduleJob', 'JobScheduleInput'] },
      { name: '@acme/doc-pipeline', symbols: ['compileDocuments', 'DeclaredDocumentsInput'] },
      { name: '@acme/analytics-mod-0', symbols: ['aggregateMetric0', 'exportMetricCsv0'] },
      { name: '@acme/analytics-mod-1', symbols: ['aggregateMetric1', 'exportMetricCsv1'] },
      { name: '@acme/analytics-mod-2', symbols: ['aggregateMetric2', 'exportMetricCsv2'] },
    ]
    const contracts = sixRequests.map((req) =>
      resolvePackageContract({ name: req.name, symbols: req.symbols }, { fromDir: ws }),
    )
    const floors = contracts.map((c) => estimateContractRequiredFloor(c))

    // Explicit caller max_chars (8,000) strictly bounds serialized batch output while preserving
    // primary facts, and omitting max_chars allows the complete 6-package batch within 100,000!
    const tightBudgets = resolveDocBatchBudgets(
      sixRequests.map((r, idx) => ({
        symbols: r.symbols,
        maxChars: 6_000,
        requiredFloor: floors[idx],
      })),
      8_000,
    )
    expect(tightBudgets.totalBudget).toBe(8_000)
    expect(tightBudgets.serializedCap).toBe(8_000)

    const detailed = renderPackageContractsBatchDetailed(contracts, {
      maxChars: 7_200,
      itemAllowances: tightBudgets.itemAllowances,
      toolStyle: 'mcp',
    })
    const boundedText = repackWholeUnitsForSerializedBudget(
      detailed.fullText,
      8_000,
      (text) => JSON.stringify({ content: [{ type: 'text', text }] }).length,
    )
    const serializedEnvelope = JSON.stringify({ content: [{ type: 'text', text: boundedText }] })
    expect(serializedEnvelope.length).toBeLessThanOrEqual(8_000)
    expect(boundedText).not.toContain('\u2014')
    assertAllTsFencesParseCleanly(boundedText)
    // Requested primary facts survive concisely in the explicit tight batch.
    expect(boundedText).toContain('createInventoryItem(')
    expect(boundedText).toContain('scheduleJob(')
    expect(boundedText).toContain('compileDocuments(')

    // Omitted max_chars delivers the full 6-package batch within the 100,000 transport ceiling.
    const fullDefault = resolveDocBatchBudgets(
      contracts.slice(0, 4).map(() => ({ fullView: true })),
      37_500,
    )
    expect(fullDefault.totalBudget).toBe(37_500)
    expect(fullDefault.serializedCap).toBe(37_500)

    const continuedBudgets = resolveDocBatchBudgets(
      sixRequests.map((r, idx) => ({ symbols: r.symbols, requiredFloor: floors[idx] })),
      undefined,
    )
    expect(continuedBudgets.totalBudget).toBe(DOC_BATCH_HARD_MAX_CHARS)
    const continuedDetailed = renderPackageContractsBatchDetailed(contracts, {
      maxChars: continuedBudgets.totalBudget,
      itemAllowances: continuedBudgets.itemAllowances,
      toolStyle: 'mcp',
    })
    expect(continuedDetailed.omittedPackages).toEqual([])
    expect(continuedDetailed.fullText).toContain('exportMetricCsv2(')
  })

  it('Wave 32: reserves fair minimum space per independent selector in mixed batches so a heavy contract never starves sibling search/section/types entries', () => {
    const ws = makeWorkspace('wave32-fair-')
    installSyntheticDomainSuite(ws)

    // Heavy UI-like contract with many large members (allowance 7,800).
    installPkg(ws, '@acme/heavy-ui', {
      'package.json': JSON.stringify({
        name: '@acme/heavy-ui',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface HugeDesignSystem {',
        ...Array.from(
          { length: 45 },
          (_, i) =>
            `  componentStyle_${i}: (opts?: { variant?: 'primary' | 'secondary' | 'ghost'; size?: 'sm' | 'md' | 'lg' }) => string;`,
        ),
        '}',
        'export declare function renderDesignButton(props: { label: string; styleMap: HugeDesignSystem }): string;',
      ].join('\n'),
    })

    const heavyContract = resolvePackageContract(
      { name: '@acme/heavy-ui', symbols: ['HugeDesignSystem', 'renderDesignButton'] },
      { fromDir: ws },
    )
    const longSearchBody = Array.from(
      { length: 24 },
      (_, i) =>
        `- Match ${i + 1}: token --ui-surface-${i} controls elevation layer ${i} and border contrast.`,
    ).join('\n')
    const longSectionBody = Array.from(
      { length: 24 },
      (_, i) =>
        `Section paragraph ${i + 1}: layout breakpoint rule ${i} preserves accessible focus rings and keyboard navigation.`,
    ).join('\n\n')

    const makeItems = (reverse: boolean): JointBatchDocItem[] => {
      const heavyItem: JointBatchDocItem = {
        kind: 'contract',
        contract: heavyContract,
        allowance: 7_800,
      }
      const searchItem: JointBatchDocItem = {
        kind: 'doc',
        short: '@acme/tokens',
        heading: '## @acme/tokens (search)',
        allowance: 2_000,
        estimatedChars: longSearchBody.length,
        renderToBudget: (budget) => longSearchBody.slice(0, budget),
      }
      const sectionItem: JointBatchDocItem = {
        kind: 'doc',
        short: '@acme/layout',
        heading: '## @acme/layout (section: Breakpoints)',
        allowance: 2_000,
        estimatedChars: longSectionBody.length,
        renderToBudget: (budget) => longSectionBody.slice(0, budget),
      }
      return reverse ? [sectionItem, searchItem, heavyItem] : [heavyItem, searchItem, sectionItem]
    }

    for (const reverse of [false, true]) {
      const out = renderJointDocBatch(makeItems(reverse), {
        maxChars: DOC_BATCH_SOFT_MAX_CHARS,
        toolStyle: 'mcp',
      })
      expect(out.length).toBeLessThanOrEqual(DOC_BATCH_SOFT_MAX_CHARS)
      expect(out).not.toContain('\u2014')
      assertAllTsFencesParseCleanly(out)

      const parts = out.split('\n\n===\n\n')
      expect(parts).toHaveLength(3)
      const searchPart = parts.find((p) => p.includes('## @acme/tokens'))!
      const sectionPart = parts.find((p) => p.includes('## @acme/layout'))!
      const heavyPart = parts.find((p) => p.includes('@acme/heavy-ui'))!
      // Neither sibling is starved to ~200 chars; every independent selector keeps >= 1,100 chars!
      expect(searchPart.length).toBeGreaterThanOrEqual(1_100)
      expect(sectionPart.length).toBeGreaterThanOrEqual(1_100)
      expect(heavyPart.length).toBeGreaterThanOrEqual(1_100)
    }

    // Mixed `view: "types"` + `contract` + `search` batch packs complete declarations with 0 mid-block slicing.
    const typesBase = resolvePackageTypesView(
      { name: '@acme/inventory-ledger', symbols: ['createInventoryItem', 'InventoryCategory'] },
      { fromDir: ws },
    )
    expect(typesBase.found).toBe(true)
    const mixedWithTypes = renderJointDocBatch(
      [
        {
          kind: 'types',
          short: '@acme/inventory-ledger',
          allowance: 9_600,
          estimatedChars: typesBase.doc.length,
          renderToBudget: (budget) =>
            resolvePackageTypesView(
              {
                name: '@acme/inventory-ledger',
                symbols: ['createInventoryItem', 'InventoryCategory'],
                maxChars: budget,
              },
              { fromDir: ws },
            ).doc,
        },
        { kind: 'contract', contract: heavyContract, allowance: 7_800 },
        {
          kind: 'doc',
          short: '@acme/tokens',
          heading: '## @acme/tokens (search)',
          allowance: 2_000,
          estimatedChars: longSearchBody.length,
          renderToBudget: (budget) => longSearchBody.slice(0, budget),
        },
      ],
      { maxChars: 10_200, toolStyle: 'mcp' },
    )
    expect(mixedWithTypes.length).toBeLessThanOrEqual(10_200)
    expect(mixedWithTypes).toContain('export declare function createInventoryItem')
    expect(mixedWithTypes).toContain('export enum InventoryCategory')
    const tokenSlice = mixedWithTypes
      .split('\n\n===\n\n')
      .find((p) => p.includes('## @acme/tokens'))!
    expect(tokenSlice.length).toBeGreaterThanOrEqual(1_200)
    assertAllTsFencesParseCleanly(mixedWithTypes)
  })

  it('preserves complete-sentence behavioral guarantees without mid-clause ellipsis, prevents Runtime behavior starvation, and prioritizes subpath guarantees', () => {
    const ws = makeWorkspace('compact-guarantees-')
    installPkg(ws, '@acme/site-engine', {
      'package.json': JSON.stringify({
        name: '@acme/site-engine',
        version: '1.2.0',
        type: 'module',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './annotated': { types: './dist/annotated.d.ts', import: './dist/annotated.js' },
        },
      }),
      'dist/index.d.ts': [
        'export interface BigConfigA { a1: string; a2: string; a3: string; a4: string; a5: string; a6: string; }',
        'export interface BigConfigB { b1: string; b2: string; b3: string; b4: string; b5: string; b6: string; }',
        'export interface BigConfigC { c1: string; c2: string; c3: string; c4: string; c5: string; c6: string; }',
        'export interface BigResult { ok: boolean; files: string[]; meta: BigConfigA; extra: BigConfigB; stats: BigConfigC; }',
        'export declare function buildSite(cfg: BigConfigA, extra?: BigConfigB, more?: BigConfigC): Promise<BigResult>;',
        'export declare function previewSite(cfg: BigConfigA): Promise<void>;',
        'export declare function exportFeed(cfg: BigConfigB): string;',
        'export declare function verifyOutput(cfg: BigConfigC): Promise<boolean>;',
      ].join('\n'),
      'dist/annotated.d.ts': [
        '/**',
        ' * Annotated document publishing subpath.',
        ' *',
        ' * ### Key Contracts',
        ' *',
        ' * - **Emitted assets:** emits `<postDir>/provenance.json`, unconditional `margin-notes.css`, and conditional `margin-notes.js` (only when `layout.hasNotes === true`).',
        ' * - **Emitted files vs directory URLs:** use `published.href(relPath)` strictly for emitted files such as `margin-notes.css` and `provenance.json`. Use `withBase(routes.postPath(slug), site.basePath)` for HTML directory routes.',
        ' * - **Section grouping defaults:** headingless documents default to `includeLead: true` with `minWords: 40` non-heading prose words and default note kinds `summary` and `provenance`.',
        ' */',
        'export interface AnnotatedOptions { markdown: string; basePath?: string; }',
        'export interface AnnotatedResult { html: string; hasNotes: boolean; }',
        'export declare function prepareAnnotatedDocument(options: AnnotatedOptions): Promise<AnnotatedResult>;',
        'export declare function createAnnotatedSiteHooks(): { name: string };',
      ].join('\n'),
      'README.md': [
        '# @acme/site-engine',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { buildSite } from '@acme/site-engine'",
        "await buildSite({ a1: '1', a2: '2', a3: '3', a4: '4', a5: '5', a6: '6' })",
        '```',
        '',
        '## Behavioral Guarantees',
        '',
        '- **Long single guarantee past 260 chars:** verify caller authorization before mutating any state, atomically claim the attempt token in SQL using an explicit compare-and-swap predicate so concurrent requests receive HTTP 409, include the attempt identifier in provider metadata, and persist the final audit timestamp column (`created_at`) before returning 200.',
        '- **Multi-sentence guarantee:** First sentence explains atomic staging and rollback safety across temporary build directories. Second sentence explains that symlinks escaping the output root fail closed with HTTP 403 before publishing.',
      ].join('\n'),
    })

    // 1. Root bare contract MUST render Runtime behavior (never starved to 0) with 0 mid-sentence `...`
    const rootContract = resolvePackageContract({ name: '@acme/site-engine' }, { fromDir: ws })
    const renderedRoot = renderPackageContract(rootContract, { toolStyle: 'mcp' })
    expect(renderedRoot.length).toBeLessThanOrEqual(8_000)
    expect(renderedRoot).toContain('Runtime behavior:')
    const rootBullets = renderedRoot
      .split('Runtime behavior:\n')[1]!
      .split('\n\n')[0]!
      .split('\n')
      .filter((l) => l.startsWith('- '))
    expect(rootBullets.length).toBeGreaterThan(0)
    for (const b of rootBullets) {
      expect(b.trim().endsWith('...'), `must not end mid-sentence: ${b}`).toBe(false)
    }
    expect(renderedRoot).toContain('created_at')

    // 2. Root types view keeps complete sentences with 0 mid-sentence `...` within 12 KB
    const rootTypes = resolvePackageTypesView({ name: '@acme/site-engine' }, { fromDir: ws })
    expect(Buffer.byteLength(rootTypes.doc, 'utf8')).toBeLessThanOrEqual(12_000)
    expect(rootTypes.doc).toContain('### Behavior & wiring')
    const rootTypesBullets = rootTypes.doc
      .split('### Behavior & wiring\n')[1]!
      .split('\n\n')[0]!
      .split('\n')
      .filter((l) => l.startsWith('- '))
    expect(rootTypesBullets.length).toBeGreaterThan(0)
    for (const b of rootTypesBullets) {
      expect(b.trim().endsWith('...'), `types bullet must not end mid-sentence: ${b}`).toBe(false)
    }
    expect(rootTypes.doc).toContain('created_at')

    // 3. Subpath `./annotated` retains subpath-specific guarantees ahead of parent prose in BOTH views
    const subContract = resolvePackageContract(
      { name: '@acme/site-engine/annotated', symbols: ['nonExistentSymbol'] },
      { fromDir: ws },
    )
    const renderedSub = renderPackageContract(subContract, { toolStyle: 'mcp' })
    expect(renderedSub).toContain('Runtime behavior:')
    expect(renderedSub).toContain('margin-notes.css')
    expect(renderedSub).toContain('margin-notes.js')
    expect(renderedSub).toContain('withBase')
    expect(renderedSub).toContain('published.href')
    expect(renderedSub).not.toContain('Long single guarantee past 260 chars')

    const subTypes = resolvePackageTypesView(
      { name: '@acme/site-engine/annotated', symbols: ['nonExistentSymbol'] },
      { fromDir: ws },
    )
    expect(subTypes.doc).toContain('### Behavior & wiring')
    expect(subTypes.doc).toContain('margin-notes.css')
    expect(subTypes.doc).toContain('margin-notes.js')
    expect(subTypes.doc).toContain('withBase')
    expect(subTypes.doc).toContain('published.href')
    expect(subTypes.doc).not.toContain('Long single guarantee past 260 chars')
  })

  it('Wave 34 P0.3-B: surfaces essential options, result shapes, direct discriminated unions, and behavioral guarantees on first targeted read within 3,200 chars, with strictly subpath-bound metadata', () => {
    const ws = makeWorkspace('wave34-p03b-')

    // 1. Synthetic unrelated multi-subpath package with declarative subpath-bound metadata in
    //    package.json (`molecule.contracts[subpath]`) and entry `.d.ts` `@contractTypes`.
    installPkg(ws, '@acme/billing-webhooks', {
      'package.json': JSON.stringify({
        name: '@acme/billing-webhooks',
        version: '2.4.0',
        type: 'module',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './webhooks': { types: './dist/webhooks.d.ts', import: './dist/webhooks.js' },
        },
        molecule: {
          contracts: {
            './webhooks': {
              symbols: ['createWebhookRouter'],
              relatedTypes: ['WebhookDeliveryOutcome'],
              guarantees: [
                'createWebhookRouter verifies HMAC-SHA256 signatures before JSON parsing and returns HTTP 401 on invalid signatures.',
              ],
            },
          },
        },
      }),
      'dist/index.d.ts': [
        'export interface BillingAccount { id: string; currency: string; }',
        'export declare function getBillingAccount(id: string): Promise<BillingAccount | null>;',
      ].join('\n'),
      'dist/webhooks.d.ts': [
        '/**',
        ' * Billing webhook router subpath.',
        ' * @contractTypes WebhookFailureCode',
        ' */',
        "export type WebhookFailureCode = 'invalid_signature' | 'replay_detected' | 'unknown_event';",
        'export interface WebhookDelivered { readonly ok: true; readonly eventId: string; readonly handledAt: string; }',
        'export interface WebhookRejected { readonly ok: false; readonly code: WebhookFailureCode; readonly retryable: boolean; }',
        'export type WebhookDeliveryOutcome = WebhookDelivered | WebhookRejected;',
        'export interface CreateWebhookRouterOptions {',
        '  signingSecret: string;',
        '  /** Replay window tolerance in seconds (defaults to 300). */',
        '  toleranceSeconds?: number;',
        '  onDelivered?: (outcome: WebhookDeliveryOutcome) => Promise<void> | void;',
        '}',
        'export interface WebhookRouterHandle {',
        '  handleRawBody(rawBody: string, signature: string): Promise<WebhookDeliveryOutcome>;',
        '}',
        '/** Create a signature-verified webhook router. @throws {Error} When signingSecret is empty or toleranceSeconds is not a positive integer. */',
        'export declare function createWebhookRouter(options: CreateWebhookRouterOptions): WebhookRouterHandle;',
      ].join('\n'),
      'README.md': [
        '# @acme/billing-webhooks',
        '',
        '## Behavioral Guarantees',
        '',
        '- Root `getBillingAccount` returns `null` (never throws) when an account ID is unknown.',
      ].join('\n'),
    })

    // Targeted read on `./webhooks` MUST surface options, result, discriminated union, failure code,
    // multiline @throws, and subpath-bound guarantee within Wave 34's 3,200-char targeted budget.
    const subContract = resolvePackageContract(
      { name: '@acme/billing-webhooks/webhooks', symbols: ['createWebhookRouter'] },
      { fromDir: ws },
    )
    const renderedSub = renderPackageContract(subContract, { maxChars: 3_200 })
    expect(renderedSub.length).toBeLessThanOrEqual(3_200)
    expect(renderedSub).toContain('createWebhookRouter')
    expect(renderedSub).toContain('CreateWebhookRouterOptions')
    expect(renderedSub).toContain('WebhookRouterHandle')
    expect(renderedSub).toContain('WebhookDeliveryOutcome')
    expect(renderedSub).toContain('WebhookFailureCode')
    expect(renderedSub).toContain('HMAC-SHA256')
    expect(renderedSub).toContain('toleranceSeconds is not a positive integer')
    expect(renderedSub).not.toContain('\u2014')

    // Negative control: `./webhooks` metadata MUST NOT leak onto root `.`!
    const rootContract = resolvePackageContract(
      { name: '@acme/billing-webhooks', symbols: ['getBillingAccount'] },
      { fromDir: ws },
    )
    const renderedRoot = renderPackageContract(rootContract, { maxChars: 3_200 })
    expect(renderedRoot).toContain('getBillingAccount')
    expect(renderedRoot).not.toContain('HMAC-SHA256')
    expect(renderedRoot).not.toContain('WebhookDeliveryOutcome')

    // 2. Real workspace-installed targets from the blueprint within Wave 34's 3,200-char targeted cap.
    const workspaceRoot = dirname(process.cwd())
    const checks: Array<{
      name: string
      symbols: string[]
      mustContain: string[]
      mustNotContain?: string[]
    }> = [
      {
        name: '@molecule/api-resource-article/express',
        symbols: ['createArticleRouter'],
        mustContain: [
          'CreateArticleRouterOptions',
          'ArticleRouterFactory',
          'HTTP routes:',
          'Query params:',
          'preserveSlug',
        ],
        mustNotContain: ['Contract defaults:', 'Exact response shapes:'],
      },
      {
        name: '@molecule/api-static-site/annotated',
        symbols: ['createAnnotatedSiteHooks'],
        mustContain: [
          'AnnotatedSiteHooksOptions',
          'BuildSiteHooks',
          'Runtime behavior:',
          'margin-notes.css',
        ],
      },
      {
        name: '@molecule/api-static-site/annotated',
        symbols: ['prepareAnnotatedDocument'],
        mustContain: [
          'PrepareAnnotatedDocumentOptions',
          'PreparedAnnotatedDocument',
          'SummaryFailurePolicy',
          'AnnotatedPublishedSummary',
          'Runtime behavior:',
        ],
      },
      {
        name: '@molecule/api-ai-summarization-llm',
        symbols: ['createPublishedSummaries'],
        mustContain: [
          'CreatePublishedSummariesOptions',
          'PublishedSummary',
          'PublishedSummaryUnavailable',
          'PublishedSummaryFailurePolicy',
          'Runtime behavior:',
        ],
      },
      {
        name: '@molecule/app-react',
        symbols: ['useListRoute'],
        mustContain: [
          'ListRouteResult',
          'ListRouteOptions',
          'ListRouteAuth',
          'positive safe integer, or a protected view has no `auth`',
        ],
        mustNotContain: ['useProfileForm', 'useTranslation'],
      },
    ]

    for (const check of checks) {
      const basePkg = check.name.split('/').slice(0, 2).join('/')
      if (
        !fs.existsSync(join(workspaceRoot, 'node_modules', ...basePkg.split('/'), 'package.json'))
      ) {
        continue
      }
      const contract = resolvePackageContract(
        { name: check.name, symbols: check.symbols },
        { fromDir: workspaceRoot },
      )
      const rendered = renderPackageContract(contract, { maxChars: 3_200 })
      expect(rendered.length, `${check.name} ${check.symbols}`).toBeLessThanOrEqual(3_200)
      expect(rendered, `${check.name} no em-dash`).not.toContain('\u2014')
      for (const token of check.mustContain) {
        expect(rendered, `${check.name} includes ${token}`).toContain(token)
      }
      for (const forbidden of check.mustNotContain ?? []) {
        expect(rendered, `${check.name} excludes ${forbidden}`).not.toContain(forbidden)
      }
    }
  })

  it('Wave 35 A2: enforces contract packing order, deduplicates overlapping requests by (package, version, source, subpath, selector identity) preserving complementary members, elides giant schema internals, and returns accurate missing-symbol alternatives', () => {
    const ws = makeWorkspace('wave35-a2-')
    installSyntheticDomainSuite(ws)

    // 1. Packing order on bare contract under constrained budget:
    //    (1) import + principal callable signatures, (2) required inputs/discriminated options/returns,
    //    (3) consequential behavioral guarantees & failure behavior, (4) complete runnable example,
    //    (5) optional exports/depth-2+ prose.
    const inv = resolvePackageContract({ name: '@acme/inventory-ledger' }, { fromDir: ws })
    // Under a tight 1,900-char ceiling, Priorities 1-3 (import + principal signatures, required
    // input/return types, consequential behavioral guarantees) win ahead of the runnable example
    // and secondary debug helpers (`formatDebugLedgerLine`, `normalizeSkuInternal`).
    const tightBare = renderPackageContract(inv, { maxChars: 1_900, toolStyle: 'mcp' })
    expect(tightBare.length).toBeLessThanOrEqual(1_900)
    expect(tightBare).toContain("from '@acme/inventory-ledger'")
    expect(tightBare).toContain('function createInventoryItem(')
    expect(tightBare).toContain('function listInventoryItems(')
    expect(tightBare).toContain('interface CreateInventoryItemInput')
    expect(tightBare).toContain('type InventoryMutationOutcome =')
    expect(tightBare).toContain('Runtime behavior:')
    expect(tightBare).toContain('HTTP 401')
    expect(tightBare).not.toContain('formatDebugLedgerLine(')
    expect(tightBare).not.toContain('Architectural narrative')
    expect(tightBare).not.toContain('\u2014')
    assertAllTsFencesParseCleanly(tightBare)

    // With normal bare room (2,200 chars), Priority 4 (one complete runnable example) fits cleanly
    // right after Priority 3 (`Runtime behavior:`), while secondary helpers still stay out of the way.
    const normalBare = renderPackageContract(inv, { maxChars: 2_200, toolStyle: 'mcp' })
    expect(normalBare.length).toBeLessThanOrEqual(2_200)
    expect(normalBare).toContain('interface CreateInventoryItemInput')
    expect(normalBare).toContain('Runtime behavior:')
    expect(normalBare).toContain('Example:')
    expect(normalBare.indexOf('Runtime behavior:')).toBeLessThan(normalBare.indexOf('Example:'))
    expect(normalBare).not.toContain('Architectural narrative')
    expect(normalBare).not.toContain('\u2014')
    assertAllTsFencesParseCleanly(normalBare)

    // Prospective README packing order: imports -> options/defaults -> behavioral/failure contract -> example -> prose.
    const prospReadme = [
      '# @acme/prosp-mailer',
      '',
      'Long introductory marketing prose explaining email delivery philosophy across teams. '.repeat(
        8,
      ),
      '',
      '## Options',
      '- `from`: required default sender address.',
      '- `retryLimit`: defaults to 3 attempts.',
      '',
      '## Failure Behavior',
      '- Throws `BounceRejectedError` on HTTP 422 invalid recipient addresses.',
      '',
      '## Quick Start',
      '',
      '```ts',
      "import { sendMail } from '@acme/prosp-mailer'",
      "await sendMail({ to: 'ops@example.com', subject: 'Hi' })",
      '```',
    ].join('\n')
    const prospView = packageDocView(prospReadme, {
      sectionHint: 'read_package_doc({ name: "@acme/prosp-mailer", section: "<heading>" })',
      maxChars: 950,
      omitSectionIndex: true,
    }).text
    const idxImports = prospView.indexOf('Imports (from README):')
    const idxOptions = prospView.indexOf('Options & defaults:')
    const idxBehavior = prospView.indexOf('Behavioral contract (prospective, from README):')
    const idxExample = prospView.indexOf('await sendMail(')
    expect(idxImports).toBeGreaterThan(-1)
    expect(idxOptions).toBeGreaterThan(idxImports)
    expect(idxBehavior).toBeGreaterThan(idxOptions)
    expect(idxExample).toBeGreaterThan(idxBehavior)
    expect(prospView).not.toContain('\u2014')

    // 2. Request & contract deduplication by (package, version, source, subpath, selector identity)
    //    preserving complementary members without cross-contaminating distinct symbols or versions.
    const normMerged = normalizePackageDocRequests([
      { name: '@acme/ui', version: '1.0.0', symbols: ['ThemeMap'], members: ['flex', 'grid'] },
      { name: '@acme/ui', version: '1.0.0', symbols: ['ThemeMap'], members: ['grid', 'surface'] },
      { name: '@acme/ui', version: '2.0.0', symbols: ['ThemeMap'], members: ['flex'] },
      { name: '@acme/ui', version: '1.0.0', symbols: ['Button'], members: ['variant'] },
      { name: '@acme/ui/testing', version: '1.0.0', symbols: ['renderHarness'] },
    ])
    expect(normMerged).toHaveLength(4)
    expect(normMerged[0]).toMatchObject({
      packageName: '@acme/ui',
      version: '1.0.0',
      symbols: ['ThemeMap'],
      members: ['flex', 'grid', 'surface'],
    })
    expect(normMerged[1]).toMatchObject({ packageName: '@acme/ui', version: '2.0.0' })
    expect(normMerged[2]).toMatchObject({
      packageName: '@acme/ui',
      symbols: ['Button'],
      members: ['variant'],
    })
    expect(normMerged[3]).toMatchObject({ importPath: '@acme/ui/testing' })

    const baseContract: PackageContract = {
      packageName: '@acme/ui-tokens',
      importPath: '@acme/ui-tokens',
      subpath: '.',
      version: '1.0.0',
      source: 'installed',
      availableSubpaths: ['.', './testing'],
      allExports: ['TokenMap'],
      symbols: [
        {
          name: 'TokenMap',
          kind: 'interface',
          importPath: '@acme/ui-tokens',
          requested: true,
          declarations: [
            'export interface TokenMap { flex: string; grid: string; surface: string; }',
          ],
          selectedMembers: [
            { name: 'flex', optional: false, type: 'string' },
            { name: 'grid', optional: false, type: 'string' },
          ],
        },
      ],
      referencedTypes: [],
      diagnostics: [],
      omittedExports: [],
      unresolvedTypes: [],
      incomplete: false,
    }
    const complementaryContract: PackageContract = {
      ...baseContract,
      symbols: [
        {
          ...baseContract.symbols[0]!,
          selectedMembers: [
            { name: 'grid', optional: false, type: 'string' },
            { name: 'surface', optional: false, type: 'string' },
          ],
        },
      ],
    }
    const overlaySamePkg: PackageContract = {
      ...baseContract,
      source: 'local-overlay',
      overlayDigest: 'ov-1',
    }
    const v2SamePkg: PackageContract = {
      ...baseContract,
      version: '2.0.0',
    }
    const dedupRes = deduplicateOverlappingContracts([
      baseContract,
      complementaryContract,
      overlaySamePkg,
      v2SamePkg,
    ])
    expect(dedupRes.contracts).toHaveLength(3)
    expect(dedupRes.contracts[0]!.symbols[0]!.selectedMembers?.map((m) => m.name)).toEqual([
      'flex',
      'grid',
      'surface',
    ])
    expect(dedupRes.contracts[1]!.source).toBe('local-overlay')
    expect(dedupRes.contracts[2]!.version).toBe('2.0.0')

    const renderedDedup = renderPackageContractsBatch([baseContract, complementaryContract], {
      maxChars: 3_000,
    })
    expect(renderedDedup.match(/## @acme\/ui-tokens/g)).toHaveLength(1)
    expect(renderedDedup).toContain('flex: string')
    expect(renderedDedup).toContain('grid: string')
    expect(renderedDedup).toContain('surface: string')
    assertAllTsFencesParseCleanly(renderedDedup)

    // 3. Avoid dumping giant schema internals when caller asks for an input shape.
    const bloatedSchemaContract: PackageContract = {
      packageName: '@acme/schema-kit',
      importPath: '@acme/schema-kit',
      subpath: '.',
      version: '1.0.0',
      source: 'installed',
      availableSubpaths: ['.'],
      allExports: ['createOrderSchema', 'CreateOrderInput'],
      symbols: [
        {
          name: 'createOrderSchema',
          kind: 'const',
          importPath: '@acme/schema-kit',
          requested: true,
          declarations: [
            `export declare const createOrderSchema: z.ZodObject<{ ${Array.from({ length: 12 }, (_, i) => `field_${i}: z.ZodOptional<z.ZodDefault<z.ZodString>>`).join('; ')} }, z.core.$strip>;`,
          ],
          expanded: {
            label: 'Schema shape',
            declaration: '{ sku: string; qty: number; note?: string; }',
          },
        },
      ],
      referencedTypes: [
        {
          name: 'ZodObject',
          packageName: 'zod',
          declaration: 'export interface ZodObject<T> { _def: $ZodTypeInternals; shape: T; }',
          depth: 1,
        },
        {
          name: '$ZodTypeInternals',
          packageName: 'zod',
          declaration: 'export interface $ZodTypeInternals { internal: true; }',
          depth: 1,
        },
      ],
      diagnostics: [],
      omittedExports: ['CreateOrderInput'],
      unresolvedTypes: [],
      incomplete: false,
    }
    const schemaOut = renderPackageContract(bloatedSchemaContract, { maxChars: 2_500 })
    expect(schemaOut).toContain('// Schema shape for createOrderSchema:')
    expect(schemaOut).toContain('sku: string;')
    expect(schemaOut).not.toContain('z.ZodObject<')
    expect(schemaOut).not.toContain('$ZodTypeInternals')
    expect(schemaOut).not.toContain('z.core.$strip')
    assertAllTsFencesParseCleanly(schemaOut)

    // 4. Accurate closest real export alternatives for missing symbols (including SCREAMING_SNAKE_CASE and collection synonyms).
    const candidates = [
      { name: 'ARTICLE_LIMITS', kind: 'const' as const },
      { name: 'Article', kind: 'interface' as const },
      { name: 'allTags', kind: 'function' as const },
      { name: 'getArticleBySlug', kind: 'function' as const },
      { name: 'registerArticleResourceAccess', kind: 'function' as const },
      { name: 'CreateArticleRouterOptions', kind: 'interface' as const },
    ]
    expect(rankMissingSymbolCandidates('ArticleLimits', candidates)[0]?.name).toBe('ARTICLE_LIMITS')
    expect(rankMissingSymbolCandidates('listTags', candidates)[0]?.name).toBe('allTags')
    expect(rankMissingSymbolCandidates('findArticleBySlug', candidates)[0]?.name).toBe(
      'getArticleBySlug',
    )
    expect(rankMissingSymbolCandidates('registerArticleAccessPolicy', candidates)[0]?.name).toBe(
      'registerArticleResourceAccess',
    )
    expect(rankMissingSymbolCandidates('ArticleRouterOptions', candidates)[0]?.name).toBe(
      'CreateArticleRouterOptions',
    )

    // Even when a contract's missing_symbol diagnostic lacks pre-populated suggestions, renderer derives accurate real exports.
    const missingNoSugg: PackageContract = {
      ...baseContract,
      allExports: ['ARTICLE_LIMITS', 'allTags', 'getArticleBySlug'],
      symbols: [],
      diagnostics: [
        {
          code: 'missing_symbol',
          target: 'ArticleLimits',
          message: 'Export "ArticleLimits" was not found.',
        },
      ],
    }
    const missingOut = renderPackageContract(missingNoSugg)
    expect(missingOut).toContain('Missing export: "ArticleLimits" (closest: ARTICLE_LIMITS')
    expect(missingOut).not.toContain('\u2014')
  })

  it('Wave 39: preserves mutually-exclusive union option types, prioritizes companions and authored guarantees below 12,000 chars, and keeps batch missing-symbol suggestions alongside repeat backreferences', () => {
    const ws = makeWorkspace('wave39-first-read-')

    // 1. Mutually-exclusive union intersection (`Base & ({ cache?: ...; cacheFilePath?: never } | { cache?: never; cacheFilePath?: ... })`)
    //    stays un-flattened so callers see the exact exclusivity contract instead of a duplicated lossy interface.
    writeFiles(join(ws, 'node_modules', '@acme', 'exclusive-cache'), {
      'package.json': JSON.stringify({
        name: '@acme/exclusive-cache',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface BaseCacheOptions { readonly offline?: boolean; readonly ttlMs?: number; }',
        'export type CacheTarget = { readonly cache?: object; readonly cacheFilePath?: never } | { readonly cache?: never; readonly cacheFilePath?: string };',
        'export type RunCacheOptions = BaseCacheOptions & CacheTarget;',
        'export declare function runWithCache(options: RunCacheOptions): Promise<void>;',
      ].join('\n'),
    })
    const exclContract = resolvePackageContract(
      { name: '@acme/exclusive-cache', symbols: ['runWithCache'] },
      { fromDir: ws },
    )
    const exclRendered = renderPackageContract(exclContract)
    expect(exclRendered).toContain('type RunCacheOptions = BaseCacheOptions & CacheTarget;')
    expect(exclRendered).toContain('cacheFilePath?: never')
    assertAllTsFencesParseCleanly(exclRendered)

    // 2. Priority-based whole-fact selection below 12,000 chars reserves companions + authored
    //    behavioral guarantees ahead of verbose secondary referenced types, and lists omitted
    //    guarantee topics when tight explicit `maxChars` genuinely cannot fit everything.
    writeFiles(join(ws, 'node_modules', '@acme', 'prio-subpath'), {
      'package.json': JSON.stringify({
        name: '@acme/prio-subpath',
        version: '1.0.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './engine': { types: './dist/engine.d.ts', import: './dist/engine.js' },
        },
        peerDependencies: { '@acme/optional-renderer': '^1.0.0' },
        peerDependenciesMeta: { '@acme/optional-renderer': { optional: true } },
        molecule: {
          contracts: {
            './engine': {
              companions: [
                {
                  package: '@acme/optional-renderer',
                  when: 'HTML rendering and interactive assets',
                },
              ],
            },
          },
        },
      }),
      'dist/index.d.ts': 'export declare function rootHelper(): string;\n',
      'dist/engine.d.ts': [
        '/**',
        ' * Engine subpath.',
        ' *',
        ' * @remarks',
        ' * ### Behavioral Guarantees',
        ' *',
        ' * - **Warm cache retention:** keep default `cacheFilePath` across online and keyless builds; never swap to an empty memory cache.',
        ' * - **Deterministic output:** emits identical manifests when source inputs and focus strings are unchanged.',
        ' */',
        'export interface EngineOptions { readonly cacheFilePath?: string; readonly strict?: boolean; }',
        'export interface VerboseTelemetryReport {',
        '  readonly a1: string; readonly a2: string; readonly a3: string; readonly a4: string;',
        '  readonly a5: string; readonly a6: string; readonly a7: string; readonly a8: string;',
        '  readonly a9: string; readonly a10: string; readonly a11: string; readonly a12: string;',
        '}',
        'export declare function runEngine(options?: EngineOptions): Promise<VerboseTelemetryReport>;',
      ].join('\n'),
    })
    const engineContract = resolvePackageContract(
      { name: '@acme/prio-subpath', subpath: './engine' },
      { fromDir: ws },
    )
    const engineMid = renderPackageContract(engineContract, { maxChars: 1_500, toolStyle: 'mcp' })
    expect(engineMid.length).toBeLessThanOrEqual(1_500)
    expect(engineMid).toContain('@acme/optional-renderer')
    expect(engineMid).toContain('Warm cache retention:')
    expect(engineMid).toContain('Deterministic output:')
    expect(engineMid).not.toContain('\u2014')

    const engineTight = renderPackageContract(engineContract, { maxChars: 650, toolStyle: 'mcp' })
    expect(engineTight.length).toBeLessThanOrEqual(650)
    expect(engineTight).toContain('Omitted (budget):')
    expect(engineTight).not.toContain('\u2014')

    // 3. Batch allocator keeps missing-symbol suggestions intact when a sibling entry is a
    //    suppressed repeat backreference (no empty-declaration recovery drop).
    const tracker = new PackageContractDeliveryTracker()
    const deliveredCtx = { contextEpoch: 1, contextRetained: true }
    renderPackageContract(exclContract, {
      delivery: {
        tracker,
        context: deliveredCtx,
        selector: { view: 'contract', symbols: ['runWithCache'] },
      },
    })
    const missingSibling = resolvePackageContract(
      { name: '@acme/prio-subpath', subpath: './engine', symbols: ['EngineRunner'] },
      { fromDir: ws },
    )
    const batchOut = renderPackageContractsBatch([exclContract, missingSibling], {
      maxChars: 2_400,
      toolStyle: 'mcp',
      delivery: {
        tracker,
        context: deliveredCtx,
        selectorsByIndex: [
          { view: 'contract', symbols: ['runWithCache'] },
          { view: 'contract', symbols: ['EngineRunner'] },
        ],
      },
    })
    expect(batchOut).toContain('Already delivered unchanged in current context')
    expect(batchOut).toContain('refresh: true')
    expect(batchOut).toContain('Missing export: "EngineRunner"')
    expect(batchOut).toContain('runEngine')
    expect(batchOut).not.toContain('\u2014')
  })

  it('W40-07: five unrelated packages under 10,000/6,500 and 12,000/7,500 reserve primary callables, overloads, required arg/return types, and primary constraints ahead of generic examples and low-priority siblings, with deterministic tiny+large reallocation and CLI/MCP parity', () => {
    const ws = makeWorkspace()

    const writePkg = (pkgName: string, files: Record<string, string>): void => {
      const dir = join(ws, 'node_modules', ...pkgName.split('/'))
      for (const [rel, content] of Object.entries(files)) {
        const abs = join(dir, rel)
        fs.mkdirSync(dirname(abs), { recursive: true })
        fs.writeFileSync(abs, content, 'utf8')
      }
    }

    const longBehavior = (prefix: string): string[] =>
      Array.from(
        { length: 6 },
        (_, i) =>
          `- ${prefix} rule ${i + 1}: enforces deterministic validation and serialization invariants across staged build outputs with strict error handling (${'detail '.repeat(14).trim()}).`,
      )

    writePkg('@acme/site-engine', {
      'package.json': JSON.stringify({
        name: '@acme/site-engine',
        version: '1.4.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './enriched': { types: './dist/enriched.d.ts', import: './dist/enriched.js' },
        },
      }),
      'README.md': [
        '# @acme/site-engine',
        '',
        '## Behavioral Guarantees',
        ...longBehavior('Engine'),
        '',
        '## Quick Start',
        '```ts',
        "import { buildProject, defineProjectHooks } from '@acme/site-engine'",
        'const hooks = defineProjectHooks({ validate: () => {} })',
        "await buildProject({ rootDir: '.', outDir: 'dist', basePath: '/' }, hooks)",
        '```',
      ].join('\n'),
      'dist/internal.d.ts': 'export interface InternalSecretState { token: string; }\n',
      'dist/index.d.ts': [
        "import type { InternalSecretState } from './internal.js';",
        'export interface SiteRecord { slug: string; title: string; date: string; tags: readonly string[]; }',
        'export interface BuildProjectOptions<T extends SiteRecord = SiteRecord> { rootDir: string; outDir: string; basePath?: string; drafts?: boolean; hooks?: BuildProjectHooks<T>; }',
        'export interface BuildProjectHooks<T extends SiteRecord = SiteRecord> { enrich?: (items: T[]) => T[]; extraFiles?: () => Record<string, string>; validate?: (dir: string) => void; }',
        'export interface BuildProjectSummary { count: number; emitRoot: string; }',
        'export declare function buildProject<T extends SiteRecord = SiteRecord>(options: BuildProjectOptions<T>): Promise<BuildProjectSummary>;',
        'export declare function buildProject<T extends SiteRecord = SiteRecord>(options: BuildProjectOptions<T>, hooks: BuildProjectHooks<T>): Promise<BuildProjectSummary>;',
        'export declare function defineProjectHooks<T extends SiteRecord = SiteRecord>(hooks?: BuildProjectHooks<T>): BuildProjectHooks<T>;',
        'export declare function inspectInternalState(): InternalSecretState;',
        'export declare function composeProjectHooks<T extends SiteRecord = SiteRecord>(...layers: BuildProjectHooks<T>[]): BuildProjectHooks<T>;',
        'export declare function siblingHelperOne(v: string): string;',
        'export declare function siblingHelperTwo(v: string): string;',
        'export declare function siblingHelperThree(v: string): string;',
      ].join('\n'),
      'dist/enriched.d.ts': [
        "import type { BuildProjectHooks, SiteRecord } from './index.js';",
        'export interface EnrichedHooksOptions<T extends SiteRecord = SiteRecord> { cacheFilePath?: string; offline?: boolean; policy?: { minWords?: number; maxWords?: number }; transform?: (rec: T) => T; }',
        'export declare function createEnrichedSiteHooks<T extends SiteRecord = SiteRecord>(options?: EnrichedHooksOptions<T>): BuildProjectHooks<T>;',
        'export declare function prepareEnrichedDoc(slug: string): { html: string; notes: number };',
        'export declare function extraSiblingAlpha(x: string): string;',
        'export declare function extraSiblingBeta(x: string): string;',
      ].join('\n'),
    })

    writePkg('@acme/markup-parser', {
      'package.json': JSON.stringify({
        name: '@acme/markup-parser',
        version: '2.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @acme/markup-parser',
        '',
        '## Behavioral Guarantees',
        ...longBehavior('Parser'),
        '',
        '## Quick Start',
        '```ts',
        "import { parseMarkup } from '@acme/markup-parser'",
        "parseMarkup('# Title', { headingIds: true })",
        '```',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface MarkupRenderOptions { sanitize?: boolean; headingIds?: boolean; basePath?: string; breaks?: boolean; }',
        'export interface ParsedMarkupResult { html: string; headings: Array<{ id: string; text: string }>; }',
        'export declare function parseMarkup(input: string, options?: MarkupRenderOptions): ParsedMarkupResult;',
        'export declare function escapeText(s: string): string;',
        'export declare function slugText(s: string): string;',
        'export declare function safeHref(s: string): boolean;',
      ].join('\n'),
    })

    writePkg('@acme/doc-loader', {
      'package.json': JSON.stringify({
        name: '@acme/doc-loader',
        version: '1.1.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @acme/doc-loader',
        '',
        '## Behavioral Guarantees',
        ...longBehavior('Loader'),
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface DocReadOptions { includeDrafts?: boolean; slugFrom?: "frontMatter" | "filename"; requiredFields?: readonly string[]; }',
        'export interface DocEntry { slug: string; body: string; frontMatter: Record<string, unknown>; }',
        'export declare function loadDocEntries(dir: string, options?: DocReadOptions): Promise<DocEntry[]>;',
        'export declare function parseDocMeta(raw: string): Record<string, unknown>;',
        'export declare function validateSlug(slug: string): boolean;',
      ].join('\n'),
    })

    writePkg('@acme/margin-layout', {
      'package.json': JSON.stringify({
        name: '@acme/margin-layout',
        version: '3.2.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @acme/margin-layout',
        '',
        '## Behavioral Guarantees',
        ...longBehavior('Margin'),
        '',
        '## Quick Start',
        '```ts',
        "import { layoutMarginNotes } from '@acme/margin-layout'",
        "layoutMarginNotes({ blocks: [], notes: [], panel: 'follow' })",
        '```',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface MarginLayoutOptions { blocks: readonly string[]; notes: readonly string[]; panel?: "follow" | "tap"; align?: "row" | "first"; }',
        'export interface MarginLayoutResult { html: string; switchesHtml: string; hasNotes: boolean; }',
        'export declare function layoutMarginNotes(options: MarginLayoutOptions): MarginLayoutResult;',
        'export declare function formatMarginAttrs(id: string): Record<string, string>;',
        'export declare function mergeMarginAttrs(...items: Record<string, string>[]): Record<string, string>;',
      ].join('\n'),
    })

    writePkg('@acme/tiny-util', {
      'package.json': JSON.stringify({
        name: '@acme/tiny-util',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts':
        'export declare function tinyClamp(n: number, min: number, max: number): number;\n',
    })

    const fiveRequests = [
      { name: '@acme/site-engine' },
      { name: '@acme/site-engine', subpath: './enriched' },
      { name: '@acme/markup-parser' },
      { name: '@acme/doc-loader' },
      { name: '@acme/margin-layout' },
    ] as const
    const contracts = fiveRequests.map((r) => resolvePackageContract(r, { fromDir: ws }))

    // 1. Replay under 10,000/6,500 and 12,000/7,500 (also testing tight 7,200/6,500 pressure).
    for (const [outerCap, itemCap] of [
      [7_200, 6_500],
      [10_000, 6_500],
      [12_000, 7_500],
    ] as const) {
      const budgetInfo = resolveDocBatchBudgets(
        contracts.map((c) => ({
          maxChars: itemCap,
          requiredFloor: estimateContractRequiredFloor(c),
        })),
        outerCap,
      )
      expect(budgetInfo.totalBudget).toBe(outerCap)
      expect(budgetInfo.serializedCap).toBe(outerCap)
      const detailed = renderPackageContractsBatchDetailed(contracts, {
        maxChars: budgetInfo.totalBudget,
        entryMaxChars: budgetInfo.entryCaps,
        itemAllowances: budgetInfo.itemAllowances,
        toolStyle: 'mcp',
      })
      const text = detailed.fullText
      expect(text.length, `${outerCap}/${itemCap}`).toBeLessThanOrEqual(outerCap)
      expect(text, `${outerCap}/${itemCap}`).not.toContain('\u2014')
      // All 5 identities survive in stable caller order (zero starvation).
      const positions = [
        text.indexOf('## @acme/site-engine@1.4.0'),
        text.indexOf('## @acme/site-engine/enriched@1.4.0'),
        text.indexOf('## @acme/markup-parser@2.0.0'),
        text.indexOf('## @acme/doc-loader@1.1.0'),
        text.indexOf('## @acme/margin-layout@3.2.0'),
      ]
      for (const pos of positions) expect(pos, `${outerCap}/${itemCap}`).toBeGreaterThanOrEqual(0)
      for (let i = 1; i < positions.length; i++) {
        expect(positions[i]!, `${outerCap}/${itemCap} order`).toBeGreaterThan(positions[i - 1]!)
      }
      // Overload links preserved for buildProject (both overloads present!).
      expect(text, `${outerCap}/${itemCap} overload 1`).toContain(
        'buildProject<T extends SiteRecord = SiteRecord>(options: BuildProjectOptions<T>): Promise<BuildProjectSummary>;',
      )
      expect(text, `${outerCap}/${itemCap} overload 2`).toContain(
        'buildProject<T extends SiteRecord = SiteRecord>(options: BuildProjectOptions<T>, hooks: BuildProjectHooks<T>): Promise<BuildProjectSummary>;',
      )
      // Required argument/return type shapes survive on first read for EVERY package!
      expect(text, `${outerCap}/${itemCap}`).toContain('interface BuildProjectOptions')
      expect(text, `${outerCap}/${itemCap}`).toContain('interface BuildProjectHooks')
      expect(text, `${outerCap}/${itemCap}`).toContain('interface EnrichedHooksOptions')
      expect(text, `${outerCap}/${itemCap}`).toContain('interface MarkupRenderOptions')
      expect(text, `${outerCap}/${itemCap}`).toContain('interface DocReadOptions')
      expect(text, `${outerCap}/${itemCap}`).toContain('interface MarginLayoutOptions')
      // Primary behavioral constraint survives for each package!
      expect(text, `${outerCap}/${itemCap}`).toContain('Engine rule 1:')
      expect(text, `${outerCap}/${itemCap}`).toContain('Parser rule 1:')
      expect(text, `${outerCap}/${itemCap}`).toContain('Loader rule 1:')
      expect(text, `${outerCap}/${itemCap}`).toContain('Margin rule 1:')
      // Shared BuildProjectHooks deduplicated across . and ./enriched (no duplicate full declaration).
      expect(text.match(/interface BuildProjectHooks/g)?.length ?? 0).toBe(1)
      // Unexported internal type is NEVER suggested in continuation!
      const contLine = detailed.trailingLines.find((l) => l.startsWith('Continue with '))
      if (contLine) {
        expect(contLine).not.toContain('InternalSecretState')
        // Explicit subpath preserved cleanly on ./enriched when present in continuation!
        if (contLine.includes('@acme/site-engine') && contLine.includes('enriched')) {
          expect(contLine).toContain('subpath: "./enriched"')
        }
      }
    }

    // 2. Tiny + Large deterministic reallocation regardless of caller order!
    const tiny = resolvePackageContract({ name: '@acme/tiny-util' }, { fromDir: ws })
    const large = contracts[0]!
    const forward = renderPackageContractsBatch([tiny, large], {
      maxChars: 2_600,
      itemAllowances: [estimateContractRequiredFloor(tiny), estimateContractRequiredFloor(large)],
    })
    const reversed = renderPackageContractsBatch([large, tiny], {
      maxChars: 2_600,
      itemAllowances: [estimateContractRequiredFloor(large), estimateContractRequiredFloor(tiny)],
    })
    for (const [label, out] of [
      ['tiny+large', forward],
      ['large+tiny', reversed],
    ] as const) {
      expect(out.length, label).toBeLessThanOrEqual(2_600)
      expect(out, label).toContain('function tinyClamp')
      expect(out, label).toContain('interface BuildProjectOptions')
      expect(out, label).toContain('interface BuildProjectHooks')
    }

    // 3. CLI vs MCP parity on delivered primary declarations under 7,200 cap.
    const cliOut = renderPackageContractsBatch(contracts, { maxChars: 7_200, toolStyle: 'cli' })
    expect(cliOut.length).toBeLessThanOrEqual(7_200)
    expect(cliOut).not.toContain('\u2014')
    expect(cliOut).toContain('interface BuildProjectOptions')
    expect(cliOut).toContain('interface BuildProjectHooks')
    expect(cliOut).toContain('interface MarkupRenderOptions')
    expect(cliOut).toContain('interface MarginLayoutOptions')
  })

  it('W40-P5 (H6, M22, M23, M24): enforces per-entry ceilings strictly including footers, preserves complete grouped or valid-cursor continuations without abandoning tail selectors, preserves per-owner omitted members, and emits executable multi-package CLI continuations', () => {
    const ws = makeWorkspace()
    const writeAcmePkg = (pkgName: string): void => {
      const dir = join(ws, 'node_modules', ...pkgName.split('/'))
      fs.mkdirSync(join(dir, 'dist'), { recursive: true })
      fs.writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({
          name: pkgName,
          version: '1.2.3',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'utf8',
      )
      const hiddenFields = Array.from({ length: 14 }, (_, i) => `  field${i}: string;`).join('\n')
      const runTasks = Array.from(
        { length: 10 },
        (_, i) =>
          `export declare function runTask${i}(input: Hidden, empty: boolean, timeoutMs: number): Promise<number>;`,
      ).join('\n')
      const helperMethods = Array.from(
        { length: 14 },
        (_, i) =>
          `  execute${i}(key: string, value: string, limit: number, window: Date): Promise<boolean>;`,
      ).join('\n')
      fs.writeFileSync(
        join(dir, 'dist', 'index.d.ts'),
        [
          `interface Hidden {\n${hiddenFields}\n}`,
          runTasks,
          `export interface Helpers {\n${helperMethods}\n}`,
          'export {}',
        ].join('\n'),
        'utf8',
      )
    }

    writeAcmePkg('@acme/alpha')
    writeAcmePkg('@acme/beta')
    writeAcmePkg('@acme/gamma')

    const allTasks = Array.from({ length: 10 }, (_, i) => `runTask${i}`)
    const allExecutes = Array.from({ length: 14 }, (_, i) => `execute${i}`)
    const contracts10 = ['@acme/alpha', '@acme/beta', '@acme/gamma'].map((name) =>
      resolvePackageContract({ name, symbols: allTasks }, { fromDir: ws }),
    )

    // M22 + M24: Direct detailed rendering at 2,500 AND 10,000 with explicit 500-char entry ceilings:
    // EVERY entry strictly <= 500 chars including its footer, ALL 3 packages kept, and the grouped
    // continuation carries EVERY SINGLE omitted runTask* (including runTask8 & runTask9, zero cutoff!).
    for (const totalBudget of [2_500, 10_000] as const) {
      const detailed = renderPackageContractsBatchDetailed(contracts10, {
        maxChars: totalBudget,
        entryMaxChars: [500, 500, 500],
        toolStyle: 'mcp',
      })
      expect(detailed.fullText.length, `M22/M24 ${totalBudget}`).toBeLessThanOrEqual(totalBudget)
      expect(detailed.fullText, `M22/M24 ${totalBudget}`).not.toContain('\u2014')
      expect(detailed.entries, `M22/M24 ${totalBudget} all 3 kept`).toHaveLength(3)
      expect(detailed.omittedPackages, `M22/M24 ${totalBudget} no dropped pkg`).toEqual([])
      for (const entry of detailed.entries) {
        expect(entry.text.length, `${totalBudget} ${entry.importPath} <= 500`).toBeLessThanOrEqual(
          500,
        )
        expect(entry.omittedSymbols.length).toBeGreaterThan(0)
      }
      const contLine = detailed.trailingLines.find((l) => l.startsWith('Continue with '))
      expect(contLine, `${totalBudget} continuation present`).toBeDefined()
      const contMatch = /^Continue with read_package_doc\((\{[\s\S]*\})\)$/.exec(contLine!)
      expect(contMatch, `${totalBudget} runnable JSON args`).not.toBeNull()
      const parsedArgs = JSON.parse(
        contMatch![1]!.replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)(\s*:)/g, '$1"$2"$3'),
      ) as { packages: Array<{ name: string; symbols?: string[] }> }
      expect(parsedArgs.packages).toHaveLength(3)
      for (let i = 0; i < 3; i++) {
        const entry = detailed.entries[i]!
        const nextPkg = parsedArgs.packages.find((p) => p.name === entry.packageName)
        expect(nextPkg?.symbols, `${totalBudget} complete tail for ${entry.packageName}`).toEqual(
          entry.omittedSymbols,
        )
        // Must include the very last requested symbols (runTask8, runTask9), never sliced to 3!
        expect(nextPkg?.symbols).toContain('runTask8')
        expect(nextPkg?.symbols).toContain('runTask9')
        // Internal unexported `Hidden` is NEVER suggested as a public symbol!
        expect(nextPkg?.symbols).not.toContain('Hidden')
      }

      // M24 CLI parity: preserves EVERY affected package and its OWN complete selectors in executable syntax!
      const cliDetailed = renderPackageContractsBatchDetailed(contracts10, {
        maxChars: totalBudget,
        entryMaxChars: [500, 500, 500],
        toolStyle: 'cli',
      })
      expect(cliDetailed.fullText.length, `CLI ${totalBudget}`).toBeLessThanOrEqual(totalBudget)
      const cliCont = cliDetailed.trailingLines.find((l) => l.startsWith('Continue with '))
      expect(cliCont, `CLI ${totalBudget} continuation`).toBeDefined()
      expect(cliCont).toContain('@acme/alpha')
      expect(cliCont).toContain('@acme/beta')
      expect(cliCont).toContain('@acme/gamma')
      expect(cliCont).toContain(' && ')
      expect(cliCont).toContain('runTask8')
      expect(cliCont).toContain('runTask9')
    }

    // M23: Shared 2,500 budget (no entry caps) AND tight 950 budget where Gamma is dropped:
    // BOTH MCP and CLI ALWAYS emit a runnable continuation (complete grouped call or valid cursor),
    // NEVER returning an omission-only response with free space!
    for (const toolStyle of ['mcp', 'cli'] as const) {
      for (const sharedCap of [2_500, 950, 520] as const) {
        const res = renderPackageContractsBatchDetailed(contracts10, {
          maxChars: sharedCap,
          toolStyle,
        })
        expect(res.fullText.length, `M23 ${toolStyle} ${sharedCap}`).toBeLessThanOrEqual(sharedCap)
        expect(res.fullText, `M23 ${toolStyle} ${sharedCap}`).not.toContain('\u2014')
        const contLine = res.trailingLines.find((l) => l.startsWith('Continue with '))
        expect(contLine, `M23 ${toolStyle} ${sharedCap} has continuation`).toBeDefined()
        const cursorMatch = /cursor(?::\s*|\s+)"(mc1_[^"]+)"/.exec(contLine!)
        if (cursorMatch?.[1]) {
          expect(
            decodeDocContinuationCursor(cursorMatch[1]),
            `M23 ${toolStyle} ${sharedCap} valid cursor`,
          ).not.toBeNull()
        } else {
          // Complete inline continuation must cover EVERY omitted symbol and EVERY dropped package!
          for (const dropped of res.omittedPackages) {
            expect(contLine, `M23 ${toolStyle} ${sharedCap} includes dropped ${dropped}`).toContain(
              dropped,
            )
          }
          for (const e of res.entries) {
            for (const sym of e.omittedSymbols) {
              expect(contLine, `M23 ${toolStyle} ${sharedCap} includes ${sym}`).toContain(sym)
            }
          }
        }
      }
    }

    // H6: Direct renderJointDocBatch with `@acme/alpha@1.2.3` (`symbols: ['Helpers']`,
    // `members: execute0..13`) + `@acme/beta` (`view: 'types'`, `symbols: ['runTask0']`) at 1,600 chars:
    // continuation preserves owner `Helpers`, `version: "1.2.3"`, subtracts delivered methods, and
    // lists ONLY the final omitted methods!
    const alphaMembersContract = resolvePackageContract(
      { name: '@acme/alpha', symbols: ['Helpers'], members: allExecutes },
      { fromDir: ws },
    )
    let betaLastRem: string[] = []
    const jointItems: JointBatchDocItem[] = [
      {
        kind: 'contract',
        contract: alphaMembersContract,
        requestMeta: {
          packageName: '@acme/alpha',
          subpath: '.',
          version: '1.2.3',
          symbols: ['Helpers'],
          members: allExecutes,
        },
      },
      {
        kind: 'types',
        short: '@acme/beta',
        requestMeta: {
          packageName: '@acme/beta',
          subpath: '.',
          version: '1.2.3',
          view: 'types',
          symbols: ['runTask0'],
        },
        hasRemaining: () => betaLastRem.length > 0,
        remainingSymbols: () => betaLastRem,
        renderToBudget: (budget, batchLedger) => {
          const tv = resolvePackageTypesView(
            { name: '@acme/beta', symbols: ['runTask0'], maxChars: budget },
            { fromDir: ws, batchLedger },
          )
          betaLastRem = [...tv.remainingSymbols]
          return tv.doc
        },
      },
    ]
    const jointOut = renderJointDocBatch(jointItems, { maxChars: 1_600, toolStyle: 'mcp' })
    expect(jointOut.length).toBeLessThanOrEqual(1_600)
    expect(jointOut).not.toContain('\u2014')
    const deliveredExecs = [...jointOut.matchAll(/\/\/\s+(execute\d+):/g)].map((m) => m[1]!)
    expect(deliveredExecs.length).toBeGreaterThan(0)
    expect(deliveredExecs.length).toBeLessThan(allExecutes.length)
    const expectedOmittedExecs = allExecutes.filter((m) => !deliveredExecs.includes(m))
    const jointContMatch = /Continue with read_package_doc\((\{[\s\S]*\})\)\s*$/m.exec(jointOut)
    expect(jointContMatch).not.toBeNull()
    const jointArgs = JSON.parse(
      jointContMatch![1]!.replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)(\s*:)/g, '$1"$2"$3'),
    ) as {
      name?: string
      version?: string
      symbols?: string[]
      members?: string[]
      packages?: Array<{ name: string; version?: string; symbols?: string[]; members?: string[] }>
    }
    const alphaNext = jointArgs.packages
      ? jointArgs.packages.find((p) => p.name === '@acme/alpha')
      : jointArgs
    expect(alphaNext?.version).toBe('1.2.3')
    expect(alphaNext?.symbols).toEqual(['Helpers'])
    expect(alphaNext?.members).toEqual(expectedOmittedExecs)
    for (const alreadySent of deliveredExecs) {
      expect(alphaNext?.members).not.toContain(alreadySent)
    }
  })
})
