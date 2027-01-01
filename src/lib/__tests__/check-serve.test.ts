import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

import { afterEach, expect, it, vi } from 'vitest'

import { type CheckInput, type CheckStepResult, runCheckLocal } from '../check.js'
import { runServeCheck } from '../check-serve.js'
import {
  createFullStackRuntimePlan,
  extractListeningOriginFromOutput,
  resolveProjectRuntimePlan,
} from '../runtime-plan.js'
import { createApiProject, createFullStackProject } from '../scaffold.js'

const roots: string[] = []

function processIsRunning(pid: number): boolean {
  try {
    process.kill(pid, 0)
    // On Linux a killed grandchild can still be waiting for init to reap it.
    return (
      process.platform !== 'linux' ||
      !/^\d+ \(.*\) Z /.test(readFileSync(`/proc/${pid}/stat`, 'utf8'))
    )
  } catch (error) {
    if (['ESRCH', 'ENOENT'].includes((error as NodeJS.ErrnoException).code ?? '')) return false
    throw error
  }
}

function assertStopped(root: string, name = 'server'): void {
  const pid = Number(readFileSync(join(root, `${name}.pid`), 'utf8'))
  expect(processIsRunning(pid), `${name} ${pid} is still running`).toBe(false)
}

afterEach(async () => {
  vi.useRealTimers()
  for (const root of roots.splice(0)) {
    writeFileSync(join(root, 'release'), '')
    const pids = ['server', 'assertion', 'worker', 'api', 'app']
      .map((name) => join(root, `${name}.pid`))
      .filter(existsSync)
      .map((path) => Number(readFileSync(path, 'utf8')))
    await vi.waitFor(() => expect(pids.filter(processIsRunning)).toEqual([]))
    rmSync(root, { recursive: true, force: true })
  }
})

async function listen(server: Server): Promise<number> {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Expected a TCP fixture port')
  return address.port
}

function close(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
}

async function fixture({
  port,
  mode = 'http',
  scripts = { start: 'node server.cjs' },
}: { port?: number; mode?: string; scripts?: Record<string, string> } = {}): Promise<{
  root: string
  input: CheckInput
}> {
  if (port === undefined) {
    const reservation = createServer()
    port = await listen(reservation)
    await close(reservation)
  }
  const root = mkdtempSync(join(tmpdir(), 'mlcl-serve-'))
  roots.push(root)
  writeFileSync(join(root, 'package.json'), JSON.stringify({ scripts }))
  writeFileSync(
    join(root, 'server.cjs'),
    `
    const { fork } = require('node:child_process')
    const { createServer } = require('node:http')
    const fs = require('node:fs')
    const mode = ${JSON.stringify(mode)}
    fs.writeFileSync('server.pid', String(process.pid))
    if (mode === 'exit-tree') {
      const worker = fork('worker.cjs', [], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] })
      worker.once('message', () => {
        console.error('fixture startup failed after spawning a worker')
        process.exit(23)
      })
    } else if (mode === 'exit' || (mode === 'built' && !fs.existsSync('built'))) {
      console.error('fixture startup failed before listening')
      process.exitCode = 23
    } else {
      process.on('SIGTERM', () => {
        fs.writeFileSync('server-got-term', '')
        if (mode !== 'stubborn') process.exit(0)
      })
      let polls = 0
      const startedAt = Date.now()
      const server = createServer((request, response) => {
        if (mode === 'never') return
        if (request.url === '/ready?probe=1') {
          if (mode === 'first-stalls' && ++polls === 1) return
          if (mode === '503-then-200' && Date.now() - startedAt < 400) {
            fs.appendFileSync('readiness-statuses.log', '503\\n')
            response.statusCode = 503
            response.end('warming up')
            return
          }
          fs.writeFileSync('readiness-request', '')
          fs.appendFileSync('readiness-statuses.log', '200\\n')
          response.statusCode = 200
          if (mode === 'first-stalls') setTimeout(() => response.end('HTTP is ready'), 150)
          else response.end('HTTP is ready')
        } else if (request.url === '/behavior') {
          response.end('fixture behavior')
        }
      })
      server.listen(${port}, '127.0.0.1', () => {
        console.log('fixture server is listening')
        fs.writeFileSync('listening', '')
      })
      setInterval(() => { if (fs.existsSync('release')) process.exit(0) }, 20)
    }
  `,
  )
  writeFileSync(
    join(root, 'assertion.cjs'),
    `
    const assert = require('node:assert/strict')
    const fs = require('node:fs')
    fs.writeFileSync('assertion.pid', String(process.pid))
    if (process.argv[2] === 'wait') {
      process.on('SIGTERM', () => {})
      setInterval(() => { if (fs.existsSync('release')) process.exit(0) }, 20)
    } else {
      assert(fs.existsSync('readiness-request'), 'readiness URL was not requested')
      fetch('http://127.0.0.1:${port}/behavior').then(async (response) => {
        assert.equal(await response.text(), process.argv[2] ? 'wrong' : 'fixture behavior', 'fixture assertion failed')
        console.log('fixture assertion passed')
      })
    }
  `,
  )
  writeFileSync(
    join(root, 'worker.cjs'),
    `
    const fs = require('node:fs')
    fs.writeFileSync('worker.pid', String(process.pid))
    process.on('SIGTERM', () => fs.writeFileSync('worker-got-term', ''))
    setInterval(() => { if (fs.existsSync('release')) process.exit(0) }, 20)
    process.send('ready')
  `,
  )
  return {
    root,
    input: {
      steps: ['serve'],
      ready: `http://localhost:${port}/ready?probe=1`,
      run: 'node assertion.cjs',
    },
  }
}

type CheckResult = Extract<Awaited<ReturnType<typeof runCheckLocal>>, { ok: boolean }>

async function runServe(
  { root, input }: Awaited<ReturnType<typeof fixture>>,
  options?: Parameters<typeof runCheckLocal>[2],
): Promise<CheckResult & { serve: CheckStepResult; log: string }> {
  const result = await runCheckLocal(root, input, options)
  expect(result).toHaveProperty('results')
  if ('error' in result) throw new Error(result.error)
  const serve = result.results.find(({ kind }) => kind === 'serve')
  expect(serve).toBeDefined()
  if (!serve) throw new Error('The check did not return a serve result')
  expect(serve.durationMs).toBeGreaterThanOrEqual(0)
  expect(serve.logPath).toBe(join(root, 'node_modules', '.cache', 'mlcl-check', 'serve.log'))
  return { ...result, serve, log: readFileSync(serve.logPath, 'utf8') }
}

/** Wait for live work without hiding a fixture's early check failure behind a timeout. */
async function waitUntilStarted(
  root: string,
  file: string,
  result: Promise<unknown>,
): Promise<void> {
  let settled = false
  const started = async (): Promise<void> => {
    for (let i = 0; i < 200 && !settled; i++) {
      if (existsSync(join(root, file))) return
      await pause(25)
    }
    if (!settled) throw new Error(`Fixture did not write ${file}`)
  }
  try {
    await Promise.race([
      started(),
      result.then(() => {
        throw new Error(`Check finished before ${file}`)
      }),
    ])
  } finally {
    settled = true
  }
}

it('starts npm start, waits through HTTP 503 until 200, runs the assertion in the root and stops the service', async () => {
  const project = await fixture({ mode: '503-then-200' })
  const { ok, serve, log, report } = await runServe(project)
  expect(ok).toBe(true)
  expect(serve.status).toBe('passed')
  expect(report).toMatch(/PASS serve \S+s/)
  expect(log).toContain('fixture assertion passed')
  expect(log).toContain('fixture server is listening')
  const statuses = readFileSync(join(project.root, 'readiness-statuses.log'), 'utf8')
    .trim()
    .split('\n')
  expect(statuses).toContain('503')
  expect(statuses.at(-1)).toBe('200')
  assertStopped(project.root)
  assertStopped(project.root, 'assertion')
  expect(existsSync(join(project.root, 'server-got-term'))).toBe(true)
})

it('reports the failed assertion and stops a server that ignores SIGTERM', async () => {
  const project = await fixture({ mode: 'stubborn' })
  project.input.run = 'node assertion.cjs fail'
  const { ok, serve, log, report } = await runServe(project)
  expect(ok).toBe(false)
  expect(serve.status).toBe('failed')
  expect(serve.errors.join('\n')).toContain('fixture assertion failed')
  expect(log).toContain('fixture assertion failed')
  expect(report).toContain(`full log: ${serve.logPath}`)
  assertStopped(project.root)
  assertStopped(project.root, 'assertion')
  expect(existsSync(join(project.root, 'server-got-term'))).toBe(true)
})

it('reports an early startup exit and its output without running the assertion', async () => {
  const project = await fixture({ mode: 'exit' })
  const { ok, serve, log } = await runServe(project)
  expect(ok).toBe(false)
  expect(serve.status).toBe('failed')
  expect(serve.errors.join('\n')).toContain('fixture startup failed before listening')
  expect(log).toContain('fixture startup failed before listening')
  expect(existsSync(join(project.root, 'assertion.pid'))).toBe(false)
  assertStopped(project.root)
})

it('reaps a startup worker that ignores SIGTERM after the start script exits', async () => {
  const project = await fixture({ mode: 'exit-tree' })
  const { serve } = await runServe(project)
  expect(serve.status).toBe('failed')
  expect(serve.errors.join('\n')).toContain('fixture startup failed after spawning a worker')
  expect(existsSync(join(project.root, 'worker-got-term'))).toBe(true)
  expect(existsSync(join(project.root, 'assertion.pid'))).toBe(false)
  assertStopped(project.root)
  assertStopped(project.root, 'worker')
})

it('continues polling after a stalled readiness request and accepts a slow response', async () => {
  const project = await fixture({ mode: 'first-stalls' })
  const { serve } = await runServe(project)
  expect(serve.status).toBe('passed')
  assertStopped(project.root)
})

it('stops a server that accepts connections but never answers within the readiness deadline', async () => {
  const project = await fixture({ mode: 'never' })
  const { ok, serve, log } = await runServe(project)
  expect(ok).toBe(false)
  expect(serve.status).toBe('failed')
  expect(serve.errors.join('\n')).toMatch(/did not answer.*15/)
  expect(serve.errors.join('\n')).toContain('fixture server is listening')
  expect(log).toContain('fixture server is listening')
  expect(serve.durationMs).toBeGreaterThanOrEqual(15_000)
  expect(existsSync(join(project.root, 'assertion.pid'))).toBe(false)
  assertStopped(project.root)
})

it('fails on an occupied TCP port before starting anything and leaves its listener alone', async () => {
  const other = createServer((socket) => socket.destroy())
  const port = await listen(other)
  try {
    const project = await fixture({ port })
    const { ok, serve, log } = await runServe(project)
    expect(ok).toBe(false)
    expect(serve.status).toBe('failed')
    expect(serve.errors.join('\n')).toMatch(
      new RegExp(
        `Port ${port} required by service "[^"]+" is already in use by another process\\.`,
      ),
    )
    expect(log).toMatch(
      new RegExp(
        `Port ${port} required by service "[^"]+" is already in use by another process\\.`,
      ),
    )
    expect(serve.durationMs).toBeLessThan(5_000)
    expect(existsSync(join(project.root, 'server.pid'))).toBe(false)
    expect(existsSync(join(project.root, 'assertion.pid'))).toBe(false)
    expect(other.listening).toBe(true)
  } finally {
    await close(other)
  }
})

it('runs serve after build and uses dev when start is absent', async () => {
  const project = await fixture({
    mode: 'built',
    scripts: {
      build: `node -e "setTimeout(() => require('node:fs').writeFileSync('built', ''), 300)"`,
      dev: 'node server.cjs',
    },
  })
  project.input.steps = 'serve,build'
  const { results } = await runServe(project)
  expect(results).toMatchObject([
    { kind: 'build', status: 'passed' },
    { kind: 'serve', status: 'passed' },
  ])
  assertStopped(project.root)
})

it('runs the named npm script instead of the default and accepts a numeric loopback URL', async () => {
  const project = await fixture({
    scripts: { start: 'exit 99', 'test:serve preview': 'node server.cjs' },
  })
  project.input.start = 'test:serve preview'
  project.input.ready = String(project.input.ready).replace('localhost', '127.0.0.1')
  expect((await runServe(project)).serve.status).toBe('passed')
  assertStopped(project.root)
})

it('stops the service when the check budget expires during readiness', async () => {
  const project = await fixture({ mode: 'never' })
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const running = runServe(project, { budgetMs: 1_000 })
  await waitUntilStarted(project.root, 'listening', running)
  await vi.advanceTimersByTimeAsync(1_000)
  const { serve } = await running
  expect(serve.status).toBe('timeout')
  assertStopped(project.root)
})

it('stops the active assertion and server on cancellation', async () => {
  const project = await fixture({ mode: 'stubborn' })
  project.input.run = 'node assertion.cjs wait'
  const controller = new AbortController()
  const running = runServe(project, { signal: controller.signal })
  await waitUntilStarted(project.root, 'assertion.pid', running)
  controller.abort()
  const { ok, serve } = await running
  expect(ok).toBe(false)
  expect(serve.errors.join('\n')).toMatch(/cancel/i)
  assertStopped(project.root)
  assertStopped(project.root, 'assertion')
})

it.each([
  { input: {}, message: /needs.*ready.*run/i },
  { input: { run: 'node assertion.cjs' }, message: /needs.*ready/i },
  { input: { ready: 'http://localhost:1234/ready' }, message: /needs.*run/i },
  {
    input: { ready: 'http://localhost.example.com:1234/ready', run: 'node assertion.cjs' },
    message: /ready.*localhost.*127\.0\.0\.1/i,
  },
])(
  'refuses an invalid serve request before launching the project ($input)',
  async ({ input, message }) => {
    const { root } = await fixture()
    const result = await runCheckLocal(root, { steps: ['serve'], ...input })
    expect(result).toEqual({ error: expect.stringMatching(message) })
    expect(existsSync(join(root, 'server.pid'))).toBe(false)
  },
)

it('keeps serve opt-in even when readiness and assertion inputs are present', async () => {
  const { root, input } = await fixture()
  const result = await runCheckLocal(root, { ...input, steps: undefined })
  expect(result).toMatchObject({
    ok: true,
    results: [{ kind: 'typecheck' }, { kind: 'lint' }, { kind: 'build' }],
  })
  expect(existsSync(join(root, 'server.pid'))).toBe(false)
})

it('returns a compact actionable diagnostic when a serve assertion fails Playwright launch due to missing shared libraries or browser binary', async () => {
  const missingLibsProject = await fixture()
  const verboseLibBanner = [
    'Error: browserType.launch: Target page, context or browser has been closed',
    'Browser logs:',
    '<launching> /home/u/.cache/ms-playwright/chromium_headless_shell-1248/chrome --disable-gpu ' +
      'x'.repeat(2000),
    '[pid=99][err] chrome-headless-shell: error while loading shared libraries: libnspr4.so: cannot open shared object file: No such file or directory',
    'Call log:',
    '  - launching browser with args...',
  ].join('\n')
  writeFileSync(
    join(missingLibsProject.root, 'pw-fail-libs.cjs'),
    `process.stderr.write(${JSON.stringify(verboseLibBanner)} + '\\n'); process.exit(1);\n`,
  )
  missingLibsProject.input.run = 'node pw-fail-libs.cjs'
  const libsRes = await runServe(missingLibsProject)
  expect(libsRes.ok).toBe(false)
  expect(libsRes.serve.status).toBe('failed')
  const libsErrors = libsRes.serve.errors.join('\n')
  expect(libsErrors).toContain('libnspr4.so')
  expect(libsErrors).toContain('npx playwright install-deps chromium')
  expect(libsErrors.length).toBeLessThan(600)
  expect(libsErrors).not.toContain('\u2014')
  assertStopped(missingLibsProject.root)

  const missingBinProject = await fixture()
  const verboseBinBanner = [
    "Error: browserType.launch: Executable doesn't exist at /home/u/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell",
    '╔' + '═'.repeat(80) + '╗',
    '║ Looks like Playwright Test or Playwright was just installed or updated. ' + ' '.repeat(2000),
    '╚' + '═'.repeat(80) + '╝',
  ].join('\n')
  writeFileSync(
    join(missingBinProject.root, 'pw-fail-bin.cjs'),
    `process.stderr.write(${JSON.stringify(verboseBinBanner)} + '\\n'); process.exit(1);\n`,
  )
  missingBinProject.input.run = 'node pw-fail-bin.cjs'
  const binRes = await runServe(missingBinProject)
  expect(binRes.ok).toBe(false)
  expect(binRes.serve.status).toBe('failed')
  const binErrors = binRes.serve.errors.join('\n')
  expect(binErrors).toContain("Executable doesn't exist")
  expect(binErrors).toContain('npx playwright install --only-shell chromium')
  expect(binErrors.length).toBeLessThan(600)
  expect(binErrors).not.toContain('\u2014')
  assertStopped(missingBinProject.root)
})

async function freeLoopbackPort(): Promise<number> {
  const srv = createServer()
  const port = await listen(srv)
  await close(srv)
  return port
}

async function isPortFree(port: number): Promise<boolean> {
  const srv = createServer()
  try {
    await new Promise<void>((resolve, reject) => {
      srv.once('error', reject)
      srv.listen({ host: '127.0.0.1', port, exclusive: true }, resolve)
    })
    await close(srv)
    return true
  } catch (_error) {
    return false
  }
}

function createFullStackServeFixture({
  apiPort,
  appPort,
  declareRuntime = true,
  apiWarmupMs = 0,
  breakProxy = false,
  crashApiDuringAssertionMs = 0,
}: {
  apiPort: number
  appPort: number
  declareRuntime?: boolean
  apiWarmupMs?: number
  breakProxy?: boolean
  crashApiDuringAssertionMs?: number
}): string {
  const root = mkdtempSync(join(tmpdir(), 'mlcl-serve-fullstack-'))
  roots.push(root)
  mkdirSync(join(root, 'api'), { recursive: true })
  mkdirSync(join(root, 'app'), { recursive: true })

  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({
      name: 'fullstack-serve-fixture',
      private: true,
      workspaces: ['api', 'app'],
      scripts: {
        dev: 'echo should-not-run-concurrently && exit 99',
        'dev:api': 'npm run dev --workspace=api',
        'dev:app': 'npm run dev --workspace=app',
        start: 'echo should-not-run-start && exit 98',
      },
      ...(declareRuntime
        ? {
            molecule: {
              projectType: 'full-stack',
              runtime: createFullStackRuntimePlan({ apiPort, appPort }),
            },
          }
        : {}),
    }),
  )
  writeFileSync(
    join(root, 'api', 'package.json'),
    JSON.stringify({ name: 'fixture-api', scripts: { dev: 'node api.cjs' } }),
  )
  writeFileSync(
    join(root, 'app', 'package.json'),
    JSON.stringify({ name: 'fixture-app', scripts: { dev: 'node app.cjs' } }),
  )

  writeFileSync(
    join(root, 'api', 'api.cjs'),
    `
    const http = require('node:http')
    const fs = require('node:fs')
    const path = require('node:path')
    const rootDir = path.resolve(__dirname, '..')
    fs.writeFileSync(path.join(rootDir, 'api.pid'), String(process.pid))
    fs.writeFileSync(
      path.join(rootDir, 'api-env.json'),
      JSON.stringify({
        PORT: process.env.PORT,
        API_PORT: process.env.API_PORT,
        VITE_PORT: process.env.VITE_PORT,
      }),
    )
    const startedAt = Date.now()
    const warmupMs = ${apiWarmupMs}
    const crashAfterMs = ${crashApiDuringAssertionMs}
    const port = Number(process.env.PORT)
    let becameReadyAt = null
    const server = http.createServer((req, res) => {
      if (req.url === '/health/ready') {
        const elapsed = Date.now() - startedAt
        if (elapsed < warmupMs) {
          fs.appendFileSync(path.join(rootDir, 'api-ready-log.txt'), '503\\n')
          res.writeHead(503, { 'content-type': 'application/json' })
          res.end(JSON.stringify({ ready: false }))
          return
        }
        if (becameReadyAt === null) {
          becameReadyAt = Date.now()
          fs.writeFileSync(path.join(rootDir, 'api-ready-at.txt'), String(becameReadyAt))
        }
        fs.appendFileSync(path.join(rootDir, 'api-ready-log.txt'), '200\\n')
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ ready: true, role: 'api' }))
        return
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ ok: true }))
    })
    server.listen(port, '127.0.0.1', () => {
      console.log('fixture api listening on ' + port)
    })
    if (crashAfterMs > 0) {
      const watcher = setInterval(() => {
        if (fs.existsSync(path.join(rootDir, 'assertion-started.txt'))) {
          clearInterval(watcher)
          setTimeout(() => {
            console.error('FATAL_API_CRASH_DURING_ASSERTION')
            process.exit(42)
          }, crashAfterMs)
        }
      }, 20)
    }
    setInterval(() => { if (fs.existsSync(path.join(rootDir, 'release'))) process.exit(0) }, 20)
  `,
  )

  writeFileSync(
    join(root, 'app', 'app.cjs'),
    `
    const http = require('node:http')
    const fs = require('node:fs')
    const path = require('node:path')
    const rootDir = path.resolve(__dirname, '..')
    fs.writeFileSync(path.join(rootDir, 'app.pid'), String(process.pid))
    fs.writeFileSync(
      path.join(rootDir, 'app-env.json'),
      JSON.stringify({
        PORT: process.env.PORT,
        VITE_PORT: process.env.VITE_PORT,
        APP_PORT: process.env.APP_PORT,
        VITE_API_PROXY_TARGET: process.env.VITE_API_PROXY_TARGET,
      }),
    )
    const port = Number(process.env.VITE_PORT || process.env.APP_PORT)
    const upstream = process.env.VITE_API_PROXY_TARGET
    const breakProxy = ${JSON.stringify(breakProxy)}
    const server = http.createServer(async (req, res) => {
      if (req.url === '/') {
        fs.writeFileSync(path.join(rootDir, 'app-html-served.txt'), String(Date.now()))
        res.writeHead(200, { 'content-type': 'text/html' })
        res.end('<!doctype html><html><body>fixture app</body></html>')
        return
      }
      if (req.url === '/health/ready') {
        if (breakProxy) {
          res.writeHead(502, { 'content-type': 'application/json' })
          res.end(JSON.stringify({ error: 'bad gateway' }))
          return
        }
        try {
          const upstreamRes = await fetch(upstream + '/health/ready')
          const body = await upstreamRes.text()
          fs.appendFileSync(path.join(rootDir, 'proxy-ready-log.txt'), String(upstreamRes.status) + '\\n')
          res.writeHead(upstreamRes.status, { 'content-type': 'application/json' })
          res.end(body)
        } catch (_err) {
          res.writeHead(502, { 'content-type': 'application/json' })
          res.end(JSON.stringify({ error: 'upstream unreachable' }))
        }
        return
      }
      res.writeHead(404)
      res.end('not found')
    })
    server.listen(port, '127.0.0.1', () => {
      console.log('fixture app listening on ' + port)
    })
    setInterval(() => { if (fs.existsSync(path.join(rootDir, 'release'))) process.exit(0) }, 20)
  `,
  )

  return root
}

it('Case #1: two-service barrier waits while App serves 200 HTML and API returns 503 for 600ms until API 200 and proxy 200', async () => {
  const apiPort = await freeLoopbackPort()
  const appPort = await freeLoopbackPort()
  const root = createFullStackServeFixture({
    apiPort,
    appPort,
    apiWarmupMs: 600,
  })
  writeFileSync(
    join(root, 'assert.cjs'),
    `
    const assert = require('node:assert/strict')
    const fs = require('node:fs')
    const assertionAt = Date.now()
    const readyAt = Number(fs.readFileSync('api-ready-at.txt', 'utf8'))
    assert(assertionAt >= readyAt, 'assertion ran before API returned 200')
    Promise.all([
      fetch(process.env.MLCL_API_URL + '/health/ready').then((r) => r.status),
      fetch(process.env.MLCL_APP_URL + '/').then((r) => r.status),
      fetch(process.env.MLCL_APP_URL + '/health/ready').then((r) => r.status),
    ]).then(([apiStatus, appStatus, proxyStatus]) => {
      assert.equal(apiStatus, 200)
      assert.equal(appStatus, 200)
      assert.equal(proxyStatus, 200)
      console.log('case1 passed')
    })
  `,
  )

  const res = await runCheckLocal(root, {
    steps: ['serve'],
    ready: `http://localhost:${appPort}/`,
    run: 'node assert.cjs',
  })
  if ('error' in res) throw new Error(res.error)
  expect(res.ok, res.report).toBe(true)
  expect(res.results[0]?.status).toBe('passed')
  expect(res.results[0]?.durationMs).toBeGreaterThanOrEqual(550)
  const apiStatuses = readFileSync(join(root, 'api-ready-log.txt'), 'utf8').trim().split('\n')
  const proxyStatuses = readFileSync(join(root, 'proxy-ready-log.txt'), 'utf8').trim().split('\n')
  expect(apiStatuses).toContain('503')
  expect(apiStatuses.at(-1)).toBe('200')
  expect(proxyStatuses.at(-1)).toBe('200')
  assertStopped(root, 'api')
  assertStopped(root, 'app')

  // Control: if App returns 200 HTML and API returns 200, but App proxy returns 502, barrier MUST fail.
  const brokenProxyRoot = createFullStackServeFixture({
    apiPort: await freeLoopbackPort(),
    appPort: await freeLoopbackPort(),
    breakProxy: true,
  })
  const brokenResult = await runServeCheck(
    {
      dir: brokenProxyRoot,
      command: 'unused',
      ready: new URL(`http://127.0.0.1:${appPort}/`),
      run: 'node -e "process.exit(0)"',
      readyTimeoutMs: 600,
      projectKind: 'full-stack',
      services: [
        {
          role: 'api',
          dir: join(brokenProxyRoot, 'api'),
          command: 'npm run -- dev',
          port: apiPort,
          readyPath: '/health/ready',
          dependsOn: [],
          portEnv: ['PORT', 'API_PORT'],
        },
        {
          role: 'app',
          dir: join(brokenProxyRoot, 'app'),
          command: 'npm run -- dev',
          port: appPort,
          readyPath: '/',
          dependsOn: ['api'],
          portEnv: ['VITE_PORT', 'APP_PORT'],
          upstreamEnv: { api: 'VITE_API_PROXY_TARGET' },
          proxyReadyPath: '/health/ready',
        },
      ],
    },
    new AbortController().signal,
  )
  expect(brokenResult.error).toBeDefined()
  expect(brokenResult.error?.message).toContain('proxy')
  expect(brokenResult.error?.message).toContain('502')
  expect(brokenResult.snapshot.state).toBe('failed')
  assertStopped(brokenProxyRoot, 'api')
  assertStopped(brokenProxyRoot, 'app')
})

it('Case #2: API port supplied as --ready in full-stack keeps API on API port and App on App port without swapping Vite, exporting MLCL_* URLs', async () => {
  const defaultPortsFree = (await isPortFree(4000)) && (await isPortFree(3000))
  const apiPort = defaultPortsFree ? 4000 : await freeLoopbackPort()
  const appPort = defaultPortsFree ? 3000 : await freeLoopbackPort()
  const root = createFullStackServeFixture({
    apiPort,
    appPort,
    declareRuntime: !defaultPortsFree,
  })
  writeFileSync(
    join(root, 'assert.cjs'),
    `
    const fs = require('node:fs')
    fs.writeFileSync('assertion-env.json', JSON.stringify({
      MLCL_SERVE_URL: process.env.MLCL_SERVE_URL,
      MLCL_SERVE_PORT: process.env.MLCL_SERVE_PORT,
      MLCL_API_URL: process.env.MLCL_API_URL,
      MLCL_APP_URL: process.env.MLCL_APP_URL,
    }))
  `,
  )

  const res = await runCheckLocal(root, {
    steps: ['serve'],
    ready: `http://localhost:${apiPort}/health/ready`,
    run: 'node assert.cjs',
  })
  if ('error' in res) throw new Error(res.error)
  expect(res.ok, res.report).toBe(true)

  const apiEnv = JSON.parse(readFileSync(join(root, 'api-env.json'), 'utf8')) as Record<
    string,
    string
  >
  const appEnv = JSON.parse(readFileSync(join(root, 'app-env.json'), 'utf8')) as Record<
    string,
    string
  >
  const assertionEnv = JSON.parse(readFileSync(join(root, 'assertion-env.json'), 'utf8')) as Record<
    string,
    string
  >

  expect(apiEnv.PORT).toBe(String(apiPort))
  expect(apiEnv.API_PORT).toBe(String(apiPort))
  expect(appEnv.VITE_PORT).toBe(String(appPort))
  expect(appEnv.VITE_PORT).not.toBe(String(apiPort))
  expect(appEnv.APP_PORT).toBe(String(appPort))
  expect(appEnv.VITE_API_PROXY_TARGET).toBe(`http://127.0.0.1:${apiPort}`)

  expect(assertionEnv.MLCL_SERVE_URL).toBe(`http://localhost:${apiPort}/health/ready`)
  expect(assertionEnv.MLCL_SERVE_PORT).toBe(String(apiPort))
  expect(assertionEnv.MLCL_API_URL).toBe(`http://127.0.0.1:${apiPort}`)
  expect(assertionEnv.MLCL_APP_URL).toBe(`http://127.0.0.1:${appPort}`)

  assertStopped(root, 'api')
  assertStopped(root, 'app')
})

it('Case #3: foreign listeners on API port or App port fail fast with role-specific conflicts and stay running', async () => {
  const foreignApi = createServer((socket) => socket.destroy())
  const busyApiPort = await listen(foreignApi)
  const freeAppPort = await freeLoopbackPort()
  try {
    const apiBusyRoot = createFullStackServeFixture({
      apiPort: busyApiPort,
      appPort: freeAppPort,
    })
    const apiRes = await runCheckLocal(apiBusyRoot, {
      steps: ['serve'],
      ready: `http://localhost:${freeAppPort}/`,
      run: 'node -e "process.exit(0)"',
    })
    if ('error' in apiRes) throw new Error(apiRes.error)
    expect(apiRes.ok).toBe(false)
    expect(apiRes.results[0]?.errors.join('\n')).toContain(
      `Port ${busyApiPort} required by service "api" is already in use by another process.`,
    )
    expect(existsSync(join(apiBusyRoot, 'api.pid'))).toBe(false)
    expect(existsSync(join(apiBusyRoot, 'app.pid'))).toBe(false)
    expect(foreignApi.listening).toBe(true)
  } finally {
    await close(foreignApi)
  }

  const foreignApp = createServer((socket) => socket.destroy())
  const busyAppPort = await listen(foreignApp)
  const freeApiPort = await freeLoopbackPort()
  try {
    const appBusyRoot = createFullStackServeFixture({
      apiPort: freeApiPort,
      appPort: busyAppPort,
    })
    const appRes = await runCheckLocal(appBusyRoot, {
      steps: ['serve'],
      ready: `http://localhost:${freeApiPort}/health/ready`,
      run: 'node -e "process.exit(0)"',
    })
    if ('error' in appRes) throw new Error(appRes.error)
    expect(appRes.ok).toBe(false)
    expect(appRes.results[0]?.errors.join('\n')).toContain(
      `Port ${busyAppPort} required by service "app" is already in use by another process.`,
    )
    expect(existsSync(join(appBusyRoot, 'api.pid'))).toBe(false)
    expect(existsSync(join(appBusyRoot, 'app.pid'))).toBe(false)
    expect(foreignApp.listening).toBe(true)
  } finally {
    await close(foreignApp)
  }
})

it('Case #6: supervised child exiting mid-assertion aborts assertion immediately and surfaces crash plus server log', async () => {
  const apiPort = await freeLoopbackPort()
  const appPort = await freeLoopbackPort()
  const root = createFullStackServeFixture({
    apiPort,
    appPort,
    crashApiDuringAssertionMs: 120,
  })
  writeFileSync(
    join(root, 'slow-assert.cjs'),
    `
    const fs = require('node:fs')
    fs.writeFileSync('assertion.pid', String(process.pid))
    fs.writeFileSync('assertion-started.txt', '1')
    setTimeout(() => { console.log('should have been aborted'); process.exit(0) }, 15000)
  `,
  )

  const startedAt = Date.now()
  const res = await runServeCheck(
    {
      dir: root,
      command: 'unused',
      ready: new URL(`http://127.0.0.1:${appPort}/`),
      run: 'node slow-assert.cjs',
      projectKind: 'full-stack',
      services: [
        {
          role: 'api',
          dir: join(root, 'api'),
          command: 'npm run -- dev',
          port: apiPort,
          readyPath: '/health/ready',
          dependsOn: [],
          portEnv: ['PORT', 'API_PORT'],
        },
        {
          role: 'app',
          dir: join(root, 'app'),
          command: 'npm run -- dev',
          port: appPort,
          readyPath: '/',
          dependsOn: ['api'],
          portEnv: ['VITE_PORT', 'APP_PORT'],
          upstreamEnv: { api: 'VITE_API_PROXY_TARGET' },
          proxyReadyPath: '/health/ready',
        },
      ],
    },
    new AbortController().signal,
  )
  const elapsedMs = Date.now() - startedAt
  expect(res.error).toBeDefined()
  expect(res.error?.message).toContain('Service "api"')
  expect(res.error?.message).toContain('during the assertion')
  expect(res.log).toContain('FATAL_API_CRASH_DURING_ASSERTION')
  expect(res.diagnostic).toContain('FATAL_API_CRASH_DURING_ASSERTION')
  expect(res.snapshot.state).toBe('failed')
  expect(res.snapshot.apiStatus).toBe('down')
  expect(elapsedMs).toBeLessThan(5_000)
  assertStopped(root, 'api')
  assertStopped(root, 'app')
  assertStopped(root, 'assertion')
})

it('ephemeral PORT=0 + MLCL_RUNTIME_DESCRIPTOR handoff passes bound API origin into downstream App without bind-and-close race', async () => {
  const root = mkdtempSync(join(tmpdir(), 'mlcl-serve-ephemeral-'))
  roots.push(root)
  mkdirSync(join(root, 'api'), { recursive: true })
  mkdirSync(join(root, 'app'), { recursive: true })

  writeFileSync(
    join(root, 'api', 'server.cjs'),
    `
    const http = require('node:http')
    const fs = require('node:fs')
    const path = require('node:path')
    const rootDir = path.resolve(__dirname, '..')
    fs.writeFileSync(path.join(rootDir, 'api.pid'), String(process.pid))
    if (process.env.PORT !== '0') {
      console.error('Expected PORT=0, got ' + process.env.PORT)
      process.exit(2)
    }
    const server = http.createServer((req, res) => {
      if (req.url === '/health/ready') {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ ready: true }))
        return
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ source: 'ephemeral-api' }))
    })
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port
      const dest = process.env.MLCL_RUNTIME_DESCRIPTOR
      const tmp = dest + '.' + process.pid + '.tmp'
      fs.writeFileSync(tmp, JSON.stringify({
        role: 'api',
        pid: process.pid,
        port,
        origin: 'http://127.0.0.1:' + port,
        readyPath: '/health/ready',
      }))
      fs.renameSync(tmp, dest)
    })
  `,
  )

  // App intentionally ignores MLCL_RUNTIME_DESCRIPTOR and uses stdout fallback to verify both paths.
  writeFileSync(
    join(root, 'app', 'server.cjs'),
    `
    const http = require('node:http')
    const fs = require('node:fs')
    const path = require('node:path')
    const rootDir = path.resolve(__dirname, '..')
    fs.writeFileSync(path.join(rootDir, 'app.pid'), String(process.pid))
    const upstream = process.env.VITE_API_PROXY_TARGET
    const server = http.createServer(async (req, res) => {
      if (req.url === '/') {
        res.writeHead(200, { 'content-type': 'text/html' })
        res.end('<h1>ephemeral app</h1>')
        return
      }
      const r = await fetch(upstream + req.url)
      res.writeHead(r.status, { 'content-type': 'application/json' })
      res.end(await r.text())
    })
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port
      console.log('Local:   http://127.0.0.1:' + port + '/')
    })
  `,
  )

  writeFileSync(
    join(root, 'assert.cjs'),
    `
    const assert = require('node:assert/strict')
    assert(process.env.MLCL_API_URL && process.env.MLCL_API_URL.startsWith('http://127.0.0.1:'))
    assert(process.env.MLCL_APP_URL && process.env.MLCL_APP_URL.startsWith('http://127.0.0.1:'))
    assert.notEqual(process.env.MLCL_API_URL, process.env.MLCL_APP_URL)
    assert.equal(process.env.MLCL_SERVE_URL, process.env.MLCL_APP_URL + '/')
    fetch(process.env.MLCL_APP_URL + '/api/ping').then(async (r) => {
      assert.equal(r.status, 200)
      assert.deepEqual(await r.json(), { source: 'ephemeral-api' })
      console.log('ephemeral handoff passed')
    })
  `,
  )

  const res = await runServeCheck(
    {
      dir: root,
      command: 'unused',
      ready: new URL('http://127.0.0.1:1/'),
      run: 'node assert.cjs',
      projectKind: 'full-stack',
      targetRole: 'app',
      services: [
        {
          role: 'api',
          dir: join(root, 'api'),
          command: 'node server.cjs',
          port: 'ephemeral',
          readyPath: '/health/ready',
          dependsOn: [],
          portEnv: ['PORT', 'API_PORT'],
        },
        {
          role: 'app',
          dir: join(root, 'app'),
          command: 'node server.cjs',
          port: 'ephemeral',
          readyPath: '/',
          dependsOn: ['api'],
          portEnv: ['VITE_PORT', 'APP_PORT'],
          upstreamEnv: { api: 'VITE_API_PROXY_TARGET' },
          proxyReadyPath: '/health/ready',
        },
      ],
    },
    new AbortController().signal,
  )

  expect(res.error).toBeUndefined()
  expect(res.log).toContain('ephemeral handoff passed')
  expect(res.snapshot.state).toBe('ready')
  expect(res.snapshot.apiStatus).toBe('ready')
  expect(res.snapshot.appStatus).toBe('ready')
  const apiSnap = res.snapshot.services.find((s) => s.role === 'api')
  const appSnap = res.snapshot.services.find((s) => s.role === 'app')
  expect(apiSnap?.port).toBeGreaterThan(0)
  expect(apiSnap?.pid).toBeGreaterThan(0)
  expect(appSnap?.port).toBeGreaterThan(0)
  expect(apiSnap?.port).not.toBe(appSnap?.port)
  assertStopped(root, 'api')
  assertStopped(root, 'app')
})

it('Wave 37 Phase 5: multi-service barrier rejects an API that passes then drops its listener under a surviving watcher before App finishes starting', async () => {
  const apiPort = await freeLoopbackPort()
  const appPort = await freeLoopbackPort()
  const root = mkdtempSync(join(tmpdir(), 'mlcl-serve-stale-pass-'))
  roots.push(root)
  mkdirSync(join(root, 'api'), { recursive: true })
  mkdirSync(join(root, 'app'), { recursive: true })

  // API answers 200 on its first /health/ready probe, then closes its HTTP server while
  // keeping the process alive (simulating a surviving tsx/nodemon watcher after a crash).
  writeFileSync(
    join(root, 'api', 'server.cjs'),
    `
    const http = require('node:http')
    const fs = require('node:fs')
    const path = require('node:path')
    const rootDir = path.resolve(__dirname, '..')
    fs.writeFileSync(path.join(rootDir, 'api.pid'), String(process.pid))
    let served = 0
    const server = http.createServer((req, res) => {
      if (req.url === '/health/ready') {
        served += 1
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ ready: true }))
        if (served === 1) {
          setTimeout(() => {
            server.close()
            fs.writeFileSync(path.join(rootDir, 'api-listener-closed.txt'), '1')
          }, 25)
        }
        return
      }
      res.writeHead(200)
      res.end('ok')
    })
    server.listen(${apiPort}, '127.0.0.1')
    setInterval(() => { if (fs.existsSync(path.join(rootDir, 'release'))) process.exit(0) }, 20)
  `,
  )

  // App waits until API has closed its listener, then starts serving 200 at '/'.
  writeFileSync(
    join(root, 'app', 'server.cjs'),
    `
    const http = require('node:http')
    const fs = require('node:fs')
    const path = require('node:path')
    const rootDir = path.resolve(__dirname, '..')
    fs.writeFileSync(path.join(rootDir, 'app.pid'), String(process.pid))
    const server = http.createServer((req, res) => {
      if (req.url === '/') {
        if (!fs.existsSync(path.join(rootDir, 'api-listener-closed.txt'))) {
          res.writeHead(503)
          res.end('warming')
          return
        }
        res.writeHead(200, { 'content-type': 'text/html' })
        res.end('<h1>app up</h1>')
        return
      }
      res.writeHead(200)
      res.end('ok')
    })
    server.listen(${appPort}, '127.0.0.1')
    setInterval(() => { if (fs.existsSync(path.join(rootDir, 'release'))) process.exit(0) }, 20)
  `,
  )

  const res = await runServeCheck(
    {
      dir: root,
      command: 'unused',
      ready: new URL(`http://127.0.0.1:${appPort}/`),
      run: 'node -e "process.exit(0)"',
      readyTimeoutMs: 700,
      projectKind: 'full-stack',
      services: [
        {
          role: 'api',
          dir: join(root, 'api'),
          command: 'node server.cjs',
          port: apiPort,
          readyPath: '/health/ready',
          dependsOn: [],
          portEnv: ['PORT', 'API_PORT'],
        },
        {
          role: 'app',
          dir: join(root, 'app'),
          command: 'node server.cjs',
          port: appPort,
          readyPath: '/',
          dependsOn: ['api'],
          portEnv: ['VITE_PORT', 'APP_PORT'],
        },
      ],
    },
    new AbortController().signal,
  )

  expect(existsSync(join(root, 'api-listener-closed.txt'))).toBe(true)
  expect(res.error).toBeDefined()
  expect(res.error?.message).toContain('Service "api"')
  expect(res.snapshot.state).toBe('failed')
  assertStopped(root, 'api')
  assertStopped(root, 'app')
})

it('Wave 37 Phase 5: caller targeting frontend /health/ready still probes app / so a broken app document fails readiness', async () => {
  const apiPort = await freeLoopbackPort()
  const appPort = await freeLoopbackPort()
  const root = createFullStackServeFixture({ apiPort, appPort })
  // Launch fixture scripts directly via node to avoid slow npm startup under parallel CPU load.
  const rootPkgPath = join(root, 'package.json')
  const rootPkg = JSON.parse(readFileSync(rootPkgPath, 'utf8')) as {
    molecule: { runtime: { services: Array<{ role: string; command: string }> } }
  }
  for (const svc of rootPkg.molecule.runtime.services) {
    svc.command = svc.role === 'api' ? 'node api.cjs' : 'node app.cjs'
  }
  writeFileSync(rootPkgPath, JSON.stringify(rootPkg))

  // Break ONLY app '/' (HTTP 500) while keeping app '/health/ready' proxy 200 and API 200.
  const appPath = join(root, 'app', 'app.cjs')
  const originalApp = readFileSync(appPath, 'utf8')
  writeFileSync(
    appPath,
    originalApp.replace(
      "res.writeHead(200, { 'content-type': 'text/html' })\n        res.end('<!doctype html><html><body>fixture app</body></html>')",
      "res.writeHead(500, { 'content-type': 'text/plain' })\n        res.end('broken root document')",
    ),
  )

  const broken = await runCheckLocal(
    root,
    {
      steps: ['serve'],
      ready: `http://localhost:${appPort}/health/ready`,
      run: 'node -e "process.exit(0)"',
    },
    { budgetMs: 3_000 },
  )
  if ('error' in broken) throw new Error(broken.error)
  expect(broken.ok).toBe(false)
  assertStopped(root, 'api')
  assertStopped(root, 'app')

  // Control: restoring app '/' to 200 allows the same frontend /health/ready check to pass.
  writeFileSync(appPath, originalApp)
  const healthy = await runCheckLocal(root, {
    steps: ['serve'],
    ready: `http://localhost:${appPort}/health/ready`,
    run: 'node -e "process.exit(0)"',
  })
  if ('error' in healthy) throw new Error(healthy.error)
  expect(healthy.ok, healthy.report).toBe(true)
  expect(existsSync(join(root, 'app-html-served.txt'))).toBe(true)
  assertStopped(root, 'api')
  assertStopped(root, 'app')
})

it('Wave 37 Phase 5: Hono scaffolds and undeclared Hono projects use /health instead of /health/ready', async () => {
  const honoFullDir = mkdtempSync(join(tmpdir(), 'mlcl-hono-full-'))
  const honoApiDir = mkdtempSync(join(tmpdir(), 'mlcl-hono-api-'))
  const honoUndeclaredDir = mkdtempSync(join(tmpdir(), 'mlcl-hono-undeclared-'))
  roots.push(honoFullDir, honoApiDir, honoUndeclaredDir)

  await createFullStackProject(honoFullDir, 'hono-demo', 'react', '', {}, [], undefined, 'hono')
  const fullPlan = resolveProjectRuntimePlan(honoFullDir)
  expect(fullPlan.services.find((s) => s.role === 'api')?.readyPath).toBe('/health')
  expect(fullPlan.services.find((s) => s.role === 'app')?.proxyReadyPath).toBe('/health')

  await createApiProject(honoApiDir, 'hono-api', 'hono')
  const apiPlan = resolveProjectRuntimePlan(honoApiDir)
  expect(apiPlan.services.find((s) => s.role === 'api')?.readyPath).toBe('/health')

  // Undeclared Hono full-stack workspace (no molecule.runtime in root package.json).
  mkdirSync(join(honoUndeclaredDir, 'api'), { recursive: true })
  mkdirSync(join(honoUndeclaredDir, 'app'), { recursive: true })
  writeFileSync(
    join(honoUndeclaredDir, 'package.json'),
    JSON.stringify({ name: 'hono-raw', workspaces: ['api', 'app'] }),
  )
  writeFileSync(
    join(honoUndeclaredDir, 'api', 'package.json'),
    JSON.stringify({
      name: 'hono-raw-api',
      scripts: { dev: 'tsx src/server.ts' },
      dependencies: { '@molecule/api-server-default-hono': '1.0.0', hono: '4.0.0' },
    }),
  )
  writeFileSync(
    join(honoUndeclaredDir, 'app', 'package.json'),
    JSON.stringify({ name: 'hono-raw-app', scripts: { dev: 'vite' } }),
  )
  const inferred = resolveProjectRuntimePlan(honoUndeclaredDir)
  expect(inferred.services.find((s) => s.role === 'api')?.readyPath).toBe('/health')
  expect(inferred.services.find((s) => s.role === 'app')?.proxyReadyPath).toBe('/health')
})

it('Wave 37 Phase 5: PORT=0 discovery ignores proxy/upstream lines and probes HTTPS runtime descriptors', async () => {
  expect(
    extractListeningOriginFromOutput(
      [
        '[vite] proxy /api -> http://127.0.0.1:41234',
        'Connecting to upstream http://127.0.0.1:41234',
        '  ➜  Local:   http://localhost:51732/',
      ].join('\n'),
    ),
  ).toBe('http://127.0.0.1:51732')
  expect(extractListeningOriginFromOutput('proxy -> http://127.0.0.1:4000')).toBeNull()
  expect(extractListeningOriginFromOutput('Started development HTTPS server on port 8443.')).toBe(
    'https://127.0.0.1:8443',
  )

  const root = mkdtempSync(join(tmpdir(), 'mlcl-serve-https-proxy-'))
  roots.push(root)
  mkdirSync(join(root, 'api'), { recursive: true })
  mkdirSync(join(root, 'app'), { recursive: true })

  // Generate a self-signed loopback certificate for the HTTPS descriptor test.
  const keyPath = join(root, 'key.pem')
  const certPath = join(root, 'cert.pem')
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-keyout',
      keyPath,
      '-out',
      certPath,
      '-days',
      '1',
      '-nodes',
      '-subj',
      '/CN=127.0.0.1',
    ],
    { stdio: 'ignore' },
  )

  // Ephemeral HTTPS API server publishing an https:// MLCL_RUNTIME_DESCRIPTOR.
  writeFileSync(
    join(root, 'api', 'server.cjs'),
    `
    const https = require('node:https')
    const fs = require('node:fs')
    const path = require('node:path')
    const rootDir = path.resolve(__dirname, '..')
    fs.writeFileSync(path.join(rootDir, 'api.pid'), String(process.pid))
    const server = https.createServer(
      {
        key: fs.readFileSync(${JSON.stringify(keyPath)}),
        cert: fs.readFileSync(${JSON.stringify(certPath)}),
      },
      (req, res) => {
        if (req.url === '/health/ready') {
          res.writeHead(200, { 'content-type': 'application/json' })
          res.end(JSON.stringify({ ready: true, tls: true }))
          return
        }
        res.writeHead(200)
        res.end('ok')
      },
    )
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port
      const dest = process.env.MLCL_RUNTIME_DESCRIPTOR
      const tmp = dest + '.' + process.pid + '.tmp'
      fs.writeFileSync(
        tmp,
        JSON.stringify({
          role: 'api',
          pid: process.pid,
          port,
          origin: 'https://127.0.0.1:' + port,
          readyPath: '/health/ready',
        }),
      )
      fs.renameSync(tmp, dest)
    })
  `,
  )

  // Ephemeral App logs an upstream proxy target line BEFORE its own Local: listening line.
  writeFileSync(
    join(root, 'app', 'server.cjs'),
    `
    const http = require('node:http')
    const fs = require('node:fs')
    const path = require('node:path')
    const rootDir = path.resolve(__dirname, '..')
    fs.writeFileSync(path.join(rootDir, 'app.pid'), String(process.pid))
    console.log('[vite] proxy /api -> ' + process.env.VITE_API_PROXY_TARGET)
    const server = http.createServer((req, res) => {
      if (req.url === '/') {
        res.writeHead(200, { 'content-type': 'text/html' })
        res.end('<h1>ok</h1>')
        return
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ ok: true }))
    })
    setTimeout(() => {
      server.listen(0, '127.0.0.1', () => {
        const port = server.address().port
        console.log('  ➜  Local:   http://127.0.0.1:' + port + '/')
      })
    }, 60)
  `,
  )

  const res = await runServeCheck(
    {
      dir: root,
      command: 'unused',
      ready: new URL('http://127.0.0.1:1/'),
      run: "node -e \"if (!process.env.MLCL_API_URL.startsWith('https://127.0.0.1:')) process.exit(2); if (!process.env.MLCL_APP_URL.startsWith('http://127.0.0.1:')) process.exit(3);\"",
      projectKind: 'full-stack',
      targetRole: 'app',
      services: [
        {
          role: 'api',
          dir: join(root, 'api'),
          command: 'node server.cjs',
          port: 'ephemeral',
          readyPath: '/health/ready',
          dependsOn: [],
          portEnv: ['PORT', 'API_PORT'],
        },
        {
          role: 'app',
          dir: join(root, 'app'),
          command: 'node server.cjs',
          port: 'ephemeral',
          readyPath: '/',
          dependsOn: ['api'],
          portEnv: ['VITE_PORT', 'APP_PORT'],
          upstreamEnv: { api: 'VITE_API_PROXY_TARGET' },
          proxyReadyPath: '/health/ready',
        },
      ],
    },
    new AbortController().signal,
  )

  expect(res.error, res.log).toBeUndefined()
  expect(res.snapshot.state).toBe('ready')
  const apiSnap = res.snapshot.services.find((s) => s.role === 'api')
  const appSnap = res.snapshot.services.find((s) => s.role === 'app')
  expect(apiSnap?.origin).toMatch(/^https:\/\/127\.0\.0\.1:\d+$/)
  expect(appSnap?.origin).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/)
  expect(apiSnap?.port).not.toBe(appSnap?.port)
  assertStopped(root, 'api')
  assertStopped(root, 'app')
})
