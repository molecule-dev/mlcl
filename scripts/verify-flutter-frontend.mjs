/**
 * Build both Flutter scaffolds through the published CLI surface. Serve the release
 * files on loopback with a same-origin /api proxy to the generated Express server.
 * No test routes, fixture users, API edits, page interception or injected JS.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

import { chromium, expect } from '@playwright/test'
import { preview } from 'vite'
import { parse } from 'yaml'

const root = join(import.meta.dirname, '..')
const read = (path) => readFileSync(path, 'utf8')
const { revision, providers } = JSON.parse(read(join(root, 'registry.json'))).flutterApp
assert.match(revision, /^[0-9a-f]{40}$/)
const receipt = process.env.FLUTTER_BROWSER_RECEIPT
const scratch = mkdtempSync(join(tmpdir(), 'mlcl-flutter-'))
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

function scaffold(type) {
  const project = join(scratch, 'flutter-' + type)
  const created = cli(
    scratch,
    'create',
    project,
    '--type',
    type,
    '--framework',
    'flutter',
    '--no-interactive',
  )
  assert.equal(created.type, type)
  assert.equal(created.framework, 'flutter')
  assert.deepEqual(created.injectSkipped, [])
  assert.equal(created.injectFailure, undefined)
  assert.equal(created.installSkipped, false)
  assert.equal(created.installFailure, undefined)
  assert.equal(created.checkReport, undefined)
  for (const kind of ['lint', 'typecheck', 'unit', 'build']) {
    assert.equal(created.verified?.[kind], 'passed', `Missing create verification for ${kind}`)
  }
  const app = join(project, 'app')
  const selections = {}
  for (const category of ['state', 'storage', 'theme']) {
    const current = () => {
      const library = read(join(app, 'lib/bonds.dart'))
      const binding = new RegExp(
        `^const (?:String )?${category}Provider\\s*=\\s*['"]([^'"]+)['"];`,
        'm',
      )
      return library.match(binding)?.[1]
    }
    const original = current()
    assert.ok(providers[category].includes(original), `Missing ${category} provider`)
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
    selections[category] = current()
  }
  const optional = Object.values(providers)
    .filter((choices) => choices.length === 1)
    .flat()
  assert.ok(optional.length >= 40)
  assert.equal(new Set(optional).size, optional.length)
  for (const name of [
    '@molecule/app-icons-molecule',
    '@molecule/app-country-flags-country-flag-icons',
    '@molecule/app-command-palette-cmdk',
    '@molecule/app-audio',
    '@molecule/app-audio-recording',
    '@molecule/app-video',
    '@molecule/app-battery',
    '@molecule/app-network',
    '@molecule/app-share',
    '@molecule/app-haptics',
    '@molecule/app-badge',
    '@molecule/app-brightness',
    '@molecule/app-biometrics',
    '@molecule/app-motion',
    '@molecule/app-calendar',
    '@molecule/app-charts',
    '@molecule/app-maps',
  ]) {
    assert.ok(optional.includes(name), `Missing Flutter injection for ${name}`)
  }
  for (const [category, name] of Object.entries({
    dataTable: '@molecule/app-data-table',
    dragDrop: '@molecule/app-drag-drop',
    kanban: '@molecule/app-kanban',
    treeView: '@molecule/app-tree-view',
    virtualScroll: '@molecule/app-virtual-scroll',
    gallery: '@molecule/app-gallery',
    markdown: '@molecule/app-markdown',
    richText: '@molecule/app-rich-text',
    codeEditor: '@molecule/app-code-editor',
    filePicker: '@molecule/app-file-picker',
  })) {
    assert.deepEqual(providers[category], [name], `Expected ${name} for Flutter ${category}`)
  }
  cli(project, 'add', ...optional, '--inject')
  const declaration = read(join(app, 'lib/bonds.dart')).match(
    /const optionalProviders = <String>\{([^}]*)\};/,
  )
  assert.ok(declaration)
  selections.optional = Array.from(declaration[1].matchAll(/'([^']+)'/g), (match) => match[1])
  assert.deepEqual([...selections.optional].sort(), [...optional].sort())
  const check = cli(project, 'check')
  assert.equal(check.ok, true, JSON.stringify(check.results))
  const passed = check.results.filter((step) => step.status === 'passed').map((step) => step.name)
  for (const kind of ['lint', 'typecheck', 'unit', 'build']) {
    assert.ok(passed.includes(`${kind} (app)`), `Missing ${kind} (app) in ${passed}`)
  }
  const { packages } = parse(read(join(app, 'pubspec.lock')))
  for (const name of [
    'molecule_core',
    'molecule_auth',
    'molecule_ui',
    'molecule_providers',
    'molecule_http',
    'molecule_features',
    'molecule_device',
  ]) {
    assert.equal(packages[name].source, 'git', name)
    const source = packages[name].description
    assert.equal(source.url, 'https://github.com/molecule-dev/molecule.git')
    assert.equal(source.path, `flutter/packages/${name}`)
    assert.equal(source.ref, revision, name)
    assert.equal(source['resolved-ref'], revision, name)
  }
  const main = readFileSync(join(app, 'build/web/main.dart.js'))
  return { type, selections, passed, mainSha256: createHash('sha256').update(main).digest('hex') }
}

async function journey(browser, origin) {
  const page = await browser.newPage({
    baseURL: origin,
    locale: 'en-US',
    viewport: { width: 1280, height: 1024 },
  })
  page.setDefaultTimeout(45000)
  const errors = { console: [], page: [], server: [] }
  const steps = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.console.push(message.text())
  })
  page.on('pageerror', (error) => errors.page.push(error.message))
  page.on('response', (response) => {
    if (response.status() >= 500)
      errors.server.push([new URL(response.url()).pathname, response.status()])
  })
  const field = (name) => page.getByLabel(name, { exact: true })
  const button = (name) => page.getByRole('button', { name, exact: true })
  async function expectConfirmation(message) {
    // Flutter may expose the live region as text or as a semantics label.
    const confirmation = page
      .getByText(message, { exact: true })
      .or(page.getByLabel(message, { exact: true }))
      .filter({ visible: true })
      .first()
    await expect(confirmation).toBeVisible({ timeout: 15000 })
  }
  // Autofill groups switch Flutter's active text editor when focus changes.
  // Send native text input only after the labelled editor has taken focus.
  async function settleEditor(input) {
    await expect(input).toBeFocused()
    // Flutter synchronizes its semantics input with the Dart controller at
    // frame boundaries. Wait for that round trip before typing or submitting.
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          globalThis.requestAnimationFrame(() =>
            globalThis.requestAnimationFrame(() => resolve(true)),
          ),
        ),
    )
    await expect(input).toBeFocused()
  }
  async function fill(name, value) {
    const input = field(name)
    await input.click()
    await settleEditor(input)
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.insertText(value)
    await settleEditor(input)
    // Keep credentials out of assertion failures while checking the active editor.
    await expect
      .poll(async () => (await input.inputValue()) === value, {
        message: `Flutter did not retain the entered ${name} field`,
      })
      .toBe(true)
  }
  // The CanvasKit accessibility tree and the rendered frame can move
  // independently as an autofill editor loses focus. Submit through the
  // focused editor, and check that the corresponding control is usable.
  async function submit(label, editor) {
    await expect(button(label)).toBeVisible()
    await expect(button(label)).toBeEnabled()
    await expect(field(editor)).toBeFocused()
    await field(editor).press('Enter')
  }
  const email = `flutter-${randomUUID()}@example.test`
  const password = `Aa1!${randomUUID()}`
  const changed = `Bb2!${randomUUID()}`
  const updatedName = 'Updated Flutter Profile'
  const cookies = async () =>
    (await page.context().cookies(origin)).filter((cookie) => cookie.name === 'token')
  async function action(step, method, path, status, perform) {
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
    steps.push({ step, method, path, status })
    return response
  }
  async function restore(step) {
    const response = await action(step, 'GET', '/api/users/me', 200, () => page.reload())
    const headers = await response.request().allHeaders()
    assert.ok(!headers.authorization, 'Restoration must not use a stored bearer token')
    assert.ok(/(?:^|;\s*)token=/.test(headers.cookie ?? ''), 'Missing request session cookie')
    // Chromium can evict response bodies during CanvasKit startup. Independently
    // verify the account returned by the same browser context's cookie jar.
    await expect(button('Sign out')).toBeVisible({ timeout: 15000 })
    const account = await page.request.get('/api/users/me')
    assert.equal(account.status(), 200)
    const body = await account.json()
    assert.ok(!('accessToken' in body), 'Cookie restoration must not expose the JWT')
    const user = body.user ?? body.props
    assert.equal(user.email, email)
    return user
  }
  try {
    await page.goto('/#/signup')
    await fill('Username', 'flutter' + Date.now())
    await fill('Email', email)
    await fill('Password', password)
    await action('Sign up', 'POST', '/api/users', 201, () => submit('Create account', 'Password'))
    await page.waitForURL('/#/settings')
    assert.ok((await cookies()).some((cookie) => cookie.httpOnly))
    const { id } = await restore('Reload using HTTP-only session')
    assert.ok(id)
    await fill('Name', updatedName)
    await action('Update profile', 'PATCH', `/api/users/${id}`, 200, () =>
      submit('Save changes', 'Name'),
    )
    await expectConfirmation('Profile saved.')
    assert.equal((await restore('Reload saved profile')).name, updatedName)
    await field('Name').click()
    await expect(field('Name')).toHaveValue(updatedName, { timeout: 15000 })
    await fill('Current Password', password)
    await fill('New Password', changed)
    await action('Change password', 'PATCH', `/api/users/${id}/password`, 200, () =>
      submit('Change password', 'New Password'),
    )
    await expectConfirmation('Password updated.')
    await action('Sign out', 'POST', '/api/users/logout', 200, () => button('Sign out').click())
    await page.waitForURL('/#/login')
    assert.equal((await cookies()).length, 0)
    await page.goto('about:blank')
    await page.goto('/#/settings')
    await page.waitForURL('/#/login')
    await expect(button('Log in')).toBeVisible({ timeout: 15000 })
    await expect(field('Name')).toHaveCount(0)
    steps.push({ step: 'Redirect private settings to login after sign-out' })
    await fill('Email', email)
    await fill('Password', changed)
    await action('Log in with the changed password', 'POST', '/api/users/log-in', 200, () =>
      submit('Log in', 'Password'),
    )
    await page.waitForURL('/#/settings')
    await field('Name').click()
    await expect(field('Name')).toHaveValue(updatedName, { timeout: 15000 })
    await page.close()
    assert.deepEqual(errors, { console: [], page: [], server: [] })
    return { steps, errors }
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
    build: { outDir: 'build/web' },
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

function currentRevision() {
  return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
}

try {
  const mlclRevision = currentRevision()
  const scaffolds = [scaffold('app'), scaffold('full-stack')]
  const evidence = await verifyLive(join(scratch, 'flutter-full-stack'))
  assert.equal(currentRevision(), mlclRevision, 'mlcl HEAD changed during Flutter verification')
  const report = {
    mlclRevision,
    moleculeRevision: revision,
    scaffolds,
    ...evidence,
  }
  const json = JSON.stringify(report, null, 2) + '\n'
  if (receipt) writeFileSync(receipt, json)
  process.stdout.write(json)
} finally {
  rmSync(scratch, { force: true, recursive: true })
}
