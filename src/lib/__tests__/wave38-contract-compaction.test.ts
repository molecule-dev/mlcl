// @vitest-environment node
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import { clearRemoteCaches } from '../../../mcp/src/remote.js'
import { createStdioServer } from '../../../mcp/src/server.js'
import { BatchDeclarationLedger, PackageContractDeliveryTracker } from '../package-contract.js'
import {
  type JointBatchDocItem,
  renderJointDocBatch,
  renderPackageContract,
  renderPackageContractsBatch,
} from '../package-contract-renderer.js'
import {
  clearPackageContractCache,
  resolvePackageContract,
  resolvePackageTypesView,
} from '../package-contract-resolver.js'

const tempDirs: string[] = []
const MLCL_ROOT = path.resolve(import.meta.dirname, '..', '..', '..')
const WORKSPACE_ROOT = path.resolve(MLCL_ROOT, '..')
const SDK_ESM = path.join(
  MLCL_ROOT,
  'mcp',
  'node_modules',
  '@modelcontextprotocol',
  'sdk',
  'dist',
  'esm',
)

function makeWorkspace(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mlcl-w38-'))
  tempDirs.push(dir)
  return dir
}

function installFixturePkg(ws: string, pkgName: string, files: Record<string, string>): string {
  const pkgDir = path.join(ws, 'node_modules', ...pkgName.split('/'))
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(pkgDir, rel)
    fs.mkdirSync(path.dirname(abs), { recursive: true })
    fs.writeFileSync(abs, content, 'utf8')
  }
  return pkgDir
}

afterEach(() => {
  clearPackageContractCache()
  clearRemoteCaches()
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

interface McpTestClient {
  callTool(req: { name: string; arguments: Record<string, unknown> }): Promise<{
    content: Array<{ type?: string; text?: string }>
  }>
  close(): Promise<void>
}

async function withMcpClient<T>(
  fn: (client: McpTestClient) => Promise<T>,
  serverOptions?: Parameters<typeof createStdioServer>[0],
): Promise<T> {
  const { Client } = (await import(
    pathToFileURL(path.join(SDK_ESM, 'client', 'index.js')).href
  )) as {
    Client: new (info: {
      name: string
      version: string
    }) => McpTestClient & { connect(t: unknown): Promise<void> }
  }
  const { InMemoryTransport } = (await import(
    pathToFileURL(path.join(SDK_ESM, 'inMemory.js')).href
  )) as { InMemoryTransport: { createLinkedPair(): [unknown, unknown] } }
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  const server = createStdioServer(serverOptions)
  await server.connect(serverTransport as Parameters<typeof server.connect>[0])
  const client = new Client({ name: 'w38-test', version: '0.0.0' })
  await client.connect(clientTransport)
  try {
    return await fn(client)
  } finally {
    await client.close()
  }
}

describe('Wave 38: semantic reference selection, behavioral de-duplication, and batch declaration ledger', () => {
  it('W38-01: enforces default depth-1 boundary with semantic exceptions and supports opt-in references: "transitive"', () => {
    const ws = makeWorkspace()

    installFixturePkg(ws, '@molecule/api-wire', {
      'package.json': JSON.stringify({
        name: '@molecule/api-wire',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface WireStreamEvent { type: "delta" | "done"; payload: string; }',
        'export interface WireChatParams { messages: readonly string[]; temperature?: number; }',
        'export interface WireAIProvider {',
        '  readonly name: string;',
        '  chat(params: WireChatParams): Promise<string>;',
        '  stream(params: WireChatParams): AsyncIterable<WireStreamEvent>;',
        '}',
      ].join('\n'),
    })

    installFixturePkg(ws, '@molecule/api-summarizer', {
      'package.json': JSON.stringify({
        name: '@molecule/api-summarizer',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { WireAIProvider } from '@molecule/api-wire';",
        "export type OutputFormat = 'tldr' | 'bullets';",
        'export interface RequiredCredentials { apiKey: string; region: string; }',
        'export interface OptionalTelemetrySink { endpoint: string; flushMs?: number; sampleRate?: number; tags?: Record<string, string>; headers?: Record<string, string>; }',
        'export interface OptionalNestedRetry { attempts: number; jitterMs?: number; telemetry?: OptionalTelemetrySink; }',
        'export interface SummaryOk { readonly ok: true; readonly text: string; }',
        'export interface SummaryFail { readonly ok: false; readonly reason: "timeout" | "cap"; }',
        'export type SummaryOutcome = SummaryOk | SummaryFail;',
        'export interface SummarizerOptions {',
        '  credentials: RequiredCredentials;',
        '  format?: OutputFormat;',
        '  aiProvider?: WireAIProvider;',
        '  retry?: OptionalNestedRetry;',
        '}',
        'export declare function summarizeDoc(options: SummarizerOptions): Promise<SummaryOutcome>;',
      ].join('\n'),
    })

    // Default semantic mode: keeps required inputs, literal unions, discriminated arms,
    // emits external provider protocol as import-only pointer, and leaves deep optional
    // nested configuration unexpanded.
    const defaultContract = resolvePackageContract(
      { name: '@molecule/api-summarizer', symbols: ['summarizeDoc'] },
      { fromDir: ws },
    )
    const defaultNames = defaultContract.referencedTypes.map((r) => r.name)
    expect(defaultNames).toContain('SummarizerOptions')
    expect(defaultNames).toContain('RequiredCredentials')
    expect(defaultNames).toContain('OutputFormat')
    expect(defaultNames).toContain('SummaryOutcome')
    expect(defaultNames).toContain('SummaryOk')
    expect(defaultNames).toContain('SummaryFail')
    expect(defaultNames).not.toContain('OptionalNestedRetry')
    expect(defaultNames).not.toContain('OptionalTelemetrySink')
    expect(defaultNames).not.toContain('WireChatParams')
    expect(defaultNames).not.toContain('WireStreamEvent')
    const wireRef = defaultContract.referencedTypes.find((r) => r.name === 'WireAIProvider')
    expect(wireRef?.importOnly).toBe(true)

    const defaultRendered = renderPackageContract(defaultContract)
    expect(defaultRendered).toContain('import type { WireAIProvider } from "@molecule/api-wire";')
    expect(defaultRendered).not.toContain('interface WireAIProvider')
    expect(defaultRendered).not.toContain('interface WireChatParams')
    expect(defaultRendered).not.toContain('\u2014')

    // Opt-in transitive mode: expands optional nested config AND external provider wire types,
    // and must NOT collide with cached default resolution.
    const transitiveContract = resolvePackageContract(
      { name: '@molecule/api-summarizer', symbols: ['summarizeDoc'], references: 'transitive' },
      { fromDir: ws },
    )
    const transitiveNames = transitiveContract.referencedTypes.map((r) => r.name)
    expect(transitiveNames).toContain('OptionalNestedRetry')
    expect(transitiveNames).toContain('OptionalTelemetrySink')
    expect(transitiveNames).toContain('WireAIProvider')
    expect(transitiveNames).toContain('WireChatParams')
    expect(transitiveNames).toContain('WireStreamEvent')
    const wireTransitiveRef = transitiveContract.referencedTypes.find(
      (r) => r.name === 'WireAIProvider',
    )
    expect(wireTransitiveRef?.importOnly).toBeUndefined()

    // Same contract holds in `view: "types"`.
    const typesDefault = resolvePackageTypesView(
      { name: '@molecule/api-summarizer', symbols: ['summarizeDoc'] },
      { fromDir: ws },
    )
    expect(typesDefault.doc).toContain('RequiredCredentials')
    expect(typesDefault.doc).toContain('OutputFormat')
    expect(typesDefault.doc).toContain('SummaryOk')
    expect(typesDefault.doc).toContain('import type { WireAIProvider } from "@molecule/api-wire";')
    expect(typesDefault.doc).not.toContain('interface OptionalTelemetrySink')
    expect(typesDefault.doc).not.toContain('interface WireChatParams')

    const typesTransitive = resolvePackageTypesView(
      { name: '@molecule/api-summarizer', symbols: ['summarizeDoc'], references: 'transitive' },
      { fromDir: ws },
    )
    expect(typesTransitive.doc).toContain('interface OptionalNestedRetry')
    expect(typesTransitive.doc).toContain('interface OptionalTelemetrySink')
    expect(typesTransitive.doc).toContain('interface WireAIProvider')
    expect(typesTransitive.doc).toContain('interface WireChatParams')
  })

  it('W38-01: keeps real UIClassMapPrimitives, Form, Button, ClassMap, and api-ai-summarization-llm semantic guarantees compact', () => {
    const uiPrimContract = resolvePackageContract(
      { name: '@molecule/app-ui', symbols: ['UIClassMapPrimitives'] },
      { fromDir: WORKSPACE_ROOT },
    )
    const uiPrimRendered = renderPackageContract(uiPrimContract)
    expect(uiPrimRendered).toContain('interface UIClassMapPrimitives')
    expect(uiPrimRendered).toContain('type DisplayBox =')
    expect(uiPrimRendered.length).toBeLessThan(14_500)
    expect(uiPrimRendered).not.toContain('\u2014')

    const uiPrimTypes = resolvePackageTypesView(
      { name: '@molecule/app-ui', symbols: ['UIClassMapPrimitives'] },
      { fromDir: WORKSPACE_ROOT },
    )
    expect(uiPrimTypes.doc).toContain('export interface UIClassMapPrimitives')
    expect(uiPrimTypes.doc).toContain('export type DisplayBox =')
    expect(uiPrimTypes.doc.length).toBeLessThan(14_000)

    const classMapContract = resolvePackageContract(
      { name: '@molecule/app-ui', symbols: ['ClassMap'], members: ['display', 'hidden', 'when'] },
      { fromDir: WORKSPACE_ROOT },
    )
    const classMapRendered = renderPackageContract(classMapContract)
    expect(classMapRendered).toContain('UIClassMap')
    expect(classMapRendered).toContain('DisplayBox')
    expect(classMapRendered.length).toBeLessThan(3_000)

    const formContract = resolvePackageContract(
      { name: '@molecule/app-ui-react', symbols: ['Form'] },
      { fromDir: WORKSPACE_ROOT },
    )
    const formRefNames = formContract.referencedTypes.map((r) => r.name)
    expect(formRefNames).toEqual(
      expect.arrayContaining(['ReactFormProps', 'FormProps', 'BaseProps', 'ElementProps']),
    )

    const llmContract = resolvePackageContract(
      { name: '@molecule/api-ai-summarization-llm' },
      { fromDir: WORKSPACE_ROOT },
    )
    const llmRendered = renderPackageContract(llmContract)
    expect(llmRendered).toContain('import type { AIProvider } from "@molecule/api-ai";')
    expect(llmRendered).not.toContain('interface ChatParams')
    expect(llmRendered).not.toContain('interface ChatMessage')
    expect(llmRendered).not.toContain('type ChatEvent')
    expect(llmRendered.length).toBeLessThan(11_000)
  })

  it('W38-02: strips inline JSDoc comments from referenced declarations, excludes ordinary property prose, and deduplicates by full text + owner identity', () => {
    const ws = makeWorkspace()
    const sharedLongPrefix =
      'When strict validation is enabled on published records with nested provenance metadata and cached payloads'
    const guaranteeA = `${sharedLongPrefix}, reject unlisted resource types with HTTP 400 before checking parent access.`
    const guaranteeB = `${sharedLongPrefix}, return HTTP 404 when the parent resource policy hides draft visibility.`

    installFixturePkg(ws, '@molecule/api-comment-policy', {
      'package.json': JSON.stringify({
        name: '@molecule/api-comment-policy',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/api-comment-policy',
        '',
        '## Behavioral Guarantees',
        '',
        `- ${guaranteeA}`,
        `- ${guaranteeB}`,
        `- ${guaranteeA}`,
        '',
        '## Detailed Browser Behavior Contract',
        '',
        '- Long internal narrative prose about pipeline internals that should stay on demand unless explicitly requested via section selector.',
        '- Supports `--policy-accent` and `data-policy-root` for diagnostics.',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface CommentRouterOptions {',
        '  /** Enable dark mode styling. */',
        '  dark?: boolean;',
        '  /** Right-to-left layout flag. */',
        '  rtl?: boolean;',
        '  /** Optional display label. */',
        '  label?: string;',
        '  /** Allowlist of resource types; unlisted types return 400 before parent access policy checks. */',
        '  allowedResourceTypes?: readonly string[];',
        '}',
        'export declare function createPolicyRouter(options?: CommentRouterOptions): void;',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      { name: '@molecule/api-comment-policy', symbols: ['createPolicyRouter'] },
      { fromDir: ws },
    )
    const rendered = renderPackageContract(contract)

    // Referenced declaration must be strictly comment-free (zero inline `/*` or `//` JSDoc).
    const refMatch = /interface CommentRouterOptions \{[\s\S]*?\}/.exec(rendered)
    expect(refMatch).not.toBeNull()
    expect(refMatch![0]).not.toContain('/*')
    expect(refMatch![0]).not.toContain('//')
    expect(refMatch![0]).not.toContain('Enable dark mode')

    // Ordinary property descriptions and Detailed section prose are excluded.
    expect(rendered).not.toContain('Enable dark mode')
    expect(rendered).not.toContain('Right-to-left layout')
    expect(rendered).not.toContain('Optional display label')
    expect(rendered).not.toContain('Long internal narrative prose')
    expect(rendered).toContain('Full tables: sections ["Detailed Browser Behavior Contract"]')

    // Consequential HTTP 400/404 behavior survives.
    expect(rendered).toContain('allowedResourceTypes')
    expect(rendered).toContain('400')

    // Two distinct guarantees sharing a >72-char identical prefix MUST BOTH survive,
    // while the exact duplicate of guaranteeA collapses to 1 occurrence.
    expect(rendered).toContain('reject unlisted resource types with HTTP 400')
    expect(rendered).toContain(
      'return HTTP 404 when the parent resource policy hides draft visibility',
    )
    expect(rendered.split('reject unlisted resource types with HTTP 400').length - 1).toBe(1)
    expect(rendered).not.toContain('\u2014')
  })

  it('W38-04: deduplicates identical supporting declarations across contract, types, and mixed batches while preserving distinct same-name types and un-delivered fallbacks', () => {
    const ws = makeWorkspace()

    installFixturePkg(ws, '@molecule/api-shared-core', {
      'package.json': JSON.stringify({
        name: '@molecule/api-shared-core',
        version: '1.0.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './extra': { types: './dist/extra.d.ts', import: './dist/extra.js' },
        },
      }),
      'dist/types.d.ts': [
        'export interface SharedEnvelope {',
        '  readonly id: string;',
        '  readonly digest: string;',
        '  readonly createdAt: string;',
        '}',
      ].join('\n'),
      'dist/index.d.ts': [
        "export type { SharedEnvelope } from './types.js';",
        "import type { SharedEnvelope } from './types.js';",
        'export declare function buildEnvelope(id: string): SharedEnvelope;',
      ].join('\n'),
      'dist/extra.d.ts': [
        "import type { SharedEnvelope } from './types.js';",
        'export declare function publishEnvelope(env: SharedEnvelope): Promise<void>;',
      ].join('\n'),
    })

    // Distinct package with same-named type (`SharedEnvelope`) having different shape/owner.
    installFixturePkg(ws, '@molecule/api-other-core', {
      'package.json': JSON.stringify({
        name: '@molecule/api-other-core',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface SharedEnvelope {',
        '  readonly channel: string;',
        '  readonly payload: Uint8Array;',
        '}',
        'export declare function sendEnvelope(env: SharedEnvelope): Promise<void>;',
      ].join('\n'),
    })

    // 1. Pure contract batch across same-package subpaths + distinct same-name package.
    const cRoot = resolvePackageContract(
      { name: '@molecule/api-shared-core', symbols: ['buildEnvelope'] },
      { fromDir: ws },
    )
    const cExtra = resolvePackageContract(
      { name: '@molecule/api-shared-core', subpath: './extra', symbols: ['publishEnvelope'] },
      { fromDir: ws },
    )
    const cOther = resolvePackageContract(
      { name: '@molecule/api-other-core', symbols: ['sendEnvelope'] },
      { fromDir: ws },
    )
    const batchOut = renderPackageContractsBatch([cRoot, cExtra, cOther])
    const [partRoot, partExtra, partOther] = batchOut.split('\n\n===\n\n')
    expect(partRoot).toContain('interface SharedEnvelope')
    expect(partRoot).toContain('readonly digest: string;')
    expect(partExtra).toContain(
      'import type { SharedEnvelope } from "@molecule/api-shared-core"; // shared above',
    )
    expect(partExtra).not.toContain('interface SharedEnvelope')
    // Distinct same-name declaration from another package MUST NOT be deduplicated!
    expect(partOther).toContain('interface SharedEnvelope')
    expect(partOther).toContain('readonly channel: string;')
    expect(partOther).not.toContain('// shared above')

    // 2. Mixed contract -> types batch via `renderJointDocBatch` shares ONE ledger.
    const mixedItems: JointBatchDocItem[] = [
      { kind: 'contract', contract: cRoot },
      {
        kind: 'types',
        short: '@molecule/api-shared-core/extra',
        renderToBudget: (budget, batchLedger) =>
          resolvePackageTypesView(
            {
              name: '@molecule/api-shared-core',
              subpath: './extra',
              symbols: ['publishEnvelope'],
              maxChars: budget,
            },
            { fromDir: ws, batchLedger },
          ).doc,
      },
    ]
    const mixedOut = renderJointDocBatch(mixedItems)
    const [mixedFirst, mixedSecond] = mixedOut.split('\n\n===\n\n')
    expect(mixedFirst).toContain('interface SharedEnvelope')
    expect(mixedSecond).toContain(
      'import type { SharedEnvelope } from "@molecule/api-shared-core"; // shared above',
    )
    expect(mixedSecond).not.toContain('interface SharedEnvelope')

    // 3. Budget-omitted earlier entry MUST NOT poison later entry: when entry 1 drops
    //    `SharedEnvelope` under a tiny per-entry budget, entry 2 MUST deliver it in full!
    const droppedFirstOut = renderPackageContractsBatch([cRoot, cExtra], {
      entryMaxChars: [240, 2_000],
    })
    const [tinyFirst, fullSecond] = droppedFirstOut.split('\n\n===\n\n')
    expect(tinyFirst).not.toContain('readonly digest: string;')
    expect(fullSecond).toContain('interface SharedEnvelope')
    expect(fullSecond).toContain('readonly digest: string;')
    expect(fullSecond).not.toContain('// shared above')

    // 4. Ledger key distinguishes versions and source digests even for the same package & name.
    const ledger = new BatchDeclarationLedger()
    ledger.record(
      {
        ownerPackage: '@molecule/api-shared-core',
        subpath: '.',
        version: '1.0.0',
        sourceDigest: 'aaaa1111',
        name: 'SharedEnvelope',
        declaration: 'interface SharedEnvelope { id: string; }',
      },
      '@molecule/api-shared-core',
    )
    expect(
      ledger.get({
        ownerPackage: '@molecule/api-shared-core',
        subpath: '.',
        version: '2.0.0',
        sourceDigest: 'aaaa1111',
        name: 'SharedEnvelope',
        declaration: 'interface SharedEnvelope { id: string; }',
      }),
    ).toBeUndefined()
    expect(
      ledger.get({
        ownerPackage: '@molecule/api-shared-core',
        subpath: '.',
        version: '1.0.0',
        sourceDigest: 'bbbb2222',
        name: 'SharedEnvelope',
        declaration: 'interface SharedEnvelope { id: string; }',
      }),
    ).toBeUndefined()
  })

  it('W38-01 + W38-04 MCP: supports references: "transitive" and keeps stateless MCP clients to batch-only dedup', async () => {
    const ws = makeWorkspace()

    installFixturePkg(ws, '@molecule/api-shared-mcp', {
      'package.json': JSON.stringify({
        name: '@molecule/api-shared-mcp',
        version: '1.0.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './sub': { types: './dist/sub.d.ts', import: './dist/sub.js' },
        },
      }),
      'dist/types.d.ts': [
        'export interface DeepOptionalLeaf { readonly flag: boolean; readonly detail?: string; readonly retries?: number; readonly tags?: string[]; readonly meta?: Record<string, string>; }',
        'export interface SharedPayload { readonly token: string; readonly optionalLeaf?: DeepOptionalLeaf; }',
      ].join('\n'),
      'dist/index.d.ts': [
        "import type { SharedPayload } from './types.js';",
        'export declare function readPayload(p: SharedPayload): void;',
      ].join('\n'),
      'dist/sub.d.ts': [
        "import type { SharedPayload } from './types.js';",
        'export declare function writePayload(p: SharedPayload): void;',
      ].join('\n'),
    })

    await withMcpClient(async (client) => {
      // Single batch deduplicates SharedPayload across root + ./sub.
      const batchRes = await client.callTool({
        name: 'read_package_doc',
        arguments: {
          directory: ws,
          packages: [
            { name: '@molecule/api-shared-mcp', symbols: ['readPayload'] },
            { name: '@molecule/api-shared-mcp', subpath: './sub', symbols: ['writePayload'] },
          ],
        },
      })
      const batchText = (batchRes.content as Array<{ text?: string }>)
        .map((c) => c.text ?? '')
        .join('\n')
      const [p1, p2] = batchText.split('\n\n===\n\n')
      expect(p1).toContain('interface SharedPayload')
      expect(p1).not.toContain('interface DeepOptionalLeaf')
      expect(p2).toContain(
        'import type { SharedPayload } from "@molecule/api-shared-mcp"; // shared above',
      )
      expect(p2).not.toContain('interface SharedPayload')

      // Separate MCP tool call MUST NOT suppress declarations delivered in the prior call (stateless!).
      const secondCallRes = await client.callTool({
        name: 'read_package_doc',
        arguments: {
          directory: ws,
          name: '@molecule/api-shared-mcp',
          subpath: './sub',
          symbols: ['writePayload'],
        },
      })
      const secondCallText = (secondCallRes.content as Array<{ text?: string }>)
        .map((c) => c.text ?? '')
        .join('\n')
      expect(secondCallText).toContain('interface SharedPayload')
      expect(secondCallText).not.toContain('Already delivered')
      expect(secondCallText).not.toContain('// shared above')

      // Explicit `references: "transitive"` via MCP expands optional nested types.
      const transitiveRes = await client.callTool({
        name: 'read_package_doc',
        arguments: {
          directory: ws,
          name: '@molecule/api-shared-mcp',
          symbols: ['readPayload'],
          references: 'transitive',
        },
      })
      const transitiveText = (transitiveRes.content as Array<{ text?: string }>)
        .map((c) => c.text ?? '')
        .join('\n')
      expect(transitiveText).toContain('interface SharedPayload')
      expect(transitiveText).toContain('interface DeepOptionalLeaf')
    })
  })

  it('W38-04: speculative mixed-batch pass does not poison an empty delivery tracker on first request, and MCP refresh bypasses cached repeat', async () => {
    const ws = makeWorkspace()

    installFixturePkg(ws, '@molecule/api-mixed-a', {
      'package.json': JSON.stringify({
        name: '@molecule/api-mixed-a',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface SharedToken { readonly id: string; readonly scope: string; }',
        'export declare function verifyToken(token: SharedToken): Promise<boolean>;',
      ].join('\n'),
    })

    installFixturePkg(ws, '@molecule/api-mixed-b', {
      'package.json': JSON.stringify({
        name: '@molecule/api-mixed-b',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { SharedToken } from '@molecule/api-mixed-a';",
        'export declare function revokeToken(token: SharedToken): Promise<void>;',
      ].join('\n'),
    })

    const contractB = resolvePackageContract(
      { name: '@molecule/api-mixed-b', symbols: ['revokeToken'] },
      { fromDir: ws },
    )
    const mixedItems: JointBatchDocItem[] = [
      {
        kind: 'types',
        short: '@molecule/api-mixed-a',
        renderToBudget: (budget, batchLedger) =>
          resolvePackageTypesView(
            { name: '@molecule/api-mixed-a', symbols: ['verifyToken'], maxChars: budget },
            { fromDir: ws, batchLedger },
          ).doc,
      },
      { kind: 'contract', contract: contractB },
    ]

    // First request with a brand-new empty delivery tracker MUST deliver the full contract,
    // never "Already delivered unchanged".
    const tracker = new PackageContractDeliveryTracker()
    const selectorsByIndex = [
      { view: 'types', symbols: ['verifyToken'] },
      { view: 'contract', symbols: ['revokeToken'] },
    ]
    const firstOut = renderJointDocBatch(mixedItems, {
      delivery: {
        tracker,
        context: { contextEpoch: 1, contextRetained: true },
        selectorsByIndex,
      },
    })
    expect(firstOut).toContain('function revokeToken')
    expect(firstOut).toContain(
      'import type { SharedToken } from "@molecule/api-mixed-a"; // shared above',
    )
    expect(firstOut).not.toContain('Already delivered unchanged')

    // Second identical request under the same retained epoch deduplicates the contract entry.
    const secondOut = renderJointDocBatch(mixedItems, {
      delivery: {
        tracker,
        context: { contextEpoch: 1, contextRetained: true },
        selectorsByIndex,
      },
    })
    expect(secondOut).toContain('Already delivered unchanged')

    // Refresh forces full contract redelivery even in the same retained epoch.
    const refreshedOut = renderJointDocBatch(mixedItems, {
      delivery: {
        tracker,
        context: { contextEpoch: 1, contextRetained: true, refresh: true },
        selectorsByIndex,
      },
    })
    expect(refreshedOut).toContain('function revokeToken')
    expect(refreshedOut).not.toContain('Already delivered unchanged')

    // Tracked MCP server exposes `refresh: true` and handles first mixed-batch call cleanly.
    const mcpTracker = new PackageContractDeliveryTracker()
    await withMcpClient(
      async (client) => {
        const firstMcp = await client.callTool({
          name: 'read_package_doc',
          arguments: {
            directory: ws,
            packages: [
              { name: '@molecule/api-mixed-a', view: 'types', symbols: ['verifyToken'] },
              { name: '@molecule/api-mixed-b', symbols: ['revokeToken'] },
            ],
          },
        })
        const firstText = firstMcp.content.map((c) => c.text ?? '').join('\n')
        expect(firstText).toContain('function revokeToken')
        expect(firstText).not.toContain('Already delivered unchanged')

        const repeatMcp = await client.callTool({
          name: 'read_package_doc',
          arguments: {
            directory: ws,
            name: '@molecule/api-mixed-b',
            symbols: ['revokeToken'],
          },
        })
        const repeatText = repeatMcp.content.map((c) => c.text ?? '').join('\n')
        expect(repeatText).toContain('Already delivered unchanged')

        const refreshMcp = await client.callTool({
          name: 'read_package_doc',
          arguments: {
            directory: ws,
            name: '@molecule/api-mixed-b',
            symbols: ['revokeToken'],
            refresh: true,
          },
        })
        const refreshText = refreshMcp.content.map((c) => c.text ?? '').join('\n')
        expect(refreshText).toContain('function revokeToken')
        expect(refreshText).not.toContain('Already delivered unchanged')
      },
      {
        deliveryTracker: mcpTracker,
        getDeliveryContext: () => ({ contextEpoch: 'e1', contextRetained: true }),
      },
    )
  })

  it('W38-04: shared references always import from the resolved owner package, never an earlier consuming package', () => {
    const reactModal = resolvePackageContract(
      { name: '@molecule/app-ui-react', symbols: ['Modal'] },
      { fromDir: WORKSPACE_ROOT },
    )
    const solidModal = resolvePackageContract(
      { name: '@molecule/app-ui-solid', symbols: ['Modal'] },
      { fromDir: WORKSPACE_ROOT },
    )
    const modalBatch = renderPackageContractsBatch([reactModal, solidModal])
    const [reactPart, solidPart] = modalBatch.split('\n\n===\n\n')
    expect(reactPart).toContain('interface OverlayTarget')
    expect(solidPart).toContain('OverlayTarget')
    expect(solidPart).toMatch(
      /import type \{[^}]*\bOverlayTarget\b[^}]*\} from "@molecule\/app-ui"; \/\/ shared above/,
    )
    expect(solidPart).not.toContain('from "@molecule/app-ui-react"')

    // Same invariant in `view: "types"` across a shared BatchDeclarationLedger.
    const ledger = new BatchDeclarationLedger()
    resolvePackageTypesView(
      { name: '@molecule/app-ui-react', symbols: ['Tooltip'] },
      { fromDir: WORKSPACE_ROOT, batchLedger: ledger },
    )
    const solidTooltipTypes = resolvePackageTypesView(
      { name: '@molecule/app-ui-solid', symbols: ['Tooltip'] },
      { fromDir: WORKSPACE_ROOT, batchLedger: ledger },
    )
    expect(solidTooltipTypes.doc).toMatch(
      /import type \{[^}]*\bTooltipProps\b[^}]*\} from "@molecule\/app-ui"; \/\/ shared above/,
    )
    expect(solidTooltipTypes.doc).not.toContain('from "@molecule/app-ui-react"')
  })

  it('W38-01/04: transitive types request still traverses deeper child types after a default-mode batch ledger hit', () => {
    const ws = makeWorkspace()

    installFixturePkg(ws, '@molecule/api-ledger-deep', {
      'package.json': JSON.stringify({
        name: '@molecule/api-ledger-deep',
        version: '1.0.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './admin': { types: './dist/admin.d.ts', import: './dist/admin.js' },
          './audit': { types: './dist/audit.d.ts', import: './dist/audit.js' },
        },
      }),
      'dist/shared.d.ts': [
        'export interface DeepLeafConfig {',
        '  readonly retries: number;',
        '  readonly backoffMs?: number;',
        '  readonly tags?: readonly string[];',
        '  readonly headers?: Record<string, string>;',
        '}',
        'export interface SharedEnvelope {',
        '  readonly id: string;',
        '  readonly optionalLeaf?: DeepLeafConfig;',
        '}',
      ].join('\n'),
      'dist/index.d.ts': [
        "import type { SharedEnvelope } from './shared.js';",
        'export declare function readEnvelope(env: SharedEnvelope): void;',
      ].join('\n'),
      'dist/admin.d.ts': [
        "import type { SharedEnvelope } from './shared.js';",
        'export declare function inspectEnvelope(env: SharedEnvelope): void;',
      ].join('\n'),
      'dist/audit.d.ts': [
        "import type { SharedEnvelope } from './shared.js';",
        'export declare function auditEnvelope(env: SharedEnvelope): void;',
      ].join('\n'),
    })

    const ledger = new BatchDeclarationLedger()
    const firstDefault = resolvePackageTypesView(
      { name: '@molecule/api-ledger-deep', symbols: ['readEnvelope'] },
      { fromDir: ws, batchLedger: ledger },
    )
    expect(firstDefault.doc).toContain('export interface SharedEnvelope')
    expect(firstDefault.doc).not.toContain('export interface DeepLeafConfig')

    // Second entry requests transitive closure: hits ledger for SharedEnvelope, emits shared backref,
    // AND traverses into DeepLeafConfig so deeper declarations are delivered and recorded.
    const secondTransitive = resolvePackageTypesView(
      {
        name: '@molecule/api-ledger-deep',
        subpath: './admin',
        symbols: ['inspectEnvelope'],
        references: 'transitive',
      },
      { fromDir: ws, batchLedger: ledger },
    )
    expect(secondTransitive.doc).toContain(
      'import type { SharedEnvelope } from "@molecule/api-ledger-deep"; // shared above',
    )
    expect(secondTransitive.doc).toContain('export interface DeepLeafConfig')

    // Third transitive entry deduplicates BOTH SharedEnvelope and newly-recorded DeepLeafConfig.
    const thirdTransitive = resolvePackageTypesView(
      {
        name: '@molecule/api-ledger-deep',
        subpath: './audit',
        symbols: ['auditEnvelope'],
        references: 'transitive',
      },
      { fromDir: ws, batchLedger: ledger },
    )
    expect(thirdTransitive.doc).toContain('SharedEnvelope')
    expect(thirdTransitive.doc).toContain('DeepLeafConfig')
    expect(thirdTransitive.doc).toContain('// shared above')
    expect(thirdTransitive.doc).not.toContain('export interface DeepLeafConfig')
  })

  it('W38-05: enforces installed-renderer bare-contract byte ceilings and zero comment bloat on all 5 targeted packages', () => {
    const targets: Array<{
      name: string
      subpath?: string
      maxBytes: number
      mustContain: readonly string[]
      mustNotContain?: readonly string[]
    }> = [
      {
        name: '@molecule/app-margin-notes-html',
        maxBytes: 6_144,
        mustContain: ['renderMarginNotes', 'data-mn-where', '--mn-measure'],
      },
      {
        name: '@molecule/api-text-provenance',
        maxBytes: 9_600,
        mustContain: ['createPublishedProvenance', 'serializeAttributionProjection'],
      },
      {
        name: '@molecule/api-ai-summarization-llm',
        maxBytes: 10_000,
        mustContain: [
          'createPublishedSummaries',
          'import type { AIProvider } from "@molecule/api-ai";',
        ],
        mustNotContain: ['interface ChatParams', 'interface ChatMessage', 'type ChatEvent'],
      },
      {
        name: '@molecule/app-margin-notes-html',
        subpath: './testing',
        maxBytes: 12_600,
        mustContain: [
          'verifyMarginNotesDesktopPage',
          'verifyMarginNotesPlainPage',
          'verifyMarginNotesPhonePage',
        ],
      },
      {
        name: '@molecule/api-static-site',
        subpath: './annotated',
        maxBytes: 14_000,
        mustContain: [
          'createAnnotatedSiteHooks',
          'resolveAnnotatedPageRender',
          'prepareAnnotatedDocument',
          'failurePolicy',
        ],
      },
    ]

    let totalBytes = 0
    for (const target of targets) {
      const contract = resolvePackageContract(
        { name: target.name, ...(target.subpath ? { subpath: target.subpath } : {}) },
        { fromDir: WORKSPACE_ROOT },
      )
      expect(contract.source, contract.importPath).toBe('installed')
      const rendered = renderPackageContract(contract)
      const bytes = Buffer.byteLength(rendered, 'utf8')
      totalBytes += bytes

      expect(bytes, `${contract.importPath} byte ceiling`).toBeLessThanOrEqual(target.maxBytes)
      expect(rendered, `${contract.importPath} em-dash check`).not.toContain('\u2014')
      const tsFence = /```ts\n([\s\S]*?)```/.exec(rendered)?.[1] ?? ''
      expect(tsFence, `${contract.importPath} zero inline JSDoc comments`).not.toContain('/*')
      for (const needle of target.mustContain) {
        expect(rendered, `${contract.importPath} contains ${needle}`).toContain(needle)
      }
      for (const banned of target.mustNotContain ?? []) {
        expect(rendered, `${contract.importPath} excludes ${banned}`).not.toContain(banned)
      }
    }
    expect(totalBytes).toBeLessThanOrEqual(51_500)
  })

  it('W38-12: recognizes ### Behavioral Guarantees headings and preserves app-ui-react DOM attribute mapping and PageHeader heading behavior', () => {
    for (const sym of ['Card', 'Button', 'Input']) {
      const contract = resolvePackageContract(
        { name: '@molecule/app-ui-react', symbols: [sym] },
        { fromDir: WORKSPACE_ROOT },
      )
      const rendered = renderPackageContract(contract)
      expect(rendered, `contract ${sym} automationId mapping`).toContain(
        'automationId as data-mol-id',
      )
      expect(rendered, `contract ${sym} testId mapping`).toContain('testId as data-testid')
      expect(rendered, `contract ${sym} no banner leak`).not.toContain('Auto-generated, AI-first')

      const typesView = resolvePackageTypesView(
        { name: '@molecule/app-ui-react', symbols: [sym] },
        { fromDir: WORKSPACE_ROOT },
      )
      expect(typesView.doc, `types ${sym} automationId mapping`).toContain(
        'automationId as data-mol-id',
      )
    }

    const pageHeaderContract = resolvePackageContract(
      { name: '@molecule/app-ui-react', symbols: ['PageHeader'] },
      { fromDir: WORKSPACE_ROOT },
    )
    const pageHeaderRendered = renderPackageContract(pageHeaderContract)
    expect(pageHeaderRendered).toContain('PageHeader title renders an h1')
    expect(pageHeaderRendered).not.toContain('Auto-generated, AI-first')

    const pageHeaderTypes = resolvePackageTypesView(
      { name: '@molecule/app-ui-react', symbols: ['PageHeader'] },
      { fromDir: WORKSPACE_ROOT },
    )
    expect(pageHeaderTypes.doc).toContain('PageHeader title renders an h1')
  })
})
