#!/usr/bin/env node
/** Exercise generated Go HTTP bonds against loopback endpoints. */
import { randomBytes } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-http'
const fetchProvider = '@molecule/api-http-fetch'
const axios = '@molecule/api-http-axios'
const fixture = 'http_client_test.go'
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
  passed(result, 'Create the Go HTTP client fixture app')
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
        packages.includes(fetchProvider) === (mode === 'fetch') &&
        packages.includes(axios) === (mode === 'axios'),
      'The Go HTTP client must retain its interface and exactly one provider.',
    )
  }
  verify(
    source.toString('utf8').includes(`/bonds/http/${mode}"`),
    'Go HTTP client wiring is missing.',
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
    GO_MLCL_HTTP_MODE: mode,
  })
  const report = JSON.parse(passed(result, `Generated HTTP ${mode} check`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `Generated HTTP ${mode} ${step} did not pass (${results?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
}

async function verifyRejectedChanges(project, env, owned, original) {
  const stale = await runCLI(['swap', axios, '--replace', axios, '--no-interactive'], project, env)
  verify(stale.failed && !stale.timedOut, 'The HTTP swap replaced a stale client selection.')
  const duplicate = await runCLI(['add', axios, '--inject', '--no-install'], project, env)
  verify(duplicate.failed && !duplicate.timedOut, 'The app accepted two HTTP clients.')
  await unchanged(project, ownedFiles, owned)
  await unchanged(project, managedFiles, original)

  const main = join(project, 'main.go')
  await appendFile(main, '\nvar _ = goHTTPFixtureUndefinedSymbol\n')
  const invalid = await snapshot(project, ownedFiles)
  const build = await runCLI(
    ['swap', axios, '--replace', fetchProvider, '--no-interactive'],
    project,
    env,
  )
  verify(
    build.failed &&
      !build.timedOut &&
      /undefined: goHTTPFixtureUndefinedSymbol/.test(`${build.stdout}\n${build.stderr}`),
    'The HTTP swap did not reject invalid owner code during compilation.',
  )
  await unchanged(project, ownedFiles, invalid)
  await unchanged(project, managedFiles, original)
  await writeFile(main, owned[0])
}

async function verifyHTTP() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the public Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-http-client-'))
  const project = join(root, 'go-http-api')
  const env = {
    DATABASE_PATH: join(project, 'go-http.sqlite'),
    DATABASE_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    HTTP_CLIENT_BASE_URL: '',
  }
  try {
    const injectable = join(root, 'go-http-injection')
    await create(root, injectable, env)
    passed(
      await runCLI(['add', core, '--inject', '--no-install'], injectable, env),
      'Inject Go HTTP',
    )
    await selected(injectable, env, 'fetch', goApi)

    const explicitAxios = join(root, 'go-http-axios')
    await create(root, explicitAxios, env, [axios])
    await selected(explicitAxios, env, 'axios', goApi)
    const example = await readFile(join(explicitAxios, '.env.example'), 'utf8')
    verify(
      example
        .split('\n')
        .filter((line) => line.startsWith('HTTP_CLIENT_BASE_URL='))
        .join('') === 'HTTP_CLIENT_BASE_URL=',
      'The HTTP example does not contain its single blank optional base URL.',
    )

    await create(root, project, env, [core])
    await selected(project, env, 'fetch', goApi)
    await appendFile(join(project, 'main.go'), '\n// Application-owned code.\n')
    const probe = await readFile(new URL('./verify-go-http-client.go.tpl', import.meta.url))
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], project, env), 'Resolve the HTTP fixture modules')
    passed(
      await run('go', ['test', '-run', '^$', './...'], project, env),
      'Compile the HTTP fixture',
    )
    const owned = await snapshot(project, ownedFiles)
    const original = await snapshot(project, managedFiles)
    await check(project, env, 'fetch')
    await verifyRejectedChanges(project, env, owned, original)

    for (const [next, previous, mode] of [
      [axios, fetchProvider, 'axios'],
      [fetchProvider, axios, 'fetch'],
    ]) {
      const result = await runCLI(
        ['swap', next, '--replace', previous, '--no-interactive'],
        project,
        env,
      )
      passed(result, `Swap the Go HTTP client to ${mode}`)
      await selected(project, env, mode, goApi)
      await unchanged(project, ownedFiles, owned)
      await check(project, env, mode)
    }
    await unchanged(project, managedFiles, original)
    console.log(
      'Go SQLite passed Fetch and Axios swaps, scoped loopback wire checks, and compiler rollback.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyHTTP()
} catch (error) {
  // Subprocess output can include operator URLs or credentials.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go HTTP client verifier failed.',
  )
  process.exitCode = 1
}
