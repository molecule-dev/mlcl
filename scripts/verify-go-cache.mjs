#!/usr/bin/env node
/** Exercise the generated Go cache against SQLite and isolated loopback providers. */
import { randomBytes, randomUUID } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const providerCore = '@molecule/api-cache'
const modes = ['memory', 'redis', 'memcached']
const fixture = 'cache_provider_test.go'
const steps = ['typecheck', 'lint', 'build', 'unit']
const ownFiles = ['main.go', fixture, '.env', '.env.example']
const managedFiles = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function loopbackCacheSettings() {
  const redis = process.env.MOLECULE_TEST_REDIS_URL
  const memcached = process.env.MOLECULE_TEST_MEMCACHED_SERVERS
  verify(redis && memcached, 'Set the loopback Redis and Memcached test bindings.')
  let address
  try {
    address = new URL(redis)
  } catch (_error) {
    throw new VerificationError('The Redis test URL is invalid.')
  }
  verify(
    ['redis:', 'rediss:'].includes(address.protocol) &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(address.hostname) &&
      !address.search &&
      !address.hash &&
      (!address.pathname || /^\/\d*$/.test(address.pathname)),
    'The Redis fixture requires a direct loopback URL.',
  )
  const servers = memcached.split(',').map((server) => server.trim())
  verify(
    servers.every((server) => /^(?:127\.0\.0\.1|localhost|\[::1\]):[1-9][0-9]{0,4}$/.test(server)),
    'The Memcached fixture requires loopback host:port addresses.',
  )
  return { REDIS_URL: redis, MEMCACHED_SERVERS: servers.join(',') }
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
  return `${providerCore}-${mode}`
}

async function check(project, env, mode) {
  const result = await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
    ...env,
    GO_MLCL_CACHE_MODE: mode,
  })
  const report = JSON.parse(passed(result, `Generated ${mode} cache check`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `Generated ${mode} ${step} did not pass (${results?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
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

async function verifyBuildRollback(project, env, owned, managed) {
  const main = join(project, 'main.go')
  await appendFile(main, '\nvar _ = goCacheFixtureUndefinedSymbol\n')
  const invalid = await snapshot(project, ownFiles)
  const result = await runCLI(
    ['swap', provider('redis'), '--replace', provider('memory'), '--no-interactive'],
    project,
    env,
  )
  verify(
    result.failed &&
      !result.timedOut &&
      /undefined: goCacheFixtureUndefinedSymbol/.test(`${result.stdout}\n${result.stderr}`),
    'The swap did not report the expected Go compiler rejection.',
  )
  await unchanged(project, ownFiles, invalid)
  await unchanged(project, managedFiles, managed)
  await writeFile(main, owned[0])
}

async function selected(project, env, mode, { module, version }) {
  const [state, wiring] = await snapshot(project, managedFiles.slice(0, 2))
  const { requested, injected } = JSON.parse(state.toString('utf8'))
  for (const packages of [requested, injected]) {
    verify(
      packages.includes(providerCore) &&
        modes.every((item) => packages.includes(provider(item)) === (item === mode)),
      'The Go cache selection must retain the interface and exactly one provider.',
    )
  }
  verify(
    wiring.toString('utf8').includes(`/bonds/cache/${mode}"`),
    'The scaffold did not render the selected cache provider.',
  )
  const result = await run('go', ['mod', 'edit', '-json'], project, env)
  const manifest = JSON.parse(passed(result, 'Read the Go module'))
  verify(
    !manifest.Replace?.length &&
      manifest.Require?.some(({ Path: path, Version: pin }) => path === module && pin === version),
    'The generated app must use its public runtime pin with no replacement.',
  )
}

async function verifyCache() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the public Go module.')
  const services = loopbackCacheSettings()
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-cache-'))
  const project = join(root, 'go-cache-api')
  const env = {
    ...services,
    DATABASE_PATH: join(project, 'go-cache.sqlite'),
    DATABASE_URL: '',
    CACHE_NAMESPACE: `go-mlcl-cache-${randomUUID()}`,
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
  }
  try {
    const injectable = join(root, 'go-cache-injection')
    passed(
      await runCLI(
        ['create', injectable, '--type', 'api', '--backend', 'go', '--skip-install', '--no-verify'],
        root,
        env,
      ),
      'Create an API without a cache',
    )
    passed(
      await runCLI(['add', provider('memcached'), '--inject', '--no-install'], injectable, env),
      'Inject the selected cache into an existing API',
    )
    await selected(injectable, env, 'memcached', goApi)

    passed(
      await runCLI(
        [
          'create',
          project,
          '--type',
          'api',
          '--backend',
          'go',
          '--packages',
          provider('memory'),
          '--skip-install',
          '--no-verify',
        ],
        root,
        env,
      ),
      'Create a Go API with an opt-in memory cache',
    )
    await selected(project, env, 'memory', goApi)
    passed(
      await runCLI(['add', provider('memory'), '--inject', '--no-install'], project, env),
      'Inject the selected cache idempotently',
    )
    await appendFile(join(project, 'main.go'), '\n// Application-owned code.\n')
    const probe = await readFile(new URL('./verify-go-cache.go.tpl', import.meta.url))
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], project, env), 'Resolve the cache fixture modules')
    // Prime the Go compiler once before running the concurrent mlcl checks.
    passed(
      await run('go', ['test', '-run', '^$', './...'], project, env),
      'Compile the cache fixture',
    )
    const owned = await snapshot(project, ownFiles)
    const managed = await snapshot(project, managedFiles)
    await check(project, env, 'memory')

    const mismatched = await runCLI(
      ['swap', provider('redis'), '--replace', provider('memcached'), '--no-interactive'],
      project,
      env,
    )
    verify(mismatched.failed, 'A cache swap replaced a stale provider selection.')
    const duplicate = await runCLI(
      ['add', provider('redis'), '--inject', '--no-install'],
      project,
      env,
    )
    verify(duplicate.failed, 'The scaffold accepted two cache providers.')
    await unchanged(project, ownFiles, owned)
    await unchanged(project, managedFiles, managed)
    await verifyBuildRollback(project, env, owned, managed)

    for (const [previous, next] of [
      ['memory', 'redis'],
      ['redis', 'memcached'],
      ['memcached', 'memory'],
    ]) {
      const result = await runCLI(
        ['swap', provider(next), '--replace', provider(previous), '--no-interactive'],
        project,
        env,
      )
      passed(result, `Swap the Go cache to ${next}`)
      await selected(project, env, next, goApi)
      await unchanged(project, ownFiles, owned)
      await check(project, env, next)
    }
    await unchanged(project, managedFiles, managed)
    console.log('Go SQLite passed memory, Redis and Memcached cache swaps and namespace isolation.')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyCache()
} catch (error) {
  // Operator endpoints and subprocess output can carry credentials.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go cache verifier failed.',
  )
  process.exitCode = 1
}
