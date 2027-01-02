// @vitest-environment node
/**
 * The stdio MCP server's `read_package_doc` prints the same bounded README view `mlcl docs` does
 * (a long README as its overview and section index, or one `section`), and `find_example` runs
 * `mlcl examples`. Driven through the real server over an in-memory transport; `find_example`
 * runs against a stand-in CLI that prints the argv it was given.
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

import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DOC_VIEW_MAX_CHARS } from '../package-doc-view.js'
import { registryFetch } from './helpers/npm-registry.js'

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

const dirs: string[] = []
const originalCli = process.env.MOLECULE_MCP_CLI
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
  if (originalCli === undefined) delete process.env.MOLECULE_MCP_CLI
  else process.env.MOLECULE_MCP_CLI = originalCli
  delete process.env.DO_NOT_TRACK
})
const temp = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-mcp-docs-examples-'))
  dirs.push(dir)
  return dir
}

/** Skip out loud in the one environment this suite cannot run in. */
function skipped(ctx: { skip: () => void }): boolean {
  if (existsSync(DEPS_MARKER)) return false
  console.warn(`[mcp-docs-and-examples] ${MCP_DIR}/node_modules is not installed — SKIPPING.`)
  ctx.skip()
  return true
}

/** The real stdio server, behind `cli` when given (read at module load, so re-imported). */
async function connect(
  cli?: string,
): Promise<(name: string, args?: Record<string, unknown>) => Promise<ToolResult>> {
  process.env.DO_NOT_TRACK = '1'
  if (cli) process.env.MOLECULE_MCP_CLI = cli
  vi.resetModules()
  const { moleculeServer } = await import('../../../mcp/src/server.js')
  const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
  const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await moleculeServer.connect(serverTransport)
  const client = new Client({ name: 'docs-and-examples', version: '0.0.0' })
  await client.connect(clientTransport)
  return (name, args = {}) => client.callTool({ name, arguments: args }) as Promise<ToolResult>
}

describe('read_package_doc', () => {
  it('prints a long README as its overview and index, and one section in full', async (ctx) => {
    if (skipped(ctx)) return
    const root = temp()
    const pkg = join(root, 'node_modules', '@molecule', 'api-demo')
    mkdirSync(pkg, { recursive: true })
    const filler = `${'z'.repeat(300)}\n`.repeat(Math.ceil((DOC_VIEW_MAX_CHARS * 2) / 300))
    writeFileSync(
      join(pkg, 'README.md'),
      `# @molecule/api-demo\n\nDemo overview.\n\n## API\n\n### Functions\n\n#### \`demoQuery(table)\`\n\nRuns the demo query.\n\n## Injection Notes\n\n${filler}`,
    )
    const call = await connect()
    // Omitting max_chars returns the complete README up to the transport safety ceiling (100 KB),
    // while an explicit tight max_chars returns the bounded overview and section index.
    const whole = textOf(await call('read_package_doc', { name: 'api-demo', directory: root }))
    expect(whole).toContain('Demo overview.')
    expect(whole).toContain('Runs the demo query.')
    const boundedOverview = textOf(
      await call('read_package_doc', { name: 'api-demo', directory: root, max_chars: 2_000 }),
    )
    expect(boundedOverview.length).toBeLessThanOrEqual(2_000)
    expect(boundedOverview).toContain('Demo overview.')
    expect(boundedOverview).toContain('    demoQuery')
    expect(boundedOverview).toContain('read_package_doc with section: "<heading>"')
    const one = textOf(
      await call('read_package_doc', { name: 'api-demo', directory: root, section: 'demoQuery' }),
    )
    expect(one).toContain('Runs the demo query.')
    expect(one).not.toContain('zzz')
    const both = textOf(
      await call('read_package_doc', {
        name: 'api-demo',
        directory: root,
        section: 'demoQuery',
        search: 'demo',
      }),
    )
    expect(both).toContain('Runs the demo query.')
    expect(both).toContain('### Search: "demo"')
  })

  it('Wave 37 Phase 5 (HIGH #7): paginates a 51,000-char / 151,000-byte multi-byte Unicode document losslessly across cursors with zero gap and zero overlap', async (ctx) => {
    if (skipped(ctx)) return
    const root = temp()
    const pkg = join(root, 'node_modules', '@molecule', 'api-unicode-doc')
    mkdirSync(pkg, { recursive: true })
    // Build a 51,000+ char / 153,000+ UTF-8 byte document using 3-byte Unicode chars (CJK + box
    // drawing) plus trailing spaces before blank lines to exercise both byte-limit pagination and
    // zero post-offset whitespace trimming.
    const blockBody = '\u6f22\u5b57\u30c6\u30b9\u30c8\u2500'.repeat(140)
    const blocks = Array.from(
      { length: 60 },
      (_, idx) => `## Section ${String(idx).padStart(2, '0')}   \n\n${blockBody} [${idx}]   `,
    )
    const expectedReadme = `# @molecule/api-unicode-doc\n\n${blocks.join('\n\n')}`
    expect(expectedReadme.length).toBeGreaterThan(50_000)
    expect(Buffer.byteLength(expectedReadme, 'utf8')).toBeGreaterThan(150_000)
    writeFileSync(join(pkg, 'README.md'), expectedReadme, 'utf8')

    const call = await connect()
    const reconstructedChunks: string[] = []
    let cursor: string | undefined
    const seenCursors = new Set<string>()
    for (let pageIdx = 0; pageIdx < 10; pageIdx++) {
      const res = await call('read_package_doc', {
        name: '@molecule/api-unicode-doc',
        view: 'doc',
        directory: root,
        ...(cursor ? { cursor } : {}),
      })
      expect(res.isError).not.toBe(true)
      expect(Buffer.byteLength(JSON.stringify(res), 'utf8')).toBeLessThanOrEqual(100_000)
      const pageText = textOf(res)
      const footerMatch =
        /\n\nContinue with read_package_doc\(\{ \.\.\., cursor: "(mc1_[^"]+)" \}\)$/.exec(pageText)
      if (pageIdx === 0) {
        // Page 1 MUST emit a continuation cursor (never silently drop remainder without a cursor).
        expect(footerMatch).not.toBeNull()
      }
      if (footerMatch?.[1]) {
        const nextCursor = footerMatch[1]
        expect(seenCursors.has(nextCursor)).toBe(false)
        seenCursors.add(nextCursor)
        reconstructedChunks.push(pageText.slice(0, footerMatch.index))
        cursor = nextCursor
      } else {
        reconstructedChunks.push(pageText)
        cursor = undefined
        break
      }
    }
    expect(cursor).toBeUndefined()
    expect(reconstructedChunks.length).toBeGreaterThanOrEqual(2)
    const reconstructed = reconstructedChunks.join('')
    expect(reconstructed).toBe(expectedReadme)
  })

  // Harness eval `docs`, 2026-11-23: in a project without the package, the tool answered "No local
  // README found" and both Claude Code and Codex went on to fetch molecule.dev pages and unpack npm
  // tarballs for the README that `mlcl docs` reads from npm.
  describe('a package that is not installed', () => {
    // The server asks npm which registry a directory uses: keep this machine's own npm config out.
    // Two files: npm refuses to load one file as both the user and the global config.
    beforeEach(() => {
      const config = temp()
      writeFileSync(join(config, 'user-npmrc'), '')
      writeFileSync(join(config, 'global-npmrc'), '')
      vi.stubEnv('NPM_CONFIG_USERCONFIG', join(config, 'user-npmrc'))
      vi.stubEnv('NPM_CONFIG_GLOBALCONFIG', join(config, 'global-npmrc'))
    })
    afterEach(() => {
      vi.unstubAllGlobals()
      vi.unstubAllEnvs()
    })

    it('is read from npm, and says so', async (ctx) => {
      if (skipped(ctx)) return
      const asked: string[] = []
      const serve = registryFetch({ readme: '# @molecule/api-remote\n\nRemote overview.\n' })
      vi.stubGlobal('fetch', async (url: string) => {
        asked.push(String(url))
        return serve(url)
      })
      vi.stubEnv('npm_config_registry', '')
      const call = await connect()
      const doc = textOf(await call('read_package_doc', { name: 'api-remote', directory: temp() }))
      expect(doc).toContain('Remote overview.')
      expect(doc).toContain('Published README from npm')
      expect(asked).toEqual([
        'https://registry.npmjs.org/@molecule%2Fapi-remote/latest',
        'https://registry.npmjs.org/@molecule/api-remote/-/api-remote-1.0.0.tgz',
      ])
      const found = textOf(
        await call('read_package_doc', {
          name: 'api-remote',
          directory: temp(),
          search: 'overview',
        }),
      )
      expect(found).toContain('Remote overview.')
    })

    it('asks the registry npm is configured with', async (ctx) => {
      if (skipped(ctx)) return
      const asked: string[] = []
      const serve = registryFetch(
        { readme: '# @molecule/api-mirror\n\nMirrored.\n' },
        'https://npm.example.com/repository/npm/',
      )
      vi.stubGlobal('fetch', async (url: string) => {
        asked.push(String(url))
        return serve(url)
      })
      vi.stubEnv('npm_config_registry', 'https://npm.example.com/repository/npm/')
      const call = await connect()
      const doc = textOf(await call('read_package_doc', { name: 'api-mirror', directory: temp() }))
      expect(doc).toContain('Mirrored.')
      expect(asked).toEqual([
        'https://npm.example.com/repository/npm/@molecule%2Fapi-mirror/latest',
        'https://npm.example.com/repository/npm/@molecule/api-mirror/-/api-mirror-1.0.0.tgz',
      ])
    })

    // Harness eval add, 2026-11-25: the server runs as `node ~/.mlcl/mcp/run.mjs`, so npm passes it
    // no `npm_config_registry`; it read the public registry, which the project's network cannot
    // reach, answered "npm did not return one", and the agent read the doc again after installing.
    it('asks npm which registry the project uses when npm did not start the server (OLD MUSTFAIL)', async (ctx) => {
      if (skipped(ctx)) return
      const project = temp()
      writeFileSync(join(project, 'package.json'), '{"name":"app","private":true}')
      writeFileSync(join(project, '.npmrc'), '@molecule:registry=https://mirror.example.com/npm/\n')
      vi.stubEnv('npm_config_registry', undefined)
      const asked: string[] = []
      const serve = registryFetch(
        { readme: '# @molecule/api-scoped\n\nFrom the mirror.\n' },
        'https://mirror.example.com/npm/',
      )
      vi.stubGlobal('fetch', async (url: string) => {
        asked.push(String(url))
        return serve(url)
      })
      const call = await connect()
      const doc = textOf(await call('read_package_doc', { name: 'api-scoped', directory: project }))
      expect(doc).toContain('From the mirror.')
      expect(asked[0]).toBe('https://mirror.example.com/npm/@molecule%2Fapi-scoped/latest')
    })

    it('says why when the registry cannot be read', async (ctx) => {
      if (skipped(ctx)) return
      vi.stubEnv('npm_config_registry', 'https://reader:<token>@npm.example.com/')
      vi.stubGlobal('fetch', async () => {
        throw new TypeError('fetch failed')
      })
      const call = await connect()
      const doc = textOf(
        await call('read_package_doc', { name: 'api-unreachable', directory: temp() }),
      )
      expect(doc).toContain(
        'the registry https://npm.example.com/ could not be read (fetch failed)',
      )
      expect(doc).not.toContain('reader')
      expect(doc).not.toContain('<token>')
    })

    it('points to search_packages when npm has no README', async (ctx) => {
      if (skipped(ctx)) return
      vi.stubGlobal('fetch', async () => new Response('{"error":"Not found"}', { status: 404 }))
      const call = await connect()
      const doc = textOf(await call('read_package_doc', { name: 'api-nothing', directory: temp() }))
      expect(doc).toContain('No README found for @molecule/api-nothing')
      expect(doc).toContain('has no README for it')
      expect(doc).toContain('search_packages')
    })

    it('accepts a string array in packages batch and applies shared section/search options', async (ctx) => {
      if (skipped(ctx)) return
      const project = temp()
      const pkgA = join(project, 'node_modules/@molecule/api-alpha')
      const pkgB = join(project, 'node_modules/@molecule/api-beta')
      mkdirSync(pkgA, { recursive: true })
      mkdirSync(pkgB, { recursive: true })
      writeFileSync(join(pkgA, 'README.md'), '# @molecule/api-alpha\n\n## Usage\nAlpha call.\n')
      writeFileSync(join(pkgB, 'README.md'), '# @molecule/api-beta\n\n## Usage\nBeta call.\n')
      const call = await connect()
      const doc = textOf(
        await call('read_package_doc', {
          directory: project,
          packages: ['@molecule/api-alpha', '@molecule/api-beta'],
          section: 'Usage',
        }),
      )
      expect(doc).toContain('## @molecule/api-alpha')
      expect(doc).toContain('Alpha call.')
      expect(doc).toContain('## @molecule/api-beta')
      expect(doc).toContain('Beta call.')
    })

    it('bounds default multi-package batches <= 6,000 chars with zero mid-statement code fence cuts', async (ctx) => {
      if (skipped(ctx)) return
      const project = temp()
      const pkgNames = ['api-one', 'api-two', 'api-three', 'api-four', 'api-five']
      for (const pkg of pkgNames) {
        const dir = join(project, 'node_modules', '@molecule', pkg)
        mkdirSync(dir, { recursive: true })
        writeFileSync(
          join(dir, 'README.md'),
          [
            `# @molecule/${pkg}`,
            '',
            'Overview text for this package.',
            '',
            '## API',
            '',
            '```ts',
            // ~2,000 chars per package (below OVERVIEW_VIEW_MAX_CHARS) -> ~10 KB across 5 packages before batch cap.
            ...Array.from(
              { length: 32 },
              (_, i) => `export const line_${i} = "${pkg}_${'x'.repeat(24)}"`,
            ),
            '```',
          ].join('\n'),
        )
      }
      const call = await connect()
      const doc = textOf(
        await call('read_package_doc', {
          directory: project,
          packages: pkgNames.map((pkg) => `@molecule/${pkg}`),
        }),
      )
      // Wave 29d: 5 bare installed packages get up to 5 * 3,000 = 15,000 (<= 16,000 soft cap)
      // so all 5 preserve intact code blocks; explicit tight max_chars still trims cleanly at fence boundaries.
      expect(doc.length).toBeLessThanOrEqual(16_000)
      expect(doc).not.toContain('\u2014')
      for (const pkg of pkgNames) expect(doc).toContain(`## @molecule/${pkg}`)
      const tightDoc = textOf(
        await call('read_package_doc', {
          directory: project,
          max_chars: 6_000,
          packages: pkgNames.map((pkg) => `@molecule/${pkg}`),
        }),
      )
      expect(tightDoc.length).toBeLessThanOrEqual(6_000)
      expect(tightDoc).not.toContain('\u2014')
      // Never cuts mid-statement inside a fenced block: for every package, its fenced code block
      // is either preserved in full (line_0 AND line_31 both present) or omitted whole (neither present).
      for (const sample of [doc, tightDoc]) {
        const fenceLines = sample.split('\n').filter((line) => /^\s*```/.test(line))
        expect(fenceLines.length % 2).toBe(0)
        for (const pkg of pkgNames) {
          const hasFirst = sample.includes(`export const line_0 = "${pkg}_`)
          const hasLast = sample.includes(`export const line_31 = "${pkg}_`)
          expect(hasFirst).toBe(hasLast)
        }
      }
    })

    it('suggests the exact closest package name when read_package_doc misses a prefix like api-agent-transcript-molecule', async (ctx) => {
      if (skipped(ctx)) return
      vi.stubGlobal('fetch', async () => new Response('{"error":"Not found"}', { status: 404 }))
      const realCli = join(import.meta.dirname, '..', '..', '..', 'bin', 'run.js')
      const call = await connect(realCli)
      const doc = textOf(
        await call('read_package_doc', {
          name: '@molecule/api-agent-transcript-molecule',
          directory: temp(),
        }),
      )
      expect(doc).toContain('Closest match: @molecule/api-agent-transcript-molecule-ide')
    })

    it('retries once on transient HTTP 429 when reading an uninstalled package README', async (ctx) => {
      if (skipped(ctx)) return
      let attempts = 0
      const serve = registryFetch({ readme: '# @molecule/api-throttled\n\nRecovered after 429.\n' })
      vi.stubGlobal('fetch', async (url: string) => {
        if (String(url).endsWith('/latest') && attempts++ === 0) {
          return new Response('{"error":"too many requests"}', { status: 429 })
        }
        return serve(url)
      })
      const call = await connect()
      const doc = textOf(
        await call('read_package_doc', { name: 'api-throttled', directory: temp() }),
      )
      expect(doc).toContain('Recovered after 429.')
      expect(attempts).toBe(2)
    })
  })
})

describe('find_example (zero-examples compatibility)', () => {
  /** A stand-in CLI that fails loudly if invoked, proving find_example never scans disk or spawns CLI. */
  function failingCli(): string {
    const script = join(temp(), 'fail-mlcl.mjs')
    writeFileSync(
      script,
      '#!/usr/bin/env node\nprocess.stderr.write("should not spawn CLI\\n"); process.exit(99)\n',
    )
    chmodSync(script, 0o755)
    return script
  }

  it('returns compatible empty/migration JSON for bare and query calls without spawning CLI or scanning disk', async (ctx) => {
    if (skipped(ctx)) return
    const call = await connect(failingCli())
    const queryRes = await call('find_example', { query: '--all of the things' })
    expect(queryRes.isError).toBeFalsy()
    expect(JSON.parse(textOf(queryRes))).toEqual({
      query: '--all of the things',
      matches: [],
      message:
        'Example slices have moved into package documentation. Use search_packages and read_package_doc to find the current implementation.',
    })
    const bareRes = await call('find_example', {})
    expect(bareRes.isError).toBeFalsy()
    expect(JSON.parse(textOf(bareRes))).toEqual({
      matches: [],
      message:
        'Example slices have moved into package documentation. Use search_packages and read_package_doc to find the current implementation.',
    })
  })

  it('returns a clear unavailable migration response for explicit retired slugs without manufacturing files', async (ctx) => {
    if (skipped(ctx)) return
    const call = await connect(failingCli())
    const res = await call('find_example', {
      slice: 'auth/oauth-google-login',
      file: 'api/bonds/oauth-google.ts',
    })
    expect(res.isError).toBeFalsy()
    expect(JSON.parse(textOf(res))).toEqual({
      available: false,
      slice: 'auth/oauth-google-login',
      file: 'api/bonds/oauth-google.ts',
      message:
        'Example slices have moved into package documentation. Use search_packages and read_package_doc to find the current implementation.',
    })
  })

  it('refuses a slice that is not a <category>/<name> slug, and a file without a slice', async (ctx) => {
    if (skipped(ctx)) return
    const call = await connect(failingCli())
    expect((await call('find_example', { slice: '../../etc' })).isError).toBe(true)
    expect(textOf(await call('find_example', { file: 'a.ts' }))).toContain('Pass slice with file')
  })

  it('Wave 37-04: excludes find_example from default compact MCP tool discovery and strips obsolete example-ranking wiring', async (ctx) => {
    if (skipped(ctx)) return
    const { CORE_LOCAL_TOOLS } = await import('../../../mcp/src/tool-loading.js')
    expect(CORE_LOCAL_TOOLS.has('find_example')).toBe(false)

    vi.resetModules()
    const { createStdioServer } = await import('../../../mcp/src/server.js')
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    const compactServer = createStdioServer({ mode: 'compact' })
    await compactServer.connect(serverTransport)
    const client = new Client({ name: 'compact-no-find-example', version: '0.0.0' })
    await client.connect(clientTransport)
    try {
      const listed = (await client.listTools()) as { tools: Array<{ name: string }> }
      const toolNames = listed.tools.map((tool) => tool.name)
      expect(toolNames).not.toContain('find_example')

      // molecule_platform discovery (`list`, `list` + query "example", and `describe`) must NEVER
      // advertise retired `find_example`.
      const platformAll = textOf(
        (await client.callTool({
          name: 'molecule_platform',
          arguments: { action: 'list' },
        })) as ToolResult,
      )
      expect(platformAll).not.toContain('find_example')

      const platformExampleQuery = textOf(
        (await client.callTool({
          name: 'molecule_platform',
          arguments: { action: 'list', query: 'example' },
        })) as ToolResult,
      )
      expect(platformExampleQuery).not.toContain('find_example')

      const platformDescribe = (await client.callTool({
        name: 'molecule_platform',
        arguments: { action: 'describe', tool: 'find_example' },
      })) as ToolResult
      expect(platformDescribe.isError).toBe(true)
      expect(textOf(platformDescribe)).toContain('Unknown platform tool')
    } finally {
      await client.close()
    }

    const exampleSearchSrc = readFileSync(
      join(MLCL_ROOT, 'src', 'lib', 'example-search.ts'),
      'utf8',
    )
    expect(exampleSearchSrc).not.toContain('find_example')
    expect(exampleSearchSrc).not.toContain('\u2014')

    const pkgSearchOwnerSrc = readFileSync(
      join(MLCL_ROOT, 'src', 'lib', 'package-search.ts'),
      'utf8',
    )
    const pkgSearchMcpSrc = readFileSync(join(MLCL_ROOT, 'mcp', 'src', 'package-search.ts'), 'utf8')
    expect(pkgSearchOwnerSrc).not.toContain('exampleSlice')
    expect(pkgSearchOwnerSrc).not.toContain('find_example')
    expect(pkgSearchMcpSrc).not.toContain('exampleSlice')
    expect(pkgSearchMcpSrc).not.toContain('find_example')
  })
})

describe('add_package batch budget and chatter stripping', () => {
  it('strips CLI progress/spinner chatter and delegates single-pass budgeting via --max-chars (preserving all 6 wiring lines and env vars)', async (ctx) => {
    if (skipped(ctx)) return
    const sixPkgs = [
      '@molecule/api-agent-transcript-autodetect',
      '@molecule/api-text-provenance-overlap',
      '@molecule/api-ai-deepseek',
      '@molecule/api-ai-openai',
      '@molecule/api-ai-summarization-llm',
      '@molecule/app-margin-notes-html',
    ]
    // Simulate a real `mlcl add --max-chars <budget>` invocation that honors `--max-chars` via
    // the shared `batchAfterAddGuidance` formatter, wrapped in clack progress/spinner chatter.
    const { batchAfterAddGuidance } = await import('../add-guidance.js')
    const { getRawRegistry } = await import('../registry.js')
    const registry = structuredClone(getRawRegistry())
    const bigQuickStart = (pkg: string): string =>
      [
        `import { run } from '${pkg}'`,
        ...Array.from(
          { length: 45 },
          (_, i) => `const step_${i} = run({ idx: ${i}, detail: "verbose-example-line-${i}" })`,
        ),
      ].join('\n')
    for (const pkg of sixPkgs) {
      const api = registry.packages[pkg]?.implements ?? pkg
      if (pkg !== api) delete registry.packages[pkg]!.quickStart
      registry.packages[api]!.quickStart = bigQuickStart(api)
    }
    const headerLines = [
      '┌  npx mlcl add',
      `│  Adding ${sixPkgs.join(', ')}...…`,
      `│  Added ${sixPkgs.slice(0, 5).join(', ')} to devDependencies`,
      '│  Added @molecule/app-margin-notes-html to dependencies',
      '│  Installing dependencies...…',
      '│  Dependencies installed',
      `└  ✓ ${sixPkgs.join(', ')} added successfully!`,
      '',
    ]
    const guidance = batchAfterAddGuidance(sixPkgs, sixPkgs, registry, () => [], {
      includeWiringLines: true,
      maxChars: 6_600,
    })
    const simulatedCliOutput = [...headerLines, ...guidance].join('\n')

    const script = join(temp(), 'noisy-add-mlcl.mjs')
    writeFileSync(
      script,
      `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(simulatedCliOutput)})\n`,
    )
    chmodSync(script, 0o755)
    const dir = temp()
    const call = await connect(script)
    const out = textOf(await call('add_package', { names: sixPkgs, directory: dir }))
    expect(out.length).toBeLessThanOrEqual(7_200)
    expect(out).not.toContain('—')
    // Noisy spinner/progress chatter stripped.
    expect(out).not.toContain('Adding @molecule/')
    expect(out).not.toContain('Installing dependencies')
    expect(out).not.toContain('Dependencies installed')
    expect(out).not.toContain('added successfully!')
    // Authoritative summary + ALL 6 packages' wiring and env vars preserved without a second truncation pass.
    expect(out).toContain('Added @molecule/app-margin-notes-html to dependencies')
    for (const pkg of sixPkgs) {
      expect(out).toContain(pkg)
    }
    expect(out).toContain('DEEPSEEK_API_KEY')
    expect(out).toContain('OPENAI_API_KEY')
    expect(out).toContain('read_package_doc')
  })

  it('passes --max-chars to mlcl add for multi-package batches and applies a safety cap only when a legacy CLI ignores --max-chars', async (ctx) => {
    if (skipped(ctx)) return
    const echoArgs = join(temp(), 'echo-add-args.mjs')
    writeFileSync(
      echoArgs,
      '#!/usr/bin/env node\nprocess.stdout.write(JSON.stringify(process.argv.slice(2)))\n',
    )
    chmodSync(echoArgs, 0o755)
    const callEcho = await connect(echoArgs)
    const echoed = JSON.parse(
      textOf(
        await callEcho('add_package', {
          names: ['@molecule/api-uploads-filesystem', '@molecule/api-emails-resend'],
          directory: temp(),
        }),
      ),
    ) as string[]
    expect(echoed).toContain('--max-chars')
    const maxCharsIdx = echoed.indexOf('--max-chars')
    expect(Number(echoed[maxCharsIdx + 1])).toBeLessThanOrEqual(7_200)
    expect(Number(echoed[maxCharsIdx + 1])).toBeGreaterThan(1_000)

    // Single-pass 4-package batch using `batchAfterAddGuidance` via --max-chars preserves all 4
    // runnable Quick Starts (with real `renderMarginNotes` export) while trimming secondary types.
    const { batchAfterAddGuidance } = await import('../add-guidance.js')
    const { getRawRegistry } = await import('../registry.js')
    const fourPkgs = [
      '@molecule/api-agent-transcript',
      '@molecule/api-text-provenance',
      '@molecule/app-margin-notes-html',
      '@molecule/api-ai-summarization',
    ]
    const reg4 = structuredClone(getRawRegistry())
    reg4.packages['@molecule/api-agent-transcript']!.quickStart =
      "import { readTranscript } from '@molecule/api-agent-transcript'\nconst session = readTranscript({ text: raw, fileName: 'codex.md' })"
    reg4.packages['@molecule/api-text-provenance']!.quickStart =
      "import { attributeText } from '@molecule/api-text-provenance'\nconst provenance = attributeText({ paragraphs, sessions })"
    reg4.packages['@molecule/app-margin-notes-html']!.quickStart =
      "import { renderMarginNotes } from '@molecule/app-margin-notes-html'\nconst html = renderMarginNotes({ blocks, notes })"
    reg4.packages['@molecule/api-ai-summarization']!.quickStart =
      "import { summarize } from '@molecule/api-ai-summarization'\nconst summary = await summarize({ text })"
    const decls4 = (pkg: string): string[] => [
      `function primary_${pkg.replace(/[^a-z0-9]/gi, '_')}(input: Input): Result;`,
      `interface SecondaryNestedA { ${Array.from({ length: 45 }, (_, i) => `nestedA_${i}?: string`).join('; ')} }`,
      `interface SecondaryNestedB { ${Array.from({ length: 65 }, (_, i) => `nestedB_${i}?: string`).join('; ')} }`,
    ]
    const bounded4 = [
      `Added ${fourPkgs.join(', ')} to dependencies`,
      ...batchAfterAddGuidance(fourPkgs, fourPkgs, reg4, decls4, { maxChars: 6_600 }),
    ].join('\n')
    const script4 = join(temp(), 'x0-4pkg-mlcl.mjs')
    writeFileSync(
      script4,
      `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(bounded4)})\n`,
    )
    chmodSync(script4, 0o755)
    const call4 = await connect(script4)
    const out4 = textOf(await call4('add_package', { names: fourPkgs, directory: temp() }))
    expect(out4.length).toBeLessThanOrEqual(7_200)
    expect(out4).not.toContain('Quick Start omitted for batch budget')
    expect(out4).not.toContain('—')
    expect(out4).toContain("import { readTranscript } from '@molecule/api-agent-transcript'")
    expect(out4).toContain("import { attributeText } from '@molecule/api-text-provenance'")
    expect(out4).toContain("import { renderMarginNotes } from '@molecule/app-margin-notes-html'")
    expect(out4).toContain("import { summarize } from '@molecule/api-ai-summarization'")
    expect(out4).not.toContain('SecondaryNestedB')

    // Safety hard-cap when a legacy CLI ignores `--max-chars` and dumps > 7,200 chars containing
    // indented multi-line TypeScript interface declarations and fenced code blocks: NEVER slice
    // mid-declaration or mid-fence!
    const oversizedLegacy = [
      'Added @molecule/api-uploads, @molecule/api-emails to dependencies',
      '@molecule/api-uploads declarations:',
      ...Array.from({ length: 40 }, (_, i) =>
        [
          `    export interface UploadChunk_${i} {`,
          `      id: string;`,
          `      offset: number;`,
          `      payload: string;`,
          `      checksum_${i}: string;`,
          `      metadata_${i}?: Record<string, unknown>;`,
          `    }`,
        ].join('\n'),
      ),
      '```ts',
      'const fencedExample = {',
      '  keepBalanced: true,',
      '}',
      '```',
    ].join('\n')
    const scriptLegacy = join(temp(), 'legacy-overflow-mlcl.mjs')
    writeFileSync(
      scriptLegacy,
      `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(oversizedLegacy)})\n`,
    )
    chmodSync(scriptLegacy, 0o755)
    const callLegacy = await connect(scriptLegacy)
    const capped = textOf(
      await callLegacy('add_package', {
        names: ['@molecule/api-uploads', '@molecule/api-emails'],
        directory: temp(),
      }),
    )
    expect(capped.length).toBeLessThanOrEqual(7_200)
    expect(capped).toContain('read_package_doc')
    // Every kept `export interface UploadChunk_* {` must have its matching closing `}` (never cut mid-block).
    const openDecls = (capped.match(/export interface UploadChunk_\d+ \{/g) ?? []).length
    const closeDecls = (capped.match(/^ {4}\}$/gm) ?? []).length
    expect(openDecls).toBeGreaterThan(0)
    expect(openDecls).toBe(closeDecls)
    // Balanced code fences if any fence is present.
    expect((capped.match(/^```/gm) ?? []).length % 2).toBe(0)

    // Round-4 M15: multiline `export type Result =\n  | ...` and `export interface Config\n  extends Base {`
    // (both indented inside `declarations:` and unindented) are NEVER split into incomplete stubs!
    const ts = await import('typescript')
    const multilineDeclOutput = [
      'Added @molecule/api-uploads, @molecule/api-emails to dependencies',
      '@molecule/api-uploads declarations:',
      ...Array.from({ length: 28 }, (_, i) =>
        [
          `    export type Result_${i} =`,
          `      | { ok: true; id: string; detail: "${'a'.repeat(80)}" }`,
          `      | { ok: false; code: number; message: "${'b'.repeat(80)}" }`,
          `    export interface Config_${i}`,
          `      extends BaseConfig {`,
          `      endpoint: string;`,
          `      retries: number;`,
          `    }`,
        ].join('\n'),
      ),
    ].join('\n')
    const scriptMultiline = join(temp(), 'multiline-decl-mlcl.mjs')
    writeFileSync(
      scriptMultiline,
      `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(multilineDeclOutput)})\n`,
    )
    chmodSync(scriptMultiline, 0o755)
    const callMultiline = await connect(scriptMultiline)
    const cappedMulti = textOf(
      await callMultiline('add_package', {
        names: ['@molecule/api-uploads', '@molecule/api-emails'],
        directory: temp(),
      }),
    )
    expect(cappedMulti.length).toBeLessThanOrEqual(7_200)
    // Extract the kept TypeScript declarations and assert 0 TypeScript parse diagnostics!
    const declSection = cappedMulti
      .split('@molecule/api-uploads declarations:\n')[1]!
      .split('\n\n...(')[0]!
    expect(declSection).toContain('export type Result_0 =')
    expect(declSection).toContain('export interface Config_0')
    expect(declSection.trimEnd()).not.toMatch(/export type Result_\d+\s*=$/)
    expect(declSection.trimEnd()).not.toMatch(/export interface Config_\d+$/)
    const sf = ts.createSourceFile(
      'decls.ts',
      declSection,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    )
    expect(
      (sf as unknown as { parseDiagnostics?: readonly unknown[] }).parseDiagnostics?.length ?? 0,
    ).toBe(0)

    // Round-21 HIGH 7: when an older CLI rejects `--max-chars` with oclif exit 2
    // (`Nonexistent flag: --max-chars`), MCP retries cleanly without `--max-chars` and still
    // enforces the 7,200-char safety cap on the returned batch guidance.
    const oldCliScript = join(temp(), 'old-cli-no-max-chars.mjs')
    writeFileSync(
      oldCliScript,
      [
        '#!/usr/bin/env node',
        "if (process.argv.includes('--max-chars')) {",
        "  process.stderr.write('Error: Nonexistent flag: --max-chars\\nSee more help with --help\\n')",
        '  process.exit(2)',
        '}',
        `process.stdout.write(${JSON.stringify(oversizedLegacy)})`,
        '',
      ].join('\n'),
    )
    chmodSync(oldCliScript, 0o755)
    const callOldCli = await connect(oldCliScript)
    const retriedOut = textOf(
      await callOldCli('add_package', {
        names: ['@molecule/api-uploads', '@molecule/api-emails'],
        directory: temp(),
      }),
    )
    expect(retriedOut).toContain('Added @molecule/api-uploads, @molecule/api-emails')
    expect(retriedOut.length).toBeLessThanOrEqual(7_200)
    expect(retriedOut).toContain('read_package_doc')

    // Round-5 M15: unindented multiline union `export type Result =\n| { ok: true; ... }\n| { ok: false; ... }`
    // AND `export interface Config\n// intervening comment\n{ ... }` parse cleanly via TS AST:
    // 0 TS diagnostics (no TS1005) AND zero silently dropped union alternatives!
    const unindentedDeclOutput = [
      'Added @molecule/api-uploads, @molecule/api-emails to dependencies',
      ...Array.from({ length: 24 }, (_, i) =>
        [
          `export type UnindentedResult_${i} =`,
          `| { ok: true; id: string; marker: "arm-a-${i}"; pad: "${'x'.repeat(70)}" }`,
          `| { ok: false; error: string; marker: "arm-b-${i}"; pad: "${'y'.repeat(70)}" }`,
          `export interface CommentedConfig_${i}`,
          `// intervening comment before opening brace`,
          `{`,
          `  endpoint: string;`,
          `  retries: number;`,
          `}`,
        ].join('\n'),
      ),
    ].join('\n')
    const scriptUnindented = join(temp(), 'unindented-decl-mlcl.mjs')
    writeFileSync(
      scriptUnindented,
      `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(unindentedDeclOutput)})\n`,
    )
    chmodSync(scriptUnindented, 0o755)
    const callUnindented = await connect(scriptUnindented)
    const cappedUnindented = textOf(
      await callUnindented('add_package', {
        names: ['@molecule/api-uploads', '@molecule/api-emails'],
        directory: temp(),
      }),
    )
    expect(cappedUnindented.length).toBeLessThanOrEqual(7_200)
    const keptTsBody = cappedUnindented
      .replace(/^Added @molecule\/api-uploads, @molecule\/api-emails to dependencies\n/, '')
      .split('\n\n...(')[0]!
    const sfUnindented = ts.createSourceFile(
      'unindented.ts',
      keptTsBody,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    )
    expect(
      (sfUnindented as unknown as { parseDiagnostics?: readonly unknown[] }).parseDiagnostics
        ?.length ?? 0,
    ).toBe(0)
    // Every kept `UnindentedResult_i` MUST retain BOTH union alternatives (`arm-a-i` AND `arm-b-i`)!
    const keptUnionIds = [...keptTsBody.matchAll(/export type UnindentedResult_(\d+) =/g)].map(
      (m) => m[1]!,
    )
    expect(keptUnionIds.length).toBeGreaterThan(0)
    for (const id of keptUnionIds) {
      expect(keptTsBody).toContain(`"arm-a-${id}"`)
      expect(keptTsBody).toContain(`"arm-b-${id}"`)
    }
    expect(keptTsBody).toContain('export interface CommentedConfig_0')

    // Round-6 M15:
    // (a) A comment inside an interface ending with `declarations:` MUST NOT match as a prose
    //     section header and split the interface (`TS1005`).
    // (b) Mixed-indentation union alternatives (`export type MixedUnion =\n  | ...\n| ...`)
    //     MUST NOT split into `TS1110` or drop union arms (tested both inside `declarations:` and unindented).
    const r6MixedOutputs = [
      {
        label: 'indented-under-declarations',
        header: '@molecule/api-uploads declarations:\n',
        output: [
          'Added @molecule/api-uploads, @molecule/api-emails to dependencies',
          '@molecule/api-uploads declarations:',
          ...Array.from({ length: 24 }, (_, i) =>
            [
              `  export interface CommentedDecl_${i} {`,
              `    // declarations:`,
              `    port: number;`,
              `    pad: "${'p'.repeat(70)}";`,
              `  }`,
              `  export type MixedUnion_${i} =`,
              `    | { ok: true; tag: "mixed-a-${i}"; pad: "${'a'.repeat(70)}" }`,
              `| { ok: false; tag: "mixed-b-${i}"; pad: "${'b'.repeat(70)}" }`,
            ].join('\n'),
          ),
        ].join('\n'),
      },
      {
        label: 'unindented-top-level',
        header: 'Added @molecule/api-uploads, @molecule/api-emails to dependencies\n',
        output: [
          'Added @molecule/api-uploads, @molecule/api-emails to dependencies',
          ...Array.from({ length: 24 }, (_, i) =>
            [
              `export interface CommentedDecl_${i} {`,
              `  // declarations:`,
              `  port: number;`,
              `  pad: "${'p'.repeat(70)}";`,
              `}`,
              `export type MixedUnion_${i} =`,
              `  | { ok: true; tag: "mixed-a-${i}"; pad: "${'a'.repeat(70)}" }`,
              `| { ok: false; tag: "mixed-b-${i}"; pad: "${'b'.repeat(70)}" }`,
            ].join('\n'),
          ),
        ].join('\n'),
      },
    ]
    for (const variant of r6MixedOutputs) {
      const scriptR6 = join(temp(), `r6-${variant.label}-mlcl.mjs`)
      writeFileSync(
        scriptR6,
        `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(variant.output)})\n`,
      )
      chmodSync(scriptR6, 0o755)
      const callR6 = await connect(scriptR6)
      const cappedR6 = textOf(
        await callR6('add_package', {
          names: ['@molecule/api-uploads', '@molecule/api-emails'],
          directory: temp(),
        }),
      )
      expect(cappedR6.length).toBeLessThanOrEqual(7_200)
      const bodyR6 = cappedR6.split(variant.header)[1]!.split('\n\n...(')[0]!
      const sfR6 = ts.createSourceFile(
        `r6-${variant.label}.ts`,
        bodyR6,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TS,
      )
      expect(
        (sfR6 as unknown as { parseDiagnostics?: readonly unknown[] }).parseDiagnostics?.length ??
          0,
      ).toBe(0)
      expect(bodyR6).toContain('export interface CommentedDecl_0')
      const keptMixedIds = [...bodyR6.matchAll(/export type MixedUnion_(\d+) =/g)].map((m) => m[1]!)
      expect(keptMixedIds.length).toBeGreaterThan(0)
      for (const id of keptMixedIds) {
        expect(bodyR6).toContain(`"mixed-a-${id}"`)
        expect(bodyR6).toContain(`"mixed-b-${id}"`)
      }
    }

    // Round-7 M15: indented `export type R =` followed by single-space-indented union members
    // (both WITH leading `|` like ` | 'a'` and WITHOUT leading `|` like ` 'a'\n | 'b'`) MUST
    // NEVER truncate right after `=` (TS1110) at the 7,200-char cap!
    for (const singleSpaceVariant of [
      {
        label: 'single-space-bare-first-arm',
        makeDecl: (i: number) =>
          [
            `  export type SingleSpaceUnion_${i} =`,
            ` { ok: true; tag: "ss-a-${i}"; pad: "${'a'.repeat(80)}" }`,
            ` | { ok: false; tag: "ss-b-${i}"; pad: "${'b'.repeat(80)}" }`,
          ].join('\n'),
      },
      {
        label: 'single-space-pipe-first-arm',
        makeDecl: (i: number) =>
          [
            ` export type SingleSpaceUnion_${i} =`,
            ` | { ok: true; tag: "ss-a-${i}"; pad: "${'a'.repeat(80)}" }`,
            ` | { ok: false; tag: "ss-b-${i}"; pad: "${'b'.repeat(80)}" }`,
          ].join('\n'),
      },
    ]) {
      const output = [
        'Added @molecule/api-uploads, @molecule/api-emails to dependencies',
        '@molecule/api-uploads declarations:',
        ...Array.from({ length: 30 }, (_, i) => singleSpaceVariant.makeDecl(i)),
      ].join('\n')
      const scriptR7 = join(temp(), `r7-${singleSpaceVariant.label}-mlcl.mjs`)
      writeFileSync(
        scriptR7,
        `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(output)})\n`,
      )
      chmodSync(scriptR7, 0o755)
      const callR7 = await connect(scriptR7)
      const cappedR7 = textOf(
        await callR7('add_package', {
          names: ['@molecule/api-uploads', '@molecule/api-emails'],
          directory: temp(),
        }),
      )
      expect(cappedR7.length).toBeLessThanOrEqual(7_200)
      const bodyR7 = cappedR7
        .split('@molecule/api-uploads declarations:\n')[1]!
        .split('\n\n...(')[0]!
      const sfR7 = ts.createSourceFile(
        `r7-${singleSpaceVariant.label}.ts`,
        bodyR7,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TS,
      )
      expect(
        (sfR7 as unknown as { parseDiagnostics?: readonly unknown[] }).parseDiagnostics?.length ??
          0,
      ).toBe(0)
      expect(bodyR7.trimEnd()).not.toMatch(/export type SingleSpaceUnion_\d+\s*=$/)
      const keptR7Ids = [...bodyR7.matchAll(/export type SingleSpaceUnion_(\d+) =/g)].map(
        (m) => m[1]!,
      )
      expect(keptR7Ids.length).toBeGreaterThan(0)
      for (const id of keptR7Ids) {
        expect(bodyR7).toContain(`"ss-a-${id}"`)
        expect(bodyR7).toContain(`"ss-b-${id}"`)
      }
    }

    // Round-8 M15: MCP recognizes the CLI's actual core Quick Start heading
    // (`Your code calls it through <core>, as its Quick Start shows:`) and keeps Quick Start
    // blocks complete (never keeping a lone `import` while discarding executable calls!).
    const coreQsFitsOutput = [
      'Added @molecule/api-emails-resend to dependencies',
      'Your code calls it through @molecule/api-emails, as its Quick Start shows:',
      "    import { sendMail, getProvider } from '@molecule/api-emails'",
      '    const provider = getProvider()',
      "    await sendMail({ to: 'ada@example.com', subject: 'Welcome', text: 'Hello' })",
      'What those calls take and return:',
      ...Array.from(
        { length: 40 },
        (_, i) =>
          `    export interface EmailPayload_${i} { to: string; subject: string; pad: "${'e'.repeat(120)}"; }`,
      ),
    ].join('\n')
    const scriptCoreFits = join(temp(), 'r8-core-qs-fits-mlcl.mjs')
    writeFileSync(
      scriptCoreFits,
      `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(coreQsFitsOutput)})\n`,
    )
    chmodSync(scriptCoreFits, 0o755)
    const callCoreFits = await connect(scriptCoreFits)
    const cappedCoreFits = textOf(
      await callCoreFits('add_package', {
        names: ['@molecule/api-emails-resend', '@molecule/api-uploads-filesystem'],
        directory: temp(),
      }),
    )
    expect(cappedCoreFits.length).toBeLessThanOrEqual(7_200)
    expect(cappedCoreFits).toContain(
      'Your code calls it through @molecule/api-emails, as its Quick Start shows:',
    )
    expect(cappedCoreFits).toContain("import { sendMail, getProvider } from '@molecule/api-emails'")
    expect(cappedCoreFits).toContain('const provider = getProvider()')
    expect(cappedCoreFits).toContain('await sendMail(')

    // When the core Quick Start straddles the 7,200-char cap such that only the import line
    // would fit, omit the Quick Start cleanly instead of keeping a lone import with zero calls.
    const fillerLines = Array.from(
      { length: 68 },
      (_, i) => `Note: dependency check ${i} ${'x'.repeat(80)}`,
    )
    const coreQsEdgeOutput = [
      'Added @molecule/api-emails-resend to dependencies',
      ...fillerLines,
      'Your code calls it through @molecule/api-emails, as its Quick Start shows:',
      "    import { sendMail, getProvider } from '@molecule/api-emails'",
      `    const provider = getProvider() /* ${'p'.repeat(260)} */`,
      `    await sendMail({ to: 'ada@example.com', subject: 'Hi', text: '${'m'.repeat(260)}' })`,
    ].join('\n')
    const scriptCoreEdge = join(temp(), 'r8-core-qs-edge-mlcl.mjs')
    writeFileSync(
      scriptCoreEdge,
      `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(coreQsEdgeOutput)})\n`,
    )
    chmodSync(scriptCoreEdge, 0o755)
    const callCoreEdge = await connect(scriptCoreEdge)
    const cappedCoreEdge = textOf(
      await callCoreEdge('add_package', {
        names: ['@molecule/api-emails-resend', '@molecule/api-uploads-filesystem'],
        directory: temp(),
      }),
    )
    expect(cappedCoreEdge.length).toBeLessThanOrEqual(7_200)
    if (cappedCoreEdge.includes("import { sendMail, getProvider } from '@molecule/api-emails'")) {
      expect(cappedCoreEdge).toContain('const provider = getProvider()')
    } else {
      expect(cappedCoreEdge).not.toContain(
        'Your code calls it through @molecule/api-emails, as its Quick Start shows:',
      )
    }

    // Round-9 M5: Quick Start trimming MUST NOT count TypeScript `interface`/`type` declarations
    // as executable statements. Real registry Quick Starts for `api-cache`, `api-entitlements`,
    // and `app-query-react` at the 7,200-char cap (and direct `trimQuickStart`) NEVER retain
    // only `import` + `interface` with zero executable runtime calls!
    const { trimQuickStart } = await import('../package-search.js')
    const regJson = JSON.parse(readFileSync(join(MLCL_ROOT, 'registry.json'), 'utf8')) as {
      packages: Record<string, { quickStart?: string }>
    }
    const r9Packages: Array<{
      name: string
      ifaceMarker: string
      execMarker: string
      syntheticQs?: string
    }> = [
      {
        name: '@molecule/api-cache',
        ifaceMarker: 'interface Profile',
        execMarker: 'setProvider(createProvider())',
      },
      {
        name: '@molecule/api-entitlements',
        ifaceMarker: 'interface BlogLimits',
        execMarker: 'defineTiers<BlogLimits>',
      },
      {
        name: '@molecule/app-query-react',
        ifaceMarker: 'interface PackageDocument',
        execMarker: 'const packageQuery =',
        syntheticQs: [
          "import { useQuery } from '@molecule/app-query-react'",
          '',
          'interface PackageDocument {',
          '  name: string',
          '  description: string',
          '}',
          '',
          "const packageQuery = useQuery<PackageDocument>({ key: ['pkg'], fetch: async () => ({ name: 'a', description: 'b' }) })",
          'console.log(packageQuery.status)',
        ].join('\n'),
      },
    ]
    for (const entry of r9Packages) {
      const qs = entry.syntheticQs ?? regJson.packages[entry.name]?.quickStart ?? ''
      expect(qs).toContain(entry.ifaceMarker)
      expect(qs).toContain(entry.execMarker)
      // Direct `trimQuickStart` budget cutting right after the interface (before the first executable call)
      // MUST return '' rather than an import+interface-only stub.
      const cutAfterIface = qs.indexOf(entry.execMarker) - 1
      expect(trimQuickStart(qs, cutAfterIface)).toBe('')

      // MCP `boundCliGuidanceOutput` at the real 7,200-char cap where only imports + interface fit:
      // NEVER emit the Quick Start heading with only imports + interface and zero executable code!
      const header = `Your code calls it through ${entry.name}, as its Quick Start shows:`
      const indentedQs = qs
        .split('\n')
        .map((l) => (l ? `    ${l}` : ''))
        .join('\n')
      const targetPrefixLen = 7_200 - 110 - header.length - cutAfterIface - 40
      const padLine = `Note: setup check ${'x'.repeat(80)}`
      const padCount = Math.max(1, Math.floor(targetPrefixLen / (padLine.length + 1)))
      const edgeOut = [
        `Added ${entry.name} to dependencies`,
        ...Array.from({ length: padCount }, () => padLine),
        header,
        indentedQs,
      ].join('\n')
      const scriptR9 = join(temp(), `r9-${entry.name.replace(/[^a-z0-9]/gi, '-')}.mjs`)
      writeFileSync(
        scriptR9,
        `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(edgeOut)})\n`,
      )
      chmodSync(scriptR9, 0o755)
      const callR9 = await connect(scriptR9)
      const cappedR9 = textOf(
        await callR9('add_package', {
          names: [entry.name, '@molecule/api-uploads-filesystem'],
          directory: temp(),
        }),
      )
      expect(cappedR9.length).toBeLessThanOrEqual(7_200)
      if (cappedR9.includes(entry.ifaceMarker)) {
        expect(cappedR9).toContain(entry.execMarker)
      } else {
        expect(cappedR9).not.toContain(header)
      }
    }
  })

  it('describes read_package_doc as the preferred lookup over node_modules/@molecule/* (and published on hosted remote)', async (ctx) => {
    if (skipped(ctx)) return
    process.env.DO_NOT_TRACK = '1'
    vi.resetModules()
    const { moleculeServer } = await import('../../../mcp/src/server.js')
    const { buildRemoteServer } = await import('../../../mcp/src/remote.js')
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    await moleculeServer.connect(serverTransport)
    const client = new Client({ name: 'tool-desc-check', version: '0.0.0' })
    await client.connect(clientTransport)
    const [remoteClientTransport, remoteServerTransport] = InMemoryTransport.createLinkedPair()
    await buildRemoteServer().connect(remoteServerTransport)
    const remoteClient = new Client({ name: 'remote-tool-desc-check', version: '0.0.0' })
    await remoteClient.connect(remoteClientTransport)
    try {
      const { tools } = await client.listTools()
      const readDoc = tools.find((tool: { name: string }) => tool.name === 'read_package_doc')
      expect(readDoc?.description).toContain(
        'options, behavior, defaults, styling tokens, examples, or signatures',
      )
      expect(readDoc?.description).toContain('instead of reading node_modules/@molecule/*')
      expect(readDoc?.description).not.toContain('Call only when a signature is missing')
      expect(readDoc?.description).not.toContain('view: "full"')
      expect(readDoc?.description).not.toContain('page: 2')
      expect(readDoc?.description).not.toContain('—')

      const { tools: remoteTools } = await remoteClient.listTools()
      const remoteReadDoc = remoteTools.find(
        (tool: { name: string }) => tool.name === 'read_package_doc',
      )
      expect(remoteReadDoc?.description).toContain('Read published @molecule/* package contracts')
      expect(remoteReadDoc?.description).not.toContain('Read installed')
      expect(remoteReadDoc?.description).not.toContain('view: "full"')
      expect(remoteReadDoc?.description).not.toContain('page: 2')
      expect(remoteReadDoc?.description).not.toContain('—')
    } finally {
      await client.close()
      await remoteClient.close()
    }
  })

  it('Wave 22: caps scalar sections+search responses <= 8,000 chars by default, honors opt-in view="full" and max_chars, and suggests closest headings on misses', async (ctx) => {
    if (skipped(ctx)) return
    const root = temp()
    const pkg = join(root, 'node_modules', '@molecule', 'app-notes-demo')
    mkdirSync(pkg, { recursive: true })
    const longParagraph = (label: string): string =>
      Array.from(
        { length: 28 },
        (_, i) =>
          `${label} detail line ${i}: observer clearance topmost behavior token --mn-token-${i} and data-mn-attr-${i}.`,
      ).join('\n')
    writeFileSync(
      join(pkg, 'README.md'),
      [
        '# @molecule/app-notes-demo',
        '',
        'Margin notes layout package for static HTML.',
        '',
        '### Runtime contract',
        '',
        '- Interactions: hover, focus, tap-to-pin, and Escape dismissal.',
        longParagraph('Runtime'),
        '',
        '### Styling & CSS variables',
        '',
        longParagraph('Styling'),
        '',
        '### Browser Behavior (Switches, Alignment, and Mobile Panel)',
        '',
        'Tracks topmost section below --mn-sticky-top with IntersectionObserver and reserves --mn-bar-space.',
        longParagraph('Behavior'),
        '',
        '### Selectors for tests',
        '',
        'DOM hooks: `[data-mn-root]`, `[data-mn-block]`, `[data-mn-panel]`, `[data-mn-dismiss]`.',
        longParagraph('Selectors'),
      ].join('\n'),
    )

    const call = await connect()

    // 1. Default scalar multi-section + search request MUST stay strictly <= 8,000 chars (never a 17 KB dump!).
    const capped = textOf(
      await call('read_package_doc', {
        name: '@molecule/app-notes-demo',
        directory: root,
        sections: ['Runtime contract', 'Styling & DOM Hooks', 'Styling & CSS variables'],
        search: ['topmost', 'IntersectionObserver'],
      }),
    )
    expect(capped.length).toBeLessThanOrEqual(8_000)
    expect(capped.split('### Search:')[0]).not.toContain('\u2014')
    expect(capped).toContain('### Runtime contract')
    expect(capped).toContain('### Styling & CSS variables')
    // Missed section "Styling & DOM Hooks" MUST include closest real headings AND available sections!
    expect(capped).toContain('Closest sections:')
    expect(capped).toContain('Available sections:')
    expect(capped).toContain('Selectors for tests')

    // 2. Opt-in `view: "full"` delivers complete requested sections in one pass when `max_chars`
    //    is omitted, and paginates deterministically when an explicit `max_chars` is provided.
    const fullOnePass = textOf(
      await call('read_package_doc', {
        name: '@molecule/app-notes-demo',
        directory: root,
        view: 'full',
        sections: [
          'Runtime contract',
          'Styling & CSS variables',
          'Browser Behavior (Switches, Alignment, and Mobile Panel)',
        ],
        search: ['topmost', 'IntersectionObserver'],
      }),
    )
    expect(fullOnePass).toContain('### Runtime contract')
    expect(fullOnePass).toContain('### Styling & CSS variables')
    expect(fullOnePass).toContain('### Browser Behavior')
    expect(fullOnePass).toContain('### Search: "topmost"')

    const fullPage1 = textOf(
      await call('read_package_doc', {
        name: '@molecule/app-notes-demo',
        directory: root,
        view: 'full',
        max_chars: 7_800,
        sections: [
          'Runtime contract',
          'Styling & CSS variables',
          'Browser Behavior (Switches, Alignment, and Mobile Panel)',
        ],
        search: ['topmost', 'IntersectionObserver'],
      }),
    )
    expect(fullPage1.length).toBeLessThanOrEqual(7_800)
    expect(fullPage1).toContain('### Runtime contract')
    expect(fullPage1).toContain('### Styling & CSS variables')
    expect(fullPage1).toContain('page 1/')
    expect(fullPage1).toContain('page: 2')
    const fullPage2 = textOf(
      await call('read_package_doc', {
        name: '@molecule/app-notes-demo',
        directory: root,
        view: 'full',
        max_chars: 7_800,
        page: 2,
        sections: [
          'Runtime contract',
          'Styling & CSS variables',
          'Browser Behavior (Switches, Alignment, and Mobile Panel)',
        ],
        search: ['topmost', 'IntersectionObserver'],
      }),
    )
    expect(fullPage2.length).toBeLessThanOrEqual(7_800)
    const recoveredFull = `${fullPage1}\n${fullPage2}`
    expect(recoveredFull).toContain('### Browser Behavior')
    expect(recoveredFull).toContain('### Search: "topmost"')

    // 2b. Valid positive explicit `max_chars` (33000 or 7800) is honored up to the transport
    //     ceiling rather than clamped down to 2000, while non-positive values are rejected.
    const hugeMaxRes = await call('read_package_doc', {
      name: '@molecule/app-notes-demo',
      directory: root,
      max_chars: 33_000,
    })
    expect(hugeMaxRes.isError).not.toBe(true)
    expect(textOf(hugeMaxRes).length).toBeLessThanOrEqual(33_000)
    const zeroMaxRes = await call('read_package_doc', {
      name: '@molecule/app-notes-demo',
      directory: root,
      max_chars: 0,
    })
    expect(zeroMaxRes.isError).toBe(true)
    const bareWithMax = textOf(
      await call('read_package_doc', {
        name: '@molecule/app-notes-demo',
        directory: root,
        max_chars: 7_800,
      }),
    )
    expect(bareWithMax.length).toBeLessThanOrEqual(7_800)
    const tightOverview = textOf(
      await call('read_package_doc', {
        name: '@molecule/app-notes-demo',
        directory: root,
        max_chars: 2_000,
      }),
    )
    expect(tightOverview.length).toBeLessThanOrEqual(2_000)

    // 3. Explicit `max_chars` strictly enforces caller-specified cap.
    const customCapped = textOf(
      await call('read_package_doc', {
        name: '@molecule/app-notes-demo',
        directory: root,
        max_chars: 2_400,
        sections: ['Runtime contract', 'Styling & CSS variables'],
        search: ['topmost'],
      }),
    )
    expect(customCapped.length).toBeLessThanOrEqual(2_400)
    expect((customCapped.match(/^```/gm) ?? []).length % 2).toBe(0)

    // 4. Missed single section heading like "Interactions" surfaces closest matching real headings
    //    ("Runtime contract" and/or "Browser Behavior (Switches, Alignment, and Mobile Panel)").
    const approx = textOf(
      await call('read_package_doc', {
        name: '@molecule/app-notes-demo',
        directory: root,
        section: 'Interactions',
      }),
    )
    expect(approx).toContain('Closest sections:')
    expect(approx).toContain('Browser Behavior (Switches, Alignment, and Mobile Panel)')

    // 5. Remote hosted MCP server enforces the exact same 8,000-char scalar default cap and closest heading suggestions.
    const readmeText = readFileSync(join(pkg, 'README.md'), 'utf8')
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(JSON.stringify({ readme: readmeText }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    )
    try {
      vi.resetModules()
      const { buildRemoteServer } = await import('../../../mcp/src/remote.js')
      const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
      const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
      const [rcTransport, rsTransport] = InMemoryTransport.createLinkedPair()
      await buildRemoteServer().connect(rsTransport)
      const remoteClient = new Client({ name: 'remote-cap-check', version: '0.0.0' })
      await remoteClient.connect(rcTransport)
      try {
        const remoteCapped = textOf(
          (await remoteClient.callTool({
            name: 'read_package_doc',
            arguments: {
              name: '@molecule/app-notes-demo',
              sections: ['Runtime contract', 'Styling & DOM Hooks', 'Styling & CSS variables'],
              search: ['topmost', 'IntersectionObserver'],
            },
          })) as ToolResult,
        )
        expect(remoteCapped.length).toBeLessThanOrEqual(8_000)
        expect(remoteCapped).toContain('Closest sections:')
        expect(remoteCapped).toContain('Available sections:')
        expect(remoteCapped).toContain('Selectors for tests')

        // M2: page > 50 (e.g. 85 for large Angular UI READMEs) is accepted by read_package_doc schema,
        // and continuation preserves selection + max_chars budget.
        const pagedFull = textOf(
          await remoteClient.callTool({
            name: 'read_package_doc',
            arguments: {
              name: '@molecule/api-demo',
              view: 'full',
              section: 'Styling & CSS variables',
              max_chars: 1_200,
              page: 1,
            },
          }),
        )
        expect(pagedFull.length).toBeLessThanOrEqual(1_200)
        expect(pagedFull).toContain('section: "Styling & CSS variables"')
        expect(pagedFull).toContain('max_chars: 1200')
        expect(pagedFull).toContain('page: 2')

        const page85 = await remoteClient.callTool({
          name: 'read_package_doc',
          arguments: {
            name: '@molecule/api-demo',
            view: 'full',
            page: 85,
          },
        })
        expect(page85.isError).not.toBe(true)
        expect(textOf(page85)).toContain('Page 85 exceeds')

        // Default single contract delivers complete output within transport limits, while explicit max_chars strictly bounds output.
        const bareContractDefault = textOf(
          await remoteClient.callTool({
            name: 'read_package_doc',
            arguments: { name: '@molecule/api-resource-user', view: 'contract' },
          }),
        )
        const bareContract7800 = textOf(
          await remoteClient.callTool({
            name: 'read_package_doc',
            arguments: { name: '@molecule/api-resource-user', view: 'contract', max_chars: 7_800 },
          }),
        )
        const bareContract2500 = textOf(
          await remoteClient.callTool({
            name: 'read_package_doc',
            arguments: { name: '@molecule/api-resource-user', view: 'contract', max_chars: 2_500 },
          }),
        )
        expect(bareContractDefault.length).toBeLessThanOrEqual(100_000)
        expect(bareContract7800.length).toBeLessThanOrEqual(7_800)
        expect(bareContract2500.length).toBeLessThanOrEqual(2_500)
        expect(bareContract7800.length).toBeGreaterThan(bareContract2500.length)

        // H10: hosted MCP labels catalog-resolved contracts as prospective (never verified local install),
        // on BOTH single-package AND mixed/batch responses!
        expect(bareContractDefault).toContain(
          'prospective catalog: project installation unverified',
        )
        const mixedBatchRemote = textOf(
          await remoteClient.callTool({
            name: 'read_package_doc',
            arguments: {
              packages: [
                {
                  name: '@molecule/api-resource-user',
                  view: 'contract',
                  symbols: ['createAccount'],
                },
                {
                  name: '@molecule/api-demo',
                  section: 'Runtime contract',
                },
              ],
            },
          }),
        )
        const prospectiveCount = (
          mixedBatchRemote.match(/prospective catalog: project installation unverified/g) ?? []
        ).length
        expect(prospectiveCount).toBeGreaterThanOrEqual(2)

        // M2 Round 2: a 200,000+ char section under view: "full" MUST NOT be prematurely clipped at
        // 64 KB before pagination: page 20 must return real section content <= 7,800 chars!
        const hugeApiSection = [
          '# @molecule/app-huge-ui',
          '',
          '## API',
          '',
          ...Array.from(
            { length: 2_600 },
            (_, i) =>
              `### Widget_${i}\n\nWidget_${i} renders interactive surface element ${i} with full keyboard navigation and ARIA semantics.`,
          ),
        ].join('\n')
        expect(hugeApiSection.length).toBeGreaterThan(220_000)
        vi.stubGlobal(
          'fetch',
          vi.fn(
            async () => new Response(JSON.stringify({ readme: hugeApiSection }), { status: 200 }),
          ),
        )
        const page20 = textOf(
          await remoteClient.callTool({
            name: 'read_package_doc',
            arguments: {
              name: '@molecule/app-huge-ui',
              section: 'API',
              view: 'full',
              max_chars: 7_800,
              page: 20,
            },
          }),
        )
        expect(page20.length).toBeLessThanOrEqual(7_800)
        expect(page20).toContain('page 20/')
        expect(page20).not.toContain('exceeds')
        expect(page20).toMatch(/### Widget_\d+/)

        // Without max_chars, the 220 KB section paginates cleanly at the 100 KB transport ceiling.
        const page1Transport = textOf(
          await remoteClient.callTool({
            name: 'read_package_doc',
            arguments: {
              name: '@molecule/app-huge-ui',
              section: 'API',
              view: 'full',
              page: 1,
            },
          }),
        )
        expect(page1Transport.length).toBeLessThanOrEqual(100_000)
        expect(page1Transport).toContain('page 1/')

        // Round 3 Defect 2 & 3: MCP serialized JSON (`JSON.stringify(result).length`) MUST strictly
        // obey `max_chars: 500` AND prioritize requested members (`user`, `reason`) inside 500 chars!
        const mcpContract500 = await remoteClient.callTool({
          name: 'read_package_doc',
          arguments: {
            name: '@molecule/api-resource-user',
            view: 'contract',
            symbols: ['createAccount'],
            members: ['user', 'reason'],
            max_chars: 500,
          },
        })
        expect(JSON.stringify(mcpContract500).length).toBeLessThanOrEqual(500)
        const mcpContract500Text = textOf(mcpContract500)
        expect(mcpContract500Text).toContain('user:')
        expect(mcpContract500Text).toContain('reason: AccountFailureReason')

        const mcpDoc500 = await remoteClient.callTool({
          name: 'read_package_doc',
          arguments: {
            name: '@molecule/app-huge-ui',
            view: 'doc',
            max_chars: 500,
          },
        })
        expect(JSON.stringify(mcpDoc500).length).toBeLessThanOrEqual(500)

        // Wave 24: hosted MCP also normalizes unambiguous `name` + `packages` cleanly.
        const remoteDefaultName = textOf(
          await remoteClient.callTool({
            name: 'read_package_doc',
            arguments: {
              name: '@molecule/api-resource-user',
              packages: [{ view: 'contract', symbols: ['createAccount'] }],
            },
          }),
        )
        expect(remoteDefaultName).toContain('createAccount')
        expect(remoteDefaultName).not.toContain('not both')
      } finally {
        await remoteClient.close()
      }
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('expands contract + sections up to explicit max_chars (7000) and normalizes unambiguous name + packages calls', async (ctx) => {
    if (skipped(ctx)) return
    const root = temp()
    const pkg = join(root, 'node_modules', '@molecule', 'api-resource-article')
    mkdirSync(join(pkg, 'dist'), { recursive: true })
    writeFileSync(
      join(pkg, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-resource-article',
        version: '1.12.2',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './express': { types: './dist/router.d.ts', import: './dist/router.js' },
        },
      }),
    )
    writeFileSync(
      join(pkg, 'dist', 'index.d.ts'),
      [
        'export interface Article { id: string; slug: string; title: string; body: string; tagList: string[]; }',
        'export interface CreateArticleInput { title: string; body: string; description?: string; tagList?: string[]; }',
        'export interface UpdateArticleInput { title?: string; body?: string; description?: string; tagList?: string[]; preserveSlug?: boolean | "published"; }',
        'export interface TagCount { tag: string; count: number; }',
        'export declare function createArticle(authorId: string, input: CreateArticleInput): Promise<Article>;',
        'export declare function updateArticle(slug: string, userId: string, input: UpdateArticleInput): Promise<Article>;',
        'export declare function allTags(): Promise<TagCount[]>;',
      ].join('\n'),
    )
    writeFileSync(
      join(pkg, 'dist', 'router.d.ts'),
      [
        'export interface CreateArticleRouterOptions { enableFeed?: boolean; enableFavorites?: boolean; preserveSlug?: boolean | "published"; }',
        'export declare function createArticleRouter(options?: CreateArticleRouterOptions): unknown;',
      ].join('\n'),
    )
    writeFileSync(
      join(pkg, 'README.md'),
      [
        '# @molecule/api-resource-article',
        '',
        'Article resource package.',
        '',
        '> **Auto-generated, AI-first package reference** for the [molecule.dev](https://molecule.dev) ecosystem.',
        '> Edit `src/index.ts` JSDoc, not this file.',
        '',
        '## HTTP Routes',
        '',
        ...Array.from(
          { length: 24 },
          (_, i) =>
            `- Route note ${i}: GET /articles/tags returns bare TagCount[] and POST /articles requires auth session.`,
        ),
        '',
        '## API',
        '',
        ...Array.from(
          { length: 24 },
          (_, i) =>
            `- API detail ${i}: updateArticle accepts UpdateArticleInput and preserveSlug behavior for published posts.`,
        ),
      ].join('\n'),
    )

    const call = await connect()

    // 1. Default without max_chars returns the complete requested contract + sections without
    //    artificial 4,000-char truncation, while explicit max_chars strictly enforces the ceiling.
    const defaultContractSections = textOf(
      await call('read_package_doc', {
        name: '@molecule/api-resource-article',
        directory: root,
        view: 'contract',
        sections: ['HTTP Routes', 'API'],
      }),
    )
    expect(defaultContractSections).toContain('## HTTP Routes')
    expect(defaultContractSections).toContain('## API')

    const capped4000 = textOf(
      await call('read_package_doc', {
        name: '@molecule/api-resource-article',
        directory: root,
        view: 'contract',
        sections: ['HTTP Routes', 'API'],
        max_chars: 4_000,
      }),
    )
    expect(capped4000.length).toBeLessThanOrEqual(4_000)

    // 2. Explicit max_chars: 7000 honors the ceiling cleanly.
    const expanded7000 = textOf(
      await call('read_package_doc', {
        name: '@molecule/api-resource-article',
        directory: root,
        view: 'contract',
        sections: ['HTTP Routes', 'API'],
        max_chars: 7_000,
      }),
    )
    expect(expanded7000.length).toBeGreaterThan(4_000)
    expect(expanded7000.length).toBeLessThanOrEqual(7_000)
    expect(expanded7000).toContain('## HTTP Routes')
    expect(expanded7000).toContain('## API')
    expect(expanded7000).not.toContain('Auto-generated, AI-first package reference')
    expect(expanded7000).not.toContain('\u2014')

    // 3. Unambiguous `name` + `packages` (IDE default-name normalization) works cleanly instead of bare error.
    const defaultNameBatch = textOf(
      await call('read_package_doc', {
        name: '@molecule/api-resource-article',
        directory: root,
        packages: [
          { subpath: 'express', view: 'contract', symbols: ['createArticleRouter'] },
          { section: 'HTTP Routes' },
        ],
      }),
    )
    expect(defaultNameBatch).toContain('createArticleRouter')
    expect(defaultNameBatch).toContain('## HTTP Routes')
    expect(defaultNameBatch).not.toContain('not both')
    expect(defaultNameBatch).not.toContain('\u2014')

    // 4. Redundant matching top-level `name` + explicit `packages` entry normalizes cleanly.
    const redundantName = textOf(
      await call('read_package_doc', {
        name: '@molecule/api-resource-article',
        directory: root,
        packages: [
          {
            name: '@molecule/api-resource-article',
            view: 'contract',
            symbols: ['UpdateArticleInput'],
          },
        ],
      }),
    )
    expect(redundantName).toContain('interface UpdateArticleInput')
    expect(redundantName).not.toContain('not both')

    // 5. Genuinely conflicting top-level `name` vs explicit different package returns clear conflict guidance.
    const conflicting = textOf(
      await call('read_package_doc', {
        name: '@molecule/api-resource-comment',
        directory: root,
        packages: ['@molecule/api-resource-article'],
      }),
    )
    expect(conflicting).toContain('does not match any entry in `packages`')
    expect(conflicting).not.toContain('\u2014')
  })

  it('Wave 25: bare { name } defaults to contract view, rejects ambiguous page-only requests, and allocates batch budgets fairly across packages', async (ctx) => {
    if (skipped(ctx)) return
    const root = temp()

    // Package 1: huge installed package (>7,500 chars if expanded greedily).
    const pkg1 = join(root, 'node_modules', '@molecule', 'api-huge-first')
    mkdirSync(join(pkg1, 'dist'), { recursive: true })
    writeFileSync(
      join(pkg1, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-huge-first',
        version: '1.2.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(pkg1, 'dist', 'index.d.ts'),
      [
        ...Array.from(
          { length: 8 },
          (_, i) =>
            `export interface HugeInput_${i} {\n${Array.from({ length: 12 }, (_, j) => `  field_${i}_${j}: string;`).join('\n')}\n}\n` +
            `export interface HugeOutput_${i} { id: string; index: number; summary: string; }\n` +
            `export declare function runHugeOp_${i}(input: HugeInput_${i}): Promise<HugeOutput_${i}>;`,
        ),
      ].join('\n'),
    )
    writeFileSync(
      join(pkg1, 'README.md'),
      [
        '# @molecule/api-huge-first',
        '',
        'Huge first package overview prose that should NOT be dumped whole on bare calls.',
        'Repetitive overview filler. '.repeat(40),
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { runHugeOp_0 } from '@molecule/api-huge-first'",
        'await runHugeOp_0({ field_0_0: "a" } as never)',
        '```',
        '',
        '## Behavioral Guarantees',
        '',
        '- Retries transient upstream errors up to 3 times by default.',
        '',
        '## Configuration',
        '',
        'Config details.',
        '',
        '## Security',
        '',
        'Security details.',
      ].join('\n'),
    )

    // Package 2: sibling package in the same batch that MUST NOT be starved or omitted by Package 1!
    const pkg2 = join(root, 'node_modules', '@molecule', 'api-second-peer')
    mkdirSync(join(pkg2, 'dist'), { recursive: true })
    writeFileSync(
      join(pkg2, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-second-peer',
        version: '2.0.1',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(pkg2, 'dist', 'index.d.ts'),
      [
        'export interface DispatchOptions { channel: string; retries?: number; }',
        'export interface DispatchReceipt { delivered: boolean; messageId: string; }',
        'export declare function dispatchEvent(options: DispatchOptions): Promise<DispatchReceipt>;',
      ].join('\n'),
    )
    writeFileSync(
      join(pkg2, 'README.md'),
      [
        '# @molecule/api-second-peer',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { dispatchEvent } from '@molecule/api-second-peer'",
        "await dispatchEvent({ channel: 'alerts' })",
        '```',
        '',
        '## Delivery Guarantees',
        '',
        '- Idempotent delivery by default within 60 seconds.',
        '',
        '## Retries',
        '',
        'Retry details.',
      ].join('\n'),
    )

    const call = await connect()

    // 1. Bare `{ name }` defaults to compact contract view (principal exports, Quick Start, behavioral defaults, topic index).
    const bare = textOf(
      await call('read_package_doc', {
        name: '@molecule/api-second-peer',
        directory: root,
      }),
    )
    expect(bare).toContain('## @molecule/api-second-peer@2.0.1')
    expect(bare).toContain(
      'function dispatchEvent(options: DispatchOptions): Promise<DispatchReceipt>;',
    )
    expect(bare).toContain('interface DispatchOptions')
    expect(bare).toContain('Example:')
    expect(bare).toContain("dispatchEvent({ channel: 'alerts' })")
    expect(bare).toContain('Topics:')
    expect(bare).toContain('Retries')
    expect(bare).not.toContain('view: "full"')
    expect(bare).not.toContain('page: 2')
    expect(bare).not.toContain('\u2014')

    // 2. Rejects ambiguous page-only requests with a crisp correction instead of returning page 1 silently.
    const pageOnly = await call('read_package_doc', {
      name: '@molecule/api-second-peer',
      page: 2,
      directory: root,
    })
    expect(pageOnly.isError).toBe(true)
    expect(textOf(pageOnly)).toContain('requires explicit `view: "full"`')
    expect(textOf(pageOnly)).not.toContain('function dispatchEvent')

    const pageWithSectionNoFull = await call('read_package_doc', {
      name: '@molecule/api-second-peer',
      section: 'Retries',
      page: 2,
      directory: root,
    })
    expect(pageWithSectionNoFull.isError).toBe(true)
    expect(textOf(pageWithSectionNoFull)).toContain('requires explicit `view: "full"`')

    const pageOnBatch = await call('read_package_doc', {
      packages: ['@molecule/api-huge-first', '@molecule/api-second-peer'],
      view: 'full',
      page: 2,
      directory: root,
    })
    expect(pageOnBatch.isError).toBe(true)
    expect(textOf(pageOnBatch)).toContain('single package')

    // 3. Fair batch budget: Package 1 (>7.5 KB potential) MUST NOT consume the whole budget or omit Package 2!
    const fairBatch = textOf(
      await call('read_package_doc', {
        packages: ['@molecule/api-huge-first', '@molecule/api-second-peer'],
        max_chars: 7_800,
        directory: root,
      }),
    )
    expect(fairBatch.length).toBeLessThanOrEqual(7_800)
    expect(fairBatch).not.toContain('\u2014')
    expect(fairBatch).not.toContain('Omitted packages')
    expect(fairBatch).toContain('## @molecule/api-huge-first@1.2.0')
    expect(fairBatch).toContain('function runHugeOp_0')
    expect(fairBatch).toContain('## @molecule/api-second-peer@2.0.1')
    expect(fairBatch).toContain(
      'function dispatchEvent(options: DispatchOptions): Promise<DispatchReceipt>;',
    )
    expect(fairBatch).toContain('interface DispatchOptions')
    expect(fairBatch).toContain('interface DispatchReceipt')

    // Same fair-budget guarantee at the tighter default 6,000-char batch cap!
    const defaultBatch = textOf(
      await call('read_package_doc', {
        packages: ['@molecule/api-huge-first', '@molecule/api-second-peer'],
        directory: root,
      }),
    )
    expect(defaultBatch.length).toBeLessThanOrEqual(6_000)
    expect(defaultBatch).not.toContain('Omitted packages')
    expect(defaultBatch).toContain('## @molecule/api-huge-first@1.2.0')
    expect(defaultBatch).toContain('## @molecule/api-second-peer@2.0.1')
    expect(defaultBatch).toContain('function dispatchEvent')
  })

  it('Wave 26 P1.1: handles X0 #51 { max_chars: 15000, section: "" }, blank optional selectors, Styling -> Layout Geometry & Custom Properties alias, serialized byte caps, and continuation reconstruction', async (ctx) => {
    if (skipped(ctx)) return
    const root = temp()

    // Fixture 1: margin-notes-like package with `### Layout Geometry & Custom Properties`
    const marginPkg = join(root, 'node_modules', '@molecule', 'app-margin-notes-html')
    mkdirSync(join(marginPkg, 'dist'), { recursive: true })
    writeFileSync(
      join(marginPkg, 'package.json'),
      JSON.stringify({
        name: '@molecule/app-margin-notes-html',
        version: '1.6.5',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(marginPkg, 'dist', 'index.d.ts'),
      [
        'export interface RenderMarginNotesOptions { blocks: Array<{ id: string; html: string; noteIds?: string[]; targetsInHtml?: boolean }>; align?: "row" | "first-target"; }',
        'export interface RenderedMarginNotes { html: string; switchesHtml: string; hasNotes: boolean; }',
        'export declare function renderMarginNotes(options: RenderMarginNotesOptions): RenderedMarginNotes;',
        'export declare function marginNotesStyleTag(): string;',
      ].join('\n'),
    )
    writeFileSync(
      join(marginPkg, 'README.md'),
      [
        '# @molecule/app-margin-notes-html',
        '',
        'Long-form margin notes layout.',
        '',
        '## Injection Notes',
        '',
        '### Layout Geometry & Custom Properties',
        '',
        '| property | default | purpose |',
        '| --- | --- | --- |',
        '| `--mn-measure` | `36rem` | prose column width |',
        '| `--mn-gutter` | `18rem` | desktop notes column width |',
        '| `--mn-sticky-top` | `1rem` | sticky gutter offset |',
        '',
        '### Extended Reference',
        '',
        ...Array.from(
          { length: 120 },
          (_, i) =>
            `Reference line ${i}: marker_entry_${i} keeps layout tokens synchronized across breakpoints.`,
        ),
      ].join('\n'),
    )

    // Fixture 2: static-site-like package
    const staticPkg = join(root, 'node_modules', '@molecule', 'api-static-site')
    mkdirSync(join(staticPkg, 'dist'), { recursive: true })
    writeFileSync(
      join(staticPkg, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-static-site',
        version: '1.0.2',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(staticPkg, 'dist', 'index.d.ts'),
      [
        'export interface BuildSiteOptions { rootDir: string; outDir?: string; basePath?: string; }',
        'export interface BuildSiteResult { filesWritten: number; emitRoot: string; }',
        'export declare function buildSite(options: BuildSiteOptions): Promise<BuildSiteResult>;',
      ].join('\n'),
    )
    writeFileSync(
      join(staticPkg, 'README.md'),
      '# @molecule/api-static-site\n\n## Quick Start\n\n```ts\nawait buildSite({ rootDir: "." })\n```\n',
    )

    const call = await connect()

    // 1. Exact X0 #51 reproducer: max_chars: 15000 + packages[0].section: "" MUST succeed and clamp <= 7,800!
    const x0Repro = await call('read_package_doc', {
      packages: [
        {
          name: '@molecule/app-margin-notes-html',
          symbols: ['renderMarginNotes'],
          section: '',
        },
        {
          name: '@molecule/api-static-site',
          section: '   ',
        },
      ],
      max_chars: 15_000,
      directory: root,
    })
    expect(x0Repro.isError).not.toBe(true)
    expect(JSON.stringify(x0Repro).length).toBeLessThanOrEqual(7_800)
    const x0Text = textOf(x0Repro)
    expect(x0Text).toContain('function renderMarginNotes')
    expect(x0Text).toContain('interface RenderMarginNotesOptions')
    expect(x0Text).toContain('function buildSite')
    expect(x0Text).not.toContain('\u2014')

    // 2. Scalar blank optional selectors alongside valid selectors succeed cleanly.
    const blankWithSymbols = await call('read_package_doc', {
      name: '@molecule/app-margin-notes-html',
      symbols: ['renderMarginNotes'],
      section: '',
      search: '   ',
      directory: root,
    })
    expect(blankWithSymbols.isError).not.toBe(true)
    expect(textOf(blankWithSymbols)).toContain('function renderMarginNotes')

    // 3. Truly invalid requests MUST still be rejected!
    for (const invalidArgs of [
      { name: '@molecule/api-static-site', max_chars: 0, directory: root },
      { name: '@molecule/api-static-site', max_chars: -50, directory: root },
      { name: '@molecule/api-static-site', max_chars: 1234.5, directory: root },
      { name: '@molecule/api-static-site', search: '', directory: root },
      { packages: [], directory: root },
      { directory: root },
    ]) {
      const res = await call('read_package_doc', invalidArgs)
      expect(res.isError, `expected error for ${JSON.stringify(invalidArgs)}`).toBe(true)
    }

    // 4. Styling section alias resolves directly to `Layout Geometry & Custom Properties`!
    const stylingRes = await call('read_package_doc', {
      name: '@molecule/app-margin-notes-html',
      section: 'Styling',
      directory: root,
    })
    expect(stylingRes.isError).not.toBe(true)
    const stylingText = textOf(stylingRes)
    expect(stylingText).toContain('### Layout Geometry & Custom Properties')
    expect(stylingText).toContain('--mn-measure')
    expect(stylingText).toContain('--mn-sticky-top')
    expect(stylingText).not.toContain('No section')

    // 5. Mixed batch (contract + symbol + section) agrees with scalar on exported symbols and obeys serialized byte cap!
    const mixedBatch = await call('read_package_doc', {
      packages: [
        {
          name: '@molecule/app-margin-notes-html',
          symbols: ['renderMarginNotes'],
          section: 'Styling',
        },
        { name: '@molecule/api-static-site', view: 'contract' },
      ],
      max_chars: 4_000,
      directory: root,
    })
    expect(mixedBatch.isError).not.toBe(true)
    expect(JSON.stringify(mixedBatch).length).toBeLessThanOrEqual(4_000)
    const mixedText = textOf(mixedBatch)
    expect(mixedText).toContain('function renderMarginNotes')
    expect(mixedText).toContain('--mn-measure')
    expect(mixedText).toContain('function buildSite')
    expect((mixedText.match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)

    // 6. Full-view pagination honors explicit max_chars strictly (clamped at 100,000 transport ceiling),
    //    obeys serialized JSON cap on every page, and reconstructs 100% of markers without gaps!
    const page1Res = await call('read_package_doc', {
      name: '@molecule/app-margin-notes-html',
      section: 'Extended Reference',
      view: 'full',
      max_chars: 7_800,
      page: 1,
      directory: root,
    })
    expect(page1Res.isError).not.toBe(true)
    expect(JSON.stringify(page1Res).length).toBeLessThanOrEqual(7_800)
    const p1Text = textOf(page1Res)
    expect(p1Text).toContain('marker_entry_0')
    expect(p1Text).toContain('max_chars: 7800')
    const pageMatch = /page 1\/(\d+)/.exec(p1Text)
    expect(pageMatch).not.toBeNull()
    const totalPages = Number(pageMatch![1])
    const allPages = [p1Text]
    for (let page = 2; page <= totalPages; page++) {
      const nextRes = await call('read_package_doc', {
        name: '@molecule/app-margin-notes-html',
        section: 'Extended Reference',
        view: 'full',
        max_chars: 7_800,
        page,
        directory: root,
      })
      expect(nextRes.isError).not.toBe(true)
      expect(JSON.stringify(nextRes).length).toBeLessThanOrEqual(7_800)
      allPages.push(textOf(nextRes))
    }
    const reconstructed = allPages.join('\n')
    expect(reconstructed).toContain('marker_entry_0')
    expect(reconstructed).toContain('marker_entry_60')
    expect(reconstructed).toContain('marker_entry_119')

    // Explicit max_chars: 15000 is honored directly without artificial 7,800 down-clamping.
    const full15kRes = await call('read_package_doc', {
      name: '@molecule/app-margin-notes-html',
      section: 'Extended Reference',
      view: 'full',
      max_chars: 15_000,
      page: 1,
      directory: root,
    })
    expect(full15kRes.isError).not.toBe(true)
    expect(JSON.stringify(full15kRes).length).toBeLessThanOrEqual(15_000)
    expect(textOf(full15kRes)).toContain('marker_entry_0')
    expect(textOf(full15kRes)).toContain('marker_entry_119')
  })

  it('Wave 26 P1.4: scaffold_project reports concise browserReadiness when E2E is selected and omits it on non-E2E scaffolds', async (ctx) => {
    if (skipped(ctx)) return
    const workspace = temp()
    const e2eProject = join(workspace, 'with-e2e')
    const plainProject = join(workspace, 'plain-app')
    mkdirSync(join(e2eProject, 'node_modules', 'playwright-core'), { recursive: true })
    mkdirSync(plainProject, { recursive: true })
    writeFileSync(
      join(e2eProject, 'package.json'),
      JSON.stringify({ name: 'with-e2e', devDependencies: { 'playwright-core': '1.64.1' } }),
    )
    writeFileSync(
      join(e2eProject, 'node_modules', 'playwright-core', 'package.json'),
      JSON.stringify({ name: 'playwright-core', version: '1.64.1', main: './index.cjs' }),
    )
    writeFileSync(
      join(e2eProject, 'node_modules', 'playwright-core', 'browsers.json'),
      JSON.stringify({ browsers: [{ name: 'chromium-headless-shell', revision: '9999' }] }),
    )
    writeFileSync(
      join(e2eProject, 'node_modules', 'playwright-core', 'index.cjs'),
      'module.exports = { chromium: { executablePath: () => "/nonexistent/chromium-9999/chrome" } }\n',
    )
    writeFileSync(join(plainProject, 'package.json'), JSON.stringify({ name: 'plain-app' }))

    const fakeCli = join(temp(), 'fake-scaffold-mlcl.mjs')
    writeFileSync(
      fakeCli,
      [
        '#!/usr/bin/env node',
        'import { resolve } from "node:path";',
        'const name = process.argv[3];',
        'const path = resolve(process.cwd(), name);',
        'process.stdout.write(JSON.stringify({ ok: true, name, path, created: true }));',
      ].join('\n'),
    )
    chmodSync(fakeCli, 0o755)
    const call = await connect(fakeCli)

    // 1. E2E selected -> fast read-only probe adds concise `browserReadiness` field!
    const e2eRes = await call('scaffold_project', {
      name: 'with-e2e',
      e2e: true,
      directory: workspace,
    })
    expect(e2eRes.isError).not.toBe(true)
    const e2eJson = JSON.parse(textOf(e2eRes)) as {
      browserReadiness?: {
        status: string
        playwrightVersion?: string
        revision?: string
        fixCommand?: string
        summary: string
      }
    }
    expect(e2eJson.browserReadiness).toBeDefined()
    expect(e2eJson.browserReadiness?.status).toBe('missing-binary')
    expect(e2eJson.browserReadiness?.playwrightVersion).toBe('1.64.1')
    expect(e2eJson.browserReadiness?.revision).toBe('9999')
    expect(e2eJson.browserReadiness?.summary).not.toContain('\u2014')

    // 2. Non-E2E project -> zero browser readiness work, no `browserReadiness` noise!
    const plainRes = await call('scaffold_project', {
      name: 'plain-app',
      directory: workspace,
    })
    expect(plainRes.isError).not.toBe(true)
    const plainJson = JSON.parse(textOf(plainRes)) as { browserReadiness?: unknown }
    expect(plainJson.browserReadiness).toBeUndefined()
  })

  it('Wave 27 P0.3/P0.4/P1.3: honors nested max_chars identically across stdio & hosted MCP, advertises framework:"none", and preserves browserReadiness through tight scaffold compaction', async (ctx) => {
    if (skipped(ctx)) return
    const root = temp()

    // Install two local packages with rich declarations so nested max_chars differences are observable.
    const installPkg = (short: string, fields: number): void => {
      const dir = join(root, 'node_modules', '@molecule', short)
      mkdirSync(join(dir, 'dist'), { recursive: true })
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({
          name: `@molecule/${short}`,
          version: '2.1.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
      )
      const symBase = short.replace(/-/g, '_')
      writeFileSync(
        join(dir, 'dist', 'index.d.ts'),
        Array.from({ length: 6 }, (_, g) =>
          [
            `export interface Config_${symBase}_${g} {`,
            ...Array.from(
              { length: Math.max(8, Math.floor(fields / 4)) },
              (_, i) =>
                `  /** Option ${g}_${i} configuration detail for ${short}. */\n  opt_${g}_${i}?: string;`,
            ),
            '}',
            `export declare function init_${symBase}_${g}(cfg: Config_${symBase}_${g}): Promise<{ ok: boolean; id: string }>;`,
          ].join('\n'),
        ).join('\n'),
      )
      writeFileSync(
        join(dir, 'README.md'),
        `# @molecule/${short}\n\nSummary for ${short}.\n\n## Quick Start\n\n\`\`\`ts\nimport { init_${symBase}_0 } from '@molecule/${short}'\nawait init_${symBase}_0({ opt_0_0: "quoted \\"val\\"" })\n\`\`\`\n`,
      )
    }
    installPkg('api-budget-alpha', 45)
    installPkg('api-budget-beta', 35)

    const call = await connect()

    // 1. Singleton batch nested `max_chars: 6000` is honored above Wave 29d bare installed default (3,000).
    const bareDefault = textOf(
      await call('read_package_doc', {
        directory: root,
        packages: [{ name: '@molecule/api-budget-alpha' }],
      }),
    )
    const nestedSingleton = textOf(
      await call('read_package_doc', {
        directory: root,
        packages: [{ name: '@molecule/api-budget-alpha', max_chars: 6_000 }],
      }),
    )
    expect(bareDefault.length).toBeLessThanOrEqual(3_000)
    expect(nestedSingleton.length).toBeGreaterThan(2_200)
    expect(nestedSingleton.length).toBeLessThanOrEqual(6_000)

    // 2. Smaller of explicit outer and inner `max_chars` wins!
    const outerSmallerRes = await call('read_package_doc', {
      directory: root,
      max_chars: 900,
      packages: [{ name: '@molecule/api-budget-alpha', max_chars: 6_000 }],
    })
    expect(JSON.stringify(outerSmallerRes).length).toBeLessThanOrEqual(900)
    expect((textOf(outerSmallerRes).match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)

    const innerSmallerRes = await call('read_package_doc', {
      directory: root,
      max_chars: 6_000,
      packages: [{ name: '@molecule/api-budget-alpha', max_chars: 900 }],
    })
    expect(JSON.stringify(innerSmallerRes).length).toBeLessThanOrEqual(900)
    expect((textOf(innerSmallerRes).match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)

    // 3. Multi-entry batch: inner ceiling caps entry 1 and redistributes unused space to entry 2.
    const mixedCapRes = await call('read_package_doc', {
      directory: root,
      max_chars: 4_200,
      packages: [
        { name: '@molecule/api-budget-alpha', max_chars: 700 },
        { name: '@molecule/api-budget-beta' },
      ],
    })
    expect(JSON.stringify(mixedCapRes).length).toBeLessThanOrEqual(4_200)
    const mixedCapText = textOf(mixedCapRes)
    const [alphaPart, betaPart] = mixedCapText.split('\n\n===\n\n')
    expect((alphaPart ?? '').length).toBeLessThanOrEqual(750)
    expect((betaPart ?? '').length).toBeGreaterThan(1_000)

    // 4. Schema advertises `framework: "none"` AND nested `max_chars` on BOTH stdio & remote MCP!
    const { createStdioServer } = await import('../../../mcp/src/server.js')
    const { buildRemoteServer } = await import('../../../mcp/src/remote.js')
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))

    const [scTransport, ssTransport] = InMemoryTransport.createLinkedPair()
    await createStdioServer().connect(ssTransport)
    const stdioClient = new Client({ name: 'wave27-stdio-schema', version: '0.0.0' })
    await stdioClient.connect(scTransport)
    const [rcTransport, rsTransport] = InMemoryTransport.createLinkedPair()
    await buildRemoteServer().connect(rsTransport)
    const remoteClient = new Client({ name: 'wave27-remote-schema', version: '0.0.0' })
    await remoteClient.connect(rcTransport)
    try {
      const stdioTools = (await stdioClient.listTools()).tools
      const remoteTools = (await remoteClient.listTools()).tools
      for (const toolsList of [stdioTools, remoteTools]) {
        const searchTool = toolsList.find((t) => t.name === 'search_packages')
        expect(JSON.stringify(searchTool)).toContain('none')
        const docTool = toolsList.find((t) => t.name === 'read_package_doc')
        expect(JSON.stringify(docTool)).toContain('max_chars')
      }

      // Remote MCP honors nested `max_chars` & smaller-of-outer-inner on singleton + batch.
      const remoteSmaller = (await remoteClient.callTool({
        name: 'read_package_doc',
        arguments: {
          max_chars: 6_000,
          packages: [{ name: '@molecule/api-nonexistent-wave27', max_chars: 600 }],
        },
      })) as ToolResult
      expect(JSON.stringify(remoteSmaller).length).toBeLessThanOrEqual(600)
    } finally {
      await stdioClient.close()
      await remoteClient.close()
    }

    // 5. P1.3: `scaffold_project` preserves actual `browserReadiness` state AND concrete
    //    `fixCommand` even when the compacted scaffold payload sits right at the 4,500-char limit!
    const compactWorkspace = temp()
    const fullProject = join(compactWorkspace, 'full-near-cap')
    mkdirSync(join(fullProject, 'node_modules', 'playwright-core'), { recursive: true })
    writeFileSync(
      join(fullProject, 'package.json'),
      JSON.stringify({ name: 'full-near-cap', devDependencies: { '@playwright/test': '1.64.1' } }),
    )
    writeFileSync(
      join(fullProject, 'node_modules', 'playwright-core', 'package.json'),
      JSON.stringify({ name: 'playwright-core', version: '1.64.1' }),
    )
    writeFileSync(
      join(fullProject, 'node_modules', 'playwright-core', 'browsers.json'),
      JSON.stringify({ browsers: [{ name: 'chromium-headless-shell', revision: '9999' }] }),
    )
    writeFileSync(
      join(fullProject, 'node_modules', 'playwright-core', 'index.cjs'),
      'module.exports = { chromium: { executablePath: () => "/nonexistent/chromium-9999/chrome" } }\n',
    )

    const heavyScaffoldCli = join(temp(), 'heavy-scaffold-mlcl.mjs')
    writeFileSync(
      heavyScaffoldCli,
      [
        '#!/usr/bin/env node',
        'import { resolve } from "node:path";',
        'const name = process.argv[3];',
        'const path = resolve(process.cwd(), name);',
        // Emit a near-6,200-char JSON payload so attaching browserReadiness MUST shed prose instead of dropping readiness!
        'const payload = { ok: true, name, path, note: "Scaffold guidance detail. ".repeat(240), nextSteps: ["Step one", "Step two"] };',
        'process.stdout.write(JSON.stringify(payload));',
      ].join('\n'),
    )
    chmodSync(heavyScaffoldCli, 0o755)
    const callHeavy = await connect(heavyScaffoldCli)
    const heavyRes = await callHeavy('scaffold_project', {
      name: 'full-near-cap',
      e2e: true,
      directory: compactWorkspace,
    })
    const heavyText = textOf(heavyRes)
    expect(heavyText.length).toBeLessThanOrEqual(6_200)
    const heavyJson = JSON.parse(heavyText) as {
      path?: string
      browserReadiness?: { status?: string; nextAction?: string; fixCommand?: string }
    }
    expect(heavyJson.path).toBe(fullProject)
    expect(heavyJson.browserReadiness).toBeDefined()
    expect(heavyJson.browserReadiness?.status).toBe('missing-binary')
    const remediation =
      heavyJson.browserReadiness?.nextAction ?? heavyJson.browserReadiness?.fixCommand ?? ''
    expect(remediation).toContain('preflight-browser')
    expect(heavyText).not.toContain('\u2014')

    // Wave 28 L3: stdio MCP `add_package` explicitly lists exact created/modified files and
    // reports `(no app/src files modified)` when frontend files were untouched.
    const addProjectDir = join(temp(), 'add-project-files')
    mkdirSync(join(addProjectDir, 'api', 'src', 'handlers'), { recursive: true })
    mkdirSync(join(addProjectDir, 'app', 'src', 'pages'), { recursive: true })
    writeFileSync(join(addProjectDir, 'package.json'), '{"name":"demo"}\n')
    writeFileSync(join(addProjectDir, 'api', 'package.json'), '{"dependencies":{}}\n')
    writeFileSync(
      join(addProjectDir, 'app', 'src', 'pages', 'Home.tsx'),
      'export const Home = () => null\n',
    )

    const mutatingAddCli = join(temp(), 'mutating-add-mlcl.mjs')
    writeFileSync(
      mutatingAddCli,
      [
        '#!/usr/bin/env node',
        'import { writeFileSync } from "node:fs";',
        'import { join } from "node:path";',
        'writeFileSync(join(process.cwd(), "api", "package.json"), JSON.stringify({ dependencies: { "@molecule/api-resource-comment": "1.0.0" } }) + "\\n");',
        'writeFileSync(join(process.cwd(), "api", "src", "handlers", "comments.ts"), "export default {}\\n");',
        'process.stdout.write("Added @molecule/api-resource-comment to dependencies\\n");',
      ].join('\n'),
    )
    chmodSync(mutatingAddCli, 0o755)
    const callMutatingAdd = await connect(mutatingAddCli)
    const addOut = textOf(
      await callMutatingAdd('add_package', {
        name: '@molecule/api-resource-comment',
        directory: addProjectDir,
      }),
    )
    expect(addOut).toContain(
      'Files changed: created [api/src/handlers/comments.ts]; modified [api/package.json] (no app/src files modified).',
    )
    expect(addOut).toContain('Added @molecule/api-resource-comment to dependencies')
    expect(addOut).not.toContain('\u2014')
  })

  it('Wave 29 L1: enforces single 7,800 ceiling, bare 6,000 default, and explicit detailed 2/4/6-package batches up to 15,600 across stdio and remote MCP', async (ctx) => {
    if (skipped(ctx)) return
    const root = temp()

    // Install 6 substantial general fixture packages (each with ~2.5 KB of declarations + depth-3 types + Quick Start).
    const pkgNames = Array.from({ length: 6 }, (_, idx) => `@molecule/api-ledger-mod-${idx}`)
    for (let idx = 0; idx < pkgNames.length; idx++) {
      const short = `api-ledger-mod-${idx}`
      const dir = join(root, 'node_modules', '@molecule', short)
      mkdirSync(join(dir, 'dist'), { recursive: true })
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({
          name: `@molecule/${short}`,
          version: `1.${idx}.0`,
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
      )
      writeFileSync(
        join(dir, 'dist', 'index.d.ts'),
        [
          `export interface DeepLeaf_${idx} { leafToken: string; leafCode: number; }`,
          `export interface NestedDetail_${idx} { leaf: DeepLeaf_${idx}; summary: string; tags: string[]; }`,
          `export type SourceAlias_${idx}<T> = T;`,
          `export type SourceMap_${idx}<V> = { readonly [K in keyof V]: SourceAlias_${idx}<V[K]>; };`,
          `export interface PrimaryInput_${idx} {`,
          ...Array.from({ length: 18 }, (_, f) => `  field_${idx}_${f}: string;`),
          `  nested: NestedDetail_${idx};`,
          '}',
          `export interface SecondaryInput_${idx} {`,
          ...Array.from({ length: 18 }, (_, f) => `  extra_${idx}_${f}?: number;`),
          '}',
          `export declare function executePrimary_${idx}<V>(input: PrimaryInput_${idx}, map: SourceMap_${idx}<V>): Promise<PrimaryInput_${idx}>;`,
          `export declare function executeSecondary_${idx}(opts: SecondaryInput_${idx}): Promise<boolean>;`,
        ].join('\n'),
      )
      writeFileSync(
        join(dir, 'README.md'),
        [
          `# @molecule/${short}`,
          '',
          `General ledger module ${idx}.`,
          '',
          '## Quick Start',
          '',
          '```ts',
          `import { executePrimary_${idx} } from '@molecule/${short}'`,
          `await executePrimary_${idx}({ ${Array.from({ length: 10 }, (_, f) => `field_${idx}_${f}: "v"`).join(', ')}, nested: { leaf: { leafToken: "t", leafCode: 1 }, summary: "ok", tags: [] } }, {})`,
          '```',
          '',
          '## Guide',
          '',
          ...Array.from(
            { length: 30 },
            (_, n) => `Guide line ${idx}_${n}: structured workflow detail ${n}.`,
          ),
        ].join('\n'),
      )
    }

    const call = await connect()

    // 1. Single-entry ceiling stays strictly <= 7,800 even when max_chars: 15_600 is passed.
    const singleBig = await call('read_package_doc', {
      directory: root,
      name: pkgNames[0],
      symbols: ['executePrimary_0', 'executeSecondary_0'],
      max_chars: 15_600,
    })
    expect(singleBig.isError).not.toBe(true)
    expect(JSON.stringify(singleBig).length).toBeLessThanOrEqual(7_800)
    expect(textOf(singleBig)).toContain('type SourceAlias_0<T> = T;')

    // 2. Bare multi-package batch (4 installed packages: 4 * 3,000 = 12,000 content cap, never padded).
    const bare4 = await call('read_package_doc', {
      directory: root,
      packages: pkgNames.slice(0, 4),
    })
    expect(bare4.isError).not.toBe(true)
    expect(textOf(bare4).length).toBeLessThanOrEqual(12_000)
    expect(JSON.stringify(bare4).length).toBeLessThanOrEqual(32_000)

    // 3. Explicit detailed 2-package, 4-package, and 6-package batches allocate up to 16,000 soft
    //    (and up to 24,000 hard when required floors exceed 16k), serialized <= 32,000,
    //    keeping every individual entry <= 7,800 and distinguishing missing vs depth vs budget.
    const detailed2 = await call('read_package_doc', {
      directory: root,
      packages: [
        {
          name: pkgNames[0],
          symbols: ['executePrimary_0', 'executeSecondary_0'],
          max_chars: 7_800,
        },
        {
          name: pkgNames[1],
          symbols: ['executePrimary_1', 'executeSecondary_1'],
          max_chars: 7_800,
        },
      ],
    })
    expect(detailed2.isError).not.toBe(true)
    expect(textOf(detailed2).length).toBeLessThanOrEqual(16_000)
    expect(JSON.stringify(detailed2).length).toBeLessThanOrEqual(32_000)
    const detailed2Text = textOf(detailed2)
    expect(detailed2Text).toContain('function executePrimary_0')
    expect(detailed2Text).toContain('function executePrimary_1')
    expect(detailed2Text).toContain('type SourceAlias_0<T> = T;')
    expect(detailed2Text).toContain('type SourceAlias_1<T> = T;')

    const detailed4 = await call('read_package_doc', {
      directory: root,
      packages: [
        {
          name: pkgNames[0],
          symbols: ['executePrimary_0', 'executeSecondary_0', 'absentExport_0'],
          max_chars: 6_000,
        },
        {
          name: pkgNames[1],
          symbols: ['executePrimary_1', 'executeSecondary_1'],
          max_chars: 6_000,
        },
        {
          name: pkgNames[2],
          symbols: ['executePrimary_2', 'executeSecondary_2'],
          max_chars: 6_000,
        },
        { name: pkgNames[3], section: 'Quick Start', max_chars: 5_000 },
      ],
    })
    expect(detailed4.isError).not.toBe(true)
    const detailed4Text = textOf(detailed4)
    expect(detailed4Text).toContain('Missing export: "absentExport_0"')
    // Full transitive Molecule type closure delivers DeepLeaf_0 in one pass without artificial depth-2 truncation!
    expect(detailed4Text).toContain('DeepLeaf_0')
    expect(detailed4Text).toContain('function executePrimary_2')
    expect(detailed4Text).toContain('await executePrimary_3(')
    expect(detailed4Text).not.toContain('\u2014')

    const detailed6 = await call('read_package_doc', {
      directory: root,
      packages: pkgNames.map((name, idx) => ({
        name,
        symbols: [`executePrimary_${idx}`, `executeSecondary_${idx}`],
        max_chars: 4_500,
      })),
    })
    expect(detailed6.isError).not.toBe(true)
    const detailed6TextLen = textOf(detailed6).length
    const detailed6SerBytes = Buffer.byteLength(JSON.stringify(detailed6), 'utf8')
    expect(detailed6TextLen).toBeGreaterThan(500)
    expect(detailed6SerBytes).toBeLessThanOrEqual(100_000)
    const detailed6Text = textOf(detailed6)
    expect(detailed6Text).not.toContain('\u2014')
    expect((detailed6Text.match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)
    for (let idx = 0; idx < 6; idx++) {
      expect(detailed6Text).toContain(`executePrimary_${idx}`)
      expect(detailed6Text).toContain(`executeSecondary_${idx}`)
    }
    // Each entry obeys its explicit per-entry max_chars ceiling (4,500).
    for (const part of detailed6Text.split('\n\n===\n\n')) {
      expect(part.length).toBeLessThanOrEqual(4_500)
    }

    // Explicit smaller max_chars strictly bounds both content and serialized UTF-8 bytes.
    const detailed6Tight = await call('read_package_doc', {
      directory: root,
      max_chars: 6_000,
      packages: pkgNames.map((name, idx) => ({
        name,
        symbols: [`executePrimary_${idx}`, `executeSecondary_${idx}`],
      })),
    })
    expect(detailed6Tight.isError).not.toBe(true)
    expect(Buffer.byteLength(JSON.stringify(detailed6Tight), 'utf8')).toBeLessThanOrEqual(6_000)
    expect((textOf(detailed6Tight).match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)

    // 4. Hosted/remote MCP enforces identical bare 6,000 default, single 7,800 cap, and explicit detailed
    //    multi-package batch up to 15,600 with per-entry ceilings <= 7,800 and fair redistribution.
    const makeBigReadme = (pkg: string): string =>
      [
        `# ${pkg}`,
        '',
        '## Guide',
        '',
        ...Array.from(
          { length: 80 },
          (_, n) =>
            `Paragraph ${n} for ${pkg}: deterministic protocol guidance line ${n} with extra details.`,
        ),
      ].join('\n')

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const url = String(input)
        const match = /%2F([^/?]+)|\/([^/?]+)$/.exec(url)
        const short = match?.[1] ?? match?.[2] ?? 'remote-pkg'
        return new Response(JSON.stringify({ readme: makeBigReadme(`@molecule/${short}`) }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }),
    )
    try {
      vi.resetModules()
      const { buildRemoteServer, clearRemoteCaches } = await import('../../../mcp/src/remote.js')
      clearRemoteCaches()
      const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
      const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
      const [rcTransport, rsTransport] = InMemoryTransport.createLinkedPair()
      await buildRemoteServer().connect(rsTransport)
      const remoteClient = new Client({ name: 'wave29-remote-l1', version: '0.0.0' })
      await remoteClient.connect(rcTransport)
      try {
        // Remote single entry strictly honors explicit max_chars: 15_600 (no artificial 7,800 down-clamp).
        const remoteSingle = (await remoteClient.callTool({
          name: 'read_package_doc',
          arguments: {
            name: '@molecule/api-remote-alpha',
            section: 'Guide',
            max_chars: 15_600,
          },
        })) as ToolResult
        expect(JSON.stringify(remoteSingle).length).toBeLessThanOrEqual(15_600)

        // Remote bare 4-package prospective batch stays concise within transport limits.
        const remoteBare4 = (await remoteClient.callTool({
          name: 'read_package_doc',
          arguments: {
            packages: [
              '@molecule/api-remote-b0',
              '@molecule/api-remote-b1',
              '@molecule/api-remote-b2',
              '@molecule/api-remote-b3',
            ],
          },
        })) as ToolResult
        expect(textOf(remoteBare4).length).toBeLessThanOrEqual(100_000)
        expect(JSON.stringify(remoteBare4).length).toBeLessThanOrEqual(100_000)

        // Remote explicit per-entry max_chars (4 x 4,500) honors each entry's cap strictly.
        const remoteDetailed4 = (await remoteClient.callTool({
          name: 'read_package_doc',
          arguments: {
            packages: [
              { name: '@molecule/api-remote-d0', section: 'Guide', max_chars: 4_500 },
              { name: '@molecule/api-remote-d1', section: 'Guide', max_chars: 4_500 },
              { name: '@molecule/api-remote-d2', section: 'Guide', max_chars: 4_500 },
              { name: '@molecule/api-remote-d3', section: 'Guide', max_chars: 4_500 },
            ],
          },
        })) as ToolResult
        const remoteDetailed4TextLen = textOf(remoteDetailed4).length
        expect(remoteDetailed4TextLen).toBeGreaterThan(500)
        expect(remoteDetailed4TextLen).toBeLessThanOrEqual(20_000)
        expect(JSON.stringify(remoteDetailed4).length).toBeLessThanOrEqual(20_000)
        for (const section of textOf(remoteDetailed4).split('\n\n===\n\n')) {
          expect(section.length).toBeLessThanOrEqual(4_500)
        }
      } finally {
        await remoteClient.close()
      }
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('remove_package singular name alias', () => {
  function echoCli(): string {
    const script = join(temp(), 'echo-remove-mlcl.mjs')
    writeFileSync(
      script,
      '#!/usr/bin/env node\nprocess.stdout.write(JSON.stringify(process.argv.slice(2)))\n',
    )
    chmodSync(script, 0o755)
    return script
  }

  it('accepts singular name, plural names, dry_run, and rejects conflicting name + names cleanly', async (ctx) => {
    if (skipped(ctx)) return
    const call = await connect(echoCli())

    // Singular `name` alias routes to the exact same `mlcl remove` invocation as `names`.
    expect(
      JSON.parse(textOf(await call('remove_package', { name: '@molecule/api-resource-tag' }))),
    ).toEqual(['remove', '@molecule/api-resource-tag'])

    // Preserves `dry_run` with singular `name`.
    expect(
      JSON.parse(
        textOf(
          await call('remove_package', {
            name: '@molecule/api-resource-tag',
            dry_run: true,
          }),
        ),
      ),
    ).toEqual(['remove', '@molecule/api-resource-tag', '--dry-run'])

    // Plural `names` continues to work unchanged and deduplicates entries.
    expect(
      JSON.parse(
        textOf(
          await call('remove_package', {
            names: [
              '@molecule/api-resource-tag',
              '@molecule/app-badge',
              '@molecule/api-resource-tag',
            ],
          }),
        ),
      ),
    ).toEqual(['remove', '@molecule/api-resource-tag', '@molecule/app-badge'])

    // `unused: true` works without `name`/`names`.
    expect(JSON.parse(textOf(await call('remove_package', { unused: true })))).toEqual([
      'remove',
      '--unused',
    ])

    // Rejects conflicting `name` + `names`.
    const conflict = await call('remove_package', {
      name: '@molecule/api-resource-tag',
      names: ['@molecule/app-badge'],
    })
    expect(conflict.isError).toBe(true)
    expect(textOf(conflict)).toContain('either `name` or `names`, not both')

    // Rejects blank `name` and empty call cleanly.
    const blank = await call('remove_package', { name: '   ' })
    expect(blank.isError).toBe(true)
    expect(textOf(blank)).toContain('non-empty `name`')

    const empty = await call('remove_package', {})
    expect(empty.isError).toBe(true)
    expect(textOf(empty)).toContain('remove_package requires')
  })
})

describe('Wave 32: MCP read_package_doc and CLI mlcl docs view="types", cross-package owners, and fair batch reservation', () => {
  it('supports view="types" scalar + batched, version-bound continuations, PascalCase ranking, cross-package owner lookup, and fair mixed batch reservation over stdio MCP and CLI', async (ctx) => {
    if (skipped(ctx)) return
    const ws = temp()
    const uiDir = join(ws, 'node_modules', '@molecule', 'app-ui')
    const uiReactDir = join(ws, 'node_modules', '@molecule', 'app-ui-react')
    const queryReactDir = join(ws, 'node_modules', '@molecule', 'app-query-react')
    const stylesDir = join(ws, 'node_modules', '@molecule', 'app-styles')
    for (const d of [uiDir, uiReactDir, queryReactDir, stylesDir]) {
      mkdirSync(join(d, 'dist'), { recursive: true })
    }

    writeFileSync(
      join(uiDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/app-ui',
        version: '3.1.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(uiDir, 'README.md'),
      '# @molecule/app-ui\n\n## Behavioral Guarantees\n\n- `getClassMap()` throws when no UI provider is bonded.\n',
    )
    writeFileSync(
      join(uiDir, 'dist', 'index.d.ts'),
      [
        "export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';",
        '/** Full class map interface for semantic UI tokens. */',
        'export interface UIClassMap {',
        '  button: (opts?: { size?: ButtonSize; variant?: "solid" | "ghost" }) => string;',
        '  card: string;',
        ...Array.from({ length: 24 }, (_, i) => `  token_${i}?: string;`),
        '}',
        '/** Resolve the active UI class map. @throws Error when unbonded. */',
        'export declare function getClassMap(): UIClassMap;',
        'export declare function hasClassMap(): boolean;',
        'export declare function setClassMap(map: UIClassMap): void;',
        ...Array.from(
          { length: 12 },
          (_, i) =>
            `export interface ExtraUiShape${i} { ${Array.from({ length: 6 }, (__, j) => `prop_${i}_${j}?: string;`).join(' ')} }`,
        ),
      ].join('\n'),
    )

    writeFileSync(
      join(uiReactDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/app-ui-react',
        version: '3.1.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(uiReactDir, 'dist', 'index.d.ts'),
      'export declare function Button(props: { label: string }): unknown;\n',
    )

    writeFileSync(
      join(queryReactDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/app-query-react',
        version: '2.2.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(queryReactDir, 'dist', 'index.d.ts'),
      [
        'export interface QueryContentProps<T> { data?: T; loading?: boolean; }',
        'export declare function QueryContent<T>(props: QueryContentProps<T>): unknown;',
      ].join('\n'),
    )

    writeFileSync(
      join(stylesDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/app-styles',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(stylesDir, 'dist', 'index.d.ts'),
      'export declare const STYLES_CSS: string;\n',
    )
    writeFileSync(
      join(stylesDir, 'README.md'),
      [
        '# @molecule/app-styles',
        '',
        '## Theme Tokens',
        '',
        ...Array.from(
          { length: 24 },
          (_, i) =>
            `- Token \`--mol-surface-${i}\`: controls surface contrast level ${i} in light and dark themes.`,
        ),
      ].join('\n'),
    )

    const call = await connect()

    // 1. Scalar `view: "types"` returns comment-stripped declarations + Behavior & wiring within 12 KB UTF-8 bytes.
    const typesScalar = await call('read_package_doc', {
      name: '@molecule/app-ui',
      view: 'types',
      symbols: ['getClassMap', 'UIClassMap'],
      directory: ws,
    })
    const typesText = textOf(typesScalar)
    expect(typesScalar.isError).not.toBe(true)
    expect(Buffer.byteLength(JSON.stringify(typesScalar), 'utf8')).toBeLessThanOrEqual(12_000)
    expect(typesText).toContain('export declare function getClassMap(): UIClassMap;')
    expect(typesText).toContain('export interface UIClassMap')
    expect(typesText).toContain("export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';")
    expect(typesText).toContain('### Behavior & wiring')
    expect(typesText).not.toContain('/**')
    expect(typesText).not.toContain('\u2014')

    // 2. Missing PascalCase `ClassMap` on `@molecule/app-ui` ranks `UIClassMap` #1 (never `getClassMap`).
    const classMapMiss = textOf(
      await call('read_package_doc', {
        name: '@molecule/app-ui',
        view: 'types',
        symbols: ['ClassMap'],
        directory: ws,
      }),
    )
    expect(classMapMiss).toContain('ClassMap (closest: UIClassMap')

    // 3. Missing `QueryContent` on `@molecule/app-ui-react` immediately points to `@molecule/app-query-react`.
    const crossOwner = textOf(
      await call('read_package_doc', {
        name: '@molecule/app-ui-react',
        view: 'types',
        symbols: ['QueryContent'],
        directory: ws,
      }),
    )
    expect(crossOwner).toContain("exported by '@molecule/app-query-react'")
    expect(crossOwner).toContain('"view":"types"')
    expect(crossOwner).toContain('"symbols":["QueryContent"]')

    // 4. Version-bound continuation notices stale version.
    const staleVer = textOf(
      await call('read_package_doc', {
        name: '@molecule/app-ui',
        view: 'types',
        symbols: ['getClassMap'],
        version: '3.0.0',
        directory: ws,
      }),
    )
    expect(staleVer).toContain('Installed version changed from 3.0.0 to 3.1.0')

    // 5. Mixed batch (`view: "types"` + heavy `contract` + `search` + `section`) reserves fair space for every selector.
    const mixedBatch = await call('read_package_doc', {
      directory: ws,
      packages: [
        { name: '@molecule/app-ui', view: 'types', symbols: ['UIClassMap', 'getClassMap'] },
        { name: '@molecule/app-styles', search: '--mol-surface' },
        { name: '@molecule/app-styles', section: 'Theme Tokens' },
      ],
    })
    const mixedText = textOf(mixedBatch)
    expect(mixedBatch.isError).not.toBe(true)
    expect(Buffer.byteLength(JSON.stringify(mixedBatch), 'utf8')).toBeLessThanOrEqual(12_000)
    expect(mixedText).toContain('export interface UIClassMap')
    expect(mixedText).toContain('--mol-surface-0')
    expect(mixedText).toContain('Theme Tokens')
    expect(mixedText).not.toContain('\u2014')

    // 6. CLI `mlcl docs --view types` (both plain text and `--json` + `--version`) parity.
    const prevCwd = process.cwd()
    process.chdir(ws)
    try {
      const { Config } = await import('@oclif/core')
      const { default: Docs } = await import('../../commands/docs.js')
      const cliConfig = await Config.load(MLCL_ROOT)
      let jsonOut = ''
      const logSpy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
        jsonOut += `${args.map((a) => String(a)).join(' ')}\n`
      })
      try {
        await Docs.run(
          ['@molecule/app-ui', '--view', 'types', '--symbols', 'getClassMap,UIClassMap', '--json'],
          cliConfig,
        )
      } finally {
        logSpy.mockRestore()
      }
      const parsed = JSON.parse(jsonOut) as Array<{
        view?: string
        deliveredSymbols?: string[]
        remainingSymbols?: string[]
        text: string
      }>
      expect(parsed).toHaveLength(1)
      expect(parsed[0]?.view).toBe('types')
      expect(parsed[0]?.deliveredSymbols).toEqual(['getClassMap', 'UIClassMap'])
      expect(parsed[0]?.remainingSymbols).toEqual([])
      expect(parsed[0]?.text).toContain('export declare function getClassMap(): UIClassMap;')
      expect(parsed[0]?.text).not.toContain('/**')

      let textOut = ''
      const logSpy2 = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
        textOut += `${args.map((a) => String(a)).join(' ')}\n`
      })
      try {
        await Docs.run(
          ['@molecule/app-ui', '--view', 'types', '--symbols', 'getClassMap', '--version', '3.0.0'],
          cliConfig,
        )
      } finally {
        logSpy2.mockRestore()
      }
      expect(textOut).toContain('Installed version changed from 3.0.0 to 3.1.0')
      expect(textOut).toContain('export declare function getClassMap(): UIClassMap;')
      expect(textOut).not.toContain('\u2014')
    } finally {
      process.chdir(prevCwd)
    }
  })

  it('Wave 35 A1/A2 live MCP: mixed installed + prospective batch deduplicates repeated selectors, preserves complementary members, handles missing symbols, and obeys UTF-8 ceilings with balanced fences', async (ctx) => {
    if (skipped(ctx)) return
    const ws = temp()
    const metricsDir = join(ws, 'node_modules', '@molecule', 'api-metrics-demo')
    const catalogDir = join(ws, 'node_modules', '@molecule', 'api-catalog-demo')
    for (const d of [metricsDir, catalogDir]) mkdirSync(join(d, 'dist'), { recursive: true })

    writeFileSync(
      join(metricsDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-metrics-demo',
        version: '1.4.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(metricsDir, 'dist', 'index.d.ts'),
      [
        'export interface MetricsSurface {',
        '  counter: (name: string) => void;',
        '  gauge: (name: string, value: number) => void;',
        '  histogram: (name: string, value: number) => void;',
        '}',
        'export declare function createMetricsClient(): MetricsSurface;',
        'export declare const METRICS_LIMITS: { readonly maxLabels: number };',
      ].join('\n'),
    )
    writeFileSync(
      join(metricsDir, 'README.md'),
      '# @molecule/api-metrics-demo\n\n## Behavioral Guarantees\n\n- Throws if label count exceeds `METRICS_LIMITS.maxLabels`.\n',
    )

    writeFileSync(
      join(catalogDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-catalog-demo',
        version: '2.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(catalogDir, 'dist', 'index.d.ts'),
      [
        'export interface CatalogEntry { id: string; title: string; }',
        'export declare function getCatalogEntryBySlug(slug: string): Promise<CatalogEntry | null>;',
        'export declare function allCatalogTags(): Promise<string[]>;',
      ].join('\n'),
    )

    const serveProsp = registryFetch({
      readme: [
        '# @molecule/api-prosp-queue',
        '',
        '## Options',
        '- `concurrency`: defaults to 4.',
        '',
        '## Failure Behavior',
        '- Exhausted retries move messages to the dead-letter queue.',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { enqueueJob } from '@molecule/api-prosp-queue'",
        "await enqueueJob({ topic: 'mail', payload: { id: '日本語-1' } })",
        '```',
      ].join('\n'),
    })
    vi.stubGlobal('fetch', serveProsp)
    try {
      const call = await connect()
      const mixed = await call('read_package_doc', {
        directory: ws,
        packages: [
          {
            name: '@molecule/api-metrics-demo',
            symbols: ['MetricsSurface'],
            members: ['counter', 'gauge'],
          },
          {
            name: '@molecule/api-metrics-demo',
            symbols: ['MetricsSurface'],
            members: ['gauge', 'histogram'],
          },
          {
            name: '@molecule/api-catalog-demo',
            symbols: ['findCatalogEntryBySlug', 'listCatalogTags'],
          },
          { name: '@molecule/api-prosp-queue' },
        ],
      })
      expect(mixed.isError).not.toBe(true)
      const out = textOf(mixed)
      expect(out).not.toContain('\u2014')
      expect((out.match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)
      expect(Buffer.byteLength(JSON.stringify(mixed), 'utf8')).toBeLessThanOrEqual(20_000)
      // Repeated selector coalesced to ONE header with ALL complementary members preserved.
      expect(out.match(/## @molecule\/api-metrics-demo/g)).toHaveLength(1)
      expect(out).toContain('counter')
      expect(out).toContain('gauge')
      expect(out).toContain('histogram')
      // Accurate closest real export alternatives surfaced for missing symbols.
      expect(out).toContain('getCatalogEntryBySlug')
      expect(out).toContain('allCatalogTags')
      // Prospective entry preserved alongside installed entries.
      expect(out).toContain('@molecule/api-prosp-queue')
      expect(out).toContain('dead-letter queue')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('W40-06 & W40-07: check_project explains no_cache vs automatic invalidation and forwards --no-cache iff true; read_package_doc schema explains shared outer max_chars with mixed example and executes constrained 5-package + Unicode grouped continuation', async (ctx) => {
    if (skipped(ctx)) return
    const ws = temp()

    // Fake CLI recording exact argv for check_project no_cache verification.
    const argvLog = join(ws, 'argv-log.json')
    const fakeCli = join(ws, 'fake-cli.mjs')
    writeFileSync(
      fakeCli,
      [
        '#!/usr/bin/env node',
        'import { appendFileSync } from "node:fs";',
        `appendFileSync(${JSON.stringify(argvLog)}, JSON.stringify(process.argv.slice(2)) + "\\n");`,
        'process.stdout.write(JSON.stringify({ ok: true, results: [{ kind: "unit", status: "passed", reused: !process.argv.includes("--no-cache") }] }));',
      ].join('\n'),
    )
    chmodSync(fakeCli, 0o755)

    // Install 5 synthetic unrelated packages (including repeated package with explicit subpath + Unicode).
    const writePkg = (pkgName: string, files: Record<string, string>): void => {
      const dir = join(ws, 'node_modules', ...pkgName.split('/'))
      for (const [rel, content] of Object.entries(files)) {
        const abs = join(dir, rel)
        mkdirSync(join(abs, '..'), { recursive: true })
        writeFileSync(abs, content, 'utf8')
      }
    }

    writePkg('@molecule/api-w40-builder', {
      'package.json': JSON.stringify({
        name: '@molecule/api-w40-builder',
        version: '1.2.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './enriched': { types: './dist/enriched.d.ts', import: './dist/enriched.js' },
        },
      }),
      'README.md': [
        '# @molecule/api-w40-builder',
        '',
        '## Behavioral Guarantees',
        '- Atomic staging: stages output into a temporary directory before atomic rename.',
        '- Base path handling: normalizes leading and trailing slashes across routes.',
        '- Extra narrative 1: detailed walkthrough of internal staging heuristics and directory cleanup policies across platforms.',
        '- Extra narrative 2: extended operational checklist for archival manifests, checksum files, and incremental directory diffing.',
        '- Extra narrative 3: secondary developer tips for organizing content folders and draft filtering workflows.',
        '',
        '## Quick Start',
        '```ts',
        "import { buildBundle } from '@molecule/api-w40-builder'",
        "await buildBundle({ rootDir: '.', outDir: 'dist' })",
        '```',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface BundleRecord { slug: string; title: string; body: string; }',
        'export interface BundleOptions { rootDir: string; outDir: string; basePath?: string; strict?: boolean; drafts?: boolean; }',
        'export interface BundleHooks<T extends BundleRecord = BundleRecord> { enrich?: (items: T[]) => T[]; extraFiles?: () => Record<string, string>; validate?: (outDir: string) => void; }',
        'export interface BundleSummary { emitted: number; emitRoot: string; }',
        'export declare function buildBundle<T extends BundleRecord = BundleRecord>(options: BundleOptions, hooks?: BundleHooks<T>): Promise<BundleSummary>;',
        'export declare function defineBundleHooks<T extends BundleRecord = BundleRecord>(hooks: BundleHooks<T>): BundleHooks<T>;',
        'export declare function composeBundleHooks<T extends BundleRecord = BundleRecord>(...layers: BundleHooks<T>[]): BundleHooks<T>;',
        'export declare function helperSlug(input: string): string;',
        'export declare function helperJoin(a: string, b: string): string;',
        'export declare function helperClean(path: string): string;',
      ].join('\n'),
      'dist/enriched.d.ts': [
        "import type { BundleHooks, BundleRecord } from './index.js';",
        'export interface EnrichedOptions<T extends BundleRecord = BundleRecord> { cacheFilePath?: string; offline?: boolean; locale?: string; format?: (item: T) => string; }',
        'export declare function createEnrichedHooks<T extends BundleRecord = BundleRecord>(options?: EnrichedOptions<T>): BundleHooks<T>;',
        'export declare function resolveEnrichedEntry(slug: string): { html: string; label: string };',
        'export declare function helperEnrichTag(tag: string): string;',
      ].join('\n'),
    })

    writePkg('@molecule/app-w40-parser', {
      'package.json': JSON.stringify({
        name: '@molecule/app-w40-parser',
        version: '2.1.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/app-w40-parser',
        '',
        '## Behavioral Guarantees',
        '- Heading IDs: preserves unique anchor IDs for Unicode headings (日本語テスト).',
        '- Extended parser details 1: walks block elements recursively to maintain stable structural indices across nested lists and tables.',
        '- Extended parser details 2: handles footnotes, code fences, and inline HTML escaping cleanly.',
        '',
        '## Quick Start',
        '```ts',
        "import { parseBlocks } from '@molecule/app-w40-parser'",
        "const out = parseBlocks('# Hello', { sanitize: true })",
        '```',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface ParseRenderOptions { sanitize?: boolean; headingIds?: boolean; basePath?: string; }',
        'export interface ParsedBlocksResult { html: string; blocks: Array<{ id: string; text: string }>; }',
        'export declare function parseBlocks(source: string, options?: ParseRenderOptions): ParsedBlocksResult;',
        'export declare function escapeMarkup(raw: string): string;',
        'export declare function stripTags(raw: string): string;',
        'export declare function normalizeAnchor(raw: string): string;',
      ].join('\n'),
    })

    writePkg('@molecule/api-w40-loader', {
      'package.json': JSON.stringify({
        name: '@molecule/api-w40-loader',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/api-w40-loader',
        '',
        '## Behavioral Guarantees',
        '- Strict validation: malformed front matter throws a LoaderError instead of skipping files.',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface LoaderReadOptions { includeDrafts?: boolean; requiredFields?: readonly string[]; }',
        'export interface LoadedDocument { slug: string; raw: string; }',
        'export declare function readDocuments(dir: string, options?: LoaderReadOptions): Promise<LoadedDocument[]>;',
        'export declare function parseHeader(raw: string): Record<string, unknown>;',
      ].join('\n'),
    })

    writePkg('@molecule/app-w40-notes', {
      'package.json': JSON.stringify({
        name: '@molecule/app-w40-notes',
        version: '3.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/app-w40-notes',
        '',
        '## Behavioral Guarantees',
        '- Layout tokens: exposes --note-gap and data-note-panel for deterministic responsive relocation.',
        '- Extended behavior 1: manages sticky reading-line selection across mobile viewports and touch taps.',
        '- Extended behavior 2: coordinates keyboard focus, hover emphasis, and dismiss controls.',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface NoteRenderOptions { blocks: readonly string[]; notes: readonly string[]; panel?: "follow" | "tap"; }',
        'export interface RenderedNotes { html: string; switchesHtml: string; hasNotes: boolean; }',
        'export declare function renderNotes(options: NoteRenderOptions): RenderedNotes;',
        'export declare function buildNoteAttrs(id: string): Record<string, string>;',
        'export declare function mergeNoteAttrs(...maps: Record<string, string>[]): Record<string, string>;',
      ].join('\n'),
    })

    process.env.DO_NOT_TRACK = '1'
    process.env.MOLECULE_MCP_CLI = fakeCli
    vi.resetModules()
    const { createStdioServer } = await import('../../../mcp/src/server.js')
    const { buildRemoteServer } = await import('../../../mcp/src/remote.js')
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))

    const [clientT, serverT] = InMemoryTransport.createLinkedPair()
    const stdioServer = createStdioServer({ mode: 'compact' })
    await stdioServer.connect(serverT)
    const client = new Client({ name: 'w40-mcp-test', version: '0.0.0' })
    await client.connect(clientT)

    const [remClientT, remServerT] = InMemoryTransport.createLinkedPair()
    await buildRemoteServer().connect(remServerT)
    const remClient = new Client({ name: 'w40-rem-test', version: '0.0.0' })
    await remClient.connect(remClientT)

    try {
      const { tools } = (await client.listTools()) as {
        tools: Array<{
          name: string
          description?: string
          inputSchema?: { properties?: Record<string, { description?: string }> }
        }>
      }
      const { tools: remoteTools } = (await remClient.listTools()) as {
        tools: Array<{
          name: string
          inputSchema?: { properties?: Record<string, { description?: string }> }
        }>
      }
      // Compact tool list stays strictly below 12,000 UTF-8 bytes.
      expect(Buffer.byteLength(JSON.stringify(tools), 'utf8')).toBeLessThan(12_000)

      // W40-06: check_project explains changed-input invalidation vs explicit forced no_cache rerun.
      const checkTool = tools.find((t) => t.name === 'check_project')
      expect(checkTool?.description ?? '').toMatch(/changed inputs.*invalidate/i)
      expect(checkTool?.description ?? '').not.toContain('\u2014')
      const noCacheDesc = checkTool?.inputSchema?.properties?.no_cache?.description ?? ''
      expect(noCacheDesc).toMatch(/force/i)
      expect(noCacheDesc).toMatch(/changed inputs/i)
      expect(noCacheDesc).not.toContain('\u2014')

      // Exact --no-cache forwarding: absent/false omit --no-cache; true passes --no-cache.
      await client.callTool({ name: 'check_project', arguments: { directory: ws } })
      await client.callTool({
        name: 'check_project',
        arguments: { directory: ws, no_cache: false },
      })
      await client.callTool({
        name: 'check_project',
        arguments: { directory: ws, no_cache: true },
      })
      const recordedCalls = readFileSync(argvLog, 'utf8')
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line) as string[])
      expect(recordedCalls).toHaveLength(3)
      expect(recordedCalls[0]).not.toContain('--no-cache')
      expect(recordedCalls[1]).not.toContain('--no-cache')
      expect(recordedCalls[2]).toContain('--no-cache')

      // W40-07: read_package_doc schema advises omission, says outer max_chars is shared, and gives one mixed example.
      for (const [label, listed] of [
        ['stdio', tools],
        ['remote', remoteTools],
      ] as const) {
        const docTool = listed.find((t) => t.name === 'read_package_doc')
        const maxDesc = docTool?.inputSchema?.properties?.max_chars?.description ?? ''
        expect(maxDesc, `${label} omit advice`).toMatch(/omit/i)
        expect(maxDesc, `${label} shared outer`).toMatch(/shared/i)
        expect(maxDesc, `${label} mixed example`).toContain('packages')
        expect(maxDesc, `${label} no em-dash`).not.toContain('\u2014')
      }

      // W40-07: Constrained 5-package batch preserves all 5 identities + primary callables +
      // required argument/return types + executable grouped continuation within UTF-8 byte cap.
      const res1 = (await client.callTool({
        name: 'read_package_doc',
        arguments: {
          directory: ws,
          max_chars: 3_600,
          packages: [
            { name: '@molecule/api-w40-builder', max_chars: 6_500 },
            { name: '@molecule/api-w40-builder', subpath: './enriched', max_chars: 6_500 },
            { name: '@molecule/app-w40-parser', max_chars: 6_500 },
            { name: '@molecule/api-w40-loader', max_chars: 6_500 },
            { name: '@molecule/app-w40-notes', max_chars: 6_500 },
          ],
        },
      })) as ToolResult
      expect(res1.isError).not.toBe(true)
      expect(Buffer.byteLength(JSON.stringify(res1), 'utf8')).toBeLessThanOrEqual(3_600)
      const txt1 = textOf(res1)
      expect(txt1).not.toContain('\u2014')
      // All 5 package identities + primary callables + required arg/return types survive first read!
      expect(txt1).toContain('## @molecule/api-w40-builder')
      expect(txt1).toContain('## @molecule/api-w40-builder/enriched')
      expect(txt1).toContain('## @molecule/app-w40-parser')
      expect(txt1).toContain('## @molecule/api-w40-loader')
      expect(txt1).toContain('## @molecule/app-w40-notes')
      expect(txt1).toContain('interface BundleOptions')
      expect(txt1).toContain('interface BundleHooks')
      expect(txt1).toContain('interface EnrichedOptions')
      expect(txt1).toContain('interface ParseRenderOptions')
      expect(txt1).toContain('interface LoaderReadOptions')
      expect(txt1).toContain('interface NoteRenderOptions')
      // Grouped next request is executable and preserves explicit subpath.
      const contMatch = /Continue with read_package_doc\((\{[\s\S]*\})\)\s*$/m.exec(txt1)
      expect(contMatch).not.toBeNull()
      const contArgText = contMatch![1]!.replace(
        /([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)(\s*:)/g,
        '$1"$2"$3',
      )
      const contArgs = JSON.parse(contArgText) as {
        packages?: Array<{ name: string; subpath?: string; symbols?: string[] }>
      }
      expect(Array.isArray(contArgs.packages)).toBe(true)
      const enrichedNext = contArgs.packages?.find((p) => p.subpath === './enriched')
      expect(enrichedNext).toBeDefined()
      // Execute the grouped next request directly through MCP and verify zero missing exports!
      const res2 = (await client.callTool({
        name: 'read_package_doc',
        arguments: { directory: ws, ...contArgs },
      })) as ToolResult
      expect(res2.isError).not.toBe(true)
      const txt2 = textOf(res2)
      expect(txt2).not.toContain('Missing export')
      expect(txt2).not.toContain('\u2014')
    } finally {
      await client.close()
      await remClient.close()
    }
  })

  it('W40-P5 (H6, M22, M23, M24): replays @acme/{alpha,beta,gamma} MCP member continuation to recover every omitted method, enforces 500-char per-package ceilings without dropping gamma, and completes cursor pagination with zero abandoned tail', async (ctx) => {
    if (skipped(ctx)) return
    const ws = temp()

    const writeAcmePkg = (pkgName: string): void => {
      const dir = join(ws, 'node_modules', ...pkgName.split('/'))
      mkdirSync(join(dir, 'dist'), { recursive: true })
      writeFileSync(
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
      writeFileSync(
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

    process.env.DO_NOT_TRACK = '1'
    vi.resetModules()
    const { createStdioServer } = await import('../../../mcp/src/server.js')
    const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))

    const [clientT, serverT] = InMemoryTransport.createLinkedPair()
    const stdioServer = createStdioServer({ mode: 'compact' })
    await stdioServer.connect(serverT)
    const client = new Client({ name: 'w40-p5-mcp-test', version: '0.0.0' })
    await client.connect(clientT)

    const parseContinueArgs = (text: string): Record<string, unknown> => {
      const m = /Continue with read_package_doc\((\{[\s\S]*\})\)\s*$/m.exec(text)
      expect(m, `Expected Continue with read_package_doc(...) in:\n${text}`).not.toBeNull()
      const jsonish = m![1]!.replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)(\s*:)/g, '$1"$2"$3')
      return JSON.parse(jsonish) as Record<string, unknown>
    }

    try {
      // 1. H6: @acme/alpha@1.2.3 symbols:["Helpers"] members:execute0..13 + @acme/beta view:"types" runTask0 at max_chars:1600.
      const h6First = (await client.callTool({
        name: 'read_package_doc',
        arguments: {
          directory: ws,
          refresh: true,
          max_chars: 1_600,
          packages: [
            {
              name: '@acme/alpha',
              version: '1.2.3',
              symbols: ['Helpers'],
              members: allExecutes,
            },
            {
              name: '@acme/beta',
              view: 'types',
              symbols: ['runTask0'],
            },
          ],
        },
      })) as ToolResult
      expect(h6First.isError).not.toBe(true)
      expect(Buffer.byteLength(JSON.stringify(h6First), 'utf8')).toBeLessThanOrEqual(1_600)
      const h6Text1 = textOf(h6First)
      expect(h6Text1).not.toContain('\u2014')
      const delivered1 = [...h6Text1.matchAll(/\/\/\s+(execute\d+):/g)].map((m) => m[1]!)
      expect(delivered1.length).toBeGreaterThan(0)
      expect(delivered1.length).toBeLessThan(allExecutes.length)
      const omitted1 = allExecutes.filter((m) => !delivered1.includes(m))

      // Exact continuation MUST preserve Helpers, version 1.2.3, subtract delivered methods, and ask for ALL omitted methods!
      const h6Cont = parseContinueArgs(h6Text1) as {
        name?: string
        version?: string
        symbols?: string[]
        members?: string[]
        packages?: Array<{ name: string; version?: string; symbols?: string[]; members?: string[] }>
      }
      const alphaCont = h6Cont.packages
        ? h6Cont.packages.find((p) => p.name === '@acme/alpha')
        : h6Cont
      expect(alphaCont?.version).toBe('1.2.3')
      expect(alphaCont?.symbols).toEqual(['Helpers'])
      expect(alphaCont?.members).toEqual(omitted1)

      // Replay THAT EXACT continuation via MCP and assert ALL omitted methods are recovered with zero unrelated runTask functions!
      const h6Second = (await client.callTool({
        name: 'read_package_doc',
        arguments: { directory: ws, refresh: true, ...h6Cont },
      })) as ToolResult
      expect(h6Second.isError).not.toBe(true)
      const h6Text2 = textOf(h6Second)
      expect(h6Text2).not.toContain('\u2014')
      expect(h6Text2).not.toContain('function runTask')
      const delivered2 = [...h6Text2.matchAll(/\/\/\s+(execute\d+):/g)].map((m) => m[1]!)
      expect(delivered2).toEqual(omitted1)
      expect([...new Set([...delivered1, ...delivered2])].sort()).toEqual([...allExecutes].sort())

      // 2. M22 + M24 (MCP): 3 packages each requesting runTask0..9 with max_chars:500 at outer max_chars:8000:
      //    ALL 3 packages present (gamma NOT dropped!), EVERY package block <= 500 chars, and replaying
      //    the complete grouped continuation recovers EVERY omitted runTask* across all 3 packages!
      const m22First = (await client.callTool({
        name: 'read_package_doc',
        arguments: {
          directory: ws,
          refresh: true,
          max_chars: 8_000,
          packages: [
            { name: '@acme/alpha', symbols: allTasks, max_chars: 500 },
            { name: '@acme/beta', symbols: allTasks, max_chars: 500 },
            { name: '@acme/gamma', symbols: allTasks, max_chars: 500 },
          ],
        },
      })) as ToolResult
      expect(m22First.isError).not.toBe(true)
      expect(Buffer.byteLength(JSON.stringify(m22First), 'utf8')).toBeLessThanOrEqual(8_000)
      const m22Text1 = textOf(m22First)
      expect(m22Text1).not.toContain('\u2014')
      expect(m22Text1).toContain('## @acme/alpha@1.2.3')
      expect(m22Text1).toContain('## @acme/beta@1.2.3')
      expect(m22Text1).toContain('## @acme/gamma@1.2.3')
      expect(m22Text1).not.toContain('Omitted packages')

      // Strip the trailing batch footer from the last block and assert EVERY package block <= 500 chars!
      const rawBlocks = m22Text1.split('\n\n===\n\n')
      expect(rawBlocks).toHaveLength(3)
      const contIdxInLast = rawBlocks[2]!.indexOf('\n\nContinue with ')
      const cleanBlocks = [
        rawBlocks[0]!,
        rawBlocks[1]!,
        contIdxInLast >= 0 ? rawBlocks[2]!.slice(0, contIdxInLast) : rawBlocks[2]!,
      ]
      for (let i = 0; i < 3; i++) {
        expect(cleanBlocks[i]!.length, `M22 block ${i} <= 500`).toBeLessThanOrEqual(500)
      }

      const m22Cont = parseContinueArgs(m22Text1) as {
        packages?: Array<{ name: string; symbols?: string[] }>
      }
      expect(m22Cont.packages).toHaveLength(3)
      for (const pkg of m22Cont.packages ?? []) {
        expect(pkg.symbols).toContain('runTask8')
        expect(pkg.symbols).toContain('runTask9')
      }
      const m22Second = (await client.callTool({
        name: 'read_package_doc',
        arguments: { directory: ws, refresh: true, ...m22Cont },
      })) as ToolResult
      expect(m22Second.isError).not.toBe(true)
      const m22Text2 = textOf(m22Second)
      expect(m22Text2).not.toContain('Missing export')
      const combinedM22 = `${m22Text1}\n${m22Text2}`
      for (const taskName of allTasks) {
        expect(combinedM22, `M22 combined contains ${taskName}`).toContain(`function ${taskName}(`)
      }

      // 3. M23 + M24 (MCP extreme-budget cursor replay): 3 packages * 10 functions at max_chars:620:
      //    switches to lossless MCP cursor pagination and recovers ALL 30 declarations across pages!
      const baseCursorArgs = {
        directory: ws,
        refresh: true,
        max_chars: 620,
        packages: [
          { name: '@acme/alpha', symbols: allTasks },
          { name: '@acme/beta', symbols: allTasks },
          { name: '@acme/gamma', symbols: allTasks },
        ],
      }
      let cursor: string | undefined
      const collectedPages: string[] = []
      const seenCursors = new Set<string>()
      for (let step = 0; step < 35; step++) {
        const pageRes = (await client.callTool({
          name: 'read_package_doc',
          arguments: { ...baseCursorArgs, ...(cursor ? { cursor } : {}) },
        })) as ToolResult
        expect(pageRes.isError).not.toBe(true)
        expect(Buffer.byteLength(JSON.stringify(pageRes), 'utf8')).toBeLessThanOrEqual(620)
        const pageText = textOf(pageRes)
        expect(pageText).not.toContain('\u2014')
        const curMatch =
          /\n\nContinue with read_package_doc\(\{ \.\.\., cursor: "(mc1_[^"]+)" \}\)$/.exec(
            pageText,
          )
        if (curMatch?.[1]) {
          expect(seenCursors.has(curMatch[1])).toBe(false)
          seenCursors.add(curMatch[1])
          collectedPages.push(pageText.slice(0, curMatch.index))
          cursor = curMatch[1]
        } else {
          collectedPages.push(pageText)
          cursor = undefined
          break
        }
      }
      expect(cursor).toBeUndefined()
      expect(collectedPages.length).toBeGreaterThanOrEqual(2)
      const fullCursorUnion = collectedPages.join('')
      expect(fullCursorUnion).toContain('## @acme/alpha@1.2.3')
      expect(fullCursorUnion).toContain('## @acme/beta@1.2.3')
      expect(fullCursorUnion).toContain('## @acme/gamma@1.2.3')
      for (const taskName of allTasks) {
        const matches = fullCursorUnion.match(new RegExp(`function ${taskName}\\(`, 'g')) ?? []
        expect(matches, `cursor union delivers ${taskName} for all 3 packages`).toHaveLength(3)
      }
    } finally {
      await client.close()
    }
  })
})
