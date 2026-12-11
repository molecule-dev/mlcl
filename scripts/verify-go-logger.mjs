#!/usr/bin/env node
/** Verify generated application log levels, provider swaps and safe request logging. */
import { randomBytes } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-logger'
const modes = ['console', 'pino', 'winston', 'axiom']
const fixture = 'logger_provider_test.go'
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

function provider(mode) {
  return `${core}-${mode}`
}

async function create(root, project, env, packages = []) {
  const selection = packages.length ? ['--packages', ...packages] : []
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
      ...selection,
    ],
    root,
    env,
  )
  passed(result, 'Create the Go logger fixture app')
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
        modes.every((item) => packages.includes(provider(item)) === (mode === item)),
      'Go logging must retain the interface and exactly one provider.',
    )
  }
  verify(source.toString('utf8').includes(`/bonds/logger/${mode}"`), 'Go logger wiring is missing.')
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
    GO_MLCL_LOGGER_MODE: mode,
  })
  const report = JSON.parse(passed(result, `Generated ${mode} logger check`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `Generated ${mode} ${step} did not pass (${results?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
}

async function verifyRejectedChanges(project, env, owned, original) {
  const pino = provider('pino')
  const stale = await runCLI(
    ['swap', pino, '--replace', provider('winston'), '--no-interactive'],
    project,
    env,
  )
  verify(stale.failed && !stale.timedOut, 'The logger swap replaced a stale selection.')
  const duplicate = await runCLI(['add', pino, '--inject', '--no-install'], project, env)
  verify(duplicate.failed && !duplicate.timedOut, 'The app accepted two logger providers.')
  await unchanged(project, ownedFiles, owned)
  await unchanged(project, managedFiles, original)

  const main = join(project, 'main.go')
  await appendFile(main, '\nvar _ = goLoggerFixtureUndefinedSymbol\n')
  const invalid = await snapshot(project, ownedFiles)
  const build = await runCLI(
    ['swap', pino, '--replace', provider('console'), '--no-interactive'],
    project,
    env,
  )
  verify(
    build.failed &&
      !build.timedOut &&
      /undefined: goLoggerFixtureUndefinedSymbol/.test(`${build.stdout}\n${build.stderr}`),
    'The logger swap did not reject invalid owner code during compilation.',
  )
  await unchanged(project, ownedFiles, invalid)
  await unchanged(project, managedFiles, original)
  await writeFile(main, owned[0])
}

async function verifyLogger() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the public Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-logger-'))
  const project = join(root, 'go-logger-api')
  const env = {
    DATABASE_PATH: join(project, 'go-logger.sqlite'),
    DATABASE_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    LOG_LEVEL: '',
    AXIOM_TOKEN: '',
    AXIOM_DATASET: '',
    AXIOM_ORG_ID: '',
    AXIOM_EDGE_URL: '',
  }
  try {
    const injectable = join(root, 'go-logger-injection')
    await create(root, injectable, env)
    passed(
      await runCLI(['add', core, '--inject', '--no-install'], injectable, env),
      'Inject Go logging',
    )
    await selected(injectable, env, 'console', goApi)

    const structured = join(root, 'go-logger-structured')
    await create(root, structured, env, [provider('winston')])
    await selected(structured, env, 'winston', goApi)
    const example = await readFile(join(structured, '.env.example'), 'utf8')
    verify(
      example
        .split('\n')
        .filter((line) => line.startsWith('LOG_LEVEL='))
        .join('') === 'LOG_LEVEL=',
      'The logger example must have one blank optional log level setting.',
    )

    const axiomCombined = join(root, 'go-logger-axiom-combined')
    await create(root, axiomCombined, env, [provider('axiom'), '@molecule/api-analytics-axiom'])
    await selected(axiomCombined, env, 'axiom', goApi)
    const axiomExample = (await readFile(join(axiomCombined, '.env.example'), 'utf8')).split('\n')
    for (const key of ['AXIOM_TOKEN', 'AXIOM_DATASET', 'AXIOM_ORG_ID', 'AXIOM_EDGE_URL']) {
      verify(
        axiomExample.filter((line) => line.startsWith(`${key}=`)).join('\n') === `${key}=`,
        'Combined Axiom logging and analytics must have one blank setting per key.',
      )
    }
    passed(
      await run('go', ['mod', 'tidy'], axiomCombined, env),
      'Resolve the combined Axiom modules',
    )
    passed(await run('go', ['test', './...'], axiomCombined, env), 'Compile combined Axiom wiring')

    await create(root, project, env, [core])
    await selected(project, env, 'console', goApi)
    await appendFile(join(project, 'main.go'), '\n// Application-owned code.\n')
    const probe = await readFile(new URL('./verify-go-logger.go.tpl', import.meta.url))
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], project, env), 'Resolve the logger fixture modules')
    passed(
      await run('go', ['test', '-run', '^$', './...'], project, env),
      'Compile the logger fixture',
    )
    const owned = await snapshot(project, ownedFiles)
    const original = await snapshot(project, managedFiles)
    await check(project, env, 'console')
    await verifyRejectedChanges(project, env, owned, original)

    for (const [previous, next] of [
      ['console', 'pino'],
      ['pino', 'winston'],
      ['winston', 'axiom'],
      ['axiom', 'console'],
    ]) {
      const result = await runCLI(
        ['swap', provider(next), '--replace', provider(previous), '--no-interactive'],
        project,
        env,
      )
      passed(result, `Swap the Go logger to ${next}`)
      await selected(project, env, next, goApi)
      await unchanged(project, ownedFiles, owned)
      await check(project, env, next)
    }
    await unchanged(project, managedFiles, original)
    console.log(
      'Go SQLite passed console, Pino, Winston and Axiom swaps, scoped levels, and request-log redaction.',
    )
    console.log(
      'Go Axiom logger passed synthetic local ingestion, origin refusal and shutdown drain.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyLogger()
} catch (error) {
  // Do not print raw logs or subprocess output.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go logger verifier failed.',
  )
  process.exitCode = 1
}
