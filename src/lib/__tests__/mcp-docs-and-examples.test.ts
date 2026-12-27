// @vitest-environment node
/**
 * The stdio MCP server's `read_package_doc` prints the same bounded README view `mlcl docs` does
 * (a long README as its overview and section index, or one `section`), and `find_example` runs
 * `mlcl examples`. Driven through the real server over an in-memory transport; `find_example`
 * runs against a stand-in CLI that prints the argv it was given.
 *
 * @module
 */

import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DOC_VIEW_MAX_CHARS } from '../package-doc-view.js'
import { registryFetch } from './helpers/npm-registry.js'

const MCP_DIR = join(import.meta.dirname, '..', '..', '..', 'mcp')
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
    const whole = textOf(await call('read_package_doc', { name: 'api-demo', directory: root }))
    expect(whole.length).toBeLessThan(DOC_VIEW_MAX_CHARS)
    expect(whole).toContain('Demo overview.')
    expect(whole).toContain('    demoQuery')
    expect(whole).toContain('read_package_doc with section: "<heading>"')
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

    it('bounds large 3+ package batches under a clean total budget without leaving unclosed code fences', async (ctx) => {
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
            'Overview text.',
            '',
            '## API',
            '',
            '```ts',
            // ~4,800 chars per package (below DOC_VIEW_MAX_CHARS) -> ~24 KB across 5 packages before batch cap.
            ...Array.from(
              { length: 75 },
              (_, i) => `export const line_${i} = "${pkg}_${'x'.repeat(28)}"`,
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
      expect(doc.length).toBeLessThan(13_500)
      expect(doc).toContain('trimmed for batch budget')
      for (const pkg of pkgNames) expect(doc).toContain(`## @molecule/${pkg}`)
      // Every fenced code block opened in the trimmed output must be cleanly closed (even fence count).
      const fenceLines = doc.split('\n').filter((line) => /^\s*```/.test(line))
      expect(fenceLines.length % 2).toBe(0)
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

describe('find_example', () => {
  /** A stand-in CLI that prints its argv as JSON. */
  function echoCli(): string {
    const script = join(temp(), 'echo-mlcl.mjs')
    writeFileSync(
      script,
      '#!/usr/bin/env node\nprocess.stdout.write(JSON.stringify(process.argv.slice(2)))\n',
    )
    chmodSync(script, 0o755)
    return script
  }

  it('runs mlcl examples with the query after --, so a leading dash stays part of it', async (ctx) => {
    if (skipped(ctx)) return
    const call = await connect(echoCli())
    expect(
      JSON.parse(textOf(await call('find_example', { query: '--all of the things' }))),
    ).toEqual(['examples', '--json', '--', '--all of the things'])
    expect(JSON.parse(textOf(await call('find_example', {})))).toEqual(['examples', '--json'])
  })

  it('prints a slice, or one of its files', async (ctx) => {
    if (skipped(ctx)) return
    const call = await connect(echoCli())
    expect(
      JSON.parse(
        textOf(
          await call('find_example', {
            slice: 'auth/oauth-google-login',
            file: 'api/bonds/oauth-google.ts',
          }),
        ),
      ),
    ).toEqual([
      'examples',
      '--json',
      '--file',
      'api/bonds/oauth-google.ts',
      '--',
      'auth/oauth-google-login',
    ])
  })

  it('refuses a slice that is not a <category>/<name> slug, and a file without a slice', async (ctx) => {
    if (skipped(ctx)) return
    const call = await connect(echoCli())
    expect((await call('find_example', { slice: '../../etc' })).isError).toBe(true)
    expect(textOf(await call('find_example', { file: 'a.ts' }))).toContain('Pass slice with file')
  })
})
