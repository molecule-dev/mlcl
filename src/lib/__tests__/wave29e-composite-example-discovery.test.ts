// @vitest-environment node
/**
 * Wave 29e P0 #2 regression suite: general composite & example discovery parity across
 * `example-search.ts`, `examples.ts`, `mcp/src/example-discovery.ts`, `search_packages`,
 * `scaffold_project` (including optional `intent`), `instructions.ts`, and `agent-init-section.md.tpl`.
 *
 * Covers:
 * - annotated documents (`content/static-annotated-docs`),
 * - unrelated billing (`commerce/stripe-checkout`) and search (`search/full-text-search`) compositions,
 * - plain static sites (must NOT spuriously attach specialized slices),
 * - ambiguous requests and exact score ties (must stay silent),
 * - missing subpaths (must NEVER surface a non-existent subpath),
 * - hidden templates (`static-site-thin`) and `selection: 'scaffold-only'` packages staying hidden,
 * - zero em-dashes in search results, Quick Start comments, instructions, conventions, and CLI output.
 *
 * @module
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import {
  findMatchedExampleSlice,
  type McpExampleSlice,
} from '../../../mcp/src/example-discovery.js'
import { serverInstructions } from '../../../mcp/src/instructions.js'
import {
  compactScaffoldResult,
  SCAFFOLD_STATIC_NODE_TARGET_CHARS,
} from '../../../mcp/src/scaffold-args.js'
import { pickBestExampleMatch, rankExamplesForContext } from '../example-search.js'
import { loadExampleSlices } from '../examples.js'
import { clearPackageContractCache } from '../package-contract-resolver.js'
import {
  formatBatchSearchResults,
  searchPackages,
  stripCodeCommentEmDashes,
} from '../package-search.js'
import type { Registry } from '../schema.js'

const MLCL_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const MCP_DIR = join(MLCL_ROOT, 'mcp')
const REGISTRY_PATH = join(MLCL_ROOT, 'registry.json')
const TEMPLATES_DIR = join(MLCL_ROOT, 'templates')
const SDK_ESM = join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm')
const DEPS_MARKER = join(MCP_DIR, 'node_modules', 'execa', 'package.json')

const tempDirs: string[] = []
function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), `wave29e-disc-${prefix}-`))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  clearPackageContractCache()
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

async function connectStdioMcp(): Promise<{
  listTools: () => Promise<{
    tools: Array<{
      name: string
      description?: string
      inputSchema?: { properties?: Record<string, unknown> }
    }>
  }>
  call: (
    name: string,
    args: Record<string, unknown>,
  ) => Promise<{ isError?: boolean; content?: Array<{ type: string; text?: string }> }>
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
  const client = new Client({ name: 'wave29e-discovery-client', version: '0.0.0' })
  await client.connect(clientTransport)
  return {
    listTools: () =>
      client.listTools() as Promise<{
        tools: Array<{
          name: string
          description?: string
          inputSchema?: { properties?: Record<string, unknown> }
        }>
      }>,
    call: (name, args) =>
      client.callTool({ name, arguments: args }) as Promise<{
        isError?: boolean
        content?: Array<{ type: string; text?: string }>
      }>,
    close: async () => {
      await client.close()
    },
  }
}

describe('Wave 29e P0 #2: General composite & example discovery parity', () => {
  const registry = JSON.parse(readFileSync(REGISTRY_PATH, 'utf8')) as Registry
  const slices = loadExampleSlices(TEMPLATES_DIR)

  it('extracts real @molecule/* packages and composite subpath imports across all example categories', () => {
    expect(slices.length).toBeGreaterThan(20)

    const annotated = slices.find(
      (s) => `${s.category}/${s.feature}` === 'content/static-annotated-docs',
    )
    expect(annotated).toBeDefined()
    expect(annotated?.compositeImports).toContain('@molecule/api-static-site/annotated')
    expect(annotated?.packages).toContain('@molecule/app-margin-notes-html')

    const billing = slices.find((s) => `${s.category}/${s.feature}` === 'commerce/stripe-checkout')
    expect(billing).toBeDefined()
    expect(billing?.packages).toContain('@molecule/api-payments-stripe')

    const fullText = slices.find((s) => `${s.category}/${s.feature}` === 'search/full-text-search')
    expect(fullText).toBeDefined()
    expect(fullText?.packages).toContain('@molecule/api-search-meilisearch')
    expect(fullText?.packages).toContain('@molecule/app-search-autocomplete-react')
  })

  it('matches annotated docs, unrelated billing, and unrelated search compositions via intent and/or selected packages', () => {
    // 1. Annotated documents (both intent and package-driven).
    const annotatedViaIntent = pickBestExampleMatch(slices, {
      intent: 'static site with annotated documents and margin notes',
      packages: ['@molecule/api-static-site', '@molecule/app-margin-notes-html'],
    })
    expect(annotatedViaIntent).toEqual({
      slice: 'content/static-annotated-docs',
      import: '@molecule/api-static-site/annotated',
      call: 'find_example({ slice: "content/static-annotated-docs" })',
    })

    const annotatedViaMcp = findMatchedExampleSlice({
      intent: 'annotated documents with margin notes and provenance',
      packages: ['@molecule/api-static-site', '@molecule/app-margin-notes-html'],
      registryFile: REGISTRY_PATH,
      catalog: registry.packages,
    })
    expect(annotatedViaMcp).toEqual(annotatedViaIntent)

    // 2. Unrelated billing composition (general across all categories, zero hardcoding).
    const billingViaIntent = pickBestExampleMatch(slices, {
      intent: 'stripe checkout subscription billing',
      packages: ['@molecule/api-payments-stripe'],
    })
    expect(billingViaIntent).toEqual({
      slice: 'commerce/stripe-checkout',
      import: '@molecule/api-payments-stripe',
      call: 'find_example({ slice: "commerce/stripe-checkout" })',
    })
    expect(
      findMatchedExampleSlice({
        intent: 'stripe checkout billing',
        packages: ['@molecule/api-payments-stripe'],
        registryFile: REGISTRY_PATH,
        catalog: registry.packages,
      }),
    ).toEqual(billingViaIntent)

    // 3. Unrelated search composition.
    const searchViaPackages = pickBestExampleMatch(slices, {
      intent: 'full-text search with autocomplete',
      packages: ['@molecule/api-search-meilisearch', '@molecule/app-search-autocomplete-react'],
    })
    expect(searchViaPackages?.slice).toBe('search/full-text-search')
    expect(searchViaPackages?.call).toBe('find_example({ slice: "search/full-text-search" })')
    expect([
      '@molecule/api-search-meilisearch',
      '@molecule/app-search-autocomplete-react',
    ]).toContain(searchViaPackages?.import)

    const searchViaMcp = findMatchedExampleSlice({
      intent: 'full-text search autocomplete',
      packages: ['@molecule/api-search-meilisearch', '@molecule/app-search-autocomplete-react'],
      registryFile: REGISTRY_PATH,
      catalog: registry.packages,
    })
    expect(searchViaMcp).toEqual(searchViaPackages)
  })

  it('stays silent on plain static sites and ambiguous requests or exact ties', () => {
    // Plain static site: generic base packages only, no specialized feature signal.
    expect(
      pickBestExampleMatch(slices, {
        packages: ['@molecule/api-static-site', '@molecule/api-content-markdown'],
      }),
    ).toBeUndefined()
    expect(
      pickBestExampleMatch(slices, {
        intent: 'plain static site',
        packages: ['@molecule/api-static-site', '@molecule/api-content-markdown'],
      }),
    ).toBeUndefined()
    expect(
      findMatchedExampleSlice({
        intent: 'plain static website',
        packages: ['@molecule/api-static-site', '@molecule/api-content-markdown'],
        registryFile: REGISTRY_PATH,
        catalog: registry.packages,
      }),
    ).toBeUndefined()

    // Ambiguous / generic framing queries.
    for (const vague of ['build a web app', 'add features', 'full stack react api']) {
      expect(pickBestExampleMatch(slices, { intent: vague })).toBeUndefined()
      expect(
        findMatchedExampleSlice({
          intent: vague,
          registryFile: REGISTRY_PATH,
          catalog: registry.packages,
        }),
      ).toBeUndefined()
    }

    // Synthetic exact tie between two distinct slices must stay silent (not guess arbitrarily).
    const tiedSlices: McpExampleSlice[] = [
      {
        category: 'ops',
        feature: 'alpha-sync',
        path: 'ops/alpha-sync/README.md',
        name: 'Alpha Sync',
        intent: 'Synchronize ledger data across regions',
        keywords: ['ledger sync'],
        planPhrases: ['synchronize ledger data'],
        packages: ['@molecule/api-sync-alpha'],
        compositeImports: [],
      },
      {
        category: 'ops',
        feature: 'beta-sync',
        path: 'ops/beta-sync/README.md',
        name: 'Beta Sync',
        intent: 'Synchronize ledger data across regions',
        keywords: ['ledger sync'],
        planPhrases: ['synchronize ledger data'],
        packages: ['@molecule/api-sync-beta'],
        compositeImports: [],
      },
    ]
    expect(pickBestExampleMatch(tiedSlices, { intent: 'synchronize ledger data' })).toBeUndefined()
    expect(
      findMatchedExampleSlice({ intent: 'synchronize ledger data', slices: tiedSlices }),
    ).toBeUndefined()
  })

  it('never surfaces missing subpaths or hidden/unoffered packages', () => {
    const ws = makeTempDir('missing-subpath')
    const pkgDir = join(ws, 'node_modules', '@molecule', 'api-static-site')
    mkdirSync(join(pkgDir, 'dist'), { recursive: true })
    writeFileSync(
      join(pkgDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-static-site',
        version: '2.1.0',
        type: 'module',
        types: './dist/index.d.ts',
        exports: {
          '.': { types: './dist/index.d.ts', default: './dist/index.js' },
          './annotated': { types: './dist/annotated.d.ts', default: './dist/annotated.js' },
        },
      }),
    )
    writeFileSync(
      join(pkgDir, 'dist', 'index.d.ts'),
      'export declare function defineSiteHooks(): void;\n',
    )
    writeFileSync(
      join(pkgDir, 'dist', 'annotated.d.ts'),
      'export declare function prepareAnnotatedDocument(): void;\n',
    )

    const syntheticMissingSubpath: McpExampleSlice[] = [
      {
        category: 'content',
        feature: 'ghost-subpath',
        path: 'content/ghost-subpath/README.md',
        name: 'Ghost Subpath',
        intent: 'Demonstrate a non-existent subpath',
        keywords: ['ghost subpath'],
        planPhrases: ['ghost subpath'],
        packages: ['@molecule/api-static-site'],
        compositeImports: ['@molecule/api-static-site/nonexistent'],
      },
    ]

    // Package-only lookup using a missing subpath must NOT match!
    expect(
      findMatchedExampleSlice({
        packages: ['@molecule/api-static-site/nonexistent'],
        projectDir: ws,
        slices: syntheticMissingSubpath,
      }),
    ).toBeUndefined()

    // Even when intent matches, the missing subpath must NEVER be surfaced as `import`.
    const intentMatch = findMatchedExampleSlice({
      intent: 'ghost subpath',
      projectDir: ws,
      slices: syntheticMissingSubpath,
    })
    expect(intentMatch?.slice).toBe('content/ghost-subpath')
    expect(intentMatch?.import).not.toBe('@molecule/api-static-site/nonexistent')

    // Hidden / scaffold-only packages are excluded from example discovery.
    const hiddenPkgSlice: McpExampleSlice[] = [
      {
        category: 'internal',
        feature: 'scaffold-only-feature',
        path: 'internal/scaffold-only-feature/README.md',
        name: 'Scaffold Only Feature',
        intent: 'Internal scaffold-only helper',
        keywords: ['internal scaffold helper'],
        planPhrases: ['internal scaffold helper'],
        packages: ['@molecule/api-hidden-internal'],
        compositeImports: ['@molecule/api-hidden-internal/secret'],
      },
    ]
    expect(
      findMatchedExampleSlice({
        intent: 'internal scaffold helper',
        packages: ['@molecule/api-hidden-internal'],
        slices: hiddenPkgSlice,
        catalog: {
          '@molecule/api-hidden-internal': { stack: 'api', selection: 'scaffold-only' },
        },
      }),
    ).toBeUndefined()
    expect(
      rankExamplesForContext(hiddenPkgSlice, {
        intent: 'internal scaffold helper',
        isAllowedPackage: (pkg) => pkg !== '@molecule/api-hidden-internal',
      }),
    ).toEqual([])
  })

  it('surfaces matched example in compactScaffoldResult when intent is provided, while staying within ceilings and keeping hidden templates hidden', () => {
    const staticDir = makeTempDir('static-intent')
    mkdirSync(join(staticDir, 'src'), { recursive: true })
    writeFileSync(join(staticDir, 'package.json'), JSON.stringify({ name: 'field-notes' }))
    writeFileSync(join(staticDir, 'src', 'site-hooks.ts'), 'export default {}\n')

    const staticCompact = compactScaffoldResult(
      JSON.stringify({
        ok: true,
        project: 'field-notes',
        path: staticDir,
        type: 'static',
        framework: 'none',
        packages: ['@molecule/api-static-site', '@molecule/app-margin-notes-html'],
      }),
      REGISTRY_PATH,
      undefined,
      { intent: 'static site with annotated documents and margin notes' },
    )
    expect(staticCompact.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
    expect(staticCompact).not.toContain('\u2014')
    const staticParsed = JSON.parse(staticCompact) as {
      example?: { slice: string; import?: string; call: string }
    }
    expect(staticParsed.example).toEqual({
      slice: 'content/static-annotated-docs',
      import: '@molecule/api-static-site/annotated',
      call: 'find_example({ slice: "content/static-annotated-docs" })',
    })

    // Plain static site without specialized intent must NOT attach `example`.
    const plainCompact = compactScaffoldResult(
      JSON.stringify({
        ok: true,
        project: 'plain-docs',
        path: staticDir,
        type: 'static',
        framework: 'none',
        packages: ['@molecule/api-static-site', '@molecule/api-content-markdown'],
      }),
      REGISTRY_PATH,
      undefined,
      { intent: 'plain static site' },
    )
    expect(plainCompact.length).toBeLessThanOrEqual(SCAFFOLD_STATIC_NODE_TARGET_CHARS)
    expect(plainCompact).not.toContain('\u2014')
    const plainParsed = JSON.parse(plainCompact) as { example?: unknown }
    expect(plainParsed.example).toBeUndefined()
  })

  it('strips em-dashes in search results, Quick Start comments, instructions, conventions, and mlcl examples output', () => {
    // Search hit Quick Start comments strip em-dashes while preserving string literals.
    const cleaned = stripCodeCommentEmDashes(
      '// Setup stripe \u2014 billing mode\nconst label = "Pro \u2014 Monthly"',
    )
    expect(cleaned).not.toContain('Setup stripe \u2014')
    expect(cleaned).toContain('"Pro \u2014 Monthly"')

    const syntheticRegistry = {
      packages: {
        '@molecule/api-billing-demo': {
          name: '@molecule/api-billing-demo',
          stack: 'api',
          category: 'payments',
          label: 'Billing \u2014 Stripe',
          description: 'Checkout flows \u2014 subscriptions and webhooks',
          keywords: ['billing', 'stripe'],
          quickStart: [
            "import { createBilling } from '@molecule/api-billing-demo'",
            '// Configure webhooks \u2014 verifies signatures',
            'createBilling({ title: "Plan \u2014 Pro" })',
          ].join('\n'),
        },
      },
    }
    const hits = searchPackages(Object.values(syntheticRegistry.packages), 'stripe billing')
    expect(hits).toHaveLength(1)
    expect(hits[0]?.label).not.toContain('\u2014')
    expect(hits[0]?.description).not.toContain('\u2014')
    expect(hits[0]?.quickStart).not.toContain('Configure webhooks \u2014')
    expect(hits[0]?.quickStart).toContain('"Plan \u2014 Pro"')

    const batchJson = formatBatchSearchResults(new Map([['stripe billing', hits]]))
    expect(batchJson).not.toContain('Configure webhooks \u2014')
    expect(JSON.parse(batchJson)['stripe billing']?.[0]?.quickStart).toContain('"Plan \u2014 Pro"')

    // Instructions and templates surface find_example cleanly with zero em-dashes.
    for (const mode of ['compact', 'all'] as const) {
      const instr = serverInstructions('local', mode)
      expect(instr).toContain('find_example')
      expect(instr).toContain('intent')
      expect(instr).not.toContain('\u2014')
    }
    const agentInitTpl = readFileSync(
      join(TEMPLATES_DIR, 'shared', 'agent-init-section.md.tpl'),
      'utf8',
    )
    const conventionsMd = readFileSync(join(MCP_DIR, 'assets', 'conventions.md'), 'utf8')
    expect(agentInitTpl).toContain('find_example')
    expect(agentInitTpl).not.toContain('\u2014')
    expect(conventionsMd).toBe(agentInitTpl)

    // CLI examples command source emits zero em-dashes in formatted output.
    const examplesCmdSrc = readFileSync(join(MLCL_ROOT, 'src', 'commands', 'examples.ts'), 'utf8')
    expect(examplesCmdSrc).not.toContain('\u2014')
  })

  it('live stdio MCP exposes scaffold_project.intent, attaches at most ONE exampleSlice in search_packages, and keeps hidden templates hidden', async () => {
    if (!existsSync(DEPS_MARKER)) return
    const mcp = await connectStdioMcp()
    try {
      const { tools } = await mcp.listTools()
      const scaffoldTool = tools.find((t) => t.name === 'scaffold_project')
      expect(scaffoldTool?.inputSchema?.properties).toHaveProperty('intent')

      // Hidden template `static-site-thin` stays hidden in list_templates.
      const templatesRes = await mcp.call('list_templates', {})
      const templatesText = (templatesRes.content ?? []).map((b) => b.text ?? '').join('\n')
      expect(templatesText).not.toContain('static-site-thin')
      expect(templatesText).not.toContain('\u2014')

      // Batch search_packages for annotated documents attaches ONE exampleSlice.
      const annotatedRes = await mcp.call('search_packages', {
        queries: ['static site annotated documents', 'margin notes html'],
      })
      expect(annotatedRes.isError).not.toBe(true)
      const annotatedText = (annotatedRes.content ?? []).map((b) => b.text ?? '').join('\n')
      expect(annotatedText).not.toContain('\u2014')
      const annotatedParsed = JSON.parse(annotatedText) as Record<
        string,
        Array<{ name?: string; exampleSlice?: { slice: string; import?: string; call: string } }>
      >
      const attachedAnnotated = Object.values(annotatedParsed)
        .flat()
        .filter((h) => h.exampleSlice !== undefined)
      expect(attachedAnnotated).toHaveLength(1)
      expect(attachedAnnotated[0]?.exampleSlice).toEqual({
        slice: 'content/static-annotated-docs',
        import: '@molecule/api-static-site/annotated',
        call: 'find_example({ slice: "content/static-annotated-docs" })',
      })

      // Single search_packages for unrelated billing attaches commerce/stripe-checkout.
      const billingRes = await mcp.call('search_packages', {
        query: 'stripe checkout billing',
      })
      expect(billingRes.isError).not.toBe(true)
      const billingText = (billingRes.content ?? []).map((b) => b.text ?? '').join('\n')
      expect(billingText).not.toContain('\u2014')
      const billingHits = JSON.parse(billingText) as Array<{
        name?: string
        exampleSlice?: { slice: string; import?: string; call: string }
      }>
      const attachedBilling = billingHits.filter((h) => h.exampleSlice !== undefined)
      expect(attachedBilling).toHaveLength(1)
      expect(attachedBilling[0]?.exampleSlice?.slice).toBe('commerce/stripe-checkout')
      expect(attachedBilling[0]?.exampleSlice?.call).toBe(
        'find_example({ slice: "commerce/stripe-checkout" })',
      )

      // Plain static site search must NOT falsely attach content/static-annotated-docs.
      const plainRes = await mcp.call('search_packages', { query: 'plain static site' })
      expect(plainRes.isError).not.toBe(true)
      const plainText = (plainRes.content ?? []).map((b) => b.text ?? '').join('\n')
      expect(plainText).not.toContain('static-annotated-docs')
      expect(plainText).not.toContain('static-site-thin')
      expect(plainText).not.toContain('\u2014')
    } finally {
      await mcp.close()
    }
  })
})
