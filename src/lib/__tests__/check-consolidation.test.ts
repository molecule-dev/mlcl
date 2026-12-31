// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { createServer as createNetServer, type Server } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  computeBuildOutputDigest,
  computeWorkspaceFingerprints,
  discoverPackages,
  formatCheckReport,
  invalidateCheckCache,
  recommendedRerunSteps,
  runCheckLocal,
} from '../check.js'

const tempDirs: string[] = []
const openServers: Server[] = []

function makeFixture(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-check-l4-'))
  tempDirs.push(dir)
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(dir, rel)
    mkdirSync(abs.slice(0, abs.lastIndexOf('/')), { recursive: true })
    writeFileSync(abs, content)
  }
  return dir
}

function processIsRunning(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return (
      process.platform !== 'linux' ||
      !/^\d+ \(.*\) Z /.test(readFileSync(`/proc/${pid}/stat`, 'utf8'))
    )
  } catch (error) {
    if (['ESRCH', 'ENOENT'].includes((error as NodeJS.ErrnoException).code ?? '')) return false
    throw error
  }
}

async function bindPort(port = 0): Promise<{ server: Server; port: number }> {
  const server = createNetServer((socket) => socket.destroy())
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', resolve)
  })
  openServers.push(server)
  const addr = server.address()
  if (!addr || typeof addr === 'string') throw new Error('Expected TCP port')
  return { server, port: addr.port }
}

afterEach(async () => {
  while (openServers.length > 0) {
    const srv = openServers.pop()!
    await new Promise<void>((resolve) => srv.close(() => resolve()))
  }
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

describe('Wave 28 L4: consolidated check_project verification path', () => {
  it('runs cheap static quality checks EARLY and defers expensive build/unit/e2e/serve while listing every affected rerun step', async () => {
    const counterDir = mkdtempSync(join(tmpdir(), 'mlcl-l4-early-'))
    tempDirs.push(counterDir)
    const ranLog = join(counterDir, 'ran.log')
    const record = (name: string): string =>
      `node -e "require('node:fs').appendFileSync('${ranLog}', '${name}\\n')"`

    const root = makeFixture({
      'package.json': JSON.stringify({
        name: 'demo-workspace',
        workspaces: ['app'],
        scripts: { start: record('serve') },
      }),
      'app/package.json': JSON.stringify({
        name: 'demo-app',
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-header-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
        scripts: {
          typecheck: record('typecheck'),
          lint: record('lint'),
          build: record('build'),
          test: record('unit'),
          'test:e2e': record('e2e'),
        },
      }),
      'app/playwright.config.ts': 'export default {}\n',
      'app/src/App.tsx':
        "export const routes = [{ path: '/' }, { path: '/about' }, { path: '/login' }]\n",
      // Deliberate static quality violation: themeToggle={null} while dark-mode CSS exists.
      'app/src/components/Header.tsx':
        'import { AppHeader } from \'@molecule/app-header-react\'\nexport const Header = () => <AppHeader appName="Demo" navigation={{ label: "Main", links: { "/": { children: "Home", "aria-current": "page" } } }} themeToggle={null} />\n',
      'app/src/theme.css':
        ':root { --color-bg: #fff; }\n[data-mol-mode="dark"] { --color-bg: #111; }\n',
    })

    const res = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit', 'e2e'], smoke: true },
      { budgetMs: 30_000 },
    )
    if ('error' in res) throw new Error(res.error)

    expect(res.ok).toBe(false)
    const ran = existsSync(ranLog) ? readFileSync(ranLog, 'utf8').trim().split('\n') : []
    // Cheap lint + typecheck ran; expensive build, unit, e2e, and serve were deferred and NEVER spawned.
    expect(ran).toContain('lint')
    expect(ran).toContain('typecheck')
    expect(ran).not.toContain('build')
    expect(ran).not.toContain('unit')
    expect(ran).not.toContain('e2e')
    expect(ran).not.toContain('serve')

    const lintStep = res.results.find((r) => r.kind === 'lint')
    expect(lintStep?.status).toBe('failed')
    expect(lintStep?.errors.some((e) => e.includes('themeToggle={null}'))).toBe(true)

    for (const deferredKind of ['build', 'unit', 'e2e', 'serve'] as const) {
      const step = res.results.find((r) => r.kind === deferredKind)
      expect(step?.status, deferredKind).toBe('skipped')
      expect(step?.reason, deferredKind).toMatch(/^deferred:/)
    }

    // Never silently omit requested checks: rerun list explicitly includes lint plus every deferred step.
    expect(recommendedRerunSteps(res.results)).toEqual(['lint', 'build', 'unit', 'e2e', 'serve'])
    expect(res.report).toContain('--steps lint,build,unit,e2e,serve')
  })

  it('reuses unchanged passing steps safely, invalidates on source, script, config, dependency, and stale-build mutations, and respects noCache', async () => {
    const externalLogDir = mkdtempSync(join(tmpdir(), 'mlcl-l4-reuse-'))
    tempDirs.push(externalLogDir)
    const ranLog = join(externalLogDir, 'runs.log')
    const logRun = (label: string, extra = ''): string =>
      `node -e "require('node:fs').appendFileSync('${ranLog}', '${label}\\n'); ${extra}"`

    const root = makeFixture({
      'package.json': JSON.stringify({
        name: 'reuse-demo',
        scripts: {
          typecheck: logRun('typecheck'),
          lint: logRun('lint'),
          build: logRun(
            'build',
            "require('node:fs').mkdirSync('dist', { recursive: true }); require('node:fs').writeFileSync('dist/app.js', require('node:fs').readFileSync('src/index.ts', 'utf8'))",
          ),
          test: logRun('unit'),
        },
      }),
      'tsconfig.json': JSON.stringify({ compilerOptions: { strict: true } }),
      'scripts/helper.mjs': 'export const helperVersion = 1\n',
      'src/index.ts': 'export const value = 1\n',
      'src/__tests__/index.test.ts': 'export const testOk = true\n',
      'README.md': '# Reuse Demo\n',
    })

    const countRuns = (label: string): number =>
      existsSync(ranLog)
        ? readFileSync(ranLog, 'utf8')
            .trim()
            .split('\n')
            .filter((line) => line === label).length
        : 0

    // 1. Cold run executes every requested step.
    const first = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in first) throw new Error(first.error)
    expect(first.ok).toBe(true)
    expect(first.results.every((r) => !r.reused)).toBe(true)
    expect(countRuns('typecheck')).toBe(1)
    expect(countRuns('lint')).toBe(1)
    expect(countRuns('build')).toBe(1)
    expect(countRuns('unit')).toBe(1)
    expect(computeBuildOutputDigest(root)).not.toBeNull()

    // 2. Unchanged rerun reuses EVERY verified passing step with zero re-execution.
    const second = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in second) throw new Error(second.error)
    expect(second.ok).toBe(true)
    expect(second.results.every((r) => r.status === 'passed' && r.reused === true)).toBe(true)
    expect(second.report).toContain('reused (unchanged workspace inputs)')
    expect(countRuns('typecheck')).toBe(1)
    expect(countRuns('lint')).toBe(1)
    expect(countRuns('build')).toBe(1)
    expect(countRuns('unit')).toBe(1)

    // 3. Stale/deleted build artifact invalidates build reuse while typecheck/lint/unit still reuse.
    rmSync(join(root, 'dist'), { recursive: true, force: true })
    expect(computeBuildOutputDigest(root)).toBeNull()
    const afterStaleBuild = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterStaleBuild) throw new Error(afterStaleBuild.error)
    expect(afterStaleBuild.ok).toBe(true)
    expect(afterStaleBuild.results.find((r) => r.kind === 'build')?.reused).toBeUndefined()
    expect(afterStaleBuild.results.find((r) => r.kind === 'typecheck')?.reused).toBe(true)
    expect(countRuns('build')).toBe(2)
    expect(countRuns('typecheck')).toBe(1)

    // 3b. Mutating dist/ contents (stale build artifact) also invalidates build reuse.
    writeFileSync(join(root, 'dist', 'app.js'), '/* tampered stale build */\n')
    const afterMutatedDist = await runCheckLocal(root, { steps: ['build'] }, { budgetMs: 30_000 })
    if ('error' in afterMutatedDist) throw new Error(afterMutatedDist.error)
    expect(afterMutatedDist.results[0]?.reused).toBeUndefined()
    expect(countRuns('build')).toBe(3)

    // 4. Source file edit invalidates typecheck, lint, build, and unit.
    writeFileSync(join(root, 'src', 'index.ts'), 'export const value = 2\n')
    const afterSourceEdit = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterSourceEdit) throw new Error(afterSourceEdit.error)
    expect(afterSourceEdit.ok).toBe(true)
    expect(afterSourceEdit.results.every((r) => !r.reused)).toBe(true)
    expect(countRuns('typecheck')).toBe(2)
    expect(countRuns('lint')).toBe(2)
    expect(countRuns('build')).toBe(4)
    expect(countRuns('unit')).toBe(2)

    // 5. Script edit (scripts/helper.mjs) invalidates all steps.
    writeFileSync(join(root, 'scripts', 'helper.mjs'), 'export const helperVersion = 2\n')
    const afterScriptEdit = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterScriptEdit) throw new Error(afterScriptEdit.error)
    expect(afterScriptEdit.results.every((r) => !r.reused)).toBe(true)
    expect(countRuns('typecheck')).toBe(3)
    expect(countRuns('build')).toBe(5)

    // 6. Config edit (tsconfig.json) invalidates all steps.
    writeFileSync(
      join(root, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { strict: true, noUnusedLocals: true } }),
    )
    const afterConfigEdit = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterConfigEdit) throw new Error(afterConfigEdit.error)
    expect(afterConfigEdit.results.every((r) => !r.reused)).toBe(true)
    expect(countRuns('typecheck')).toBe(4)
    expect(countRuns('build')).toBe(6)

    // 7. Package manifest script edit invalidates all steps.
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>
    }
    pkg.scripts.typecheck = `${pkg.scripts.typecheck} && true`
    writeFileSync(join(root, 'package.json'), JSON.stringify(pkg))
    const afterManifestEdit = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterManifestEdit) throw new Error(afterManifestEdit.error)
    expect(afterManifestEdit.results.every((r) => !r.reused)).toBe(true)
    expect(countRuns('typecheck')).toBe(5)

    // 7b. Dependency lockfile edit (node_modules/.package-lock.json) invalidates all steps.
    mkdirSync(join(root, 'node_modules'), { recursive: true })
    writeFileSync(join(root, 'node_modules', '.package-lock.json'), '{"lockfileVersion":3}\n')
    const afterDepChange = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterDepChange) throw new Error(afterDepChange.error)
    expect(afterDepChange.results.every((r) => !r.reused)).toBe(true)
    expect(countRuns('typecheck')).toBe(6)

    // 8. Docs-only edit (README.md) invalidates lint while safely reusing typecheck/build/unit.
    writeFileSync(join(root, 'README.md'), '# Reuse Demo\n\nUpdated docs.\n')
    const afterDocEdit = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterDocEdit) throw new Error(afterDocEdit.error)
    expect(afterDocEdit.results.find((r) => r.kind === 'lint')?.reused).toBeUndefined()
    expect(afterDocEdit.results.find((r) => r.kind === 'typecheck')?.reused).toBe(true)
    expect(afterDocEdit.results.find((r) => r.kind === 'build')?.reused).toBe(true)
    expect(afterDocEdit.results.find((r) => r.kind === 'unit')?.reused).toBe(true)

    // 9. Explicit noCache: true forces fresh execution even on an unchanged workspace.
    const forcedFresh = await runCheckLocal(
      root,
      { steps: ['typecheck'], noCache: true },
      { budgetMs: 30_000 },
    )
    if ('error' in forcedFresh) throw new Error(forcedFresh.error)
    expect(forcedFresh.results[0]?.reused).toBeUndefined()
    expect(countRuns('typecheck')).toBe(7)

    // Fingerprint helper is deterministic and invalidateCheckCache clears persisted entries cleanly.
    const fp1 = computeWorkspaceFingerprints(root, discoverPackages(root))
    const fp2 = computeWorkspaceFingerprints(root, discoverPackages(root))
    expect(fp1?.byDir.get(root)).toEqual(fp2?.byDir.get(root))
    invalidateCheckCache(root)
    expect(
      existsSync(join(root, 'node_modules', '.cache', 'mlcl-check', 'verdict-cache.json')),
    ).toBe(false)
  })

  it('allocates isolated ephemeral ports for E2E without colliding with concurrent servers and guarantees clean descendant shutdown', async () => {
    // Occupy two busy ports to simulate concurrent dev/API servers.
    const busy1 = await bindPort(0)
    const busy2 = await bindPort(0)
    const externalDir = mkdtempSync(join(tmpdir(), 'mlcl-l4-e2e-'))
    tempDirs.push(externalDir)
    const envOut = join(externalDir, 'e2e-env.json')
    const childPidFile = join(externalDir, 'child-server.pid')

    const root = makeFixture({
      'package.json': JSON.stringify({
        name: 'fullstack-e2e-demo',
        workspaces: ['api', 'app'],
      }),
      'api/package.json': JSON.stringify({ name: 'demo-api' }),
      'app/package.json': JSON.stringify({
        name: 'demo-app',
        scripts: { 'test:e2e': 'node e2e-runner.cjs' },
      }),
      'app/playwright.config.ts': 'export default {}\n',
      'app/e2e-runner.cjs': `
        const { spawn } = require('node:child_process')
        const fs = require('node:fs')
        // Spawn a lingering child server inside the E2E process group to verify clean shutdown.
        const child = spawn(process.execPath, ['-e', 'const fs = require("node:fs"); fs.writeFileSync(${JSON.stringify(childPidFile)}, String(process.pid)); setInterval(() => {}, 1000)'], { stdio: 'ignore' })
        child.unref()
        const waitReady = () => {
          if (fs.existsSync(${JSON.stringify(childPidFile)})) {
            fs.writeFileSync(${JSON.stringify(envOut)}, JSON.stringify({
              PORT: process.env.PORT,
              API_PORT: process.env.API_PORT,
              VITE_PORT: process.env.VITE_PORT,
              APP_PORT: process.env.APP_PORT,
              VITE_HOST: process.env.VITE_HOST,
              VITE_OPEN: process.env.VITE_OPEN,
              VITE_API_PROXY_TARGET: process.env.VITE_API_PROXY_TARGET,
              MLCL_CHECK_ISOLATED_E2E: process.env.MLCL_CHECK_ISOLATED_E2E,
              MOL_E2E_ISOLATED: process.env.MOL_E2E_ISOLATED,
              SQLITE_PATH: process.env.SQLITE_PATH,
              DATABASE_PATH: process.env.DATABASE_PATH,
            }))
            console.log('  1 passed (0.1s)')
            process.exit(0)
          }
          setTimeout(waitReady, 20)
        }
        waitReady()
      `,
    })

    const savedPort = process.env.PORT
    const savedApiPort = process.env.API_PORT
    const savedVitePort = process.env.VITE_PORT
    const savedAppPort = process.env.APP_PORT
    const savedAppBase = process.env.APP_BASE
    const savedSqlitePath = process.env.SQLITE_PATH
    const savedDatabasePath = process.env.DATABASE_PATH
    const savedDatabaseUrl = process.env.DATABASE_URL
    delete process.env.PORT
    delete process.env.API_PORT
    delete process.env.VITE_PORT
    delete process.env.APP_PORT
    delete process.env.APP_BASE
    delete process.env.SQLITE_PATH
    delete process.env.DATABASE_PATH
    delete process.env.DATABASE_URL
    try {
      const res = await runCheckLocal(
        root,
        { steps: ['e2e'] },
        { budgetMs: 30_000, sandboxMarkerPath: join(externalDir, 'no-sandbox-marker') },
      )
      if ('error' in res) throw new Error(res.error)
      expect(res.ok).toBe(true)

      const captured = JSON.parse(readFileSync(envOut, 'utf8')) as Record<string, string>
      expect(Number(captured.PORT)).toBeGreaterThan(0)
      expect(captured.API_PORT).toBe(captured.PORT)
      expect(Number(captured.VITE_PORT)).toBeGreaterThan(0)
      expect(captured.APP_PORT).toBe(captured.VITE_PORT)
      expect(captured.PORT).not.toBe(captured.VITE_PORT)
      expect(Number(captured.PORT)).not.toBe(busy1.port)
      expect(Number(captured.VITE_PORT)).not.toBe(busy2.port)
      expect(captured.VITE_API_PROXY_TARGET).toBe(`http://127.0.0.1:${captured.PORT}`)
      expect(captured.VITE_OPEN).toBe('false')
      expect(captured.MLCL_CHECK_ISOLATED_E2E).toBe('1')
      expect(captured.MOL_E2E_ISOLATED).toBe('1')
      expect(captured.SQLITE_PATH).toBeTruthy()
      expect(captured.SQLITE_PATH).not.toContain('data/app.db')
      expect(captured.DATABASE_PATH).toBe(captured.SQLITE_PATH)

      // Lingering background server spawned inside E2E was cleanly reaped on exit.
      const childPid = Number(readFileSync(childPidFile, 'utf8'))
      expect(processIsRunning(childPid)).toBe(false)

      // Custom API_PORT/APP_PORT/DATABASE_PATH overrides are honored cleanly while still isolating E2E.
      const explicitDb = join(externalDir, 'explicit-e2e.db')
      process.env.API_PORT = '4010'
      process.env.APP_PORT = '3010'
      process.env.DATABASE_PATH = explicitDb
      const customRes = await runCheckLocal(
        root,
        { steps: ['e2e'], noCache: true },
        { budgetMs: 30_000, sandboxMarkerPath: join(externalDir, 'no-sandbox-marker') },
      )
      if ('error' in customRes) throw new Error(customRes.error)
      expect(customRes.ok).toBe(true)
      const customCaptured = JSON.parse(readFileSync(envOut, 'utf8')) as Record<string, string>
      expect(customCaptured.PORT).toBe('4010')
      expect(customCaptured.API_PORT).toBe('4010')
      expect(customCaptured.VITE_PORT).toBe('3010')
      expect(customCaptured.APP_PORT).toBe('3010')
      expect(customCaptured.VITE_API_PROXY_TARGET).toBe('http://127.0.0.1:4010')
      expect(customCaptured.MLCL_CHECK_ISOLATED_E2E).toBe('1')
      expect(customCaptured.MOL_E2E_ISOLATED).toBe('1')
      expect(customCaptured.SQLITE_PATH).toBe(explicitDb)
      expect(customCaptured.DATABASE_PATH).toBe(explicitDb)
    } finally {
      if (savedPort === undefined) delete process.env.PORT
      else process.env.PORT = savedPort
      if (savedApiPort === undefined) delete process.env.API_PORT
      else process.env.API_PORT = savedApiPort
      if (savedVitePort === undefined) delete process.env.VITE_PORT
      else process.env.VITE_PORT = savedVitePort
      if (savedAppPort === undefined) delete process.env.APP_PORT
      else process.env.APP_PORT = savedAppPort
      if (savedAppBase === undefined) delete process.env.APP_BASE
      else process.env.APP_BASE = savedAppBase
      if (savedSqlitePath === undefined) delete process.env.SQLITE_PATH
      else process.env.SQLITE_PATH = savedSqlitePath
      if (savedDatabasePath === undefined) delete process.env.DATABASE_PATH
      else process.env.DATABASE_PATH = savedDatabasePath
      if (savedDatabaseUrl === undefined) delete process.env.DATABASE_URL
      else process.env.DATABASE_URL = savedDatabaseUrl
    }
  })

  it('runs isolated production smoke (smoke: true) on an ephemeral port after build and stops the server cleanly', async () => {
    const externalDir = mkdtempSync(join(tmpdir(), 'mlcl-l4-smoke-'))
    tempDirs.push(externalDir)
    const serverPidFile = join(externalDir, 'smoke.pid')
    const boundPortFile = join(externalDir, 'smoke.port')

    // Start a concurrent HTTP server on a port to confirm smoke never collides with existing servers.
    const concurrent = createHttpServer((_req, res) => {
      res.statusCode = 200
      res.end('concurrent')
    })
    await new Promise<void>((resolve) => concurrent.listen(0, '127.0.0.1', resolve))
    openServers.push(concurrent)
    const concurrentAddr = concurrent.address()
    const concurrentPort =
      concurrentAddr && typeof concurrentAddr === 'object' ? concurrentAddr.port : 0

    const root = makeFixture({
      'package.json': JSON.stringify({
        name: 'smoke-demo',
        scripts: {
          build:
            "node -e \"const fs = require('node:fs'); fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', '<h1>Built</h1>')\"",
          start: 'node prod-server.cjs',
        },
      }),
      'prod-server.cjs': `
        const http = require('node:http')
        const fs = require('node:fs')
        if (!fs.existsSync('dist/index.html')) {
          console.error('dist missing')
          process.exit(1)
        }
        const port = Number(process.env.PORT)
        fs.writeFileSync(${JSON.stringify(serverPidFile)}, String(process.pid))
        fs.writeFileSync(${JSON.stringify(boundPortFile)}, String(port))
        const server = http.createServer((req, res) => {
          res.statusCode = 200
          res.end(fs.readFileSync('dist/index.html', 'utf8'))
        })
        server.listen(port, '127.0.0.1')
      `,
    })

    const res = await runCheckLocal(root, { steps: ['build'], smoke: true }, { budgetMs: 30_000 })
    if ('error' in res) throw new Error(res.error)
    expect(res.ok).toBe(true)
    expect(res.results.map((r) => [r.kind, r.status])).toEqual([
      ['build', 'passed'],
      ['serve', 'passed'],
    ])
    const smokePort = Number(readFileSync(boundPortFile, 'utf8'))
    expect(smokePort).toBeGreaterThan(0)
    expect(smokePort).not.toBe(concurrentPort)
    const smokePid = Number(readFileSync(serverPidFile, 'utf8'))
    expect(processIsRunning(smokePid)).toBe(false)
    expect(formatCheckReport(res.results, 500)).toContain('PASS serve')
  })
})
