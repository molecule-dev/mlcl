// @vitest-environment node
/**
 * The tools a coding agent calls first are loaded into Claude Code's prompt up front
 * (`_meta["anthropic/alwaysLoad"]`), on both servers, and the rest stay deferred behind its
 * ToolSearch. In the 2026-11-23 find eval Claude Code spent a ToolSearch turn before its first
 * `search_packages` call.
 *
 * @module
 */

import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

/** The `molecule-mcp` package; its own node_modules holds the MCP SDK. */
const MCP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'mcp')
const SDK_ESM = join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm')
const DEPS_MARKER = join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'sdk', 'package.json')

vi.mock('../../../mcp/src/services.js', () => ({
  ServiceCallError: class ServiceCallError extends Error {},
  callHostedService: async () => {
    throw new Error('no hosted service in this test')
  },
  createApiKeyIntoEnv: async () => ({}),
  listProjects: async () => [],
}))

interface ListedTool {
  name: string
  _meta?: Record<string, unknown>
}

let stdioTools: ListedTool[] = []
let remoteTools: ListedTool[] = []
const closers: Array<() => Promise<void>> = []

beforeAll(async () => {
  if (!existsSync(DEPS_MARKER)) return
  process.env.DO_NOT_TRACK = '1'
  const { moleculeServer } = await import('../../../mcp/src/server.js')
  const { buildRemoteServer } = await import('../../../mcp/src/remote.js')
  const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
  const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
  const list = async (server: {
    connect: (transport: unknown) => Promise<void>
  }): Promise<ListedTool[]> => {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    await server.connect(serverTransport)
    const client = new Client({ name: 'tool-loading-test', version: '0.0.0' })
    await client.connect(clientTransport)
    closers.push(() => client.close())
    return ((await client.listTools()) as { tools: ListedTool[] }).tools
  }
  stdioTools = await list(moleculeServer)
  remoteTools = await list(buildRemoteServer())
})

afterAll(async () => {
  for (const close of closers) await close()
  delete process.env.DO_NOT_TRACK
})

/** Skip out loud in the one environment this suite cannot run in. */
function skipped(ctx: { skip: () => void }): boolean {
  if (existsSync(DEPS_MARKER)) return false
  console.warn(
    '[mcp-tool-loading] mcp/node_modules is not installed: SKIPPING (cd mcp && npm install).',
  )
  ctx.skip()
  return true
}

const upFront = (tools: ListedTool[]): string[] =>
  tools
    .filter((tool) => tool._meta?.['anthropic/alwaysLoad'] === true)
    .map((tool) => tool.name)
    .sort()

describe('the tools Claude Code loads before the first turn', () => {
  it('are the first-step tools on the stdio server, and only those', async (ctx) => {
    if (skipped(ctx)) return
    const { UP_FRONT_TOOLS } = await import('../../../mcp/src/tool-loading.js')
    expect(upFront(stdioTools)).toEqual(
      [
        'add_package',
        'check_project',
        'list_templates',
        'read_package_doc',
        'scaffold_project',
        'search_packages',
      ].sort(),
    )
    expect(upFront(stdioTools)).toEqual([...UP_FRONT_TOOLS].sort())
    // Everything else stays deferred: dozens of platform tools would otherwise fill every prompt.
    expect(stdioTools.length).toBeGreaterThan(UP_FRONT_TOOLS.length * 5)
  })

  it('are every first-step tool the hosted server has', async (ctx) => {
    if (skipped(ctx)) return
    const { UP_FRONT_TOOLS } = await import('../../../mcp/src/tool-loading.js')
    const hosted = remoteTools.map((tool) => tool.name)
    expect(upFront(remoteTools)).toEqual(
      UP_FRONT_TOOLS.filter((name) => hosted.includes(name)).sort(),
    )
    expect(upFront(remoteTools)).toEqual(['list_templates', 'read_package_doc', 'search_packages'])
  })
})

// Codex reads no per-tool hint: setup registers the server twice, one table exposing these tools up
// front and one the rest (CODEX_UP_FRONT_TOOLS), so its list must name the same tools.
describe('the tools Codex loads before the first turn', () => {
  it('are the tools the stdio server loads up front for Claude Code', async (ctx) => {
    if (skipped(ctx)) return
    const { CODEX_UP_FRONT_TOOLS } = await import('../agent-harnesses.js')
    expect([...CODEX_UP_FRONT_TOOLS].sort()).toEqual(upFront(stdioTools))
    const names = stdioTools.map((tool) => tool.name)
    for (const name of CODEX_UP_FRONT_TOOLS) expect(names).toContain(name)
  })
})

describe('compact default stdio mode (progressive disclosure)', () => {
  it('registers only the 10 core local tools + molecule_platform and shrinks JSON schema overhead by >85%', async (ctx) => {
    if (skipped(ctx)) return
    const { createStdioServer } = await import('../../../mcp/src/server.js')
    const { CORE_LOCAL_TOOLS, PLATFORM_GATEWAY_TOOL, UP_FRONT_TOOLS } =
      await import('../../../mcp/src/tool-loading.js')
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    const compactServer = createStdioServer({ mode: 'compact' })
    await compactServer.connect(serverTransport)
    const client = new Client({ name: 'compact-mode-test', version: '0.0.0' })
    await client.connect(clientTransport)
    closers.push(() => client.close())

    const { tools } = (await client.listTools()) as { tools: ListedTool[] }
    const names = tools.map((t) => t.name).sort()
    expect(names).toEqual([...CORE_LOCAL_TOOLS, PLATFORM_GATEWAY_TOOL].sort())
    expect(upFront(tools)).toEqual([...UP_FRONT_TOOLS].sort())

    // Total tool-list payload must stay tiny (< 12 KB vs ~82 KB in full mode).
    const compactBytes = Buffer.byteLength(JSON.stringify(tools), 'utf8')
    const fullBytes = Buffer.byteLength(JSON.stringify(stdioTools), 'utf8')
    expect(compactBytes).toBeLessThan(12_000)
    expect(compactBytes).toBeLessThan(fullBytes * 0.2)

    // Compact instructions must mention molecule_platform and only tools registered on this server.
    const instructions = client.getInstructions() ?? ''
    expect(instructions).toContain(`\`${PLATFORM_GATEWAY_TOOL}\``)
    for (const match of instructions.matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)) {
      expect(names).toContain(match[1])
    }

    // List all wrapped platform tools and verify describe + argument validation work.
    const listAll = (await client.callTool({
      name: PLATFORM_GATEWAY_TOOL,
      arguments: { action: 'list' },
    })) as { content: Array<{ text: string }> }
    const listedLines = listAll.content[0]!.text.split('\n').filter(Boolean)
    const expectedPlatformCount = stdioTools.filter(
      (t) => !CORE_LOCAL_TOOLS.has(t.name) && t.name !== 'find_example',
    ).length
    expect(listedLines.length).toBe(expectedPlatformCount)
    expect(listAll.content[0]!.text).not.toContain('find_example')

    const deployList = (await client.callTool({
      name: PLATFORM_GATEWAY_TOOL,
      arguments: { action: 'list', query: 'deploy' },
    })) as { content: Array<{ text: string }> }
    expect(deployList.content[0]!.text).toContain('deploy_project')

    const described = (await client.callTool({
      name: PLATFORM_GATEWAY_TOOL,
      arguments: { action: 'describe', tool: 'deploy_project' },
    })) as { content: Array<{ text: string }> }
    const parsedDesc = JSON.parse(described.content[0]!.text) as {
      tool: string
      inputSchema: { properties: Record<string, unknown> }
    }
    expect(parsedDesc.tool).toBe('deploy_project')
    expect(parsedDesc.inputSchema.properties).toBeDefined()

    // Invalid args return isError with schema help instead of crashing.
    const invalid = (await client.callTool({
      name: PLATFORM_GATEWAY_TOOL,
      arguments: { action: 'call', tool: 'revoke_device', arguments: {} },
    })) as { content: Array<{ text: string }>; isError?: boolean }
    expect(invalid.isError).toBe(true)
    expect(invalid.content[0]!.text).toContain('Invalid arguments for "revoke_device"')

    // Calling a core tool via the gateway guides the caller back to the direct tool.
    const directHint = (await client.callTool({
      name: PLATFORM_GATEWAY_TOOL,
      arguments: { action: 'call', tool: 'search_packages', arguments: { query: 'auth' } },
    })) as { content: Array<{ text: string }>; isError?: boolean }
    expect(directHint.isError).toBe(true)
    expect(directHint.content[0]!.text).toContain('direct top-level tool')
  })
})
