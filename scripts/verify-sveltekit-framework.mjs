#!/usr/bin/env node
/**
 * End-to-end verification for SvelteKit SSR (`@sveltejs/adapter-node`) scaffolds:
 * 1. Standalone app (`mlcl create --type app --framework sveltekit`):
 *    - `mlcl inject`, `mlcl add @molecule/app-state-zustand --inject`,
 *      `mlcl swap @molecule/app-state-jotai --no-interactive`,
 *      `mlcl check --steps typecheck,lint,build,unit --json`, and ClassMap CSS check.
 * 2. Full-stack app (`mlcl create --type full-stack --framework sveltekit` with SQLite + user
 *    resource + settings panel):
 *    - `mlcl inject`, `mlcl check --steps typecheck,lint,build,unit --json`, `db:setup`.
 *    - Boots the real Molecule API + built SvelteKit Node SSR server (`node build/index.js`).
 *    - Verifies real SSR HTML response on `/login` and same-origin `/health` reverse proxy.
 *    - Drives real Playwright Chromium through signed-out redirect, signup, same-origin HttpOnly
 *      cookie persistence across hard reload, profile settings update + reload, password change,
 *      sign-out, private route redirect, old-password rejection, and sign-in with the updated
 *      password, asserting zero console errors, zero hydration warnings, zero page errors, and
 *      zero 5xx responses.
 *    - Writes a JSON receipt to `MOLECULE_SVELTEKIT_BROWSER_RECEIPT` when set.
 */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import { chromium } from '@playwright/test'
import { execa } from 'execa'

import { checkScaffoldClasses } from './scaffold-classes.mjs'

const MLCL_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const CLI_BIN = join(MLCL_ROOT, 'bin', 'run.js')
const KEEP = process.argv.includes('--keep')

async function reservePort() {
  const server = createServer()
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  await new Promise((resolve) => server.close(resolve))
  if (!address || typeof address === 'string') {
    throw new Error('Could not reserve a free loopback TCP port.')
  }
  return address.port
}

async function runCli(args, cwd, extraEnv = {}) {
  return execa(process.execPath, [CLI_BIN, ...args], {
    cwd,
    env: { ...process.env, CI: '1', ...extraEnv },
    reject: true,
    all: true,
  })
}

async function waitForHttp(url, timeoutMs, getLogs) {
  const deadline = Date.now() + timeoutMs
  let lastError = 'no response'
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, {
        redirect: 'manual',
        signal: AbortSignal.timeout(3_000),
      })
      if (response.status >= 200 && response.status < 400) return response
      lastError = `HTTP ${response.status}`
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
    }
    await delay(250)
  }
  throw new Error(`Timed out waiting for ${url} (${lastError}).\nLogs:\n${getLogs()}`)
}

async function stopProcess(child) {
  if (!child) return
  if (child.exitCode !== null && child.exitCode !== undefined) return
  const signalGroup = (signal) => {
    if (child.pid && process.platform !== 'win32') {
      try {
        process.kill(-child.pid, signal)
        return
      } catch (_error) {
        // Fall back to signaling the direct child when it is not a process group leader.
      }
    }
    child.kill(signal)
  }
  signalGroup('SIGTERM')
  const exited = await Promise.race([
    child.then(
      () => true,
      () => true,
    ),
    delay(3_000).then(() => false),
  ])
  if (!exited && (child.exitCode === null || child.exitCode === undefined)) {
    signalGroup('SIGKILL')
    await child.catch((_error) => {
      // Expected when force-killing a background server during teardown.
    })
  }
}

async function verifyStandalone(scratchDir) {
  const appDir = join(scratchDir, 'standalone-sveltekit')
  console.log('1/2 Scaffolding standalone SvelteKit SSR project...')
  await runCli(
    [
      'create',
      appDir,
      '--type',
      'app',
      '--framework',
      'sveltekit',
      '--no-interactive',
      '--skip-install',
    ],
    scratchDir,
  )

  await execa('npm', ['install', '--no-audit', '--no-fund'], { cwd: appDir, reject: true })
  await runCli(['inject', '--force'], appDir)

  console.log('    Testing mlcl add --inject and mlcl swap...')
  await runCli(['add', '@molecule/app-state-zustand', '--inject'], appDir)
  assert.ok(
    existsSync(join(appDir, 'src', 'lib', 'bonds', 'app-state-zustand.ts')),
    'mlcl add --inject should create src/lib/bonds/app-state-zustand.ts',
  )

  await runCli(['swap', '@molecule/app-state-jotai', '--no-interactive'], appDir)
  const manifestAfterSwap = JSON.parse(await readFile(join(appDir, 'package.json'), 'utf8'))
  assert.ok(
    manifestAfterSwap.dependencies['@molecule/app-state-jotai'],
    'mlcl swap should install @molecule/app-state-jotai',
  )
  assert.ok(
    !manifestAfterSwap.dependencies['@molecule/app-state-zustand'],
    'mlcl swap should remove @molecule/app-state-zustand',
  )
  assert.ok(
    existsSync(join(appDir, 'src', 'lib', 'bonds', 'app-state-jotai.ts')),
    'mlcl swap should create src/lib/bonds/app-state-jotai.ts',
  )

  console.log('    Running mlcl check (typecheck, lint, build, unit)...')
  const checkResult = await runCli(
    ['check', '--steps', 'typecheck,lint,build,unit', '--json'],
    appDir,
  )
  const checkJson = JSON.parse(checkResult.stdout)
  assert.equal(checkJson.ok, true, `Standalone mlcl check failed: ${checkResult.stdout}`)

  assert.ok(
    existsSync(join(appDir, 'build', 'index.js')),
    'SvelteKit adapter-node build should write build/index.js',
  )

  const classes = await checkScaffoldClasses(appDir)
  assert.equal(classes.ok, true, `Standalone ClassMap CSS check failed:\n${classes.output}`)
  console.log(`    ✓ Standalone SvelteKit SSR passed (${classes.output})`)

  return {
    addInjected: '@molecule/app-state-zustand',
    swappedTo: '@molecule/app-state-jotai',
    checkOk: checkJson.ok,
    classes: classes.output,
  }
}

async function verifyFullStackAndBrowser(scratchDir) {
  const rootDir = join(scratchDir, 'fullstack-sveltekit')
  const apiDir = join(rootDir, 'api')
  const appDir = join(rootDir, 'app')
  const apiPort = await reservePort()
  const appPort = await reservePort()
  const apiOrigin = `http://127.0.0.1:${apiPort}`
  const appOrigin = `http://127.0.0.1:${appPort}`

  console.log('2/2 Scaffolding full-stack SvelteKit SSR + Molecule API project...')
  await runCli(
    [
      'create',
      rootDir,
      '--type',
      'full-stack',
      '--framework',
      'sveltekit',
      '--packages',
      '@molecule/api-database-sqlite,@molecule/api-resource-user,@molecule/app-settings-panel-svelte',
      '--no-interactive',
      '--skip-install',
    ],
    scratchDir,
  )

  await execa('npm', ['install', '--no-audit', '--no-fund'], { cwd: rootDir, reject: true })
  await runCli(['inject', '--force', '-p', 'api'], rootDir)
  await runCli(['inject', '--force', '-p', 'app'], rootDir)

  const envPath = join(apiDir, '.env')
  const existingEnv = existsSync(envPath) ? await readFile(envPath, 'utf8') : ''
  const envOverrides = [
    `PORT=${apiPort}`,
    'HOST=127.0.0.1',
    `CORS_ORIGIN=${appOrigin}`,
    `APP_URL=${appOrigin}`,
    `SQLITE_PATH=${join(apiDir, 'data', 'e2e.sqlite')}`,
  ]
  const mergedEnv = [
    ...existingEnv
      .split('\n')
      .filter((line) => !/^(PORT|HOST|CORS_ORIGIN|APP_URL|SQLITE_PATH)=/.test(line)),
    ...envOverrides,
  ]
    .filter((line) => line.length > 0)
    .join('\n')
  await mkdir(join(apiDir, 'data'), { recursive: true })
  await writeFile(envPath, `${mergedEnv}\n`, 'utf8')

  console.log('    Running full-stack mlcl check (typecheck, lint, build, unit)...')
  const checkResult = await runCli(
    ['check', '--steps', 'typecheck,lint,build,unit', '--json'],
    rootDir,
    { API_PORT: String(apiPort), API_ORIGIN: apiOrigin },
  )
  const checkJson = JSON.parse(checkResult.stdout)
  assert.equal(checkJson.ok, true, `Full-stack mlcl check failed: ${checkResult.stdout}`)

  const classes = await checkScaffoldClasses(appDir)
  assert.equal(classes.ok, true, `Full-stack ClassMap CSS check failed:\n${classes.output}`)

  await execa('npm', ['run', 'db:setup', '--workspace=api'], { cwd: rootDir, reject: true })

  const apiLogs = []
  const appLogs = []
  let apiProc
  let appProc
  let browser

  try {
    console.log(
      `    Booting real Molecule API (${apiOrigin}) and SvelteKit Node SSR (${appOrigin})...`,
    )
    apiProc = execa(process.execPath, ['--env-file-if-exists=.env', 'dist/server.js'], {
      cwd: apiDir,
      detached: process.platform !== 'win32',
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(apiPort),
        HOST: '127.0.0.1',
        CORS_ORIGIN: appOrigin,
        APP_URL: appOrigin,
      },
      reject: false,
      all: true,
    })
    apiProc.all?.on('data', (chunk) => apiLogs.push(String(chunk)))
    await waitForHttp(`${apiOrigin}/health`, 30_000, () => apiLogs.join(''))

    appProc = execa(process.execPath, ['build/index.js'], {
      cwd: appDir,
      detached: process.platform !== 'win32',
      env: {
        ...process.env,
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: String(appPort),
        ORIGIN: appOrigin,
        API_PORT: String(apiPort),
        API_ORIGIN: apiOrigin,
      },
      reject: false,
      all: true,
    })
    appProc.all?.on('data', (chunk) => appLogs.push(String(chunk)))
    const proxiedHealth = await waitForHttp(`${appOrigin}/health`, 30_000, () => appLogs.join(''))
    const healthBody = await proxiedHealth.json()
    assert.equal(
      healthBody.status,
      'ok',
      'SvelteKit /health proxy in hooks.server.ts must reach Molecule API',
    )

    // Verify SvelteKit actually server-renders page HTML (not an empty SPA shell).
    const ssrLoginResponse = await fetch(`${appOrigin}/login`, {
      signal: AbortSignal.timeout(5_000),
    })
    assert.equal(ssrLoginResponse.status, 200, 'SSR GET /login must return HTTP 200')
    const ssrLoginHtml = await ssrLoginResponse.text()
    assert.ok(
      ssrLoginHtml.includes('id="login-email"'),
      'SSR GET /login must include server-rendered login form markup',
    )

    console.log('    Running live Playwright Chromium E2E...')
    browser = await chromium.launch({ headless: true })
    const context = await browser.newContext()
    const page = await context.newPage()

    const consoleErrors = []
    const hydrationWarnings = []
    const pageErrors = []
    const serverErrors = []
    const clientHttpErrors = []
    let expectingAuthRejection = false

    page.on('console', (msg) => {
      const text = msg.text()
      if (msg.type() === 'error') {
        if (expectingAuthRejection && /\b40[13]\b/.test(text)) return
        consoleErrors.push(text)
      }
      if (/hydrat|did not match/i.test(text)) hydrationWarnings.push(text)
    })
    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('response', (response) => {
      if (response.status() >= 500) {
        serverErrors.push(`${response.status()} ${response.request().method()} ${response.url()}`)
      } else if (response.status() >= 400 && !expectingAuthRejection) {
        clientHttpErrors.push(
          `${response.status()} ${response.request().method()} ${response.url()}`,
        )
      }
    })

    const email = `sveltekit-${randomUUID().slice(0, 8)}@example.com`
    const initialPassword = 'InitialPassword!2026'
    const updatedPassword = 'UpdatedPassword!2026'

    // 1. Signed-out visit to private / redirects to /login.
    await page.goto(`${appOrigin}/`, { waitUntil: 'networkidle' })
    await page.waitForURL((url) => url.pathname === '/login', { timeout: 15_000 })
    await page.locator('#login-email').waitFor({ state: 'visible', timeout: 10_000 })

    // 2. Navigate to /signup and register a new user.
    await page.locator('a[href="/signup"]').first().click()
    await page.waitForURL((url) => url.pathname === '/signup', { timeout: 15_000 })
    await page.fill('#signup-email', email)
    await page.fill('#signup-password', initialPassword)
    await page.fill('#signup-name', 'Ada Lovelace')
    await page.locator('button[type="submit"]').click()
    await page.waitForURL((url) => url.pathname === '/', { timeout: 15_000 })
    await page.locator('h1').filter({ hasText: 'Ada Lovelace' }).waitFor({ timeout: 10_000 })

    // 3. Verify same-origin HttpOnly cookie exists and survives a hard reload.
    const cookies = await context.cookies(appOrigin)
    const httpOnlyCookies = cookies.filter((cookie) => cookie.httpOnly)
    assert.ok(
      httpOnlyCookies.length > 0,
      `Expected same-origin HttpOnly session cookie on ${appOrigin}, got: ${JSON.stringify(cookies.map((c) => ({ name: c.name, httpOnly: c.httpOnly })))}`,
    )
    await page.reload({ waitUntil: 'networkidle' })
    await page.locator('h1').filter({ hasText: 'Ada Lovelace' }).waitFor({ timeout: 10_000 })
    assert.equal(new URL(page.url()).pathname, '/', 'Hard reload on / must stay authenticated')

    // 4. Open UserMenu drawer -> /settings, update profile, save, and verify across hard reload.
    await page.locator('button[data-mol-id="user-menu"]').click()
    await page.locator('[data-mol-id="settings-page-link"]').click()
    await page.waitForURL((url) => url.pathname === '/settings', { timeout: 15_000 })
    const nameInput = page.locator('[data-mol-id="settings-name"]')
    const bioInput = page.locator('[data-mol-id="settings-bio"]')
    await nameInput.waitFor({ state: 'visible', timeout: 10_000 })
    assert.equal(await nameInput.inputValue(), 'Ada Lovelace')

    await nameInput.fill('Grace Hopper')
    await bioInput.fill('SvelteKit adapter-node SSR verified')
    const saveResponsePromise = page.waitForResponse(
      (res) =>
        res.url().includes('/api/users/') && ['PATCH', 'PUT'].includes(res.request().method()),
      { timeout: 15_000 },
    )
    await page.locator('[data-mol-id="settings-save"]').click()
    const saveResponse = await saveResponsePromise
    assert.ok(
      saveResponse.status() >= 200 && saveResponse.status() < 300,
      `Profile save failed with HTTP ${saveResponse.status()}`,
    )

    await page.reload({ waitUntil: 'networkidle' })
    await nameInput.waitFor({ state: 'visible', timeout: 10_000 })
    const reloadDeadline = Date.now() + 10_000
    while (Date.now() < reloadDeadline && (await nameInput.inputValue()) !== 'Grace Hopper') {
      await delay(100)
    }
    assert.equal(await nameInput.inputValue(), 'Grace Hopper')
    assert.equal(await bioInput.inputValue(), 'SvelteKit adapter-node SSR verified')

    // 5. Open UserMenu drawer -> Change password modal -> update password.
    await page.locator('button[data-mol-id="user-menu"]').click()
    await page.getByRole('button', { name: /change password/i }).click()
    await page.locator('#current-pw').waitFor({ state: 'visible', timeout: 10_000 })
    await page.fill('#current-pw', initialPassword)
    await page.fill('#new-pw', updatedPassword)
    const passwordChangePromise = page.waitForResponse(
      (res) =>
        res.url().includes('/api/users/') &&
        res.url().includes('password') &&
        ['POST', 'PUT', 'PATCH'].includes(res.request().method()),
      { timeout: 15_000 },
    )
    await page
      .locator('#new-pw')
      .locator('xpath=ancestor::form')
      .locator('button[type="submit"]')
      .click()
    const passwordChangeResponse = await passwordChangePromise
    assert.ok(
      passwordChangeResponse.status() >= 200 && passwordChangeResponse.status() < 300,
      `Password change failed with HTTP ${passwordChangeResponse.status()}`,
    )
    await page.locator('#current-pw').waitFor({ state: 'hidden', timeout: 10_000 })

    // 6. Sign out and verify private route redirect on /settings.
    await page.locator('[data-mol-id="user-menu-logout"]').click()
    await page.waitForURL((url) => url.pathname === '/login', { timeout: 15_000 })

    await page.goto(`${appOrigin}/settings`, { waitUntil: 'networkidle' })
    await page.waitForURL((url) => url.pathname === '/login', { timeout: 15_000 })

    // 7. Old password is rejected; new password signs back in and restores the updated profile.
    await page.fill('#login-email', email)
    await page.fill('#login-password', initialPassword)
    expectingAuthRejection = true
    try {
      const rejectResponsePromise = page.waitForResponse(
        (res) =>
          res.url().includes('/api/users/') &&
          res.request().method() === 'POST' &&
          res.status() >= 400,
        { timeout: 15_000 },
      )
      await page.locator('button[type="submit"]').click()
      const rejectResponse = await rejectResponsePromise
      assert.ok(
        rejectResponse.status() === 401 || rejectResponse.status() === 403,
        `Expected 401/403 on wrong password, got HTTP ${rejectResponse.status()}`,
      )
      await page.locator('[role="alert"]').waitFor({ state: 'visible', timeout: 10_000 })
      assert.equal(new URL(page.url()).pathname, '/login', 'Old password must be rejected')
      // Flush CDP console event queue before resetting the rejection flag.
      await page.evaluate(() => Promise.resolve())
    } finally {
      expectingAuthRejection = false
    }

    await page.fill('#login-password', updatedPassword)
    await page.locator('button[type="submit"]').click()
    await page.waitForURL((url) => url.pathname !== '/login', { timeout: 15_000 })

    await page.goto(`${appOrigin}/`, { waitUntil: 'networkidle' })
    await page.locator('h1').filter({ hasText: 'Grace Hopper' }).waitFor({ timeout: 10_000 })

    assert.deepEqual(
      clientHttpErrors,
      [],
      `Unexpected 4xx responses: ${clientHttpErrors.join('; ')}`,
    )
    assert.deepEqual(consoleErrors, [], `Unexpected console errors: ${consoleErrors.join('; ')}`)
    assert.deepEqual(
      hydrationWarnings,
      [],
      `Unexpected hydration warnings: ${hydrationWarnings.join('; ')}`,
    )
    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`)
    assert.deepEqual(serverErrors, [], `Unexpected 5xx responses: ${serverErrors.join('; ')}`)

    console.log('    ✓ Live Chromium E2E passed with 0 console/hydration/page/5xx errors')

    return {
      checkOk: checkJson.ok,
      classes: classes.output,
      apiOrigin,
      appOrigin,
      ssrLoginRendered: true,
      httpOnlyCookieNames: httpOnlyCookies.map((cookie) => cookie.name),
      flows: {
        signedOutRedirect: true,
        signup: true,
        httpOnlyCookieReload: true,
        profileSettingsUpdateReload: true,
        passwordChange: true,
        signOutAndPrivateRouteRedirect: true,
        signInWithUpdatedPassword: true,
      },
      consoleErrors,
      hydrationWarnings,
      pageErrors,
      serverErrors,
    }
  } finally {
    await browser?.close()
    await stopProcess(appProc)
    await stopProcess(apiProc)
  }
}

async function main() {
  const scratchParent = process.env.MLCL_SCAFFOLD_TMP || process.env.RUNNER_TEMP || tmpdir()
  await mkdir(scratchParent, { recursive: true })
  const scratchDir = await mkdtemp(join(scratchParent, 'mlcl-sveltekit-e2e-'))
  try {
    const standalone = await verifyStandalone(scratchDir)
    const fullStack = await verifyFullStackAndBrowser(scratchDir)
    const receipt = {
      ok: true,
      framework: 'sveltekit',
      verifiedAt: new Date().toISOString(),
      nodeVersion: process.version,
      standalone,
      fullStack,
    }
    const receiptPath = process.env.MOLECULE_SVELTEKIT_BROWSER_RECEIPT
    if (receiptPath) {
      await mkdir(dirname(receiptPath), { recursive: true })
      await writeFile(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, 'utf8')
      console.log(`Wrote SvelteKit browser E2E receipt to ${receiptPath}`)
    }
    console.log('✓ SvelteKit SSR standalone + full-stack Chromium E2E verification passed.')
  } finally {
    if (!KEEP) {
      await rm(scratchDir, { recursive: true, force: true })
    } else {
      console.log(`Kept scratch directory: ${scratchDir}`)
    }
  }
}

await main()
