// @vitest-environment node
/**
 * Zero-examples compatibility & discovery parity across `example-search.ts`, `examples.ts`,
 * `mcp/src/example-discovery.ts`, `search_packages`, `scaffold_project` (including optional
 * `intent`), `instructions.ts`, and `agent-init-section.md.tpl`.
 *
 * Verifies:
 * - `AUTO_RECOMMENDABLE_EXAMPLE_SLUGS` is empty and synced across shared, search, and MCP layers,
 * - `loadExampleSlices()` and `findMatchedExampleSlice()` never scan disk or auto-recommend slices,
 * - `formatBatchSearchResults` strips any attached `exampleSlice`,
 * - `compactScaffoldResult` never attaches retired example slices,
 * - hidden templates (`static-site-thin`) remain hidden,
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
  AUTO_RECOMMENDABLE_EXAMPLE_SLUGS as MCP_AUTO_RECOMMENDABLE_EXAMPLE_SLUGS,
  findMatchedExampleSlice,
  type McpExampleSlice,
} from '../../../mcp/src/example-discovery.js'
import { serverInstructions } from '../../../mcp/src/instructions.js'
import {
  compactScaffoldResult,
  SCAFFOLD_STATIC_NODE_TARGET_CHARS,
} from '../../../mcp/src/scaffold-args.js'
import {
  AUTO_RECOMMENDABLE_EXAMPLE_SLUGS,
  isAutoRecommendableExample,
  pickBestExampleMatch,
  rankAutoRecommendableExamples,
  rankExamplesForContext,
} from '../example-search.js'
import { exampleSliceDir, exampleSliceFiles, loadExampleSlices } from '../examples.js'
import { clearPackageContractCache } from '../package-contract-resolver.js'
import {
  AUTO_RECOMMENDABLE_EXAMPLE_SLUGS as SEARCH_AUTO_RECOMMENDABLE_EXAMPLE_SLUGS,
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

describe('Zero-examples compatibility & discovery parity', () => {
  const registry = JSON.parse(readFileSync(REGISTRY_PATH, 'utf8')) as Registry

  it('performs no filesystem scans and returns empty results from example loaders', () => {
    expect(loadExampleSlices(TEMPLATES_DIR)).toEqual([])
    expect(loadExampleSlices('/nonexistent/templates')).toEqual([])
    expect(exampleSliceDir(TEMPLATES_DIR, 'auth/oauth-google-login')).toBeNull()
    expect(exampleSliceFiles(TEMPLATES_DIR)).toEqual([])
  })

  it('keeps AUTO_RECOMMENDABLE_EXAMPLE_SLUGS empty and in sync across example-search, mcp/example-discovery, and package-search', () => {
    expect(AUTO_RECOMMENDABLE_EXAMPLE_SLUGS.size).toBe(0)
    expect(MCP_AUTO_RECOMMENDABLE_EXAMPLE_SLUGS.size).toBe(0)
    expect(SEARCH_AUTO_RECOMMENDABLE_EXAMPLE_SLUGS.size).toBe(0)

    const syntheticSlices: McpExampleSlice[] = [
      {
        category: 'integrations',
        feature: 'calendar-sync',
        path: '.agents/skills/examples/integrations/calendar-sync',
        name: 'Calendar Sync',
        intent: 'Connect Google Calendar and book free slots',
        keywords: ['calendar', 'oauth'],
        planPhrases: ['connect google calendar'],
        packages: ['@molecule/api-calendar', '@molecule/api-oauth-client'],
        compositeImports: [],
      },
      {
        category: 'messaging',
        feature: 'collaborative-document-yjs',
        path: '.agents/skills/examples/messaging/collaborative-document-yjs',
        name: 'Collaborative Document Yjs',
        intent: 'Collaborative document editing with Yjs CRDT presence',
        keywords: ['yjs', 'crdt'],
        planPhrases: ['collaborative document editing'],
        packages: ['@molecule/api-realtime-ws', '@molecule/api-realtime-yjs'],
        compositeImports: [],
      },
    ]

    for (const slug of [
      'content/markdown-blog',
      'content/static-annotated-docs',
      'commerce/stripe-checkout',
      'auth/oauth-google-login',
      'integrations/ai-workflow-automation',
      'integrations/calendar-sync',
      'messaging/collaborative-document-yjs',
      'messaging/video-rooms-call',
    ]) {
      expect(isAutoRecommendableExample(slug), slug).toBe(false)
    }

    expect(
      pickBestExampleMatch(syntheticSlices, {
        intent: 'connect google calendar and book free slots',
        packages: ['@molecule/api-calendar', '@molecule/api-oauth-client'],
      }),
    ).toBeUndefined()
    expect(
      findMatchedExampleSlice({
        intent: 'connect google calendar and book free slots',
        packages: ['@molecule/api-calendar', '@molecule/api-oauth-client'],
        registryFile: REGISTRY_PATH,
        catalog: registry.packages,
        slices: syntheticSlices,
      }),
    ).toBeUndefined()
    expect(rankAutoRecommendableExamples(syntheticSlices, 'yjs crdt')).toEqual([])

    // formatBatchSearchResults strips ANY attached exampleSlice in zero-examples mode.
    const formatted = JSON.parse(
      formatBatchSearchResults(
        new Map([
          [
            'blog',
            [
              {
                name: '@molecule/api-resource-article',
                stack: 'api' as const,
                category: 'resources',
                label: 'Article',
                description: 'Articles resource',
                exampleSlice: {
                  slice: 'content/markdown-blog',
                  call: 'find_example({ slice: "content/markdown-blog" })',
                },
              },
            ],
          ],
          [
            'calendar',
            [
              {
                name: '@molecule/api-calendar',
                stack: 'api' as const,
                category: 'calendar',
                label: 'Calendar',
                description: 'Calendar integration',
                exampleSlice: {
                  slice: 'integrations/calendar-sync',
                  call: 'find_example({ slice: "integrations/calendar-sync" })',
                },
              },
            ],
          ],
        ]),
      ),
    ) as Record<string, Array<{ exampleSlice?: { slice: string } }>>
    expect(formatted.blog?.[0]?.exampleSlice).toBeUndefined()
    expect(formatted.calendar?.[0]?.exampleSlice).toBeUndefined()
  })

  it('stays silent on synthetic ties and excludes hidden packages in pure rankers', () => {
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
    expect(
      pickBestExampleMatch(tiedSlices, {
        intent: 'synchronize ledger data',
        isEligibleExample: () => true,
      }),
    ).toBeUndefined()
    expect(
      rankExamplesForContext(tiedSlices, {
        intent: 'synchronize ledger data',
        isAllowedPackage: (pkg) =>
          pkg !== '@molecule/api-sync-alpha' && pkg !== '@molecule/api-sync-beta',
        isEligibleExample: () => true,
      }),
    ).toEqual([])
  })

  it('never attaches retired example slices in compactScaffoldResult within ceilings', () => {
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
    expect((JSON.parse(staticCompact) as { example?: unknown }).example).toBeUndefined()

    const collabDir = makeTempDir('collab-intent')
    mkdirSync(join(collabDir, 'api', 'src'), { recursive: true })
    mkdirSync(join(collabDir, 'app', 'src'), { recursive: true })
    writeFileSync(join(collabDir, 'package.json'), JSON.stringify({ name: 'collab-docs' }))
    const collabCompact = compactScaffoldResult(
      JSON.stringify({
        ok: true,
        project: 'collab-docs',
        path: collabDir,
        type: 'full-stack',
        framework: 'react',
        packages: ['@molecule/api-realtime-ws', '@molecule/api-realtime-yjs'],
      }),
      REGISTRY_PATH,
      undefined,
      { intent: 'collaborative document editing with yjs crdt presence' },
    )
    expect(collabCompact).not.toContain('\u2014')
    expect((JSON.parse(collabCompact) as { example?: unknown }).example).toBeUndefined()
  })

  it('strips em-dashes in search results, Quick Start comments, instructions, conventions, and mlcl examples output', () => {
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

    for (const mode of ['compact', 'all'] as const) {
      const instr = serverInstructions('local', mode)
      expect(instr).not.toContain('find_example')
      expect(instr).toContain('intent')
      expect(instr).not.toContain('\u2014')
    }
    const agentInitTpl = readFileSync(
      join(TEMPLATES_DIR, 'shared', 'agent-init-section.md.tpl'),
      'utf8',
    )
    const conventionsMd = readFileSync(join(MCP_DIR, 'assets', 'conventions.md'), 'utf8')
    expect(agentInitTpl).not.toContain('find_example')
    expect(agentInitTpl).not.toContain('\u2014')
    expect(conventionsMd).toBe(agentInitTpl)

    const examplesCmdSrc = readFileSync(join(MLCL_ROOT, 'src', 'commands', 'examples.ts'), 'utf8')
    expect(examplesCmdSrc).not.toContain('\u2014')
  })

  it('live stdio MCP exposes scaffold_project.intent, attaches ZERO exampleSlice entries in search_packages, and keeps hidden templates hidden', async () => {
    if (!existsSync(DEPS_MARKER)) return
    const mcp = await connectStdioMcp()
    try {
      const { tools } = await mcp.listTools()
      const scaffoldTool = tools.find((t) => t.name === 'scaffold_project')
      expect(scaffoldTool?.inputSchema?.properties).toHaveProperty('intent')

      const templatesRes = await mcp.call('list_templates', {})
      const templatesText = (templatesRes.content ?? []).map((b) => b.text ?? '').join('\n')
      expect(templatesText).not.toContain('static-site-thin')
      expect(templatesText).not.toContain('\u2014')

      const annotatedRes = await mcp.call('search_packages', {
        queries: ['static site annotated documents', 'margin notes html', 'markdown blog articles'],
      })
      expect(annotatedRes.isError).not.toBe(true)
      const annotatedText = (annotatedRes.content ?? []).map((b) => b.text ?? '').join('\n')
      expect(annotatedText).not.toContain('\u2014')
      const annotatedParsed = JSON.parse(annotatedText) as Record<
        string,
        Array<{ name?: string; exampleSlice?: { slice: string; import?: string; call: string } }>
      >
      expect(
        Object.values(annotatedParsed)
          .flat()
          .filter((h) => h.exampleSlice !== undefined),
      ).toHaveLength(0)

      const collabRes = await mcp.call('search_packages', {
        query: 'collaborative document yjs crdt presence',
      })
      expect(collabRes.isError).not.toBe(true)
      const collabText = (collabRes.content ?? []).map((b) => b.text ?? '').join('\n')
      expect(collabText).not.toContain('\u2014')
      const collabHits = JSON.parse(collabText) as Array<{
        name?: string
        exampleSlice?: { slice: string; import?: string; call: string }
      }>
      expect(collabHits.filter((h) => h.exampleSlice !== undefined)).toHaveLength(0)
    } finally {
      await mcp.close()
    }
  }, 90_000)
})
