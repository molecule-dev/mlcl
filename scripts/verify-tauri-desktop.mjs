#!/usr/bin/env node
/**
 * End-to-end verification for the Tauri v2 desktop target:
 * 1. Scaffolds a fresh `--type desktop` project via `mlcl create`.
 * 2. Runs frontend `mlcl check` (`typecheck`, `lint`, `build`, `unit`).
 * 3. Verifies `src-tauri` compiles cleanly (`cargo check`) and passes its Rust unit test.
 * 4. Boots the embedded `molecule-api-desktop-tauri` loopback server + built web frontend
 *    (`vite preview`) and drives a real Playwright Chromium E2E journey.
 * 5. Writes a structured JSON receipt (`MOLECULE_TAURI_DESKTOP_RECEIPT`).
 */

import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const headlessOnly = process.argv.includes('--headless-only')
const receiptPath = process.env.MOLECULE_TAURI_DESKTOP_RECEIPT

async function freeLoopbackPort() {
  return await new Promise((resolve, reject) => {
    const server = createServer()
    server.unref()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close((error) => (error ? reject(error) : resolve(port)))
    })
  })
}

async function waitForHealth(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs
  let lastError = 'no response'
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) return await response.json()
      lastError = `HTTP ${response.status}`
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
    }
    await delay(200)
  }
  throw new Error(`Timed out waiting for ${url} (${lastError}).`)
}

async function stopChild(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return
  child.kill('SIGTERM')
  const exited = await Promise.race([
    new Promise((resolve) => child.once('exit', () => resolve(true))),
    delay(5_000).then(() => false),
  ])
  if (!exited && child.exitCode === null) {
    child.kill('SIGKILL')
    await new Promise((resolve) => child.once('exit', () => resolve(true)))
  }
}

async function runCargo(cwd, args, label) {
  const result = await execa('cargo', args, {
    cwd,
    env: {
      ...process.env,
      CARGO_INCREMENTAL: process.env.CARGO_INCREMENTAL ?? '0',
      CARGO_PROFILE_DEV_DEBUG: process.env.CARGO_PROFILE_DEV_DEBUG ?? '0',
      CARGO_PROFILE_TEST_DEBUG: process.env.CARGO_PROFILE_TEST_DEBUG ?? '0',
    },
    reject: false,
    timeout: 15 * 60_000,
  })
  if (result.failed) {
    throw new Error(
      `${label} failed (exit ${result.exitCode ?? 'unknown'}):\n${result.stderr || result.stdout}`,
    )
  }
  return result
}

async function buildDesktopApiBinary(projectRoot) {
  const manifestPath = join(projectRoot, 'src-tauri', 'Cargo.toml')
  const result = await runCargo(
    projectRoot,
    [
      'build',
      '--manifest-path',
      manifestPath,
      '--no-default-features',
      '--locked',
      '--bin',
      'desktop-api',
      '--message-format=json',
    ],
    'cargo build desktop-api',
  )
  for (const line of result.stdout.split('\n')) {
    if (!line.startsWith('{')) continue
    try {
      const msg = JSON.parse(line)
      if (
        msg.reason === 'compiler-artifact' &&
        msg.target?.name === 'desktop-api' &&
        typeof msg.executable === 'string'
      ) {
        return msg.executable
      }
    } catch (_error) {
      // Ignore non-JSON diagnostic lines emitted alongside cargo's JSON stream.
    }
  }
  throw new Error('Could not locate compiled desktop-api executable from cargo JSON output.')
}

async function startDesktopApi(binaryPath, dataDir) {
  const child = spawn(binaryPath, [], {
    env: {
      ...process.env,
      MOLECULE_DESKTOP_PORT: '0',
      MOLECULE_DESKTOP_DATA_DIR: dataDir,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let stderr = ''
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString()
  })

  const url = await new Promise((resolve, reject) => {
    let stdout = ''
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for MOLECULE_DESKTOP_URL.\n${stderr}`))
    }, 30_000)
    child.once('exit', (code, signal) => {
      clearTimeout(timer)
      reject(
        new Error(
          `desktop-api exited early (code=${code}, signal=${signal}).\n${stdout}\n${stderr}`,
        ),
      )
    })
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString()
      const match = stdout.match(/MOLECULE_DESKTOP_URL=(http:\/\/127\.0\.0\.1:\d+)/)
      if (match?.[1]) {
        clearTimeout(timer)
        resolve(match[1])
      }
    })
  })

  const health = await waitForHealth(`${url}/health`)
  assert.equal(health.status, 'ok', 'Embedded desktop API health probe must return ok.')
  return { child, url }
}

function resolveWorkspaceBin(projectRoot, appDir, bin) {
  for (const candidate of [
    join(appDir, 'node_modules', '.bin', bin),
    join(projectRoot, 'node_modules', '.bin', bin),
  ]) {
    if (existsSync(candidate)) return candidate
  }
  throw new Error(`Could not find ${bin} binary in ${appDir} or ${projectRoot}.`)
}

async function startBuiltFrontend(projectRoot, appDir, desktopUrl) {
  const port = await freeLoopbackPort()
  const viteBin = resolveWorkspaceBin(projectRoot, appDir, 'vite')
  const desktopHost = new URL(desktopUrl).host
  const child = spawn(
    viteBin,
    ['preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    {
      cwd: appDir,
      env: {
        ...process.env,
        VITE_API_URL: desktopUrl,
        MOLECULE_LISTEN_ADDR: desktopHost,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )

  let output = ''
  child.stdout.on('data', (chunk) => {
    output += chunk.toString()
  })
  child.stderr.on('data', (chunk) => {
    output += chunk.toString()
  })

  const origin = `http://127.0.0.1:${port}`
  try {
    const proxiedHealth = await waitForHealth(`${origin}/health`)
    assert.equal(
      proxiedHealth.status,
      'ok',
      'Built frontend preview proxy must reach the embedded desktop API /health.',
    )
  } catch (error) {
    await stopChild(child)
    throw new Error(`${error instanceof Error ? error.message : String(error)}\n${output}`, {
      cause: error,
    })
  }
  return { child, origin }
}

async function runPlaywrightE2E(projectRoot, appDir, origin) {
  const pwBin = resolveWorkspaceBin(projectRoot, appDir, 'playwright')
  const result = await execa(pwBin, ['test', 'e2e/desktop-auth.spec.ts', '--reporter=json'], {
    cwd: appDir,
    env: {
      ...process.env,
      APP_BASE: origin,
      MOL_E2E_PROVIDER: 'playwright',
    },
    reject: false,
    timeout: 5 * 60_000,
  })
  if (result.failed) {
    throw new Error(
      `Playwright desktop Chromium E2E failed (exit ${result.exitCode ?? 'unknown'}):\n${result.stderr}\n${result.stdout}`,
    )
  }
  const report = JSON.parse(result.stdout)
  const expected = Number(report.stats?.expected ?? 0)
  const unexpected = Number(report.stats?.unexpected ?? 0)
  const flaky = Number(report.stats?.flaky ?? 0)
  assert.ok(expected >= 1, 'Expected at least 1 passing Playwright E2E test.')
  assert.equal(unexpected, 0, 'Expected 0 unexpected Playwright failures.')
  assert.equal(flaky, 0, 'Expected 0 flaky Playwright tests.')

  let chromiumVersion = 'unknown'
  const walkSuites = (suites) => {
    for (const suite of suites ?? []) {
      for (const spec of suite.specs ?? []) {
        for (const test of spec.tests ?? []) {
          for (const run of test.results ?? []) {
            for (const attachment of run.attachments ?? []) {
              if (attachment.name === 'chromium-version' && typeof attachment.body === 'string') {
                chromiumVersion = Buffer.from(attachment.body, 'base64').toString('utf8').trim()
              }
            }
          }
        }
      }
      walkSuites(suite.suites)
    }
  }
  walkSuites(report.suites)

  return {
    passed: expected,
    failed: unexpected,
    browserVersion: chromiumVersion,
    playwrightVersion: String(report.config?.version ?? 'unknown'),
  }
}

async function main() {
  const workRoot = await mkdtemp(join(tmpdir(), 'mlcl-tauri-desktop-verify-'))
  const projectDir = join(workRoot, 'desktop-e2e-app')
  const dataDir = join(workRoot, 'desktop-data')
  let apiProc
  let appProc

  try {
    console.log(`[verify-tauri-desktop] Scaffolding desktop app in ${projectDir}`)
    const created = await execa(
      process.execPath,
      [
        cli,
        'create',
        projectDir,
        '--type',
        'desktop',
        '--framework',
        'react',
        '--no-interactive',
        '--no-verify',
        '--json',
      ],
      { cwd: repoRoot, reject: false, timeout: 10 * 60_000 },
    )
    if (created.failed) {
      throw new Error(`mlcl create --type desktop failed:\n${created.stderr}\n${created.stdout}`)
    }
    const scaffolded = JSON.parse(created.stdout)
    assert.equal(scaffolded.type, 'desktop')
    assert.equal(scaffolded.desktop, 'tauri')
    assert.equal(scaffolded.backend, 'rust')
    assert.equal(scaffolded.framework, 'react')

    const appDir = join(projectDir, 'app')
    console.log('[verify-tauri-desktop] Running frontend mlcl check (typecheck, lint, build, unit)')
    const check = await execa(
      process.execPath,
      [cli, 'check', '--steps', 'typecheck,lint,build,unit', '--json'],
      { cwd: appDir, reject: false, timeout: 10 * 60_000 },
    )
    if (check.failed) {
      throw new Error(`Frontend mlcl check failed:\n${check.stderr}\n${check.stdout}`)
    }
    const checkJson = JSON.parse(check.stdout)
    assert.equal(checkJson.ok, true, 'Frontend mlcl check must report ok: true.')

    const tauriManifest = join(projectDir, 'src-tauri', 'Cargo.toml')
    const tauriCheckMode = headlessOnly ? 'headless-no-default-features' : 'full-tauri-shell'
    console.log(`[verify-tauri-desktop] Running cargo check (${tauriCheckMode})`)
    await runCargo(
      projectDir,
      [
        'check',
        '--manifest-path',
        tauriManifest,
        '--locked',
        ...(headlessOnly ? ['--no-default-features'] : []),
      ],
      `cargo check (${tauriCheckMode})`,
    )

    console.log('[verify-tauri-desktop] Running src-tauri unit test')
    await runCargo(
      projectDir,
      ['test', '--manifest-path', tauriManifest, '--no-default-features', '--locked'],
      'cargo test src-tauri',
    )

    console.log('[verify-tauri-desktop] Building embedded desktop-api binary')
    const desktopApiBin = await buildDesktopApiBinary(projectDir)

    console.log('[verify-tauri-desktop] Booting embedded loopback desktop API')
    const api = await startDesktopApi(desktopApiBin, dataDir)
    apiProc = api.child
    console.log(`[verify-tauri-desktop] Embedded desktop API healthy at ${api.url}`)

    console.log('[verify-tauri-desktop] Booting built web frontend (vite preview)')
    const frontend = await startBuiltFrontend(projectDir, appDir, api.url)
    appProc = frontend.child
    console.log(`[verify-tauri-desktop] Built frontend healthy at ${frontend.origin}`)

    console.log('[verify-tauri-desktop] Running real Playwright Chromium E2E journey')
    const e2e = await runPlaywrightE2E(projectDir, appDir, frontend.origin)

    const receipt = {
      schemaVersion: 1,
      mode: 'tauri-desktop-e2e',
      framework: 'react',
      desktop: 'tauri-v2',
      backend: 'rust-embedded-loopback',
      tauriCargoCheck: tauriCheckMode,
      frontendMlclCheck: 'passed',
      srcTauriUnitTest: 'passed',
      browser: 'chromium',
      browserVersion: e2e.browserVersion,
      playwrightVersion: e2e.playwrightVersion,
      passed: e2e.passed,
      failed: e2e.failed,
      verifiedAt: new Date().toISOString(),
    }

    if (receiptPath) {
      await mkdir(dirname(receiptPath), { recursive: true })
      await writeFile(receiptPath, JSON.stringify(receipt, null, 2) + '\n')
    }
    console.log('[verify-tauri-desktop] PASSED:', JSON.stringify(receipt))
  } finally {
    await stopChild(appProc)
    await stopChild(apiProc)
    await rm(workRoot, { recursive: true, force: true })
  }
}

await main()
