#!/usr/bin/env node
/** Check generated Go geolocation bonds with synthetic addresses and loopback only. */
import { randomBytes } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-geolocation'
const mapbox = '@molecule/api-geolocation-mapbox'
const nominatim = '@molecule/api-geolocation-nominatim'
const photon = '@molecule/api-geolocation-photon'
const fixture = 'geolocation_test.go'
const steps = ['typecheck', 'lint', 'build', 'unit']
const owned = ['main.go', fixture, '.env', '.env.example']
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
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

async function create(root, name, env, selected, fullStack = false) {
  passed(
    await runCLI(
      [
        'create',
        name,
        '--type',
        fullStack ? 'full-stack' : 'api',
        '--backend',
        'go',
        '--skip-install',
        '--no-verify',
        ...(fullStack ? ['--framework', 'react'] : []),
        '--packages',
        selected,
      ],
      root,
      env,
    ),
    'Create the Go geolocation fixture',
  )
  return join(root, name, ...(fullStack ? ['api'] : []))
}

function snapshot(project, files) {
  return Promise.all(files.map((file) => readFile(join(project, file))))
}

async function unchanged(project, names, baseline) {
  const current = await snapshot(project, names)
  for (const [index, file] of names.entries()) {
    verify(baseline[index].equals(current[index]), `A geolocation operation changed ${file}.`)
  }
}

async function check(project, env, registry, mode) {
  const [state] = await snapshot(project, managed.slice(0, 1))
  const { requested, injected } = JSON.parse(state.toString('utf8'))
  for (const packages of [requested, injected]) {
    verify(
      packages.includes(core) &&
        packages.includes(mapbox) === (mode === 'mapbox') &&
        packages.includes(nominatim) === (mode === 'nominatim') &&
        packages.includes(photon) === (mode === 'photon'),
      'The Go scaffold did not select exactly the requested geolocation provider.',
    )
  }
  const manifest = JSON.parse(
    passed(await run('go', ['mod', 'edit', '-json'], project, env), 'Inspect the Go module'),
  )
  verify(
    !manifest.Replace?.length &&
      manifest.Require?.some(
        ({ Path: path, Version: pin }) => path === registry.module && pin === registry.version,
      ),
    'The generated Go app must use the signed runtime with zero replacements.',
  )
  const result = await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
    ...env,
    GO_MLCL_GEOLOCATION_MODE: mode,
  })
  const report = JSON.parse(passed(result, `Generated geolocation ${mode} checks`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `The Go geolocation ${mode} ${step} did not pass (${results?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
}

async function blankExample(project, key) {
  const example = await readFile(join(project, '.env.example'), 'utf8')
  verify(
    example
      .split('\n')
      .filter((line) => line.startsWith(`${key}=`))
      .join('') === `${key}=`,
    'The generated geolocation example did not leave the selected setting blank.',
  )
}

async function verifyGeolocation() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the public Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const probe = await readFile(new URL('./verify-go-geolocation.go.tpl', import.meta.url))
  const root = await mkdtemp(join(tmpdir(), 'go-geolocation-'))
  const env = {
    DATABASE_PATH: join(root, 'go-geolocation.sqlite'),
    DATABASE_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    MAPBOX_ACCESS_TOKEN: 'go-mapbox-fixture-key',
    MAPBOX_BASE_URL: 'http://127.0.0.1:1',
    NOMINATIM_BASE_URL: 'http://127.0.0.1:1',
    NOMINATIM_USER_AGENT: 'go-nominatim-fixture/1.0',
    NOMINATIM_EMAIL: 'go-nominatim-contact@example.invalid',
    PHOTON_BASE_URL: 'http://127.0.0.1:1',
    PHOTON_LANG: '',
  }
  async function prepare(project) {
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    await appendFile(join(project, '.env'), '\nMAPBOX_ACCESS_TOKEN=go-mapbox-fixture-key\n')
    passed(await run('go', ['mod', 'tidy'], project, env), 'Resolve geolocation fixture modules')
    passed(
      await run('go', ['test', '-run', '^$', './...'], project, env),
      'Compile the geolocation fixture',
    )
  }
  function expectFailure(result, message) {
    verify(result.failed && !result.timedOut, message)
  }
  try {
    const project = await create(root, 'go-geolocation-api', env, core)
    await prepare(project)
    await check(project, env, goApi, 'core')
    const ownerFiles = await snapshot(project, owned)
    const original = await snapshot(project, managed)
    expectFailure(
      await runCLI(['swap', mapbox, '--no-interactive'], project, env),
      'Swap accepted a geolocation app with no active provider.',
    )
    await unchanged(project, managed, original)

    passed(
      await runCLI(['add', nominatim, '--inject'], project, env),
      'Inject Go Nominatim geolocation',
    )
    await check(project, env, goApi, 'nominatim')
    const installed = await snapshot(project, managed)
    expectFailure(
      await runCLI(['add', photon, '--inject', '--no-install'], project, env),
      'The scaffold accepted two geolocation providers.',
    )
    expectFailure(
      await runCLI(['swap', photon, '--replace', photon, '--no-interactive'], project, env),
      'The geolocation swap accepted a stale provider.',
    )
    await unchanged(project, managed, installed)

    const main = join(project, 'main.go')
    await appendFile(main, '\nvar _ = goGeolocationFixtureUndefinedSymbol\n')
    const rejected = await runCLI(
      ['swap', photon, '--replace', nominatim, '--no-interactive'],
      project,
      env,
    )
    expectFailure(rejected, 'The geolocation swap accepted source that failed compilation.')
    verify(
      /undefined: goGeolocationFixtureUndefinedSymbol/.test(
        `${rejected.stdout}\n${rejected.stderr}`,
      ),
      'The geolocation swap did not report the expected compiler failure.',
    )
    await unchanged(project, managed, installed)
    await writeFile(main, ownerFiles[0])

    for (const [next, previous, mode] of [
      [mapbox, nominatim, 'mapbox'],
      [photon, mapbox, 'photon'],
      [nominatim, photon, 'nominatim'],
    ]) {
      passed(
        await runCLI(['swap', next, '--replace', previous, '--no-interactive'], project, env),
        `Swap Go geolocation to ${mode}`,
      )
      await check(project, env, goApi, mode)
      await unchanged(project, owned, ownerFiles)
    }
    await unchanged(project, managed, installed)

    const selected = await create(root, 'go-geolocation-mapbox', env, mapbox)
    await blankExample(selected, 'MAPBOX_ACCESS_TOKEN')
    const fullStack = await create(root, 'go-geolocation-react', env, photon, true)
    await blankExample(fullStack, 'PHOTON_BASE_URL')
    await prepare(fullStack)
    await check(fullStack, env, goApi, 'photon')
    const nominatimStack = await create(root, 'go-nominatim-react', env, nominatim, true)
    for (const key of ['NOMINATIM_BASE_URL', 'NOMINATIM_USER_AGENT', 'NOMINATIM_EMAIL']) {
      await blankExample(nominatimStack, key)
    }
    await prepare(nominatimStack)
    await check(nominatimStack, env, goApi, 'nominatim')
    console.log(
      'Go geolocation passed standalone and React API checks, Mapbox, Photon and Nominatim swaps, and scoped loopback protocols.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyGeolocation()
} catch (error) {
  // Subprocess output could contain application credentials.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go geolocation verifier failed.',
  )
  process.exitCode = 1
}
