#!/usr/bin/env node
/** Verify payload-free Go channel capture alongside webhook capture and logging. */
import { randomBytes } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-channel'
const capture = '@molecule/api-channel-capture'
const webhook = '@molecule/api-webhook-capture'
const logger = '@molecule/api-logger-console'
const fixture = 'channel_capture_test.go'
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
      webhook,
      logger,
    ],
    root,
    env,
  )
  passed(result, 'Create the Go channel fixture app')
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
        packages.includes(webhook) &&
        packages.includes(logger) &&
        packages.includes(capture) === (mode === 'capture'),
      'The Go scaffold did not preserve both adjacent providers and the explicit channel selection.',
    )
  }
  const wiring = source.toString('utf8')
  verify(
    wiring.includes('config.Channel = channelcapture.New') === (mode === 'capture') &&
      wiring.includes('config.Webhooks = webhookcapture.New') &&
      wiring.includes('config.Logger = logGate') &&
      (wiring.match(/\/bonds\/activity\/console"/g)?.length ?? 0) === 1,
    'The two capture providers did not share one activity console import.',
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
    GO_MLCL_CHANNEL_MODE: mode,
  })
  const report = JSON.parse(passed(result, `Generated channel ${mode} check`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `Generated channel ${mode} ${step} did not pass (${results?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
}

async function verifyRejectedInjection(project, env, owned, original) {
  const main = join(project, 'main.go')
  await appendFile(main, '\nvar _ = goChannelFixtureUndefinedSymbol\n')
  const invalid = await snapshot(project, ownedFiles)
  const build = await runCLI(['add', capture, '--inject'], project, env)
  verify(
    build.failed &&
      !build.timedOut &&
      /undefined: goChannelFixtureUndefinedSymbol/.test(`${build.stdout}\n${build.stderr}`),
    'Channel injection did not reject invalid owner code during compilation.',
  )
  await unchanged(project, ownedFiles, invalid)
  await unchanged(project, managedFiles, original)
  await writeFile(main, owned[0])
}

async function verifyChannel() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the public Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-channel-'))
  const project = join(root, 'go-channel-api')
  const env = {
    DATABASE_PATH: join(project, 'go-channel.sqlite'),
    DATABASE_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    LOG_LEVEL: 'info',
  }
  try {
    const selectedAtCreation = join(root, 'go-channel-create')
    await create(root, selectedAtCreation, env, capture)
    await selected(selectedAtCreation, env, 'capture', goApi)

    await create(root, project, env, core)
    await selected(project, env, 'core', goApi)
    await appendFile(join(project, 'main.go'), '\n// Application-owned code.\n')
    const probe = await readFile(new URL('./verify-go-channel.go.tpl', import.meta.url))
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], project, env), 'Resolve the channel fixture modules')
    passed(
      await run('go', ['test', '-run', '^$', './...'], project, env),
      'Compile the channel fixture',
    )
    const owned = await snapshot(project, ownedFiles)
    const original = await snapshot(project, managedFiles)
    await check(project, env, 'core')
    await verifyRejectedInjection(project, env, owned, original)

    passed(
      await runCLI(['add', capture, '--inject'], project, env),
      'Inject local Go channel capture',
    )
    await selected(project, env, 'capture', goApi)
    await unchanged(project, ownedFiles, owned)
    await check(project, env, 'capture')
    const managed = await snapshot(project, managedFiles)
    passed(
      await runCLI(['add', capture, '--inject', '--no-install'], project, env),
      'Reapply channel capture',
    )
    const swap = await runCLI(['swap', capture, '--no-interactive'], project, env)
    verify(swap.failed && !swap.timedOut, 'Channel capture accepted an unsupported provider swap.')
    await unchanged(project, ownedFiles, owned)
    await unchanged(project, managedFiles, managed)
    console.log(
      'Go SQLite passed channel and webhook capture with app logging, zero outbound calls, and payload-free logs.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyChannel()
} catch (error) {
  // Do not print raw logs or subprocess output.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go channel verifier failed.',
  )
  process.exitCode = 1
}
