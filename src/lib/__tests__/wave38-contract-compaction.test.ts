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

function hasWorkspaceBuiltPkgs(checks: ReadonlyArray<readonly [string, string?]>): boolean {
  return checks.every(([pkgName, rel = 'dist/index.d.ts']) =>
    fs.existsSync(path.join(WORKSPACE_ROOT, 'node_modules', ...pkgName.split('/'), rel)),
  )
}

function readSiblingMoleculeReadme(relPkgDir: string): string | undefined {
  const readmePath = path.join(WORKSPACE_ROOT, 'molecule', relPkgDir, 'README.md')
  return fs.existsSync(readmePath) ? fs.readFileSync(readmePath, 'utf8') : undefined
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
    const useWorkspace = hasWorkspaceBuiltPkgs([
      ['@molecule/app-ui'],
      ['@molecule/app-ui-react'],
      ['@molecule/api-ai'],
      ['@molecule/api-ai-summarization-llm'],
    ])
    let fromDir = WORKSPACE_ROOT
    if (!useWorkspace) {
      fromDir = makeWorkspace()
      installFixturePkg(fromDir, '@molecule/app-ui', {
        'package.json': JSON.stringify({
          name: '@molecule/app-ui',
          version: '1.26.4',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          "export type DisplayBox = 'block' | 'inline' | 'flex' | 'grid' | 'hidden';",
          'export type StyleCondition = { from?: "sm" | "md" | "lg"; dark?: boolean };',
          'export interface UIClassMapPrimitives {',
          '  display(box: DisplayBox): string;',
          '  hidden: string;',
          '  when(condition: StyleCondition): UIClassMapPrimitives;',
          '}',
          'export interface UIClassMap extends UIClassMapPrimitives {',
          '  surface: string;',
          '  cn(...classes: Array<string | false | null | undefined>): string;',
          '}',
          'export interface ElementProps { id?: string; className?: string; }',
          'export interface BaseProps extends ElementProps { automationId?: string; testId?: string; }',
          'export interface FormProps extends BaseProps { submitting?: boolean; onFormSubmit?: (data: Record<string, unknown>) => void | Promise<void>; }',
          'export declare function getClassMap(): UIClassMap;',
        ].join('\n'),
      })
      installFixturePkg(fromDir, '@molecule/app-ui-react', {
        'package.json': JSON.stringify({
          name: '@molecule/app-ui-react',
          version: '4.20.4',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          "import type { FormProps } from '@molecule/app-ui';",
          'export interface ReactFormProps extends FormProps { children?: unknown; submitError?: unknown; }',
          'export declare function Form(props: ReactFormProps): unknown;',
        ].join('\n'),
      })
      installFixturePkg(fromDir, '@molecule/api-ai', {
        'package.json': JSON.stringify({
          name: '@molecule/api-ai',
          version: '1.14.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          'export interface ChatMessage { role: "system" | "user" | "assistant"; content: string; }',
          'export interface ChatParams { messages: ChatMessage[]; model?: string; temperature?: number; }',
          'export type ChatEvent = { type: "delta"; text: string } | { type: "done" };',
          'export interface AIProvider {',
          '  readonly name: string;',
          '  complete(params: ChatParams): Promise<{ text: string }>;',
          '  stream(params: ChatParams): AsyncIterable<ChatEvent>;',
          '}',
        ].join('\n'),
      })
      installFixturePkg(fromDir, '@molecule/api-ai-summarization-llm', {
        'package.json': JSON.stringify({
          name: '@molecule/api-ai-summarization-llm',
          version: '1.9.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          "import type { AIProvider } from '@molecule/api-ai';",
          'export interface PublishedSummaryOptions { aiProvider?: AIProvider; cacheFile?: string; offline?: boolean; }',
          'export interface PublishedSummaryResult { text: string; cached: boolean; }',
          'export declare function createPublishedSummaries(options?: PublishedSummaryOptions): Promise<PublishedSummaryResult>;',
        ].join('\n'),
      })
    }

    const uiPrimContract = resolvePackageContract(
      { name: '@molecule/app-ui', symbols: ['UIClassMapPrimitives'] },
      { fromDir },
    )
    const uiPrimRendered = renderPackageContract(uiPrimContract)
    expect(uiPrimRendered).toContain('interface UIClassMapPrimitives')
    expect(uiPrimRendered).toContain('type DisplayBox =')
    expect(uiPrimRendered.length).toBeLessThan(14_500)
    expect(uiPrimRendered).not.toContain('\u2014')

    const uiPrimTypes = resolvePackageTypesView(
      { name: '@molecule/app-ui', symbols: ['UIClassMapPrimitives'] },
      { fromDir },
    )
    expect(uiPrimTypes.doc).toContain('export interface UIClassMapPrimitives')
    expect(uiPrimTypes.doc).toContain('export type DisplayBox =')
    expect(uiPrimTypes.doc.length).toBeLessThan(14_000)

    const classMapContract = resolvePackageContract(
      { name: '@molecule/app-ui', symbols: ['ClassMap'], members: ['display', 'hidden', 'when'] },
      { fromDir },
    )
    const classMapRendered = renderPackageContract(classMapContract)
    expect(classMapRendered).toContain('UIClassMap')
    expect(classMapRendered).toContain('DisplayBox')
    expect(classMapRendered.length).toBeLessThan(3_000)

    const formContract = resolvePackageContract(
      { name: '@molecule/app-ui-react', symbols: ['Form'] },
      { fromDir },
    )
    const formRefNames = formContract.referencedTypes.map((r) => r.name)
    expect(formRefNames).toEqual(
      expect.arrayContaining(['ReactFormProps', 'FormProps', 'BaseProps', 'ElementProps']),
    )

    const llmContract = resolvePackageContract(
      { name: '@molecule/api-ai-summarization-llm' },
      { fromDir },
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

  it('W38-01 + W38-04 + W39-03 MCP: supports references: "transitive", connection-scoped repeat backreferences with refresh: true, and explicit trackDelivery: false stateless mode', async () => {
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

      // Exact repeat on the same stdio connection collapses to a recoverable backreference exposing refresh: true.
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
      expect(secondCallText).toContain('Already delivered unchanged in current context')
      expect(secondCallText).toContain('refresh: true')

      // Explicit refresh: true redelivers full declarations cleanly.
      const refreshedRes = await client.callTool({
        name: 'read_package_doc',
        arguments: {
          directory: ws,
          name: '@molecule/api-shared-mcp',
          subpath: './sub',
          symbols: ['writePayload'],
          refresh: true,
        },
      })
      const refreshedText = (refreshedRes.content as Array<{ text?: string }>)
        .map((c) => c.text ?? '')
        .join('\n')
      expect(refreshedText).toContain('interface SharedPayload')
      expect(refreshedText).not.toContain('Already delivered')
      expect(refreshedText).not.toContain('// shared above')

      // Explicit `references: "transitive"` via MCP expands optional nested types while
      // recognizing `SharedPayload` as already delivered on this connection (and `refresh: true`
      // redelivers both).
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
      expect(transitiveText).toContain('SharedPayload')
      expect(transitiveText).toContain('interface DeepOptionalLeaf')

      const transitiveRefreshRes = await client.callTool({
        name: 'read_package_doc',
        arguments: {
          directory: ws,
          name: '@molecule/api-shared-mcp',
          symbols: ['readPayload'],
          references: 'transitive',
          refresh: true,
        },
      })
      const transitiveRefreshText = (transitiveRefreshRes.content as Array<{ text?: string }>)
        .map((c) => c.text ?? '')
        .join('\n')
      expect(transitiveRefreshText).toContain('interface SharedPayload')
      expect(transitiveRefreshText).toContain('interface DeepOptionalLeaf')
    })

    // Explicit `trackDelivery: false` opts out to stateless batch-only dedup.
    await withMcpClient(
      async (client) => {
        await client.callTool({
          name: 'read_package_doc',
          arguments: {
            directory: ws,
            packages: [
              { name: '@molecule/api-shared-mcp', symbols: ['readPayload'] },
              { name: '@molecule/api-shared-mcp', subpath: './sub', symbols: ['writePayload'] },
            ],
          },
        })
        const statelessSecond = await client.callTool({
          name: 'read_package_doc',
          arguments: {
            directory: ws,
            name: '@molecule/api-shared-mcp',
            subpath: './sub',
            symbols: ['writePayload'],
          },
        })
        const statelessText = (statelessSecond.content as Array<{ text?: string }>)
          .map((c) => c.text ?? '')
          .join('\n')
        expect(statelessText).toContain('interface SharedPayload')
        expect(statelessText).not.toContain('Already delivered')
        expect(statelessText).not.toContain('// shared above')
      },
      { trackDelivery: false },
    )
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
    const useWorkspace = hasWorkspaceBuiltPkgs([
      ['@molecule/app-ui'],
      ['@molecule/app-ui-react'],
      ['@molecule/app-ui-solid'],
    ])
    let fromDir = WORKSPACE_ROOT
    if (!useWorkspace) {
      fromDir = makeWorkspace()
      installFixturePkg(fromDir, '@molecule/app-ui', {
        'package.json': JSON.stringify({
          name: '@molecule/app-ui',
          version: '1.26.4',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          'export interface OverlayTarget { id?: string; portalRoot?: unknown; }',
          'export interface ModalProps { open: boolean; onClose: () => void; target?: OverlayTarget; }',
          'export interface TooltipProps { content: string; placement?: "top" | "bottom" | "left" | "right"; target?: OverlayTarget; }',
        ].join('\n'),
      })
      for (const pkg of ['@molecule/app-ui-react', '@molecule/app-ui-solid']) {
        installFixturePkg(fromDir, pkg, {
          'package.json': JSON.stringify({
            name: pkg,
            version: '1.0.0',
            exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
          }),
          'dist/index.d.ts': [
            "import type { ModalProps, OverlayTarget, TooltipProps } from '@molecule/app-ui';",
            'export declare function Modal(props: ModalProps & { target?: OverlayTarget }): unknown;',
            'export declare function Tooltip(props: TooltipProps): unknown;',
          ].join('\n'),
        })
      }
    }

    const reactModal = resolvePackageContract(
      { name: '@molecule/app-ui-react', symbols: ['Modal'] },
      { fromDir },
    )
    const solidModal = resolvePackageContract(
      { name: '@molecule/app-ui-solid', symbols: ['Modal'] },
      { fromDir },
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
      { fromDir, batchLedger: ledger },
    )
    const solidTooltipTypes = resolvePackageTypesView(
      { name: '@molecule/app-ui-solid', symbols: ['Tooltip'] },
      { fromDir, batchLedger: ledger },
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
    const useWorkspace = hasWorkspaceBuiltPkgs([
      ['@molecule/app-margin-notes-html', 'dist/index.d.ts'],
      ['@molecule/app-margin-notes-html', 'dist/testing.d.ts'],
      ['@molecule/api-text-provenance', 'dist/index.d.ts'],
      ['@molecule/api-ai', 'dist/index.d.ts'],
      ['@molecule/api-ai-summarization-llm', 'dist/index.d.ts'],
      ['@molecule/api-static-site', 'dist/annotated.d.ts'],
    ])
    let fromDir = WORKSPACE_ROOT
    if (!useWorkspace) {
      fromDir = makeWorkspace()
      installFixturePkg(fromDir, '@molecule/api-ai', {
        'package.json': JSON.stringify({
          name: '@molecule/api-ai',
          version: '1.14.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          'export interface ChatMessage { role: "system" | "user" | "assistant"; content: string; }',
          'export interface ChatParams { messages: ChatMessage[]; model?: string; }',
          'export type ChatEvent = { type: "delta"; text: string } | { type: "done" };',
          'export interface AIProvider {',
          '  readonly name: string;',
          '  complete(params: ChatParams): Promise<{ text: string }>;',
          '  stream(params: ChatParams): AsyncIterable<ChatEvent>;',
          '}',
        ].join('\n'),
      })
      const mnReadme = readSiblingMoleculeReadme('packages/app/features/margin-notes-html')
      installFixturePkg(fromDir, '@molecule/app-margin-notes-html', {
        'package.json': JSON.stringify({
          name: '@molecule/app-margin-notes-html',
          version: '1.10.0',
          exports: {
            '.': { types: './dist/index.d.ts', import: './dist/index.js' },
            './testing': { types: './dist/testing.d.ts', import: './dist/testing.js' },
          },
        }),
        ...(mnReadme ? { 'README.md': mnReadme } : {}),
        'dist/index.d.ts': [
          '/**',
          ' * Margin notes HTML renderer.',
          ' * @remarks',
          ' * ### Behavioral Guarantees',
          ' * - **DOM & CSS tokens:** emits `data-mn-where` attributes and `--mn-measure` layout variable.',
          ' */',
          'export interface MarginNoteInput {',
          '  /** Internal JSDoc that must be stripped from contract TS blocks. */',
          '  id: string;',
          '  html: string;',
          '}',
          'export declare function renderMarginNotes(input: { blocks: unknown[]; notes: MarginNoteInput[] }): string;',
        ].join('\n'),
        'dist/testing.d.ts': [
          'export interface MarginNotesPageCheckOptions {',
          '  /** Internal JSDoc that must be stripped from contract TS blocks. */',
          '  url: string;',
          '}',
          'export declare function verifyMarginNotesDesktopPage(page: unknown, opts?: MarginNotesPageCheckOptions): Promise<void>;',
          'export declare function verifyMarginNotesPlainPage(page: unknown, opts?: MarginNotesPageCheckOptions): Promise<void>;',
          'export declare function verifyMarginNotesPhonePage(page: unknown, opts?: MarginNotesPageCheckOptions): Promise<void>;',
        ].join('\n'),
      })
      const provReadme = readSiblingMoleculeReadme('packages/api/core/text-provenance')
      installFixturePkg(fromDir, '@molecule/api-text-provenance', {
        'package.json': JSON.stringify({
          name: '@molecule/api-text-provenance',
          version: '1.2.1',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        ...(provReadme ? { 'README.md': provReadme } : {}),
        'dist/index.d.ts': [
          'export interface ProvenanceOptions {',
          '  /** Verbose inline JSDoc that must not leak into TS fence. */',
          '  minOverlap?: number;',
          '}',
          'export declare function createPublishedProvenance(opts?: ProvenanceOptions): unknown;',
          'export declare function createAttributionProjection(opts?: ProvenanceOptions): unknown;',
        ].join('\n'),
      })
      const llmReadme = readSiblingMoleculeReadme('packages/api/bonds/ai-summarization/llm')
      installFixturePkg(fromDir, '@molecule/api-ai-summarization-llm', {
        'package.json': JSON.stringify({
          name: '@molecule/api-ai-summarization-llm',
          version: '1.9.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        ...(llmReadme ? { 'README.md': llmReadme } : {}),
        'dist/index.d.ts': [
          "import type { AIProvider } from '@molecule/api-ai';",
          'export interface PublishedSummariesOptions {',
          '  /** Verbose inline JSDoc that must not leak into TS fence. */',
          '  aiProvider?: AIProvider;',
          '  cacheFile?: string;',
          '}',
          'export declare function createPublishedSummaries(opts?: PublishedSummariesOptions): Promise<unknown>;',
        ].join('\n'),
      })
      const ssgReadme = readSiblingMoleculeReadme('packages/api/utilities/static-site')
      installFixturePkg(fromDir, '@molecule/api-static-site', {
        'package.json': JSON.stringify({
          name: '@molecule/api-static-site',
          version: '1.3.0',
          exports: {
            '.': { types: './dist/index.d.ts', import: './dist/index.js' },
            './annotated': { types: './dist/annotated.d.ts', import: './dist/annotated.js' },
          },
        }),
        ...(ssgReadme ? { 'README.md': ssgReadme } : {}),
        'dist/index.d.ts': 'export declare function buildSite(): Promise<void>;\n',
        'dist/annotated.d.ts': [
          'export type AnnotatedFailurePolicy = "throw" | "warn" | "skip";',
          'export interface AnnotatedSiteHooksOptions {',
          '  /** Verbose inline JSDoc that must not leak into TS fence. */',
          '  failurePolicy?: AnnotatedFailurePolicy;',
          '}',
          'export declare function createAnnotatedSiteHooks(opts?: AnnotatedSiteHooksOptions): unknown;',
          'export declare function resolveAnnotatedPageRender(opts?: AnnotatedSiteHooksOptions): unknown;',
          'export declare function prepareAnnotatedDocument(opts?: AnnotatedSiteHooksOptions): unknown;',
        ].join('\n'),
      })
    }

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
        mustContain: ['createPublishedProvenance', 'createAttributionProjection'],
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
        { fromDir },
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
    const useWorkspace = hasWorkspaceBuiltPkgs([['@molecule/app-ui-react']])
    let fromDir = WORKSPACE_ROOT
    if (!useWorkspace) {
      fromDir = makeWorkspace()
      const readme =
        readSiblingMoleculeReadme('packages/app/frameworks/react-ui') ??
        [
          '# @molecule/app-ui-react',
          '',
          '> **Auto-generated, AI-first package reference** for molecule.dev.',
          '',
          '### Behavioral Guarantees',
          '',
          '- **DOM attributes (`Card`, `Button`, `Input`):** `Card`, `Button` and `Input` forward `automationId` as `data-mol-id`, `testId` as `data-testid`, and `id` as the DOM id (`Input` places these on the native input).',
          '- **`PageHeader` heading:** `PageHeader` `title` renders an `h1`; custom children without a title suppress the default heading (avoid adding a duplicate `<h1>`).',
        ].join('\n')
      installFixturePkg(fromDir, '@molecule/app-ui-react', {
        'package.json': JSON.stringify({
          name: '@molecule/app-ui-react',
          version: '4.20.4',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'README.md': readme,
        'dist/index.d.ts': [
          'export interface BaseProps { id?: string; automationId?: string; testId?: string; className?: string; }',
          'export interface CardProps extends BaseProps { children?: unknown; }',
          'export interface ButtonProps extends BaseProps { type?: "button" | "submit" | "reset"; children?: unknown; }',
          'export interface InputProps extends BaseProps { value?: string; label?: string; }',
          'export interface PageHeaderProps extends BaseProps { title?: string; description?: string; children?: unknown; }',
          'export declare function Card(props: CardProps): unknown;',
          'export declare function Button(props: ButtonProps): unknown;',
          'export declare function Input(props: InputProps): unknown;',
          'export declare function PageHeader(props: PageHeaderProps): unknown;',
        ].join('\n'),
      })
    }

    for (const sym of ['Card', 'Button', 'Input']) {
      const contract = resolvePackageContract(
        { name: '@molecule/app-ui-react', symbols: [sym] },
        { fromDir },
      )
      const rendered = renderPackageContract(contract)
      expect(rendered, `contract ${sym} automationId mapping`).toContain(
        'automationId as data-mol-id',
      )
      expect(rendered, `contract ${sym} testId mapping`).toContain('testId as data-testid')
      expect(rendered, `contract ${sym} no banner leak`).not.toContain('Auto-generated, AI-first')

      const typesView = resolvePackageTypesView(
        { name: '@molecule/app-ui-react', symbols: [sym] },
        { fromDir },
      )
      expect(typesView.doc, `types ${sym} automationId mapping`).toContain(
        'automationId as data-mol-id',
      )
    }

    const pageHeaderContract = resolvePackageContract(
      { name: '@molecule/app-ui-react', symbols: ['PageHeader'] },
      { fromDir },
    )
    const pageHeaderRendered = renderPackageContract(pageHeaderContract)
    expect(pageHeaderRendered).toContain('PageHeader title renders an h1')
    expect(pageHeaderRendered).not.toContain('Auto-generated, AI-first')

    const pageHeaderTypes = resolvePackageTypesView(
      { name: '@molecule/app-ui-react', symbols: ['PageHeader'] },
      { fromDir },
    )
    expect(pageHeaderTypes.doc).toContain('PageHeader title renders an h1')
  })

  it('W39-03: eliminates the 12,000-char cliff so an 11,500-char annotated contract retains ALL authored behavioral guarantees and companion wiring, and discloses omitted topics cleanly under tight budgets', () => {
    const hasStaticSite = hasWorkspaceBuiltPkgs([
      ['@molecule/api-static-site', 'dist/annotated.d.ts'],
    ])
    if (hasStaticSite) {
      const annotated = resolvePackageContract(
        { name: '@molecule/api-static-site', subpath: './annotated' },
        { fromDir: WORKSPACE_ROOT },
      )
      const rendered11500 = renderPackageContract(annotated, { maxChars: 11_500, toolStyle: 'mcp' })
      expect(rendered11500.length).toBeLessThanOrEqual(11_500)
      expect(rendered11500).not.toContain('\u2014')
      // Companion wiring survives completely.
      expect(rendered11500).toContain('@molecule/api-ai-summarization-llm')
      expect(rendered11500).toContain('@molecule/app-margin-notes-html')
      expect(rendered11500).toContain('@molecule/api-agent-transcript-autodetect')
      expect(rendered11500).toContain('@molecule/app-markdown-marked')
      expect(rendered11500).toContain('@molecule/api-text-provenance')
      // ALL authored behavioral guarantees survive completely at 11,500 chars (no 12,000-char cliff!).
      const authoredNotes = (annotated.behaviorNotes ?? []).slice(
        0,
        annotated.authoredBehaviorCount ?? 0,
      )
      expect(authoredNotes.length).toBeGreaterThanOrEqual(4)
      for (const note of authoredNotes) {
        const headingPrefix = note.slice(0, Math.min(28, note.indexOf(':') + 1 || 28))
        expect(rendered11500, `authored guarantee ${headingPrefix}`).toContain(headingPrefix)
      }
      expect(rendered11500).toContain('Assets & links:')
      expect(rendered11500).toMatch(/heading IDs/i)
      expect(rendered11500).toMatch(/defaults H2|headingLevel:\s*2/i)
      expect(rendered11500).toMatch(/transcript/i)

      // Under a tight explicit caller budget (1,100 chars) where not everything can fit,
      // omitted companions and omitted guarantee topic names are explicitly disclosed AND
      // a precise actionable continuation naming exact tool parameters is reserved BEFORE
      // optional references.
      const hooksContract = resolvePackageContract(
        {
          name: '@molecule/api-static-site',
          subpath: './annotated',
          symbols: ['createAnnotatedSiteHooks'],
        },
        { fromDir: WORKSPACE_ROOT },
      )
      const renderedTight = renderPackageContract(hooksContract, {
        maxChars: 1_100,
        toolStyle: 'mcp',
      })
      expect(renderedTight.length).toBeLessThanOrEqual(1_100)
      expect(renderedTight).toContain('createAnnotatedSiteHooks')
      expect(renderedTight).toContain('Omitted (budget):')
      expect(renderedTight).toContain('guarantees:')
      expect(renderedTight).toContain(
        'read_package_doc({ name: "@molecule/api-static-site", subpath: "./annotated", symbols: ["createAnnotatedSiteHooks"] })',
      )
      expect(renderedTight).toContain('max_chars')
      expect(renderedTight).not.toContain('\u2014')

      const renderedBareTightMcp = renderPackageContract(annotated, {
        maxChars: 1_100,
        toolStyle: 'mcp',
      })
      expect(renderedBareTightMcp.length).toBeLessThanOrEqual(1_100)
      expect(renderedBareTightMcp).toContain('Omitted (budget):')
      expect(renderedBareTightMcp).toContain(
        'read_package_doc({ name: "@molecule/api-static-site", subpath: "./annotated" })',
      )
      expect(renderedBareTightMcp).toContain('max_chars')
      expect(renderedBareTightMcp).not.toContain('\u2014')

      const renderedBareTightCli = renderPackageContract(annotated, {
        maxChars: 1_100,
        toolStyle: 'cli',
      })
      expect(renderedBareTightCli.length).toBeLessThanOrEqual(1_100)
      expect(renderedBareTightCli).toContain(
        'mlcl docs @molecule/api-static-site/annotated --view contract',
      )
      expect(renderedBareTightCli).toContain('max_chars')
      expect(renderedBareTightCli).not.toContain('\u2014')
    }

    // Synthetic annotated-shape package verifies the renderer always preserves all three concise
    // authored facts at 11,500 chars and reserves actionable continuation at 1,100 chars.
    const synthWs = makeWorkspace()
    installFixturePkg(synthWs, '@acme/annotated-ssg', {
      'package.json': JSON.stringify({
        name: '@acme/annotated-ssg',
        version: '1.0.0',
        exports: {
          './annotated': { types: './dist/annotated.d.ts', import: './dist/annotated.js' },
        },
        peerDependencies: {
          '@acme/comp-a': '^1.0.0',
          '@acme/comp-b': '^1.0.0',
          '@acme/comp-c': '^1.0.0',
          '@acme/comp-d': '^1.0.0',
          '@acme/comp-e': '^1.0.0',
        },
        peerDependenciesMeta: {
          '@acme/comp-a': { optional: true },
          '@acme/comp-b': { optional: true },
          '@acme/comp-c': { optional: true },
          '@acme/comp-d': { optional: true },
          '@acme/comp-e': { optional: true },
        },
        molecule: {
          contracts: {
            './annotated': {
              symbols: ['createHooks'],
              companions: [
                { package: '@acme/comp-a', when: 'Summaries' },
                { package: '@acme/comp-b', when: 'Margin notes' },
                { package: '@acme/comp-c', when: 'Transcripts' },
                { package: '@acme/comp-d', when: 'Markdown' },
                { package: '@acme/comp-e', when: 'Provenance' },
              ],
            },
          },
        },
      }),
      'dist/annotated.d.ts': [
        '/**',
        ' * Annotated publishing entry.',
        ' * @remarks',
        ' * ### Behavioral Guarantees',
        ' * - **Sections & kinds:** `groupBlocksIntoSections` reuses parsed heading IDs (`block.headingId`), never synthesizing competing IDs; set `sectionPolicy` `headingLevel` to each post shallowest heading.',
        ' * - **Transcripts:** `transcriptsDir` loads only declared transcript-root-relative filenames without escaping root.',
        ' */',
        'export interface BigOptionalReference {',
        ...Array.from({ length: 24 }, (_, i) => `  optionalField${i}?: string;`),
        '}',
        'export interface HooksOptions { ref?: BigOptionalReference; strict?: boolean; }',
        'export declare function createHooks(options?: HooksOptions): void;',
      ].join('\n'),
    })
    const synthContract = resolvePackageContract(
      { name: '@acme/annotated-ssg', subpath: './annotated' },
      { fromDir: synthWs },
    )
    const synth11500 = renderPackageContract(synthContract, { maxChars: 11_500, toolStyle: 'mcp' })
    expect(synth11500).toContain('block.headingId')
    expect(synth11500).toContain('shallowest heading')
    expect(synth11500).toContain('transcript-root-relative')

    const synthTight = renderPackageContract(synthContract, { maxChars: 700, toolStyle: 'mcp' })
    expect(synthTight.length).toBeLessThanOrEqual(700)
    expect(synthTight).toContain(
      'read_package_doc({ name: "@acme/annotated-ssg", subpath: "./annotated" })',
    )
    expect(synthTight).toContain('max_chars')
    expect(synthTight).not.toContain('\u2014')
  })

  it('W40-07: mixed contract + view:"types" batch preserves view, subpath, and version in single grouped next request and prefers existing continuation cursor when grouped request cannot fit', () => {
    const ws = makeWorkspace()

    installFixturePkg(ws, '@acme/joint-alpha', {
      'package.json': JSON.stringify({
        name: '@acme/joint-alpha',
        version: '1.5.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './admin': { types: './dist/admin.d.ts', import: './dist/admin.js' },
        },
      }),
      'dist/index.d.ts': [
        'export interface AlphaOpts { target: string; retries?: number; timeoutMs?: number; strict?: boolean; baseDir?: string; tags?: readonly string[]; }',
        'export declare function runAlpha(opts: AlphaOpts): Promise<void>;',
        'export declare function auxAlphaOne(x: string): string;',
        'export declare function auxAlphaTwo(x: string): string;',
        'export declare function auxAlphaThree(x: string, y: number): string;',
        'export declare function auxAlphaFour(x: string, y: number): boolean;',
      ].join('\n'),
      'dist/admin.d.ts': [
        'export interface AdminOpts { tenant: string; dryRun?: boolean; force?: boolean; reason?: string; region?: string; auditTag?: string; }',
        'export interface AdminReport { updated: number; skipped: number; warnings: string[]; durationMs: number; }',
        'export declare function applyAdmin(opts: AdminOpts): Promise<AdminReport>;',
        'export declare function auditAdmin(tenant: string, opts?: AdminOpts): Promise<AdminReport>;',
        'export declare function resetAdmin(tenant: string, opts?: AdminOpts): Promise<void>;',
        'export declare function archiveAdmin(tenant: string, opts?: AdminOpts): Promise<AdminReport>;',
        'export declare function verifyAdmin(tenant: string): Promise<boolean>;',
      ].join('\n'),
    })

    const contractAlpha = resolvePackageContract({ name: '@acme/joint-alpha' }, { fromDir: ws })
    let lastRemaining: string[] = []
    const items: JointBatchDocItem[] = [
      {
        kind: 'contract',
        contract: contractAlpha,
        requestMeta: { version: '1.5.0', subpath: '.', view: 'contract' },
      },
      {
        kind: 'types',
        short: '@acme/joint-alpha/admin',
        requestMeta: {
          packageName: '@acme/joint-alpha',
          subpath: './admin',
          version: '1.5.0',
          view: 'types',
        },
        hasRemaining: () => lastRemaining.length > 0,
        remainingSymbols: () => lastRemaining,
        renderToBudget: (budget, batchLedger) => {
          const tv = resolvePackageTypesView(
            {
              name: '@acme/joint-alpha',
              subpath: './admin',
              maxChars: budget,
            },
            { fromDir: ws, batchLedger },
          )
          lastRemaining = [...tv.remainingSymbols, ...tv.omittedReferencedTypes]
          return tv.doc
        },
      },
    ]

    const jointTight = renderJointDocBatch(items, { maxChars: 920, toolStyle: 'mcp' })
    expect(jointTight.length).toBeLessThanOrEqual(920)
    expect(jointTight).not.toContain('\u2014')
    expect(jointTight).toContain('Continue with read_package_doc({ packages: [')
    expect(jointTight).toContain('view: "types"')
    expect(jointTight).toContain('subpath: "./admin"')
    expect(jointTight).toContain('version: "1.5.0"')

    // When an existing continuation cursor is provided and the grouped next request cannot fit inside
    // a tiny budget, prefer the existing continuation cursor cleanly within maxChars.
    const tinyWithCursor = renderJointDocBatch(items, {
      maxChars: 380,
      toolStyle: 'mcp',
      fallbackCursor: 'mc1_existing_cursor_token',
    })
    expect(tinyWithCursor.length).toBeLessThanOrEqual(380)
    expect(tinyWithCursor).toContain('cursor: "mc1_existing_cursor_token"')
    expect(tinyWithCursor).not.toContain('\u2014')
  })
})
