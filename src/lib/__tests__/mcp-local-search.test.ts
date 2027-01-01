// @vitest-environment node
/**
 * The stdio server's `search_packages` runs in its own process over the registry file of the CLI
 * it runs, and answers exactly what `mlcl search --json` prints.
 *
 * It used to spawn `mlcl search --json` for every call: about 0.8 s of CLI start-up at a load
 * average of 19, for a search that takes about 40 ms in process (2026-11-23). These cases pin the
 * three things the change must keep: which registry file is read (the CLI's own, or none, so the
 * tool spawns the CLI as before), byte-identical output to the CLI over the real registry, and the
 * real server taking the in-process path without starting the CLI.
 *
 * @module
 */

import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { format } from 'node:util'

import { Config } from '@oclif/core'
import ts from 'typescript'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import type { CliCommand } from '../../../mcp/src/cli-command.js'
import {
  type CliRegistryDeps,
  cliRegistryPath,
  searchLocalRegistry,
} from '../../../mcp/src/local-search.js'
import type * as Remote from '../../../mcp/src/remote.js'
import Search from '../../commands/search.js'
import { clearRegistryCache } from '../registry.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const REGISTRY = join(MLCL_ROOT, 'registry.json')
const MCP_DIR = join(MLCL_ROOT, 'mcp')
const SDK_ESM = join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm')
const DEPS_MARKER = join(MCP_DIR, 'node_modules', 'execa', 'package.json')

const dirs: string[] = []
const oldRegistryPath = process.env.MLCL_REGISTRY_PATH
let config: Config

beforeAll(async () => {
  delete process.env.MLCL_REGISTRY_PATH
  process.env.DO_NOT_TRACK = '1'
  clearRegistryCache()
  config = await Config.load(MLCL_ROOT)
})

afterEach(() => {
  vi.resetModules()
})

afterAll(() => {
  delete process.env.MOLECULE_MCP_CLI
  delete process.env.DO_NOT_TRACK
  if (oldRegistryPath !== undefined) process.env.MLCL_REGISTRY_PATH = oldRegistryPath
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** A fake filesystem: `files` maps each path to its text, `links` each symlink to its target. */
function fakeDeps(
  files: Record<string, string>,
  links: Record<string, string> = {},
  env: NodeJS.ProcessEnv = {},
): CliRegistryDeps {
  return {
    env,
    exists: (file) => file in files || file in links,
    realpath: (file) => links[file] ?? file,
    readFile: (file) => {
      if (!(file in files)) throw new Error(`ENOENT ${file}`)
      return files[file]
    },
  }
}

const MLCL_MANIFEST = JSON.stringify({ name: 'mlcl', version: '2.0.0' })

describe('the registry file the stdio server searches', () => {
  it('is the registry inside the npx-cached mlcl package its bin links into', () => {
    const bin = '/home/u/.npm/_npx/abc/node_modules/.bin/mlcl'
    const root = '/home/u/.npm/_npx/abc/node_modules/mlcl'
    const deps = fakeDeps(
      {
        [`${root}/bin/run.js`]: '',
        [`${root}/package.json`]: MLCL_MANIFEST,
        [`${root}/registry.json`]: '{}',
      },
      { [bin]: `${root}/bin/run.js` },
    )
    const cli: CliCommand = { file: bin, prefix: [], source: 'npx' }
    expect(cliRegistryPath(cli, deps)).toBe(`${root}/registry.json`)
  })

  it('follows a global mlcl through the PATH entry the resolver found', () => {
    const root = '/usr/lib/node_modules/mlcl'
    const deps = fakeDeps(
      {
        [`${root}/bin/run.js`]: '',
        [`${root}/package.json`]: MLCL_MANIFEST,
        [`${root}/registry.json`]: '{}',
      },
      { '/usr/bin/mlcl': `${root}/bin/run.js` },
    )
    const cli: CliCommand = { file: 'mlcl', prefix: [], source: 'path', path: '/usr/bin/mlcl' }
    expect(cliRegistryPath(cli, deps)).toBe(`${root}/registry.json`)
  })

  it('reads MLCL_REGISTRY_PATH when the CLI would, and only for a real mlcl', () => {
    const root = '/work/mlcl'
    const files = {
      [`${root}/bin/run.js`]: '',
      [`${root}/package.json`]: MLCL_MANIFEST,
      [`${root}/registry.json`]: '{}',
      '/alt/registry.json': '{}',
    }
    const deps = fakeDeps(files, {}, { MLCL_REGISTRY_PATH: '/alt/registry.json' })
    const cli: CliCommand = { file: `${root}/bin/run.js`, prefix: [], source: 'override' }
    expect(cliRegistryPath(cli, deps)).toBe('/alt/registry.json')
  })

  it('is none for a wrapper script, the per-call npx form or a missing file, so the CLI runs', () => {
    const deps = fakeDeps({
      '/tmp/x/fake-mlcl.mjs': '',
      '/tmp/x/package.json': JSON.stringify({ name: 'some-app' }),
      '/tmp/y/fake-mlcl.mjs': '',
    })
    const override = (file: string): CliCommand => ({ file, prefix: [], source: 'override' })
    expect(cliRegistryPath(override('/tmp/x/fake-mlcl.mjs'), deps)).toBeUndefined()
    expect(cliRegistryPath(override('/tmp/y/fake-mlcl.mjs'), deps)).toBeUndefined()
    expect(cliRegistryPath(override('/nowhere/mlcl'), deps)).toBeUndefined()
    expect(
      cliRegistryPath({ file: 'npx', prefix: ['--yes', 'mlcl'], source: 'npx' }, deps),
    ).toBeUndefined()
  })
})

/** What the real `mlcl search <argv> --json` command prints, run in process. */
async function cliJson(argv: string[]): Promise<string> {
  let out = ''
  const log = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    out += `${format(...args)}\n`
  })
  try {
    await Search.run([...argv, '--json'], config)
  } finally {
    log.mockRestore()
  }
  return out.trimEnd()
}

describe('the in-process search over the real registry', () => {
  it.each([
    { query: 'file uploads' },
    { query: 'payments', stack: 'api' as const },
    { query: 'auth', framework: 'vue' },
    { query: 'useProfileForm' },
    { query: 'email', limit: 50 },
    { query: 'chat', framework: 'react-native-web' },
    { query: 'i18n default react' },
  ])('prints what mlcl search --json prints: %j', async (input) => {
    const argv = [input.query]
    if (input.stack) argv.push('--stack', input.stack)
    if (input.framework) argv.push('--framework', input.framework)
    if (input.limit) argv.push('--limit', String(input.limit))
    const empty = mkdtempSync(join(tmpdir(), 'mlcl-local-search-'))
    dirs.push(empty)
    expect(searchLocalRegistry(REGISTRY, input, empty)).toBe(await cliJson(argv))
  })

  it("reads the default framework from the project's app manifest", async () => {
    const project = mkdtempSync(join(tmpdir(), 'mlcl-local-search-'))
    dirs.push(project)
    mkdirSync(join(project, 'app'))
    writeFileSync(
      join(project, 'app', 'package.json'),
      JSON.stringify({ name: 'app', molecule: { framework: 'vue' } }),
    )
    expect(searchLocalRegistry(REGISTRY, { query: 'auth' }, project)).toBe(
      await cliJson(['auth', '--framework', 'vue']),
    )
  })

  it('refuses a framework the registry does not list, with the CLI’s message', () => {
    expect(() =>
      searchLocalRegistry(REGISTRY, { query: 'auth', framework: 'qwik' }, tmpdir()),
    ).toThrow(/^Unknown framework "qwik"\. Known: react, /)
  })
})

/**
 * A stand-in mlcl package: its bin prints `marker` as one hit, so a spawned CLI is visible in the
 * tool's answer. `name` is its package.json name; only `mlcl` is the CLI's own package.
 */
function standIn(name: string, marker: string): string {
  const root = mkdtempSync(join(tmpdir(), 'mlcl-local-search-cli-'))
  dirs.push(root)
  mkdirSync(join(root, 'bin'))
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name, version: '0.0.0' }))
  writeFileSync(
    join(root, 'registry.json'),
    JSON.stringify({
      packages: {
        '@molecule/api-uploads': {
          stack: 'api',
          category: 'uploads',
          label: 'Uploads',
          description: 'file uploads',
        },
      },
      appFrameworks: { react: {} },
    }),
  )
  const bin = join(root, 'bin', 'run.js')
  writeFileSync(bin, `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(marker)})\n`)
  chmodSync(bin, 0o755)
  return bin
}

/**
 * Start the real stdio server on a CLI and call `search_packages` once, from `cwd` (an empty
 * directory by default), with npm's README reader replaced by `npmReadme`.
 */
async function searchThroughServer(
  cli: string,
  query: string,
  { cwd = emptyDir(), npmReadme = async (): Promise<string | undefined> => undefined } = {},
): Promise<string> {
  process.env.MOLECULE_MCP_CLI = cli
  vi.resetModules()
  vi.doMock('../../../mcp/src/remote.js', async (importOriginal) => ({
    ...(await importOriginal<typeof Remote>()),
    fetchPackageReadme: npmReadme,
  }))
  const before = process.cwd()
  process.chdir(cwd)
  const { moleculeServer } = await import('../../../mcp/src/server.js')
  const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
  const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await moleculeServer.connect(serverTransport)
  const client = new Client({ name: 'local-search-test', version: '0.0.0' })
  await client.connect(clientTransport)
  try {
    const result = (await client.callTool({ name: 'search_packages', arguments: { query } })) as {
      content?: Array<{ text?: string }>
    }
    return (result.content ?? []).map((block) => block.text ?? '').join('\n')
  } finally {
    await client.close()
    process.chdir(before)
    vi.doUnmock('../../../mcp/src/remote.js')
  }
}

/** A new empty directory, removed after the run. */
function emptyDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-local-search-cwd-'))
  dirs.push(dir)
  return dir
}

describe('the stdio search_packages tool', () => {
  it('searches the CLI package’s registry without starting the CLI', async (ctx) => {
    if (!existsSync(DEPS_MARKER)) return ctx.skip()
    const bin = standIn('mlcl', 'SPAWNED')
    const answer = await searchThroughServer(bin, 'file uploads')
    expect(answer).not.toContain('SPAWNED')
    expect(JSON.parse(answer)).toEqual([
      {
        name: '@molecule/api-uploads',
        stack: 'api',
        category: 'uploads',
        label: 'Uploads',
        description: 'file uploads',
        install: 'npx mlcl add @molecule/api-uploads --inject',
      },
    ])
  })

  it('gives the first hits their Quick Start, from the installed README or npm (OLD MUSTFAIL)', async (ctx) => {
    if (!existsSync(DEPS_MARKER)) return ctx.skip()
    const bin = standIn('mlcl', 'SPAWNED')
    const quickStart = "import { receiveUploads } from '@molecule/api-uploads'"
    const readme = `# @molecule/api-uploads\n\n## Quick Start\n\n\`\`\`ts\n${quickStart}\n\`\`\`\n`
    const project = emptyDir()
    mkdirSync(join(project, 'node_modules', '@molecule', 'api-uploads'), { recursive: true })
    writeFileSync(join(project, 'node_modules', '@molecule', 'api-uploads', 'README.md'), readme)
    const installed = await searchThroughServer(bin, 'file uploads', { cwd: project })
    expect(JSON.parse(installed)[0].quickStart).toBe(quickStart)
    const asked: string[] = []
    const fromNpm = await searchThroughServer(bin, 'file uploads', {
      npmReadme: async (short: string) => (asked.push(short), readme),
    })
    expect(asked).toEqual(['api-uploads'])
    expect(JSON.parse(fromNpm)[0].quickStart).toBe(quickStart)
  })

  it('starts the CLI when the command is not an mlcl package', async (ctx) => {
    if (!existsSync(DEPS_MARKER)) return ctx.skip()
    const bin = standIn('wrapper', 'SPAWNED')
    expect(await searchThroughServer(bin, 'file uploads')).toBe('SPAWNED')
  })

  it('supports object-shaped { query, stack, framework } items inside queries[] on stdio', async (ctx) => {
    if (!existsSync(DEPS_MARKER)) return ctx.skip()
    const bin = standIn('mlcl', 'SPAWNED')
    process.env.MOLECULE_MCP_CLI = bin
    vi.resetModules()
    const before = process.cwd()
    process.chdir(emptyDir())
    const { moleculeServer } = await import('../../../mcp/src/server.js')
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    await moleculeServer.connect(serverTransport)
    const client = new Client({ name: 'local-search-batch-test', version: '0.0.0' })
    await client.connect(clientTransport)
    try {
      const result = (await client.callTool({
        name: 'search_packages',
        arguments: {
          queries: [
            { query: 'file uploads', stack: 'api' },
            { query: 'file uploads', stack: 'app' },
          ],
        },
      })) as { content?: Array<{ text?: string }>; isError?: boolean }
      expect(result.isError).toBeFalsy()
      const grouped = JSON.parse(
        (result.content ?? []).map((b) => b.text ?? '').join('\n'),
      ) as Record<string, Array<{ name: string }>>
      expect(grouped['file uploads [stack=api]']?.map((h) => h.name)).toEqual([
        '@molecule/api-uploads',
      ])
      expect(grouped['file uploads [stack=app]']).toEqual([])
    } finally {
      await client.close()
      process.chdir(before)
    }
  })

  it('keeps multi-query batches <= 6,000 chars (at most 1 complete Quick Start per query, top-2 exports, compact remaining hits and seenIn refs)', async (ctx) => {
    if (!existsSync(DEPS_MARKER)) return ctx.skip()
    const root = mkdtempSync(join(tmpdir(), 'mlcl-local-batch-compact-'))
    dirs.push(root)
    mkdirSync(join(root, 'bin'))
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'mlcl', version: '0.0.0' }))
    const makePkg = (id: string, cat: string, qs: string): Record<string, unknown> => ({
      stack: 'api',
      category: cat,
      label: `Pkg ${id}`,
      description: `${cat} helper ${id}`,
      quickStart: qs,
      exports: Array.from({ length: 16 }, (_, i) => `fn_${id}_${i}`),
      decisionGuide: {
        configuration: [
          `Config A for ${id}: ${'detail '.repeat(40)}`,
          `Config B for ${id}: short`,
          `Config C for ${id}: omitted in batch`,
        ],
      },
    })
    const qsFull = (id: string): string =>
      `import { run } from '@molecule/${id}'\nconst res = run({ ok: true })\nconsole.log(res)`
    writeFileSync(
      join(root, 'registry.json'),
      JSON.stringify({
        appFrameworks: { react: {} },
        packages: {
          '@molecule/api-alpha-one': makePkg('api-alpha-one', 'alpha', qsFull('api-alpha-one')),
          '@molecule/api-alpha-two': makePkg('api-alpha-two', 'alpha', qsFull('api-alpha-two')),
          '@molecule/api-alpha-three': makePkg(
            'api-alpha-three',
            'alpha',
            qsFull('api-alpha-three'),
          ),
          '@molecule/api-beta-one': makePkg('api-beta-one', 'beta', qsFull('api-beta-one')),
          '@molecule/api-beta-two': makePkg('api-beta-two', 'beta', qsFull('api-beta-two')),
          '@molecule/api-beta-three': makePkg('api-beta-three', 'beta', qsFull('api-beta-three')),
        },
      }),
    )
    const bin = join(root, 'bin', 'run.js')
    writeFileSync(bin, '#!/usr/bin/env node\nprocess.stdout.write("SPAWNED")\n')
    chmodSync(bin, 0o755)
    process.env.MOLECULE_MCP_CLI = bin
    vi.resetModules()
    const before = process.cwd()
    process.chdir(emptyDir())
    const { moleculeServer } = await import('../../../mcp/src/server.js')
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    await moleculeServer.connect(serverTransport)
    const client = new Client({ name: 'local-search-batch-compact', version: '0.0.0' })
    await client.connect(clientTransport)
    try {
      const result = (await client.callTool({
        name: 'search_packages',
        arguments: { queries: ['alpha', 'beta'], limit: 6 },
      })) as { content?: Array<{ text?: string }>; isError?: boolean }
      expect(result.isError).toBeFalsy()
      const rawText = (result.content ?? []).map((b) => b.text ?? '').join('\n')
      expect(rawText.length).toBeLessThanOrEqual(6_000)
      const grouped = JSON.parse(rawText) as Record<
        string,
        Array<{
          name: string
          label?: string
          description?: string
          quickStart?: string
          exports?: string[]
          configuration?: string[]
        }>
      >
      for (const key of ['alpha', 'beta']) {
        const hits = grouped[key]!
        expect(hits).toHaveLength(3)
        // 1 primary complete Quick Start per capability family; sibling hits in the same category stay compact.
        expect(hits[0]!.quickStart).toBe(qsFull(hits[0]!.name.replace('@molecule/', '')))
        expect(hits[1]!.quickStart).toBeUndefined()
        expect(hits[2]!.quickStart).toBeUndefined()
        // Selected exports on top 2 hits; compact { name, label, description } on remaining hits.
        expect(hits[0]!.exports?.length).toBeGreaterThan(0)
        expect(hits[0]!.exports?.length).toBeLessThanOrEqual(8)
        expect(hits[1]!.exports?.length).toBeGreaterThan(0)
        expect(hits[1]!.exports?.length).toBeLessThanOrEqual(8)
        expect(hits[2]!.exports).toBeUndefined()
        expect(hits[2]!.label).toBeTruthy()
        expect(hits[2]!.description).toBeTruthy()
        expect(hits[0]!.configuration?.length ?? 0).toBeLessThanOrEqual(1)
      }
    } finally {
      await client.close()
      process.chdir(before)
    }
  })

  it('enforces <= 6,000 chars on a real 4-query batch with zero truncated Quick Starts, seenIn dedupe, and exact autodetect bundled names', async (ctx) => {
    if (!existsSync(DEPS_MARKER)) return ctx.skip()
    const realBin = join(MLCL_ROOT, 'bin', 'run.js')
    process.env.MOLECULE_MCP_CLI = realBin
    vi.resetModules()
    const before = process.cwd()
    process.chdir(emptyDir())
    const { moleculeServer } = await import('../../../mcp/src/server.js')
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    await moleculeServer.connect(serverTransport)
    const client = new Client({ name: 'local-search-4q-budget', version: '0.0.0' })
    await client.connect(clientTransport)
    try {
      const result = (await client.callTool({
        name: 'search_packages',
        arguments: {
          queries: [
            { query: 'blog post article tags comments publishing', stack: 'api' },
            { query: 'blog post article tags comments editor', stack: 'app' },
            { query: 'sqlite database search resource user', stack: 'api' },
            { query: 'react ui form text input buttons cards', stack: 'app' },
          ],
          limit: 6,
        },
      })) as { content?: Array<{ text?: string }>; isError?: boolean }
      expect(result.isError).toBeFalsy()
      const rawText = (result.content ?? []).map((b) => b.text ?? '').join('\n')
      expect(rawText.length).toBeLessThanOrEqual(6_000)

      const grouped = JSON.parse(rawText) as Record<
        string,
        Array<{ name: string; quickStart?: string; exports?: string[]; seenIn?: string }>
      >
      const keys = Object.keys(grouped)
      expect(keys).toHaveLength(4)
      let totalQuickStarts = 0
      const parseDiagnostics = (code: string): number => {
        const sf = ts.createSourceFile(
          'qs.tsx',
          code,
          ts.ScriptTarget.Latest,
          true,
          ts.ScriptKind.TSX,
        )
        return (
          (sf as ts.SourceFile & { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics
            ?.length ?? 0
        )
      }
      const registryJson = JSON.parse(readFileSync(REGISTRY, 'utf8')) as {
        packages: Record<string, { quickStart?: string }>
      }
      for (const key of keys) {
        const hits = grouped[key]!
        // All 6 ranked hits per query preserved.
        expect(hits).toHaveLength(6)
        const withQs = hits.filter((h) => typeof h.quickStart === 'string')
        expect(withQs.length).toBeGreaterThanOrEqual(1)
        expect(withQs.length).toBeLessThanOrEqual(2)
        for (const h of withQs) {
          totalQuickStarts++
          // Never cut mid-statement: valid TSX and bounded by the compact 600-char search budget.
          expect(parseDiagnostics(h.quickStart!)).toBe(0)
          const rawQs = registryJson.packages[h.name]?.quickStart?.trim()
          if (rawQs && rawQs.length <= 600) {
            expect(h.quickStart).toBe(rawQs)
          }
        }
        // Top 2 hits carry selected exports.
        const withExp = hits
          .slice(0, 2)
          .filter((h) => Array.isArray(h.exports) && h.exports.length > 0)
        expect(withExp.length).toBe(2)
      }
      // Every one of the 4 queries (including the UI/feature query) preserves at least one runnable Quick Start.
      expect(totalQuickStarts).toBeGreaterThanOrEqual(4)
      // Cross-query duplicates are deduplicated via seenIn refs pointing to their first-seen query.
      const refs = Object.values(grouped)
        .flat()
        .filter((h) => typeof h.seenIn === 'string')
      expect(refs.length).toBeGreaterThanOrEqual(1)
      for (const ref of refs) {
        const ownerList = grouped[ref.seenIn!] ?? []
        expect(ownerList.some((owner) => owner.name === ref.name && !owner.seenIn)).toBe(true)
      }

      // Compact bundled provider list (including molecule-ide) is discoverable on
      // @molecule/api-agent-transcript-autodetect search hits.
      const autoResult = (await client.callTool({
        name: 'search_packages',
        arguments: { query: 'api-agent-transcript-autodetect', limit: 3 },
      })) as { content?: Array<{ text?: string }>; isError?: boolean }
      const autoText = (autoResult.content ?? []).map((b) => b.text ?? '').join('\n')
      expect(autoText).toContain('@molecule/api-agent-transcript-autodetect')
      expect(autoText).toContain('bundles: @molecule/api-agent-transcript-{')
      expect(autoText).toContain('molecule-ide')

      // Stage 1: searching for blog / articles / comments / auth / static annotated docs
      // must NOT auto-attach competing CRUD or single-package examples over real packages.
      const suppressedQueries = [
        'blog articles comments markdown publishing',
        'google oauth login authentication',
        'static site annotated documents margin notes',
      ]
      for (const q of suppressedQueries) {
        const res = (await client.callTool({
          name: 'search_packages',
          arguments: { query: q, limit: 6 },
        })) as { content?: Array<{ text?: string }>; isError?: boolean }
        expect(res.isError).toBeFalsy()
        const body = (res.content ?? []).map((b) => b.text ?? '').join('\n')
        const hits = JSON.parse(body) as Array<{ name: string; exampleSlice?: { slice: string } }>
        expect(
          hits.filter((h) => h.exampleSlice !== undefined),
          q,
        ).toEqual([])
        expect(body, q).not.toContain('content/markdown-blog')
        expect(body, q).not.toContain('content/static-annotated-docs')
        expect(body, q).not.toContain('auth/oauth-google-login')
      }
    } finally {
      await client.close()
      process.chdir(before)
    }
  })

  it('validates Quick Start syntax in both local-search and hosted remote MCP and enforces <= 6,000 chars on 6-query batches', async () => {
    const parseDiagnostics = (code: string): number => {
      const sf = ts.createSourceFile(
        'qs.tsx',
        code,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      )
      return (
        (sf as ts.SourceFile & { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics
          ?.length ?? 0
      )
    }

    const dir = mkdtempSync(join(tmpdir(), 'mlcl-r3-search-sync-'))
    dirs.push(dir)
    const multilineIfQs = [
      "import { runGuard } from '@molecule/api-guard-demo'",
      'const value = 42',
      'if (',
      '  value > 0 &&',
      '  value < 100',
      ')',
      '{',
      '  runGuard(value)',
      '}',
      ...Array.from({ length: 45 }, (_, i) => `const filler_${i} = runGuard(${i})`),
    ].join('\n')
    const customReg = join(dir, 'registry.json')
    writeFileSync(
      customReg,
      JSON.stringify({
        packages: {
          '@molecule/api-guard-demo': {
            stack: 'api',
            type: 'core',
            category: 'guard',
            label: 'Guard Demo',
            description: 'Guard demo with multiline if Quick Start',
            quickStart: multilineIfQs,
          },
        },
        appFrameworks: { react: {} },
      }),
    )

    // 1. Local registry search produces syntax-valid TS with 0 diagnostics.
    const localHits = JSON.parse(
      searchLocalRegistry(customReg, { query: 'guard demo' }, dir),
    ) as Array<{ name: string; quickStart?: string }>
    expect(localHits[0]?.name).toBe('@molecule/api-guard-demo')
    expect(localHits[0]?.quickStart).toBeTruthy()
    expect(parseDiagnostics(localHits[0]!.quickStart!)).toBe(0)

    // 2. Hosted remote MCP validates Quick Starts AND enforces <= 6,000 chars on a 6-query batch.
    const prevRegFile = process.env.MOLECULE_REGISTRY_FILE
    process.env.MOLECULE_REGISTRY_FILE = customReg
    process.env.DO_NOT_TRACK = '1'
    vi.resetModules()
    const { buildRemoteServer, clearRemoteCaches } = await import('../../../mcp/src/remote.js')
    clearRemoteCaches()
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))

    const callRemote = async (
      args: Record<string, unknown>,
    ): Promise<{ content?: Array<{ text?: string }>; isError?: boolean }> => {
      const [ct, st] = InMemoryTransport.createLinkedPair()
      await buildRemoteServer().connect(st)
      const c = new Client({ name: 'remote-r3-check', version: '0.0.0' })
      await c.connect(ct)
      try {
        return (await c.callTool({ name: 'search_packages', arguments: args })) as {
          content?: Array<{ text?: string }>
          isError?: boolean
        }
      } finally {
        await c.close()
      }
    }

    try {
      const singleRes = await callRemote({ query: 'guard demo' })
      const singleText = (singleRes.content ?? []).map((b) => b.text ?? '').join('\n')
      const remoteHits = JSON.parse(singleText) as Array<{ quickStart?: string }>
      expect(remoteHits[0]?.quickStart).toBeTruthy()
      expect(parseDiagnostics(remoteHits[0]!.quickStart!)).toBe(0)

      // Real 6-query high-limit batch against the REAL mlcl/registry.json through hosted remote MCP
      // (verifying remote.ts resolves MOLECULE_REGISTRY_FILE dynamically instead of caching the
      // synthetic fixture imported above!).
      const realRegistryData = JSON.parse(readFileSync(REGISTRY, 'utf8')) as {
        packages: Record<string, unknown>
      }
      expect(Object.keys(realRegistryData.packages).length).toBeGreaterThan(500)
      process.env.MOLECULE_REGISTRY_FILE = REGISTRY
      clearRemoteCaches()
      const batchRes = await callRemote({
        queries: ['api', 'app', 'react', 'database', 'resource', 'ai'],
        limit: 30,
      })
      const batchText = (batchRes.content ?? []).map((b) => b.text ?? '').join('\n')
      expect(batchText.length).toBeLessThanOrEqual(6_000)
      expect(batchText).not.toContain('@molecule/api-guard-demo')
      const batchParsed = JSON.parse(batchText) as Record<
        string,
        Array<{ name: string; quickStart?: string; seenIn?: string }>
      >
      expect(Object.keys(batchParsed)).toHaveLength(6)
      let totalRealHits = 0
      for (const hits of Object.values(batchParsed)) {
        expect(hits.length).toBeGreaterThanOrEqual(1)
        for (const h of hits) {
          totalRealHits++
          expect(h.name).toMatch(/^@molecule\//)
          if (h.quickStart) expect(parseDiagnostics(h.quickStart)).toBe(0)
          if (h.seenIn) {
            const ownerList = batchParsed[h.seenIn] ?? []
            expect(ownerList.some((owner) => owner.name === h.name && !owner.seenIn)).toBe(true)
          }
        }
      }
      expect(totalRealHits).toBeGreaterThanOrEqual(12)

      // Six identical `api` queries via hosted remote MCP MUST also stay <= 6,000 chars!
      const identicalRes = await callRemote({
        queries: ['api', 'api', 'api', 'api', 'api', 'api'],
        limit: 30,
      })
      const identicalText = (identicalRes.content ?? []).map((b) => b.text ?? '').join('\n')
      expect(identicalText.length).toBeLessThanOrEqual(6_000)
      expect(identicalText).not.toContain('@molecule/api-guard-demo')

      // Real registry supersedes relationships surface on both single and batched MCP search_packages
      // so agents see before install that @molecule/api-resource-article supersedes @molecule/api-resource-tag
      // while @molecule/api-resource-tag remains selectable on explicit search.
      const articleJson = searchLocalRegistry(
        REGISTRY,
        { query: '@molecule/api-resource-article', stack: 'api', limit: 3 },
        emptyDir(),
      )
      const articleHits = JSON.parse(articleJson) as Array<{
        name: string
        supersedes?: string[]
        supersededBy?: string[]
      }>
      expect(articleHits[0]?.name).toBe('@molecule/api-resource-article')
      expect(articleHits[0]?.supersedes).toContain('@molecule/api-resource-tag')

      const tagJson = searchLocalRegistry(
        REGISTRY,
        { query: '@molecule/api-resource-tag', stack: 'api', limit: 3 },
        emptyDir(),
      )
      const tagHits = JSON.parse(tagJson) as Array<{
        name: string
        supersedes?: string[]
        supersededBy?: string[]
      }>
      expect(tagHits[0]?.name).toBe('@molecule/api-resource-tag')
      expect(tagHits[0]?.supersededBy).toContain('@molecule/api-resource-article')

      const batchSupersedesRes = await callRemote({
        queries: ['blog articles', 'resource tags'],
        stack: 'api',
        limit: 5,
      })
      const batchSupersedes = JSON.parse(
        (batchSupersedesRes.content ?? []).map((b) => b.text ?? '').join('\n'),
      ) as Record<string, Array<{ name: string; supersedes?: string[]; supersededBy?: string[] }>>
      const articleInBatch = batchSupersedes['blog articles']?.find(
        (h) => h.name === '@molecule/api-resource-article',
      )
      expect(articleInBatch?.supersedes).toContain('@molecule/api-resource-tag')
      const tagInBatch = batchSupersedes['resource tags']?.find(
        (h) => h.name === '@molecule/api-resource-tag',
      )
      expect(tagInBatch?.supersededBy).toContain('@molecule/api-resource-article')
    } finally {
      clearRemoteCaches()
      if (prevRegFile === undefined) delete process.env.MOLECULE_REGISTRY_FILE
      else process.env.MOLECULE_REGISTRY_FILE = prevRegFile
    }
  })
})
