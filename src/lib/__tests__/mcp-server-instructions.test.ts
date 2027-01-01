// @vitest-environment node
/**
 * Both Molecule MCP servers say at `initialize` when to reach for Molecule.
 *
 * An agent that has only the MCP server (Zed, Crush, Cline, Goose and the
 * platforms on the hosted URL get no conventions file and no skills) otherwise
 * sees a list of tools and nothing that says to prefer them. Each server's text
 * must name only the tools that server registers: the hosted one has no
 * `scaffold_project`, and a renamed tool must not leave a stale name behind.
 *
 * @module
 */

import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const MCP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'mcp')
const SDK_ESM = join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm')
const DEPS_MARKER = join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'sdk', 'package.json')

interface Connected {
  instructions: string | undefined
  tools: string[]
  resources: string[]
  close: () => Promise<void>
}

const servers: Record<'local' | 'hosted', Connected | undefined> = {
  local: undefined,
  hosted: undefined,
}
const oldOptOut = process.env.DO_NOT_TRACK

beforeAll(async () => {
  if (!existsSync(DEPS_MARKER)) return
  process.env.DO_NOT_TRACK = '1'
  const { moleculeServer } = await import('../../../mcp/src/server.js')
  const { buildRemoteServer } = await import('../../../mcp/src/remote.js')
  const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
  const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))

  for (const [face, server] of [
    ['local', moleculeServer],
    ['hosted', buildRemoteServer()],
  ] as const) {
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
    await server.connect(serverSide)
    const client = new Client({ name: `instructions-${face}`, version: '0.0.0' })
    await client.connect(clientSide)
    const { tools } = await client.listTools()
    const { resources } = await client.listResources()
    servers[face] = {
      instructions: client.getInstructions(),
      tools: tools.map((tool: { name: string }) => tool.name),
      resources: resources.map((resource: { uri: string }) => resource.uri),
      close: () => client.close(),
    }
  }
})

afterAll(async () => {
  for (const server of Object.values(servers)) await server?.close()
  if (oldOptOut === undefined) delete process.env.DO_NOT_TRACK
  else process.env.DO_NOT_TRACK = oldOptOut
})

/** Skip out loud in the one environment this suite cannot run in. */
function connected(ctx: { skip: () => void }, face: 'local' | 'hosted'): Connected {
  const server = servers[face]
  if (!server) {
    console.warn('[mcp-server-instructions] mcp/node_modules is not installed — SKIPPING.')
    ctx.skip()
  }
  return server as Connected
}

/** Every backticked snake_case word: how the instructions name a tool. */
const namedTools = (text: string): string[] =>
  [...text.matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)].map((match) => match[1])

describe.each(['local', 'hosted'] as const)('the %s server instructions', (face) => {
  it('are sent at initialize (OLD MUSTFAIL: none were)', (ctx) => {
    const { instructions } = connected(ctx, face)
    expect(instructions).toEqual(expect.any(String))
    // Molecule is for any JavaScript or TypeScript project, not only new apps (OLD MUSTFAIL:
    // the text said to use it only when the user "has not chosen another stack").
    expect(instructions).toContain('new or existing, built with Molecule or not')
    expect(instructions).not.toContain('has not chosen another stack')
    expect(instructions).toContain('prints the one call to add at startup')
    expect(instructions).toContain('`search_packages`')
    expect(instructions).toContain('`read_package_doc`')
    expect(instructions).toContain('contract-first')
    expect(instructions).toContain('`view: "types"`')
    expect(instructions).toContain('`report_capability_gap`')
    if (face === 'local') {
      expect(instructions).toContain('`remove_package`')
      expect(instructions).toContain('`editMap` lists available extension seams')
      expect(instructions).toContain('Execution:')
      expect(instructions).toContain('run synchronously')
      expect(instructions).toContain('allow 120 seconds')
      expect(instructions).toContain('before reading generated files or installed contracts')
      expect(instructions).toContain('batch independent lookups')
      expect(instructions).toMatch(/short yield or (?:wait )?polling loops/i)
      expect(instructions).toContain('legacy-peer-deps=true')
      expect(instructions).toContain('Omit `e2e` for routine full-stack apps')
      expect(instructions).toContain('HTTP integration tests and rendered route tests')
      expect(instructions).toContain('ad-hoc headless browsers')
      expect(instructions).toContain('@sparticuz/chromium')
      expect(instructions).not.toMatch(/take \d+\s*(?:to|-)\s*\d+\s*(?:s|seconds)/i)
      expect(instructions).not.toContain('Long tools:')
      expect(instructions).not.toContain('—')
    } else {
      expect(instructions).toContain('remove --unused')
      expect(instructions).toContain('legacy-peer-deps=true')
      expect(instructions).toContain('HTTP integration tests and rendered route tests')
      expect(instructions).toContain('ad-hoc headless browsers')
      expect(instructions).toContain('@sparticuz/chromium')
    }
  })

  it('fit the size no client truncates', async (ctx) => {
    const { instructions } = connected(ctx, face)
    const { SERVER_INSTRUCTIONS_MAX_CHARS, serverInstructions } =
      await import('../../../mcp/src/instructions.js')
    expect(instructions?.length).toBeLessThanOrEqual(SERVER_INSTRUCTIONS_MAX_CHARS)
    if (face === 'local') {
      const compact = serverInstructions('local', 'compact')
      expect(compact.length).toBeLessThanOrEqual(SERVER_INSTRUCTIONS_MAX_CHARS)
      expect(compact).toContain('Execution:')
      expect(compact).toContain('allow 120 seconds')
      expect(compact).toContain('before reading generated files or installed contracts')
      expect(compact).toMatch(/short yield or (?:wait )?polling loops/i)
      expect(compact).not.toContain('\u2014')
    }
  })

  it('name only tools and resources this server registers', (ctx) => {
    const { instructions = '', tools, resources } = connected(ctx, face)
    const named = namedTools(instructions)
    expect(named.length).toBeGreaterThan(2)
    for (const tool of named) expect(tools, `${face} instructions name ${tool}`).toContain(tool)
    for (const uri of instructions.match(/molecule:\/\/[a-z-]+/g) ?? [])
      expect(resources).toContain(uri)
  })
})

it('the hosted server, which cannot scaffold, points to the CLI instead', (ctx) => {
  const { instructions = '', tools } = connected(ctx, 'hosted')
  expect(tools).not.toContain('scaffold_project')
  expect(instructions).not.toContain('scaffold_project')
  expect(instructions).toContain('npx mlcl create')
})

it('instructions.ts and mcp/assets/conventions.md remove short-poll duration triggers and em-dashes', async () => {
  const { readFileSync } = await import('node:fs')
  const { serverInstructions } = await import('../../../mcp/src/instructions.js')
  const conventions = readFileSync(join(MCP_DIR, 'assets', 'conventions.md'), 'utf8')
  const localAll = serverInstructions('local', 'all')
  const localCompact = serverInstructions('local', 'compact')
  const hosted = serverInstructions('hosted')

  const pollTriggerRe =
    /take \d+\s*(?:to|-)\s*\d+\s*(?:s|seconds)|blocks \d+-\d+s|Long tools:|Long-running MCP tools/i

  for (const [label, text] of [
    ['instructions(local, all)', localAll],
    ['instructions(local, compact)', localCompact],
    ['instructions(hosted)', hosted],
    ['mcp/assets/conventions.md', conventions],
  ] as const) {
    expect(text, label).not.toMatch(pollTriggerRe)
    expect(text, label).not.toContain('\u2014')
  }
  expect(localAll).toContain('Execution:')
  expect(localAll).toContain('allow 120 seconds')
  expect(localAll).toContain('before reading generated files or installed contracts')
  expect(localAll).toContain('batch independent lookups')
  expect(conventions).toContain('execute synchronously to completion')
  expect(conventions).toContain('allow 120 seconds')
  expect(conventions).toContain('before reading generated files or installed contracts')
  expect(conventions).toContain('batch independent lookups')
})

it('instructions.ts and conventions.md prioritize generated resource clients and package docs with zero retired find_example instructions', async () => {
  const { readFileSync } = await import('node:fs')
  const { FIND_EXAMPLE_DESCRIPTION, serverInstructions } =
    await import('../../../mcp/src/instructions.js')
  const conventions = readFileSync(join(MCP_DIR, 'assets', 'conventions.md'), 'utf8')
  const localCompact = serverInstructions('local', 'compact')
  const hosted = serverInstructions('hosted')

  for (const [label, text] of [
    ['instructions(local, compact)', localCompact],
    ['instructions(hosted)', hosted],
    ['mcp/assets/conventions.md', conventions],
  ] as const) {
    expect(text, label).toContain('src/resources/*.ts')
    expect(text, label).toContain('src/bonds/')
    expect(text, label).toContain('view: "types"')
    expect(text, label).not.toContain('find_example')
    expect(text, label).not.toContain('<=8 KB')
    expect(text, label).not.toContain('<=20 KB')
    expect(text, label).not.toContain('\u2014')
  }
  expect(conventions).not.toContain('for working tested feature slices before writing')
  expect(FIND_EXAMPLE_DESCRIPTION).not.toContain('\u2014')
  expect(FIND_EXAMPLE_DESCRIPTION).not.toContain('Google sign-in')
  expect(FIND_EXAMPLE_DESCRIPTION).not.toContain('Stripe checkout')
  expect(FIND_EXAMPLE_DESCRIPTION).not.toContain('file uploads')
  expect(FIND_EXAMPLE_DESCRIPTION).not.toContain('audit log')
  expect(FIND_EXAMPLE_DESCRIPTION).toContain('search_packages')
  expect(FIND_EXAMPLE_DESCRIPTION).toContain('read_package_doc')
})
