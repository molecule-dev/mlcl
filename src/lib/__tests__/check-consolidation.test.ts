// @vitest-environment node
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { createServer as createNetServer, type Server } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  type BrowserPreflightRunner,
  computeBuildOutputDigest,
  computeWorkspaceFingerprints,
  discoverPackages,
  formatCheckReport,
  groupErrorsByRule,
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

  it('Wave 30 P1-F: reuses passing lint(fix:true) on unchanged files, invalidates with exact change proof on dependent edits, and summarizes passed steps in targeted rerun recommendations', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-wave30-check-proof-'))
    tempDirs.push(dir)
    const ranLog = join(dir, '.step-runs.log')
    const writeStep = (label: string, extra = ''): string =>
      `node -e "const fs=require('node:fs');fs.appendFileSync('${ranLog}','${label}\\n');${extra}"`

    // Real executable fake eslint bin so `fix: true` triggers `mutatesFiles: true` via `-- --fix`,
    // mutates `src/bookings.ts` on the first run, and lets downstream steps fingerprint post-fix state.
    const fakeEslint = [
      '#!/usr/bin/env node',
      "const fs = require('node:fs')",
      "const path = require('node:path')",
      `fs.appendFileSync(${JSON.stringify(ranLog)}, 'lint\\n')`,
      "if (process.argv.includes('--fix')) {",
      "  const target = path.join(process.cwd(), 'src', 'bookings.ts')",
      "  const current = fs.readFileSync(target, 'utf8')",
      "  if (current.includes(';')) fs.writeFileSync(target, current.replace(/;/g, ''))",
      '}',
      '',
    ].join('\n')

    const root = makeFixture({
      'package.json': JSON.stringify({
        name: 'booking-app',
        scripts: {
          typecheck: writeStep('typecheck'),
          lint: 'eslint .',
          build: writeStep(
            'build',
            "fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/bundle.js',fs.readFileSync('src/bookings.ts','utf8'));",
          ),
          test: writeStep('unit', "console.log('Tests  6 passed (6)');"),
        },
      }),
      'node_modules/.bin/eslint': fakeEslint,
      'tsconfig.json': JSON.stringify({ compilerOptions: { strict: true } }),
      'src/bookings.ts': 'export const slots = 4;\n',
      'src/__tests__/bookings.test.ts': 'export const ok = true\n',
      'README.md': '# Booking App\n',
    })
    chmodSync(join(root, 'node_modules', '.bin', 'eslint'), 0o755)

    const countRuns = (label: string): number =>
      existsSync(ranLog)
        ? readFileSync(ranLog, 'utf8')
            .trim()
            .split('\n')
            .filter((line) => line === label).length
        : 0

    // 1. Cold run with fix: true executes mutating lint (fixing src/bookings.ts) + downstream steps.
    const r1 = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'], fix: true },
      { budgetMs: 30_000 },
    )
    if ('error' in r1) throw new Error(r1.error)
    expect(r1.ok, r1.report).toBe(true)
    expect(readFileSync(join(root, 'src', 'bookings.ts'), 'utf8')).toBe('export const slots = 4\n')
    expect(countRuns('lint')).toBe(1)
    expect(countRuns('typecheck')).toBe(1)
    expect(countRuns('build')).toBe(1)
    expect(countRuns('unit')).toBe(1)

    // 2. Unchanged rerun with fix: true reuses ALL four passing steps (including mutating lint!).
    const r2 = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'], fix: true },
      { budgetMs: 30_000 },
    )
    if ('error' in r2) throw new Error(r2.error)
    expect(r2.ok, r2.report).toBe(true)
    expect(r2.results.every((s) => s.status === 'passed' && s.reused === true)).toBe(true)
    expect(r2.report).toContain('4 reused')
    expect(r2.report).not.toContain('\u2014')
    expect(countRuns('lint')).toBe(1)
    expect(countRuns('typecheck')).toBe(1)
    expect(countRuns('build')).toBe(1)
    expect(countRuns('unit')).toBe(1)

    // 3. Test-only edit invalidates dependent steps with concise "test source changed" proof.
    writeFileSync(join(root, 'src', '__tests__', 'bookings.test.ts'), 'export const ok = 2\n')
    const r3 = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'], fix: true },
      { budgetMs: 30_000 },
    )
    if ('error' in r3) throw new Error(r3.error)
    expect(r3.ok, r3.report).toBe(true)
    expect(r3.results.find((s) => s.kind === 'unit')?.rerunReason).toContain('test source changed')
    expect(r3.report).toContain('re-ran (test source changed)')
    expect(r3.report).not.toContain('\u2014')

    // 4. Docs-only edit reuses typecheck/build/unit and re-runs ONLY lint with "docs changed" proof!
    writeFileSync(join(root, 'README.md'), '# Booking App\n\nUpdated.\n')
    const r4 = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'], fix: true },
      { budgetMs: 30_000 },
    )
    if ('error' in r4) throw new Error(r4.error)
    expect(r4.ok, r4.report).toBe(true)
    expect(r4.results.find((s) => s.kind === 'lint')?.reused).toBeUndefined()
    expect(r4.results.find((s) => s.kind === 'lint')?.rerunReason).toBe('docs changed')
    expect(r4.results.find((s) => s.kind === 'typecheck')?.reused).toBe(true)
    expect(r4.results.find((s) => s.kind === 'build')?.reused).toBe(true)
    expect(r4.results.find((s) => s.kind === 'unit')?.reused).toBe(true)
    expect(r4.report).toContain('3 reused, 1 re-ran')
    expect(r4.report).toContain('re-ran (docs changed)')

    // 5. Targeted rerun recommendation names already-passing steps concisely alongside the failed step.
    const partialReport = formatCheckReport(
      [
        {
          kind: 'typecheck',
          name: 'typecheck (app)',
          status: 'passed',
          durationMs: 0,
          errors: [],
          errorTotal: 0,
          reused: true,
          reuseReason: 'unchanged workspace inputs',
          logPath: '',
        },
        {
          kind: 'lint',
          name: 'lint (app)',
          status: 'failed',
          durationMs: 220,
          errors: ['src/App.tsx:4: unused import'],
          errorTotal: 1,
          rerunReason: 'app source changed',
          logPath: '',
        },
        {
          kind: 'unit',
          name: 'unit (app)',
          status: 'passed',
          durationMs: 310,
          errors: [],
          errorTotal: 0,
          summary: 'Tests 6 passed (6)',
          logPath: '',
        },
      ],
      530,
    )
    expect(partialReport).toContain('re-ran (app source changed)')
    expect(partialReport).toContain('Rerun only failed steps:')
    expect(partialReport).toContain('--steps lint')
    expect(partialReport).toContain('Passed (reused if unchanged): typecheck (app), unit (app).')
    expect(partialReport).not.toContain('\u2014')
  })

  it('Wave 31: reuses unchanged API and test-excluding build steps across test-only edits while failing closed when app imports tests or contracts change, and emits minimal failed-step rerun guidance', async () => {
    const logDir = mkdtempSync(join(tmpdir(), 'mlcl-wave31-check-reuse-'))
    tempDirs.push(logDir)
    const ranLog = join(logDir, '.runs.log')
    const logBin = (label: string, extra = ''): string =>
      [
        '#!/usr/bin/env node',
        "const fs = require('node:fs')",
        `fs.appendFileSync(${JSON.stringify(ranLog)}, ${JSON.stringify(`${label}\n`)})`,
        extra,
        '',
      ].join('\n')

    const root = makeFixture({
      'package.json': JSON.stringify({
        name: 'fullstack-reuse-demo',
        private: true,
        workspaces: ['api', 'app'],
      }),
      'README.md': '# Reuse Demo\n',
      'node_modules/.bin/tsc': logBin(
        'tsc',
        "if (process.cwd().endsWith('/api') && process.argv.includes('tsconfig.build.json')) { fs.mkdirSync('dist',{recursive:true}); fs.writeFileSync('dist/index.js','export const ok=1\\n'); }",
      ),
      'node_modules/.bin/vite': logBin(
        'vite',
        "fs.mkdirSync('dist',{recursive:true}); fs.writeFileSync('dist/index.html','<h1>app</h1>');",
      ),
      'api/package.json': JSON.stringify({
        name: 'reuse-api',
        scripts: {
          typecheck: 'tsc --noEmit',
          lint: `node -e "require('node:fs').appendFileSync('${ranLog}', 'lint-api\\n')"`,
          build: 'tsc -p tsconfig.build.json',
          test: `node -e "require('node:fs').appendFileSync('${ranLog}', 'unit-api\\n'); console.log('Tests  3 passed (3)')"`,
        },
        dependencies: { '@molecule/api-http': '1.0.0' },
      }),
      'api/tsconfig.json': JSON.stringify({
        compilerOptions: { strict: true, noEmit: true },
        include: ['src'],
      }),
      'api/tsconfig.build.json': JSON.stringify({
        compilerOptions: { strict: true, outDir: 'dist' },
        include: ['src'],
        exclude: ['src/**/__tests__/**', 'src/**/*.test.ts', 'src/**/*.spec.ts'],
      }),
      'api/src/types/contracts.ts': 'export interface NoteDto { id: string; title: string }\n',
      'api/src/index.ts': "export type { NoteDto } from './types/contracts.js'\n",
      'api/src/__tests__/notes.test.ts': 'export const apiTest = 1\n',
      'app/package.json': JSON.stringify({
        name: 'reuse-app',
        scripts: {
          typecheck: 'tsc --noEmit',
          lint: `node -e "require('node:fs').appendFileSync('${ranLog}', 'lint-app\\n')"`,
          build: 'tsc --noEmit && vite build',
          test: `node -e "require('node:fs').appendFileSync('${ranLog}', 'unit-app\\n'); console.log('Tests  4 passed (4)')"`,
        },
        dependencies: { react: '19.0.0', '@molecule/app-ui-react': '1.0.0' },
      }),
      'app/tsconfig.json': JSON.stringify({
        compilerOptions: { strict: true, noEmit: true },
        include: ['src'],
      }),
      'app/src/types/api.d.ts': "export type * from '../../../api/src/types/contracts.js'\n",
      'app/src/App.tsx': 'export function App() { return null }\n',
      'app/src/__tests__/app.test.tsx': 'export const appTest = 1\n',
    })
    chmodSync(join(root, 'node_modules', '.bin', 'tsc'), 0o755)
    chmodSync(join(root, 'node_modules', '.bin', 'vite'), 0o755)

    // 1. Cold full run populates cache for both api and app.
    const cold = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in cold) throw new Error(cold.error)
    expect(cold.ok, cold.report).toBe(true)

    // 2. Test-only edit in `app/src/__tests__/app.test.tsx`:
    //    - ALL api steps (`typecheck (api)`, `lint (api)`, `build (api)`, `unit (api)`) MUST be reused!
    //    - `build (app)` (`vite build`, test-excluding) MUST also be reused!
    //    - ONLY `typecheck (app)`, `lint (app)`, `unit (app)` re-run with `test source changed`.
    writeFileSync(
      join(root, 'app', 'src', '__tests__', 'app.test.tsx'),
      'export const appTest = 2\n',
    )
    const afterAppTestEdit = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterAppTestEdit) throw new Error(afterAppTestEdit.error)
    expect(afterAppTestEdit.ok, afterAppTestEdit.report).toBe(true)
    const byName = (
      res: typeof afterAppTestEdit,
      name: string,
    ): (typeof afterAppTestEdit.results)[number] | undefined =>
      res.results.find((s) => s.name === name)
    expect(byName(afterAppTestEdit, 'typecheck (api)')?.reused).toBe(true)
    expect(byName(afterAppTestEdit, 'lint (api)')?.reused).toBe(true)
    expect(byName(afterAppTestEdit, 'build (api)')?.reused).toBe(true)
    expect(byName(afterAppTestEdit, 'unit (api)')?.reused).toBe(true)
    expect(byName(afterAppTestEdit, 'build (app)')?.reused).toBe(true)
    expect(byName(afterAppTestEdit, 'typecheck (app)')?.reused).toBeUndefined()
    expect(byName(afterAppTestEdit, 'lint (app)')?.reused).toBeUndefined()
    expect(byName(afterAppTestEdit, 'unit (app)')?.reused).toBeUndefined()
    expect(byName(afterAppTestEdit, 'unit (app)')?.rerunReason).toBe('test source changed')

    // 3. Test-only edit in `api/src/__tests__/notes.test.ts`:
    //    - ALL app steps (`typecheck (app)`, `lint (app)`, `build (app)`, `unit (app)`) MUST be reused!
    //    - `build (api)` (`tsc -p tsconfig.build.json`, excludes tests) MUST also be reused!
    writeFileSync(
      join(root, 'api', 'src', '__tests__', 'notes.test.ts'),
      'export const apiTest = 2\n',
    )
    const afterApiTestEdit = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterApiTestEdit) throw new Error(afterApiTestEdit.error)
    expect(afterApiTestEdit.ok, afterApiTestEdit.report).toBe(true)
    expect(byName(afterApiTestEdit, 'typecheck (app)')?.reused).toBe(true)
    expect(byName(afterApiTestEdit, 'lint (app)')?.reused).toBe(true)
    expect(byName(afterApiTestEdit, 'build (app)')?.reused).toBe(true)
    expect(byName(afterApiTestEdit, 'unit (app)')?.reused).toBe(true)
    expect(byName(afterApiTestEdit, 'build (api)')?.reused).toBe(true)
    expect(byName(afterApiTestEdit, 'typecheck (api)')?.reused).toBeUndefined()
    expect(byName(afterApiTestEdit, 'lint (api)')?.reused).toBeUndefined()
    expect(byName(afterApiTestEdit, 'unit (api)')?.reused).toBeUndefined()

    // 4. Shared DTO edit (`api/src/types/contracts.ts`) invalidates BOTH api and app builds/typechecks!
    writeFileSync(
      join(root, 'api', 'src', 'types', 'contracts.ts'),
      'export interface NoteDto { id: string; title: string; archived?: boolean }\n',
    )
    const afterDtoEdit = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterDtoEdit) throw new Error(afterDtoEdit.error)
    expect(afterDtoEdit.ok, afterDtoEdit.report).toBe(true)
    expect(byName(afterDtoEdit, 'build (api)')?.reused).toBeUndefined()
    expect(byName(afterDtoEdit, 'build (app)')?.reused).toBeUndefined()
    expect(byName(afterDtoEdit, 'typecheck (app)')?.reused).toBeUndefined()

    // 5. Fail-closed counterexample: when production source imports a test file, editing that test
    //    MUST invalidate `build (app)`.
    writeFileSync(
      join(root, 'app', 'src', 'App.tsx'),
      "import { appTest } from './__tests__/app.test.js'\nexport function App() { return appTest }\n",
    )
    const withTestImport = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in withTestImport) throw new Error(withTestImport.error)
    writeFileSync(
      join(root, 'app', 'src', '__tests__', 'app.test.tsx'),
      'export const appTest = 3\n',
    )
    const afterImportedTestEdit = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterImportedTestEdit) throw new Error(afterImportedTestEdit.error)
    expect(byName(afterImportedTestEdit, 'build (app)')?.reused).toBeUndefined()

    // 6. Exact minimal failed-step rerun guidance includes `--fix` only when lint failed and reminds
    //    to run full verification once settled (reusing unchanged passed steps).
    const lintFailReport = formatCheckReport(
      [
        {
          kind: 'typecheck',
          name: 'typecheck (api)',
          status: 'passed',
          durationMs: 0,
          errors: [],
          errorTotal: 0,
          reused: true,
          logPath: '',
        },
        {
          kind: 'lint',
          name: 'lint (app)',
          status: 'failed',
          durationMs: 120,
          errors: ['src/App.tsx:1: formatting'],
          errorTotal: 1,
          logPath: '',
        },
      ],
      120,
    )
    expect(lintFailReport).toContain('--steps lint --fix')
    expect(lintFailReport).toContain('Finish with full verification once fixed')
    expect(lintFailReport).not.toContain('\u2014')

    const unitFailReport = formatCheckReport(
      [
        {
          kind: 'build',
          name: 'build (app)',
          status: 'passed',
          durationMs: 0,
          errors: [],
          errorTotal: 0,
          reused: true,
          logPath: '',
        },
        {
          kind: 'unit',
          name: 'unit (app)',
          status: 'failed',
          durationMs: 180,
          errors: ['AssertionError: expected 1 to be 2'],
          errorTotal: 1,
          logPath: '',
        },
      ],
      180,
    )
    expect(unitFailReport).toContain('--steps unit')
    expect(unitFailReport).not.toContain('--steps unit --fix')
    expect(unitFailReport).toContain('Finish with full verification once fixed')
    expect(unitFailReport).not.toContain('\u2014')
  })

  it('Wave 34 P0.5: coalesces duplicate browser readiness checks between preflight-browser and e2e (and separates distinct browser targets)', async () => {
    const root = makeFixture({
      'package.json': JSON.stringify({
        name: 'browser-coalesce-demo',
        scripts: { 'test:e2e': 'node e2e-ok.cjs' },
      }),
      'playwright.config.ts':
        "export default { projects: [{ name: 'chromium', use: { browserName: 'chromium' } }, { name: 'firefox', use: { browserName: 'firefox' } }] }\n",
      'e2e-ok.cjs': "console.log('  1 passed (0.1s)')\n",
    })

    // 1. Matching scope: preflight-browser + e2e invokes the readiness runner ONCE.
    let matchingCalls = 0
    const matchingRunner: BrowserPreflightRunner = async () => {
      matchingCalls++
      return {
        ok: true,
        browser: 'chromium',
        detail: 'Playwright chromium ready',
        autoInstalled: false,
      }
    }
    const coalesced = await runCheckLocal(
      root,
      { steps: ['preflight-browser', 'e2e'] },
      { budgetMs: 30_000, browserPreflightRunner: matchingRunner },
    )
    if ('error' in coalesced) throw new Error(coalesced.error)
    expect(coalesced.ok).toBe(true)
    expect(matchingCalls).toBe(1)
    expect(coalesced.results.find((r) => r.kind === 'preflight-browser')?.status).toBe('passed')
    expect(coalesced.results.find((r) => r.kind === 'e2e')?.status).toBe('passed')

    // 2. Negative control: when e2e selects a non-default browser project (`--project=firefox`
    //    where `firefox` has `default: false`), preflight-browser only verified `chromium`, so
    //    `e2e` MUST run a separate readiness probe for `firefox` (2 calls).
    const mismatchRoot = makeFixture({
      'package.json': JSON.stringify({
        name: 'browser-mismatch-demo',
        scripts: { 'test:e2e': 'playwright test --project=firefox && node e2e-ok.cjs' },
      }),
      'playwright.config.ts':
        "export default { projects: [{ name: 'chromium', use: { browserName: 'chromium' } }, { name: 'firefox', default: false, use: { browserName: 'firefox' } }] }\n",
      'e2e-ok.cjs': "console.log('  1 passed (0.1s)')\n",
    })
    let mismatchCalls = 0
    const mismatchRunner: BrowserPreflightRunner = async (_r, step) => {
      mismatchCalls++
      const cmd = 'command' in step && typeof step.command === 'string' ? step.command : ''
      if (cmd.includes('test:e2e')) {
        return {
          ok: false,
          reason: 'missing-binary',
          browser: 'firefox',
          detail: 'Playwright firefox executable is not installed.',
          autoInstalled: false,
        }
      }
      return {
        ok: true,
        browser: 'chromium',
        detail: 'Playwright chromium ready',
        autoInstalled: false,
      }
    }
    const separated = await runCheckLocal(
      mismatchRoot,
      { steps: ['preflight-browser', 'e2e'] },
      { budgetMs: 30_000, browserPreflightRunner: mismatchRunner },
    )
    if ('error' in separated) throw new Error(separated.error)
    expect(mismatchCalls).toBe(2)
    expect(separated.results.find((r) => r.kind === 'preflight-browser')?.status).toBe('passed')
    expect(separated.results.find((r) => r.kind === 'e2e')?.status).toBe('error')
  })

  it('Wave 34 P1.3: groups repeated findings by rule with exact locations and concise excerpts, reports unchanged vs invalidated steps, and keeps passing reports compact', () => {
    const dir = makeFixture({
      'src/Page.tsx': [
        'export function Page() {',
        '  const broken: number = "not-a-number"',
        '  return <div>{broken}</div>',
        '}',
      ].join('\n'),
    })

    // 1. Repeated ESLint rule findings collapse into one line with all exact file:line locations,
    //    while single TS error appends the exact trimmed source line from disk.
    const grouped = groupErrorsByRule(
      [
        'src/A.tsx:10: Avoid raw Tailwind classes; use getClassMap() (@molecule/no-raw-tailwind)',
        'src/B.tsx:24: Avoid raw Tailwind classes; use getClassMap() (@molecule/no-raw-tailwind)',
        'src/C.tsx:31: Avoid raw Tailwind classes; use getClassMap() (@molecule/no-raw-tailwind)',
        "src/Page.tsx:2: TS2322 Type 'string' is not assignable to type 'number'.",
      ],
      { root: dir, dir, includeExcerpt: true },
    )
    expect(grouped.coveredCount).toBe(4)
    expect(grouped.lines).toHaveLength(2)
    expect(grouped.lines[0]).toContain('src/A.tsx:10, src/B.tsx:24, src/C.tsx:31 (3x)')
    expect(grouped.lines[0]).toContain('@molecule/no-raw-tailwind')
    expect(grouped.lines[1]).toContain('src/Page.tsx:2: TS2322')
    expect(grouped.lines[1]).toContain('const broken: number = "not-a-number"')

    // 2. Report shows unchanged passed steps (reused), invalidated steps (re-ran + Invalidated:),
    //    zero em-dashes, and compact clean passing output.
    const mixedFail = formatCheckReport(
      [
        {
          kind: 'typecheck',
          name: 'typecheck (api)',
          status: 'passed',
          durationMs: 0,
          errors: [],
          errorTotal: 0,
          reused: true,
          reuseReason: 'unchanged workspace inputs',
          logPath: '',
        },
        {
          kind: 'lint',
          name: 'lint (app)',
          status: 'failed',
          durationMs: 140,
          errors: [
            'src/A.tsx:10: Avoid raw Tailwind classes (@molecule/no-raw-tailwind)',
            'src/B.tsx:24: Avoid raw Tailwind classes (@molecule/no-raw-tailwind)',
          ],
          errorTotal: 2,
          rerunReason: 'app source changed',
          logPath: '/tmp/lint.log',
        },
      ],
      140,
    )
    expect(mixedFail).toContain('1 passed (1 reused, 1 re-ran)')
    expect(mixedFail).toContain('re-ran (app source changed)')
    expect(mixedFail).toContain('src/A.tsx:10, src/B.tsx:24 (2x)')
    expect(mixedFail).toContain('Invalidated: lint (app) (app source changed)')
    expect(mixedFail).not.toContain('more in the full log')
    expect(mixedFail).not.toContain('\u2014')

    // 3. Clean cold pass stays compact with no extra noise.
    const cleanPass = formatCheckReport(
      [
        {
          kind: 'typecheck',
          name: 'typecheck',
          status: 'passed',
          durationMs: 300,
          errors: [],
          errorTotal: 0,
          logPath: '',
        },
        {
          kind: 'unit',
          name: 'unit',
          status: 'passed',
          durationMs: 400,
          errors: [],
          errorTotal: 0,
          summary: 'Tests 12 passed (12)',
          logPath: '',
        },
      ],
      700,
    )
    expect(cleanPass.split('\n')).toHaveLength(3)
    expect(cleanPass).not.toContain('Invalidated:')
    expect(cleanPass).not.toContain('\u2014')
  })

  it('Wave 37B: resolves isolated static-node E2E env with PLAYWRIGHT_STATIC_PORT and supports PORT=0 MLCL_RUNTIME_DESCRIPTOR smoke', async () => {
    const externalDir = mkdtempSync(join(tmpdir(), 'mlcl-w37b-static-e2e-'))
    tempDirs.push(externalDir)
    const envOut = join(externalDir, 'static-e2e-env.json')

    const staticRoot = makeFixture({
      'package.json': JSON.stringify({
        name: 'static-e2e-demo',
        molecule: { projectType: 'static', framework: 'none' },
        scripts: {
          dev: 'tsx src/dev.ts',
          'test:e2e': 'node e2e-runner.cjs',
        },
      }),
      'src/dev.ts': 'export {}\n',
      'playwright.config.ts': 'export default {}\n',
      'e2e-runner.cjs': `
        const fs = require('node:fs')
        fs.writeFileSync(${JSON.stringify(envOut)}, JSON.stringify({
          PORT: process.env.PORT,
          APP_PORT: process.env.APP_PORT,
          PLAYWRIGHT_STATIC_PORT: process.env.PLAYWRIGHT_STATIC_PORT,
          MLCL_CHECK_ISOLATED_E2E: process.env.MLCL_CHECK_ISOLATED_E2E,
          MOL_E2E_ISOLATED: process.env.MOL_E2E_ISOLATED,
        }))
        console.log('  1 passed (0.1s)')
      `,
    })

    const savedKeys = ['PORT', 'APP_PORT', 'PLAYWRIGHT_STATIC_PORT', 'APP_BASE'] as const
    const saved: Record<string, string | undefined> = {}
    for (const k of savedKeys) {
      saved[k] = process.env[k]
      delete process.env[k]
    }
    try {
      const e2eRes = await runCheckLocal(
        staticRoot,
        { steps: ['e2e'] },
        { budgetMs: 30_000, sandboxMarkerPath: join(externalDir, 'no-sandbox') },
      )
      if ('error' in e2eRes) throw new Error(e2eRes.error)
      expect(e2eRes.ok, e2eRes.report).toBe(true)
      const captured = JSON.parse(readFileSync(envOut, 'utf8')) as Record<string, string>
      expect(Number(captured.PORT)).toBeGreaterThan(0)
      expect(captured.APP_PORT).toBe(captured.PORT)
      expect(captured.PLAYWRIGHT_STATIC_PORT).toBe(captured.PORT)
      expect(captured.MLCL_CHECK_ISOLATED_E2E).toBe('1')
      expect(captured.MOL_E2E_ISOLATED).toBe('1')
    } finally {
      for (const k of savedKeys) {
        if (saved[k] === undefined) delete process.env[k]
        else process.env[k] = saved[k]
      }
    }

    // Smoke mode uses OS-assigned PORT=0 + MLCL_RUNTIME_DESCRIPTOR when server emits descriptor.
    const observedPortFile = join(externalDir, 'smoke-descriptor-port.txt')
    const smokeRoot = makeFixture({
      'package.json': JSON.stringify({
        name: 'descriptor-smoke-demo',
        scripts: { start: 'node dist/server.js' },
      }),
      'dist/server.js': `
        const http = require('node:http')
        const fs = require('node:fs')
        if (process.env.PORT !== '0') {
          console.error('Expected PORT=0 for descriptor-capable smoke server, got ' + process.env.PORT)
          process.exit(3)
        }
        const server = http.createServer((_req, res) => {
          res.writeHead(200, { 'content-type': 'text/html' })
          res.end('<h1>ephemeral smoke ok</h1>')
        })
        server.listen(0, '127.0.0.1', () => {
          const port = server.address().port
          fs.writeFileSync(${JSON.stringify(observedPortFile)}, String(port))
          const dest = process.env.MLCL_RUNTIME_DESCRIPTOR
          if (dest) {
            const tmp = dest + '.' + process.pid + '.tmp'
            fs.writeFileSync(tmp, JSON.stringify({
              role: 'api',
              pid: process.pid,
              port,
              origin: 'http://127.0.0.1:' + port,
              readyPath: '/',
            }))
            fs.renameSync(tmp, dest)
          }
        })
      `,
    })
    const smokeRes = await runCheckLocal(
      smokeRoot,
      { steps: ['serve'], smoke: true },
      { budgetMs: 30_000 },
    )
    if ('error' in smokeRes) throw new Error(smokeRes.error)
    expect(smokeRes.ok, smokeRes.report).toBe(true)
    expect(Number(readFileSync(observedPortFile, 'utf8'))).toBeGreaterThan(0)
  })

  it('Wave 37-09: keeps distinct same-line no-raw-class-names remedies separate while collapsing 60 autofix calls in grouped reports', () => {
    const rule = 'molecule-local/no-raw-class-names'
    const autofix = Array.from(
      { length: 60 },
      (_, idx) =>
        `app/src/components/Row.tsx:${idx + 1}: Tailwind class "mt-2 flex" is written as text. Write cm.sp('mt', 2), cm.flex() instead: calls on the class map. (${rule})`,
    )
    const sameLineRemedies = [
      `app/src/pages/Article.tsx:18: Tailwind class "bg-accent" is written as text, and names a colour this app defines ('accent') that is not declared for the type checker. Declare it in \`src/app-colors.d.ts\`: \`export {}\` and \`declare module '@molecule/app-ui' { interface AppColors { 'accent': true } }\`. The fix then writes the call. (${rule})`,
      `app/src/pages/Article.tsx:18: Tailwind class "font-['Fraunces']" is written as text, and names a font family ('Fraunces') that is not declared for the type checker. Declare it in \`src/app-fonts.d.ts\`: \`export {}\` and \`declare module '@molecule/app-ui' { interface AppFonts { Fraunces: true } }\`. The fix then writes the call. (${rule})`,
      `app/src/pages/Article.tsx:18: Tailwind class "h-0.5" is written as text, and the class map has no call that returns it: add one to UIClassMap in @molecule/app-ui and the ClassMap bonds. The other classes of its string are cm.sp('p', 4). (${rule})`,
      `app/src/pages/Article.tsx:18: Class "transform" is written as text, and draws nothing: it is a switch of Tailwind 3, which Tailwind 4 needs for nothing. Remove it. (${rule})`,
    ]

    const grouped = groupErrorsByRule([...autofix, ...sameLineRemedies])
    expect(grouped.coveredCount).toBe(64)
    expect(grouped.lines).toHaveLength(5)
    expect(grouped.lines[0]).toContain('(60x)')
    expect(grouped.lines[1]).toContain('src/app-colors.d.ts')
    expect(grouped.lines[2]).toContain('src/app-fonts.d.ts')
    expect(grouped.lines[3]).toContain('"h-0.5"')
    expect(grouped.lines[4]).toContain('draws nothing')

    const report = formatCheckReport(
      [
        {
          kind: 'lint',
          name: 'lint (app)',
          status: 'failed',
          durationMs: 210,
          errors: grouped.lines,
          errorTotal: 64,
          displayedErrorCount: grouped.coveredCount,
          logPath: '/tmp/lint.log',
        },
      ],
      210,
    )
    expect(report).toContain('(60x)')
    expect(report).toContain('src/app-colors.d.ts')
    expect(report).toContain('src/app-fonts.d.ts')
    expect(report).toContain('"h-0.5"')
    expect(report).toContain('draws nothing')
    expect(report).not.toContain('\u2014')
  })
})
