#!/usr/bin/env node
/** Verify scoped generated queues against SQLite and loopback brokers. */
import { randomBytes, randomUUID } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-queue'
const modes = ['memory', 'redis', 'rabbitmq']
const fixture = 'queue_provider_test.go'
const steps = ['typecheck', 'lint', 'build', 'unit']
const ownedFiles = ['main.go', fixture, '.env', '.env.example']
const managedFiles = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function loopbackURL(setting, protocols) {
  const value = process.env[setting]
  let endpoint
  try {
    endpoint = new URL(value)
  } catch (_error) {
    throw new VerificationError(`Configure ${setting} with a valid loopback URL.`)
  }
  verify(
    protocols.includes(endpoint.protocol) &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname) &&
      !endpoint.search &&
      !endpoint.hash,
    `${setting} must use a direct loopback broker.`,
  )
  return value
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
  passed(
    await runCLI(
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
    ),
    'Create the Go queue fixture app',
  )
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
      'The Go queue must retain its interface and exactly one provider.',
    )
  }
  verify(source.toString('utf8').includes(`/bonds/queue/${mode}"`), 'Go queue wiring is missing.')
  const result = await run('go', ['mod', 'edit', '-json'], project, env)
  const goMod = JSON.parse(passed(result, 'Read the generated Go module'))
  verify(
    !goMod.Replace?.length &&
      goMod.Require?.some(({ Path: path, Version: pin }) => path === module && pin === version),
    'The generated app must use its public runtime pin with no replacement.',
  )
}

async function check(project, env, mode) {
  const result = await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
    ...env,
    GO_MLCL_QUEUE_MODE: mode,
  })
  const report = JSON.parse(passed(result, `Generated ${mode} queue check`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `Generated ${mode} ${step} did not pass (${results?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
}

async function verifyRejectedChanges(project, env, owned, original) {
  const next = provider('redis')
  const stale = await runCLI(
    ['swap', next, '--replace', provider('rabbitmq'), '--no-interactive'],
    project,
    env,
  )
  verify(stale.failed && !stale.timedOut, 'The queue swap replaced a stale provider selection.')
  const duplicate = await runCLI(['add', next, '--inject', '--no-install'], project, env)
  verify(duplicate.failed && !duplicate.timedOut, 'The app accepted two queue providers.')
  await unchanged(project, ownedFiles, owned)
  await unchanged(project, managedFiles, original)

  const main = join(project, 'main.go')
  await appendFile(main, '\nvar _ = goQueueFixtureUndefinedSymbol\n')
  const invalid = await snapshot(project, ownedFiles)
  const build = await runCLI(
    ['swap', next, '--replace', provider('memory'), '--no-interactive'],
    project,
    env,
  )
  verify(
    build.failed &&
      !build.timedOut &&
      /undefined: goQueueFixtureUndefinedSymbol/.test(`${build.stdout}\n${build.stderr}`),
    'The queue swap did not reject invalid owner code during compilation.',
  )
  await unchanged(project, ownedFiles, invalid)
  await unchanged(project, managedFiles, original)
  await writeFile(main, owned[0])
}

async function verifyQueue() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the public Go module.')
  const redisOnly = process.argv.includes('--redis-only')
  const redis = loopbackURL('MOLECULE_TEST_REDIS_URL', ['redis:', 'rediss:'])
  const rabbitmq = redisOnly ? '' : loopbackURL('MOLECULE_TEST_RABBITMQ_URL', ['amqp:', 'amqps:'])
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-queue-'))
  const project = join(root, 'go-queue-api')
  const namespace = `go-mlcl-queue-${randomUUID()}`
  const env = {
    DATABASE_PATH: join(project, 'go-queue.sqlite'),
    DATABASE_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    REDIS_URL: redis,
    RABBITMQ_URL: rabbitmq,
    QUEUE_REDIS_BULLMQ_NODE_DIR: '',
    QUEUE_REDIS_NAMESPACE: namespace,
    QUEUE_RABBITMQ_PREFIX: `${namespace}.`,
    GO_MLCL_QUEUE_NAMESPACE: namespace,
  }
  try {
    const injectable = join(root, 'go-queue-injection')
    await create(root, injectable, env)
    passed(
      await runCLI(['add', core, '--inject', '--no-install'], injectable, env),
      'Inject Go queues',
    )
    await selected(injectable, env, 'memory', goApi)

    await create(root, project, env, [core])
    await selected(project, env, 'memory', goApi)
    await appendFile(join(project, 'main.go'), '\n// Application-owned code.\n')
    const probe = await readFile(new URL('./verify-go-queue.go.tpl', import.meta.url))
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], project, env), 'Resolve the queue fixture module')
    passed(
      await run('go', ['test', '-run', '^$', './...'], project, env),
      'Compile the queue fixture',
    )
    const owned = await snapshot(project, ownedFiles)
    const original = await snapshot(project, managedFiles)
    await check(project, env, 'memory')
    await verifyRejectedChanges(project, env, owned, original)

    const swaps = redisOnly
      ? [
          ['memory', 'redis'],
          ['redis', 'memory'],
        ]
      : [
          ['memory', 'redis'],
          ['redis', 'rabbitmq'],
          ['rabbitmq', 'memory'],
        ]
    for (const [previous, next] of swaps) {
      const result = await runCLI(
        ['swap', provider(next), '--replace', provider(previous), '--no-interactive'],
        project,
        env,
      )
      passed(result, `Swap the Go queue to ${next}`)
      await selected(project, env, next, goApi)
      await unchanged(project, ownedFiles, owned)
      await check(project, env, next)
      if (next === 'redis') {
        passed(
          await run(
            'npm',
            ['ci', '--prefix', 'bullmq-runtime', '--ignore-scripts', '--no-audit', '--no-fund'],
            project,
            env,
          ),
          'Install locked BullMQ dependencies',
        )
        await check(
          project,
          { ...env, QUEUE_REDIS_BULLMQ_NODE_DIR: join(project, 'bullmq-runtime') },
          next,
        )
      }
    }
    await unchanged(project, managedFiles, original)
    console.log(
      redisOnly
        ? 'Go SQLite passed native Redis and BullMQ queue swaps, redelivery, and scope isolation.'
        : 'Go SQLite passed memory, Redis, BullMQ and RabbitMQ queue swaps, redelivery, and scope isolation.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyQueue()
} catch (error) {
  // Broker URLs and subprocess output may carry credentials.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go queue verifier failed.',
  )
  process.exitCode = 1
}
