// @vitest-environment node
/**
 * End-to-end protocol tests for `check_package_upgrades` (both local stdio and
 * hosted remote MCP servers) and the passive once-per-session security/bugfix
 * upgrade hints appended to project-inspection tool responses.
 *
 * @module
 */
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'

const MCP_DIR = join(import.meta.dirname, '..', '..', '..', 'mcp')
const SDK_ESM = join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm')
const DEPS_MARKER = join(MCP_DIR, 'node_modules', 'execa', 'package.json')

interface ToolResult {
  isError?: boolean
  content?: Array<{ type: string; text?: string }>
}

const textOf = (result: ToolResult): string =>
  (result.content ?? [])
    .map((block) => block.text ?? '')
    .join('\n')
    .trim()

const dirs: string[] = []
function makeDir(prefix = 'mlcl-mcp-upgrades-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  dirs.push(dir)
  return dir
}

function writeJson(filePath: string, data: unknown): void {
  mkdirSync(dirname(filePath), { recursive: true })
  writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
}

function skipped(ctx: { skip: () => void }): boolean {
  if (existsSync(DEPS_MARKER)) return false
  console.warn('[mcp-package-upgrades] mcp/node_modules is not installed — SKIPPING.')
  ctx.skip()
  return true
}

const SAMPLE_RELEASES = {
  schemaVersion: 1,
  generatedFrom: '2026-12-11',
  packages: {
    '@molecule/api-emails-inbound-mailgun': {
      latest: '1.0.6',
      date: '2026-12-11',
      releases: [
        {
          version: '1.0.6',
          date: '2026-12-11',
          kind: 'patch',
          summary: 'Enforce constant-time HMAC signature verification.',
          security: true,
          bugfix: true,
        },
      ],
    },
    '@molecule/api-two-factor-otplib': {
      latest: '1.0.5',
      date: '2026-12-10',
      releases: [
        {
          version: '1.0.5',
          date: '2026-12-10',
          kind: 'patch',
          summary: 'Accept legacy 80-bit TOTP secrets when verifying codes.',
          bugfix: true,
        },
      ],
    },
    '@molecule/app-routing': {
      latest: '1.6.0',
      date: '2026-12-08',
      releases: [
        {
          version: '1.6.0',
          date: '2026-12-08',
          kind: 'minor',
          summary: 'Add typed search params helper.',
        },
      ],
    },
  },
}

/** Stand-in CLI that echoes argv or returns canned responses per command. */
function fakeCli(responderSource: string): string {
  const dir = makeDir('mlcl-mcp-fakecli-')
  const script = join(dir, 'fake-mlcl.mjs')
  writeFileSync(script, `#!/usr/bin/env node\n${responderSource}\n`, 'utf8')
  chmodSync(script, 0o755)
  return script
}

async function connectLocal(cli: string): Promise<{
  callTool: (name: string, args?: Record<string, unknown>) => Promise<ToolResult>
  listPrompts: () => Promise<{
    prompts: Array<{ name: string; description?: string; arguments?: Array<{ name: string }> }>
  }>
  getPrompt: (
    name: string,
    args?: Record<string, string>,
  ) => Promise<{
    description?: string
    messages: Array<{ role: string; content: { type: string; text?: string } }>
  }>
  close: () => Promise<void>
}> {
  process.env.DO_NOT_TRACK = '1'
  process.env.MOLECULE_MCP_CLI = cli
  vi.resetModules()

  const { moleculeServer } = await import('../../../mcp/src/server.js')
  const { resetUpgradeHintState } = await import('../../../mcp/src/upgrade-hint.js')
  resetUpgradeHintState()
  const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
  const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await moleculeServer.connect(serverTransport)
  const client = new Client({ name: 'upgrades-test-local', version: '0.0.0' })
  await client.connect(clientTransport)
  return {
    callTool: (name, args = {}) =>
      client.callTool({ name, arguments: args }) as Promise<ToolResult>,
    listPrompts: () =>
      client.listPrompts() as Promise<{
        prompts: Array<{ name: string; description?: string; arguments?: Array<{ name: string }> }>
      }>,
    getPrompt: (name, args) =>
      client.getPrompt({ name, arguments: args }) as Promise<{
        description?: string
        messages: Array<{ role: string; content: { type: string; text?: string } }>
      }>,
    close: () => client.close(),
  }
}

async function connectRemote(): Promise<{
  callTool: (name: string, args?: Record<string, unknown>) => Promise<ToolResult>
  listPrompts: () => Promise<{
    prompts: Array<{ name: string; description?: string; arguments?: Array<{ name: string }> }>
  }>
  getPrompt: (
    name: string,
    args?: Record<string, string>,
  ) => Promise<{
    description?: string
    messages: Array<{ role: string; content: { type: string; text?: string } }>
  }>
  close: () => Promise<void>
}> {
  process.env.DO_NOT_TRACK = '1'
  vi.resetModules()
  const { buildRemoteServer, clearRemoteCaches } = await import('../../../mcp/src/remote.js')
  clearRemoteCaches()
  const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
  const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await buildRemoteServer().connect(serverTransport)
  const client = new Client({ name: 'upgrades-test-remote', version: '0.0.0' })
  await client.connect(clientTransport)
  return {
    callTool: (name, args = {}) =>
      client.callTool({ name, arguments: args }) as Promise<ToolResult>,
    listPrompts: () =>
      client.listPrompts() as Promise<{
        prompts: Array<{ name: string; description?: string; arguments?: Array<{ name: string }> }>
      }>,
    getPrompt: (name, args) =>
      client.getPrompt({ name, arguments: args }) as Promise<{
        description?: string
        messages: Array<{ role: string; content: { type: string; text?: string } }>
      }>,
    close: () => client.close(),
  }
}

afterEach(() => {
  delete process.env.MOLECULE_MCP_CLI
  delete process.env.MOLECULE_RELEASES_FILE
  delete process.env.MOLECULE_UPGRADE_CHECK
  vi.resetModules()
})

afterAll(() => {
  delete process.env.DO_NOT_TRACK
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('MCP check_package_upgrades and passive upgrade hints', () => {
  it('stdio check_package_upgrades forwards flags to mlcl upgrade --dry-run --json', async (ctx) => {
    if (skipped(ctx)) return
    const cli = fakeCli(`
      const argv = process.argv.slice(2);
      process.stdout.write(JSON.stringify({ argv, cwd: process.cwd() }));
    `)
    const proj = makeDir('proj-')
    const { callTool, close } = await connectLocal(cli)
    try {
      const res = await callTool('check_package_upgrades', {
        directory: proj,
        scope: 'patch',
        filter: 'mailgun',
        offline: true,
      })
      const parsed = JSON.parse(textOf(res))
      expect(parsed.argv).toEqual([
        'upgrade',
        '--dry-run',
        '--json',
        '--patch',
        '--filter',
        'mailgun',
        '--offline',
      ])
    } finally {
      await close()
    }
  })

  it('check_project appends security/bugfix hint once per session per directory and ignores feature-only bumps', async (ctx) => {
    if (skipped(ctx)) return
    const checkReport = {
      ok: true,
      results: [{ kind: 'typecheck', name: 'typecheck', status: 'passed', durationMs: 5 }],
      cliUpgrade: { name: 'mlcl', current: '2.3.0', latest: '2.3.1', bump: 'patch' },
      upgrades: {
        total: 3,
        security: 1,
        bugfix: 2,
        packages: [
          {
            name: '@molecule/api-emails-inbound-mailgun',
            current: '1.0.5',
            latest: '1.0.6',
            bump: 'patch',
            security: true,
            bugfix: true,
            summary: 'Enforce constant-time HMAC signature verification.',
          },
          {
            name: '@molecule/api-two-factor-otplib',
            current: '1.0.4',
            latest: '1.0.5',
            bump: 'patch',
            security: false,
            bugfix: true,
            summary: 'Accept legacy 80-bit TOTP secrets when verifying codes.',
          },
          {
            name: '@molecule/app-routing',
            current: '1.5.0',
            latest: '1.6.0',
            bump: 'minor',
            security: false,
            bugfix: false,
            summary: 'Add typed search params helper.',
          },
        ],
      },
    }
    const cli = fakeCli(`process.stdout.write(${JSON.stringify(JSON.stringify(checkReport))});`)
    const projA = makeDir('proj-a-')
    const projB = makeDir('proj-b-')
    const { callTool, close } = await connectLocal(cli)
    try {
      // First call on projA includes the passive security/bugfix hint
      const first = textOf(await callTool('check_project', { directory: projA }))
      expect(first).toContain('PASSED')
      expect(first).toContain(
        '@molecule/api-emails-inbound-mailgun 1.0.5 -> 1.0.6 [security]: Enforce constant-time HMAC signature verification.',
      )
      expect(first).toContain(
        '@molecule/api-two-factor-otplib 1.0.4 -> 1.0.5 [bugfix]: Accept legacy 80-bit TOTP secrets when verifying codes.',
      )
      expect(first).toContain('mlcl CLI update available: 2.3.0 -> 2.3.1')
      expect(first).not.toContain('@molecule/app-routing')

      // Second call on projA is throttled (no repeated hint)
      const second = textOf(await callTool('check_project', { directory: projA }))
      expect(second).toContain('PASSED')
      expect(second).not.toContain('Molecule package updates available')

      // First call on a different directory (projB) still notifies once
      const other = textOf(await callTool('check_project', { directory: projB }))
      expect(other).toContain('Molecule package updates available')
    } finally {
      await close()
    }
  })

  it('check_env_vars embeds upgradeHint into valid JSON on first call and respects MOLECULE_UPGRADE_CHECK=0', async (ctx) => {
    if (skipped(ctx)) return
    const releasesFile = join(makeDir('rel-'), 'registry-releases.json')
    writeJson(releasesFile, SAMPLE_RELEASES)
    process.env.MOLECULE_RELEASES_FILE = releasesFile

    const proj = makeDir('env-proj-')
    writeJson(join(proj, 'api', 'package.json'), {
      dependencies: { '@molecule/api-two-factor-otplib': '1.0.4' },
    })

    const cli = fakeCli(`process.stdout.write(JSON.stringify({ vars: [], packages: [] }));`)
    const { callTool, close } = await connectLocal(cli)
    try {
      const first = JSON.parse(textOf(await callTool('check_env_vars', { directory: proj })))
      expect(first.upgradeHint).toContain('@molecule/api-two-factor-otplib 1.0.4 -> 1.0.5 [bugfix]')

      // Throttled on second call
      const second = JSON.parse(textOf(await callTool('check_env_vars', { directory: proj })))
      expect(second.upgradeHint).toBeUndefined()
    } finally {
      await close()
    }

    // Opt-out disables passive hint
    process.env.MOLECULE_UPGRADE_CHECK = '0'
    const secondConn = await connectLocal(cli)
    try {
      const optedOut = JSON.parse(
        textOf(await secondConn.callTool('check_env_vars', { directory: proj })),
      )
      expect(optedOut.upgradeHint).toBeUndefined()
    } finally {
      await secondConn.close()
    }
  })

  it('hosted remote check_package_upgrades compares installed versions and enforces the 250-entry cap', async (ctx) => {
    if (skipped(ctx)) return
    const releasesFile = join(makeDir('remote-rel-'), 'registry-releases.json')
    writeJson(releasesFile, SAMPLE_RELEASES)
    process.env.MOLECULE_RELEASES_FILE = releasesFile

    const { callTool, close } = await connectRemote()
    try {
      const res = await callTool('check_package_upgrades', {
        packages: {
          '@molecule/api-emails-inbound-mailgun': '1.0.5',
          '@molecule/app-routing': '1.5.0',
          express: '5.3.0',
        },
        scope: 'all',
      })
      const parsed = JSON.parse(textOf(res))
      expect(parsed.checkedCount).toBe(2)
      expect(parsed.securityCount).toBe(1)
      expect(parsed.bugfixCount).toBe(1)
      expect(parsed.upgrades.map((u: { name: string }) => u.name)).toEqual([
        '@molecule/api-emails-inbound-mailgun',
        '@molecule/app-routing',
      ])

      // Enforces 250-package cap cleanly
      const tooMany: Record<string, string> = {}
      for (let i = 0; i < 251; i++) tooMany[`@molecule/pkg-${i}`] = '1.0.0'
      const refused = await callTool('check_package_upgrades', { packages: tooMany })
      expect(refused.isError).toBe(true)
      expect(textOf(refused)).toContain('at most 250')
    } finally {
      await close()
    }
  })

  it('discoverLocalMoleculeDeps finds nested standalone sub-projects outside root workspaces', async () => {
    const { discoverLocalMoleculeDeps } = await import('../../../mcp/src/upgrade-hint.js')
    const proj = makeDir('nested-mcp-')
    writeJson(join(proj, 'package.json'), { name: 'root', workspaces: ['api', 'app'] })
    writeJson(join(proj, 'api', 'package.json'), {
      dependencies: { '@molecule/api-two-factor-otplib': '1.0.5' },
    })
    writeJson(join(proj, 'sites', 'status', 'package.json'), {
      name: 'status',
      workspaces: ['api'],
    })
    writeJson(join(proj, 'sites', 'status', 'api', 'package.json'), {
      dependencies: {
        '@molecule/api-two-factor-otplib': '1.0.4',
        '@molecule/api-emails-inbound-mailgun': '1.0.5',
      },
    })
    writeJson(join(proj, 'fixtures', 'ignored', 'package.json'), {
      dependencies: { '@molecule/app-routing': '1.0.0' },
    })

    const deps = discoverLocalMoleculeDeps(proj)
    expect(deps['@molecule/api-two-factor-otplib']).toBe('1.0.4')
    expect(deps['@molecule/api-emails-inbound-mailgun']).toBe('1.0.5')
    expect(deps['@molecule/app-routing']).toBeUndefined()
  })

  it('registers the `upgrade` MCP prompt on both local stdio and hosted remote servers', async (ctx) => {
    if (skipped(ctx)) return
    const cli = fakeCli('process.stdout.write("{}")')
    const local = await connectLocal(cli)
    const remote = await connectRemote()
    try {
      for (const conn of [local, remote]) {
        const listed = await conn.listPrompts()
        const prompt = listed.prompts.find((p) => p.name === 'upgrade')
        expect(prompt).toBeDefined()
        expect(prompt?.description).toContain('Upgrade')
        expect(prompt?.arguments?.map((a) => a.name).sort()).toEqual(['filter', 'scope'])

        const defaultResult = await conn.getPrompt('upgrade')
        expect(defaultResult.messages).toHaveLength(1)
        const defaultText = defaultResult.messages[0]?.content.text ?? ''
        expect(defaultText).not.toMatch(/^---/)
        expect(defaultText).toContain('npx mlcl upgrade --all')
        expect(defaultText).toContain('npx mlcl check')

        const scopedResult = await conn.getPrompt('upgrade', {
          scope: 'patch',
          filter: 'two-factor',
        })
        const scopedText = scopedResult.messages[0]?.content.text ?? ''
        expect(scopedText).toContain(
          'Requested upgrade command: `npx mlcl upgrade --patch --filter two-factor`',
        )

        // Unsafe shell metacharacters in filter must never be interpolated into the command hint.
        const unsafeResult = await conn.getPrompt('upgrade', {
          scope: 'minor',
          filter: 'two-factor; rm -rf /',
        })
        const unsafeText = unsafeResult.messages[0]?.content.text ?? ''
        expect(unsafeText).toContain('Requested upgrade command: `npx mlcl upgrade --minor`')
        expect(unsafeText).not.toContain('rm -rf')
      }
    } finally {
      await local.close()
      await remote.close()
    }
  })
})
