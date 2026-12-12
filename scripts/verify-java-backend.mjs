/** Build clean JVM projects and keep only a receipt from a passing live Chromium run. */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const bin = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const output = resolve(process.env.MOLECULE_JAVA_BROWSER_RECEIPT ?? 'java-browser-e2e-receipt.json')
const root = await mkdtemp(join(tmpdir(), 'java-scaffolds-'))
const children = []
async function port() {
  const listener = createServer()
  listener.listen(0, '127.0.0.1')
  await once(listener, 'listening')
  const number = listener.address().port
  await new Promise((done) => listener.close(done))
  return number
}
async function run(cwd, ...args) {
  const result = await execa(process.execPath, [bin, ...args], {
    cwd,
    stderr: 'inherit',
    reject: false,
  })
  if (result.failed) {
    if (args[0] === 'check') console.error(result.stdout)
    throw new Error(`mlcl ${args[0]} failed with status ${result.exitCode}`)
  }
  return result.stdout
}
async function boot(cwd, command, args, env, url) {
  const child = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: 'inherit' })
  children.push(child)
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`${command} exited before readiness`)
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) })
      if (response.ok) return
    } catch (error) {
      if (
        !['ECONNREFUSED', 'ECONNRESET'].includes(error.cause?.code) &&
        error.name !== 'TimeoutError'
      )
        throw error
    }
    await delay(500)
  }
  throw new Error(`Readiness failed for ${url}`)
}
async function verify(type) {
  const full = type === 'full-stack'
  const dir = join(root, full ? 'paired' : 'standalone')
  const api = full ? join(dir, 'api') : dir
  const created = JSON.parse(
    await run(
      root,
      'create',
      dir,
      full ? '--backend' : '--language',
      'java',
      '--type',
      type,
      '--no-interactive',
      '--no-verify',
      '--json',
    ),
  )
  assert.equal(created.backend, 'java')
  assert.equal(created.ok, true)
  if (full) assert.equal(created.framework, 'react')
  for (const pkg of ['resource-comment', 'realtime-ws'])
    await run(dir, 'add', '@molecule/api-' + pkg, '--inject')
  const swap = async (from, to) => {
    await run(dir, 'swap', '@molecule/api-' + to, '--replace', '@molecule/api-' + from)
    const file = JSON.parse(await readFile(join(api, 'molecule.java.json'), 'utf8'))
    assert.ok(file.injected.includes('@molecule/api-' + to))
    assert.ok(!file.packages.includes('@molecule/api-' + from))
  }
  await swap('database-sqlite', 'database-postgresql')
  if (full) await swap('database-postgresql', 'database-sqlite')
  for (const [first, second] of [
    ['cache-memcached', 'cache-redis'],
    ['emails-resend', 'emails-sendgrid'],
    ['analytics-mixpanel', 'analytics-posthog'],
    ['secrets-env', 'secrets-doppler'],
    ['queue-memory', 'queue-rabbitmq'],
  ]) {
    await run(dir, 'add', '@molecule/api-' + first, '--inject')
    await swap(first, second)
    if (full) await swap(second, first)
  }
  const check = JSON.parse(
    await run(dir, 'check', '--steps', 'typecheck,lint,build,unit', '--json'),
  )
  assert.equal(check.ok, true)
  for (const target of full ? [' (api)', ' (app)'] : ['']) {
    for (const kind of ['typecheck', 'lint', 'build', 'unit']) {
      assert.ok(
        check.results.some((r) => r.name === kind + target && r.status === 'passed'),
        kind + target,
      )
    }
  }
  const config = JSON.parse(await readFile(join(api, 'molecule.java.json'), 'utf8'))
  assert.match(config.revision, /^[0-9a-f]{40}$/)
  const address = `127.0.0.1:${await port()}`
  await boot(
    api,
    'java',
    ['-jar', 'spring-boot/target/application.jar', '--server.port=' + address.split(':')[1]],
    {},
    `http://${address}/health`,
  )
  const receipt = {
    type,
    runtimeCommit: config.revision,
    packages: config.injected,
    checks: check.results.map((item) => item.name),
  }
  if (!full) return receipt
  const app = join(dir, 'app')
  const vite = await port()
  const origin = `http://127.0.0.1:${vite}`
  const env = {
    MOLECULE_LISTEN_ADDR: address,
    VITE_API_URL: '',
    VITE_PORT: String(vite),
    BROWSER: 'none',
    APP_BASE: origin,
    MOL_E2E_PROVIDER: 'playwright',
    MOL_JAVA_E2E_COMMENTS: '1',
    MOL_JAVA_E2E_REALTIME: '1',
  }
  await boot(
    app,
    process.execPath,
    [
      join(dir, 'node_modules/vite/bin/vite.js'),
      '--host',
      '127.0.0.1',
      '--port',
      String(vite),
      '--strictPort',
    ],
    env,
    origin,
  )
  const report = join(root, 'chromium.json')
  await execa(
    join(dir, 'node_modules/.bin/playwright'),
    ['test', 'e2e/java-auth.spec.ts', '--project=chromium', '--reporter=list,json', '--workers=1'],
    { cwd: app, env: { ...env, PLAYWRIGHT_JSON_OUTPUT_FILE: report }, stdio: 'inherit' },
  )
  const parsed = JSON.parse(await readFile(report, 'utf8'))
  assert.equal(parsed.stats.expected, 1)
  assert.equal(parsed.stats.unexpected + parsed.stats.skipped + parsed.stats.flaky, 0)
  const spec = parsed.suites[0].specs[0]
  const test = spec.tests[0]
  assert.equal(test.projectName, 'chromium')
  const result = test.results[0]
  assert.equal(result.status, 'passed')
  const version = Buffer.from(
    result.attachments.find((a) => a.name === 'chromium-version').body,
    'base64',
  ).toString()
  assert.match(version, /^\d+(?:\.\d+){1,3}$/)
  return { ...receipt, chromium: version, test: spec.title, durationMs: result.duration }
}
try {
  const api = await verify('api')
  const paired = await verify('full-stack')
  assert.equal(api.runtimeCommit, paired.runtimeCommit)
  await writeFile(
    output,
    JSON.stringify(
      {
        result: 'passed',
        api,
        paired,
        commit: process.env.GITHUB_SHA,
        run: process.env.GITHUB_RUN_ID,
      },
      null,
      2,
    ) + '\n',
  )
} finally {
  for (const child of children.reverse()) {
    if (child.exitCode !== null || child.signalCode) continue
    const stopped = once(child, 'exit')
    child.kill('SIGTERM')
    const timeout = setTimeout(() => child.kill('SIGKILL'), 10000)
    try {
      await stopped
    } finally {
      clearTimeout(timeout)
    }
  }
  await rm(root, { recursive: true, force: true })
}
