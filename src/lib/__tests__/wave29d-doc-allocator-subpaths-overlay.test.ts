// @vitest-environment node
/**
 * Wave 29d Stream D3 regression suite:
 * (a) 5-package prospective batch includes all 5 runnable Quick Starts without envelope triplication;
 * (b) targeted batch (AuthorBioCardProps + AppHeader + app-markdown + ProvisionUserProps +
 *     CreateArticleRouterOptions) delivers complete declarations with 0 omissions, expands
 *     soft 16k -> hard 24k when required floors exceed 16k, and reports exact unresolved selectors +
 *     required minimum + continuation on explicitly tiny budgets;
 * (c) root + /testing requested together return independent docs and distinct scope keys;
 * (d) /annotated resolves both installed and via MOL_DEV_OVERLAY_DIR prospectively (installed >
 *     local-overlay > registry priority + digest separation), and section: "Annotated" resolves cleanly;
 * (e) missing subpath never falls back to root docs, and section misses always return available
 *     README headings + close verified matches;
 * (f) api-extractor / docs-generator / docs-sync extract concrete typed ./subpath exports cleanly
 *     (skipping wildcards/css/json) and emit Entry Points + navigable subpath sections;
 * (g) reverse request ordering stays fair;
 * (h) MCP attachBrowserReadinessWithinBudget preserves requiresPrivilegedInstall, missingLibs,
 *     and fixCommand and never re-injects preflight-browser fix:true when privileged install is required.
 *
 * @module
 */

import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { enumerateTypedSubpathEntries } from '../api-extraction-session.js'
import { extractPackageApi } from '../api-extractor.js'
import { buildEntryPointIndex, generateMoleculeMd } from '../docs-generator.js'
import { generateDocs } from '../docs-sync.js'
import {
  buildDocScopeKey,
  computeDocItemAllowance,
  DOC_ALLOWANCE_BARE_INSTALLED,
  DOC_ALLOWANCE_BARE_PROSPECTIVE,
  DOC_ALLOWANCE_MAX_PER_PACKAGE,
  DOC_ALLOWANCE_SECTION_OR_SEARCH,
  DOC_BATCH_HARD_MAX_CHARS,
  DOC_BATCH_SOFT_MAX_CHARS,
  DOC_SERIALIZED_BATCH_MAX_CHARS,
  DOC_SERIALIZED_SINGLE_MAX_CHARS,
  DOC_TRANSPORT_MAX_CHARS,
  DOC_TRANSPORT_SERIALIZED_BYTES,
  MCP_BARE_CONTRACT_SERIALIZED_BYTES,
  MCP_BARE_CONTRACT_TARGET_CHARS,
  MCP_DETAILED_BATCH_EXPANDED_SERIALIZED_BYTES,
  MCP_DETAILED_BATCH_EXPANDED_TARGET_CHARS,
  MCP_NORMAL_BATCH_SERIALIZED_BYTES,
  MCP_NORMAL_BATCH_TARGET_CHARS,
  MCP_TARGETED_CONTRACT_SERIALIZED_BYTES,
  MCP_TARGETED_CONTRACT_TARGET_CHARS,
  MCP_TARGETED_TYPES_SERIALIZED_BYTES,
  MCP_TARGETED_TYPES_TARGET_CHARS,
  normalizePackageDocRequests,
  resolveDocBatchBudgets,
} from '../package-contract.js'
import {
  estimateContractRequiredFloor,
  renderPackageContractsBatchDetailed,
} from '../package-contract-renderer.js'
import {
  clearPackageContractCache,
  resolveLocalOverlayPackageDoc,
  resolvePackageContract,
} from '../package-contract-resolver.js'
import {
  extractAvailableSectionHeadings,
  formatCompactMissingSectionResponse,
  packageDocView,
} from '../package-doc-view.js'
import type { Registry } from '../schema.js'
import { integrityOf, packageTarball, PUBLIC_REGISTRY } from './helpers/npm-registry.js'

function multiRegistryFetch(
  readmesByShort: Record<string, string>,
  version = '1.0.3',
): (input: string | URL | Request) => Promise<Response> {
  const tarballs = new Map<string, Buffer>()
  for (const [short, readme] of Object.entries(readmesByShort)) {
    tarballs.set(short, packageTarball({ 'README.md': readme, 'package.json': '{}' }))
  }
  const json = (body: unknown): Response =>
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  return async (input) => {
    const url = String(input instanceof Request ? input.url : input)
    const notFound = new Response('{"error":"Not found"}', { status: 404 })
    const scoped = url.startsWith(`${PUBLIC_REGISTRY}@molecule%2F`)
      ? url.slice(`${PUBLIC_REGISTRY}@molecule%2F`.length)
      : ''
    const latest = scoped.match(/^([a-z0-9-]+)\/latest$/)
    if (latest) {
      const short = latest[1]!
      const tb = tarballs.get(short)
      if (!tb) return notFound
      const origin = PUBLIC_REGISTRY.replace(/\/$/, '')
      return json({
        name: `@molecule/${short}`,
        version,
        dist: {
          tarball: `${origin}/@molecule/${short}/-/${short}-${version}.tgz`,
          integrity: integrityOf(tb),
        },
      })
    }
    const tgzMatch = /\/@molecule\/([a-z0-9-]+)\/-\/[a-z0-9.-]+\.tgz$/.exec(url)
    if (tgzMatch) {
      const tb = tarballs.get(tgzMatch[1]!)
      if (!tb) return notFound
      return new Response(new Uint8Array(tb), {
        status: 200,
        headers: { 'content-length': String(tb.length) },
      })
    }
    if (/^[a-z0-9-]+$/.test(scoped) && readmesByShort[scoped]) {
      return json({ 'dist-tags': { latest: version }, readme: readmesByShort[scoped] })
    }
    return notFound
  }
}

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const MCP_DIR = join(MLCL_ROOT, 'mcp')
const SDK_ESM = join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm')
const DEPS_MARKER = join(MCP_DIR, 'node_modules', 'execa', 'package.json')

interface ToolResult {
  isError?: boolean
  content?: Array<{ type: string; text?: string }>
}

const textOf = (result: ToolResult): string =>
  (result.content ?? []).map((block) => block.text ?? '').join('\n')

const tempDirs: string[] = []
function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), `wave29d-${prefix}-`))
  tempDirs.push(dir)
  return dir
}

function writeFiles(root: string, files: Record<string, string>): void {
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel)
    mkdirSync(join(abs, '..'), { recursive: true })
    writeFileSync(abs, content, 'utf8')
  }
}

function installFixturePkg(ws: string, pkgName: string, files: Record<string, string>): string {
  const pkgDir = join(ws, 'node_modules', ...pkgName.split('/'))
  writeFiles(pkgDir, files)
  return pkgDir
}

const savedOverlayDir = process.env.MOL_DEV_OVERLAY_DIR
const savedOverlayDocsDir = process.env.MOL_DEV_OVERLAY_DOCS_DIR

afterEach(() => {
  vi.unstubAllGlobals()
  clearPackageContractCache()
  if (savedOverlayDir === undefined) delete process.env.MOL_DEV_OVERLAY_DIR
  else process.env.MOL_DEV_OVERLAY_DIR = savedOverlayDir
  if (savedOverlayDocsDir === undefined) delete process.env.MOL_DEV_OVERLAY_DOCS_DIR
  else process.env.MOL_DEV_OVERLAY_DOCS_DIR = savedOverlayDocsDir
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

async function connectStdioMcp(): Promise<{
  call: (name: string, args: Record<string, unknown>) => Promise<ToolResult>
  close: () => Promise<void>
}> {
  const { createStdioServer } = await import('../../../mcp/src/server.js')
  const { clearRemoteCaches } = await import('../../../mcp/src/remote.js')
  clearRemoteCaches()
  const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
  const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  const server = createStdioServer()
  await server.connect(serverTransport)
  const client = new Client({ name: 'wave29d-test-client', version: '0.0.0' })
  await client.connect(clientTransport)
  return {
    call: (name, args) => client.callTool({ name, arguments: args }) as Promise<ToolResult>,
    close: async () => {
      await client.close()
    },
  }
}

describe('Wave 29d: Documentation Budget Allocator, Compact Envelope, Subpaths, Local Overlay, and MCP Integration', () => {
  it('(a) 5-package prospective batch includes all 5 runnable Quick Starts with compact envelope and zero triplication', async () => {
    // Verify transport-bounded allowance defaults when max_chars is omitted and explicit cap enforcement.
    expect(computeDocItemAllowance({ prospective: true })).toBe(DOC_ALLOWANCE_BARE_PROSPECTIVE)
    expect(computeDocItemAllowance({})).toBe(DOC_ALLOWANCE_BARE_INSTALLED)
    expect(computeDocItemAllowance({ symbols: ['A'] })).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(computeDocItemAllowance({ symbols: ['A', 'B', 'C'] })).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(
      computeDocItemAllowance({ symbols: Array.from({ length: 12 }, (_, i) => `S${i}`) }),
    ).toBe(DOC_ALLOWANCE_MAX_PER_PACKAGE)
    expect(computeDocItemAllowance({ sections: ['Quick Start'] })).toBe(
      DOC_ALLOWANCE_SECTION_OR_SEARCH,
    )
    expect(computeDocItemAllowance({ search: ['retry'] })).toBe(DOC_ALLOWANCE_SECTION_OR_SEARCH)
    expect(computeDocItemAllowance({ fullView: true })).toBe(DOC_ALLOWANCE_MAX_PER_PACKAGE)
    expect(computeDocItemAllowance({ symbols: ['A'], maxChars: 2_500 })).toBe(2_500)

    const fiveProspective = Array.from({ length: 5 }, () => ({ prospective: true }))
    const budget = resolveDocBatchBudgets(fiveProspective, undefined)
    expect(budget.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(budget.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    const singleBudget = resolveDocBatchBudgets([{}], undefined)
    expect(singleBudget.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(singleBudget.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)
    const fullSingleBudget = resolveDocBatchBudgets([{ fullView: true }], undefined)
    expect(fullSingleBudget.serializedCap).toBe(DOC_SERIALIZED_SINGLE_MAX_CHARS)

    if (!existsSync(DEPS_MARKER)) return

    const pkgs = [
      'api-prosp-ledger',
      'api-prosp-webhooks',
      'app-prosp-markdown',
      'app-prosp-header',
      'app-prosp-bio',
    ]
    const readmes: Record<string, string> = {}
    for (const short of pkgs) {
      readmes[short] = [
        `# @molecule/${short}`,
        '',
        `Composable runtime helpers for ${short}.`,
        '',
        '> **Auto-generated, AI-first package reference** for the [molecule.dev](https://molecule.dev) ecosystem.',
        '',
        '## Quick Start',
        '',
        '```typescript',
        `import { init_${short.replace(/-/g, '_')} } from '@molecule/${short}'`,
        '',
        `const client = init_${short.replace(/-/g, '_')}({ mode: 'standard', retries: 2 })`,
        'await client.ready()',
        '```',
        '',
        '## API',
        '',
        ...Array.from({ length: 40 }, (_, i) => `#### \`helper_${i}()\`\n\nDetails ${i}.`),
      ].join('\n')
    }

    vi.stubGlobal('fetch', multiRegistryFetch(readmes))
    const emptyProject = makeTempDir('prosp5')
    const mcp = await connectStdioMcp()
    try {
      const res = await mcp.call('read_package_doc', {
        directory: emptyProject,
        packages: pkgs.map((short) => `@molecule/${short}`),
      })
      expect(res.isError).not.toBe(true)
      const out = textOf(res)
      expect(out.length).toBeLessThanOrEqual(DOC_BATCH_SOFT_MAX_CHARS)
      expect(JSON.stringify(res).length).toBeLessThanOrEqual(DOC_SERIALIZED_BATCH_MAX_CHARS)
      expect(out).not.toContain('\u2014')
      // All 5 runnable Quick Starts survive intact!
      for (const short of pkgs) {
        const fnName = `init_${short.replace(/-/g, '_')}`
        expect(out).toContain(`## @molecule/${short}`)
        expect(out).toContain(`import { ${fnName} } from '@molecule/${short}'`)
        expect(out).toContain('await client.ready()')
        // Zero package-name triplication: no duplicate H1 `# @molecule/<short>` under batch heading.
        expect(out).not.toContain(`\n# @molecule/${short}\n`)
      }
      // Balanced code fences across the entire batch.
      expect((out.match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)
    } finally {
      await mcp.close()
    }
  })

  it('(b) targeted batch with AuthorBioCardProps + AppHeader + app-markdown + ProvisionUserProps + CreateArticleRouterOptions delivers complete declarations with 0 omissions, expands 16k -> 24k when needed, and stays honest on tiny budgets', () => {
    const ws = makeTempDir('targeted-batch')

    installFixturePkg(ws, '@acme/app-author-bio', {
      'package.json': JSON.stringify({
        name: '@acme/app-author-bio',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface AuthorBioProfile { id: string; displayName: string; bio: string; avatarUrl?: string; }',
        'export interface AuthorBioCardProps {',
        '  author: AuthorBioProfile;',
        '  showFollowButton?: boolean;',
        '  onFollowToggle?: (authorId: string) => void;',
        '  className?: string;',
        '}',
        'export declare function AuthorBioCard(props: AuthorBioCardProps): string;',
        'export declare const UNRELATED_EXTRA_1: string;',
        'export declare const UNRELATED_EXTRA_2: string;',
      ].join('\n'),
    })

    installFixturePkg(ws, '@acme/app-shell-header', {
      'package.json': JSON.stringify({
        name: '@acme/app-shell-header',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface NavLinkItem { href: string; label: string; active?: boolean; }',
        'export interface AppHeaderProps {',
        '  brandTitle: string;',
        '  links: readonly NavLinkItem[];',
        '  currentUserName?: string | null;',
        '  onSignOut?: () => void;',
        '}',
        'export declare function AppHeader(props: AppHeaderProps): string;',
      ].join('\n'),
    })

    installFixturePkg(ws, '@acme/app-markdown', {
      'package.json': JSON.stringify({
        name: '@acme/app-markdown',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface RenderMarkdownOptions { sanitize?: boolean; headingPrefix?: string; allowTables?: boolean; }',
        'export declare function renderMarkdown(source: string, options?: RenderMarkdownOptions): string;',
      ].join('\n'),
    })

    installFixturePkg(ws, '@acme/api-resource-user', {
      'package.json': JSON.stringify({
        name: '@acme/api-resource-user',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface ProvisionUserProps { email: string; username: string; password: string; role?: "user" | "admin"; }',
        'export interface ProvisionedUser { id: string; email: string; username: string; }',
        'export declare function provisionUser(props: ProvisionUserProps): Promise<ProvisionedUser>;',
      ].join('\n'),
    })

    installFixturePkg(ws, '@acme/api-resource-article', {
      'package.json': JSON.stringify({
        name: '@acme/api-resource-article',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface CreateArticleRouterOptions { requireAuth?: boolean; maxPageSize?: number; onPublish?: (slug: string) => Promise<void>; }',
        'export declare function createArticleRouter(options?: CreateArticleRouterOptions): { mountPath: string };',
      ].join('\n'),
    })

    const contracts = [
      resolvePackageContract(
        { name: '@acme/app-author-bio', symbols: ['AuthorBioCardProps'] },
        { fromDir: ws },
      ),
      resolvePackageContract(
        { name: '@acme/app-shell-header', symbols: ['AppHeader'] },
        { fromDir: ws },
      ),
      resolvePackageContract(
        { name: '@acme/app-markdown', symbols: ['renderMarkdown'] },
        { fromDir: ws },
      ),
      resolvePackageContract(
        { name: '@acme/api-resource-user', symbols: ['provisionUser'] },
        { fromDir: ws },
      ),
      resolvePackageContract(
        { name: '@acme/api-resource-article', symbols: ['createArticleRouter'] },
        { fromDir: ws },
      ),
    ]

    const requiredFloors = contracts.map((c) => estimateContractRequiredFloor(c))
    const budgets = resolveDocBatchBudgets(
      contracts.map((c) => ({ symbols: c.symbols.filter((s) => s.requested).map((s) => s.name) })),
      undefined,
      { requiredFloors },
    )
    // Omitted max_chars uses the 100,000-char transport safety ceiling so all 5 targeted contracts
    // deliver complete declarations with 0 omissions.
    expect(budgets.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(budgets.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    const continuationBudgets = resolveDocBatchBudgets(
      contracts.map((c) => ({ symbols: c.symbols.filter((s) => s.requested).map((s) => s.name) })),
      undefined,
      { requiredFloors, explicitContinuation: true },
    )
    expect(continuationBudgets.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(continuationBudgets.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    const detailed = renderPackageContractsBatchDetailed(contracts, {
      maxChars: budgets.totalBudget,
      itemAllowances: budgets.itemAllowances,
      toolStyle: 'mcp',
    })
    expect(detailed.fullText.length).toBeLessThanOrEqual(DOC_BATCH_SOFT_MAX_CHARS)
    expect(detailed.omittedPackages).toEqual([])
    expect(detailed.entries).toHaveLength(5)
    for (const entry of detailed.entries) {
      expect(entry.truncated).toBe(false)
      expect(entry.unresolvedSelectors).toEqual([])
    }
    // All requested declarations + directly referenced input/props shapes delivered completely!
    expect(detailed.fullText).toContain('interface AuthorBioCardProps')
    expect(detailed.fullText).toContain('interface AuthorBioProfile')
    expect(detailed.fullText).toContain('function AppHeader(props: AppHeaderProps)')
    expect(detailed.fullText).toContain('interface AppHeaderProps')
    expect(detailed.fullText).toContain(
      'function renderMarkdown(source: string, options?: RenderMarkdownOptions)',
    )
    expect(detailed.fullText).toContain('interface RenderMarkdownOptions')
    expect(detailed.fullText).toContain('interface ProvisionUserProps')
    expect(detailed.fullText).toContain('interface CreateArticleRouterOptions')
    // No bloated unsolicited `Other exports` or unsolicited continuation footers!
    expect(detailed.fullText).not.toContain('Other exports')
    expect(detailed.fullText).not.toContain('Inspect more symbols via')
    expect(detailed.fullText).not.toContain('\u2014')
    // Optional reference material tracked separately from `truncated`.
    const bioEntry = detailed.entries.find((e) => e.packageName === '@acme/app-author-bio')
    expect(bioEntry?.truncated).toBe(false)
    expect(bioEntry?.hasMoreReference).toBe(true)

    // Heavy floor batch uses transport safety ceilings cleanly whether or not explicitContinuation is set.
    const heavyFloors = [4_800, 4_800, 4_800, 4_800, 4_800]
    const defaultHeavy = resolveDocBatchBudgets(
      heavyFloors.map((requiredFloor, idx) => ({ symbols: [`Sym_${idx}`], requiredFloor })),
      undefined,
    )
    expect(defaultHeavy.totalBudget).toBe(DOC_BATCH_SOFT_MAX_CHARS)
    expect(defaultHeavy.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    const expanded = resolveDocBatchBudgets(
      heavyFloors.map((requiredFloor, idx) => ({ symbols: [`Sym_${idx}`], requiredFloor })),
      undefined,
      { explicitContinuation: true },
    )
    expect(expanded.totalBudget).toBe(DOC_BATCH_HARD_MAX_CHARS)
    expect(expanded.serializedCap).toBe(DOC_SERIALIZED_BATCH_MAX_CHARS)

    // Explicitly tiny budget: NEVER silently omits or presents partial declaration as complete!
    const tinyDetailed = renderPackageContractsBatchDetailed(contracts, {
      maxChars: 500,
      toolStyle: 'mcp',
    })
    expect(tinyDetailed.fullText.length).toBeLessThanOrEqual(500)
    expect(tinyDetailed.omittedPackages.length).toBeGreaterThan(0)
    expect(tinyDetailed.fullText).toMatch(
      /Omitted packages \(budget 500 chars, required min ~\d+ chars\):/,
    )
    expect(tinyDetailed.fullText).not.toContain('\u2014')

    // Selector-merge ordering regression: bare request followed by targeted symbols must preserve symbols.
    const mergedReqs = normalizePackageDocRequests([
      { name: '@acme/app-author-bio' },
      { name: '@acme/app-author-bio', symbols: ['AuthorBioCardProps'] },
    ])
    expect(mergedReqs).toHaveLength(1)
    expect(mergedReqs[0]?.symbols).toEqual(['AuthorBioCardProps'])
    expect(mergedReqs[0]?.autoSelectSymbols).toBe(false)
  })

  it('(c) root + /testing requested together return independent docs with distinct scope keys', () => {
    const ws = makeTempDir('root-and-testing')
    installFixturePkg(ws, '@acme/widget-kit', {
      'package.json': JSON.stringify({
        name: '@acme/widget-kit',
        version: '2.1.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './testing': { types: './dist/testing.d.ts', import: './dist/testing.js' },
        },
      }),
      'dist/index.d.ts': [
        'export interface WidgetConfig { theme: "light" | "dark"; }',
        'export declare function createWidget(config: WidgetConfig): { id: string };',
      ].join('\n'),
      'dist/testing.d.ts': [
        'export interface MockWidgetHarness { reset(): void; trigger(event: string): void; }',
        'export declare function createMockWidgetHarness(): MockWidgetHarness;',
      ].join('\n'),
    })

    // Normalize both in one batch: must NOT coalesce root `.` and `./testing`!
    const norm = normalizePackageDocRequests([
      { name: '@acme/widget-kit' },
      { name: '@acme/widget-kit/testing' },
    ])
    expect(norm).toHaveLength(2)
    expect(norm[0]?.subpath).toBe('.')
    expect(norm[1]?.subpath).toBe('./testing')

    const rootContract = resolvePackageContract({ name: '@acme/widget-kit' }, { fromDir: ws })
    const testingContract = resolvePackageContract(
      { name: '@acme/widget-kit/testing' },
      { fromDir: ws },
    )
    expect(rootContract.subpath).toBe('.')
    expect(testingContract.subpath).toBe('./testing')
    expect(rootContract.symbols.map((s) => s.name)).toContain('createWidget')
    expect(rootContract.symbols.map((s) => s.name)).not.toContain('createMockWidgetHarness')
    expect(testingContract.symbols.map((s) => s.name)).toContain('createMockWidgetHarness')
    expect(testingContract.symbols.map((s) => s.name)).not.toContain('createWidget')

    // Distinct scope keys by (packageName, version, resolvedSubpath, selectors, contentDigest).
    const rootKey = buildDocScopeKey({
      packageName: rootContract.packageName,
      version: rootContract.version,
      resolvedSubpath: rootContract.subpath,
      source: rootContract.source,
      contentDigest: rootContract.contentDigest,
    })
    const testingKey = buildDocScopeKey({
      packageName: testingContract.packageName,
      version: testingContract.version,
      resolvedSubpath: testingContract.subpath,
      source: testingContract.source,
      contentDigest: testingContract.contentDigest,
    })
    expect(rootKey).not.toBe(testingKey)

    const rendered = renderPackageContractsBatchDetailed([rootContract, testingContract], {
      maxChars: 6_000,
    })
    expect(rendered.entries).toHaveLength(2)
    expect(rendered.fullText).toContain('## @acme/widget-kit@2.1.0')
    expect(rendered.fullText).toContain('## @acme/widget-kit/testing@2.1.0')
    expect(rendered.fullText).toContain('createWidget')
    expect(rendered.fullText).toContain('createMockWidgetHarness')
  })

  it('(d) /annotated resolves both installed and via MOL_DEV_OVERLAY_DIR prospectively (installed > local-overlay > npm), and section: "Annotated" resolves cleanly', async () => {
    const wsInstalled = makeTempDir('annotated-installed')
    const wsUninstalled = makeTempDir('annotated-uninstalled')
    const overlayDir = makeTempDir('dev-overlay')

    // Create verified local dev overlay artifact for `app-docs-kit` with `./annotated`.
    const overlayPkgDir = join(overlayDir, 'app-docs-kit')
    writeFiles(overlayPkgDir, {
      'package.json': JSON.stringify({
        name: '@molecule/app-docs-kit',
        version: '1.0.4',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './annotated': { types: './dist/annotated.d.ts', import: './dist/annotated.js' },
        },
      }),
      'dist/index.d.ts': 'export declare function renderPlainDoc(md: string): string;\n',
      'dist/annotated.d.ts': [
        'export interface AnnotatedDocOptions { marginWidth?: number; interactive?: boolean; }',
        'export declare function renderAnnotatedOverlay(md: string, opts?: AnnotatedDocOptions): string;',
      ].join('\n'),
      'README.md': [
        '# @molecule/app-docs-kit',
        '',
        'Overlay docs kit.',
        '',
        '## Annotated (`./annotated`)',
        '',
        'Import from `@molecule/app-docs-kit/annotated`.',
        '',
        'Renders margin-annotated documents from the local overlay build.',
      ].join('\n'),
    })

    // Install an older/distinct installed version in `wsInstalled` (version 1.1.0) WITHOUT `./annotated` heading in README.
    installFixturePkg(wsInstalled, '@molecule/app-docs-kit', {
      'package.json': JSON.stringify({
        name: '@molecule/app-docs-kit',
        version: '1.1.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './annotated': { types: './dist/annotated.d.ts', import: './dist/annotated.js' },
        },
      }),
      'dist/index.d.ts': 'export declare function renderPlainDoc(md: string): string;\n',
      'dist/annotated.d.ts': [
        'export interface InstalledAnnotatedProps { stickyTop?: number; }',
        'export declare function renderAnnotatedInstalled(props: InstalledAnnotatedProps): string;',
      ].join('\n'),
      'README.md':
        '# @molecule/app-docs-kit\n\n## Quick Start\n\n```ts\nrenderPlainDoc("# hi")\n```\n',
    })

    process.env.MOL_DEV_OVERLAY_DIR = overlayDir

    // 1. Strict priority: installed (1.1.0) MUST win over local-overlay (1.0.4)!
    const fromInstalled = resolvePackageContract(
      { name: '@molecule/app-docs-kit/annotated' },
      { fromDir: wsInstalled },
    )
    expect(fromInstalled.source).toBe('installed')
    expect(fromInstalled.version).toBe('1.1.0')
    expect(fromInstalled.symbols.map((s) => s.name)).toContain('renderAnnotatedInstalled')
    expect(fromInstalled.symbols.map((s) => s.name)).not.toContain('renderAnnotatedOverlay')

    // 2. Uninstalled workspace: opt-in MOL_DEV_OVERLAY_DIR resolves `./annotated` prospectively!
    const fromOverlay = resolvePackageContract(
      { name: '@molecule/app-docs-kit/annotated' },
      { fromDir: wsUninstalled },
    )
    expect(fromOverlay.source).toBe('local-overlay')
    expect(fromOverlay.version).toBe('1.0.4')
    expect(fromOverlay.overlayDigest).toBeTruthy()
    expect(fromOverlay.symbols.map((s) => s.name)).toContain('renderAnnotatedOverlay')
    const initialDigest = fromOverlay.overlayDigest

    // 3. Same-version overlay artifact edit invalidates cache immediately via overlayDigest!
    writeFileSync(
      join(overlayPkgDir, 'dist', 'annotated.d.ts'),
      [
        'export interface AnnotatedDocOptions { marginWidth?: number; interactive?: boolean; mobileDrawer?: boolean; }',
        'export declare function renderAnnotatedOverlayV2(md: string, opts?: AnnotatedDocOptions): string;',
      ].join('\n'),
      'utf8',
    )
    const afterMutation = resolvePackageContract(
      { name: '@molecule/app-docs-kit/annotated' },
      { fromDir: wsUninstalled },
    )
    expect(afterMutation.source).toBe('local-overlay')
    expect(afterMutation.overlayDigest).not.toBe(initialDigest)
    expect(afterMutation.symbols.map((s) => s.name)).toContain('renderAnnotatedOverlayV2')

    const overlayDoc = resolveLocalOverlayPackageDoc('app-docs-kit', './annotated')
    expect(overlayDoc?.source).toBe('local-overlay')
    expect(overlayDoc?.subpathStatus).toBe('found')
    expect(overlayDoc?.availableSubpaths).toEqual(['.', './annotated'])

    // 4. Live stdio MCP verification: `/annotated` AND `section: "Annotated"` work both installed
    //    (even when README lacks an Annotated heading!) and prospectively via MOL_DEV_OVERLAY_DIR!
    if (!existsSync(DEPS_MARKER)) return
    vi.stubGlobal(
      'fetch',
      multiRegistryFetch({
        'app-docs-kit':
          '# @molecule/app-docs-kit\n\nStale published 1.0.3 npm README without annotated.\n',
      }),
    )
    const mcp = await connectStdioMcp()
    try {
      // Prospective via MOL_DEV_OVERLAY_DIR sees exact local-overlay artifact (NOT stale npm 1.0.3!).
      const overlayContractText = textOf(
        await mcp.call('read_package_doc', {
          directory: wsUninstalled,
          name: '@molecule/app-docs-kit/annotated',
        }),
      )
      expect(overlayContractText).toContain('local-overlay')
      expect(overlayContractText).toContain('renderAnnotatedOverlayV2')
      expect(overlayContractText).not.toContain('Stale published 1.0.3')

      // `section: "Annotated"` on overlay README resolves `./annotated` section cleanly!
      const overlaySectionText = textOf(
        await mcp.call('read_package_doc', {
          directory: wsUninstalled,
          name: '@molecule/app-docs-kit',
          section: 'Annotated',
        }),
      )
      expect(overlaySectionText).toContain('Annotated (`./annotated`)')
      expect(overlaySectionText).toContain(
        'margin-annotated documents from the local overlay build',
      )

      // `section: "Annotated"` on installed package whose README lacks an Annotated heading
      // still resolves `./annotated` via verified `availableSubpaths` contract fallback!
      const installedSectionText = textOf(
        await mcp.call('read_package_doc', {
          directory: wsInstalled,
          name: '@molecule/app-docs-kit',
          section: 'Annotated',
        }),
      )
      expect(installedSectionText).toContain('renderAnnotatedInstalled')
      expect(installedSectionText).toContain('InstalledAnnotatedProps')
    } finally {
      await mcp.close()
    }
  })

  it('(e) missing subpath never falls back to root docs, and section misses always return available headings and close matches', async () => {
    const ws = makeTempDir('missing-subpath')
    installFixturePkg(ws, '@molecule/api-routing-fixture', {
      'package.json': JSON.stringify({
        name: '@molecule/api-routing-fixture',
        version: '1.0.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './express': { types: './dist/express.d.ts', import: './dist/express.js' },
        },
      }),
      'dist/index.d.ts': 'export declare function rootOnlySecretExport(): string;\n',
      'dist/express.d.ts': 'export declare function expressAdapter(): void;\n',
      'README.md': [
        '# @molecule/api-routing-fixture',
        '',
        'ROOT_ONLY_DOC_SENTINEL should never appear for an unavailable subpath.',
        '',
        '## Quick Start',
        '',
        '```ts\nrootOnlySecretExport()\n```',
        '',
        '## Middleware Setup',
        '',
        'Middleware guide.',
        '',
        '## Error Handling',
        '',
        'Error guide.',
      ].join('\n'),
    })

    // 1. Contract resolver rejects missing subpath without returning root exports.
    const missingContract = resolvePackageContract(
      { name: '@molecule/api-routing-fixture/nonexistent' },
      { fromDir: ws },
    )
    expect(missingContract.diagnostics.some((d) => d.code === 'missing_subpath')).toBe(true)
    expect(missingContract.symbols).toHaveLength(0)

    // 2. Section miss ALWAYS returns available README section headings AND close verified matches!
    const readmeText = [
      '# @molecule/demo',
      '',
      '## Quick Start',
      '',
      'Start here.',
      '',
      '## Middleware Setup',
      '',
      'Middleware.',
      '',
      '## Error Handling',
      '',
      'Errors.',
    ].join('\n')
    const missView = packageDocView(readmeText, {
      section: 'Midleware Config',
      sectionHint: 'read_package_doc({ name: "@molecule/demo", section: "<heading>" })',
    })
    expect(missView.found).toBe(false)
    const available = extractAvailableSectionHeadings(readmeText)
    const formattedMiss = formatCompactMissingSectionResponse(
      'Midleware Config',
      missView,
      ['Middleware Setup'],
      available,
    )
    expect(formattedMiss).toContain('Closest sections: "Middleware Setup".')
    expect(formattedMiss).toContain(
      'Available sections: Quick Start, Middleware Setup, Error Handling.',
    )

    if (!existsSync(DEPS_MARKER)) return
    vi.stubGlobal(
      'fetch',
      multiRegistryFetch({
        'api-remote-root-only': [
          '# @molecule/api-remote-root-only',
          '',
          'REMOTE_ROOT_SENTINEL never returned for missing subpath.',
          '',
          '## Quick Start',
          '',
          '```ts\ninitRoot()\n```',
        ].join('\n'),
      }),
    )

    const mcp = await connectStdioMcp()
    try {
      // Installed doc mode with missing subpath: NEVER substitutes root README!
      const installedDocMiss = textOf(
        await mcp.call('read_package_doc', {
          directory: ws,
          name: '@molecule/api-routing-fixture/nonexistent',
          view: 'doc',
        }),
      )
      expect(installedDocMiss).toContain('./nonexistent')
      expect(installedDocMiss).toContain('./express')
      expect(installedDocMiss).not.toContain('ROOT_ONLY_DOC_SENTINEL')

      // Prospective npm with missing subpath: NEVER substitutes root README!
      const remoteSubpathMiss = textOf(
        await mcp.call('read_package_doc', {
          directory: ws,
          name: '@molecule/api-remote-root-only/nonexistent',
        }),
      )
      expect(remoteSubpathMiss).toContain('./nonexistent')
      expect(remoteSubpathMiss).not.toContain('REMOTE_ROOT_SENTINEL')

      // Live MCP section miss returns both Closest sections and Available sections.
      const sectionMissOut = textOf(
        await mcp.call('read_package_doc', {
          directory: ws,
          name: '@molecule/api-routing-fixture',
          section: 'Midleware Config',
        }),
      )
      expect(sectionMissOut).toContain('Closest sections:')
      expect(sectionMissOut).toContain('Middleware Setup')
      expect(sectionMissOut).toContain('Available sections:')
      expect(sectionMissOut).toContain('Error Handling')
    } finally {
      await mcp.close()
    }
  })

  it('(f) api-extractor / docs-generator / docs-sync extract concrete typed ./subpath exports cleanly and skip wildcards/assets', async () => {
    const moleculeRoot = makeTempDir('subpath-extract')
    const pkgRel = 'packages/app/features/sample-docs'
    const rootOnlyRel = 'packages/app/features/root-only'
    const pkgDir = join(moleculeRoot, pkgRel)
    const rootOnlyDir = join(moleculeRoot, rootOnlyRel)

    writeFiles(pkgDir, {
      'package.json': JSON.stringify({
        name: '@molecule/app-sample-docs',
        version: '1.0.0',
        type: 'module',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './annotated': { types: './dist/annotated.d.ts', import: './dist/annotated.js' },
          './testing': { types: './dist/testing.d.ts', import: './dist/testing.js' },
          './styles.css': './dist/styles.css',
          './metadata.json': './dist/metadata.json',
          './dist/*': './dist/*',
          './*': './dist/*.js',
          './package.json': './package.json',
        },
      }),
      'src/index.ts': [
        '/**',
        ' * Sample markdown package.',
        ' * @module',
        ' * @example',
        ' * ```ts',
        " * import { renderDoc } from '@molecule/app-sample-docs'",
        ' * renderDoc("# Hello")',
        ' * ```',
        ' */',
        'export interface DocOptions { sanitize?: boolean }',
        'export function renderDoc(input: string, opts?: DocOptions): string { return input }',
      ].join('\n'),
      'src/annotated.ts': [
        '/**',
        ' * Margin-annotated document renderer.',
        ' * @module',
        ' * @example',
        ' * ```ts',
        " * import { renderAnnotated } from '@molecule/app-sample-docs/annotated'",
        ' * renderAnnotated("# Hello", { notes: [] })',
        ' * ```',
        ' */',
        'export { renderDoc } from "./index.js"',
        'export interface AnnotatedOptions { notes: string[] }',
        '/** Render markdown with anchored margin notes. */',
        'export function renderAnnotated(input: string, opts: AnnotatedOptions): string { return input }',
      ].join('\n'),
      'src/testing.ts': [
        '/**',
        ' * Test helpers for sample docs.',
        ' * @module',
        ' */',
        'export function createDocFixture(title: string): string { return `# ${title}` }',
      ].join('\n'),
    })

    writeFiles(rootOnlyDir, {
      'package.json': JSON.stringify({
        name: '@molecule/app-root-only',
        version: '1.0.0',
        type: 'module',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
        },
      }),
      'src/index.ts': '/** Root-only package. @module */\nexport const VERSION = 1\n',
    })

    // 1. Concrete subpath enumeration skips `.`, wildcards, css, json, dist/*, and package.json.
    const enumerated = enumerateTypedSubpathEntries(pkgDir)
    expect(enumerated.map((e) => e.subpath)).toEqual(['./annotated', './testing'])
    expect(enumerateTypedSubpathEntries(rootOnlyDir)).toEqual([])

    // 2. api-extractor extracts both root exports and subpath modules in one program.
    const extracted = extractPackageApi(pkgDir, { rootDir: moleculeRoot })
    expect(extracted.exports.map((e) => e.name)).toContain('renderDoc')
    expect(extracted.subpaths?.map((s) => s.subpath)).toEqual(['./annotated', './testing'])
    const annotatedSub = extracted.subpaths?.find((s) => s.subpath === './annotated')
    expect(annotatedSub?.description).toBe('Margin-annotated document renderer.')
    expect(annotatedSub?.examples?.[0]).toContain('renderAnnotated')
    expect(annotatedSub?.exports.map((e) => e.name)).toContain('renderAnnotated')
    expect(annotatedSub?.exports.map((e) => e.name)).toContain('AnnotatedOptions')

    // 3. Machine-readable entry-point index + generated README sections.
    const index = buildEntryPointIndex('@molecule/app-sample-docs', extracted)
    expect(index.map((i) => i.importPath)).toEqual([
      '@molecule/app-sample-docs',
      '@molecule/app-sample-docs/annotated',
      '@molecule/app-sample-docs/testing',
    ])

    const registry: Registry = {
      packages: {
        '@molecule/app-sample-docs': {
          path: pkgRel,
          type: 'feature',
          stack: 'app',
          category: 'docs',
          description: 'Sample docs',
        },
        '@molecule/app-root-only': {
          path: rootOnlyRel,
          type: 'feature',
          stack: 'app',
          category: 'docs',
          description: 'Root only',
        },
      },
    } as Registry

    const docs = await generateDocs(registry, moleculeRoot)
    const sampleDoc = docs.find((d) => d.name === '@molecule/app-sample-docs')
    const rootOnlyDoc = docs.find((d) => d.name === '@molecule/app-root-only')
    expect(sampleDoc?.entryPoints?.map((e) => e.subpath)).toEqual(['.', './annotated', './testing'])
    expect(sampleDoc?.md).toContain('## Entry Points')
    expect(sampleDoc?.md).toContain('## Annotated (`./annotated`)')
    expect(sampleDoc?.md).toContain('Import from `@molecule/app-sample-docs/annotated`.')
    expect(sampleDoc?.md).toContain('`renderAnnotated')
    expect(sampleDoc?.md).toContain(
      'Also re-exports from root (`@molecule/app-sample-docs`): `renderDoc`.',
    )
    expect(sampleDoc?.md).toContain('## Testing (`./testing`)')
    expect(sampleDoc?.md).toContain('`createDocFixture')
    expect(sampleDoc?.md).not.toContain('\u2014')

    // Generated README resolves `section: "Annotated"` directly via packageDocView!
    const sectionLookup = packageDocView(sampleDoc!.md, {
      section: 'Annotated',
      sectionHint: 'read_package_doc({ name: "@molecule/app-sample-docs", section: "<heading>" })',
    })
    expect(sectionLookup.found).toBe(true)
    expect(sectionLookup.text).toContain('renderAnnotated')

    // Counterexample: root-only package emits NO Entry Points section!
    expect(rootOnlyDoc?.md).not.toContain('## Entry Points')
    const directRootMd = generateMoleculeMd(
      extractPackageApi(rootOnlyDir, { rootDir: moleculeRoot }),
      registry.packages['@molecule/app-root-only']!,
      { name: '@molecule/app-root-only', version: '1.0.0' },
      { moleculeDir: moleculeRoot },
    )
    expect(directRootMd).not.toContain('## Entry Points')
  })

  it('(g) reverse request ordering stays fair with identical total budget and zero dropped targets', () => {
    const ws = makeTempDir('order-fairness')
    const makePkg = (short: string, extraFields: number): void => {
      installFixturePkg(ws, `@acme/${short}`, {
        'package.json': JSON.stringify({
          name: `@acme/${short}`,
          version: '1.0.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          `export interface Config_${short.replace(/-/g, '_')} {`,
          ...Array.from({ length: extraFields }, (_, i) => `  prop_${i}: string;`),
          '}',
          `export declare function setup_${short.replace(/-/g, '_')}(cfg: Config_${short.replace(/-/g, '_')}): Promise<boolean>;`,
        ].join('\n'),
      })
    }
    makePkg('heavy-first', 28)
    makePkg('medium-mid', 12)
    makePkg('compact-last', 4)

    const forwardSpecs = [
      { name: '@acme/heavy-first', symbols: ['setup_heavy_first'] },
      { name: '@acme/medium-mid', symbols: ['setup_medium_mid'] },
      { name: '@acme/compact-last', symbols: ['setup_compact_last'] },
    ]
    const reverseSpecs = [...forwardSpecs].reverse()

    const runOrder = (
      specs: typeof forwardSpecs,
    ): {
      budget: ReturnType<typeof resolveDocBatchBudgets>
      detail: ReturnType<typeof renderPackageContractsBatchDetailed>
    } => {
      const contracts = specs.map((s) => resolvePackageContract(s, { fromDir: ws }))
      const floors = contracts.map((c) => estimateContractRequiredFloor(c))
      const budget = resolveDocBatchBudgets(
        specs.map((s) => ({ symbols: s.symbols })),
        undefined,
        { requiredFloors: floors },
      )
      const detail = renderPackageContractsBatchDetailed(contracts, {
        maxChars: budget.totalBudget,
        itemAllowances: budget.itemAllowances,
      })
      return { budget, detail }
    }

    const fwd = runOrder(forwardSpecs)
    const rev = runOrder(reverseSpecs)
    expect(fwd.budget.totalBudget).toBe(rev.budget.totalBudget)
    expect(fwd.detail.omittedPackages).toEqual([])
    expect(rev.detail.omittedPackages).toEqual([])
    for (const run of [fwd, rev]) {
      expect(run.detail.entries.every((e) => !e.truncated)).toBe(true)
      expect(run.detail.fullText).toContain('setup_heavy_first')
      expect(run.detail.fullText).toContain('setup_medium_mid')
      expect(run.detail.fullText).toContain('setup_compact_last')
    }
  })

  it('(h) attachBrowserReadinessWithinBudget preserves requiresPrivilegedInstall, missingLibs, and fixCommand and never re-injects preflight-browser fix:true when privileged install is required', async () => {
    if (!existsSync(DEPS_MARKER)) return
    const { attachBrowserReadinessWithinBudget } = await import('../../../mcp/src/server.js')

    const parsedBase = {
      ok: true,
      name: 'demo-app',
      path: '/tmp/demo-app',
      note: 'Scaffold guidance detail. '.repeat(240),
    }

    // 1. Non-root missing Linux OS libs (`requiresPrivilegedInstall: true`, `nextAction` omitted):
    //    preserves requiresPrivilegedInstall, missingLibs, and fixCommand cleanly (even under tight compaction!)
    //    and NEVER re-injects `check_project({ steps: "preflight-browser", fix: true })`!
    const nonRootMissingLibs = {
      status: 'missing-libs' as const,
      browser: 'chromium',
      playwrightVersion: '1.64.1',
      revision: '9999',
      missingLibs: [
        'libnspr4.so',
        'libnss3.so',
        'libgbm.so.1',
        'libatk-1.0.so.0',
        'libxkbcommon.so.0',
      ],
      requiresPrivilegedInstall: true,
      fixCommand:
        "bash -o pipefail -c 'npx --no-install playwright install-deps chromium 2>&1 | tail -n 20'",
      summary:
        'Playwright chromium missing Linux libs (libnspr4.so, libnss3.so); root/admin privileges are required (refusing automatic sudo).',
    }
    for (const budget of [6_800, 1_400]) {
      const jsonStr = attachBrowserReadinessWithinBudget(
        parsedBase,
        nonRootMissingLibs,
        '/tmp/demo-app',
        budget,
        true,
      )
      expect(jsonStr).toBeTruthy()
      expect(jsonStr!.length).toBeLessThanOrEqual(budget)
      const shaped = JSON.parse(jsonStr!) as {
        browserReadiness?: {
          status?: string
          requiresPrivilegedInstall?: boolean
          missingLibs?: string[]
          fixCommand?: string
          nextAction?: string
        }
      }
      expect(shaped.browserReadiness?.status).toBe('missing-libs')
      expect(shaped.browserReadiness?.requiresPrivilegedInstall).toBe(true)
      expect(shaped.browserReadiness?.missingLibs).toContain('libnspr4.so')
      expect(shaped.browserReadiness?.fixCommand).toContain('playwright install-deps chromium')
      expect(shaped.browserReadiness?.nextAction).toBeUndefined()
      expect(jsonStr!).not.toContain('preflight-browser')
    }

    // 2. Defensive guard: even if `nextAction` with `preflight-browser` + `fix: true` was passed
    //    alongside `requiresPrivilegedInstall: true`, server.ts strips it!
    const poisoned = {
      ...nonRootMissingLibs,
      nextAction: 'check_project({ steps: "preflight-browser", fix: true })',
    }
    const guarded = attachBrowserReadinessWithinBudget(
      { ok: true, name: 'demo' },
      poisoned,
      '/tmp/demo',
      6_800,
      true,
    )
    expect(guarded).toBeTruthy()
    expect(guarded!).not.toContain('preflight-browser')
    expect(JSON.parse(guarded!).browserReadiness.requiresPrivilegedInstall).toBe(true)

    // 3. Counterexample: missing binary with host libs available (`requiresPrivilegedInstall: false`)
    //    cleanly preserves `nextAction: check_project({ steps: "preflight-browser", fix: true })`.
    const userLevelMissingBinary = {
      status: 'missing-binary' as const,
      browser: 'chromium',
      requiresPrivilegedInstall: false,
      nextAction: 'check_project({ steps: "preflight-browser", fix: true })',
      summary:
        'Playwright chromium binary is missing. Run check_project({ steps: "preflight-browser", fix: true }) to install quietly.',
    }
    const userLevelJson = attachBrowserReadinessWithinBudget(
      { ok: true, name: 'demo' },
      userLevelMissingBinary,
      '/tmp/demo',
      6_800,
      true,
    )
    expect(userLevelJson).toBeTruthy()
    const userParsed = JSON.parse(userLevelJson!) as {
      browserReadiness?: { requiresPrivilegedInstall?: boolean; nextAction?: string }
    }
    expect(userParsed.browserReadiness?.requiresPrivilegedInstall).toBe(false)
    expect(userParsed.browserReadiness?.nextAction).toBe(
      'check_project({ steps: "preflight-browser", fix: true })',
    )
  })

  it('(i) Wave 29e P0 #1: X31 6-package subpath batch delivers exact ./annotated example (>1,400 chars), rejects root defineSiteHooks, emits exact per-entry continuations, and strips comment em-dashes', async () => {
    const ws = makeTempDir('x31-subpath-batch')

    // Build a runnable >1,550-char subpath @example importing from @molecule/api-static-site/annotated
    // with an em-dash inside a code comment that must be sanitized cleanly.
    const annotatedExampleLines = [
      ' * @example',
      ' * ```ts',
      " * import { defineSiteHooks } from '@molecule/api-static-site'",
      " * import { createAnnotatedSiteHooks, prepareAnnotatedDocument } from '@molecule/api-static-site/annotated'",
      " * import { createMarginNotesClient } from '@molecule/app-margin-notes-html'",
      ' *',
      ' * // Configure annotated build hooks \u2014 keeps summary, provenance, and notes aligned',
      ' * const annotatedHooks = createAnnotatedSiteHooks({',
      " *   siteTitle: 'Field Notes Archive',",
      " *   contentRoot: './content/notes',",
      " *   cachePath: '.cache/annotated-summaries.json',",
      ' *   includeProvenance: true,',
      ' *   includeTranscriptMetadata: true,',
      ' *   failurePolicy: "strict",',
      ' *   maxSummaryAttempts: 3,',
      ' *   maxSummaryWords: 25,',
      ' *   maxSummaryChars: 180,',
      ' *   notesClient: createMarginNotesClient({',
      ' *     desktopPlacement: "right-margin",',
      ' *     phoneDrawerLabel: "Section notes",',
      ' *     highlightActiveLine: true,',
      ' *   }),',
      ' *   transformDocument: async (doc) => {',
      ' *     const prepared = await prepareAnnotatedDocument({',
      ' *       slug: doc.slug,',
      ' *       markdown: doc.body,',
      ' *       sourcePath: doc.sourcePath,',
      ' *       frontmatter: doc.frontmatter,',
      ' *       transcriptPath: doc.transcriptPath,',
      ' *       provenanceSidecar: doc.provenanceSidecar,',
      ' *       validateSummary: (summary) => summary.trim().length > 0 && summary.length <= 180,',
      ' *     })',
      ' *     return {',
      ' *       ...doc,',
      ' *       html: prepared.html,',
      ' *       marginNotes: prepared.notes,',
      ' *       provenance: prepared.provenance,',
      ' *       summaryReport: prepared.summaryReport,',
      ' *     }',
      ' *   },',
      ' * })',
      ' *',
      ' * // Export composite hooks as the static site entry point \u2014 complete runnable marker',
      ' * export default defineSiteHooks({',
      ' *   beforeBuild: annotatedHooks.beforeBuild,',
      ' *   transformPage: annotatedHooks.transformPage,',
      ' *   afterBuild: annotatedHooks.afterBuild,',
      ' * })',
      ' * ```',
    ]
    const rawAnnotatedExampleBody = annotatedExampleLines
      .slice(2, -1)
      .map((l) => l.replace(/^ \* ?/, ''))
      .join('\n')
    expect(rawAnnotatedExampleBody.length).toBeGreaterThan(1_450)
    expect(rawAnnotatedExampleBody.length).toBeLessThan(2_600)

    installFixturePkg(ws, '@molecule/api-static-site', {
      'package.json': JSON.stringify({
        name: '@molecule/api-static-site',
        version: '2.1.0',
        type: 'module',
        types: './dist/index.d.ts',
        exports: {
          '.': { types: './dist/index.d.ts', default: './dist/index.js' },
          './annotated': { types: './dist/annotated.d.ts', default: './dist/annotated.js' },
        },
      }),
      'dist/index.d.ts': [
        'export interface SiteHooks { beforeBuild?: () => Promise<void> }',
        'export declare function defineSiteHooks(hooks: SiteHooks): SiteHooks;',
      ].join('\n'),
      'dist/annotated.d.ts': [
        'export interface AnnotatedDepth3 { leafToken: string; leafPolicy: string; }',
        'export interface AnnotatedDepth2 { nested: AnnotatedDepth3; strictMode: boolean; }',
        'export interface AnnotatedDepth1 { level2: AnnotatedDepth2; cacheKey: string; }',
        'export interface AnnotatedDocumentInput {',
        '  slug: string;',
        '  markdown: string;',
        '  sourcePath: string;',
        '  frontmatter?: Record<string, unknown>;',
        '  transcriptPath?: string;',
        '  provenanceSidecar?: string;',
        '  validateSummary?: (summary: string) => boolean;',
        '  pipeline?: AnnotatedDepth1;',
        '}',
        'export interface AnnotatedDocumentResult {',
        '  html: string;',
        '  notes: Array<{ id: string; text: string }>;',
        '  provenance?: Record<string, unknown>;',
        '  summaryReport: { generated: number; cached: number };',
        '}',
        'export interface AnnotatedSiteHooksOptions {',
        '  siteTitle: string;',
        '  contentRoot: string;',
        '  cachePath: string;',
        '  includeProvenance?: boolean;',
        '  includeTranscriptMetadata?: boolean;',
        '  failurePolicy?: "strict" | "omit";',
        '  maxSummaryAttempts?: number;',
        '  maxSummaryWords?: number;',
        '  maxSummaryChars?: number;',
        '  notesClient?: unknown;',
        '  transformDocument?: (doc: Record<string, unknown>) => Promise<Record<string, unknown>>;',
        '}',
        '/**',
        ' * Create composite hooks for annotated static documents \u2014 handles summaries and notes.',
        ...annotatedExampleLines,
        ' */',
        'export declare function createAnnotatedSiteHooks(options: AnnotatedSiteHooksOptions): {',
        '  beforeBuild: () => Promise<void>;',
        '  transformPage: (page: Record<string, unknown>) => Promise<Record<string, unknown>>;',
        '  afterBuild: () => Promise<void>;',
        '};',
        'export declare function prepareAnnotatedDocument(input: AnnotatedDocumentInput): Promise<AnnotatedDocumentResult>;',
      ].join('\n'),
      'README.md': [
        '# @molecule/api-static-site',
        '',
        'Static site builder \u2014 root package docs.',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { defineSiteHooks } from '@molecule/api-static-site'",
        'export default defineSiteHooks({',
        '  // ROOT_ONLY_SENTINEL_HOOK',
        '  beforeBuild: async () => {},',
        '})',
        '```',
      ].join('\n'),
    })

    // Remaining 5 packages from X31's exact 6-package request.
    installFixturePkg(ws, '@molecule/app-markdown-marked', {
      'package.json': JSON.stringify({
        name: '@molecule/app-markdown-marked',
        version: '1.2.0',
        type: 'module',
        types: './dist/index.d.ts',
        exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface MarkdownRenderOptions {',
        ...Array.from({ length: 18 }, (_, i) => `  optionField${i}?: string;`),
        '}',
        'export interface MarkdownHeading { id: string; text: string; depth: number; }',
        'export interface MarkdownResult { html: string; headings: MarkdownHeading[]; }',
        'export declare function renderMarkdown(source: string, options?: MarkdownRenderOptions): MarkdownResult;',
      ].join('\n'),
      'README.md': [
        '# @molecule/app-markdown-marked',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { renderMarkdown } from '@molecule/app-markdown-marked'",
        'const out = renderMarkdown("# Hello")',
        '```',
      ].join('\n'),
    })

    installFixturePkg(ws, '@molecule/app-margin-notes-html', {
      'package.json': JSON.stringify({
        name: '@molecule/app-margin-notes-html',
        version: '1.0.0',
        type: 'module',
        types: './dist/index.d.ts',
        exports: {
          '.': { types: './dist/index.d.ts', default: './dist/index.js' },
          './testing': { types: './dist/testing.d.ts', default: './dist/testing.js' },
        },
      }),
      'dist/index.d.ts': [
        'export interface MarginNotesClientOptions { desktopPlacement?: string; phoneDrawerLabel?: string; highlightActiveLine?: boolean; }',
        'export declare function createMarginNotesClient(options?: MarginNotesClientOptions): { mount: () => void };',
      ].join('\n'),
      'dist/testing.d.ts': [
        'export declare function assertMarginNotesDesktopGeometry(page: unknown): Promise<void>;',
      ].join('\n'),
    })

    installFixturePkg(ws, '@molecule/api-ai-summarization-llm', {
      'package.json': JSON.stringify({
        name: '@molecule/api-ai-summarization-llm',
        version: '1.0.0',
        type: 'module',
        types: './dist/index.d.ts',
        exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface SummarizerOptions { model?: string; maxWords?: number; }',
        'export declare function createLlmSummarizer(options?: SummarizerOptions): { summarize: (text: string) => Promise<string> };',
      ].join('\n'),
    })

    installFixturePkg(ws, '@molecule/api-text-provenance', {
      'package.json': JSON.stringify({
        name: '@molecule/api-text-provenance',
        version: '1.0.0',
        type: 'module',
        types: './dist/index.d.ts',
        exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface ProvenanceSpan { start: number; end: number; source: string; }',
        'export declare function buildProvenanceReport(spans: ProvenanceSpan[]): { spans: ProvenanceSpan[] };',
      ].join('\n'),
    })

    installFixturePkg(ws, '@molecule/api-agent-transcript-autodetect', {
      'package.json': JSON.stringify({
        name: '@molecule/api-agent-transcript-autodetect',
        version: '1.0.0',
        type: 'module',
        types: './dist/index.d.ts',
        exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface TranscriptSummary { format: string; turns: number; }',
        'export declare function detectTranscriptFormat(raw: string): TranscriptSummary;',
      ].join('\n'),
    })

    // 1. Direct contract resolution + batch rendering: even if a stale root-only registry
    //    Quick Start is passed for ./annotated, it MUST be rejected in favor of the installed
    //    subpath @example (>1,400 chars preserved whole), and continuations MUST target ./annotated.
    const rootPoisonExample = {
      code: [
        "import { defineSiteHooks } from '@molecule/api-static-site'",
        'export default defineSiteHooks({ /* ROOT_ONLY_SENTINEL_HOOK */ })',
      ].join('\n'),
      importPath: '@molecule/api-static-site',
      version: '2.1.0',
      source: 'registry' as const,
    }
    const x31Contracts = [
      resolvePackageContract(
        {
          name: '@molecule/api-static-site',
          subpath: './annotated',
          example: rootPoisonExample,
        },
        { fromDir: ws },
      ),
      resolvePackageContract({ name: '@molecule/app-markdown-marked' }, { fromDir: ws }),
      resolvePackageContract({ name: '@molecule/app-margin-notes-html' }, { fromDir: ws }),
      resolvePackageContract({ name: '@molecule/api-ai-summarization-llm' }, { fromDir: ws }),
      resolvePackageContract({ name: '@molecule/api-text-provenance' }, { fromDir: ws }),
      resolvePackageContract(
        { name: '@molecule/api-agent-transcript-autodetect' },
        { fromDir: ws },
      ),
    ]

    const annotatedContract = x31Contracts[0]!
    expect(annotatedContract.importPath).toBe('@molecule/api-static-site/annotated')
    expect(annotatedContract.example?.importPath).toBe('@molecule/api-static-site/annotated')
    expect(annotatedContract.example?.code).toContain("from '@molecule/api-static-site/annotated'")
    expect(annotatedContract.example?.code).not.toContain('ROOT_ONLY_SENTINEL_HOOK')
    expect(annotatedContract.example?.code).toContain('complete runnable marker')
    expect(annotatedContract.example?.code.length).toBeGreaterThan(1_450)
    expect(annotatedContract.example?.code).not.toContain('\u2014')

    const fullDetail = renderPackageContractsBatchDetailed(x31Contracts, {
      maxChars: DOC_BATCH_SOFT_MAX_CHARS,
    })
    expect(fullDetail.fullText).toContain("from '@molecule/api-static-site/annotated'")
    expect(fullDetail.fullText).toContain('complete runnable marker')
    expect(fullDetail.fullText).not.toContain('ROOT_ONLY_SENTINEL_HOOK')
    expect(fullDetail.fullText).not.toContain('\u2014')

    // Under a tight batch budget that forces omissions/continuations on BOTH ./annotated and
    // app-markdown-marked, the continuation for ./annotated MUST point at ./annotated, never
    // solely at @molecule/app-markdown-marked!
    const tightDetail = renderPackageContractsBatchDetailed(x31Contracts, {
      maxChars: 3_600,
    })
    const annotatedEntry = tightDetail.entries.find(
      (e) => e.importPath === '@molecule/api-static-site/annotated',
    )
    expect(annotatedEntry).toBeDefined()
    expect(annotatedEntry?.continuation).toBeDefined()
    expect(annotatedEntry?.continuation).toContain('@molecule/api-static-site/annotated')
    expect(annotatedEntry?.continuation).not.toContain('@molecule/app-markdown-marked')
    const tightContMatch = /Continue with read_package_doc\((\{[\s\S]*\})\)/.exec(
      tightDetail.trailingLines.join('\n'),
    )
    expect(tightContMatch).not.toBeNull()
    const tightContArgs = JSON.parse(
      tightContMatch![1]!.replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)(\s*:)/g, '$1"$2"$3'),
    ) as { packages?: Array<{ name: string; subpath?: string; symbols?: string[] }> }
    const annotatedCont = tightContArgs.packages?.find(
      (p) => p.name === '@molecule/api-static-site' && p.subpath === './annotated',
    )
    expect(annotatedCont).toBeDefined()
    expect(annotatedCont?.symbols?.length).toBeGreaterThan(0)
    const roundTrippedAnnotated = resolvePackageContract(
      {
        name: annotatedCont!.name,
        subpath: annotatedCont!.subpath,
        symbols: annotatedCont!.symbols,
      },
      { fromDir: ws },
    )
    expect(roundTrippedAnnotated.importPath).toBe('@molecule/api-static-site/annotated')
    expect(roundTrippedAnnotated.diagnostics.filter((d) => d.code === 'missing_symbol')).toEqual([])
    expect(tightDetail.fullText).not.toContain('ROOT_ONLY_SENTINEL_HOOK')
    expect(tightDetail.fullText).not.toContain('\u2014')

    // 2. Live stdio MCP replay of X31's exact 6-package call (both object subpath and slash form).
    if (!existsSync(DEPS_MARKER)) return
    const mcp = await connectStdioMcp()
    try {
      const res = await mcp.call('read_package_doc', {
        directory: ws,
        packages: [
          { name: '@molecule/api-static-site', subpath: './annotated' },
          { name: '@molecule/app-markdown-marked' },
          { name: '@molecule/app-margin-notes-html' },
          { name: '@molecule/api-ai-summarization-llm' },
          { name: '@molecule/api-text-provenance' },
          { name: '@molecule/api-agent-transcript-autodetect' },
        ],
      })
      expect(res.isError).not.toBe(true)
      const out = textOf(res)
      expect(out).toContain("from '@molecule/api-static-site/annotated'")
      expect(out).toContain('createAnnotatedSiteHooks')
      expect(out).toContain('prepareAnnotatedDocument')
      expect(out).toContain('complete runnable marker')
      expect(out).not.toContain('ROOT_ONLY_SENTINEL_HOOK')
      expect(out).not.toContain('\u2014')

      // Tight-budget live MCP call on the same 6-package batch must include ./annotated in
      // continuation output rather than pointing only at @molecule/app-markdown-marked.
      const tightMcpRes = await mcp.call('read_package_doc', {
        directory: ws,
        max_chars: 3_600,
        packages: [
          { name: '@molecule/api-static-site/annotated' },
          { name: '@molecule/app-markdown-marked' },
          { name: '@molecule/app-margin-notes-html' },
          { name: '@molecule/api-ai-summarization-llm' },
          { name: '@molecule/api-text-provenance' },
          { name: '@molecule/api-agent-transcript-autodetect' },
        ],
      })
      expect(tightMcpRes.isError).not.toBe(true)
      const tightOut = textOf(tightMcpRes)
      expect(tightOut).not.toContain('ROOT_ONLY_SENTINEL_HOOK')
      expect(tightOut).not.toContain('\u2014')
      expect(tightOut).toContain('@molecule/api-static-site/annotated')
      // Continuation must not point exclusively to @molecule/app-markdown-marked.
      const contIdx = tightOut.indexOf('read_package_doc')
      expect(contIdx).toBeGreaterThan(-1)
      expect(tightOut.slice(contIdx)).toContain('@molecule/api-static-site/annotated')
    } finally {
      await mcp.close()
    }
  })

  it('Wave 34 P0.3-C, P0.1 & P1.3: enforces <= 8 KB MCP UTF-8 byte ceilings (preserving IDE parity), caches and invalidates session discovery/TS resolution, advertises execution contracts, and groups check_project failures by rule', async () => {
    if (!existsSync(DEPS_MARKER)) return
    const {
      clearMcpSessionCaches,
      createStdioServer,
      formatGroupedCheckFailures,
      getMcpSessionCacheStats,
      groupCheckStepFailures,
      mcpTextWithinBudget,
      resolveMcpDocBudgets,
    } = await import('../../../mcp/src/server.js')

    // 1. P0.3-C: Unified MCP compact budget tiers (bare, targeted contract, targeted types, normal/mixed/types batch <= 8,000 UTF-8 bytes).
    const bareSingle = resolveMcpDocBudgets(
      normalizePackageDocRequests([{ name: '@acme/pkg-a' }]),
      undefined,
    )
    expect(bareSingle.totalBudget).toBe(MCP_BARE_CONTRACT_TARGET_CHARS)
    expect(bareSingle.serializedCap).toBe(MCP_BARE_CONTRACT_SERIALIZED_BYTES)

    const targetedSingle = resolveMcpDocBudgets(
      normalizePackageDocRequests([{ name: '@acme/pkg-a', symbols: ['createClient'] }]),
      undefined,
    )
    expect(targetedSingle.totalBudget).toBe(MCP_TARGETED_CONTRACT_TARGET_CHARS)
    expect(targetedSingle.serializedCap).toBe(MCP_TARGETED_CONTRACT_SERIALIZED_BYTES)

    const targetedTypes = resolveMcpDocBudgets(
      normalizePackageDocRequests([
        { name: '@acme/pkg-a', view: 'types', symbols: ['createClient'] },
      ]),
      undefined,
    )
    expect(targetedTypes.totalBudget).toBe(MCP_TARGETED_TYPES_TARGET_CHARS)
    expect(targetedTypes.serializedCap).toBe(MCP_TARGETED_TYPES_SERIALIZED_BYTES)

    const typesBatch = resolveMcpDocBudgets(
      normalizePackageDocRequests([
        { name: '@acme/pkg-a', view: 'types', symbols: ['createClient'] },
        { name: '@acme/pkg-b', view: 'types', symbols: ['runJob'] },
        { name: '@acme/pkg-c', symbols: ['formatDate'] },
      ]),
      undefined,
    )
    expect(typesBatch.totalBudget).toBeLessThanOrEqual(MCP_NORMAL_BATCH_TARGET_CHARS)
    expect(typesBatch.serializedCap).toBeLessThanOrEqual(MCP_NORMAL_BATCH_SERIALIZED_BYTES)

    // Shared allocator preserves explicit continuation / single types ceilings cleanly.
    const explicitContBatch = resolveDocBatchBudgets(
      [{ symbols: ['createClient'] }, { symbols: ['runJob'] }, { symbols: ['formatDate'] }],
      15_600,
      { explicitContinuation: true },
    )
    expect(explicitContBatch.totalBudget).toBe(15_600)

    // UTF-8 byte enforcement on multi-byte text (< 3,500 UTF-16 chars, > 5,000 UTF-8 bytes > 4,000 bytes!).
    const multiByteBody = Array.from(
      { length: 140 },
      (_, i) => `Line ${i}: 日本語テスト契約説明`,
    ).join('\n')
    expect(multiByteBody.length).toBeLessThan(3_500)
    expect(Buffer.byteLength(multiByteBody, 'utf8')).toBeGreaterThan(5_000)
    const boundedUtf8 = mcpTextWithinBudget(multiByteBody, 4_000)
    expect(Buffer.byteLength(JSON.stringify(boundedUtf8), 'utf8')).toBeLessThanOrEqual(4_000)

    // 2. P0.1: Execution contract present in scaffold_project, add_package, and check_project descriptions,
    //    zero em-dashes, compact tool list stays < 12,000 UTF-8 bytes.
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
    const [ctCompact, stCompact] = InMemoryTransport.createLinkedPair()
    const compactServer = createStdioServer({ mode: 'compact' })
    await compactServer.connect(stCompact)
    const compactClient = new Client({ name: 'wave34-desc-test', version: '0.0.0' })
    await compactClient.connect(ctCompact)
    try {
      const { tools } = (await compactClient.listTools()) as {
        tools: Array<{ name: string; description?: string }>
      }
      expect(Buffer.byteLength(JSON.stringify(tools), 'utf8')).toBeLessThan(12_000)
      const expectedContracts: Record<string, string> = {
        scaffold_project:
          'Await completion before reading generated files or installed contracts; allow 120s for creation and checks; batch independent lookups.',
        add_package:
          'Await completion before reading generated files or installed contracts; allow 120s for creation and checks; batch independent lookups.',
        check_project:
          'Await finite calls synchronously before reading generated files or installed contracts; allow 120s; batch independent lookups.',
      }
      for (const [toolName, expectedContract] of Object.entries(expectedContracts)) {
        const tool = tools.find((t) => t.name === toolName)
        expect(tool?.description, `${toolName} exists`).toBeDefined()
        expect(tool!.description).toContain(expectedContract)
        expect(tool!.description).not.toContain('\u2014')
      }
    } finally {
      await compactClient.close()
    }

    // 3. P0.1 & P0.3-C live stdio MCP: UTF-8 <= 8 KB batch cap + session cache hits AND invalidation on
    //    `.d.ts`, `package.json`, and `README.md` mutation!
    const ws = makeTempDir('wave34-cache-')
    writeFiles(ws, {
      'package.json': JSON.stringify({
        name: 'wave34-test-app',
        version: '1.0.0',
        dependencies: { '@acme/alpha-svc': '1.0.0', '@acme/beta-svc': '1.0.0' },
      }),
      'package-lock.json': JSON.stringify({ name: 'wave34-test-app', lockfileVersion: 3 }),
    })
    const alphaDir = installFixturePkg(ws, '@acme/alpha-svc', {
      'package.json': JSON.stringify({
        name: '@acme/alpha-svc',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface AlphaConfig { readonly endpoint: string; readonly retries?: number; }',
        'export declare function runAlphaV1(config: AlphaConfig): Promise<{ ok: true }>;',
      ].join('\n'),
      'README.md':
        '# @acme/alpha-svc\n\n## Quick Start\n\n```ts\nrunAlphaV1({ endpoint: "/" })\n```\n',
    })
    installFixturePkg(ws, '@acme/beta-svc', {
      'package.json': JSON.stringify({
        name: '@acme/beta-svc',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface BetaConfig { readonly queue: string; readonly timeoutMs?: number; }',
        ...Array.from(
          { length: 45 },
          (_, i) =>
            `export interface BetaExtraType${i} { readonly field_${i}: string; readonly flag_${i}?: boolean; }`,
        ),
        'export declare function runBeta(config: BetaConfig): Promise<void>;',
      ].join('\n'),
      'README.md': '# @acme/beta-svc\n\n## Quick Start\n\n```ts\nrunBeta({ queue: "main" })\n```\n',
    })

    clearMcpSessionCaches()
    const mcp = await connectStdioMcp()
    try {
      // First read populates session cache; second identical read hits session cache!
      const beforeStats = getMcpSessionCacheStats()
      const firstRes = await mcp.call('read_package_doc', {
        directory: ws,
        name: '@acme/alpha-svc',
        symbols: ['runAlphaV1'],
      })
      expect(firstRes.isError).not.toBe(true)
      expect(textOf(firstRes)).toContain('runAlphaV1')
      expect(Buffer.byteLength(JSON.stringify(firstRes), 'utf8')).toBeLessThanOrEqual(4_000)

      const secondRes = await mcp.call('read_package_doc', {
        directory: ws,
        name: '@acme/alpha-svc',
        symbols: ['runAlphaV1'],
      })
      expect(secondRes.isError).not.toBe(true)
      const afterHitStats = getMcpSessionCacheStats()
      expect(afterHitStats.contractHits).toBeGreaterThan(beforeStats.contractHits)

      // Mutating declaration file invalidates the session cache immediately (even same millisecond!).
      writeFileSync(
        join(alphaDir, 'dist', 'index.d.ts'),
        [
          'export interface AlphaConfig { readonly endpoint: string; readonly retries?: number; readonly timeoutMs?: number; }',
          'export declare function runAlphaV2(config: AlphaConfig): Promise<{ ok: true; revision: 2 }>;',
        ].join('\n'),
        'utf8',
      )
      const afterEditRes = await mcp.call('read_package_doc', {
        directory: ws,
        name: '@acme/alpha-svc',
        symbols: ['runAlphaV2'],
      })
      expect(afterEditRes.isError).not.toBe(true)
      expect(textOf(afterEditRes)).toContain('runAlphaV2')
      expect(textOf(afterEditRes)).toContain('revision: 2')

      // Mixed / types multi-package batch over stdio MCP MUST obey <= 8,000 serialized UTF-8 bytes!
      const batchTypesRes = await mcp.call('read_package_doc', {
        directory: ws,
        packages: [
          { name: '@acme/alpha-svc', view: 'types' },
          { name: '@acme/beta-svc', view: 'types' },
        ],
      })
      expect(batchTypesRes.isError).not.toBe(true)
      expect(Buffer.byteLength(JSON.stringify(batchTypesRes), 'utf8')).toBeLessThanOrEqual(8_000)
      expect(textOf(batchTypesRes)).toContain('runAlphaV2')
      expect(textOf(batchTypesRes)).toContain('runBeta')
      expect(textOf(batchTypesRes)).not.toContain('\u2014')
    } finally {
      await mcp.close()
    }

    // 4. P1.3: Concise rule-grouped check_project failure formatting with exact file:line, fix,
    //    confined 1-line source excerpt, and refusal of secret/outside-root files!
    const checkWs = makeTempDir('wave34-check-')
    writeFiles(checkWs, {
      'src/handler.ts': [
        'export function loadUser(id: string) {',
        '  const unusedToken = id.trim()',
        '  return { id, status: "ok" }',
        '}',
      ].join('\n'),
      '.env': 'SECRET_API_KEY=do_not_expose_this_secret\n',
    })
    const groups = groupCheckStepFailures(
      [
        "src/handler.ts(2,9): error TS6133: 'unusedToken' is declared but its value is never read.",
        "src/handler.ts(3,10): error TS6133: 'status' is declared but its value is never read.",
        '.env(1,1): error TS1005: Unexpected token near secret.',
        '../../etc/passwd(1,1): error TS1005: Outside root path.',
      ],
      'typecheck',
      checkWs,
    )
    const ts6133 = groups.find((g) => g.rule === 'TS6133')
    expect(ts6133?.count).toBe(2)
    expect(ts6133?.locations[0]?.file).toBe('src/handler.ts')
    expect(ts6133?.locations[0]?.line).toBe(2)
    expect(ts6133?.locations[0]?.excerpt).toContain('const unusedToken')
    // Security negative control: .env and outside-root paths MUST NEVER leak file excerpts!
    const ts1005 = groups.find((g) => g.rule === 'TS1005')
    for (const loc of ts1005?.locations ?? []) {
      expect(loc.excerpt).toBeUndefined()
    }

    const formatted = formatGroupedCheckFailures(
      [
        {
          name: 'typecheck',
          kind: 'typecheck',
          status: 'failed',
          errors: [
            "src/handler.ts(2,9): error TS6133: 'unusedToken' is declared but its value is never read.",
            "src/handler.ts(3,10): error TS6133: 'status' is declared but its value is never read.",
          ],
        },
      ],
      checkWs,
    )
    expect(formatted).toContain('Failures by rule:')
    expect(formatted).toContain('[TS6133] (x2):')
    expect(formatted).toContain('src/handler.ts:2:9 | const unusedToken = id.trim()')
    expect(formatted).not.toContain('do_not_expose_this_secret')
    expect(formatted).not.toContain('\u2014')
  })

  it('Wave 35 A1: uses transport safety ceilings when max_chars is omitted, strictly enforces explicit smaller caps, and delivers >= 95% actionable fact coverage across 6-package detailed batches', async () => {
    if (!existsSync(DEPS_MARKER)) return
    const { resolveMcpDocBudgets } = await import('../../../mcp/src/server.js')

    // 1. Omitted max_chars uses the 100,000-char / 100,000-byte transport safety ceiling.
    const detailed3 = normalizePackageDocRequests([
      { name: '@acme/inv-ledger', symbols: ['createEntry', 'listEntries'] },
      { name: '@acme/cron-jobs', symbols: ['scheduleJob', 'cancelJob'] },
      { name: '@acme/doc-pipe', symbols: ['compileDocs', 'validateManifest'] },
    ])
    const floors = [3_400, 3_600, 3_200]
    const expanded = resolveMcpDocBudgets(detailed3, undefined, { requiredFloors: floors })
    expect(expanded.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(expanded.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    // 2. Heavy 6-package batch uses transport ceiling without artificial 16K/20K down-clamping.
    const heavyDetailed = normalizePackageDocRequests(
      Array.from({ length: 6 }, (_, i) => ({
        name: `@acme/mod-${i}`,
        symbols: [`run_${i}`, `inspect_${i}`, `configure_${i}`],
      })),
    )
    const heavyDefault = resolveMcpDocBudgets(heavyDetailed, undefined, {
      requiredFloors: Array.from({ length: 6 }, () => 4_200),
    })
    expect(heavyDefault.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(heavyDefault.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    // 3. Explicit max_chars strictly limits BOTH content budget and serialized ceiling.
    const explicitSmaller = resolveMcpDocBudgets(detailed3, 6_000, { requiredFloors: floors })
    expect(explicitSmaller.totalBudget).toBe(6_000)
    expect(explicitSmaller.serializedCap).toBe(6_000)

    const explicitMid = resolveMcpDocBudgets(heavyDetailed, 11_000, {
      requiredFloors: Array.from({ length: 6 }, () => 4_200),
    })
    expect(explicitMid.totalBudget).toBe(11_000)
    expect(explicitMid.serializedCap).toBe(11_000)

    // 4. Bare batches and subpath batches also use transport safety limits when max_chars is omitted.
    const ordinaryBare = normalizePackageDocRequests([
      { name: '@acme/mod-a' },
      { name: '@acme/mod-b' },
      { name: '@acme/mod-c' },
      { name: '@acme/mod-d' },
    ])
    const ordinaryBudget = resolveMcpDocBudgets(ordinaryBare, undefined, {
      requiredFloors: [3_000, 3_000, 3_000, 3_000],
    })
    expect(ordinaryBudget.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(ordinaryBudget.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    const subpathBatch = normalizePackageDocRequests([
      { name: '@acme/site-core', subpath: './annotated' },
      { name: '@acme/ui-notes', subpath: './testing' },
      { name: '@acme/llm-sum' },
    ])
    const subpathExpanded = resolveMcpDocBudgets(subpathBatch, undefined, {
      requiredFloors: [3_800, 3_400, 2_200],
    })
    expect(subpathExpanded.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(subpathExpanded.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    // 5. Explicit continuation stays bounded by transport safety ceiling.
    const cont = resolveMcpDocBudgets(heavyDetailed, undefined, {
      requiredFloors: Array.from({ length: 6 }, () => 4_200),
      explicitContinuation: true,
    })
    expect(cont.totalBudget).toBe(DOC_BATCH_HARD_MAX_CHARS)
    expect(cont.serializedCap).toBe(DOC_SERIALIZED_BATCH_MAX_CHARS)

    // 7. Replay identical 6-package detailed requests against 8K, 12K, and 16K candidates and verify
    //    adaptive expansion reaches >= 95% actionable fact coverage at the smallest sufficient cap.
    const ws = makeTempDir('wave35-replay-')
    const domainSpecs = [
      {
        pkg: '@acme/inventory-ops',
        fnA: 'recordReceipt',
        fnB: 'reconcileStock',
        opt: 'ReceiptInput',
      },
      { pkg: '@acme/billing-ops', fnA: 'issueInvoice', fnB: 'voidInvoice', opt: 'InvoiceInput' },
      { pkg: '@acme/schedule-ops', fnA: 'enqueueWindow', fnB: 'pauseQueue', opt: 'WindowInput' },
      { pkg: '@acme/telemetry-ops', fnA: 'emitSpan', fnB: 'flushBatch', opt: 'SpanInput' },
      { pkg: '@acme/document-ops', fnA: 'renderBundle', fnB: 'verifyLinks', opt: 'BundleInput' },
      { pkg: '@acme/workflow-ops', fnA: 'advanceStage', fnB: 'rollbackStage', opt: 'StageInput' },
    ]
    for (const spec of domainSpecs) {
      installFixturePkg(ws, spec.pkg, {
        'package.json': JSON.stringify({
          name: spec.pkg,
          version: '1.0.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          `export interface ${spec.opt} {`,
          '  tenantId: string;',
          '  idempotencyKey: string;',
          '  payload: Record<string, unknown>;',
          '  strictMode?: boolean;',
          '  timeoutMs?: number;',
          ...Array.from({ length: 14 }, (_, k) => `  metaField_${k}?: string;`),
          '}',
          `export interface ${spec.opt}Result { ok: boolean; revision: number; errorCode?: string; }`,
          `export declare function ${spec.fnA}(input: ${spec.opt}): Promise<${spec.opt}Result>;`,
          `export declare function ${spec.fnB}(tenantId: string, key: string): Promise<{ ok: boolean }>;`,
        ].join('\n'),
        'README.md': [
          `# ${spec.pkg}`,
          '',
          '## Behavioral Guarantees',
          '',
          `- \`${spec.fnA}\` rejects blank \`idempotencyKey\` and fails fast when \`strictMode\` is true.`,
        ].join('\n'),
      })
    }

    const contracts = domainSpecs.map((spec) =>
      resolvePackageContract({ name: spec.pkg, symbols: [spec.fnA, spec.fnB] }, { fromDir: ws }),
    )
    const criticalFacts = domainSpecs.flatMap((spec) => [
      `function ${spec.fnA}`,
      `function ${spec.fnB}`,
      `interface ${spec.opt}`,
      'idempotencyKey: string',
    ])
    const measureCoverage = (budget: number): number => {
      const rendered = renderPackageContractsBatchDetailed(contracts, { maxChars: budget }).fullText
      expect((rendered.match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)
      expect(rendered).not.toContain('\u2014')
      const covered = criticalFacts.filter((fact) => rendered.includes(fact)).length
      return covered / criticalFacts.length
    }
    const cov8k = measureCoverage(8_000)
    const cov12k = measureCoverage(12_000)
    const cov16k = measureCoverage(16_000)
    expect(cov12k).toBeGreaterThanOrEqual(cov8k)
    expect(cov16k).toBeGreaterThanOrEqual(cov12k)
    expect(cov16k).toBeGreaterThanOrEqual(0.95)

    // Adaptive MCP budget chooses the smallest budget matching required floors (between 7.2K and 16K).
    const replayFloors = contracts.map((c) => estimateContractRequiredFloor(c))
    const adaptiveBudget = resolveMcpDocBudgets(
      normalizePackageDocRequests(
        domainSpecs.map((s) => ({ name: s.pkg, symbols: [s.fnA, s.fnB] })),
      ),
      undefined,
      { requiredFloors: replayFloors },
    )
    expect(adaptiveBudget.totalBudget).toBeLessThanOrEqual(MCP_DETAILED_BATCH_EXPANDED_TARGET_CHARS)
    expect(adaptiveBudget.serializedCap).toBeLessThanOrEqual(
      MCP_DETAILED_BATCH_EXPANDED_SERIALIZED_BYTES,
    )
    expect(measureCoverage(adaptiveBudget.totalBudget)).toBeGreaterThanOrEqual(0.95)
  })
})
