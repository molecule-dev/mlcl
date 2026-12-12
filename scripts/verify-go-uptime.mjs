#!/usr/bin/env node
/** Verify generated Go uptime selection and swaps using a loopback hosted service. */
import { randomBytes } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-uptime'
const fetch = '@molecule/api-uptime-fetch'
const hosted = '@molecule/api-uptime-molecule'
const fixture = 'uptime_provider_test.go'
const steps = ['typecheck', 'lint', 'build', 'unit']
const owner = ['main.go', fixture, '.env', '.env.example']
const managed = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']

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
  passed(result, 'Create a Go uptime fixture app')
}

async function snapshot(project, files) {
  return Promise.all(files.map((file) => readFile(join(project, file))))
}

async function unchanged(project, files, baseline) {
  const current = await snapshot(project, files)
  for (const [index, file] of files.entries()) {
    verify(current[index].equals(baseline[index]), `The operation changed ${file}.`)
  }
}

async function selected(project, env, mode, { module, version }) {
  const [state, source] = await snapshot(project, managed.slice(0, 2))
  const { requested, injected } = JSON.parse(state.toString('utf8'))
  for (const packages of [requested, injected]) {
    verify(
      packages.includes(core) &&
        packages.includes(fetch) === (mode === 'fetch') &&
        packages.includes(hosted) === (mode === 'molecule'),
      'The Go uptime selection must retain its interface and exactly one provider.',
    )
  }
  verify(source.toString('utf8').includes(`/bonds/uptime/${mode}"`), 'Go uptime wiring is missing.')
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
    GO_MLCL_UPTIME_MODE: mode,
  })
  const report = JSON.parse(passed(result, `Generated uptime ${mode} check`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `Generated uptime ${mode} ${step} did not pass (${results?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
}

async function verifyRejectedChanges(project, env, owned, original) {
  const stale = await runCLI(
    ['swap', hosted, '--replace', hosted, '--no-interactive'],
    project,
    env,
  )
  verify(stale.failed && !stale.timedOut, 'The uptime swap replaced a stale provider selection.')
  const duplicate = await runCLI(['add', hosted, '--inject', '--no-install'], project, env)
  verify(duplicate.failed && !duplicate.timedOut, 'The app accepted two uptime providers.')
  await unchanged(project, owner, owned)
  await unchanged(project, managed, original)

  const main = join(project, 'main.go')
  await appendFile(main, '\nvar _ = goUptimeFixtureUndefinedSymbol\n')
  const invalid = await snapshot(project, owner)
  const failedBuild = await runCLI(
    ['swap', hosted, '--replace', fetch, '--no-interactive'],
    project,
    env,
  )
  verify(
    failedBuild.failed &&
      !failedBuild.timedOut &&
      /undefined: goUptimeFixtureUndefinedSymbol/.test(
        `${failedBuild.stdout}\n${failedBuild.stderr}`,
      ),
    'The uptime swap did not report a compiler rejection for invalid owner code.',
  )
  await unchanged(project, owner, invalid)
  await unchanged(project, managed, original)
  await writeFile(main, owned[0])
}

async function verifyUptime() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the public Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-uptime-'))
  const project = join(root, 'go-uptime-api')
  const env = {
    DATABASE_PATH: join(project, 'go-uptime.sqlite'),
    DATABASE_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    MOLECULE_API_KEY: `mk_${randomBytes(24).toString('hex')}`,
    MOLECULE_SERVICES_URL: 'http://127.0.0.1:1/api/v1/services',
  }
  try {
    const injectable = join(root, 'go-uptime-injection')
    await create(root, injectable, env)
    passed(
      await runCLI(['add', core, '--inject', '--no-install'], injectable, env),
      'Inject Go uptime',
    )
    await selected(injectable, env, 'fetch', goApi)

    const hostedScaffold = join(root, 'go-hosted-uptime')
    await create(root, hostedScaffold, env, [hosted])
    await selected(hostedScaffold, env, 'molecule', goApi)
    const example = await readFile(join(hostedScaffold, '.env.example'), 'utf8')
    verify(
      example
        .split('\n')
        .filter((line) => line.startsWith('MOLECULE_API_KEY='))
        .join('') === 'MOLECULE_API_KEY=' && !example.includes(env.MOLECULE_API_KEY),
      'The hosted example contains a credential or lacks its blank setting.',
    )

    await create(root, project, env, [core])
    await selected(project, env, 'fetch', goApi)
    await appendFile(join(project, 'main.go'), '\n// Application-owned code.\n')
    const test = await readFile(new URL('./verify-go-uptime.go.tpl', import.meta.url))
    await writeFile(join(project, fixture), test, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], project, env), 'Resolve the uptime fixture modules')
    passed(
      await run('go', ['test', '-run', '^$', './...'], project, env),
      'Compile the uptime fixture',
    )
    const owned = await snapshot(project, owner)
    const original = await snapshot(project, managed)
    await check(project, env, 'fetch')
    await verifyRejectedChanges(project, env, owned, original)

    for (const [next, previous, mode] of [
      [hosted, fetch, 'molecule'],
      [fetch, hosted, 'fetch'],
    ]) {
      const result = await runCLI(
        ['swap', next, '--replace', previous, '--no-interactive'],
        project,
        env,
      )
      passed(result, `Swap to the Go uptime ${mode} provider`)
      await selected(project, env, mode, goApi)
      await unchanged(project, owner, owned)
      await check(project, env, mode)
    }
    await unchanged(project, managed, original)
    console.log(
      'Go SQLite passed public-only Fetch, hosted uptime swaps, and the scoped monitor lifecycle.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyUptime()
} catch (error) {
  // Do not print subprocess output, service URLs, or credentials.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go uptime verifier failed.',
  )
  process.exitCode = 1
}
