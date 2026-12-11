#!/usr/bin/env node
/** Verify Go webhook capture, HTTP delivery, and the bounded queue in isolated fixtures. */
import { randomBytes } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-webhook'
const capture = '@molecule/api-webhook-capture'
const httpDelivery = '@molecule/api-webhook-http'
const queueDelivery = '@molecule/api-webhook-queue'
const fixture = 'webhook_capture_test.go'
const steps = ['typecheck', 'lint', 'build', 'unit']
const ownedFiles = ['main.go', fixture, '.env', '.env.example']
const managedFiles = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function run(command, args, cwd, env) {
  return execa(command, args, {
    cwd,
    env: { ...env, GOWORK: 'off', MOLECULE_TELEMETRY: '0' },
    reject: false,
    timeout: 300_000,
  })
}

function runCLI(args, cwd, env) {
  return run(process.execPath, [cli, ...args], cwd, env)
}

function passed(result, label) {
  verify(
    !result.failed,
    result.timedOut
      ? `${label} timed out.`
      : `${label} failed (${result.signal ?? `exit ${result.exitCode ?? 'unknown'}`}).`,
  )
  return result.stdout
}

async function create(root, project, env, feature) {
  const result = await runCLI(
    [
      'create',
      project,
      '--type',
      'api',
      '--backend',
      'go',
      '--skip-install',
      '--no-verify',
      '--packages',
      feature,
    ],
    root,
    env,
  )
  passed(result, 'Create the Go webhook fixture app')
}

async function snapshot(project, names) {
  return Promise.all(names.map((name) => readFile(join(project, name))))
}

async function unchanged(project, names, baseline) {
  const current = await snapshot(project, names)
  for (const [index, name] of names.entries()) {
    verify(current[index].equals(baseline[index]), `The operation changed ${name}.`)
  }
}

async function selected(project, env, mode, { module, version }) {
  const [state, source] = await snapshot(project, managedFiles.slice(0, 2))
  const { requested, injected } = JSON.parse(state.toString('utf8'))
  for (const packages of [requested, injected]) {
    verify(
      packages.includes(core) &&
        packages.includes(capture) === (mode === 'capture') &&
        packages.includes(httpDelivery) === (mode === 'http') &&
        packages.includes(queueDelivery) === (mode === 'queue'),
      'A Go webhook provider must be selected explicitly and retain its core.',
    )
  }
  const wiring = source.toString('utf8')
  verify(
    wiring.includes('config.Webhooks = webhookcapture.New') === (mode === 'capture'),
    'Go webhook capture wiring does not match its selection.',
  )
  verify(
    wiring.includes('config.Webhooks = webhookDelivery') ===
      (mode === 'http' || mode === 'queue') &&
      wiring.includes('webhookDelivery.Close()') === (mode === 'http'),
    'Go HTTP webhook wiring and shutdown must match its selection.',
  )
  verify(
    wiring.includes('webhookDelivery.Shutdown(shutdown)') === (mode === 'queue') &&
      wiring.includes('/bonds/webhook/queue"') === (mode === 'queue'),
    'Go webhook queue wiring and managed shutdown must match its selection.',
  )
  const result = await run('go', ['mod', 'edit', '-json'], project, env)
  const manifest = JSON.parse(passed(result, 'Read the generated Go module'))
  verify(
    !manifest.Replace?.length &&
      manifest.Require?.some(({ Path: path, Version: pin }) => path === module && pin === version),
    'The generated app must use its public runtime pin with no replacement.',
  )
}

async function check(project, env, mode) {
  const result = await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
    ...env,
    GO_MLCL_WEBHOOK_MODE: mode,
  })
  const report = JSON.parse(passed(result, `Generated webhook ${mode} check`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `Generated webhook ${mode} ${step} did not pass (${results?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
}

async function verifyRejectedInjection(project, env, owned, original) {
  const main = join(project, 'main.go')
  await appendFile(main, '\nvar _ = goWebhookFixtureUndefinedSymbol\n')
  const invalid = await snapshot(project, ownedFiles)
  const build = await runCLI(['add', queueDelivery, '--inject'], project, env)
  verify(
    build.failed &&
      !build.timedOut &&
      /undefined: goWebhookFixtureUndefinedSymbol/.test(`${build.stdout}\n${build.stderr}`),
    'Webhook injection did not reject invalid owner code during compilation.',
  )
  await unchanged(project, ownedFiles, invalid)
  await unchanged(project, managedFiles, original)
  await writeFile(main, owned[0])
}

async function verifyWebhook() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the public Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-webhook-'))
  const project = join(root, 'go-webhook-api')
  const env = {
    DATABASE_PATH: join(project, 'go-webhook.sqlite'),
    DATABASE_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    LOG_LEVEL: 'info',
  }
  try {
    const selectedAtCreation = join(root, 'go-webhook-create')
    await create(root, selectedAtCreation, env, capture)
    await selected(selectedAtCreation, env, 'capture', goApi)
    const httpAtCreation = join(root, 'go-webhook-http-create')
    await create(root, httpAtCreation, env, httpDelivery)
    await selected(httpAtCreation, env, 'http', goApi)
    const queueAtCreation = join(root, 'go-webhook-queue-create')
    await create(root, queueAtCreation, env, queueDelivery)
    await selected(queueAtCreation, env, 'queue', goApi)

    await create(root, project, env, core)
    await selected(project, env, 'core', goApi)
    await appendFile(join(project, 'main.go'), '\n// Application-owned code.\n')
    const probe = await readFile(new URL('./verify-go-webhook.go.tpl', import.meta.url))
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], project, env), 'Resolve the webhook fixture modules')
    passed(
      await run('go', ['test', '-run', '^$', './...'], project, env),
      'Compile the webhook fixture',
    )
    const owned = await snapshot(project, ownedFiles)
    const original = await snapshot(project, managedFiles)
    await check(project, env, 'core')
    await verifyRejectedInjection(project, env, owned, original)
    const unbondedSwap = await runCLI(['swap', queueDelivery, '--no-interactive'], project, env)
    verify(
      unbondedSwap.failed &&
        !unbondedSwap.timedOut &&
        /Select a Go webhook provider/.test(unbondedSwap.stderr),
      'A webhook swap did not require an active webhook provider.',
    )
    await unchanged(project, managedFiles, original)

    passed(
      await runCLI(['add', queueDelivery, '--inject'], project, env),
      'Inject the Go webhook queue',
    )
    await selected(project, env, 'queue', goApi)
    await unchanged(project, ownedFiles, owned)
    await check(project, env, 'queue')
    passed(
      await runCLI(['swap', capture, '--replace', queueDelivery, '--no-interactive'], project, env),
      'Swap the Go webhook queue for capture',
    )
    await selected(project, env, 'capture', goApi)
    await unchanged(project, ownedFiles, owned)
    await check(project, env, 'capture')
    const managed = await snapshot(project, managedFiles)
    passed(
      await runCLI(['add', capture, '--inject', '--no-install'], project, env),
      'Reapply webhook capture',
    )
    const conflicting = await runCLI(
      ['add', httpDelivery, '--inject', '--no-install'],
      project,
      env,
    )
    verify(
      conflicting.failed &&
        !conflicting.timedOut &&
        /Select one Go webhook provider/.test(conflicting.stderr),
      'Go webhook wiring accepted two delivery providers.',
    )
    await unchanged(project, ownedFiles, owned)
    await unchanged(project, managedFiles, managed)

    passed(
      await runCLI(['swap', httpDelivery, '--replace', capture, '--no-interactive'], project, env),
      'Swap capture for the Go HTTP webhook provider',
    )
    await selected(project, env, 'http', goApi)
    await unchanged(project, ownedFiles, owned)
    await check(project, env, 'http')
    passed(
      await runCLI(
        ['swap', queueDelivery, '--replace', httpDelivery, '--no-interactive'],
        project,
        env,
      ),
      'Swap the Go HTTP webhook provider back to the queue',
    )
    await selected(project, env, 'queue', goApi)
    await unchanged(project, ownedFiles, owned)

    console.log(
      'Go SQLite passed webhook capture, HTTP and queue swaps, loopback rejection, and bounded asynchronous shutdown.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyWebhook()
} catch (error) {
  // Do not print raw logs or subprocess output.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go webhook verifier failed.',
  )
  process.exitCode = 1
}
