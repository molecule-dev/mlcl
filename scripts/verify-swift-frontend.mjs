/**
 * Build both native projects. On Linux, run the generated app's live contract
 * against the unmodified Express scaffold in an isolated CI PostgreSQL service.
 * --contracts <swift package> lets molecule CI run the same contract directly.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as delay } from 'node:timers/promises'

import { swiftBindingNames, swiftPackages } from '../dist/lib/swift-bonds.js'

const cli = resolve(import.meta.dirname, '../bin/run.js')
const contracts = process.argv[2] === '--contracts'
const apple = process.platform === 'darwin'
const packages = '@molecule/api-database-postgresql,@molecule/api-resource-user'
const scratch = mkdtempSync(join(tmpdir(), 'swift-frontend-'))
const receipt = {
  run: process.env.GITHUB_RUN_ID,
  sha: process.env.GITHUB_SHA,
  platform: process.platform,
  swift: execFileSync('swift', ['--version'], { encoding: 'utf8' }).trim(),
  projects: [],
}
const swaps = [
  ['state-zustand', 'state-redux'],
  ['theme-css-variables', 'theme-css-variables-liquid-glass'],
  ['storage-localstorage', 'storage-async-storage'],
]

function run(cwd, command, ...args) {
  console.log('$', command, ...args)
  execFileSync(command, args, { cwd, stdio: 'inherit' })
}

function mlcl(cwd, ...args) {
  run(cwd, process.execPath, cli, ...args)
}

function scaffold(type) {
  const root = join(scratch, type)
  const options = type === 'app' ? [] : ['--packages', packages]
  if (type !== 'api') options.push('--framework', 'swift')
  mlcl(scratch, 'create', root, '--type', type, '--no-interactive', '--skip-install', ...options)
  if (type !== 'app') run(root, 'npm', 'install', '--no-audit', '--no-fund')
  if (type === 'api') return root
  const app = join(root, 'app')
  const { revision } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).molecule.swift
  if (!process.env.MLCL_SWIFT_SOURCE) assert.match(revision, /^[0-9a-f]{40}$/)
  const wiring = () => readFileSync(join(app, 'Sources/AppModel/Bonds.swift'), 'utf8')
  mlcl(root, 'add', '@molecule/app-auth', '--inject')
  assert.ok(wiring().includes('"@molecule/app-auth"'))
  const bindings =
    type === 'app' ? swiftBindingNames().filter((name) => name !== '@molecule/app-auth') : []
  if (type === 'app') {
    const english = join(app, 'Vendor/Molecule/Sources/MoleculeCore/Resources/locales/en.json')
    const locales = Object.keys(JSON.parse(readFileSync(english, 'utf8')))
    assert.ok(locales.length > 0)
    for (const locale of locales) assert.match(locale, /^@molecule\/app-locales-[a-z0-9-]+$/)
    bindings.push(...locales)
    assert.equal(new Set(bindings).size, bindings.length)
    const inventory = JSON.parse(readFileSync(join(app, 'Vendor/Molecule/parity.json'), 'utf8'))
    const packages = Object.keys(inventory.packages)
    const supported = new Set([...bindings, '@molecule/app-auth'])
    for (const name of packages) {
      if (!supported.has(name)) {
        assert.ok(swiftPackages([name], app).includes(name), name)
        supported.add(name)
      }
    }
    assert.deepEqual([...supported].sort(), packages.sort())
    receipt.inventorySize = packages.length
  }
  if (bindings.length) {
    mlcl(root, 'add', ...bindings, '--inject')
    const generated = wiring()
    for (const binding of bindings) assert.ok(generated.includes(JSON.stringify(binding)), binding)
  }
  for (const [from, to] of swaps) {
    assert.ok(wiring().includes('"@molecule/app-' + from + '"'), from)
    mlcl(root, 'swap', '@molecule/app-' + to, '--replace', '@molecule/app-' + from)
    assert.ok(wiring().includes('"@molecule/app-' + to + '"'), to)
    assert.ok(!wiring().includes('"@molecule/app-' + from + '"'), from)
  }
  try {
    mlcl(root, 'check')
  } catch (failure) {
    // Keep full Swift diagnostics when the CLI shows only the final lines.
    run(app, 'swift', 'test')
    throw failure
  }
  if (apple) {
    const output = execFileSync('swift', ['test', '--filter', 'AppModelTests.testAccountScene'], {
      cwd: app,
      encoding: 'utf8',
    })
    console.log(output)
    assert.match(output, /testAccountScene.*passed/)
  }
  receipt.projects.push({
    type,
    revision,
    injectedBindings: bindings.length + 1,
    swaps,
    check: 'passed',
    swiftUI: apple ? 'testAccountScene' : undefined,
  })
  return root
}

async function live(api, app) {
  assert.ok(process.env.DATABASE_URL, 'Set DATABASE_URL to a disposable PostgreSQL database')
  run(api, 'npm', 'run', 'build')
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const { port } = socket.address()
  socket.close()
  await once(socket, 'close')
  const origin = 'http://127.0.0.1:' + port
  const server = spawn(process.execPath, ['--env-file=.env', 'dist/server.js'], {
    cwd: api,
    stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, PORT: String(port), NODE_ENV: 'development' },
  })
  const closed = once(server, 'close')
  const statuses = {}
  const requests = []
  createInterface({ input: server.stdout }).on('line', (line) => {
    if (!line.startsWith('{"event":"http_request"')) return
    const { status, method, path } = JSON.parse(line)
    requests.push({ method, path: path.replace(/\/users\/[a-f0-9-]{36}/gi, '/users/:id'), status })
    statuses[status] = (statuses[status] ?? 0) + 1
  })
  let output
  try {
    for (let i = 0; ; i++) {
      assert.equal(server.exitCode, null, 'API exited during startup')
      if (i >= 120) throw new Error('API startup timed out')
      const response = await fetch(origin + '/health', { signal: AbortSignal.timeout(2000) }).catch(
        () => null,
      )
      if (response?.ok && (await response.json()).status === 'ok') break
      await delay(250)
    }
    output = execFileSync('swift', ['test', '--filter', 'AuthLiveTests'], {
      cwd: app,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
      env: { ...process.env, MOLECULE_API_URL: origin + '/api' },
    })
    console.log(output)
  } finally {
    server.kill('SIGTERM')
    await closed
  }
  const modes = ['cookie', 'bearer']
  for (const mode of modes)
    assert.ok(output.includes('swift-e2e passed mode=' + mode + ' 5xx=0'), mode)
  for (const [method, path, status] of [
    ['POST', '/users', 201],
    ['GET', '/users/me', 200],
    ['PATCH', '/users/:id', 200],
    ['PATCH', '/users/:id/password', 200],
    ['POST', '/users/logout', 200],
    ['POST', '/users/log-in', 403],
    ['POST', '/users/log-in', 200],
  ]) {
    const count = requests.filter(
      (r) => r.method === method && r.path === path && r.status === status,
    ).length
    assert.ok(
      count >= modes.length,
      'Missing API evidence for ' + method + ' ' + path + ' ' + status,
    )
  }
  assert.equal(Object.keys(statuses).filter((code) => Number(code) >= 500).length, 0)
  receipt.live = {
    modes,
    statuses,
    requests,
    api: JSON.parse(readFileSync(join(api, 'package.json'), 'utf8')).dependencies[
      '@molecule/api-resource-user'
    ],
  }
}

try {
  if (contracts) {
    await live(scaffold('api'), resolve(process.argv[3]))
  } else {
    scaffold('app')
    const full = scaffold('full-stack')
    if (!apple) await live(join(full, 'api'), join(full, 'app'))
  }
  writeFileSync(
    apple ? 'swift-macos-receipt.json' : 'swift-e2e-receipt.json',
    JSON.stringify(receipt, null, 2) + '\n',
  )
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
