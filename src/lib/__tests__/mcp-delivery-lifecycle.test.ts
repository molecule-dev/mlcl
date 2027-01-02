// @vitest-environment node
import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import { clearRemoteCaches } from '../../../mcp/src/remote.js'
import { createStdioServer } from '../../../mcp/src/server.js'
import { PackageContractDeliveryTracker } from '../package-contract.js'
import { clearPackageContractCache } from '../package-contract-resolver.js'

const tempDirs: string[] = []
const spawnedChildren: ChildProcessWithoutNullStreams[] = []
const MLCL_ROOT = path.resolve(import.meta.dirname, '..', '..', '..')
const WORKSPACE_ROOT = path.resolve(MLCL_ROOT, '..')
const MCP_DIST_ENTRY = path.join(MLCL_ROOT, 'mcp', 'dist', 'index.js')
const SDK_ESM = path.join(
  MLCL_ROOT,
  'mcp',
  'node_modules',
  '@modelcontextprotocol',
  'sdk',
  'dist',
  'esm',
)

function makeWorkspace(prefix = 'mlcl-w39-mcp-'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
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

afterEach(async () => {
  clearPackageContractCache()
  clearRemoteCaches()
  while (spawnedChildren.length > 0) {
    const child = spawnedChildren.pop()!
    if (child.exitCode === null && !child.killed) {
      child.stdin.end()
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          if (child.exitCode === null) child.kill('SIGKILL')
          resolve()
        }, 1_500)
        child.once('exit', () => {
          clearTimeout(timer)
          resolve()
        })
      })
    }
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

interface StdioRpcClient {
  callTool(name: string, args: Record<string, unknown>): Promise<{ text: string; isError: boolean }>
  listTools(): Promise<string[]>
  close(): Promise<number | null>
}

async function startRealStdioMcp(
  cliArgs: string[] = [],
  extraEnv: Record<string, string | undefined> = {},
): Promise<StdioRpcClient> {
  const useCompiled = fs.existsSync(MCP_DIST_ENTRY)
  const execArgs = useCompiled
    ? [MCP_DIST_ENTRY, ...cliArgs]
    : ['--import', 'tsx', path.join(MLCL_ROOT, 'mcp', 'src', 'index.ts'), ...cliArgs]
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DO_NOT_TRACK: '1',
    MOLECULE_TELEMETRY: '0',
  }
  for (const [k, v] of Object.entries(extraEnv)) {
    if (v === undefined) delete env[k]
    else env[k] = v
  }

  const child = spawn(process.execPath, execArgs, {
    cwd: MLCL_ROOT,
    stdio: ['pipe', 'pipe', 'pipe'],
    env,
  })
  spawnedChildren.push(child)

  let nextId = 1
  const pending = new Map<
    number,
    { resolve: (msg: Record<string, unknown>) => void; reject: (err: Error) => void }
  >()
  let stdoutBuf = ''
  let stderrBuf = ''

  child.stderr.on('data', (chunk: Buffer) => {
    stderrBuf += chunk.toString('utf8')
  })

  child.stdout.on('data', (chunk: Buffer) => {
    stdoutBuf += chunk.toString('utf8')
    for (let nl = stdoutBuf.indexOf('\n'); nl >= 0; nl = stdoutBuf.indexOf('\n')) {
      const line = stdoutBuf.slice(0, nl).trim()
      stdoutBuf = stdoutBuf.slice(nl + 1)
      if (!line) continue
      const parsed = JSON.parse(line) as Record<string, unknown>
      if (typeof parsed.id === 'number') {
        const waiter = pending.get(parsed.id)
        if (waiter) {
          pending.delete(parsed.id)
          waiter.resolve(parsed)
        }
      }
    }
  })

  child.once('exit', (code) => {
    for (const [, waiter] of pending) {
      waiter.reject(new Error(`stdio MCP exited early (code=${code}): ${stderrBuf}`))
    }
    pending.clear()
  })

  const send = (payload: Record<string, unknown>): void => {
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...payload })}\n`)
  }

  const request = (
    method: string,
    params: Record<string, unknown>,
  ): Promise<Record<string, unknown>> =>
    new Promise((resolve, reject) => {
      const id = nextId++
      pending.set(id, { resolve, reject })
      send({ id, method, params })
    })

  await request('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'w39-lifecycle-test', version: '1.0.0' },
  })
  send({ method: 'notifications/initialized' })

  return {
    async listTools(): Promise<string[]> {
      const res = await request('tools/list', {})
      const result = res.result as { tools?: Array<{ name: string }> } | undefined
      return (result?.tools ?? []).map((t) => t.name)
    },
    async callTool(
      name: string,
      args: Record<string, unknown>,
    ): Promise<{ text: string; isError: boolean }> {
      const res = await request('tools/call', { name, arguments: args })
      if (res.error) {
        return { text: JSON.stringify(res.error), isError: true }
      }
      const result = res.result as {
        content?: Array<{ text?: string }>
        isError?: boolean
      }
      const text = (result?.content ?? []).map((c) => c.text ?? '').join('\n')
      return { text, isError: Boolean(result?.isError) }
    },
    async close(): Promise<number | null> {
      if (child.exitCode !== null) return child.exitCode
      const exited = new Promise<number | null>((resolve) => {
        child.once('exit', (code) => resolve(code))
      })
      child.stdin.end()
      return exited
    },
  }
}

describe('W39-03: real stdio MCP delivery lifecycle, batch allocator preservation, and staged commits', () => {
  it('replays Blog CLI ev=28 -> ev=46 on REAL production compact and --all-tools stdio servers with short backreference, intact missing-export suggestion, intact package redirect, and refresh: true recovery', async () => {
    const hasWorkspacePkgs =
      fs.existsSync(
        path.join(WORKSPACE_ROOT, 'node_modules', '@molecule', 'app-react', 'dist', 'index.d.ts'),
      ) &&
      fs.existsSync(
        path.join(
          WORKSPACE_ROOT,
          'node_modules',
          '@molecule',
          'api-resource-article',
          'dist',
          'router.d.ts',
        ),
      ) &&
      fs.existsSync(
        path.join(WORKSPACE_ROOT, 'node_modules', '@molecule', 'app-routing', 'dist', 'index.d.ts'),
      )

    let targetDir: string
    if (hasWorkspacePkgs) {
      targetDir = WORKSPACE_ROOT
    } else {
      targetDir = makeWorkspace('mlcl-w39-blog-replay-')
      installFixturePkg(targetDir, '@molecule/app-react', {
        'package.json': JSON.stringify({
          name: '@molecule/app-react',
          version: '5.0.5',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          '/**',
          ' * React bindings for molecule.dev.',
          ' * @remarks',
          ' * ### Behavioral Guarantees',
          ' * - **useAuth:** `status === "loading"` is undecided; redirect only on `status === "unauthenticated"`. A restore failure other than 401/403 never signs out.',
          ' * - **useListRoute:** throws Error when `pageSize` is not a positive safe integer or a protected view has no `auth`.',
          ' */',
          'export type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "unavailable";',
          'export interface UserProfile { id: string; email?: string; name?: string; }',
          'export interface UseAuthOptions { redirectTo?: string; }',
          'export interface UseAuthResult<T = UserProfile> {',
          '  status: AuthStatus;',
          '  isAuthenticated: boolean;',
          '  user: T | null;',
          '  login(email: string, password: string): Promise<void>;',
          '  logout(): Promise<void>;',
          '}',
          'export interface UseRouterResult {',
          '  pathname: string;',
          '  search: string;',
          '  navigate(to: string, opts?: { replace?: boolean }): void;',
          '}',
          'export interface ListRouteOptions<Filter extends string = string> {',
          '  pageSize?: number;',
          '  pageParam?: string;',
          '  defaultFilter?: Filter;',
          '}',
          'export interface ListRouteResult<Filter extends string = string> {',
          '  page: number;',
          '  pageSize: number;',
          '  filter: Filter;',
          '  setPage(next: number): void;',
          '}',
          'export declare function useAuth<T = UserProfile>(options?: UseAuthOptions): UseAuthResult<T>;',
          'export declare function useRouter(): UseRouterResult;',
          'export declare function useListRoute<Filter extends string = string>(options?: ListRouteOptions<Filter>): ListRouteResult<Filter>;',
        ].join('\n'),
      })
      installFixturePkg(targetDir, '@molecule/api-resource-article', {
        'package.json': JSON.stringify({
          name: '@molecule/api-resource-article',
          version: '1.12.8',
          exports: {
            '.': { types: './dist/index.d.ts', import: './dist/index.js' },
            './express': { types: './dist/router.d.ts', import: './dist/router.js' },
          },
        }),
        'dist/index.d.ts':
          'export interface Article { id: string; slug: string; title: string; }\n',
        'dist/router.d.ts': [
          'export interface CreateArticleRouterOptions {',
          '  registerAccessPolicy?: boolean;',
          '  enableFeed?: boolean;',
          '  enableFavorites?: boolean;',
          '  rateLimit?: boolean;',
          '}',
          'export declare function createArticleRouter(options?: CreateArticleRouterOptions): unknown;',
        ].join('\n'),
      })
      installFixturePkg(targetDir, '@molecule/app-routing', {
        'package.json': JSON.stringify({
          name: '@molecule/app-routing',
          version: '1.5.5',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          'export interface Router { navigate(path: string): void; getLocation(): { pathname: string }; }',
          'export declare function getRouter(): Router;',
        ].join('\n'),
      })
    }

    for (const cliArgs of [[], ['--all-tools']]) {
      const client = await startRealStdioMcp(cliArgs)
      try {
        const tools = await client.listTools()
        expect(tools).toContain('read_package_doc')

        // ev=28: initial targeted read of @molecule/app-react (budget large enough for a complete delivery)
        const ev28 = await client.callTool('read_package_doc', {
          directory: targetDir,
          name: '@molecule/app-react',
          symbols: ['useAuth', 'useRouter', 'useListRoute'],
          max_chars: 12_000,
        })
        expect(ev28.isError).toBe(false)
        expect(ev28.text).toContain('useAuth')
        expect(ev28.text).toContain('useRouter')
        expect(ev28.text).toContain('useListRoute')
        expect(ev28.text).not.toContain('Already delivered unchanged')
        expect(Buffer.byteLength(ev28.text, 'utf8')).toBeLessThanOrEqual(12_000)

        // ev=46: mixed batch repeating @molecule/app-react alongside missing export + wrong-package redirect
        const ev46 = await client.callTool('read_package_doc', {
          directory: targetDir,
          packages: [
            { name: '@molecule/app-react', symbols: ['useAuth', 'useRouter', 'useListRoute'] },
            { name: '@molecule/api-resource-article/express', symbols: ['ArticleRouterOptions'] },
            { name: '@molecule/app-routing', symbols: ['useRouter'] },
          ],
          max_chars: 4_500,
        })
        expect(ev46.isError).toBe(false)
        expect(Buffer.byteLength(ev46.text, 'utf8')).toBeLessThanOrEqual(4_500)
        expect(ev46.text).not.toContain('\u2014')

        // 1. @molecule/app-react collapses to a short recoverable backreference exposing refresh: true.
        expect(ev46.text).toContain('Already delivered unchanged in current context')
        expect(ev46.text).toContain('refresh: true')
        expect(ev46.text.length).toBeLessThan(ev28.text.length)

        // 2. Missing-export suggestion ArticleRouterOptions -> CreateArticleRouterOptions survives intact.
        expect(ev46.text).toContain('ArticleRouterOptions')
        expect(ev46.text).toContain('CreateArticleRouterOptions')

        // 3. Wrong-package redirect useRouter -> @molecule/app-react survives intact.
        expect(ev46.text).toContain('@molecule/app-routing')
        expect(ev46.text).toContain("exported by '@molecule/app-react'")

        // 4. Explicit `refresh: true` redelivers the full contract on the same stdio connection.
        const refreshed = await client.callTool('read_package_doc', {
          directory: targetDir,
          name: '@molecule/app-react',
          symbols: ['useAuth', 'useRouter', 'useListRoute'],
          max_chars: 12_000,
          refresh: true,
        })
        expect(refreshed.isError).toBe(false)
        expect(refreshed.text).not.toContain('Already delivered unchanged')
        expect(refreshed.text).toContain('function useAuth')
        expect(refreshed.text).toContain('function useListRoute')
      } finally {
        await client.close()
      }
    }
  }, 45_000)

  it('never assumes retained context across reconnects and invalidates on workspace, version, content, companion install, and local overlay changes', async () => {
    const wsA = makeWorkspace('mlcl-w39-wsa-')
    const wsB = makeWorkspace('mlcl-w39-wsb-')

    const pkgFilesV1 = {
      'package.json': JSON.stringify({
        name: '@acme/live-pkg',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        peerDependencies: { '@acme/optional-driver': '^1.0.0' },
        peerDependenciesMeta: { '@acme/optional-driver': { optional: true } },
        molecule: {
          contracts: {
            '.': {
              companions: [{ package: '@acme/optional-driver', when: 'Streaming driver support' }],
            },
          },
        },
      }),
      'dist/index.d.ts': [
        'export interface LiveInput { id: string; }',
        'export declare function runLive(input: LiveInput): Promise<string>;',
      ].join('\n'),
    }
    installFixturePkg(wsA, '@acme/live-pkg', pkgFilesV1)
    installFixturePkg(wsB, '@acme/live-pkg', pkgFilesV1)

    // Connection 1: delivers full contract, backreferences exact repeat, isolates wsB,
    // invalidates on version bump, .d.ts content change, and companion installation.
    const conn1 = await startRealStdioMcp()
    try {
      const first = await conn1.callTool('read_package_doc', {
        directory: wsA,
        name: '@acme/live-pkg',
        symbols: ['runLive'],
      })
      expect(first.text).toContain('function runLive(input: LiveInput)')
      expect(first.text).toContain('`@acme/optional-driver` [not installed]')

      const repeatSameWs = await conn1.callTool('read_package_doc', {
        directory: wsA,
        name: '@acme/live-pkg',
        symbols: ['runLive'],
      })
      expect(repeatSameWs.text).toContain('Already delivered unchanged in current context')
      expect(repeatSameWs.text).toContain('refresh: true')

      // Different workspace directory on same connection MUST NOT receive wsA's backreference.
      const diffWs = await conn1.callTool('read_package_doc', {
        directory: wsB,
        name: '@acme/live-pkg',
        symbols: ['runLive'],
      })
      expect(diffWs.text).toContain('function runLive(input: LiveInput)')
      expect(diffWs.text).not.toContain('Already delivered unchanged')

      // Version change in wsA invalidates delivery.
      installFixturePkg(wsA, '@acme/live-pkg', {
        ...pkgFilesV1,
        'package.json': JSON.stringify({
          ...JSON.parse(pkgFilesV1['package.json']),
          version: '1.1.0',
        }),
      })
      const afterVersion = await conn1.callTool('read_package_doc', {
        directory: wsA,
        name: '@acme/live-pkg',
        symbols: ['runLive'],
      })
      expect(afterVersion.text).toContain('@acme/live-pkg@1.1.0')
      expect(afterVersion.text).toContain('function runLive(input: LiveInput)')
      expect(afterVersion.text).not.toContain('Already delivered unchanged')

      // Same version, mutated `.d.ts` content digest invalidates delivery.
      installFixturePkg(wsA, '@acme/live-pkg', {
        'dist/index.d.ts': [
          'export interface LiveInput { id: string; mode?: "fast" | "strict"; }',
          'export declare function runLive(input: LiveInput): Promise<number>;',
        ].join('\n'),
      })
      const afterContent = await conn1.callTool('read_package_doc', {
        directory: wsA,
        name: '@acme/live-pkg',
        symbols: ['runLive'],
      })
      expect(afterContent.text).toContain('Promise<number>')
      expect(afterContent.text).not.toContain('Already delivered unchanged')

      // Installing the optional companion invalidates delivery and updates status.
      installFixturePkg(wsA, '@acme/optional-driver', {
        'package.json': JSON.stringify({ name: '@acme/optional-driver', version: '1.0.2' }),
      })
      const afterCompanion = await conn1.callTool('read_package_doc', {
        directory: wsA,
        name: '@acme/live-pkg',
        symbols: ['runLive'],
      })
      expect(afterCompanion.text).toContain('`@acme/optional-driver` [installed@1.0.2]')
      expect(afterCompanion.text).not.toContain('Already delivered unchanged')
    } finally {
      await conn1.close()
    }

    // Connection 2 (fresh process / reconnect): MUST NOT assume retained context from Connection 1.
    const conn2 = await startRealStdioMcp()
    try {
      const afterReconnect = await conn2.callTool('read_package_doc', {
        directory: wsA,
        name: '@acme/live-pkg',
        symbols: ['runLive'],
      })
      expect(afterReconnect.text).toContain('function runLive(input: LiveInput): Promise<number>')
      expect(afterReconnect.text).not.toContain('Already delivered unchanged')
    } finally {
      await conn2.close()
    }

    // Local overlay change invalidates delivery on the same connection.
    const overlayDir = makeWorkspace('mlcl-w39-overlay-')
    const overlayPkgDir = path.join(overlayDir, 'overlay-demo')
    fs.mkdirSync(path.join(overlayPkgDir, 'dist'), { recursive: true })
    fs.writeFileSync(
      path.join(overlayPkgDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/overlay-demo',
        version: '0.1.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    fs.writeFileSync(
      path.join(overlayPkgDir, 'dist', 'index.d.ts'),
      'export declare function runOverlay(): "v1";\n',
    )
    const connOverlay = await startRealStdioMcp([], { MOL_DEV_OVERLAY_DIR: overlayDir })
    try {
      const ov1 = await connOverlay.callTool('read_package_doc', {
        directory: wsA,
        name: '@molecule/overlay-demo',
        symbols: ['runOverlay'],
      })
      expect(ov1.text).toContain('"v1"')
      const ovRepeat = await connOverlay.callTool('read_package_doc', {
        directory: wsA,
        name: '@molecule/overlay-demo',
        symbols: ['runOverlay'],
      })
      expect(ovRepeat.text).toContain('Already delivered unchanged in current context')

      fs.writeFileSync(
        path.join(overlayPkgDir, 'dist', 'index.d.ts'),
        'export declare function runOverlay(): "v2";\n',
      )
      const ov2 = await connOverlay.callTool('read_package_doc', {
        directory: wsA,
        name: '@molecule/overlay-demo',
        symbols: ['runOverlay'],
      })
      expect(ov2.text).toContain('"v2"')
      expect(ov2.text).not.toContain('Already delivered unchanged')
    } finally {
      await connOverlay.close()
    }
  }, 45_000)

  it('redelivers omitted guarantees/types when repeated with a larger budget, handles multi-byte UTF-8 shrink trials without poisoning state, and handles concurrent batches cleanly', async () => {
    const ws = makeWorkspace('mlcl-w39-budget-')

    installFixturePkg(ws, '@acme/rich-guarantees', {
      'package.json': JSON.stringify({
        name: '@acme/rich-guarantees',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        '/**',
        ' * Rich guarantee package with multi-byte Unicode.',
        ' *',
        ' * @remarks',
        ' * ### Behavioral Guarantees',
        ' *',
        ' * - **Cache persistence:** keeps `.cache/items.json` across online and offline builds without discarding warm entries (日本語テスト文字列を含みます).',
        ' * - **Retry safety:** retries transient HTTP 503 failures up to 3 times with deterministic backoff and never caches invalid responses.',
        ' * - **Access isolation:** rejects cross-tenant reads with HTTP 404 so private drafts cannot be probed by non-authors.',
        ' */',
        'export interface VerboseAuditMetadata {',
        '  readonly requestId: string;',
        '  readonly tenantId: string;',
        '  readonly traceSpanId: string;',
        '  readonly regionCode: string;',
        '  readonly environmentName: string;',
        '  readonly releaseCommitSha: string;',
        '  readonly correlationId: string;',
        '  readonly callerPrincipalId: string;',
        '}',
        'export interface RichOptions {',
        '  readonly cacheFilePath?: string;',
        '  readonly offline?: boolean;',
        '  readonly maxRetries?: number;',
        '  readonly audit?: VerboseAuditMetadata;',
        '}',
        'export declare function executeRichJob(options?: RichOptions): Promise<{ ok: boolean; audit: VerboseAuditMetadata }>;',
      ].join('\n'),
    })

    installFixturePkg(ws, '@acme/concurrent-a', {
      'package.json': JSON.stringify({
        name: '@acme/concurrent-a',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function alphaTask(): string;\n',
    })
    installFixturePkg(ws, '@acme/concurrent-b', {
      'package.json': JSON.stringify({
        name: '@acme/concurrent-b',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function betaTask(): number;\n',
    })

    const client = await startRealStdioMcp()
    try {
      // 1. Tight explicit budget forces omission AND UTF-8 shrink fitting (multi-byte CJK bytes > chars).
      const tightBudget = 780
      const partial = await client.callTool('read_package_doc', {
        directory: ws,
        name: '@acme/rich-guarantees',
        symbols: ['executeRichJob'],
        max_chars: tightBudget,
      })
      expect(partial.isError).toBe(false)
      expect(Buffer.byteLength(partial.text, 'utf8')).toBeLessThanOrEqual(tightBudget)
      expect(partial.text).toContain('Omitted (budget):')

      // 2. Repeating the SAME selector with a larger budget MUST supply the missing material
      //    (never wrongly backreferencing an incomplete prior delivery!).
      const expanded = await client.callTool('read_package_doc', {
        directory: ws,
        name: '@acme/rich-guarantees',
        symbols: ['executeRichJob'],
        max_chars: 5_000,
      })
      expect(expanded.isError).toBe(false)
      expect(expanded.text).not.toContain('Already delivered unchanged')
      expect(expanded.text).toContain('Cache persistence:')
      expect(expanded.text).toContain('Retry safety:')
      expect(expanded.text).toContain('Access isolation:')
      expect(expanded.text).toContain('interface VerboseAuditMetadata')

      // 3. Now that the complete contract was delivered, an exact repeat collapses to a backreference.
      const completeRepeat = await client.callTool('read_package_doc', {
        directory: ws,
        name: '@acme/rich-guarantees',
        symbols: ['executeRichJob'],
        max_chars: 5_000,
      })
      expect(completeRepeat.text).toContain('Already delivered unchanged in current context')

      // 4. Failed/missing package lookup never poisons valid deliveries.
      const missingRes = await client.callTool('read_package_doc', {
        directory: ws,
        name: '@acme/does-not-exist-anywhere',
      })
      expect(missingRes.text).not.toContain('Already delivered unchanged')

      // 5. Concurrent batches over the same stdio connection succeed cleanly without corruption.
      const [batchA, batchB] = await Promise.all([
        client.callTool('read_package_doc', {
          directory: ws,
          packages: [{ name: '@acme/concurrent-a', symbols: ['alphaTask'] }],
        }),
        client.callTool('read_package_doc', {
          directory: ws,
          packages: [{ name: '@acme/concurrent-b', symbols: ['betaTask'] }],
        }),
      ])
      expect(batchA.text).toContain('function alphaTask(): string')
      expect(batchB.text).toContain('function betaTask(): number')

      const repeatConcurrent = await client.callTool('read_package_doc', {
        directory: ws,
        packages: [
          { name: '@acme/concurrent-a', symbols: ['alphaTask'] },
          { name: '@acme/concurrent-b', symbols: ['betaTask'] },
        ],
      })
      expect(repeatConcurrent.text).toContain('Already delivered unchanged in current context')
    } finally {
      await client.close()
    }
  }, 45_000)

  it('preserves injected deliveryTracker / getDeliveryContext overrides and trackDelivery: false opt-out in createStdioServer', async () => {
    const ws = makeWorkspace('mlcl-w39-override-')
    installFixturePkg(ws, '@acme/injected-pkg', {
      'package.json': JSON.stringify({
        name: '@acme/injected-pkg',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function pingInjected(): boolean;\n',
    })

    const { Client } = (await import(
      pathToFileURL(path.join(SDK_ESM, 'client', 'index.js')).href
    )) as {
      Client: new (info: { name: string; version: string }) => {
        connect(t: unknown): Promise<void>
        callTool(req: {
          name: string
          arguments: Record<string, unknown>
        }): Promise<{ content: Array<{ text?: string }> }>
        close(): Promise<void>
      }
    }
    const { InMemoryTransport } = (await import(
      pathToFileURL(path.join(SDK_ESM, 'inMemory.js')).href
    )) as { InMemoryTransport: { createLinkedPair(): [unknown, unknown] } }

    // 1. Injected tracker + dynamic contextEpoch / contextRetained.
    const tracker = new PackageContractDeliveryTracker()
    let epoch = 1
    let retained = true
    const [c1, s1] = InMemoryTransport.createLinkedPair()
    const server1 = createStdioServer({
      deliveryTracker: tracker,
      getDeliveryContext: () => ({ contextEpoch: epoch, contextRetained: retained }),
    })
    await server1.connect(s1 as Parameters<typeof server1.connect>[0])
    const client1 = new Client({ name: 'override-test', version: '0.0.0' })
    await client1.connect(c1)
    try {
      const textOf = (res: { content: Array<{ text?: string }> }): string =>
        res.content.map((c) => c.text ?? '').join('\n')

      const r1 = textOf(
        await client1.callTool({
          name: 'read_package_doc',
          arguments: { directory: ws, name: '@acme/injected-pkg', symbols: ['pingInjected'] },
        }),
      )
      expect(r1).toContain('function pingInjected(): boolean')

      const r2 = textOf(
        await client1.callTool({
          name: 'read_package_doc',
          arguments: { directory: ws, name: '@acme/injected-pkg', symbols: ['pingInjected'] },
        }),
      )
      expect(r2).toContain('Already delivered unchanged in current context')

      // contextRetained: false disables repeat suppression.
      retained = false
      const r3 = textOf(
        await client1.callTool({
          name: 'read_package_doc',
          arguments: { directory: ws, name: '@acme/injected-pkg', symbols: ['pingInjected'] },
        }),
      )
      expect(r3).toContain('function pingInjected(): boolean')
      expect(r3).not.toContain('Already delivered unchanged')

      // Epoch bump invalidates prior deliveries.
      retained = true
      epoch = 2
      const r4 = textOf(
        await client1.callTool({
          name: 'read_package_doc',
          arguments: { directory: ws, name: '@acme/injected-pkg', symbols: ['pingInjected'] },
        }),
      )
      expect(r4).toContain('function pingInjected(): boolean')
      expect(r4).not.toContain('Already delivered unchanged')
    } finally {
      await client1.close()
    }

    // 2. trackDelivery: false keeps stateless behavior when explicitly requested by a host/eval.
    const [c2, s2] = InMemoryTransport.createLinkedPair()
    const server2 = createStdioServer({ trackDelivery: false })
    await server2.connect(s2 as Parameters<typeof server2.connect>[0])
    const client2 = new Client({ name: 'stateless-test', version: '0.0.0' })
    await client2.connect(c2)
    try {
      const first = (
        await client2.callTool({
          name: 'read_package_doc',
          arguments: { directory: ws, name: '@acme/injected-pkg', symbols: ['pingInjected'] },
        })
      ).content
        .map((c) => c.text ?? '')
        .join('\n')
      const second = (
        await client2.callTool({
          name: 'read_package_doc',
          arguments: { directory: ws, name: '@acme/injected-pkg', symbols: ['pingInjected'] },
        })
      ).content
        .map((c) => c.text ?? '')
        .join('\n')
      expect(first).toContain('function pingInjected(): boolean')
      expect(second).toContain('function pingInjected(): boolean')
      expect(second).not.toContain('Already delivered unchanged')
    } finally {
      await client2.close()
    }
  })
})
