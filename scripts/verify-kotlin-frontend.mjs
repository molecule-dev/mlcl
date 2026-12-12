/**
 * Build both Kotlin scaffolds through the published CLI surface. Serve the release
 * files on loopback with a same-origin /api proxy to the generated Express server.
 * No test routes, fixture users, API edits, page interception or mocked responses.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

import { chromium, expect } from '@playwright/test'
import { preview } from 'vite'

const web = 'build/dist/wasmJs/productionExecutable'
const root = join(import.meta.dirname, '..')
const mlclRevision = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: root,
  encoding: 'utf8',
}).trim()
const read = (path) => readFileSync(path, 'utf8')
const { revision, providers } = JSON.parse(read(join(root, 'registry.json'))).kotlinApp
assert.match(revision, /^[0-9a-f]{40}$/)
const receipt = process.env.KOTLIN_BROWSER_RECEIPT
const scratch = mkdtempSync(join(tmpdir(), 'mlcl-kotlin-'))
const env = { ...process.env, SQLITE_PATH: join(scratch, 'live.sqlite') }
delete env.DATABASE_URL
delete env.NODE_ENV

function cli(cwd, ...args) {
  console.log('mlcl', ...args)
  const json = ['create', 'check'].includes(args[0])
  if (json) args.push('--json')
  const output = execFileSync(process.execPath, [join(root, 'bin/run.js'), ...args], {
    cwd,
    env,
    encoding: 'utf8',
    maxBuffer: 1 << 26,
    stdio: ['ignore', json ? 'pipe' : 'inherit', 'inherit'],
  })
  return json ? JSON.parse(output) : undefined
}

function passingJvmCases(app, suite) {
  const name = `dev.molecule.${suite}`
  const report = read(join(app, `build/test-results/jvmTest/TEST-${name}.xml`))
  const header = report.match(/<testsuite [^>]*>/)?.[0]
  assert.ok(header?.includes(`name="${name}"`), `Missing JVM suite ${name}`)
  for (const field of ['skipped', 'failures', 'errors']) {
    assert.ok(header.includes(`${field}="0"`), `${name} must report zero ${field}`)
  }
  assert.doesNotMatch(report, /<(?:skipped|failure|error)\b/)
  const cases = Array.from(
    report.matchAll(/<testcase name="([^"]+)" classname="([^"]+)"/g),
    (match) => {
      assert.equal(match[2], name)
      return match[1]
    },
  )
  assert.ok(cases.length > 0, `No tests in ${name}`)
  assert.equal(cases.length, Number(header.match(/\btests="([1-9]\d*)"/)?.[1]))
  return cases
}

function scaffold(type) {
  const project = join(scratch, 'kotlin-' + type)
  const created = cli(
    scratch,
    'create',
    project,
    '--type',
    type,
    '--framework',
    'kotlin',
    '--no-interactive',
  )
  assert.equal(created.type, type)
  assert.equal(created.framework, 'kotlin')
  assert.deepEqual(created.injectSkipped, [])
  assert.equal(created.injectFailure, undefined)
  assert.equal(created.installSkipped, false)
  assert.equal(created.installFailure, undefined)
  assert.equal(created.checkReport, undefined)
  for (const kind of ['typecheck', 'unit', 'build']) {
    assert.equal(created.verified?.[kind], 'passed', `Missing create verification for ${kind}`)
  }
  const app = join(project, 'app')
  const selections = {}
  for (const category of ['state', 'storage', 'theme', 'stepper', 'notification-center', 'fonts']) {
    const slot = category.replaceAll('-', '_').toUpperCase()
    const current = () => {
      const library = read(join(app, 'src/commonMain/kotlin/Bonds.kt'))
      const binding = new RegExp(`^const val ${slot}_PROVIDER\\s*=\\s*['"]([^'"]+)['"]`, 'm')
      return library.match(binding)?.[1]
    }
    const original = current()
    assert.ok(providers[category].includes(original), `Missing ${category} provider`)
    assert.equal(original, providers[category][0], `Unexpected default ${category} provider`)
    const other = providers[category].find((candidate) => candidate !== original)
    assert.ok(other)
    cli(project, 'add', other, '--inject')
    assert.equal(current(), other)
    cli(project, 'swap', original, '--replace', other, '--no-interactive')
    assert.equal(current(), original)
    // Compile and test opposite sides of every provider pair.
    if (type === 'app') {
      cli(project, 'swap', other, '--replace', original, '--no-interactive')
      assert.equal(current(), other)
    }
    if (category === 'storage') {
      // Injecting the core must preserve either an explicit alternate or the default.
      const selected = current()
      cli(project, 'add', '@molecule/app-storage', '--inject')
      assert.equal(current(), selected, 'Core injection changed the active storage provider')
    }
    selections[category] = current()
  }
  const singletons = Object.entries(providers).filter(([, choices]) => choices.length === 1)
  const before = read(join(app, 'src/commonMain/kotlin/Bonds.kt'))
  cli(project, 'add', ...singletons.map(([category]) => '@molecule/app-' + category), '--inject')
  assert.equal(read(join(app, 'src/commonMain/kotlin/Bonds.kt')), before)
  for (const [category, [provider]] of singletons) {
    const slot = category.replaceAll('-', '_').toUpperCase()
    assert.ok(before.split('\n').includes(`const val ${slot}_PROVIDER = "${provider}"`), category)
    selections[category] = provider
  }
  const check = cli(project, 'check')
  assert.equal(check.ok, true, JSON.stringify(check.results))
  const passed = check.results.filter((step) => step.status === 'passed').map((step) => step.name)
  for (const kind of ['typecheck', 'unit', 'build']) {
    assert.ok(passed.includes(`${kind} (app)`), `Missing ${kind} (app) in ${passed}`)
  }
  if (type === 'full-stack') {
    for (const kind of ['typecheck', 'lint', 'build']) {
      assert.ok(passed.includes(`${kind} (api)`), `Missing ${kind} (api) in ${passed}`)
    }
  }
  const composeCases = passingJvmCases(app, 'ProviderComposeTest')
  const bindingCases = passingJvmCases(app, 'ScaffoldTest')
  const coreCases = passingJvmCases(app, 'CoreProvidersTest')
  assert.ok(coreCases.includes('applicationBindsItsSelectedQueryRoutingAndTransportServices[jvm]'))
  for (const test of [
    'generatedSelectionsReachTheRegistry[jvm]',
    'changingProvidersChangesNavigationAndRequestSize[jvm]',
  ]) {
    assert.ok(bindingCases.includes(test), `Missing passing ScaffoldTest.${test}`)
  }
  const manifest = JSON.parse(read(join(project, 'package.json')))
  assert.equal(manifest.molecule.revision, env.MLCL_KOTLIN_SOURCE ? 'local' : revision)
  const files = readdirSync(join(app, web))
    .filter((file) => file.endsWith('.wasm'))
    .sort()
  assert.ok(files.length, 'Expected compiled WebAssembly')
  const wasm = {}
  for (const name of files) {
    const bytes = readFileSync(join(app, web, name))
    assert.equal(bytes.readUInt32BE(), 0x0061736d)
    wasm[name] = createHash('sha256').update(bytes).digest('hex')
  }
  return { type, selections, passed, composeCases, bindingCases, coreCases, wasm }
}

async function journey(browser, origin) {
  const page = await browser.newPage({ baseURL: origin, viewport: { width: 1280, height: 900 } })
  page.setDefaultTimeout(45000)
  const errors = { console: [], page: [], server: [] }
  const steps = []
  const loadedWasm = new Set()
  page.on('console', (message) => {
    if (message.type() === 'error') errors.console.push(message.text())
  })
  page.on('pageerror', (error) => errors.page.push(error.message))
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.origin === origin && url.pathname.endsWith('.wasm') && response.status() === 200) {
      loadedWasm.add(url.pathname.slice(1))
    }
    if (response.status() >= 500)
      errors.server.push([new URL(response.url()).pathname, response.status()])
  })
  // Ktor closes its reader immediately after parsing the JSON, so a late
  // requestfinished listener can miss completion. Chromium records the body
  // size and end time independently of Playwright's request events.
  const timings = (url) =>
    page.evaluate(
      (url) =>
        globalThis.performance
          .getEntriesByName(url, 'resource')
          .map((entry) => ({ bytes: entry.decodedBodySize, end: entry.responseEnd })),
      url,
    )
  // Compose renders its controls into a WebAssembly-backed Skia canvas. Drive
  // Chromium's actual pointer and keyboard at the fixed desktop viewport.
  const canvas = page.locator('canvas:visible')
  const rows = {
    signup: ['Username', 'Email', 'Password', 'Create account'],
    settings: [
      'Name',
      'Save changes',
      'Current Password',
      'New Password',
      'Change password',
      'Sign out',
    ],
    login: ['Email', 'Password', 'Log in'],
  }
  let route
  async function ready(next) {
    await page.waitForURL('/#/' + next)
    await expect(page).toHaveTitle('Molecule /' + next, { timeout: 45000 })
    await expect(canvas).toBeVisible()
    route = next
  }
  async function click(name) {
    const row = rows[route].indexOf(name)
    assert.ok(row >= 0, 'Unknown control ' + name)
    await canvas.click({ position: { x: 640, y: 112 + 80 * row } })
  }
  // Focus and selection are propagated through Compose's render loop.
  async function paint() {
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          globalThis.requestAnimationFrame(() => globalThis.requestAnimationFrame(resolve)),
        ),
    )
  }
  async function selectField(name) {
    await click(name)
    await paint()
    await page.keyboard.press('ControlOrMeta+a')
    await paint()
  }
  async function fill(name, value) {
    await selectField(name)
    await page.keyboard.type(value, { delay: 20 })
  }
  async function verifyName() {
    // Check the restored field's text independently of the GET response.
    await page.evaluate(() => globalThis.navigator.clipboard.writeText(''))
    // A copy sent before focus settles leaves the clipboard unchanged.
    // Retry the interaction itself, with no writes of the expected value.
    await expect
      .poll(
        async () => {
          await selectField('Name')
          await page.keyboard.press('ControlOrMeta+c')
          await paint()
          return page.evaluate(() => globalThis.navigator.clipboard.readText())
        },
        { timeout: 45000 },
      )
      .toBe(updatedName)
  }
  const email = `kotlin-${randomUUID()}@example.test`
  const password = `Aa1!${randomUUID()}`
  const changed = `Bb2!${randomUUID()}`
  const updatedName = 'Updated Kotlin Profile'
  const cookies = async () =>
    (await page.context().cookies(origin)).filter((cookie) => cookie.name === 'token')
  async function action(step, method, path, status, perform, reload = false) {
    const before = reload ? 0 : (await timings(origin + path)).length
    const [response] = await Promise.all([
      page.waitForResponse((response) => {
        const url = new URL(response.url())
        return (
          url.origin === origin && url.pathname === path && response.request().method() === method
        )
      }),
      perform(),
    ])
    assert.equal(response.status(), status, `${method} ${path} returned ${response.status()}`)
    await expect
      .poll(async () => (await timings(response.url())).length, { timeout: 45000 })
      .toBe(before + 1)
    const timing = (await timings(response.url())).at(-1)
    assert.ok(timing.end > 0 && timing.bytes > 0, `${method} ${path} did not finish`)
    const length = response.headers()['content-length']
    if (length && !response.headers()['content-encoding'])
      assert.equal(timing.bytes, Number(length))
    steps.push({ step, method, path, status, bytes: timing.bytes })
    return response
  }
  async function restore(step) {
    const response = await action(step, 'GET', '/api/users/me', 200, () => page.reload(), true)
    const headers = await response.request().allHeaders()
    assert.ok(!headers.authorization, 'Restoration must not use a stored bearer token')
    assert.ok(/(?:^|;\s*)token=/.test(headers.cookie ?? ''), 'Missing request session cookie')
    // Chromium can evict response bodies during Compose startup. Independently
    // verify the account returned by the same browser context's cookie jar.
    await ready('settings')
    const account = await page.request.get('/api/users/me')
    assert.equal(account.status(), 200)
    const body = await account.json()
    assert.ok(!('accessToken' in body), 'Cookie restoration must not expose the JWT')
    const user = body.user ?? body.props
    assert.equal(user.email, email)
    return user
  }
  try {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin })
    await page.goto('/#/signup')
    await ready('signup')
    await fill('Username', 'kotlin' + Date.now())
    await fill('Email', email)
    await fill('Password', password)
    await action('Sign up', 'POST', '/api/users', 201, () => click('Create account'))
    await ready('settings')
    assert.ok((await cookies()).some((cookie) => cookie.httpOnly))
    const { id } = await restore('Reload using HTTP-only session')
    assert.ok(id)
    await fill('Name', updatedName)
    // The client fetches the updated account after PATCH. Finish that request
    // before navigation so it cannot satisfy the reload assertion.
    await action('Refresh profile after save', 'GET', '/api/users/me', 200, () =>
      action('Update profile', 'PATCH', `/api/users/${id}`, 200, () => click('Save changes')),
    )
    assert.equal((await restore('Reload saved profile')).name, updatedName)
    await verifyName()
    await fill('Current Password', password)
    await fill('New Password', changed)
    await action('Change password', 'PATCH', `/api/users/${id}/password`, 200, () =>
      click('Change password'),
    )
    await action('Sign out', 'POST', '/api/users/logout', 200, () => click('Sign out'))
    await ready('login')
    assert.equal((await cookies()).length, 0)
    await page.goto('about:blank')
    await page.goto('/#/settings')
    await ready('login')
    assert.equal((await cookies()).length, 0)
    steps.push({ step: 'Redirect private settings to login after sign-out' })
    await fill('Email', email)
    await fill('Password', changed)
    await action('Log in with the changed password', 'POST', '/api/users/log-in', 200, () =>
      click('Log in'),
    )
    await ready('settings')
    await verifyName()
    await page.close()
    assert.deepEqual(errors, { console: [], page: [], server: [] })
    assert.ok(loadedWasm.size, 'Chromium did not load a WebAssembly module')
    return { loadedWasm: Array.from(loadedWasm).sort(), steps, errors }
  } catch (error) {
    console.error({ steps, errors })
    throw error
  }
}

async function verifyLive(project) {
  const api = join(project, 'api')
  for (const script of ['db:setup', 'build']) {
    execFileSync('npm', ['run', script], { cwd: api, env, stdio: 'inherit' })
  }
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const { port } = socket.address()
  const target = `http://127.0.0.1:${port}`
  await new Promise((resolve) => socket.close(resolve))
  const server = await preview({
    configFile: false,
    root: join(project, 'app'),
    build: { outDir: web },
    preview: { host: '127.0.0.1', port: 0, proxy: { '/api': target } },
  })
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`
  const child = spawn(process.execPath, ['--env-file-if-exists=.env', 'dist/server.js'], {
    cwd: api,
    env: { ...env, PORT: String(port), APP_ORIGIN: origin },
    stdio: 'inherit',
  })
  let browser
  try {
    for (let i = 0; ; i++) {
      assert.equal(child.exitCode, null, 'API process exited before readiness')
      try {
        const response = await fetch(target + '/health', { signal: AbortSignal.timeout(3000) })
        assert.equal(response.status, 200)
        assert.equal((await response.json()).status, 'ok')
        break
      } catch (error) {
        if (i >= 100 || error.cause?.code !== 'ECONNREFUSED') throw error
        await sleep(250)
      }
    }
    browser = await chromium.launch()
    const result = await journey(browser, origin)
    return { browser: 'Playwright Chromium', browserVersion: browser.version(), ...result }
  } finally {
    if (child.exitCode === null && !child.signalCode) {
      const exited = once(child, 'exit')
      child.kill('SIGTERM')
      await exited
    }
    await browser?.close()
    await server.close()
  }
}

try {
  assert.ok(!process.env.CI || !env.MLCL_KOTLIN_SOURCE, 'CI must use the pinned Molecule revision')
  const scaffolds = [scaffold('app'), scaffold('full-stack')]
  const evidence = await verifyLive(join(scratch, 'kotlin-full-stack'))
  assert.deepEqual(evidence.loadedWasm, Object.keys(scaffolds[1].wasm))
  const report = {
    mlclRevision,
    moleculeRevision: env.MLCL_KOTLIN_SOURCE ? null : revision,
    scaffolds,
    ...evidence,
  }
  const json = JSON.stringify(report, null, 2) + '\n'
  if (receipt) writeFileSync(receipt, json)
  process.stdout.write(json)
} finally {
  rmSync(scratch, { force: true, recursive: true })
}
